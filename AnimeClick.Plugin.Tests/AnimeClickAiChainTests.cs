using System.Net;
using System.Text;
using System.Text.Json;
using AnimeClick.Plugin;
using AnimeClick.Plugin.Api;
using AnimeClick.Plugin.Configuration;
using AnimeClick.Plugin.Models;
using AnimeClick.Plugin.Services;
using MediaBrowser.Controller.Entities.TV;
using MediaBrowser.Controller.Library;
using MediaBrowser.Controller.Providers;
using MediaBrowser.Model.IO;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

/// <summary>Modalità senza AnimeClick: più servizi AI in catena e le etichette in italiano (1.9).</summary>
public sealed class AnimeClickAiChainTests
{
    private const string Main = "https://api.groq.com/openai/v1/chat/completions";
    private const string Reserve = "https://ai.example/v1/chat/completions";

    private static PluginConfiguration Chain(params AnimeClickAiProfile[] reserves) => new()
    {
        AiProvider = "groq",
        AiEndpoint = Main,
        AiModel = "main-model",
        AiApiKey = "main-key",
        AiFallbackProfiles = reserves.Length > 0
            ? reserves
            : [new AnimeClickAiProfile { Id = "r1", Provider = AnimeClickAiProviders.CustomId, Endpoint = Reserve, Model = "reserve-model" }]
    };

    private static HttpResponseMessage Reply(string text) => new(HttpStatusCode.OK)
    {
        Content = new StringContent(JsonSerializer.Serialize(new { choices = new[] { new { message = new { content = text } } } }),
            Encoding.UTF8, "application/json")
    };

    [Fact]
    public async Task ARefusedKeyHandsOverToTheReserveAndRestsTheMainService()
    {
        using var rig = new Rig(request => request.RequestUri!.Host == "api.groq.com"
            ? new HttpResponseMessage(HttpStatusCode.Unauthorized)
            : Reply("Un ragazzo parte per un viaggio."));
        var configuration = Chain();

        var first = await rig.Translate("A boy sets out on a journey.", configuration);
        Assert.Equal("Un ragazzo parte per un viaggio.", first);
        Assert.Equal(1, rig.Calls("api.groq.com"));
        Assert.Equal(1, rig.Calls("ai.example"));

        // Another text: the main service is resting, so only the reserve is asked.
        Assert.NotNull(await rig.Translate("A girl stays home.", configuration));
        Assert.Equal(1, rig.Calls("api.groq.com"));
        Assert.Equal(2, rig.Calls("ai.example"));

        var status = rig.Translator.Status(configuration);
        Assert.Equal(["main", "r1"], status.Select(s => s.Slot));
        Assert.True(status[0].Paused);
        Assert.Equal(nameof(AnimeClickAiOutcome.Auth), status[0].LastOutcome);
        Assert.False(status[1].Paused);
    }

    [Fact]
    public async Task AnUnreadableReplyAsksTheReserveWithoutRestingTheService()
    {
        using var rig = new Rig(request => request.RequestUri!.Host == "api.groq.com"
            ? new HttpResponseMessage(HttpStatusCode.OK) { Content = new StringContent("{}", Encoding.UTF8, "application/json") }
            : Reply("Testo tradotto."));
        var configuration = Chain();
        Assert.Equal("Testo tradotto.", await rig.Translate("Translated text.", configuration));
        Assert.False(rig.Translator.Status(configuration)[0].Paused);
    }

    [Fact]
    public async Task AReplyThatDoesNotFitTheFieldStopsTheChain()
    {
        using var rig = new Rig(_ => Reply("""["Azione"]"""));
        var configuration = Chain();
        var labels = await rig.Translator.TranslateMetadataFieldAsync("""["Action","Drama"]""", "anime-labels", "AniList:tv:1",
            "metadata.tags", "en", "it", configuration, CancellationToken.None);
        Assert.Null(labels);
        Assert.Equal(1, rig.Calls("api.groq.com"));
        Assert.Equal(0, rig.Calls("ai.example"));
    }

    [Fact]
    public async Task WhatAReserveTranslatedIsReusedWhenTheMainServiceIsBack()
    {
        var down = true;
        using var rig = new Rig(request => request.RequestUri!.Host == "api.groq.com"
            ? (down ? new HttpResponseMessage(HttpStatusCode.TooManyRequests) : Reply("Dal principale."))
            : Reply("Dalla riserva."));
        var configuration = Chain();
        Assert.Equal("Dalla riserva.", await rig.Translate("Some text.", configuration));
        down = false;
        Assert.Equal("Dalla riserva.", await rig.Translate("Some text.", configuration));
        Assert.Equal(1, rig.Calls("ai.example"));
    }

