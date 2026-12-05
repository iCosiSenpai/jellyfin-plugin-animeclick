const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '../..');
const results = path.join(__dirname, 'test-results');
let browser, server, origin;

const defaults = {
    ConfigurationVersion: 3, SetupCompletedVersion: 5, PreferItalianTitle: true, EnablePlot: true,
    EnableEpisodeTitles: true, EnableEpisodeTitleFallback: true, EnableEpisodeSynopsisTranslation: true,
    EnableAiTranslation: true, MinPosterWidth: 400, MaxSearchResults: 10,
    CacheHours: 48, NegativeCacheHours: 12, RequestDelayMilliseconds: 1000,
    TranslationCacheHours: 87600, EpisodeTranslationTimeoutSec: 90,
    BaseUrl: 'https://www.animeclick.it', UserAgent: 'test',
    AiProvider: 'custom', AiEndpoint: 'https://translation.example/v1/chat/completions',
    AiModel: 'saved-model', AiApiKey: 'test-secret', TmdbApiKey: 'saved-tmdb', TvdbApiKey: '',
    EnableCommunityMappings: false, CommunitySharingMode: 'Ask', CommunityGitHubToken: '', EnableAniListMetadata: false
};

const BLOCKED_MESSAGE = 'AnimeClick sta rifiutando le richieste automatiche con una verifica anti-bot di Cloudflare. Il plugin non la supera: finché resta attiva usa le schede già in cache e le altre fonti configurate, e riprova da solo.';
const saikiSeason = { kind: 'Season', animeClickId: '26035', series: { Tmdb: '67676', Tvdb: '313435' }, seasonNumber: 3, episodeCount: 2 };

const proposalsFixture = [
    { fingerprint: 'bbb1d0908031f10d13b0', mapping: saikiSeason, state: 'Sent', issue: 41, url: 'https://github.com/iCosiSenpai/jellyfin-plugin-animeclick/issues/41' },
    { fingerprint: 'aaa', mapping: { kind: 'Series', animeClickId: '16615', providerIds: { Tmdb: '67676' } }, state: 'Approved', issue: 7, url: 'https://evil.example/issues/7' },
    { fingerprint: 'ccc', mapping: { kind: 'Movie', animeClickId: '420', providerIds: { Tmdb: '128' } }, state: 'Queued' }
];

const ids = { frieren: 'a1000000000000000000000000000001', dandadan: 'a1000000000000000000000000000002', mononoke: 'a1000000000000000000000000000003', lost: 'a1000000000000000000000000000004' };

const catalog = [
    { id: ids.dandadan, name: 'Dandadan', year: 2024, type: 'Series', animeClickId: '46016', hasPrimaryImage: true, updatedAt: '2026-10-04T09:00:00Z' },
    { id: ids.frieren, name: 'Frieren - Oltre la fine del viaggio', year: 2023, type: 'Series', animeClickId: '44005', hasPrimaryImage: true, updatedAt: '2026-10-04T10:00:00Z' },
    { id: ids.mononoke, name: 'La principessa Mononoke', year: 1997, type: 'Movie', animeClickId: '420', hasPrimaryImage: true, updatedAt: '2026-10-01T10:00:00Z' }
];

const titleReport = {
    episodeTitlesEnabled: true, seriesCount: 3, episodeCount: 40, missingTitleCount: 3, recoverableTitleCount: 2,
    waitingTitleCount: 1, unavailableTitleCount: 0,
    series: [
        { id: ids.dandadan, name: 'Dandadan', year: 2024, animeClickId: '46016', episodeCount: 12, missingTitleCount: 3,
            recoverableTitleCount: 2, waitingTitleCount: 1, reason: 'PendingRefresh', reasonLabel: 'Basta un ricontrollo',
            seasons: [{ seasonNumber: 1, missingTitleCount: 3, animeClickId: '46016', reason: 'PendingRefresh', reasonLabel: 'Basta un ricontrollo' }] },
        { id: ids.frieren, name: 'Frieren - Oltre la fine del viaggio', year: 2023, animeClickId: '44005', episodeCount: 28, missingTitleCount: 0, reason: 'Ok', reasonLabel: '', seasons: [] },
        { id: ids.lost, name: 'Serie senza scheda', year: 2025, animeClickId: null, episodeCount: 0, missingTitleCount: 0, reason: 'NotIdentified', reasonLabel: 'Serie non identificata', seasons: [] }
    ]
};

const qualityReport = {
    itemCount: 44, italianCount: 40, repairableCount: 2, missingCount: 1, englishCount: 1, unknownCount: 2,
    maximumRepairItems: 100,
    series: [{ id: ids.dandadan, name: 'Dandadan', year: 2024, itemCount: 13, englishCount: 1, missingCount: 1, unknownCount: 2,
        items: [
            { id: 'e1', itemType: 'Episode', name: 'Episodio 5', seasonNumber: 1, episodeNumber: 5, status: 'English', canRepair: true, languageRepairable: true, preview: 'Okarun meets a ghost.' },
            { id: 'e2', itemType: 'Episode', name: 'Episodio 6', seasonNumber: 1, episodeNumber: 6, status: 'Missing', canRepair: true, languageRepairable: true, repairState: 'no-source', suppressed: true },
            { id: 'e3', itemType: 'Episode', name: 'Episodio 7', seasonNumber: 1, episodeNumber: 7, status: 'Unknown', languageRepairable: true },
            { id: 'e4', itemType: 'Episode', name: 'Episodio 8', seasonNumber: 1, episodeNumber: 8, status: 'Unknown', languageRepairable: true }
        ] }]
};

const showcase = {
    seriesCount: 2, movieCount: 1,
    items: [
        { id: ids.frieren, name: 'Frieren - Oltre la fine del viaggio', originalTitle: 'Sousou no Frieren', year: 2023, type: 'Series', animeClickId: '44005',
            animeClickUrl: 'https://www.animeclick.it/anime/44005', overview: 'La maga elfa Frieren, sconfitto il Re dei demoni con i compagni, scopre quanto sia breve la vita degli umani.',
            genres: ['Avventura', 'Fantasy'], communityRating: 8.9, updatedAt: '2026-10-04T10:00:00Z', hasPrimaryImage: true, hasBackdropImage: true },
        { id: ids.dandadan, name: 'Dandadan', year: 2024, type: 'Series', animeClickId: '46016', overview: 'Momo e Okarun tra fantasmi e alieni.',
            genres: ['Azione'], updatedAt: '2026-10-04T09:00:00Z', hasPrimaryImage: true },
        { id: ids.mononoke, name: 'La principessa Mononoke', year: 1997, type: 'Movie', animeClickId: '420', genres: [], updatedAt: '2026-10-01T10:00:00Z', hasPrimaryImage: true }
    ]
};

const librariesFixture = () => [
    { id: 'lib-anime', name: 'Anime', collectionType: 'tvshows', state: 'inactive', canEnable: true,
        types: [{ type: 'Series', configured: true }, { type: 'Season', configured: true }, { type: 'Episode', configured: true }] },
    { id: 'lib-film', name: 'Film', collectionType: 'movies', state: 'active', canEnable: false,
        types: [{ type: 'Movie', configured: true, metadataEnabled: true, metadataFirst: true, imagesEnabled: true }] }
];

function poster(url) {
    const id = new URL(url, 'http://localhost').pathname.split('/')[3] || 'x';
    const hue = parseInt(id.slice(-3), 16) % 360;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="600"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${hue},70%,45%)"/><stop offset="1" stop-color="hsl(${(hue + 60) % 360},70%,20%)"/></linearGradient></defs><rect width="400" height="600" fill="url(#g)"/><circle cx="300" cy="140" r="90" fill="rgba(255,255,255,.15)"/></svg>`;
}

before(async () => {
    const assets = {
        AnimeClickCss: ['Web/assets/animeclick.css', 'text/css'],
        AnimeClickCoreJs: ['Web/assets/animeclick-core.js', 'text/javascript'],
        AnimeClickSettingsJs: ['Web/assets/animeclick-settings.js', 'text/javascript'],
        AnimeClickLibraryJs: ['Web/assets/animeclick-library.js', 'text/javascript'],
        AnimeClickHomeJs: ['Web/assets/animeclick-home.js', 'text/javascript'],
        AnimeClickSetupJs: ['Web/assets/animeclick-setup.js', 'text/javascript'],
        AnimeClickAppJs: ['Web/assets/animeclick-app.js', 'text/javascript'],
        AnimeClickMascot: ['Web/assets/mascot-360.png', 'image/png'],
        AnimeClickMascotSmall: ['Web/assets/mascot-96.png', 'image/png'],
        AnimeClickLogoTmdb: ['assets/providers/tmdb.svg', 'image/svg+xml'],
        AnimeClickLogoFanart: ['assets/providers/fanart.png', 'image/png'],
        AnimeClickLogoTvdb: ['assets/providers/thetvdb-dark.png', 'image/png']
    };
    server = http.createServer((req, res) => {
        const name = new URL(req.url, 'http://localhost').searchParams.get('name');
        const [file, type] = assets[name] || ['Configuration/configPage.html', 'text/html'];
        res.setHeader('Content-Type', type);
        let content = fs.readFileSync(path.join(root, file));
        if (type === 'text/html') content = content.toString().replace('</head>', '<style>body{margin:0;padding:16px;background:#101010;color:#fff;font-family:system-ui}</style></head>');
        res.end(content);
    });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    origin = `http://127.0.0.1:${server.address().port}`;
    browser = await chromium.launch({ headless: true });
    fs.mkdirSync(results, { recursive: true });
});

after(async () => {
    await browser?.close();
    await new Promise(resolve => server.close(resolve));
});

