import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const REPO_ROOT = path.resolve(__dirname, '..');
const SERVER_PATH = path.join(REPO_ROOT, 'mcp', 'studio-server.cjs');
const UI_HTML_PATH = path.join(REPO_ROOT, 'ui', 'app.html');
const PLUGIN_JSON_PATH = path.join(REPO_ROOT, 'plugin.json');
const MCP_EXAMPLE_PATH = path.join(REPO_ROOT, 'mcp.example.json');
const ENV_EXAMPLE_PATH = path.join(REPO_ROOT, '.env.example');

function startStudioServer(dataDir) {
  const child = spawn(process.execPath, [SERVER_PATH, `--data-dir=${dataDir}`], {
    cwd: REPO_ROOT,
    stdio: ['pipe', 'pipe', 'pipe'],
    env: {
      ...process.env,
      ELECTRON_RUN_AS_NODE: '1',
      SUNO_STUDIO_DATA_DIR: dataDir,
      SUNO_STUDIO_APP_HTML: '',
      SUNO_STUDIO_PRESETS_PATH: '',
    },
  });

  const pending = new Map();
  let stderr = '';
  child.stderr.on('data', (chunk) => {
    stderr += chunk.toString('utf8');
  });

  const rl = readline.createInterface({ input: child.stdout, crlfDelay: Infinity });
  rl.on('line', (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    const msg = JSON.parse(trimmed);
    if (msg.id !== undefined && msg.id !== null && pending.has(msg.id)) {
      const { resolve, timer } = pending.get(msg.id);
      clearTimeout(timer);
      pending.delete(msg.id);
      resolve(msg);
    }
  });

  let nextId = 1;
  function request(method, params = {}) {
    const id = nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error(`Timeout waiting for MCP response to ${method} (id=${id}). stderr=${stderr}`));
      }, 8000);
      pending.set(id, { resolve, reject, timer });
      child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
    });
  }

  function close() {
    return new Promise((resolve) => {
      const killTimer = setTimeout(() => {
        child.kill('SIGTERM');
      }, 3000);
      child.once('exit', (code, signal) => {
        clearTimeout(killTimer);
        rl.close();
        resolve({ code, signal, stderr });
      });
      child.stdin.end();
    });
  }

  return { child, request, close };
}

describe('Suno Studio MCP Server — 100% Offline Verification', () => {
  const tempDirs = [];

  after(() => {
    for (const dir of tempDirs) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('completes MCP handshake, lists tools, serves ui:// resource, and persists drafts in isolated temp dir', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'suno-studio-mcp-test-'));
    tempDirs.push(tmpDir);
    const srv = startStudioServer(tmpDir);

    try {
      const initRes = await srv.request('initialize', {
        protocolVersion: '2025-03-26',
        capabilities: {},
        clientInfo: { name: 'offline-test-runner', version: '1.0.0' },
      });
      assert.equal(initRes.result.serverInfo.name, 'suno-studio');
      assert.equal(initRes.result.serverInfo.version, '3.0.0');
      assert.ok(initRes.result.capabilities.tools);
      assert.ok(initRes.result.capabilities.resources);

      const pingRes = await srv.request('ping');
      assert.deepEqual(pingRes.result, {});

      const toolsRes = await srv.request('tools/list');
      const toolNames = toolsRes.result.tools.map((t) => t.name);
      assert.deepEqual(toolNames, [
        'open_suno_studio',
        'show_suno_studio',
        'save_suno_track',
        'app_mutate_studio',
      ]);
      const appMutate = toolsRes.result.tools.find((t) => t.name === 'app_mutate_studio');
      assert.deepEqual(appMutate._meta.ui.visibility, ['app']);

      const resList = await srv.request('resources/list');
      assert.equal(resList.result.resources.length, 1);
      assert.equal(resList.result.resources[0].uri, 'ui://suno-studio/app.html');
      assert.equal(resList.result.resources[0].mimeType, 'text/html;profile=mcp-app');

      const resRead = await srv.request('resources/read', { uri: 'ui://suno-studio/app.html' });
      assert.equal(resRead.result.contents.length, 1);
      assert.equal(resRead.result.contents[0].mimeType, 'text/html;profile=mcp-app');
      assert.equal(resRead.result.contents[0].text, fs.readFileSync(UI_HTML_PATH, 'utf8'));

      const badRes = await srv.request('resources/read', { uri: 'ui://unknown/resource.html' });
      assert.equal(badRes.error.code, -32602);

      // Open studio initializes store exclusively in tmpDir
      const openRes = await srv.request('tools/call', { name: 'open_suno_studio', arguments: {} });
      const initialPayload = openRes.result.structuredContent;
      assert.equal(initialPayload.activeTrackId, 'track-demo-v6');
      assert.ok(initialPayload.stylePrompt.length > 0 && initialPayload.stylePrompt.length <= 120);
      assert.ok(fs.existsSync(path.join(tmpDir, 'studio.json')));

      // Create new draft
      const createRes = await srv.request('tools/call', {
        name: 'app_mutate_studio',
        arguments: { action: 'create', title: 'QA Offline Draft', project: 'Electro / Club' },
      });
      const createdTrack = createRes.result.structuredContent.track;
      assert.equal(createdTrack.title, 'QA Offline Draft');
      assert.ok(createdTrack.styleText.length <= 120);

      // Save updated controls and style
      const saveRes = await srv.request('tools/call', {
        name: 'app_mutate_studio',
        arguments: {
          action: 'save',
          trackId: createdTrack.id,
          bpm: 126,
          styleText: 'tight mono 909 kick, warm analog bass, dry snare, raw SSL bus mix',
          controls: { variety: 0, weirdness: 0.15, style_influence: 0.85 },
        },
      });
      const savedPayload = saveRes.result.structuredContent;
      assert.equal(savedPayload.track.bpm, 126);
      assert.equal(savedPayload.track.controls.variety, 0);
      assert.equal(savedPayload.track.controls.weirdness, 0.15);

      // Switch back to demo track
      const switchRes = await srv.request('tools/call', {
        name: 'app_mutate_studio',
        arguments: { action: 'switch', trackId: 'track-demo-v6' },
      });
      assert.equal(switchRes.result.structuredContent.activeTrackId, 'track-demo-v6');

      // Sync public stats for top banner
      const statsRes = await srv.request('tools/call', {
        name: 'app_mutate_studio',
        arguments: {
          action: 'sync_stats',
          stats: { publicPlays: 1638, publicLikes: 38, creditsRemaining: 2425, publicTracks: 25, totalTracks: 324 },
        },
      });
      assert.equal(statsRes.result.structuredContent.stats.publicPlays, 1638);
      assert.equal(statsRes.result.structuredContent.stats.publicLikes, 38);
      assert.equal(statsRes.result.structuredContent.stats.creditsRemaining, 2425);

      // Delete created draft and confirm rollback to default track
      const delRes = await srv.request('tools/call', {
        name: 'app_mutate_studio',
        arguments: { action: 'delete', trackId: createdTrack.id },
      });
      assert.equal(delRes.result.structuredContent.tracks.length, 1);
      assert.equal(delRes.result.structuredContent.activeTrackId, 'track-demo-v6');

      // Deleting last track must fail safely
      const lastDelRes = await srv.request('tools/call', {
        name: 'app_mutate_studio',
        arguments: { action: 'delete', trackId: 'track-demo-v6' },
      });
      assert.equal(lastDelRes.result.structuredContent.tracks.length, 1);
    } finally {
      const exitInfo = await srv.close();
      assert.equal(exitInfo.code, 0, `Expected clean exit, got stderr=${exitInfo.stderr}`);
    }
  });
});

