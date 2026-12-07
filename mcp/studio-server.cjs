#!/usr/bin/env node
/**
 * Suno Studio MCP App Server (v3.0 — Sanitized Open-Source Edition)
 *
 * Interactive `ui://` MCP App for composing structured Suno V6 tracks,
 * configuring audio generation parameters (v6, v6-wild, custom_model_id,
 * max_mode, sliders, voices, MIDI/audio refs, duration), and orchestrating
 * post-production workflows between the official Suno MCP and REAPER DAW MCP.
 *
 * All sensitive IDs and local paths are loaded via environment variables or
 * an optional gitignored presets file (`SUNO_STUDIO_PRESETS_PATH`).
 */

const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const readline = require('node:readline');

const APP_URI = 'ui://suno-studio/app.html';
const PLUGIN_ROOT = path.resolve(__dirname, '..');
const DEFAULT_HTML_PATH = path.join(PLUGIN_ROOT, 'ui', 'app.html');

function parseArgs(argv) {
  let dataDir =
    process.env.SUNO_STUDIO_DATA_DIR ||
    path.join(os.homedir(), '.suno-studio-mcp', 'data');
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg.startsWith('--data-dir=')) {
      dataDir = arg.slice('--data-dir='.length);
    } else if (arg === '--data-dir' && argv[i + 1]) {
      dataDir = argv[++i];
    }
  }
  return { dataDir };
}

const { dataDir: DATA_DIR } = parseArgs(process.argv.slice(2));
const STORE_PATH = path.join(DATA_DIR, 'studio.json');

const STATUSES = ['draft', 'generating', 'ready'];
const MODES = ['custom', 'simple'];
const MODELS = ['v6', 'v6-wild', 'custom'];

function loadOptionalPresets() {
  const presetsPath = process.env.SUNO_STUDIO_PRESETS_PATH;
  if (presetsPath && fs.existsSync(presetsPath)) {
    try {
      return JSON.parse(fs.readFileSync(presetsPath, 'utf8'));
    } catch (err) {
      console.error('[suno-studio] Failed to load presets:', err.message);
    }
  }
  return null;
}

function normalizeControls(c) {
  const src = c && typeof c === 'object' ? c : {};
  const numOrNull = (v, min, max, isInt = false) => {
    if (v === null || v === undefined || v === '') return null;
    const n = Number(v);
    if (Number.isNaN(n)) return null;
    const clamped = Math.max(min, Math.min(max, n));
    return isInt ? Math.round(clamped) : Math.round(clamped * 100) / 100;
  };
  return {
    variety: numOrNull(src.variety, 0, 4, true),
    weirdness: numOrNull(src.weirdness, 0, 1, false),
    style_influence: numOrNull(src.style_influence, 0, 1, false),
    audio_influence: numOrNull(src.audio_influence, 0, 1, false),
  };
}