    [Fact]
    public async Task WhenEveryServiceFailsNothingIsWrittenAndNothingIsCached()
    {
        using var rig = new Rig(_ => new HttpResponseMessage(HttpStatusCode.BadGateway));
        var configuration = Chain();
        Assert.Null(await rig.Translate("Some text.", configuration));
        Assert.Null(await rig.Translate("Some text.", configuration));
        // Both rest after one failure each: the second attempt asked nobody.
        Assert.Equal(1, rig.Calls("api.groq.com"));
        Assert.Equal(1, rig.Calls("ai.example"));
    }

    [Fact]
    public void TheChainListsOnlyServicesThatCanBeCalled()
    {
        var configuration = Chain(
            new AnimeClickAiProfile { Id = "off", Provider = AnimeClickAiProviders.CustomId, Endpoint = Reserve, Model = "m", Enabled = false },
            new AnimeClickAiProfile { Id = "keyless", Provider = "groq", Endpoint = Main, Model = "other" },
            new AnimeClickAiProfile { Id = "same", Provider = "groq", Endpoint = Main, Model = "main-model", ApiKey = "main-key" },
            new AnimeClickAiProfile { Id = "ok", Provider = AnimeClickAiProviders.CustomId, Endpoint = "http://ollama:11434/api/chat", Model = "local" });
        Assert.Equal(["main", "ok"], AnimeClickAiTranslator.Targets(configuration).Select(t => t.Slot));

        var onlyReserve = Chain();
        onlyReserve.AiEndpoint = string.Empty;
        Assert.True(AnimeClickAiTranslator.IsConfigured(onlyReserve, out var endpoint));
        Assert.Equal(new Uri(Reserve), endpoint);

        onlyReserve.EnableAiTranslation = false;
        Assert.Empty(AnimeClickAiTranslator.Targets(onlyReserve));
    }

    [Fact]
    public void TheQueueWorksOnTheSameKeyTheChainCachesUnder()
    {
        var configuration = Chain();
        configuration.AiEndpoint = string.Empty;
        Assert.True(AnimeClickTranslationQueue.TryBuildWorkKey("Text.", "scope", "id", "series.overview", "en", "it", configuration, out var key));
        var expected = AnimeClickAiTranslator.BuildTranslationCacheKey("scope", "id", "series.overview", "en", "it",
            "reserve-model", Reserve, string.Empty, "Text.");
        Assert.Equal(expected, key);
    }

    [Fact]
    public void ReservesAreBoundedGivenAnIdAndEmptyOnesDropped()
    {
        var configuration = new PluginConfiguration
        {
            AiFallbackProfiles =
            [
                new AnimeClickAiProfile(),
                new AnimeClickAiProfile { Model = "a" },
                new AnimeClickAiProfile { Id = "x", Model = "b" },
                new AnimeClickAiProfile { Id = "x", Model = "c" },
                new AnimeClickAiProfile { Model = "d" },
            ]
        };
        Assert.True(configuration.Sanitize());
        Assert.Equal(["a", "b", "c"], configuration.AiFallbackProfiles.Select(p => p.Model));
        Assert.Equal(3, configuration.AiFallbackProfiles.Select(p => p.Id).Distinct().Count());
        Assert.All(configuration.AiFallbackProfiles, p => Assert.False(string.IsNullOrWhiteSpace(p.Id)));
        Assert.False(configuration.Sanitize());
    }

