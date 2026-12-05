using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Net.Http;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using AnimeClick.Plugin.Configuration;
using AnimeClick.Plugin.Models;
using Microsoft.Extensions.Logging;

namespace AnimeClick.Plugin.Services;

/// <summary>
/// Resolves a high-confidence AniList anime ID for downstream artwork providers.
/// Existing Jellyfin IDs always win; newly discovered mappings are validated by
/// title, year and media format, then cached by stable AnimeClick identity.
/// </summary>
public class AnimeClickAniListResolver
{
    private const double MinimumTitleSimilarity = 0.80;
    private const double AmbiguityMargin = 0.05;
    private const long MaximumResponseBytes = 4 * 1024 * 1024;

    // AniList documenta circa 90 richieste al minuto: 700 ms fra l'una e l'altra tiene il passo
    // sotto quella soglia anche con una scansione che procede senza pause.
    private static readonly RequestThrottle Throttle = new("AniList", TimeSpan.FromMilliseconds(700));

    /// <summary>
    /// Sospende le chiamate quando AniList è giù. Statico come il throttle: la condizione è
    /// del servizio, non della singola richiesta, e vale per tutto il processo.
    ///
    /// Nel 2026 AniList ha disattivato l'API e risponde 403 a chiunque. Senza questo, ogni
    /// elemento della libreria produceva due richieste inutili e due avvisi identici.
    /// Tre fallimenti di fila bastano a distinguere un servizio giù da un errore di rete
    /// isolato; poi si riprova dopo cinque minuti, dieci, venti, fino a un'ora.
    /// </summary>
    private static readonly AnimeClickCircuitBreaker Breaker = new(
        "AniList",
        failureThreshold: 3,
        initialCooldown: TimeSpan.FromMinutes(5),
        maximumCooldown: TimeSpan.FromMinutes(60));

    private readonly IHttpClientFactory _httpClientFactory;
    private readonly AnimeClickCacheService _cache;
    private readonly ILogger<AnimeClickAniListResolver> _logger;
    // Bounded gate pool instead of a per-key dictionary that was never pruned: one
    // SemaphoreSlim per distinct title looked up, kept for the lifetime of the process.
    private readonly SemaphoreStripe _lookupGates = new();

    public AnimeClickAniListResolver(
        IHttpClientFactory httpClientFactory,
        AnimeClickCacheService cache,
        ILogger<AnimeClickAniListResolver> logger)
    {
        _httpClientFactory = httpClientFactory;
        _cache = cache;
        _logger = logger;
    }