function makeId() {
  return `track-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function normalizeTags(tags) {
  if (Array.isArray(tags)) {
    return [...new Set(tags.map((t) => String(t).trim()).filter(Boolean))];
  }
  if (typeof tags === 'string') {
    return [...new Set(tags.split(',').map((t) => t.trim()).filter(Boolean))];
  }
  return [];
}

function normalizeTrack(raw = {}) {
  const now = new Date().toISOString();
  const tags = normalizeTags(raw.tags);
  const styleText =
    typeof raw.styleText === 'string'
      ? raw.styleText
      : tags.length
        ? tags.join(', ')
        : '';
  return {
    id: raw.id || makeId(),
    title: String(raw.title || 'Sans titre').trim(),
    project: String(raw.project || 'Electro / Club'),
    mode: MODES.includes(raw.mode) ? raw.mode : 'custom',
    model: MODELS.includes(raw.model) ? raw.model : 'v6',
    customModelId: String(raw.customModelId || '').trim(),
    maxMode: Boolean(raw.maxMode),
    tags,
    styleText,
    description: String(raw.description || ''),
    negativeStyle: String(raw.negativeStyle || ''),
    bpm: Math.max(50, Math.min(220, Number(raw.bpm) || 120)),
    key: String(raw.key || '').trim(),
    instrumental: Boolean(raw.instrumental),
    voiceId: String(raw.voiceId || '').trim(),
    vocalGender: ['male', 'female'].includes(raw.vocalGender) ? raw.vocalGender : '',
    workspaceId: String(raw.workspaceId || '').trim(),
    duration:
      raw.duration === null || raw.duration === undefined || raw.duration === ''
        ? null
        : Math.max(15, Math.min(360, Math.round(Number(raw.duration)))),
    durationStrict: raw.durationStrict !== undefined ? Boolean(raw.durationStrict) : true,
    durationGuidance: raw.durationGuidance !== undefined ? Boolean(raw.durationGuidance) : true,
    controls: normalizeControls(raw.controls),
    referenceAudioIds: Array.isArray(raw.referenceAudioIds)
      ? raw.referenceAudioIds.map((x) => String(x).trim()).filter(Boolean).slice(0, 10)
      : typeof raw.referenceAudioIds === 'string'
        ? raw.referenceAudioIds.split(/[\s,]+/).map((x) => x.trim()).filter(Boolean).slice(0, 10)
        : [],
    midiUploadId: String(raw.midiUploadId || '').trim(),
    status: STATUSES.includes(raw.status) ? raw.status : 'draft',
    sunoUrl: String(raw.sunoUrl || '').trim(),
    clipId: String(raw.clipId || '').trim(),
    visibility: raw.visibility === 'public' ? 'public' : 'private',
    canRemix: Boolean(raw.canRemix),
    notes: String(raw.notes || ''),
    lyrics: String(raw.lyrics || ''),
    updatedAt: raw.updatedAt || now,
  };
}

function defaultStore() {
  const now = new Date().toISOString();
  return {
    activeTrackId: 'track-demo-v6',
    tracks: [
      normalizeTrack({
        id: 'track-demo-v6',
        title: 'Demo V6 — Analog Pulse',
        project: 'Electro / Club',
        mode: 'custom',
        model: 'v6',
        styleText: 'heavy dry punchy 909 kick, tight mono analog bass, wide stereo pads, raw analog mix, 122 bpm',
        tags: ['heavy dry punchy 909 kick', 'tight mono analog bass', 'wide stereo pads', 'raw analog mix'],
        bpm: 122,
        key: 'F minor',
        instrumental: false,
        status: 'draft',
        notes: 'Exemple de brouillon calibré pour le protocole V6 en 4 étapes.',
        lyrics: `[Delivery Instruction: Strictly maintain identical cadence, rhythm, phrasing, and syllable timing across all repeats. No variation.]

[Intro | sustained static analog pad only, no melody, no percussion, spacious minimal]

[Verse 1 | sparse instrumentation, close-mic dry vocal, intimate]
Écrivez vos couplets ici...

[Chorus | full band, wide stereo mix]
Écrivez votre refrain ici...

[Outro]
[Hard Stop]`,
        updatedAt: now,
      }),
    ],
  };
}

function loadStore() {
  try {
    if (fs.existsSync(STORE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(STORE_PATH, 'utf8'));
      if (parsed && Array.isArray(parsed.tracks) && parsed.tracks.length > 0) {
        parsed.tracks = parsed.tracks.map(normalizeTrack);
        return parsed;
      }
    }
  } catch (err) {
    console.error('[suno-studio] Failed to load store:', err.message);
  }
  const initial = defaultStore();
  saveStore(initial);
  return initial;
}

function saveStore(store) {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2), 'utf8');
  } catch (err) {
    console.error('[suno-studio] Failed to save store:', err.message);
  }
}

function getTrack(store, trackId) {
  const id = trackId || store.activeTrackId;
  return store.tracks.find((t) => t.id === id) || store.tracks[0];
}

function buildStyleString(track) {
  if (track.styleText && track.styleText.trim()) {
    return track.styleText.trim();
  }
  const parts = [...(track.tags || [])];
  if (track.bpm && !parts.some((p) => /\bbpm\b/i.test(p))) parts.push(`${track.bpm} bpm`);
  if (track.instrumental && !parts.some((p) => p.toLowerCase().includes('instrumental'))) {
    parts.push('instrumental');
  }
  return parts.join(', ');
}

function normalizeStats(raw) {
  const s = raw && typeof raw === 'object' ? raw : {};
  const toInt = (v) => (v === null || v === undefined || v === '' || Number.isNaN(Number(v)) ? null : Math.max(0, Math.round(Number(v))));
  return {
    publicPlays: toInt(s.publicPlays),
    publicLikes: toInt(s.publicLikes),
    creditsRemaining: toInt(s.creditsRemaining),
    publicTracks: toInt(s.publicTracks),
    totalTracks: toInt(s.totalTracks),
    updatedAt: typeof s.updatedAt === 'string' ? s.updatedAt : null,
  };
}

function buildPayload(store, opts = {}) {
  const track = normalizeTrack(getTrack(store, opts.trackId));
  return {
    view: opts.view || 'studio',
    version: '3.0.0',
    activeTrackId: track.id,
    track,
    stats: normalizeStats(store.stats),
    presets: loadOptionalPresets(),
    stylePrompt: buildStyleString(track),
    tracks: store.tracks.map((t) => ({
      id: t.id,
      title: t.title,
      project: t.project || 'Libre',
      model: t.model || 'v6',
      maxMode: Boolean(t.maxMode),
      status: t.status,
      bpm: t.bpm,
      instrumental: t.instrumental,
      tagsCount: (t.tags || []).length,
      clipId: t.clipId || '',
      sunoUrl: t.sunoUrl || '',
      updatedAt: t.updatedAt,
    })),
    lastAction: opts.lastAction || null,
  };
}

function formatMarkdown(payload) {
  const { track, stylePrompt } = payload;
  const modelLabel = track.model === 'custom' && track.customModelId ? `custom:${track.customModelId}` : track.model;
  const lines = [
    `## Suno Studio v3 — ${track.title}`,
    `- **Projet :** ${track.project} | **Statut :** ${track.status} | **Modèle :** \`${modelLabel}\`${track.maxMode ? ' + **Max Mode**' : ''}`,
    `- **Mode :** ${track.mode === 'simple' ? 'Simple' : track.instrumental ? 'Instrumental' : 'Custom (Paroles)'} | **Tempo :** ${track.bpm} BPM${track.key ? ` | **Tonalité :** ${track.key}` : ''}`,
    `- **Style (${stylePrompt.length} car.) :** \`${stylePrompt || '(vide)'}\``,
  ];
  if (track.sunoUrl) lines.push(`- **Lien Suno :** ${track.sunoUrl}`);
  if (track.clipId) lines.push(`- **Clip ID :** \`${track.clipId}\``);
  return lines.join('\n');
}