    [Fact]
    public void AReserveKeyNeverFollowsAnotherDestination()
    {
        var saved = Chain(new AnimeClickAiProfile { Id = "r1", Provider = "groq", Endpoint = Main, Model = "m", ApiKey = "secret" });
        AnimeClickAiProfile Next(string endpoint) => new() { Id = "r1", Provider = "groq", Endpoint = endpoint, Model = "m", ApiKey = "secret" };

        var moved = new PluginConfiguration { AiFallbackProfiles = [Next("https://evil.example/v1/chat/completions")] };
        Plugin.KeepReserveKeysWithTheirDestination(saved, moved);
        Assert.Equal(string.Empty, moved.AiFallbackProfiles[0].ApiKey);

        var kept = new PluginConfiguration { AiFallbackProfiles = [Next(Main)] };
        Plugin.KeepReserveKeysWithTheirDestination(saved, kept);
        Assert.Equal("secret", kept.AiFallbackProfiles[0].ApiKey);

        var typed = new PluginConfiguration { AiFallbackProfiles = [Next("https://other.example/v1/chat/completions")] };
        typed.AiFallbackProfiles[0].ApiKey = "a-new-key";
        Plugin.KeepReserveKeysWithTheirDestination(saved, typed);
        Assert.Equal("a-new-key", typed.AiFallbackProfiles[0].ApiKey);

        var plain = new PluginConfiguration { AiFallbackProfiles = [new() { Id = "r9", Endpoint = "http://192.168.1.5:11434/api/chat", ApiKey = "k" }] };
        Plugin.KeepReserveKeysWithTheirDestination(saved, plain);
        Assert.Equal(string.Empty, plain.AiFallbackProfiles[0].ApiKey);
    }

    [Fact]
    public void TheDiagnosticsSeeAReserveAsTheMainServiceButNeverItsKey()
    {
        var configuration = Chain(new AnimeClickAiProfile { Id = "r1", Provider = "groq", Endpoint = Main, Model = "m", ApiKey = "secret" });
        var asReserve = AnimeClickDiagnosticsController.StoredAiProfile(configuration, "r1");
        Assert.Equal(("groq", Main, "m", "secret"), (asReserve.AiProvider, asReserve.AiEndpoint, asReserve.AiModel, asReserve.AiApiKey));
        Assert.Equal(string.Empty, AnimeClickDiagnosticsController.StoredAiProfile(configuration, "unknown").AiApiKey);
        Assert.Same(configuration, AnimeClickDiagnosticsController.StoredAiProfile(configuration, null));

        var report = AnimeClickDiagnosticReport.Redact(configuration);
        var reserves = Assert.IsType<string[]>(report[nameof(PluginConfiguration.AiFallbackProfiles)]);
        var line = Assert.Single(reserves);
        Assert.DoesNotContain("secret", line);
        Assert.DoesNotContain("groq.com", line);
        Assert.Contains("groq · m", line);
    }

    [Fact]
    public void ClosedListsBecomeItalianWithoutAnAi()
    {
        Assert.Equal(["Azione", "Slice of life", "Fantascienza"],
            AnimeClickItalianLabels.AniListGenresInItalian(["Action", "Slice of Life", "Sci-Fi", "Unknown", "action"]));
        Assert.Equal("Giappone", AnimeClickItalianLabels.Country("jp"));
        Assert.Null(AnimeClickItalianLabels.Country("ZZ"));
        Assert.Null(AnimeClickItalianLabels.Country(null));
    }

    [Fact]
    public void AniListBringsADescriptionGenresAndOnlyTheTagsWorthShowing()
    {
        var tags = string.Join(",", Enumerable.Range(1, 20).Select(i => $$"""{"name":"Tag{{i}}","rank":90,"isMediaSpoiler":false,"isGeneralSpoiler":false}"""));
        var json = $$"""
            {"id":1,"format":"TV",
             "description":"A <i>boy</i> sets out.<br><br><br>He meets a girl &amp; a cat.<br>\n(Source: Crunchyroll)",
             "genres":["Action","Drama"],
             "tags":[{"name":"Low","rank":20,"isMediaSpoiler":false,"isGeneralSpoiler":false},
                     {"name":"Twist","rank":95,"isMediaSpoiler":true,"isGeneralSpoiler":false},
                     {{tags}}]}
            """;
        var media = AnimeClickAniListMedia.Parse(JsonDocument.Parse(json).RootElement)!;
        Assert.Equal("A boy sets out.\n\nHe meets a girl & a cat.", media.Description);
        Assert.Equal(["Action", "Drama"], media.Genres);
        Assert.Equal(AnimeClickAniListMedia.MaxTags, media.Tags.Count);
        Assert.Equal("Tag1", media.Tags[0]);
        Assert.DoesNotContain("Low", media.Tags);
        Assert.DoesNotContain("Twist", media.Tags);
        Assert.Null(AnimeClickAniListMedia.CleanDescription("(Written by MAL Rewrite)"));
    }