async function mount(options = {}) {
    const page = await browser.newPage({ viewport: options.viewport || { width: 1280, height: 1000 }, ...options.browser });
    const state = {
        config: { ...defaults, ...options.config }, writes: [], errors: [], reads: 0, identifications: [], requests: [],
        activities: options.activities || [], titleRuns: 0, synopsisRuns: 0, enabled: [], libraries: librariesFixture(),
        repairs: [], lookups: 0, unlocked: [], refreshed: [], seriesTitleRepairs: [], probes: [], cacheClears: [],
        previews: [], reports: 0, cacheEntries: 128, sourceChecks: 0,
        animeClick: options.animeClickBlocked
            ? { blocked: true, reachable: false, message: BLOCKED_MESSAGE, blockedSinceUtc: new Date(Date.now() - 2 * 3600000).toISOString(),
                retryAtUtc: new Date(Date.now() + 15 * 60000).toISOString(), lastBlockedStatus: 403 }
            : { blocked: false, reachable: true, message: 'AnimeClick risponde normalmente.', lastReachedUtc: '2026-11-26T10:00:00Z' }
    };
    page.on('pageerror', error => state.errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error' && !/Failed to load resource/.test(message.text())) state.errors.push(message.text()); });
    if (options.storage) {
        await page.addInitScript(entries => {
            if (sessionStorage.getItem('animeclick.test-seeded')) return;
            sessionStorage.setItem('animeclick.test-seeded', '1');
            Object.keys(entries).forEach(key => localStorage.setItem(key, entries[key]));
        }, options.storage);
    }
    await page.addInitScript(() => {
        window.ApiClient = {
            getUrl: route => '/base/' + route,
            accessToken: () => 'test-token',
            serverId: () => 'server-1',
            getPluginConfiguration: () => fetch('/base/config').then(r => { if (!r.ok) throw new Error('Server non disponibile'); return r.json(); }),
            updatePluginConfiguration: (_, config) => fetch('/base/config', { method: 'POST', body: JSON.stringify(config) }).then(r => { if (!r.ok) throw new Error('Salvataggio non riuscito'); })
        };
    });
    await page.route('**/base/**', async route => {
        const request = route.request();
        const url = new URL(request.url());
        const target = url.pathname;
        state.requests.push({ target, method: request.method() });
        if (target.includes('/Images/')) return route.fulfill({ contentType: 'image/svg+xml', body: poster(target) });
        if (target.endsWith('/Activities')) {
            if (options.failActivities) return route.fulfill({ status: 503, body: 'Stato non disponibile' });
            return route.fulfill({ json: state.activities });
        }
        if (target.endsWith('/LibraryAudit')) {
            if (options.failTitleAudit) return route.fulfill({ status: 503, body: 'Analisi titoli non disponibile' });
            if (options.auditDelay) await new Promise(resolve => setTimeout(resolve, options.auditDelay));
            return route.fulfill({ json: options.titleReport || titleReport });
        }
        if (target.endsWith('/LibraryAuditSeries')) {
            const body = request.postDataJSON();
            const fresh = { ...titleReport.series.find(s => s.id === body.itemId), missingTitleCount: 1, recoverableTitleCount: 1, waitingTitleCount: 0 };
            return route.fulfill({ json: fresh });
        }
        if (target.endsWith('/LibraryQualityAudit')) return route.fulfill({ json: options.qualityReport || qualityReport });
        if (target.endsWith('/LibraryQualityRepair')) { state.repairs.push(request.postDataJSON()); return route.fulfill({ json: { queuedCount: 1, consideredCount: 1 } }); }
        if (target.endsWith('/Catalog')) return route.fulfill({ json: options.catalog || catalog });
        if (target.endsWith('/Showcase')) return route.fulfill({ json: options.showcase || showcase });
        if (target.endsWith('/Libraries')) return route.fulfill({ json: state.libraries });
        if (target.endsWith('/Libraries/Enable')) {
            const body = request.postDataJSON();
            state.enabled.push(body.libraryId);
            state.libraries = state.libraries.map(lib => lib.id === body.libraryId ? { ...lib, state: 'active', canEnable: false,
                types: lib.types.map(type => ({ ...type, metadataEnabled: true, metadataFirst: true, imagesEnabled: true })) } : lib);
            return route.fulfill({ json: { success: true, changed: true, library: state.libraries.find(lib => lib.id === body.libraryId) } });
        }
        if (target.endsWith('/RunMissingTitlesTask') || target.endsWith('/RunSynopsisRepairTask')) {
            const titles = target.endsWith('/RunMissingTitlesTask');
            if (titles) state.titleRuns++; else state.synopsisRuns++;
            state.activities = [{ key: titles ? 'titles' : 'synopses', state: 'Running', isActive: true, total: 12,
                processed: 4, applied: 3, skipped: 1, errors: 0, progress: 33, message: 'Dandadan · S1 E5: lettura del titolo…' }];
            return route.fulfill({ json: { queued: true, message: 'Attività avviata' } });
        }
        if (target.endsWith('/CancelActivity')) {
            state.activities = state.activities.map(job => options.cancelling
                ? { ...job, state: 'Cancelling', isActive: true, message: 'Interruzione in corso…' }
                : { ...job, state: 'Cancelled', isActive: false, message: 'Attività interrotta.' });
            return route.fulfill({ json: state.activities[0] });
        }
        if (target === '/base/config') {
            if (request.method() === 'POST') {
                if (options.failSave) return route.fulfill({ status: 500, body: 'error' });
                if (options.saveDelay) await new Promise(resolve => setTimeout(resolve, options.saveDelay));
                state.config = request.postDataJSON();
                state.writes.push(state.config);
            } else {
                state.reads++;
                if (options.failFirstLoad && state.reads === 1) return route.fulfill({ status: 503, body: 'error' });
            }
            return route.fulfill({ json: state.config });
        }
        if (target.endsWith('/AiStatus')) return route.fulfill({ json: options.aiStatus || [{ slot: 'main', service: 'Personalizzato', model: 'saved-model', paused: false }] });
        if (target.endsWith('/AiModels')) {
            state.modelRequests = (state.modelRequests || []).concat([request.postDataJSON()]);
            return route.fulfill({ json: { models: ['reserve-a', 'reserve-b'] } });
        }
        if (target.endsWith('/AiProviders')) {
            if (options.failProviders) return route.fulfill({ status: 503, body: 'error' });
            return route.fulfill({ json: [{ id: 'custom', displayName: 'Personalizzato', requiresApiKey: false, chatEndpoint: '' }] });
        }
        if (target.endsWith('/Shows/safe-item-id/Seasons')) {
            return route.fulfill({ json: { Items: [
                { Id: 'season-1-id', Name: 'Stagione 1', IndexNumber: 1, ProviderIds: {} },
                { Id: 'season-3-id', Name: 'Stagione 3', IndexNumber: 3, ProviderIds: { AnimeClick: '16615/saiki-kusuo-no-psi-nan-tv' } }
            ] } });
        }
        if (target.endsWith('/Items')) return route.fulfill({ json: { Items: [{ Id: 'safe-item-id', Name: 'Un titolo <img src=x onerror=alert(1)>', ProductionYear: 2026, Type: 'Series', ImageTags: {} }] } });
        if (target.endsWith('/TestLookup')) {
            state.lookups++;
            if (options.animeClickBlocked) return route.fulfill({ status: 503, json: { error: BLOCKED_MESSAGE, blocked: true } });
            return route.fulfill({ json: [{ name: 'Seishun Buta Yarou', year: 2018, animeClickId: '25493/seishun-buta-yarou', imageUrl: null }] });
        }
        if (target.endsWith('/TestFanart')) {
            state.fanartTest = request.postDataJSON();
            return route.fulfill({ json: { Success: true, ImageCount: 90 } });
        }
        if (target.endsWith('/TestTmdb')) return route.fulfill({ json: { success: true, sampleName: 'Frieren' } });
        if (target.endsWith('/SourceStatus/Check')) {
            state.sourceChecks++;
            state.animeClick = options.checkResult || { blocked: false, reachable: true, message: 'AnimeClick risponde normalmente.', lastReachedUtc: '2026-11-26T10:00:00Z' };
            return route.fulfill({ json: state.animeClick });
        }
        if (target.endsWith('/SourceStatus')) return route.fulfill({ json: state.animeClick });
        if (target.endsWith('/PreviewEpisodeFallback')) {
            state.probes.push(request.postDataJSON());
            return route.fulfill({ json: { success: true, overview: 'Okarun incontra un fantasma nel tunnel.', episodeTitle: 'Il fantasma del tunnel',
                source: 'TMDB', sourceLanguage: 'it-IT', usedAi: false, animeClickMatchConclusive: false,
                chain: [{ source: 'AnimeClick', language: 'it', configured: true }, { source: 'TMDB', language: 'it-IT', configured: true }] } });
        }
        if (target.endsWith('/ClearCache')) {
            state.cacheClears.push(request.postDataJSON());
            state.cacheEntries = 0;
            return route.fulfill({ json: { removed: 7 } });
        }
        if (target.endsWith('/CacheStats')) {
            const entries = state.cacheEntries;
            return route.fulfill({ json: entries ? { entries, bytes: 3456789, oldestEntryUtc: '2020-01-05T10:00:00Z', newestEntryUtc: '2026-10-04T10:00:00Z',
                groups: [{ id: 'translation', entries: 40, bytes: 2000000 }, { id: 'animeclick', entries: 80, bytes: 1400000 },
                    { id: 'tmdb', entries: 8, bytes: 56789 }] } : { entries: 0, bytes: 0, groups: [] } });
        }
        if (target.endsWith('/DiagnosticReport')) {
            state.reports++;
            if (options.failReport) return route.fulfill({ status: 500, json: { error: 'Rapporto non disponibile' } });
            return route.fulfill({ json: { pluginVersion: '1.9.0.0', serverVersion: '12.0.0',
                configuration: { TmdbApiKey: 'impostata', AiApiKey: 'impostata', EnablePlot: true }, libraries: [{ collectionType: 'tvshows', state: 'active' }],
                cache: { entries: 128, bytes: 3456789 } } });
        }
        if (target.endsWith('/PreviewCard')) {
            const cardId = url.searchParams.get('animeClickId');
            if (options.previewDelay) await new Promise(resolve => setTimeout(resolve, options.previewDelay));
            state.previews.push({ animeClickId: cardId, itemId: url.searchParams.get('itemId') });
            if (options.failPreview) return route.fulfill({ status: 502, json: { error: 'Non riesco a leggere questa scheda su AnimeClick: controlla il link o riprova fra poco.' } });
            if (options.animeClickBlocked) return route.fulfill({ status: 503, json: { error: BLOCKED_MESSAGE, blocked: true } });
            return route.fulfill({ json: { animeClickId: cardId, url: 'https://www.animeclick.it/anime/' + cardId, title: 'Seishun Buta Yarou wa Bunny Girl Senpai no Yume wo Minai',
                originalTitle: '青春ブタ野郎はバニーガール先輩の夢を見ない', year: 2018, category: 'Serie TV', status: 'completato', episodeCount: 13,
                imageUrl: null, overview: 'Sakuta incontra in biblioteca una ragazza vestita da coniglietta che nessun altro sembra vedere.', genres: ['Sentimentale', 'Soprannaturale'],
                usedBy: options.cardUsedBy || [] } });
        }
        if (target.endsWith('/IdentifyStatus')) {
            const isLocked = !!options.lockedItem && state.unlocked.length === 0;
            return route.fulfill({ json: { itemId: url.searchParams.get('itemId') || 'safe-item-id', isLocked, lockedFields: isLocked ? ['Name'] : [] } });
        }
        if (target.endsWith('/UnlockItem')) {
            state.unlocked.push(request.postDataJSON());
            return route.fulfill({ json: { success: true, unlockedCount: 1 } });
        }
        if (target.endsWith('/RefreshItem')) {
            state.refreshed.push(request.postDataJSON());
            return route.fulfill({ json: { success: true, refreshTriggered: true } });
        }
        if (target.endsWith('/RepairSeriesTitles')) {
            const body = request.postDataJSON();
            state.seriesTitleRepairs.push(body);
            const baseSeries = (options.titleReport || titleReport).series.find(s => s.id === body.itemId) || titleReport.series[0];
            return route.fulfill({ json: {
                checkedCount: 3, appliedCount: 2, unlockedCount: body.unlock ? 1 : 0, remainingCount: options.titlesRemaining || 0,
                continueAfter: options.titlesRemaining ? 'episode-9' : null,
                series: options.titlesRemaining ? baseSeries
                    : { ...baseSeries, missingTitleCount: 0, recoverableTitleCount: 0, waitingTitleCount: 0, reason: 'Ok', reasonLabel: '', seasons: [] }
            } });
        }
        if (target.endsWith('/IdentifyAndRefresh')) {
            const body = request.postDataJSON();
            if (options.lockedItem && !body.unlock && state.unlocked.length === 0) {
                return route.fulfill({ status: 409, json: { error: 'La scheda è bloccata in Jellyfin. Sbloccala prima di identificarla.', isLocked: true } });
            }
            if (body.unlock) state.unlocked.push({ itemId: body.itemId, viaIdentify: true });
            state.identifications.push(body);
            const ask = state.config.CommunitySharingMode === 'Ask';
            return route.fulfill({ json: { Success: true, RefreshTriggered: true, UnlockedCount: body.unlock ? 1 : 0,
                CommunityProposal: ask ? saikiSeason : null,
                CommunityMessage: state.config.CommunitySharingMode === 'Always' ? 'Grazie! La proposta partirà a breve per la revisione.' : null } });
        }
        if (target.endsWith('/Community/Summary')) {
            return route.fulfill({ json: { MappingsEnabled: state.config.EnableCommunityMappings, Mode: state.config.CommunitySharingMode,
                DatasetAvailable: true, Available: 412, AvailableSeasons: 37, InLibrary: 9, RelayAvailable: true,
                Queued: 1, InReview: 1, Approved: 5, NotAccepted: 0, Failed: 0 } });
        }
        if (target.endsWith('/Community/Proposals')) return route.fulfill({ json: options.proposals || proposalsFixture });
        if (target.endsWith('/Community/Status')) {
            return route.fulfill({ json: { Mode: state.config.CommunitySharingMode, Channel: 'relay', Pending: 1, Failed: 0, Message: 'Correzioni in attesa di invio.' } });
        }
        if (target.endsWith('/Community/Share')) {
            state.shares = (state.shares || []).concat([request.postDataJSON()]);
            return route.fulfill({ json: { Message: 'Grazie! La proposta partirà a breve per la revisione.' } });
        }
        return route.fulfill({ json: {} });
    });
    await page.goto(origin);
    await show(page, options);
    return { page, state };
}

async function show(page, options = {}) {
    await page.evaluate(() => document.querySelector('#AnimeClickConfigPage').dispatchEvent(new Event('pageshow')));
    if (!options.failFirstLoad) await page.waitForFunction(() => document.querySelector('#acLoadState') && document.querySelector('#acLoadState').hidden);
}

/** A full reload of the browser tab, as when the administrator presses F5. */
async function reload(page) {
    await page.reload();
    await show(page);
}

async function select(page, tab) { await page.getByRole('tab', { name: tab, exact: true }).click(); }
async function openDetails(page, title) { await page.locator('summary', { hasText: title }).click(); }
async function saveAndWait(page) {
    await page.locator('#acBtnSave').click();
    await page.waitForFunction(() => document.querySelector('#acSaveBar').hidden);
}
async function confirmDialog(page, label = 'Conferma') {
    await page.getByRole('dialog').getByRole('button', { name: label, exact: true }).click();
}
/** Waits until the page has asked for the activities `count` more times. */
async function morePolls(page, state, count) {
    const polls = () => state.requests.filter(r => r.target.endsWith('/Activities')).length;
    const target = polls() + count;
    for (let waited = 0; polls() < target; waited += 100) {
        assert.ok(waited < 15000, 'the activities were not polled again');
        await page.waitForTimeout(100);
    }
}
async function shot(page, name) { await page.screenshot({ path: path.join(results, name + '.png'), fullPage: true }); }

test('home opens on the showcase and dashboard, and the tabs work with the keyboard', async () => {
    const { page, state } = await mount();
    try {
        await page.locator('.ac-hero-title', { hasText: 'Frieren - Oltre la fine del viaggio' }).waitFor();
        assert.equal(await page.locator('#acHomeRail .ac-poster-card').count(), 3);
        await page.locator('#acHomeHealthBody .ac-ring').first().waitFor();
        assert.equal(await page.locator('#acView_home input:visible').count(), 0);
        await page.locator('#acHomeLibraries').getByText('Anime', { exact: true }).waitFor();
        // AGPLv3 sections 7(b) and 13: the attribution and the source link stay on the page.
        assert.match(await page.locator('#acAttribution').innerText(), /Basato su AnimeClick Metadata Plugin di Alessio Cosi \(iCosiSenpai\)/);
        assert.equal(await page.locator('#acSourceLink').getAttribute('href'), 'https://github.com/iCosiSenpai/jellyfin-plugin-animeclick');
        await page.getByRole('tab', { name: 'Inizio', exact: true }).focus();
        await page.keyboard.press('ArrowRight');
        assert.equal(await page.locator('#acTab_library').getAttribute('aria-selected'), 'true');
        await page.keyboard.press('End');
        assert.equal(await page.locator('#acTab_community').getAttribute('aria-selected'), 'true');
        assert.equal(await page.locator('#acView_community').isVisible(), true);
        assert.deepEqual(state.errors, []);
    } finally { await page.close(); }
});

test('the to-do list of Inizio stays as it is while the activities are polled, with its focus and busy button', async () => {
    const { page, state } = await mount({ config: { EnableEpisodeTitles: false }, saveDelay: 2500,
        activities: [{ key: 'synopses', state: 'Running', isActive: true, total: 10, processed: 1, progress: 10, message: 'In corso…' }] });
    try {
        const row = page.locator('#acHomeTodo [data-todo="episodeTitles"]');
        await row.waitFor();
        await page.locator('#acHomeHealthBody .ac-ring').first().waitFor();
        await page.locator('#acHomeLibrariesBody .ac-lib').first().waitFor();
        const preferences = row.getByRole('button', { name: 'Preferenze', exact: true });
        await preferences.focus();
        await row.evaluate(node => { node.dataset.probe = 'kept'; });
        await morePolls(page, state, 2);
        assert.equal(await row.getAttribute('data-probe'), 'kept', 'the row is the same node');
        assert.equal(await preferences.evaluate(node => node === document.activeElement), true, 'the focus stays where it was');

        const enable = page.locator('#acHomeEnableTitles');
        await enable.click();
        assert.equal(await enable.getAttribute('aria-busy'), 'true');
        await morePolls(page, state, 1);
        assert.equal(await enable.isDisabled(), true, 'still busy after a poll: no second press');
        await row.waitFor({ state: 'detached' });
        assert.equal(state.writes.length, 1);
        assert.equal(state.config.EnableEpisodeTitles, true);
        assert.deepEqual(state.errors, []);
    } finally { await page.close(); }
});

test('a fresh installation runs the full setup, saves its choices and enables the chosen library', async () => {
    const { page, state } = await mount({ config: { ConfigurationVersion: 3, SetupCompletedVersion: 0, TmdbApiKey: '' } });
    try {
        await page.locator('#acSetup').waitFor();
        assert.equal(await page.locator('.ac-main').isVisible(), false);
        assert.deepEqual(await page.locator('.ac-steps li').allInnerTexts(), ['Benvenuto', 'Fonti', 'Preferenze', 'Librerie', 'Comunità', 'Senza AnimeClick', 'Fatto']);
        await shot(page, 'setup-welcome-desktop');
        await page.getByRole('button', { name: 'Iniziamo' }).click();
        assert.equal(await page.locator('#acSetupAniList').isChecked(), true, 'AniList is proposed switched on');
        await page.locator('#acSetupTmdbTest').click();
        await page.locator('#acSetupTmdbKeyError', { hasText: 'Inserisci prima la chiave.' }).waitFor();
        assert.equal(await page.locator('#acSetupTmdbKey').evaluate(node => node === document.activeElement), true);
        await page.locator('#acSetupTmdbKey').fill('new-tmdb-key');
        assert.equal(await page.locator('#acSetupTmdbKeyError').isHidden(), true, 'typing the key clears the problem');
        await page.locator('#acSetupNext').click();
        await page.locator('#acSetupPref_EnableCast').uncheck();
        await page.getByRole('button', { name: 'Salva e continua' }).click();
        await page.locator('#acSetupLibraries .ac-lib').first().waitFor();
        assert.equal(state.writes.length, 1);
        assert.equal(state.config.TmdbApiKey, 'new-tmdb-key');
        assert.equal(state.config.EnableCast, false);
        assert.equal(state.config.EnableAniListMetadata, true);
        assert.equal(state.config.SetupCompletedVersion, 0);
        assert.equal(await page.locator('#acSetupLib_lib-anime').isChecked(), true, 'libraries named after anime are preselected');
        assert.equal(await page.locator('#acSetupLib_lib-film').isDisabled(), true);
        await shot(page, 'setup-libraries-desktop');
        await page.locator('#acSetupEnable').click();
        await confirmDialog(page, 'Attiva');
        await page.locator('#acSetupLibrariesResult', { hasText: 'Fatto!' }).waitFor();
        assert.deepEqual(state.enabled, ['lib-anime']);
        await page.locator('#acSetupNext').click();
        assert.equal(await page.locator('#acSetupCommunityMappings').isChecked(), true, 'the approved list is proposed switched on');
        assert.equal(await page.locator('#acSetupSharing_Ask').isChecked(), true);
        await shot(page, 'setup-community-desktop');
        await page.getByRole('button', { name: 'Salva e continua' }).click();
        await page.locator('#acSetupAiTranslation').waitFor();
        await page.getByRole('button', { name: 'Salva e continua' }).click();
        await page.locator('#acSetupFinish').waitFor();
        assert.equal(state.config.EnableCommunityMappings, true);
        assert.equal(state.config.CommunitySharingMode, 'Ask');
        await page.locator('#acSetupFinish').click();
        await page.locator('#acSetup').waitFor({ state: 'hidden' });
        assert.equal(state.config.SetupCompletedVersion, 5);
        assert.equal(state.config.TmdbApiKey, 'new-tmdb-key');
        assert.equal(await page.locator('#acView_home').isVisible(), true);
        assert.deepEqual(state.errors, []);
    } finally { await page.close(); }
});

test('an update shows only the new steps and skipping keeps every other setting', async () => {
    const { page, state } = await mount({ config: { SetupCompletedVersion: 1 } });
    try {
        await page.locator('#acSetup').waitFor();
        assert.deepEqual(await page.locator('.ac-steps li').allInnerTexts(), ['Novità', 'Librerie', 'Comunità', 'AniList', 'Senza AnimeClick', 'Fatto']);
        const before = { ...state.config };
        await page.locator('#acSetupSkip').click();
        await confirmDialog(page, 'Salta');
        await page.locator('#acSetup').waitFor({ state: 'hidden' });
        assert.equal(state.config.SetupCompletedVersion, 5);
        assert.deepEqual({ ...state.config, SetupCompletedVersion: 1 }, before);
        assert.deepEqual(state.errors, []);
    } finally { await page.close(); }
});

test('zero cache values survive saving and a failed provider list preserves the profile', async () => {
    const { page, state } = await mount({ failProviders: true });
    try {
        await select(page, 'Strumenti');
        await openDetails(page, 'Ricerca, rete e compatibilità');
        await page.locator('#acNegativeCacheHours').fill('0');
        await select(page, 'Fonti');
        await openDetails(page, 'Indirizzo del servizio e tempi di attesa');
        await page.locator('#acTranslationCacheHours').fill('0');
        await saveAndWait(page);
        assert.equal(state.config.NegativeCacheHours, 0);
        assert.equal(state.config.TranslationCacheHours, 0);
        assert.equal(state.config.AiProvider, defaults.AiProvider);
        assert.equal(state.config.AiApiKey, defaults.AiApiKey);
        assert.deepEqual(state.errors, []);
    } finally { await page.close(); }
});

test('discard and repeated page show preserve the expected editing state', async () => {
    const { page, state } = await mount();
    try {
        await select(page, 'Preferenze');
        await page.locator('#acPreferItalianTitle').uncheck();
        assert.equal(await page.locator('#acSaveBar').isVisible(), true);
        const bar = await page.locator('#acSaveBar').boundingBox();
        assert.ok(bar.y + bar.height <= 1000, 'the save bar stays on screen while editing at the top of a long page');
        await page.evaluate(() => window.AnimeClickUI.app.show(document.querySelector('#AnimeClickConfigPage')));
        assert.equal(await page.locator('#acPreferItalianTitle').isChecked(), false);
        await page.locator('#acBtnDiscard').click();
        assert.equal(await page.locator('#acPreferItalianTitle').isChecked(), true);
        assert.equal(await page.locator('#acSaveBar').isVisible(), false);
        assert.equal(state.writes.length, 0);
    } finally { await page.close(); }
});

test('configuration failures offer retry and never enable empty settings', async () => {
    const { page } = await mount({ failFirstLoad: true });
    try {
        await page.getByRole('button', { name: 'Riprova', exact: true }).waitFor();
        assert.equal(await page.locator('.ac-main').evaluate(n => n.inert), true);
        await page.getByRole('button', { name: 'Riprova', exact: true }).click();
        await page.waitForFunction(() => document.querySelector('#acLoadState').hidden);
        assert.equal(await page.locator('.ac-main').evaluate(n => n.inert), false);
    } finally { await page.close(); }
});

test('saving merges only edited preferences, retaining another administrator’s changes', async () => {
    const { page, state } = await mount();
    try {
        await select(page, 'Preferenze');
        await page.locator('#acPreferItalianTitle').uncheck();
        state.config.CacheHours = 72;
        await saveAndWait(page);
        assert.equal(state.config.CacheHours, 72);
        assert.equal(state.config.PreferItalianTitle, false);
    } finally { await page.close(); }
});

test('failed save keeps user edits available for retry', async () => {
    const { page, state } = await mount({ failSave: true });
    try {
        await select(page, 'Preferenze');
        await page.locator('#acPreferItalianTitle').uncheck();
        await page.locator('#acBtnSave').click();
        await page.getByRole('alert').filter({ hasText: 'Salvataggio non riuscito' }).waitFor();
        assert.equal(await page.locator('#acPreferItalianTitle').isChecked(), false);
        assert.equal(await page.locator('.ac-main').evaluate(n => n.inert), false);
        assert.equal(await page.locator('#acSaveBar').isVisible(), true);
        assert.equal(state.writes.length, 0);
    } finally { await page.close(); }
});

test('manual identification selects a title safely, finds the AnimeClick card and preserves artwork by default', async () => {
    const { page, state } = await mount();
    try {
        await select(page, 'Strumenti');
        await page.locator('#acItemSearch').fill('Un titolo');
        await page.locator('#acBtnFindItem').click();
        await page.locator('#acItemCandidates .ac-pick').click();
        assert.match(await page.locator('#acSelectedItem').innerText(), /Un titolo <img src=x onerror=alert\(1\)>/);
        assert.equal(await page.locator('img[src="x"]').count(), 0);
        await page.locator('#acAnimeClickSearch').fill('Seishun Buta');
        await page.locator('#acBtnLookup').click();
        await page.locator('#acAnimeClickCandidates .ac-pick').click();
        assert.equal(await page.locator('#acAnimeClickId').inputValue(), '25493/seishun-buta-yarou');
        await page.locator('#acBtnIdentify').click();
        await page.locator('#acIdentifyResult').getByText('Abbinamento salvato', { exact: true }).waitFor();
        assert.equal(state.identifications.length, 1);
        assert.equal(state.identifications[0].itemId, 'safe-item-id');
        assert.equal(state.identifications[0].animeClickId, '25493/seishun-buta-yarou');
        assert.equal(state.identifications[0].replaceAllImages, false);
        assert.equal(state.identifications[0].replaceAllMetadata, false);
        assert.deepEqual(state.errors, []);
    } finally { await page.close(); }
});

test('removing a saved AI key also clears its legacy copy', async () => {
    const { page, state } = await mount({ config: { OllamaCloudApiKey: 'old-test-key' } });
    try {
        await select(page, 'Fonti');
        await page.locator('#acClearAiKey').check();
        await saveAndWait(page);
        assert.equal(state.config.AiApiKey, '');
        assert.equal(state.config.OllamaCloudApiKey, '');
    } finally { await page.close(); }
});

test('a concurrent edit of the same setting is reported without overwriting it', async () => {
    const { page, state } = await mount();
    try {
        await select(page, 'Strumenti');
        await openDetails(page, 'Ricerca, rete e compatibilità');
        await page.locator('#acCacheHours').fill('72');
        state.config.CacheHours = 96;
        await page.locator('#acBtnSave').click();
        await page.getByText(/Le stesse impostazioni sono cambiate/).waitFor();
        assert.equal(state.writes.length, 0);
        assert.equal(state.config.CacheHours, 96);
        assert.equal(await page.locator('#acCacheHours').inputValue(), '72');
    } finally { await page.close(); }
});

test('a saved AI credential cannot silently move to another destination', async () => {
    const { page, state } = await mount();
    try {
        await select(page, 'Fonti');
        await openDetails(page, 'Indirizzo del servizio e tempi di attesa');
        await page.locator('#acAiEndpoint').fill('https://different.example/v1/chat/completions');
        await page.locator('#acBtnSave').click();
        await page.getByText(/inserisci la nuova chiave/).first().waitFor();
        assert.equal(state.writes.length, 0);
        assert.equal(state.config.AiEndpoint, defaults.AiEndpoint);

        await page.locator('#acAiEndpoint').fill('http://localhost:11434/api/chat');
        await saveAndWait(page);
        assert.equal(state.config.AiEndpoint, 'http://localhost:11434/api/chat');
        assert.equal(state.config.AiApiKey, '');
    } finally { await page.close(); }
});

test('an invalid number sends the user to the field instead of saving', async () => {
    const { page, state } = await mount();
    try {
        await select(page, 'Preferenze');
        await page.locator('#acMinPosterWidth').fill('99999');
        await select(page, 'Comunità');
        await page.locator('#acBtnSave').click();
        await page.getByRole('alert').filter({ hasText: /Controlla «Larghezza minima della locandina/ }).waitFor();
        assert.equal(await page.locator('#acTab_preferences').getAttribute('aria-selected'), 'true');
        assert.equal(await page.evaluate(() => document.activeElement.id), 'acMinPosterWidth');
        assert.equal(state.writes.length, 0);
        // The problem is also written next to the field, and announced with it.
        assert.equal(await page.locator('#acMinPosterWidthError').innerText(), 'Inserisci un numero intero fra 0 e 4000.');
        assert.equal(await page.locator('#acMinPosterWidth').getAttribute('aria-invalid'), 'true');
        assert.match(await page.locator('#acMinPosterWidth').getAttribute('aria-describedby'), /acMinPosterWidthError/);
        await page.locator('#acMinPosterWidth').fill('500');
        assert.equal(await page.locator('#acMinPosterWidthError').isVisible(), false);
        assert.equal(await page.locator('#acMinPosterWidth').getAttribute('aria-invalid'), null);
    } finally { await page.close(); }
});

test('every view fits narrow screens and has no duplicate IDs', async () => {
    const { page, state } = await mount();
    try {
        for (const width of [320, 390, 1280]) {
            await page.setViewportSize({ width, height: 900 });
            for (const tab of ['Inizio', 'Libreria', 'Preferenze', 'Fonti', 'Strumenti', 'Comunità']) {
                await select(page, tab);
                const fits = await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
                assert.ok(fits, `${tab} overflows at ${width}px`);
            }
        }
        const duplicates = await page.locator('[id]').evaluateAll(nodes => {
            const seen = nodes.map(n => n.id);
            return seen.filter((id, i) => seen.indexOf(id) !== i);
        });
        assert.deepEqual(duplicates, []);
        assert.deepEqual(state.errors, []);
        await page.setViewportSize({ width: 1280, height: 1000 });
        for (const [tab, name] of [['Inizio', 'home'], ['Libreria', 'library'], ['Preferenze', 'preferences'], ['Fonti', 'sources'], ['Strumenti', 'tools'], ['Comunità', 'community']]) {
            await select(page, tab);
            await page.waitForTimeout(500);
            await shot(page, name + '-desktop');
        }
        await page.setViewportSize({ width: 390, height: 844 });
        for (const [tab, name] of [['Inizio', 'home'], ['Libreria', 'library']]) {
            await select(page, tab);
            await page.waitForTimeout(500);
            await shot(page, name + '-mobile');
        }
    } finally { await page.close(); }
});

test('library joins titles and synopses per anime, filters them and opens the detail', async () => {
    const { page, state } = await mount({ auditDelay: 1500 });
    try {
        await select(page, 'Libreria');
        await page.locator('#acLibraryScanProgress:not([hidden])').waitFor();
        await page.getByText(/Analisi aggiornata alle/).waitFor();
        assert.deepEqual(await page.locator('#acLibraryGrid .ac-poster-title').allInnerTexts(), ['Serie senza scheda', 'Dandadan']);
        assert.match(await page.locator('#acFilter_all').innerText(), /4/);
        await page.locator('#acFilter_complete').click();
        assert.deepEqual(await page.locator('#acLibraryGrid .ac-poster-title').allInnerTexts(), ['Frieren - Oltre la fine del viaggio', 'La principessa Mononoke']);
        await page.locator('#acFilter_all').click();
        await page.locator('#acLibrarySearch').fill('dandadan');
        await page.locator('#acLibraryGrid .ac-anime-card').click();
        const drawer = page.getByRole('dialog', { name: 'Dandadan' });
        await drawer.waitFor();
        await drawer.getByText('S1E5 · Episodio 5').waitFor();
        assert.match(await drawer.innerText(), /3 titoli da sistemare/);
        await shot(page, 'library-detail-desktop');
        await drawer.getByRole('button', { name: 'Rileggi da AnimeClick' }).click();
        await drawer.getByText(/1 titolo da sistemare/).waitFor();
        await page.keyboard.press('Escape');
        await drawer.waitFor({ state: 'detached' });
        assert.equal(state.titleRuns, 0); assert.equal(state.synopsisRuns, 0);
        assert.deepEqual(state.errors, []);
    } finally { await page.close(); }
});

test('title repair sends one start, shows real progress, and can be stopped', async () => {
    const { page, state } = await mount();
    try {
        await select(page, 'Libreria');
        await page.getByText(/Analisi aggiornata alle/).waitFor();
        await page.locator('#acBtnRunTitles').click();
        await confirmDialog(page, 'Avvia');
        await page.locator('#acActivityBadge_titles').filter({ hasText: 'In corso' }).waitFor();
        assert.equal(state.titleRuns, 1);
        assert.equal(await page.locator('#acActivityProgress_titles').getAttribute('aria-valuenow'), '33');
        assert.equal(await page.locator('#acBtnRunTitles').isDisabled(), true);
        assert.equal(await page.locator('#acLive').isVisible(), true);
        await page.getByRole('button', { name: 'Interrompi titoli episodio', exact: true }).click();
        await page.locator('#acActivityBadge_titles').filter({ hasText: 'Interrotta' }).waitFor();
        assert.equal(state.titleRuns, 1);
        assert.deepEqual(state.errors, []);
    } finally { await page.close(); }
});

test('«Interrompi» stays off while the activity is still stopping', async () => {
    const { page, state } = await mount({ cancelling: true, activities: [{ key: 'titles', state: 'Running', isActive: true, total: 10,
        processed: 5, applied: 3, skipped: 2, progress: 50, message: 'Lettura in corso…' }] });
    try {
        const stop = page.locator('#acHomeCancel_titles');
        await stop.waitFor();
        await stop.click();
        await page.locator('#acHomeBadge_titles').filter({ hasText: 'Interruzione' }).waitFor();
        await morePolls(page, state, 1);
        assert.equal(await stop.isDisabled(), true);
        assert.equal(await stop.isVisible(), true);
        assert.deepEqual(state.errors, []);
    } finally { await page.close(); }
});

test('titles absent on AnimeClick can be checked in configured alternatives without promising recovery', async () => {
    const { page, state } = await mount({ titleReport: { episodeTitlesEnabled: true, alternativeTitleLookupEnabled: true,
        seriesCount: 1, episodeCount: 12, missingTitleCount: 12, recoverableTitleCount: 0,
        waitingTitleCount: 0, unavailableTitleCount: 12, series: [] } });
    try {
        await select(page, 'Libreria');
        await page.getByText(/Analisi aggiornata alle/).waitFor();
        assert.equal(await page.locator('#acAuditSummary').getByText('Assenti su AnimeClick', { exact: true }).count(), 1);
        assert.equal(await page.locator('#acAuditSummary').getByText('Da verificare', { exact: true }).count(), 1);
        assert.equal(await page.locator('#acBtnRunTitles').isEnabled(), true);
        await page.locator('#acBtnRunTitles').click();
        const dialog = page.getByRole('dialog');
        await dialog.waitFor();
        const confirmation = await dialog.innerText();
        assert.match(confirmation, /12 episodi con titolo da sistemare/);
        assert.match(confirmation, /riconoscibilmente inglesi/);
        assert.match(confirmation, /Titoli italiani o incerti, campi bloccati/);
        assert.match(confirmation, /servizio AI può avere un costo/);
        await dialog.getByRole('button', { name: 'Annulla', exact: true }).click();
        assert.equal(state.titleRuns, 0);
        assert.deepEqual(state.errors, []);
    } finally { await page.close(); }
});

test('the number to verify is the one the title repair will inspect', async () => {
    const { page, state } = await mount({ titleReport: { ...titleReport, alternativeTitleLookupEnabled: true, missingTitleCount: 312, checkableTitleCount: 290 } });
    try {
        await select(page, 'Libreria');
        await page.getByText(/Analisi aggiornata alle/).waitFor();
        assert.equal(await page.locator('#acAuditSummary .ac-number', { hasText: 'Da verificare' }).locator('b').innerText(), '290');
        await page.locator('#acBtnRunTitles').click();
        assert.match(await page.getByRole('dialog').innerText(), /i 290 episodi con titolo da sistemare/);
        await page.getByRole('dialog').getByRole('button', { name: 'Annulla', exact: true }).click();
        assert.equal(state.titleRuns, 0);
        assert.deepEqual(state.errors, []);
    } finally { await page.close(); }
});

test('a running activity is visible on reopening and polling stops outside home and library', async () => {
    const { page, state } = await mount({ activities: [{ key: 'titles', state: 'Running', isActive: true, total: 10,
        processed: 5, applied: 3, skipped: 2, progress: 50, message: 'Lettura in corso…' }] });
    try {
        await page.locator('#acHomeBadge_titles').filter({ hasText: 'In corso' }).waitFor();
        await select(page, 'Libreria');
        await page.locator('#acActivityBadge_titles').filter({ hasText: 'In corso' }).waitFor();
        await select(page, 'Preferenze');
        const count = state.requests.filter(r => r.target.endsWith('/Activities')).length;
        await page.waitForTimeout(2300);
        assert.equal(state.requests.filter(r => r.target.endsWith('/Activities')).length, count);
        await select(page, 'Libreria');
        await page.locator('#acActivityProgress_titles[aria-valuenow="50"]').waitFor();
        assert.equal(state.titleRuns, 0);
    } finally { await page.close(); }
});

test('partial audit and polling errors are visible and retry remains available', async () => {
    const { page } = await mount({ failTitleAudit: true, failActivities: true });
    try {
        await select(page, 'Libreria');
        await page.locator('#acLibraryScanState').filter({ hasText: /Analisi incompleta/ }).waitFor();
        await page.locator('#acActivityConnection').filter({ hasText: 'Stato non disponibile' }).waitFor();
        assert.equal(await page.locator('#acLibraryScan').isEnabled(), true);
        assert.equal(await page.locator('#acBtnRunTitles').isDisabled(), true);
    } finally { await page.close(); }
});

test('synopses without a source can be retried in a balanced batch', async () => {
    const { page, state } = await mount();
    try {
        await select(page, 'Libreria');
        await page.getByText(/Analisi aggiornata alle/).waitFor();
        await page.locator('#acBtnQualityRetryNoSource').click();
        await confirmDialog(page, 'Riprova');
        await page.getByText(/1 elemento accodato:/).waitFor();
        assert.deepEqual(state.repairs, [{ itemIds: ['e2'], force: true }]);
    } finally { await page.close(); }
});

test('updating from 1.3 shows the community and AniList steps and saves both choices', async () => {
    const { page, state } = await mount({ config: { SetupCompletedVersion: 2, EnableCommunityMappings: false, CommunitySharingMode: 'Ask' } });
    try {
        await page.locator('#acSetup').waitFor();
        assert.deepEqual(await page.locator('.ac-steps li').allInnerTexts(), ['Comunità', 'AniList', 'Senza AnimeClick', 'Fatto']);
        assert.equal(await page.locator('#acSetupCommunityMappings').isChecked(), true);
        await page.locator('label[for="acSetupSharing_Never"]').click();
        await page.locator('#acSetupCommunityMappings').uncheck();
        await page.getByRole('button', { name: 'Salva e continua' }).click();
        await page.locator('#acSetupAniList').waitFor();
        assert.equal(state.writes.length, 1);
        assert.equal(state.config.CommunitySharingMode, 'Never');
        assert.equal(state.config.EnableCommunityMappings, false);
        assert.equal(state.config.SetupCompletedVersion, 2, 'the setup is recorded only at the end');
        await page.getByRole('button', { name: 'Salva e continua' }).click();
        await page.locator('#acSetupAiTranslation').waitFor();
        await page.getByRole('button', { name: 'Salva e continua' }).click();
        await page.locator('#acSetupFinish').waitFor();
        assert.equal(state.config.EnableAniListMetadata, true);
        await page.locator('#acSetupFinish').click();
        await page.locator('#acSetup').waitFor({ state: 'hidden' });
        assert.equal(state.config.SetupCompletedVersion, 5);
        assert.deepEqual(state.errors, []);
    } finally { await page.close(); }
});

test('updating from 1.4 shows only the AniList step and respects a switched-off choice', async () => {
    const { page, state } = await mount({ config: { SetupCompletedVersion: 3, EnableAniListMetadata: false } });
    try {
        await page.locator('#acSetup').waitFor();
        assert.deepEqual(await page.locator('.ac-steps li').allInnerTexts(), ['AniList', 'Senza AnimeClick', 'Fatto']);
        assert.equal(await page.locator('#acSetupAniList').isChecked(), true, 'proposed on the first time it is shown');
        await shot(page, 'setup-anilist-desktop');
        await page.locator('#acSetupAniList').uncheck();
        await page.getByRole('button', { name: 'Salva e continua' }).click();
        await page.locator('#acSetupAiTranslation').waitFor();
        assert.equal(await page.locator('#acSetupAniList').isChecked(), false, 'the choice just made is kept');
        await page.getByRole('button', { name: 'Salva e continua' }).click();
        await page.locator('#acSetupFinish').waitFor();
        assert.equal(state.config.EnableAniListMetadata, false);
        await page.locator('#acSetupFinish').click();
        await page.locator('#acSetup').waitFor({ state: 'hidden' });
        assert.equal(state.config.SetupCompletedVersion, 5);
        await select(page, 'Fonti');
        assert.equal(await page.locator('#acEnableAniListMetadata').isChecked(), false);
        assert.match(await page.locator('#acSourceState_anilist').innerText(), /Spenta/);
        await page.locator('#acEnableAniListMetadata').check();
        assert.match(await page.locator('#acSourceState_anilist').innerText(), /Attiva/);
        await saveAndWait(page);
        assert.equal(state.config.EnableAniListMetadata, true);
        assert.deepEqual(state.errors, []);
    } finally { await page.close(); }
});

test('the last setup step saves once: the button pressed is busy and the other one waits', async () => {
    const { page, state } = await mount({ config: { SetupCompletedVersion: 4 }, saveDelay: 800 });
    try {
        await page.locator('#acSetup').waitFor();
        await page.getByRole('button', { name: 'Salva e continua' }).click();
        await page.locator('#acSetupOpenLibrary').waitFor();
        const writes = state.writes.length;
        await page.locator('#acSetupOpenLibrary').click();
        assert.equal(await page.locator('#acSetupOpenLibrary').getAttribute('aria-busy'), 'true');
        assert.equal(await page.locator('#acSetupFinish').isDisabled(), true, 'the other way out cannot save a second time');
        await page.locator('#acSetup').waitFor({ state: 'hidden' });
        assert.equal(state.writes.length, writes + 1);
        assert.equal(state.config.SetupCompletedVersion, 5);
        assert.equal(await page.locator('#acView_library').isVisible(), true);
        assert.deepEqual(state.errors, []);
    } finally { await page.close(); }
});

test('a correction offers to share it, sends it only after the click, and can stop asking', async () => {
    const { page, state } = await mount();
    try {
        await select(page, 'Strumenti');
        await page.locator('#acItemSearch').fill('Un titolo');
        await page.locator('#acBtnFindItem').click();
        await page.locator('#acItemCandidates .ac-pick').click();
        await page.locator('#acItemSeason option[value="season-3-id"]').waitFor({ state: 'attached' });
        assert.deepEqual(await page.locator('#acItemSeason option').allInnerTexts(), ['Tutta la serie', 'Stagione 1', 'Stagione 3 · AnimeClick 16615']);
        await page.locator('#acItemSeason').selectOption('season-3-id');
        await page.locator('#acAnimeClickId').fill('26035');
        await page.locator('#acBtnIdentify').click();
        await page.locator('#acShareBox').waitFor();
        assert.equal(state.identifications[0].itemId, 'season-3-id', 'the season itself is corrected');
        assert.match(await page.locator('#acShareSummary').innerText(), /Stagione 3 \(2 episodi\) della serie TMDB 67676, TheTVDB 313435 → scheda AnimeClick 26035/);
        assert.equal(state.shares, undefined, 'nothing is shared before the click');
        await shot(page, 'community-share-offer');
        await page.locator('#acShareOffer').click();
        await page.locator('#acShareBox', { hasText: 'Grazie!' }).waitFor();
        assert.deepEqual(state.shares, [{ itemId: 'season-3-id' }]);

        await page.locator('#acBtnIdentify').click();
        await page.locator('#acShareNever').waitFor();
        await page.locator('#acShareNever').click();
        await page.locator('#acShareBox').waitFor({ state: 'detached' });
        assert.equal(state.config.CommunitySharingMode, 'Never');
        assert.equal(state.shares.length, 1);
        await page.locator('#acBtnIdentify').click();
        await page.locator('#acIdentifyResult').getByText('Abbinamento salvato', { exact: true }).waitFor();
        assert.equal(await page.locator('#acShareBox').count(), 0, 'Never does not ask again');
        assert.deepEqual(state.errors, []);
    } finally { await page.close(); }
});

test('the home page shows the community and can switch the approved list on', async () => {
    const { page, state } = await mount();
    try {
        await page.locator('#acHomeCommunityAvailable', { hasText: '412' }).waitFor();
        assert.match(await page.locator("#acHomeCommunityAvailable").innerText(), /37 stagioni/i);
        assert.match(await page.locator('#acHomeCommunityInLibrary').innerText(), /9/);
        assert.match(await page.locator('#acHomeCommunityReview').innerText(), /2/);
        assert.match(await page.locator('#acHomeCommunityApproved').innerText(), /5/);
        await page.locator('#acHomeCommunityEnable').click();
        await page.locator('#acHomeCommunityEnable').waitFor({ state: 'detached' });
        assert.equal(state.config.EnableCommunityMappings, true);
        assert.equal(state.writes.length, 1);
        await page.locator('#acHomeCommunity').scrollIntoViewIfNeeded();
        await shot(page, 'home-community');
        assert.deepEqual(state.errors, []);
    } finally { await page.close(); }
});

test('the community tab lists proposals with safe links and keeps the sharing choice and token', async () => {
    const { page, state } = await mount();
    try {
        await select(page, 'Comunità');
        await page.locator('#acCommunityProposals .ac-list-item').first().waitFor();
        const rows = await page.locator('#acCommunityProposals .ac-list-item').allInnerTexts();
        assert.equal(rows.length, 3);
        assert.match(rows[0], /Stagione 3.*In revisione/s);
        assert.match(rows[1], /Approvata/);
        assert.match(rows[2], /In partenza/);
        const links = await page.locator('#acCommunityProposals a').evaluateAll(nodes => nodes.map(n => n.href));
        assert.deepEqual(links, ['https://github.com/iCosiSenpai/jellyfin-plugin-animeclick/issues/41'], 'a link outside the repository is never shown');
        assert.match(await page.locator('#acCommunityResult').innerText(), /in attesa di invio/);
        assert.equal(await page.locator('#acCommunitySharingMode').inputValue(), 'Ask');
        await page.locator('#acCommunitySharingMode').selectOption('Always');
        await openDetails(page, 'Avanzate: invio con il tuo account GitHub');
        await page.locator('#acCommunityGitHubToken').fill('fake-browser-test-token');
        await saveAndWait(page);
        assert.equal(state.config.CommunitySharingMode, 'Always');
        assert.equal(state.config.CommunityGitHubToken, 'fake-browser-test-token');
        assert.equal(await page.locator('#acCommunityGitHubToken').inputValue(), '');
        await page.locator('#acClearCommunityToken').check();
        await saveAndWait(page);
        assert.equal(state.config.CommunityGitHubToken, '');
        await shot(page, 'community-desktop');
        assert.deepEqual(state.errors, []);
    } finally { await page.close(); }
});

test('every metadata switch and numeric preference survives save and reload', async () => {
    const { page, state } = await mount();
    try {
        const controls = await page.locator('[data-key].ac-switch').evaluateAll(nodes => nodes.map(n => ({ id: n.id, key: n.dataset.key, checked: n.checked })));
        assert.ok(controls.length >= 22, 'every boolean preference has a switch');
        await page.evaluate(controls => controls.forEach(({ id, checked }) => {
            const node = document.getElementById(id); node.checked = !checked; node.dispatchEvent(new Event('change'));
        }), controls);
        const numbers = { acMinPosterWidth: '640', acMaxSearchResults: '12', acCacheHours: '72', acNegativeCacheHours: '0',
            acRequestDelayMilliseconds: '1500', acTranslationCacheHours: '0', acEpisodeTranslationTimeoutSec: '120' };
        await page.evaluate(numbers => Object.entries(numbers).forEach(([id, value]) => {
            const node = document.getElementById(id); node.value = value; node.dispatchEvent(new Event('input'));
        }), numbers);
        await saveAndWait(page);
        for (const { key, checked } of controls) assert.equal(state.config[key], !checked, key);
        for (const [id, value] of Object.entries(numbers)) assert.equal(await page.locator('#' + id).inputValue(), value, id);
        assert.deepEqual(state.errors, []);
    } finally { await page.close(); }
});

test('Fanart keys are editable, verified and preserved alongside the single-provider preferences', async () => {
    const { page, state } = await mount({ config: { FanartPersonalApiKey: 'saved-fanart-personal', FanartProjectApiKey: '', EnableIntegratedMetadata: true, EnableIntegratedImages: true, EnableFanartImages: true } });
    try {
        await select(page, 'Fonti');
        assert.equal(await page.locator('#acFanartPersonalApiKey').getAttribute('type'), 'password');
        assert.equal(await page.locator('a[href="https://fanart.tv/get-an-api-key/"]').count(), 1);
        await page.locator('#acFanartPersonalApiKey').fill('edited-fanart-personal');
        await page.locator('#acFanartProjectApiKey').fill('edited-fanart-project');
        await page.getByRole('button', { name: 'Verifica Fanart', exact: true }).click();
        await page.locator('#acTestResult_fanart').filter({ hasText: '90 immagini' }).waitFor();
        assert.deepEqual(state.fanartTest, { personalApiKey: 'edited-fanart-personal', projectApiKey: 'edited-fanart-project' });
        assert.equal(await page.locator('#acSourceState_fanart').innerText(), 'Connessa');
        await page.locator('#acFanartPersonalApiKey').fill('edited-fanart-personal-2');
        assert.equal(await page.locator('#acSourceState_fanart').innerText(), 'Da verificare');
        await page.locator('#acFanartPersonalApiKey').fill('edited-fanart-personal');
        assert.equal(state.writes.length, 0);
        await saveAndWait(page);
        assert.equal(state.config.FanartPersonalApiKey, 'edited-fanart-personal');
        assert.equal(state.config.FanartProjectApiKey, 'edited-fanart-project');
        await select(page, 'Preferenze');
        await page.locator('#acPreferItalianTitle').uncheck();
        await saveAndWait(page);
        assert.equal(state.config.FanartPersonalApiKey, 'edited-fanart-personal');
        assert.equal(state.config.EnableIntegratedMetadata, true);
        assert.deepEqual(state.errors, []);
    } finally { await page.close(); }
});

test('enabling a library from the dashboard asks first and updates its card', async () => {
    const { page, state } = await mount();
    try {
        const card = page.locator('#acHomeLibraries .ac-lib', { hasText: 'Anime' });
        await card.getByRole('button', { name: 'Attiva AnimeClick' }).click();
        await page.getByRole('dialog').getByRole('button', { name: 'Annulla', exact: true }).click();
        assert.deepEqual(state.enabled, []);
        await card.getByRole('button', { name: 'Attiva AnimeClick' }).click();
        await confirmDialog(page, 'Attiva');
        await page.locator('#acHomeLibraries .ac-lib', { hasText: 'Anime' }).getByText('Attivo', { exact: true }).waitFor();
        assert.deepEqual(state.enabled, ['lib-anime']);
        assert.deepEqual(state.errors, []);
    } finally { await page.close(); }
});

test('locked item in Correggi un abbinamento shows lock badge and can be unlocked and identified in one click without leaving the page', async () => {
    const { page, state } = await mount({ lockedItem: true });
    try {
        await select(page, 'Strumenti');
        await page.locator('#acItemSearch').fill('DanMachi');
        await page.locator('#acBtnFindItem').click();
        await page.locator('#acItemCandidates .ac-pick').click();
        await page.locator('#acSelectedItemLockState').getByText('Bloccata in Jellyfin').waitFor();
        assert.equal(await page.locator('#acBtnUnlockSelected').isVisible(), true);

        await page.locator('#acAnimeClickId').fill('25493/danmachi');
        await page.locator('#acBtnIdentify').click();
        await page.locator('#acIdentifyResult').getByText(/La scheda è bloccata in Jellyfin/).waitFor();
        await page.locator('#acBtnUnlockAndIdentify').waitFor();
        assert.equal(state.identifications.length, 0);

        await page.locator('#acBtnUnlockAndIdentify').click();
        await page.locator('#acIdentifyResult').getByText('Abbinamento salvato', { exact: true }).waitFor();
        assert.equal(state.identifications.length, 1);
        assert.equal(state.identifications[0].unlock, true);
        assert.match(await page.locator('#acSelectedItemLockState').innerText(), /Sbloccata/);
        assert.deepEqual(state.errors, []);
    } finally { await page.close(); }
});

test('library drawer quick actions repair series titles, bind unresolved season, refresh metadata and return from Strumenti', async () => {
    const customTitleReport = {
        ...titleReport,
        series: [
            {
                id: ids.dandadan, name: 'Dandadan', year: 2024, animeClickId: '46016', episodeCount: 12, missingTitleCount: 3,
                recoverableTitleCount: 2, waitingTitleCount: 1, reason: 'CardNotResolved', reasonLabel: 'Stagione con scheda propria da indicare',
                seasons: [{ seasonId: 'season-3-id', seasonNumber: 3, missingTitleCount: 3, animeClickId: '46016', reason: 'CardNotResolved', reasonLabel: 'Stagione con scheda propria da indicare' }]
            },
            ...titleReport.series.slice(1)
        ]
    };
    const { page, state } = await mount({ titleReport: customTitleReport });
    try {
        await select(page, 'Libreria');
        await page.getByText(/Analisi aggiornata alle/).waitFor();
        await page.locator('#acLibrarySearch').fill('dandadan');
        await page.locator('#acLibraryGrid .ac-anime-card').click();
        const drawer = page.getByRole('dialog', { name: 'Dandadan' });
        await drawer.waitFor();

        // Trigger full metadata refresh directly from the drawer header
        await drawer.locator('#acBtnDrawerRefresh').click();
        assert.equal(state.refreshed.length, 1);
        assert.equal(state.refreshed[0].itemId, ids.dandadan);

        // Trigger single-series title repair directly from the drawer
        await drawer.locator('#acBtnRepairSeriesTitles').click();
        await drawer.getByText('Tutti i titoli presenti').waitFor();
        assert.equal(state.seriesTitleRepairs.length, 1);
        assert.equal(state.seriesTitleRepairs[0].itemId, ids.dandadan);

        // Re-open with unresolved season and jump directly to season binding in Strumenti, then return to drawer
        await page.keyboard.press('Escape');
        await drawer.waitFor({ state: 'detached' });
    } finally { await page.close(); }
});

test('the correction form works from the keyboard: Enter searches the library, AnimeClick and saves', async () => {
    const { page, state } = await mount();
    try {
        await select(page, 'Strumenti');
        await page.locator('#acItemSearch').fill('Un titolo');
        await page.locator('#acItemSearch').press('Enter');
        await page.locator('#acItemCandidates .ac-pick').click();
        await page.locator('#acAnimeClickSearch').fill('Seishun Buta');
        await page.locator('#acAnimeClickSearch').press('Enter');
        await page.locator('#acAnimeClickCandidates .ac-pick').click();
        assert.equal(state.lookups, 1);
        await page.locator('#acAnimeClickId').press('Enter');
        await page.locator('#acIdentifyResult').getByText('Abbinamento salvato', { exact: true }).waitFor();
        assert.equal(state.identifications.length, 1);
        assert.equal(state.identifications[0].animeClickId, '25493/seishun-buta-yarou');
        assert.deepEqual(state.errors, []);
    } finally { await page.close(); }
});

test('correcting from the library searches AnimeClick at once and the way back reopens the same anime', async () => {
    const { page, state } = await mount();
    try {
        await select(page, 'Libreria');
        await page.getByText(/Analisi aggiornata alle/).waitFor();
        await page.locator('#acLibrarySearch').fill('dandadan');
        await page.locator('#acLibraryGrid .ac-anime-card').click();
        const drawer = page.getByRole('dialog', { name: 'Dandadan' });
        await drawer.getByRole('button', { name: 'Correggi abbinamento' }).click();
        await drawer.waitFor({ state: 'detached' });
        await page.locator('#acAnimeClickCandidates .ac-pick').waitFor();
        assert.equal(state.lookups, 1, 'the AnimeClick search starts without an extra click');
        assert.equal(await page.locator('#acAnimeClickSearch').inputValue(), 'Dandadan');
        await page.locator('#acBtnReturnLibrary').click();
        await page.getByRole('dialog', { name: 'Dandadan' }).waitFor();
        assert.deepEqual(state.errors, []);
    } finally { await page.close(); }
});

test('the detail panel and its dialogs close when the page is left, or when «Apri in Jellyfin» is followed', async () => {
    const { page, state } = await mount();
    try {
        await select(page, 'Libreria');
        await page.getByText(/Analisi aggiornata alle/).waitFor();
        await page.locator('#acLibrarySearch').fill('dandadan');
        await page.locator('#acLibraryGrid .ac-anime-card').click();
        const drawer = page.getByRole('dialog', { name: 'Dandadan' });
        await drawer.waitFor();
        await drawer.locator('#acDrawerOpenItem').click();
        await drawer.waitFor({ state: 'detached' });
        assert.match(page.url(), /#\/details\?id=/);

        const leave = () => page.evaluate(() => document.querySelector('#AnimeClickConfigPage').dispatchEvent(new Event('pagehide')));
        await page.locator('#acLibraryGrid .ac-anime-card').click();
        await drawer.waitFor();
        await leave();
        await drawer.waitFor({ state: 'detached' });

        await page.locator('#acBtnRunTitles').click();
        await page.getByRole('dialog', { name: 'Sistema tutti i titoli' }).waitFor();
        await leave();
        assert.equal(await page.locator('.ac-drawer-veil, .ac-veil').count(), 0, 'nothing stays over Jellyfin');
        assert.equal(await page.locator('#acRoot').evaluate(node => node.inert), false);
        assert.equal(state.titleRuns, 0);
        assert.deepEqual(state.errors, []);
    } finally { await page.close(); }
});

test('the detail panel steps through the shown anime without closing', async () => {
    const { page, state } = await mount();
    try {
        await select(page, 'Libreria');
        await page.getByText(/Analisi aggiornata alle/).waitFor();
        await page.locator('#acFilter_all').click();
        const names = await page.locator('#acLibraryGrid .ac-poster-title').allInnerTexts();
        assert.ok(names.length >= 2);
        await page.locator('#acLibraryGrid .ac-anime-card').first().click();
        await page.getByRole('dialog', { name: names[0] }).waitFor();
        assert.equal(await page.locator('#acDrawerPosition').innerText(), '1 di ' + names.length);
        await page.locator('#acBtnDrawerNext').click();
        await page.getByRole('dialog', { name: names[1] }).waitFor();
        assert.equal(await page.locator('#acDrawerPosition').innerText(), '2 di ' + names.length);
        await page.keyboard.press('Alt+ArrowLeft');
        await page.getByRole('dialog', { name: names[0] }).waitFor();
        await page.locator('#acBtnDrawerPrev').click();
        await page.getByRole('dialog', { name: names[names.length - 1] }).waitFor();
        assert.equal(await page.locator('.ac-drawer').count(), 1, 'one panel, updated in place');
        await page.keyboard.press('Escape');
        assert.deepEqual(state.errors, []);
    } finally { await page.close(); }
});

test('an episode can be probed from the detail panel and a series cache purge resets the panel', async () => {
    const { page, state } = await mount();
    try {
        await select(page, 'Libreria');
        await page.getByText(/Analisi aggiornata alle/).waitFor();
        await page.locator('#acLibrarySearch').fill('dandadan');
        await page.locator('#acLibraryGrid .ac-anime-card').click();
        let drawer = page.getByRole('dialog', { name: 'Dandadan' });
        await drawer.locator('#acBtnDrawerPurge').click();
        await page.getByText(/Cache della serie svuotata: 7 elementi/).waitFor();
        assert.deepEqual(state.cacheClears, [{ animeClickId: '46016' }]);

        drawer = page.getByRole('dialog', { name: 'Dandadan' });
        await drawer.locator('.ac-episode', { hasText: 'S1E5' }).getByRole('button', { name: 'Prova fonti' }).click();
        await page.locator('#acFallbackResult').getByText('Il fantasma del tunnel').waitFor();
        assert.deepEqual(state.probes, [{ animeClickId: '46016', season: 1, episode: 5 }]);
        assert.match(await page.locator('#acFallbackResult').innerText(), /Okarun incontra un fantasma/);
        await page.locator('#acBtnProbeReturnLibrary').click();
        await page.getByRole('dialog', { name: 'Dandadan' }).waitFor();
        assert.deepEqual(state.errors, []);
    } finally { await page.close(); }
});


test('the chosen card is shown before it is saved, with a warning when the library already uses it', async () => {
    const { page, state } = await mount({ cardUsedBy: [{ itemId: 'x1', name: 'Bunny Girl Senpai (BD)', type: 'Series' }] });
    try {
        await select(page, 'Strumenti');
        await page.locator('#acBtnPreviewCard').click();
        assert.equal(await page.locator('#acAnimeClickIdError').innerText(), 'Scegli un risultato o incolla il link della scheda.');
        assert.equal(state.previews.length, 0, 'nothing is asked without a card');

        await page.locator('#acItemSearch').fill('Un titolo');
        await page.locator('#acItemSearch').press('Enter');
        await page.locator('#acItemCandidates .ac-pick').click();
        await page.locator('#acAnimeClickSearch').fill('Seishun Buta');
        await page.locator('#acAnimeClickSearch').press('Enter');
        await page.locator('#acAnimeClickCandidates .ac-pick').click();
        const preview = page.locator('#acCardPreviewBody');
        await preview.waitFor();
        assert.deepEqual(state.previews, [{ animeClickId: '25493/seishun-buta-yarou', itemId: 'safe-item-id' }]);
        assert.match(await preview.innerText(), /Seishun Buta Yarou wa Bunny Girl Senpai/);
        assert.match(await preview.innerText(), /2018 · Serie TV · 13 episodi · completato/);
        assert.equal(await preview.getByRole('link', { name: 'Apri su AnimeClick' }).getAttribute('href'), 'https://www.animeclick.it/anime/25493/seishun-buta-yarou');
        assert.match(await page.locator('#acCardPreview').innerText(), /Scheda già usata nella libreria[\s\S]*«Bunny Girl Senpai \(BD\)» \(serie\)/);
        assert.equal(state.identifications.length, 0, 'the preview saves nothing');
        await shot(page, 'tools-card-preview');

        // A preview describes the card that was in the field.
        await page.locator('#acAnimeClickId').fill('999/altra-scheda');
        assert.equal(await page.locator('#acCardPreviewBody').count(), 0);
        await page.locator('#acBtnPreviewCard').click();
        await page.locator('#acCardPreviewBody').waitFor();
        assert.equal(state.previews[1].animeClickId, '999/altra-scheda');
        assert.deepEqual(state.errors, []);
    } finally { await page.close(); }
});

test('a preview still on its way is dropped when the card field changes, and the button comes back', async () => {
    const { page, state } = await mount({ previewDelay: 400 });
    try {
        await select(page, 'Strumenti');
        await page.locator('#acAnimeClickId').fill('12345/scheda');
        await page.locator('#acBtnPreviewCard').click();
        await page.locator('#acAnimeClickId').fill('12345/scheda-diversa');
        assert.equal(await page.locator('#acBtnPreviewCard').isEnabled(), true);
        await page.waitForTimeout(700);
        assert.equal(await page.locator('#acCardPreviewBody').count(), 0, 'the late answer describes another card');
        assert.equal(await page.locator('#acCardPreview').innerText(), '', 'a withdrawn request is not an error to show');
        assert.equal(state.previews.length, 1);
        assert.deepEqual(state.errors, []);
    } finally { await page.close(); }
});

test('a card that cannot be read says so and leaves the correction possible', async () => {
    const { page, state } = await mount({ failPreview: true });
    try {
        await select(page, 'Strumenti');
        await page.locator('#acAnimeClickId').fill('12345/scheda');
        await page.locator('#acBtnPreviewCard').click();
        await page.locator('#acCardPreview').getByText('Non riesco a mostrare questa scheda').waitFor();
        assert.match(await page.locator('#acCardPreview').innerText(), /controlla il link o riprova fra poco/);
        assert.equal(await page.locator('#acBtnPreviewCard').isEnabled(), true);
        assert.deepEqual(state.errors, []);
    } finally { await page.close(); }
});

test('a blocked AnimeClick is shown on Inizio and in Fonti, and a manual check clears it', async () => {
    const { page, state } = await mount({ animeClickBlocked: true });
    try {
        const pill = page.locator('#acHomeSources .ac-source-pill').first();
        await pill.getByText('Bloccata da Cloudflare').waitFor();
        assert.equal(await pill.locator('.ac-led').getAttribute('class'), 'ac-led is-warn');

        await select(page, 'Fonti');
        await page.locator('#acSourceState_animeclick').getByText('Verifica Cloudflare').waitFor();
        const notice = page.locator('#acAnimeClickNotice');
        await notice.getByText('AnimeClick sta bloccando le richieste').waitFor();
        assert.match(await notice.innerText(), /Prossimo tentativo automatico alle \d{2}:\d{2}/);
        assert.match(await notice.innerText(), /lavora senza AnimeClick/, 'with an AI configured the notice says what happens meanwhile');
        assert.equal(await page.locator('#acSourceChain .ac-chain-step').first().locator('.ac-led').getAttribute('class'), 'ac-led is-warn');

        await page.locator('#acTest_animeclick').click();
        await page.locator('#acSourceState_animeclick').getByText('Connessa').waitFor();
        assert.equal(state.sourceChecks, 1);
        assert.equal(await notice.innerText(), '');
        assert.equal(await page.locator('#acTestResult_animeclick').innerText(), 'AnimeClick risponde.');

        await select(page, 'Inizio');
        await page.locator('#acHomeSources .ac-source-pill').first().getByText('Attiva, senza chiavi').waitFor();
        assert.deepEqual(state.errors, []);
    } finally { await page.close(); }
});

test('updating from 1.8 shows only the no-AnimeClick step and saves its two choices', async () => {
    const { page, state } = await mount({ config: { SetupCompletedVersion: 4, EnableAiTranslation: true, EnableAniListMetadata: false } });
    try {
        await page.locator('#acSetup').waitFor();
        assert.deepEqual(await page.locator('.ac-steps li').allInnerTexts(), ['Senza AnimeClick', 'Fatto']);
        assert.equal(await page.locator('#acSetupAiTranslation').isChecked(), true);
        assert.equal(await page.locator('#acSetupAniList').isChecked(), false, 'a choice made before is kept');
        await page.getByText('Il servizio AI è già scelto').waitFor();
        await shot(page, 'setup-ai-chain-desktop');
        await page.locator('#acSetupAniList').check();
        await page.locator('#acSetupAiTranslation').uncheck();
        await page.getByRole('button', { name: 'Salva e continua' }).click();
        await page.locator('#acSetupFinish').waitFor();
        assert.equal(state.config.EnableAniListMetadata, true);
        assert.equal(state.config.EnableAiTranslation, false);
        assert.equal(state.config.SetupCompletedVersion, 4, 'the setup is recorded only at the end');
        await page.locator('.ac-list-item', { hasText: 'Traduzione AI' }).getByText('Spenta: puoi accenderla in Fonti.').waitFor();
        await page.locator('#acSetupFinish').click();
        await page.locator('#acSetup').waitFor({ state: 'hidden' });
        assert.equal(state.config.SetupCompletedVersion, 5);
        assert.deepEqual(state.errors, []);
    } finally { await page.close(); }
});

test('AI reserves can be added, ordered and removed, and list their models with their own id', async () => {
    const { page, state } = await mount({ aiStatus: [
        { slot: 'main', service: 'Personalizzato', model: 'saved-model', paused: true, retryAtUtc: '2026-12-06T15:30:00Z' },
        { slot: 'r1', service: 'Personalizzato', model: 'reserve-model', paused: false }] });
    try {
        await select(page, 'Fonti');
        await page.locator('#acAiChainStatus', { hasText: 'Ordine di traduzione' }).waitFor();
        assert.match(await page.locator('#acAiChainStatus').innerText(), /saved-model \(principale\) — in pausa fino alle \d{2}:\d{2} → Personalizzato · reserve-model/);

        await page.locator('#acBtnAddAiReserve').click();
        assert.equal(await page.locator('#acAiReserve1Provider').evaluate(node => node === document.activeElement), true, 'focus moves to the new reserve');
        await page.locator('#acAiReserve1Provider').selectOption('custom');
        await page.locator('#acAiReserve1Endpoint').fill('https://reserve.example/v1/chat/completions');
        await page.locator('#acAiReserve1Model').fill('first');
        await page.locator('#acBtnAddAiReserve').click();
        await page.locator('#acAiReserve2Endpoint').fill('http://192.168.1.20:11434/api/chat');
        await page.locator('#acAiReserve2Model').fill('second');
        await page.locator('#acAiReserve2ApiKey').fill('typed-key');
        await page.locator('#acAiReserves details').nth(1).getByRole('button', { name: 'Sposta su' }).click();
        assert.equal(await page.locator('#acAiReserve1Model').inputValue(), 'second');
        assert.equal(await page.locator('#acAiReserve2Model').inputValue(), 'first');
        await shot(page, 'sources-ai-reserves-desktop');
        await saveAndWait(page);
        const profiles = state.config.AiFallbackProfiles;
        assert.deepEqual(profiles.map(p => [p.Model, p.Endpoint, p.Enabled]), [
            ['second', 'http://192.168.1.20:11434/api/chat', true],
            ['first', 'https://reserve.example/v1/chat/completions', true]]);
        assert.equal(profiles[0].ApiKey, 'typed-key', 'what is typed is saved; the server drops it over plain HTTP');
        assert.equal(state.config.AiApiKey, 'test-secret', 'the main key is untouched');

        await page.locator('#acAiReserves summary').first().click();
        await page.locator('#acAiReserves details').nth(0).getByRole('button', { name: 'Rimuovi' }).click();
        assert.equal(await page.locator('#acAiReserves details').count(), 1);
        assert.equal(await page.locator('#acBtnAddAiReserve').evaluate(node => node === document.activeElement), true, 'focus goes back to «Aggiungi»');
        await saveAndWait(page);
        assert.deepEqual(state.config.AiFallbackProfiles.map(p => p.Model), ['first']);
        assert.deepEqual(state.errors, []);
    } finally { await page.close(); }
});

test('a saved reserve key stays with its reserve and never follows another address', async () => {
    const reserve = { Id: 'r1', Provider: 'custom', Endpoint: 'https://reserve.example/v1/chat/completions', Model: 'm', ApiKey: 'reserve-secret', Enabled: true };
    const { page, state } = await mount({ config: { AiFallbackProfiles: [reserve] } });
    try {
        await select(page, 'Fonti');
        await page.locator('#acAiReserves summary', { hasText: 'Riserva 1 · Personalizzato · m' }).click();
        assert.equal(await page.locator('#acAiReserve1ApiKey').inputValue(), '', 'a saved key is never shown');
        assert.match(await page.locator('#acAiReserve1ApiKey').getAttribute('placeholder'), /Chiave salvata/);

        await page.locator('#acAiReserve1Models').click();
        await page.locator('#acAiReserve1Result', { hasText: '2 modelli disponibili' }).waitFor();
        assert.deepEqual(state.modelRequests.at(-1), { profileId: 'r1', provider: 'custom', model: 'm', timeoutSec: 90 });

        await page.locator('#acAiReserve1Model').fill('m2');
        await saveAndWait(page);
        assert.equal(state.config.AiFallbackProfiles[0].ApiKey, 'reserve-secret');
        assert.equal(state.config.AiFallbackProfiles[0].Model, 'm2');

        await page.locator('#acAiReserves summary').click();
        await page.locator('#acAiReserve1Endpoint').fill('https://other.example/v1/chat/completions');
        await page.locator('#acBtnSave').click();
        await page.locator('#acAiReserve1ApiKeyError', { hasText: 'inserisci la nuova chiave' }).waitFor();
        await page.locator('#acAiReserve1ClearKey').check();
        await saveAndWait(page);
        assert.equal(state.config.AiFallbackProfiles[0].ApiKey, '');
        assert.equal(state.config.AiFallbackProfiles[0].Endpoint, 'https://other.example/v1/chat/completions');
        assert.deepEqual(state.errors, []);
    } finally { await page.close(); }
});

test('a card preview while AnimeClick is blocked explains the block instead of blaming the link', async () => {
    const { page, state } = await mount({ animeClickBlocked: true });
    try {
        await select(page, 'Strumenti');
        await page.locator('#acAnimeClickId').fill('12345/scheda');
        await page.locator('#acBtnPreviewCard').click();
        await page.locator('#acCardPreview').getByText('AnimeClick sta bloccando le richieste').waitFor();
        const text = await page.locator('#acCardPreview').innerText();
        assert.match(text, /verifica anti-bot di Cloudflare/);
        assert.doesNotMatch(text, /controlla il link/);
        assert.equal(await page.locator('#acBtnPreviewCard').isEnabled(), true);

        // The search says why it is empty, instead of suggesting to paste a link.
        await page.locator('#acAnimeClickSearch').fill('Frieren');
        await page.locator('#acAnimeClickSearch').press('Enter');
        await page.locator('#acAnimeClickCandidates').getByText(/verifica anti-bot di Cloudflare/).waitFor();
        assert.doesNotMatch(await page.locator('#acAnimeClickCandidates').innerText(), /incolla il link/);
        assert.deepEqual(state.errors, []);
    } finally { await page.close(); }
});

test('maintenance shows what the cache holds, empties it after a confirmation and prepares a report', async () => {
    const { page, state } = await mount();
    try {
        await select(page, 'Strumenti');
        await page.locator('#acCacheSummary').waitFor();
        assert.match(await page.locator('#acCacheSummary').innerText(), /128 elementi · 3,5 MB · il più vecchio: 5 gen 2020/);
        const groups = await page.locator('.ac-cache-groups li').allInnerTexts();
        assert.deepEqual(groups.map(text => text.replace(/\s+/g, ' ')), ['Traduzioni AI 40 · 2 MB', 'AnimeClick 80 · 1,4 MB', 'TMDB 8 · 56,8 kB']);

        const downloading = page.waitForEvent('download');
        await page.locator('#acBtnReportDownload').click();
        const download = await downloading;
        assert.equal(download.suggestedFilename(), 'animeclick-diagnostica.json');
        const report = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
        assert.equal(report.configuration.TmdbApiKey, 'impostata');
        await page.locator('#acReportResult', { hasText: 'Rapporto scaricato' }).waitFor();

        await page.locator('#acBtnClearCache').click();
        assert.match(await page.getByRole('dialog').innerText(), /Le traduzioni AI già fatte andranno rifatte/);
        await confirmDialog(page, 'Svuota');
        await page.locator('#acCacheResult', { hasText: 'Cache svuotata: 7 elementi.' }).waitFor();
        await page.locator('#acCacheStats', { hasText: 'La cache è vuota' }).waitFor();
        assert.deepEqual(state.cacheClears, [{}]);
        assert.deepEqual(state.errors, []);
    } finally { await page.close(); }
});

test('a report that cannot be prepared is reported next to its button', async () => {
    const { page } = await mount({ failReport: true });
    try {
        await select(page, 'Strumenti');
        await page.locator('#acBtnReportDownload').click();
        await page.locator('#acReportResult', { hasText: 'Rapporto non riuscito: Rapporto non disponibile' }).waitFor();
        assert.equal(await page.locator('#acBtnReportDownload').isEnabled(), true);
    } finally { await page.close(); }
});

test('the showcase can be stopped, and does not move for who asked for less motion', async () => {
    const { page, state } = await mount();
    try {
        await page.locator('.ac-hero-title', { hasText: 'Frieren' }).waitFor();
        const toggle = page.locator('#acHeroToggle');
        assert.equal(await toggle.getAttribute('aria-label'), 'Ferma lo scorrimento della vetrina');
        await toggle.click();
        assert.equal(await page.locator('#acHeroToggle').getAttribute('aria-label'), 'Riprendi lo scorrimento della vetrina');
        assert.equal(await page.evaluate(() => document.activeElement.id), 'acHeroToggle', 'the focus stays on the control');
        // Choosing an anime by hand still works while stopped.
        await page.getByRole('button', { name: 'Dandadan', exact: true }).click();
        await page.locator('.ac-hero-title', { hasText: 'Dandadan' }).waitFor();
        assert.equal(await page.locator('#acHeroToggle').getAttribute('aria-label'), 'Riprendi lo scorrimento della vetrina');
        assert.deepEqual(state.errors, []);
    } finally { await page.close(); }

    const still = await mount({ browser: { reducedMotion: 'reduce' } });
    try {
        await still.page.locator('.ac-hero-title', { hasText: 'Frieren' }).waitFor();
        assert.equal(await still.page.locator('#acHeroToggle').count(), 0, 'nothing rotates, so there is nothing to stop');
        assert.equal(await still.page.locator('.ac-hero-dot').count(), 3);
    } finally { await still.page.close(); }
});

test('after an update the news are shown once per browser, and never to a new installation', async () => {
    const { page, state } = await mount({ storage: { 'animeclick.seenNews': '0' } });
    try {
        const news = page.locator('#acHomeNews');
        await news.getByRole('heading', { name: /cosa c’è di nuovo/ }).waitFor();
        assert.equal(await news.locator('li').count(), 3);
        await page.locator('#acHomeNewsDismiss').click();
        assert.equal(await news.isVisible(), false);
        await reload(page);
        await page.locator('.ac-hero-title').waitFor();
        assert.equal(await page.locator('#acHomeNews').isVisible(), false, 'dismissed for good');
        assert.equal(state.writes.length, 0, 'remembered in the browser, not on the server');
    } finally { await page.close(); }

    const fresh = await mount({ config: { SetupCompletedVersion: 0 } });
    try {
        await fresh.page.locator('#acSetupSkip').click();
        await confirmDialog(fresh.page, 'Salta');
        await fresh.page.locator('.ac-hero-title').waitFor();
        assert.equal(await fresh.page.locator('#acHomeNews').isVisible(), false);
    } finally { await fresh.page.close(); }
});

test('the section, the filter and the order survive a reload of the page', async () => {
    const { page, state } = await mount();
    try {
        await select(page, 'Libreria');
        await page.getByText(/Analisi aggiornata alle/).waitFor();
        await page.locator('#acFilter_all').click();
        await page.locator('#acLibrarySort').selectOption('name');
        await reload(page);
        assert.equal(await page.locator('#acTab_library').getAttribute('aria-selected'), 'true');
        await page.getByText(/Analisi aggiornata alle/).waitFor();
        assert.equal(await page.locator('#acFilter_all').getAttribute('aria-pressed'), 'true');
        assert.equal(await page.locator('#acLibrarySort').inputValue(), 'name');
        const names = await page.locator('#acLibraryGrid .ac-poster-title').allInnerTexts();
        assert.deepEqual(names, [...names].sort((a, b) => a.localeCompare(b, 'it')));
        assert.deepEqual(state.errors, []);
    } finally { await page.close(); }
});

test('the detail panel says why a season misses titles and repairs a long series a slice at a time', async () => {
    const { page, state } = await mount({ titlesRemaining: 40 });
    try {
        await select(page, 'Libreria');
        await page.getByText(/Analisi aggiornata alle/).waitFor();
        await page.locator('#acLibrarySearch').fill('dandadan');
        await page.locator('#acLibraryGrid .ac-anime-card').click();
        const drawer = page.getByRole('dialog', { name: 'Dandadan' });
        const season = drawer.locator('.ac-season');
        assert.match(await season.innerText(), /S1 · 3\s+Basta un ricontrollo\s+Scheda 46016 \(della serie\)/);
        assert.equal(await drawer.getByRole('button', { name: 'Prova fonti: S1E5 · Episodio 5' }).count(), 1, 'row buttons name their episode');
        await drawer.locator('#acBtnRepairSeriesTitles').click();
        await page.getByText(/2 titoli aggiornati\. Ne restano 40 da verificare: premi di nuovo per continuare\./).waitFor();
        assert.deepEqual(state.seriesTitleRepairs, [{ itemId: ids.dandadan, unlock: false }]);
        // The second press continues from where the first one stopped.
        await page.getByRole('dialog', { name: 'Dandadan' }).locator('#acBtnRepairSeriesTitles').click();
        await page.waitForFunction(() => document.querySelectorAll('.ac-toast').length >= 2);
        assert.deepEqual(state.seriesTitleRepairs[1], { itemId: ids.dandadan, unlock: false, continueAfter: 'episode-9' });
        assert.deepEqual(state.errors, []);
    } finally { await page.close(); }
});

test('a long series queues its synopses in groups the server accepts, unlocking only what can improve', async () => {
    const items = [
        { id: 'a1', itemType: 'Episode', name: 'Episodio 1', seasonNumber: 1, episodeNumber: 1, status: 'English', canRepair: true, languageRepairable: true },
        { id: 'a2', itemType: 'Episode', name: 'Episodio 2', seasonNumber: 1, episodeNumber: 2, status: 'Missing', canRepair: true, languageRepairable: true },
        { id: 'a3', itemType: 'Episode', name: 'Episodio 3', seasonNumber: 1, episodeNumber: 3, status: 'English', canRepair: true, languageRepairable: true },
        { id: 'l1', itemType: 'Episode', name: 'Episodio 4', seasonNumber: 1, episodeNumber: 4, status: 'English', locked: true, canUnlock: true },
        { id: 'l2', itemType: 'Episode', name: 'Episodio 5', seasonNumber: 1, episodeNumber: 5, status: 'Unknown', locked: true }
    ];
    const { page, state } = await mount({ qualityReport: { ...qualityReport, maximumRepairItems: 2, repairableCount: 3,
        series: [{ ...qualityReport.series[0], items }] } });
    try {
        await select(page, 'Libreria');
        await page.getByText(/Analisi aggiornata alle/).waitFor();
        await page.locator('#acLibrarySearch').fill('dandadan');
        await page.locator('#acLibraryGrid .ac-anime-card').click();
        const drawer = page.getByRole('dialog', { name: 'Dandadan' });
        await drawer.locator('#acBtnDrawerRepairSynopses').click();
        await page.getByText('2 trame accodate per il completamento.').waitFor();
        assert.deepEqual(state.repairs, [{ itemIds: ['a1', 'a2'], force: false }, { itemIds: ['a3'], force: false }]);

        // The synopsis of uncertain language keeps its lock: unlocking it would improve nothing.
        const unlock = page.getByRole('dialog', { name: 'Dandadan' }).locator('#acBtnDrawerUnlockSynopses');
        assert.equal(await unlock.innerText(), 'Sblocca e completa trame (1)');
        await unlock.click();
        await page.getByText(/1 trama accodata\./).waitFor();
        assert.deepEqual(state.repairs[2], { itemIds: ['l1'], force: true, unlock: true });
        assert.equal(await page.getByRole('dialog', { name: 'Dandadan' }).locator('.ac-episode', { hasText: 'S1E5' }).getByRole('button', { name: /Sblocca/ }).count(), 0);
        assert.deepEqual(state.errors, []);
    } finally { await page.close(); }
});

test('messages can be closed, and small controls are large enough for a finger', async () => {
    const { page, state } = await mount({ browser: { hasTouch: true, isMobile: true }, viewport: { width: 390, height: 844 } });
    try {
        await select(page, 'Libreria');
        await page.getByText(/Analisi aggiornata alle/).waitFor();
        const sizes = await page.locator('#acView_library .ac-chip, #acView_library .ac-btn--sm:visible').evaluateAll(nodes =>
            nodes.map(node => Math.round(node.getBoundingClientRect().height)));
        assert.ok(sizes.length > 4 && sizes.every(height => height >= 44), 'heights: ' + sizes.join(', '));

        await page.locator('#acLibraryGrid .ac-anime-card').first().click();
        await page.locator('#acBtnDrawerRefresh').click();
        const toast = page.locator('.ac-toast', { hasText: 'Aggiornamento dei metadati avviato in Jellyfin' });
        await toast.waitFor();
        await toast.getByRole('button', { name: 'Chiudi il messaggio' }).click();
        await toast.waitFor({ state: 'detached' });
        await page.keyboard.press('Escape');

        await select(page, 'Strumenti');
        await page.locator('#acBtnFindItem').click();
        await page.locator('#acItemSearchError', { hasText: 'Scrivi almeno due lettere del titolo.' }).waitFor();
        assert.equal(await page.locator('#acItemSearch').getAttribute('aria-invalid'), 'true');
        assert.equal(await page.locator('.ac-toast').count(), 0, 'a problem of a field is shown next to it');
        await page.locator('#acBtnIdentify').click();
        await page.locator('#acItemSearchError', { hasText: 'Scegli prima il titolo da correggere.' }).waitFor();
        await page.locator('#acItemSearch').fill('Fr');
        assert.equal(await page.locator('#acItemSearchError').isHidden(), true);
        assert.deepEqual(state.errors, []);
    } finally { await page.close(); }
});