    /// <summary>
    /// Resolves and caches only a unique, high-confidence mapping. A successful
    /// API response with no safe candidate is negatively cached; transport and
    /// parse failures are never cached as misses.
    /// </summary>
    public async Task<string?> ResolveAniListIdAsync(
        string animeClickId,
        string? primaryTitle,
        string? alternateTitle,
        int? productionYear,
        bool seriesRequest,
        PluginConfiguration configuration,
        CancellationToken cancellationToken)
    {
        if (!AnimeClickClient.TryNormalizeAnimeClickId(animeClickId, out var normalizedId)
            || !productionYear.HasValue)
        {
            // A title/format-only match is not strong enough to persist a
            // cross-provider identity. Downstream providers can still fill it.
            return null;
        }

        var stableIdentity = GetStableIdentity(normalizedId);
        var mediaKind = seriesRequest ? "series" : "movie";
        var cacheKey = $"anilistId:v3::{stableIdentity}::{mediaKind}";
        var missCacheKey = cacheKey + "::miss";

        var cached = await _cache
            .GetAsync<string>(cacheKey, configuration.CacheHours, cancellationToken)
            .ConfigureAwait(false);
        if (!string.IsNullOrWhiteSpace(cached))
        {
            return cached;
        }

        var cachedMiss = await _cache
            .GetAsync<string>(missCacheKey, configuration.NegativeCacheHours, cancellationToken)
            .ConfigureAwait(false);
        if (string.Equals(cachedMiss, "miss", StringComparison.Ordinal))
        {
            return null;
        }

        var gate = _lookupGates.Get(cacheKey);
        await gate.WaitAsync(cancellationToken).ConfigureAwait(false);
        try
        {
            cached = await _cache
                .GetAsync<string>(cacheKey, configuration.CacheHours, cancellationToken)
                .ConfigureAwait(false);
            if (!string.IsNullOrWhiteSpace(cached))
            {
                return cached;
            }

            cachedMiss = await _cache
                .GetAsync<string>(missCacheKey, configuration.NegativeCacheHours, cancellationToken)
                .ConfigureAwait(false);
            if (string.Equals(cachedMiss, "miss", StringComparison.Ordinal))
            {
                return null;
            }

            var requestedTitles = new[] { primaryTitle, alternateTitle }
                .Where(title => !string.IsNullOrWhiteSpace(title))
                .Select(title => title!.Trim())
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .ToArray();
            if (requestedTitles.Length == 0)
            {
                return null;
            }

            var allQueriesCompleted = true;
            foreach (var queryTitle in requestedTitles)
            {
                var lookup = await QueryAsync(queryTitle, configuration, cancellationToken).ConfigureAwait(false);
                allQueriesCompleted &= lookup.Completed;
                if (!lookup.Completed)
                {
                    continue;
                }

                var selected = SelectCandidate(
                    lookup.Candidates,
                    requestedTitles,
                    productionYear,
                    seriesRequest);
                if (selected is null)
                {
                    continue;
                }

                var id = selected.Id.ToString(CultureInfo.InvariantCulture);
                await _cache.SetAsync(cacheKey, id, cancellationToken).ConfigureAwait(false);
                _logger.LogInformation(
                    "AniListResolver: mapped AnimeClick {AnimeClickId} to AniList {AniListId} with title score {Score:F2}",
                    stableIdentity,
                    id,
                    selected.TitleSimilarity);
                return id;
            }

            if (allQueriesCompleted)
            {
                await _cache.SetAsync(missCacheKey, "miss", cancellationToken).ConfigureAwait(false);
            }

            return null;
        }
        finally
        {
            gate.Release();
        }
    }

    private const string MediaQuery = """
        query ($id: Int!) {
          Media(id: $id, type: ANIME) {
            id format episodes status seasonYear averageScore bannerImage
            description(asHtml: false) genres
            tags { name rank isMediaSpoiler isGeneralSpoiler }
            startDate { year month day }
            endDate { year month day }
            title { romaji }
            coverImage { extraLarge large }
            trailer { site id }
            studios(isMain: true) { nodes { name } }
            characters(perPage: 25, sort: [ROLE, RELEVANCE]) {
              edges { node { name { full } } voiceActors(language: JAPANESE) { name { full } image { large } } }
            }
            staff(perPage: 25, sort: [RELEVANCE]) { edges { role node { name { full } image { large } } } }
            relations { edges { relationType node { id type format seasonYear episodes } } }
          }
        }
        """;

    public Task<AnimeClickAniListMedia?> GetCachedMediaAsync(int id, PluginConfiguration configuration, CancellationToken cancellationToken)
        => id <= 0
            ? Task.FromResult<AnimeClickAniListMedia?>(null)
            : _cache.GetAsync<AnimeClickAniListMedia>(
                "anilist:media:v2::" + id.ToString(CultureInfo.InvariantCulture),
                configuration.CacheHours,
                cancellationToken);

