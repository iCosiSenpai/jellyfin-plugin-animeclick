namespace AnimeClick.Plugin.Configuration;

/// <summary>
/// Un servizio AI di riserva: stessi campi del servizio principale (<see cref="PluginConfiguration.AiProvider"/>,
/// <see cref="PluginConfiguration.AiEndpoint"/>, <see cref="PluginConfiguration.AiModel"/>,
/// <see cref="PluginConfiguration.AiApiKey"/>), più un id stabile e un interruttore.
/// </summary>
public class AnimeClickAiProfile
{
    /// <summary>Identificativo stabile della riserva, assegnato dal server.</summary>
    public string Id { get; set; } = string.Empty;

    /// <summary>Servizio scelto, fra quelli di <see cref="Services.AnimeClickAiProviders"/>.</summary>
    public string Provider { get; set; } = string.Empty;

    /// <summary>Endpoint di chat del servizio.</summary>
    public string Endpoint { get; set; } = string.Empty;

    /// <summary>Modello da usare.</summary>
    public string Model { get; set; } = string.Empty;

    /// <summary>Chiave del servizio; vuota per un servizio nella rete di casa.</summary>
    public string ApiKey { get; set; } = string.Empty;

    /// <summary>Una riserva spenta resta salvata ma non viene provata.</summary>
    public bool Enabled { get; set; } = true;
}
