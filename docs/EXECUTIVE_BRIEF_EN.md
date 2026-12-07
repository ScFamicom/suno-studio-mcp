# Executive Brief — Suno Studio MCP (CAIO / EMBA)

## Business Problem
Enterprise adoption of generative audio AI fails on three operational fronts: **uncontrolled credit burn** from trial-and-error prompting, **inconsistent stylistic fidelity** caused by statistical genre bias, and **non-compliant streaming output** when raw AI renders skip physical mastering. Without deterministic pre-flight validation and measurable post-production, creative teams waste compute budget and cannot audit quality decisions.

## Architectural Trade-Off
Instead of a monolithic cloud wrapper or a blind LLM-critique loop, **Suno Studio MCP** decouples user interaction, cost authorization, generation, and DAW mastering across isolated **Model Context Protocol (MCP)** boundaries:
- **Local MCP App UI vs. Free-Form Chat:** A dedicated **SEP-1865 `ui://` console** (`ui/app.html` + `mcp/studio-server.cjs`) enforces structured parameters and visual FinOps controls that raw chat prompts cannot guarantee.
- **Physical DSP Telemetry vs. Blind Text Critique:** Integrating **REAPER** via `bonfire-systems/reaper-mcp` grounds EQ, limiting, and stereo fixes in deterministic signal metrics rather than subjective LLM guesses.

## Verified Architecture & FinOps Controls
- **Local Studio Server (`mcp/studio-server.cjs`):** Runs over stdio with JSON draft persistence isolated via `--data-dir` / `SUNO_STUDIO_DATA_DIR`, serving `ui://suno-studio/app.html` (`text/html;profile=mcp-app`) and exposing 4 Studio tools: `open_suno_studio`, `show_suno_studio`, `save_suno_track`, and app-only `app_mutate_studio` (`_meta.ui.visibility: ["app"]`).
- **Strict Perimeter (`36 Audio Active / 16 Visuals Locked`):** Downstream orchestration on `suno-official` targets only the 36 active Audio tools; the UI displays the **`VISUALS OFF`** lock badge blocking the 16 visual/video generation endpoints.
- **Explicit Cost Gate (`Préparer 0 cr.` vs. `Générer GO`):** Verified in `ui/app.html` (`btn-prepare` vs. `btn-generate`), ensuring the 4-step Master Protocol—including the **120-character Front-Loading meter** (`< 120` chars) and mechanical descriptor defaults (`<= 120` chars in `studio-server.cjs`)—completes at **0 credits** before any user-authorized **GO**.
- **Physical DAW Post-Production Bridge:** `scripts/enable_reapy.py` enables REAPER 7+ distant API connectivity (`reapy.config.enable_dist_api()`), feeding automated REAPER mastering targets: **−14 LUFS** (ITU-R BS.1770 / EBU R128), **−1.0 to −1.5 dBTP** True Peak ceiling, **FFT/STFT** spectral sweeps (`7–9 kHz` sibilance, `200–400 Hz` buildup), and Mid/Side mono checks (`< 80–100 Hz`).

## Risk & Compliance Controls
- **Zero Secret in Repo:** Audited templates (`.env.example`, `mcp.example.json`) use placeholders (`${PLUGIN_ROOT}`, `${PLUGIN_DATA}`, `${REAPER_MCP_BIN}`); `.gitignore` blocks `.env*`, `mcp_config.json`, `studio.json`, `*.pem`, `*.key`, and local data, while `.gitattributes` enforces LF line endings (`0 CRLF`).
- **Automated Offline QA:** Verified locally with zero network/credits/REAPER via `tests/test_mcp_server.mjs` (`node --test`) and `tests/test_enable_reapy.py` (`pytest` with socket calls blocked), backed by normative agent guardrails in [AGENTS.md](../AGENTS.md).
- **Auditability:** Every prompt parameter, DSP metric, and explicit GO trigger stays traceable per track draft, supporting EU AI Act governance standards.

## Business Transferability
This 4-layer decoupled pattern (**isolated `ui://` control plane + 4-step deterministic router + metered generative worker + physical QC/assembly engine**) transfers without architectural rewrites to a generic video-production MCP console (`demo-video-mcp`) — replacing Suno with GPU visual workers (self-hosted or cloud) and REAPER/librosa with FFmpeg/OpenCV Rec.709 quality gates and Remotion/NLE assembly.