    /// <summary>
    /// One AniList entry with everything the plugin can complete from it, cached like an AnimeClick
    /// card. Shares the throttle and the circuit breaker of the identity lookups: AniList counts both.
    /// A missing entry is negatively cached; a failed request is not.
    /// </summary>
    public async Task<AnimeClickAniListMedia?> GetMediaAsync(int id, PluginConfiguration configuration, CancellationToken cancellationToken)
    {
        if (id <= 0) return null;
        var cacheKey = "anilist:media:v2::" + id.ToString(CultureInfo.InvariantCulture);
        var cached = await _cache.GetAsync<AnimeClickAniListMedia>(cacheKey, configuration.CacheHours, cancellationToken).ConfigureAwait(false);
        if (cached is not null) return cached;
        if (string.Equals(await _cache.GetAsync<string>(cacheKey + "::miss", configuration.NegativeCacheHours, cancellationToken).ConfigureAwait(false), "miss", StringComparison.Ordinal))
            return null;
        if (!Breaker.TryEnter(out var isProbe)) return null;

        try
        {
            using var client = _httpClientFactory.CreateClient(AnimeClickHttp.ClientName);
            client.Timeout = TimeSpan.FromSeconds(10);
            client.MaxResponseContentBufferSize = MaximumResponseBytes;
            using var request = new HttpRequestMessage(HttpMethod.Post, "https://graphql.anilist.co")
            {
                Content = new StringContent(JsonSerializer.Serialize(new { query = MediaQuery, variables = new { id } }), Encoding.UTF8, "application/json")
            };
            request.Headers.TryAddWithoutValidation("User-Agent", AnimeClickClient.GetEffectiveUserAgent(configuration));
            request.Headers.TryAddWithoutValidation("Accept", "application/json");
            await Throttle.WaitAsync(cancellationToken).ConfigureAwait(false);
            using var response = await client.SendAsync(request, cancellationToken).ConfigureAwait(false);
            var json = await response.Content.ReadAsStringAsync(cancellationToken).ConfigureAwait(false);
            if (RequestThrottle.IsRateLimited(response.StatusCode))
            {
                if (isProbe) Breaker.RecordIndeterminate();
                Throttle.NoticeRateLimit(response);
                return null;
            }

            // AniList answers 404 with a JSON body for an ID that does not exist.
            if (response.StatusCode == System.Net.HttpStatusCode.NotFound)
            {
                Breaker.RecordSuccess();
                await _cache.SetAsync(cacheKey + "::miss", "miss", cancellationToken).ConfigureAwait(false);
                return null;
            }

            if (!response.IsSuccessStatusCode)
            {
                Breaker.RecordFailure();
                return null;
            }

            Breaker.RecordSuccess();
            using var document = JsonDocument.Parse(json);
            var media = document.RootElement.TryGetProperty("data", out var data) && data.ValueKind == JsonValueKind.Object
                && data.TryGetProperty("Media", out var node) ? AnimeClickAniListMedia.Parse(node) : null;
            if (media is null) return null;
            await _cache.SetAsync(cacheKey, media, cancellationToken).ConfigureAwait(false);
            return media;
        }
        catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
        {
            if (isProbe) Breaker.RecordIndeterminate();
            throw;
        }
        catch (Exception ex)
        {
            Breaker.RecordFailure();
            _logger.LogDebug(ex, "AniListResolver: media {Id} unavailable", id);
            return null;
        }
    }