const INLINE_META = { ui: { resourceUri: APP_URI } };
const PANE_META = {
  ui: { resourceUri: APP_URI },
  'com.google.antigravity/ui': {
    entrypoints: [
      { type: 'aux_pane', title: 'Suno Studio' },
      { type: 'global', title: 'Suno Studio' },
    ],
  },
};
const APP_ONLY_META = { ui: { visibility: ['app'] } };

const TRACK_PROPS = {
  trackId: { type: 'string' },
  title: { type: 'string' },
  project: { type: 'string' },
  mode: { type: 'string', enum: MODES },
  model: { type: 'string', enum: MODELS },
  customModelId: { type: 'string' },
  maxMode: { type: 'boolean' },
  styleText: { type: 'string' },
  tags: { type: 'array', items: { type: 'string' } },
  description: { type: 'string' },
  negativeStyle: { type: 'string' },
  bpm: { type: 'number' },
  key: { type: 'string' },
  instrumental: { type: 'boolean' },
  voiceId: { type: 'string' },
  vocalGender: { type: 'string' },
  workspaceId: { type: 'string' },
  duration: { type: ['number', 'null'] },
  durationStrict: { type: 'boolean' },
  durationGuidance: { type: 'boolean' },
  controls: {
    type: 'object',
    properties: {
      variety: { type: ['number', 'null'] },
      weirdness: { type: ['number', 'null'] },
      style_influence: { type: ['number', 'null'] },
      audio_influence: { type: ['number', 'null'] },
    },
  },
  referenceAudioIds: { type: 'array', items: { type: 'string' } },
  midiUploadId: { type: 'string' },
  lyrics: { type: 'string' },
  status: { type: 'string', enum: STATUSES },
  sunoUrl: { type: 'string' },
  clipId: { type: 'string' },
  visibility: { type: 'string', enum: ['private', 'public'] },
  canRemix: { type: 'boolean' },
  notes: { type: 'string' },
};

