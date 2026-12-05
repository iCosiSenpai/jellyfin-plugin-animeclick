namespace AnimeClick.Plugin.Services;

/// <summary>
/// Fixed Italian names for the labels that come from closed lists: AniList's genres and the ISO
/// countries TMDB gives for a production. A closed list needs no AI and never varies between runs;
/// a value not in the table is left out rather than written in English.
/// </summary>
public static class AnimeClickItalianLabels
{
    // AniList's genre list is closed (https://anilist.co/search/anime): these are all of them.
    private static readonly Dictionary<string, string> AniListGenres = new(StringComparer.OrdinalIgnoreCase)
    {
        ["Action"] = "Azione",
        ["Adventure"] = "Avventura",
        ["Comedy"] = "Commedia",
        ["Drama"] = "Drammatico",
        ["Ecchi"] = "Ecchi",
        ["Fantasy"] = "Fantasy",
        ["Hentai"] = "Hentai",
        ["Horror"] = "Horror",
        ["Mahou Shoujo"] = "Majokko",
        ["Mecha"] = "Mecha",
        ["Music"] = "Musicale",
        ["Mystery"] = "Mistero",
        ["Psychological"] = "Psicologico",
        ["Romance"] = "Sentimentale",
        ["Sci-Fi"] = "Fantascienza",
        ["Slice of Life"] = "Slice of life",
        ["Sports"] = "Sportivo",
        ["Supernatural"] = "Soprannaturale",
        ["Thriller"] = "Thriller",
    };

    // The countries anime and their co-productions actually come from; any other code is skipped.
    private static readonly Dictionary<string, string> Countries = new(StringComparer.OrdinalIgnoreCase)
    {
        ["JP"] = "Giappone",
        ["CN"] = "Cina",
        ["KR"] = "Corea del Sud",
        ["TW"] = "Taiwan",
        ["HK"] = "Hong Kong",
        ["US"] = "Stati Uniti",
        ["CA"] = "Canada",
        ["GB"] = "Regno Unito",
        ["FR"] = "Francia",
        ["IT"] = "Italia",
        ["DE"] = "Germania",
        ["ES"] = "Spagna",
        ["PH"] = "Filippine",
        ["TH"] = "Thailandia",
        ["IN"] = "India",
        ["AU"] = "Australia",
        ["BR"] = "Brasile",
        ["RU"] = "Russia",
    };

    /// <summary>AniList genres in Italian, in their order, without the ones the table does not know.</summary>
    public static string[] AniListGenresInItalian(IEnumerable<string>? genres)
        => (genres ?? [])
            .Select(genre => genre is null ? null : AniListGenres.GetValueOrDefault(genre.Trim()))
            .OfType<string>()
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToArray();

    /// <summary>The Italian name of an ISO 3166-1 country, or null when it is not in the table.</summary>
    public static string? Country(string? isoCode)
        => string.IsNullOrWhiteSpace(isoCode) ? null : Countries.GetValueOrDefault(isoCode.Trim());
}