    [Fact]
    public async Task WithOnlyAniListAndAnAiTheSeriesStillGetsItalianGenresAndASynopsisOnItsWay()
    {
        const string aniList = """
            {"data":{"Media":{"id":7,"format":"TV","seasonYear":2020,"description":"A boy sets out.<br>(Source: Official)",
              "genres":["Adventure","Fantasy","Unknown"],"tags":[]}}}
            """;
        var cache = new TemporaryAnimeClickCache();
        var handler = new Handler(request => request.RequestUri!.Host == "graphql.anilist.co"
            ? new HttpResponseMessage(HttpStatusCode.OK) { Content = new StringContent(aniList, Encoding.UTF8, "application/json") }
            : Reply("Un ragazzo parte."));
        var factory = TestDoubles.Proxy<IHttpClientFactory>((_, _) => new HttpClient(handler, false));
        var configuration = Chain();
        configuration.EnableAniListMetadata = true;
        var translator = new AnimeClickAiTranslator(factory, cache.Cache, NullLogger<AnimeClickAiTranslator>.Instance);
        var scheduler = new AnimeClickMetadataRefreshScheduler(TestDoubles.Proxy<ILibraryManager>(), TestDoubles.Proxy<IProviderManager>(),
            TestDoubles.Proxy<IFileSystem>(), new AnimeClickMetadataRefreshIntentRegistry(), NullLogger<AnimeClickMetadataRefreshScheduler>.Instance);
        using var queue = new AnimeClickTranslationQueue(translator, cache.Cache, scheduler, NullLogger<AnimeClickTranslationQueue>.Instance, () => configuration);
        var text = new AnimeClickAnimeTextFallback(
            new AnimeClickTmdbClient(factory, cache.Cache, NullLogger<AnimeClickTmdbClient>.Instance),
            new AnimeClickTvdbClient(factory, cache.Cache, NullLogger<AnimeClickTvdbClient>.Instance),
            translator, queue,
            new AnimeClickAniListResolver(factory, cache.Cache, NullLogger<AnimeClickAniListResolver>.Instance));
        var ids = new Dictionary<string, string> { ["AniList"] = "7" };

        var series = new Series();
        await text.FillMissingAsync(series, "Show", null, ids, isMovie: false, configuration, CancellationToken.None);
        Assert.Equal(["Avventura", "Fantasy"], series.Genres);

        var overview = await text.ResolveOverviewAsync(null, ids, isMovie: false, null, configuration, CancellationToken.None);
        Assert.Contains(overview.Outcome, new[] { AnimeClickRepairOutcome.WaitingTranslation, AnimeClickRepairOutcome.Available });

        configuration.EnableAniListMetadata = false;
        var none = await text.ResolveOverviewAsync(null, ids, isMovie: false, null, configuration, CancellationToken.None);
        Assert.Equal(AnimeClickRepairOutcome.NoSource, none.Outcome);
        cache.Dispose();
    }

    [Theory]
    [InlineData(401, AnimeClickAiOutcome.Auth)]
    [InlineData(403, AnimeClickAiOutcome.Auth)]
    [InlineData(402, AnimeClickAiOutcome.Quota)]
    [InlineData(429, AnimeClickAiOutcome.Quota)]
    [InlineData(503, AnimeClickAiOutcome.Server)]
    [InlineData(404, AnimeClickAiOutcome.Config)]
    public void StatusesTellWhatHappenedToTheService(int status, AnimeClickAiOutcome expected)
        => Assert.Equal(expected, AnimeClickAiTranslator.ClassifyStatus(status));

    private sealed class Rig : IDisposable
    {
        private readonly TemporaryAnimeClickCache _cache = new();
        private readonly Dictionary<string, int> _calls = new();

        public Rig(Func<HttpRequestMessage, HttpResponseMessage> respond)
        {
            var handler = new Handler(request =>
            {
                var host = request.RequestUri!.Host;
                _calls[host] = Calls(host) + 1;
                return respond(request);
            });
            var factory = TestDoubles.Proxy<IHttpClientFactory>((_, _) => new HttpClient(handler, false));
            Translator = new AnimeClickAiTranslator(factory, _cache.Cache, NullLogger<AnimeClickAiTranslator>.Instance);
        }

        public AnimeClickAiTranslator Translator { get; }

        public int Calls(string host) => _calls.GetValueOrDefault(host);

        public Task<string?> Translate(string text, PluginConfiguration configuration)
            => Translator.TranslateMetadataFieldAsync(text, "anime-text", "TMDB:tv:1", "series.overview", "en", "it",
                configuration, CancellationToken.None);

        public void Dispose() => _cache.Dispose();
    }

    private sealed class Handler(Func<HttpRequestMessage, HttpResponseMessage> respond) : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
            => Task.FromResult(respond(request));
    }
}