const TOOLS = [
  {
    name: 'open_suno_studio',
    title: 'Suno Studio',
    description: 'Ouvre le Studio Visuel Suno v3 dans le panneau latéral (aux_pane) ou en pleine page (global).',
    inputSchema: { type: 'object', properties: { trackId: { type: 'string' } } },
    _meta: PANE_META,
  },
  {
    name: 'show_suno_studio',
    title: 'Afficher Suno Studio inline',
    description: 'Affiche le Studio Visuel Suno v3 directement inline dans la conversation.',
    inputSchema: { type: 'object', properties: { trackId: { type: 'string' } } },
    _meta: INLINE_META,
  },
  {
    name: 'save_suno_track',
    title: 'Sauvegarder un morceau dans Suno Studio',
    description: 'Crée ou met à jour un morceau (paramètres V6, style mécanique, paroles, clipId, lien Suno).',
    inputSchema: { type: 'object', required: ['title'], properties: TRACK_PROPS },
    _meta: INLINE_META,
  },
  {
    name: 'app_mutate_studio',
    title: 'Mutation interne Suno Studio',
    description: 'Outil réservé à l’interface UI pour persister les modifications du studio.',
    inputSchema: {
      type: 'object',
      required: ['action'],
      properties: {
        action: { type: 'string', enum: ['get', 'save', 'create', 'switch', 'delete', 'sync_stats'] },
        stats: {
          type: 'object',
          properties: {
            publicPlays: { type: ['number', 'null'] },
            publicLikes: { type: ['number', 'null'] },
            creditsRemaining: { type: ['number', 'null'] },
            publicTracks: { type: ['number', 'null'] },
            totalTracks: { type: ['number', 'null'] },
          },
        },
        ...TRACK_PROPS,
      },
    },
    _meta: APP_ONLY_META,
  },
];