    private async Task<AniListQueryResult> QueryAsync(
        string title,
        PluginConfiguration configuration,
        CancellationToken cancellationToken)
    {
        if (!Breaker.TryEnter(out var isProbe))
        {
            // Nessuna cache negativa viene scritta a valle di questo: quando AniList torna,
            // il primo aggiornamento deve poter risolvere l'identità senza aspettare una
            // scadenza che non c'entra nulla con il guasto.
            _logger.LogDebug(
                "AniListResolver: richieste sospese fino a {RetryAt}, {Title} non interrogato",
                Breaker.RetryAt,
                title);
            return AniListQueryResult.Incomplete;
        }

        try
        {
            const string graphQl = """
                query ($search: String!) {
                  Page(page: 1, perPage: 10) {
                    media(search: $search, type: ANIME, sort: SEARCH_MATCH) {
                      id
                      type
                      format
                      seasonYear
                      startDate { year }
                      title { romaji english native }
                      synonyms
                    }
                  }
                }
                """;
            var payload = JsonSerializer.Serialize(new
            {
                query = graphQl,
                variables = new { search = title }
            });

            using var client = _httpClientFactory.CreateClient(AnimeClickHttp.ClientName);
            client.Timeout = TimeSpan.FromSeconds(8);
            client.MaxResponseContentBufferSize = MaximumResponseBytes;
            using var request = new HttpRequestMessage(HttpMethod.Post, "https://graphql.anilist.co")
            {
                Content = new StringContent(payload, Encoding.UTF8, "application/json")
            };
            // Come GetMediaAsync: AniList sta dietro Cloudflare, e una richiesta senza User-Agent
            // ha più probabilità di essere respinta, aprendo l'interruttore per tutte le ricerche.
            request.Headers.TryAddWithoutValidation("User-Agent", AnimeClickClient.GetEffectiveUserAgent(configuration));
            request.Headers.TryAddWithoutValidation("Accept", "application/json");
            await Throttle.WaitAsync(cancellationToken).ConfigureAwait(false);
            using var response = await client.SendAsync(request, cancellationToken).ConfigureAwait(false);
            if (!response.IsSuccessStatusCode)
            {
                if (RequestThrottle.IsRateLimited(response.StatusCode))
                {
                    // «Più piano», non «sono giù»: ha già la sua pausa, e non deve contare
                    // come fallimento per l'interruttore.
                    if (isProbe) Breaker.RecordIndeterminate();
                    var pause = Throttle.NoticeRateLimit(response);
                    _logger.LogWarning(
                        "AniListResolver: AniList ha risposto {Status} per {Title}; pausa di {Pause} prima della prossima richiesta",
                        response.StatusCode,
                        title,
                        pause);
                    return AniListQueryResult.Incomplete;
                }

                // Qui ci finisce anche il 403 con cui AniList ha spento l'API: la risposta non
                // cambierà riprovando, quindi conta per l'interruttore. L'avviso si scrive
                // solo quando le richieste vengono sospese, non a ogni elemento: erano
                // centinaia di righe identiche, ed è il rumore che nasconde il guasto dopo.
                if (Breaker.RecordFailure())
                {
                    _logger.LogWarning(
                        "AniListResolver: AniList risponde {Status}; richieste sospese fino a {RetryAt}",
                        response.StatusCode,
                        Breaker.RetryAt);
                }
                else
                {
                    _logger.LogDebug(
                        "AniListResolver: AniList returned {Status} for {Title}",
                        response.StatusCode,
                        title);
                }

                return AniListQueryResult.Incomplete;
            }

            Breaker.RecordSuccess();

            var json = await response.Content.ReadAsStringAsync(cancellationToken).ConfigureAwait(false);
            return TryParseCandidates(json, out var candidates)
                ? new AniListQueryResult(candidates, true)
                : AniListQueryResult.Incomplete;
        }
        catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
        {
            // L'annullamento non dice niente su AniList: restituisce il tentativo di prova
            // invece di lasciarlo appeso, e non conta come fallimento.
            if (isProbe) Breaker.RecordIndeterminate();
            throw;
        }
        catch (Exception ex)
        {
            if (Breaker.RecordFailure())
            {
                _logger.LogWarning(
                    ex,
                    "AniListResolver: AniList irraggiungibile; richieste sospese fino a {RetryAt}",
                    Breaker.RetryAt);
            }
            else
            {
                _logger.LogDebug(ex, "AniListResolver: failed for {Title}", title);
            }

            return AniListQueryResult.Incomplete;
        }
    }

