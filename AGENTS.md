# AGENTS.md — Normative Governance & Engineering Rules

This file defines mandatory, non-negotiable engineering, security, FinOps, and audio DSP quality rules for **Suno Studio MCP** (`suno-studio-mcp`). All human contributors and AI agents operating in this repository must strictly enforce these rules.

## 1. Zero Secret in Repo (Security & Privacy)
- **Never commit secrets**: OAuth tokens, session cookies, API keys (`SUNO_API_KEY`), private certificates/keys (`*.pem`, `*.key`), personal email addresses, or hardcoded local filesystem paths (e.g., `C:\Users\...`, personal usernames, private REAPER project/venv paths) must NEVER appear in any tracked file, test fixture, or documentation file.
- **Templates only**: Only anonymized templates (`.env.example`, `mcp.example.json`) using empty values or `${PLUGIN_ROOT}` / `${PLUGIN_DATA}` / `${REAPER_MCP_BIN}` placeholders are allowed in Git.
- **Gitignore enforcement**: `.env`, `.env.*` (except `!.env.example`), `mcp_config.json` (except `!mcp.example.json`), `studio.json`, `suno.json`, `*.local.json`, `*.pem`, `*.key`, `data/`, `node_modules/`, `__pycache__/`, and `.pytest_cache/` must stay excluded from tracking.

## 2. Strict Functional Perimeter (36 Audio Tools / Visuals OFF)
- **Local Studio Server (`mcp/studio-server.cjs`)**: Serves the isolated `ui://suno-studio/app.html` MCP App resource (`ui/app.html`) and exposes 4 Studio tools: `open_suno_studio`, `show_suno_studio`, `save_suno_track`, and app-only `app_mutate_studio` (`_meta.ui.visibility: ["app"]`).
- **Suno Audio Perimeter**: Downstream orchestration against `suno-official` is strictly limited to the **36 active Audio tools** (`audio-*`, `speech-create`, `sounds-create`, and 0-credit read/inspection tools).
- **Visuals OFF**: All **16 Visuals/Video tools** (cover art generation, canvas/video generation) remain strictly locked (`VISUALS OFF` in UI and agent routing). Do not invoke or unlock visual generation tools in this audio studio pipeline.

## 3. FinOps Guardrail — Zero Autonomous Paid Execution
- **Strict Split (`Préparer (0 cr.)` vs `Générer (GO)`)**:
  - `Préparer (0 cr.)`: Executes the 4-step Master Protocol, front-loading validation (`styleText` `< 120` chars, mechanical hardware descriptors without generic genre tags), meter/BPM structuring, and `0`-credit read calls (`audio-analysis`, `audio-listen`, library/account/voice listing).
  - `Générer (GO)`: Paid generation (`audio-create`, `audio-covers-create`, `audio-extensions-create`, `audio-stems-create`, confirmed `audio-midi`) MUST NEVER be triggered autonomously by an agent without explicit user **GO** validation.
- **High-cost options**: Enabling `max_mode` (credit multiplier) or 12-stem separation (50 cr.) requires explicit user awareness and confirmation.

## 4. REAPER Post-Production Loop Based on Physical DSP Measurements
Every DAW mixing and mastering decision inside REAPER (`bonfire-systems/reaper-mcp` + `python-reapy`) must rely on **objective physical signal telemetry**—never on blind text guesses:
- **Integrated Loudness**: Target **−14 LUFS** (ITU-R BS.1770 / EBU R128 via `pyloudnorm` / `analyze_loudness` / FFmpeg `ebur128`) without destructive over-compression.
- **True Peak Ceiling**: Cap inter-sample peaks between **−1.0 and −1.5 dBTP** (`detect_clipping`) to avoid AAC/Opus streaming distortion.
- **Spectral & Frequency Analysis**: Use **FFT / STFT** (`librosa` / `analyze_frequency_spectrum`) to isolate harshness/sibilance (`7–9 kHz` → dynamic de-esser) and low-mid mud (`200–400 Hz`).
- **Stereo Field & Phase**: Verify Mid/Side correlation (`analyze_stereo_field`) and enforce mono summing / high-pass Side control **< 80–100 Hz**.

## 5. Line Endings & Hygiene
- `.gitattributes` enforces `* text=auto eol=lf`. All text files in the repository must use **LF (`\n`)** line endings with **0 CRLF** remaining.
- Keep `ui/app.html` bundled cleanly without external runtime CDN dependencies or regressions to tabs, scrolling, or the fixed bottom transport bar.

## 6. Mandatory Pre-Commit Verification Commands
Before committing or pushing any change, run **100% offline** verification and confirm all checks pass:

```bash
# 1. Offline Node MCP App test suite
node --test tests/test_mcp_server.mjs

# 2. Offline Python utility tests (network blocked)
python -m pytest -v tests

# 3. Verify 0 CRLF line endings across repository text files
git ls-files --eol

# 4. Inspect staging tree & diff
git status
git diff --stat
```

If any test fails, any CRLF line ending persists, or any secret/personal path pattern matches, **stop immediately** and fix before committing.