function applyTrackUpdates(track, args, now) {
  if (typeof args.title === 'string' && args.title.trim()) track.title = args.title.trim();
  if (typeof args.project === 'string') track.project = args.project;
  if (MODES.includes(args.mode)) track.mode = args.mode;
  if (MODELS.includes(args.model)) track.model = args.model;
  if (typeof args.customModelId === 'string') track.customModelId = args.customModelId.trim();
  if (args.maxMode !== undefined) track.maxMode = Boolean(args.maxMode);
  if (args.tags !== undefined) track.tags = normalizeTags(args.tags);
  if (typeof args.styleText === 'string') track.styleText = args.styleText;
  if (typeof args.description === 'string') track.description = args.description;
  if (typeof args.negativeStyle === 'string') track.negativeStyle = args.negativeStyle;
  if (args.bpm !== undefined) track.bpm = Math.max(50, Math.min(220, Number(args.bpm) || track.bpm));
  if (typeof args.key === 'string') track.key = args.key.trim();
  if (args.instrumental !== undefined) track.instrumental = Boolean(args.instrumental);
  if (typeof args.voiceId === 'string') track.voiceId = args.voiceId.trim();
  if (typeof args.vocalGender === 'string') {
    track.vocalGender = ['male', 'female'].includes(args.vocalGender) ? args.vocalGender : '';
  }
  if (typeof args.workspaceId === 'string') track.workspaceId = args.workspaceId.trim();
  if (args.duration !== undefined) {
    track.duration =
      args.duration === null || args.duration === ''
        ? null
        : Math.max(15, Math.min(360, Math.round(Number(args.duration))));
  }
  if (args.durationStrict !== undefined) track.durationStrict = Boolean(args.durationStrict);
  if (args.durationGuidance !== undefined) track.durationGuidance = Boolean(args.durationGuidance);
  if (args.controls !== undefined) track.controls = normalizeControls(args.controls);
  if (args.referenceAudioIds !== undefined) {
    track.referenceAudioIds = Array.isArray(args.referenceAudioIds)
      ? args.referenceAudioIds.map((x) => String(x).trim()).filter(Boolean).slice(0, 10)
      : String(args.referenceAudioIds || '')
          .split(/[\s,]+/)
          .map((x) => x.trim())
          .filter(Boolean)
          .slice(0, 10);
  }
  if (typeof args.midiUploadId === 'string') track.midiUploadId = args.midiUploadId.trim();
  if (typeof args.lyrics === 'string') track.lyrics = args.lyrics;
  if (args.status && STATUSES.includes(args.status)) track.status = args.status;
  if (typeof args.sunoUrl === 'string') track.sunoUrl = args.sunoUrl.trim();
  if (typeof args.clipId === 'string') track.clipId = args.clipId.trim();
  if (args.visibility === 'public' || args.visibility === 'private') track.visibility = args.visibility;
  if (args.canRemix !== undefined) track.canRemix = Boolean(args.canRemix);
  if (typeof args.notes === 'string') track.notes = args.notes;
  track.updatedAt = now;
}

function handleToolCall(name, args = {}) {
  const store = loadStore();
  const now = new Date().toISOString();

  if (name === 'open_suno_studio') {
    if (args.trackId) {
      const t = getTrack(store, args.trackId);
      store.activeTrackId = t.id;
      saveStore(store);
    }
    const payload = buildPayload(store, { trackId: args.trackId, view: 'studio' });
    return { content: [{ type: 'text', text: formatMarkdown(payload) }], structuredContent: payload };
  }

  if (name === 'show_suno_studio') {
    const payload = buildPayload(store, { trackId: args.trackId, view: 'inline' });
    return { content: [{ type: 'text', text: formatMarkdown(payload) }], structuredContent: payload };
  }

  if (name === 'save_suno_track') {
    let track = args.trackId ? store.tracks.find((t) => t.id === args.trackId) : null;
    if (!track) {
      track = normalizeTrack({ ...args, id: makeId(), updatedAt: now });
      store.tracks.unshift(track);
    } else {
      applyTrackUpdates(track, args, now);
    }
    store.activeTrackId = track.id;
    saveStore(store);
    const payload = buildPayload(store, { trackId: track.id, view: 'inline', lastAction: `Sauvegardé : ${track.title}` });
    return { content: [{ type: 'text', text: `Morceau sauvegardé (\`${track.id}\`).\n\n${formatMarkdown(payload)}` }], structuredContent: payload };
  }

  if (name === 'app_mutate_studio') {
    const action = args.action || 'get';
    let track = getTrack(store, args.trackId);
    let lastAction = null;

    if (action === 'switch') {
      track = getTrack(store, args.trackId);
      store.activeTrackId = track.id;
      saveStore(store);
      lastAction = `Morceau ouvert : ${track.title}`;
    } else if (action === 'create') {
      const newTrack = normalizeTrack({
        id: makeId(),
        title: String(args.title || 'Nouveau morceau V6').trim(),
        project: args.project || 'Electro / Club',
        mode: 'custom',
        model: 'v6',
        styleText: 'heavy dry punchy 909 kick, tight mono bass, wide stereo analog synths, raw analog mix',
        bpm: 122,
        key: 'F minor',
        status: 'draft',
        lyrics: `[Delivery Instruction: Strictly maintain identical cadence, rhythm, phrasing, and syllable timing across all repeats. No variation.]\n\n[Intro | sustained static analog pad only, no melody, no percussion, spacious minimal]\n\n[Verse 1]\n\n\n[Chorus]\n\n\n[Outro]\n[Hard Stop]`,
        updatedAt: now,
      });
      store.tracks.unshift(newTrack);
      store.activeTrackId = newTrack.id;
      track = newTrack;
      saveStore(store);
      lastAction = `Créé : ${newTrack.title}`;
    } else if (action === 'save') {
      applyTrackUpdates(track, args, now);
      saveStore(store);
      lastAction = 'Modifications enregistrées';
    } else if (action === 'sync_stats') {
      store.stats = normalizeStats({ ...(args.stats || {}), updatedAt: now });
      saveStore(store);
      lastAction = 'Stats publiques synchronisées';
    } else if (action === 'delete') {
      if (store.tracks.length > 1) {
        const idx = store.tracks.findIndex((t) => t.id === track.id);
        if (idx !== -1) {
          const [removed] = store.tracks.splice(idx, 1);
          store.activeTrackId = store.tracks[0].id;
          track = store.tracks[0];
          saveStore(store);
          lastAction = `Supprimé : ${removed.title}`;
        }
      } else {
        lastAction = 'Impossible de supprimer le dernier morceau';
      }
    }

    const payload = buildPayload(store, { trackId: track.id, lastAction });
    return { content: [{ type: 'text', text: formatMarkdown(payload) }], structuredContent: payload };
  }

  return { isError: true, content: [{ type: 'text', text: `Outil inconnu : ${name}` }] };
}