    private static AniListCandidate? SelectCandidate(
        IReadOnlyList<AniListCandidate> candidates,
        IReadOnlyList<string> requestedTitles,
        int? productionYear,
        bool seriesRequest)
    {
        var ranked = candidates
            .Where(candidate => IsCompatibleFormat(candidate.Format, seriesRequest))
            .Where(candidate => IsCompatibleYear(candidate.Year, productionYear))
            .Select(candidate => candidate with
            {
                TitleSimilarity = candidate.Titles.Count == 0
                    ? 0
                    : candidate.Titles.Max(candidateTitle => requestedTitles.Max(
                        requestedTitle => TitleSimilarity(requestedTitle, candidateTitle)))
            })
            .Where(candidate => candidate.TitleSimilarity >= MinimumTitleSimilarity)
            .GroupBy(candidate => candidate.Id)
            .Select(group => group.OrderByDescending(candidate => candidate.TitleSimilarity).First())
            .OrderByDescending(candidate => candidate.TitleSimilarity)
            .ThenBy(candidate => productionYear.HasValue && candidate.Year.HasValue
                ? Math.Abs(candidate.Year.Value - productionYear.Value)
                : int.MaxValue)
            .ToList();

        if (ranked.Count == 0)
        {
            return null;
        }

        if (ranked.Count > 1
            && ranked[0].TitleSimilarity - ranked[1].TitleSimilarity < AmbiguityMargin)
        {
            return null;
        }

        return ranked[0];
    }

    private static bool TryParseCandidates(string json, out List<AniListCandidate> candidates)
    {
        candidates = [];
        try
        {
            using var document = JsonDocument.Parse(json);
            var root = document.RootElement;
            if (root.TryGetProperty("errors", out var errors)
                && errors.ValueKind == JsonValueKind.Array
                && errors.GetArrayLength() > 0)
            {
                return false;
            }

            if (!root.TryGetProperty("data", out var data)
                || data.ValueKind != JsonValueKind.Object
                || !data.TryGetProperty("Page", out var page)
                || page.ValueKind != JsonValueKind.Object
                || !page.TryGetProperty("media", out var media)
                || media.ValueKind != JsonValueKind.Array)
            {
                return false;
            }

            foreach (var item in media.EnumerateArray())
            {
                if (!item.TryGetProperty("id", out var idElement)
                    || !idElement.TryGetInt32(out var id))
                {
                    continue;
                }

                var format = item.TryGetProperty("format", out var formatElement)
                    && formatElement.ValueKind == JsonValueKind.String
                    ? formatElement.GetString()
                    : null;
                int? year = item.TryGetProperty("seasonYear", out var seasonYear)
                    && seasonYear.TryGetInt32(out var parsedYear)
                    ? parsedYear
                    : null;
                if (!year.HasValue
                    && item.TryGetProperty("startDate", out var startDate)
                    && startDate.ValueKind == JsonValueKind.Object
                    && startDate.TryGetProperty("year", out var startYear)
                    && startYear.TryGetInt32(out parsedYear))
                {
                    year = parsedYear;
                }

                var titles = new List<string>();
                if (item.TryGetProperty("title", out var titleObject)
                    && titleObject.ValueKind == JsonValueKind.Object)
                {
                    AddStringProperty(titleObject, "romaji", titles);
                    AddStringProperty(titleObject, "english", titles);
                    AddStringProperty(titleObject, "native", titles);
                }

                if (item.TryGetProperty("synonyms", out var synonyms)
                    && synonyms.ValueKind == JsonValueKind.Array)
                {
                    foreach (var synonym in synonyms.EnumerateArray())
                    {
                        if (synonym.ValueKind == JsonValueKind.String
                            && !string.IsNullOrWhiteSpace(synonym.GetString()))
                        {
                            titles.Add(synonym.GetString()!);
                        }
                    }
                }

                candidates.Add(new AniListCandidate(
                    id,
                    format,
                    year,
                    titles.Distinct(StringComparer.OrdinalIgnoreCase).ToArray(),
                    0));
            }

            return true;
        }
        catch (JsonException)
        {
            candidates = [];
            return false;
        }
    }

    private static void AddStringProperty(
        JsonElement element,
        string propertyName,
        ICollection<string> values)
    {
        if (element.TryGetProperty(propertyName, out var property)
            && property.ValueKind == JsonValueKind.String
            && !string.IsNullOrWhiteSpace(property.GetString()))
        {
            values.Add(property.GetString()!);
        }
    }