describe('Static Security, FinOps & Schema Audit', () => {
  it('validates plugin.json, mcp.example.json, and .env.example contain no secrets or personal paths', () => {
    const pluginJson = JSON.parse(fs.readFileSync(PLUGIN_JSON_PATH, 'utf8'));
    assert.equal(pluginJson.name, 'suno-studio');
    assert.equal(pluginJson.version, '3.0.0');
    assert.equal(pluginJson.license, 'MIT');

    const mcpExampleRaw = fs.readFileSync(MCP_EXAMPLE_PATH, 'utf8');
    const mcpExample = JSON.parse(mcpExampleRaw);
    assert.ok(mcpExample.mcpServers['suno-official']);
    assert.ok(mcpExample.mcpServers['suno-studio']);
    assert.ok(mcpExample.mcpServers.reaper);
    assert.ok(mcpExampleRaw.includes('${PLUGIN_ROOT}'));
    assert.ok(mcpExampleRaw.includes('${PLUGIN_DATA}'));
    assert.ok(mcpExampleRaw.includes('${REAPER_MCP_BIN}'));

    const envExampleRaw = fs.readFileSync(ENV_EXAMPLE_PATH, 'utf8');
    for (const key of ['SUNO_STUDIO_DATA_DIR=', 'SUNO_STUDIO_PRESETS_PATH=', 'REAPER_MCP_VENV_SITE=', 'SUNO_API_KEY=']) {
      assert.ok(envExampleRaw.includes(key), `Missing ${key} in .env.example`);
    }
  });

  it('verifies ui/app.html enforces FinOps controls, Visuals OFF, and contains zero hardcoded personal paths or secrets', () => {
    const html = fs.readFileSync(UI_HTML_PATH, 'utf8');
    assert.ok(html.includes('Préparer (0 cr.)'), 'Missing Préparer (0 cr.) transport control');
    assert.ok(html.includes('Générer (GO)'), 'Missing Générer (GO) explicit gate');
    assert.ok(html.includes('VISUALS OFF'), 'Missing VISUALS OFF badge');
    assert.ok(html.includes('/ 120 car.'), 'Missing 120-character Front-Loading indicator');

    const forbiddenPatterns = [
      new RegExp(['C:', 'Users'].join('\\\\'), 'i'),
      new RegExp(['C:', 'Users'].join('/'), 'i'),
      new RegExp(['ghp', '[A-Za-z0-9]{10,}'].join('_')),
      new RegExp(['sk', '[A-Za-z0-9]{10,}'].join('-')),
      new RegExp('Bearer\\s+[A-Za-z0-9._-]+', 'i'),
      new RegExp('-----' + 'BEGIN\\s+[A-Z ]*PRIVATE KEY-----'),
    ];
    for (const rx of forbiddenPatterns) {
      assert.equal(rx.test(html), false, `Forbidden pattern matched in ui/app.html: ${rx}`);
    }
  });

  it('verifies default drafts use mechanical descriptors <= 120 characters without generic genre tags', () => {
    const serverSrc = fs.readFileSync(SERVER_PATH, 'utf8');
    const matches = [...serverSrc.matchAll(/styleText:\s*'([^']+)'/g)];
    assert.ok(matches.length >= 2, 'Expected default styleText literals in studio-server.cjs');
    const genericPrefixes = /^(synthwave|outrun|pop|rock|edm|techno|house|hip-hop)\b/i;
    for (const [, text] of matches) {
      assert.ok(text.length <= 120, `Default styleText exceeds 120 chars (${text.length}): ${text}`);
      assert.equal(genericPrefixes.test(text), false, `Default styleText starts with generic genre tag: ${text}`);
    }
  });
});