function readAppHtml() {
  const htmlPath = process.env.SUNO_STUDIO_APP_HTML || DEFAULT_HTML_PATH;
  return fs.readFileSync(htmlPath, 'utf8');
}

function send(msg) {
  process.stdout.write(JSON.stringify(msg) + '\n');
}

function handleMessage(msg) {
  const { id, method, params } = msg;
  if (id === undefined || id === null) return;

  try {
    if (method === 'initialize') {
      send({
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: params?.protocolVersion || '2025-03-26',
          capabilities: { tools: {}, resources: {} },
          serverInfo: { name: 'suno-studio', version: '3.0.0' },
        },
      });
      return;
    }
    if (method === 'ping') { send({ jsonrpc: '2.0', id, result: {} }); return; }
    if (method === 'tools/list') { send({ jsonrpc: '2.0', id, result: { tools: TOOLS } }); return; }
    if (method === 'tools/call') {
      send({ jsonrpc: '2.0', id, result: handleToolCall(params?.name, params?.arguments || {}) });
      return;
    }
    if (method === 'resources/list') {
      send({
        jsonrpc: '2.0',
        id,
        result: {
          resources: [{
            uri: APP_URI,
            name: 'Suno Studio v3',
            description: 'Console MCP App pour orchestrer Suno V6 et REAPER DAW.',
            mimeType: 'text/html;profile=mcp-app',
            _meta: { ui: { prefersBorder: false } },
          }],
        },
      });
      return;
    }
    if (method === 'resources/read') {
      if (params?.uri !== APP_URI) {
        send({ jsonrpc: '2.0', id, error: { code: -32602, message: `Unknown resource URI: ${params?.uri}` } });
        return;
      }
      send({
        jsonrpc: '2.0',
        id,
        result: {
          contents: [{
            uri: APP_URI,
            mimeType: 'text/html;profile=mcp-app',
            text: readAppHtml(),
            _meta: { ui: { prefersBorder: false } },
          }],
        },
      });
      return;
    }
    send({ jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${method}` } });
  } catch (err) {
    send({ jsonrpc: '2.0', id, error: { code: -32603, message: err?.message || String(err) } });
  }
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on('line', (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  try {
    handleMessage(JSON.parse(trimmed));
  } catch (err) {
    send({ jsonrpc: '2.0', id: null, error: { code: -32700, message: `Parse error: ${err.message}` } });
  }
});