    private static bool IsCompatibleFormat(string? format, bool seriesRequest)
        => seriesRequest
            ? string.Equals(format, "TV", StringComparison.OrdinalIgnoreCase)
                || string.Equals(format, "TV_SHORT", StringComparison.OrdinalIgnoreCase)
                || string.Equals(format, "ONA", StringComparison.OrdinalIgnoreCase)
            : string.Equals(format, "MOVIE", StringComparison.OrdinalIgnoreCase);

    private static bool IsCompatibleYear(int? candidateYear, int? requestedYear)
        => requestedYear.HasValue
            && candidateYear.HasValue
            && Math.Abs(candidateYear.Value - requestedYear.Value) <= 1;

    private static double TitleSimilarity(string left, string right)
    {
        var normalizedLeft = NormalizeTitle(left);
        var normalizedRight = NormalizeTitle(right);
        if (normalizedLeft.Length == 0 || normalizedRight.Length == 0)
        {
            return 0;
        }

        if (string.Equals(normalizedLeft, normalizedRight, StringComparison.Ordinal))
        {
            return 1;
        }

        var leftTokens = normalizedLeft.Split(' ', StringSplitOptions.RemoveEmptyEntries)
            .ToHashSet(StringComparer.Ordinal);
        var rightTokens = normalizedRight.Split(' ', StringSplitOptions.RemoveEmptyEntries)
            .ToHashSet(StringComparer.Ordinal);
        var intersection = leftTokens.Intersect(rightTokens, StringComparer.Ordinal).Count();
        var union = leftTokens.Union(rightTokens, StringComparer.Ordinal).Count();
        var jaccard = union == 0 ? 0 : (double)intersection / union;

        if (Math.Min(normalizedLeft.Length, normalizedRight.Length) >= 8
            && (normalizedLeft.Contains(normalizedRight, StringComparison.Ordinal)
                || normalizedRight.Contains(normalizedLeft, StringComparison.Ordinal)))
        {
            return Math.Max(jaccard, 0.86);
        }

        return jaccard;
    }

    private static string NormalizeTitle(string title)
    {
        var normalized = AnimeClickSearchScorer.RemoveDiacritics(title).ToLowerInvariant();
        normalized = Regex.Replace(normalized, @"\b(?:season|stagione)\s*\d+\b", " ");
        normalized = Regex.Replace(normalized, @"[^\p{L}\p{Nd}]+", " ");
        return Regex.Replace(normalized, @"\s+", " ").Trim();
    }

    private static string GetStableIdentity(string normalizedId)
    {
        var slash = normalizedId.IndexOf('/', StringComparison.Ordinal);
        return slash >= 0 ? normalizedId[..slash] : normalizedId;
    }

    internal static string EscapeGraphQL(string s) =>
        s.Replace("\\", "\\\\").Replace("\"", "\\\"");

    internal static string? ParseAniListIdFromSearch(string json)
    {
        // Compatibility parser retained for the existing dependency-free harness.
        const string idMarker = "\"id\":";
        const string dataMarker = "\"data\"";
        const string mediaMarker = "\"Media\"";
        var dataIdx = json.IndexOf(dataMarker, StringComparison.Ordinal);
        if (dataIdx < 0) return null;
        var mediaIdx = json.IndexOf(mediaMarker, dataIdx, StringComparison.Ordinal);
        if (mediaIdx < 0) return null;
        var idIdx = json.IndexOf(idMarker, mediaIdx, StringComparison.Ordinal);
        if (idIdx < 0) return null;
        var after = idIdx + idMarker.Length;
        while (after < json.Length && (json[after] == ' ' || json[after] == '\t')) after++;
        var start = after;
        while (after < json.Length && char.IsDigit(json[after])) after++;
        return after == start ? null : json.Substring(start, after - start);
    }

    private sealed record AniListQueryResult(
        IReadOnlyList<AniListCandidate> Candidates,
        bool Completed)
    {
        public static AniListQueryResult Incomplete { get; } = new([], false);
    }

    private sealed record AniListCandidate(
        int Id,
        string? Format,
        int? Year,
        IReadOnlyList<string> Titles,
        double TitleSimilarity);
}
