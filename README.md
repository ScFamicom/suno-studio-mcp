[English](README.md) | [Français](README.fr.md)

# Suno Studio MCP — Visual Console & Suno ↔ REAPER Orchestration

> **Executive MBA / CAIO Capstone (RNCP Level 7)**  
> **MCP App (`ui://`)** demonstrating an industrial-grade agentic audio production pipeline: separation of responsibilities, strict FinOps governance, deterministic prompt routing, and DAW post-production driven by physical DSP signal measurements.

---

## 1. MCP App Architecture & FinOps Governance

The studio is built on the **Model Context Protocol (MCP)** and its **MCP Apps (SEP-1865)** extension: a self-contained visual console (`ui/app.html`, served via `ui://suno-studio/app.html`) communicates over stdio with its local Node.js MCP server (`mcp/studio-server.cjs`) for draft persistence and orchestrates **two specialized MCP servers** through the host agent:

```mermaid
flowchart LR
    UI["Suno Studio v3<br/>(Isolated MCP App ui://)"]
    StudioSrv["suno-studio<br/>(Local Node.js MCP Server)"]
    Agent["Orchestrator Agent<br/>(FinOps Guardrails + 4-Step Protocol)"]
    SunoMCP["suno-official<br/>(Remote OAuth MCP — 36 Audio Tools Active)"]
    ReaperMCP["reaper<br/>(Local Python/reapy MCP — DAW Control & DSP)"]
    DAW["REAPER 7+<br/>(Mix, FX, Mastering -14 LUFS)"]

    UI <-->|"tools/call (app-only persistence)"| StudioSrv
    UI -->|"sendMessage / updateModelContext"| Agent
    Agent -->|"Explicit GO validation"| SunoMCP
    Agent -->|"Read-only 0 cr. (analysis/listen)"| SunoMCP
    Agent <-->|"Live DAW control & DSP telemetry"| ReaperMCP
    ReaperMCP <-->|"Distant API (reapy HTTP 2307)"| DAW
```

### Core Architecture & FinOps Principles
- **Zero Secret in Repo:** No OAuth tokens, session cookies, API keys, emails, or hardcoded personal filesystem paths exist in tracked files. Suno authentication relies on the host MCP OAuth flow; optional local paths and private voice/workspace presets are loaded from `.env` and `mcp_config.json` (gitignored, initialized from `.env.example` and `mcp.example.json`).
- **Strict Audio Perimeter (36 Audio Tools / Visuals OFF):** Downstream orchestration against `suno-official` strictly scopes to the **36 active Audio tools** (`audio-create`, `audio-covers-create`, `audio-extensions-create`, `audio-full-song`, `audio-mashups-create`, `audio-stems-create`, `audio-midi`, `speech-create`, `sounds-create`, `audio-analysis`, `audio-listen`, `audio-download`), while all **16 Visuals/Video tools** remain locked (`VISUALS OFF`). Locally, `mcp/studio-server.cjs` exposes 4 Studio tools (`open_suno_studio`, `show_suno_studio`, `save_suno_track`, and app-only `app_mutate_studio`).
- **Zero Autonomous Paid Execution:** The transport bar strictly separates **`Préparer (0 cr.)`** (submits the compiled Master Prompt for human/agent review at zero credit cost) from **`Générer (GO)`** (explicit green light required before invoking any billable tool).

---

## 2. Four-Step Business Routing (Master Protocol)

To eliminate blind generative trial-and-error, the *Composer* view embeds a deterministic **4-step stepper** ahead of generation:

1. **Step 1 — Deconstruction & Anti-Bias (`0 cr.`):** Captures artistic intent and strips Suno V6 statistical genre biases by replacing generic genre/era labels with pure mechanical hardware/mix descriptors (`< 120` chars), locking `variety: 0`, and injecting an anti-flourish intro tag.
2. **Step 2 — Hardware Comparative Matrix (`0 cr.`):** Evaluates drum, bass, synth/pad, and vocal registers across a *Strengths / Mix Risks / Studio Reference* matrix before prompt assembly.
3. **Step 3 — Meter & Temporal Architecture (`0 cr.`):** Arbitrates rhythmic prose vs rhyme schemes (`AABB`, `ABAB`, `AAB`, `ABC`), calibrates syllable density, injects cadence lock (`+ MPC Lock`), and caps initial single-shot structure at `<= 3:30` before extension.
4. **Step 4 — Compilation & Master Prompt Validation (`0 cr. → GO`):** Validates the **Front-Loading gauge (`< 120` characters)**, configures V6 sliders (`variety`, `weirdness`, `style_influence`, `audio_influence`), selects the engine (`v6`, `v6-wild`, `custom_model_id`) and credit-multiplier guard (`max_mode`), and waits for explicit **GO** confirmation.

---

## 3. Suno ↔ REAPER Orchestration & Physical DSP Value

### Why Measure the Signal Instead of Guessing "Blind"?
An LLM critiquing audio solely from text prompts or subjective impressions hallucinates mix defects. Pairing **Suno MCP** (`audio-analysis` / `audio-listen`) with **REAPER MCP** (`bonfire-systems/reaper-mcp` backed by `python-reapy`, `librosa`, `pyloudnorm`, `numpy`, and `soundfile`, plus **FFmpeg**) grounds every post-production adjustment in **verifiable physical DSP telemetry**:

| Measured Dimension | Physical Method / DSP Tool | Engineering Action Triggered in REAPER |
| :--- | :--- | :--- |
| **Spectrum & Frequency Bands** | Fourier Transform (**FFT / STFT** via `librosa` / `analyze_frequency_spectrum`) | Objective detection of vocal harshness/sibilance (`7–9 kHz` → dynamic `ReaXcomp` de-esser, 2–4 dB) or low-mid buildup (`200–400 Hz`). |
| **Integrated Loudness (LUFS)** | ITU-R BS.1770 / EBU R128 (`pyloudnorm` / `analyze_loudness` / FFmpeg `ebur128`) | Exact broadcast/streaming calibration to **−14 LUFS** without destructive over-limiting. |
| **Peaks & True Peak (ISP)** | `detect_clipping` / inter-sample peak measurement | Limiter ceiling fixed at **−1.0 to −1.5 dBTP** to prevent inter-sample clipping during AAC/Opus lossy transcoding. |
| **Dynamics & Transients** | Crest factor & LRA (`analyze_dynamics`, `analyze_transients`) | Preserves drum transient punch and bounds bus compression ratios. |
| **Stereo Field & Phase** | Mid/Side correlation (`analyze_stereo_field`) | Guarantees mono compatibility and enforces **< 80–100 Hz** Mid/Side low-end focus. |

This closed loop—**AI Generation → Physical DSP Measurement → Automated DAW Correction → Post-Export Verification**—converts generative audio into an **auditable industrial pipeline** aligned with enterprise AI governance and EU AI Act traceability requirements.

---

## 4. Architecture Duplication for a Sovereign Video Pipeline

The decoupled 4-layer architecture (**isolated `ui://` MCP App console + 4-step business router + generative worker MCP + physical QC/assembly MCP**) transfers directly to a **sovereign video production pipeline**:

| Audio Layer (`Suno Studio MCP`) | Video Equivalent (generic `demo-video-mcp` console) |
| :--- | :--- |
| **MCP App Console (`ui://`)** | Storyboard panel, shot timing, camera lens controls, and per-shot FinOps gate. |
| **4-Step Master Protocol** | `1. Narrative & Script` → `2. Cinematography & Optics` → `3. Shot Timeline (timeline.json)` → `4. Compile & GO`. |
| **Generation (`suno-official`)** | Dedicated visual generation worker (e.g., self-hosted or cloud GPU workers, or specialized image/video models). |
| **Physical QC (`librosa` / `pyloudnorm`)** | Objective signal QC via **FFmpeg / OpenCV** (bitrate, Rec.709 colorimetry, luminance histograms, corrupt-frame checks, A/V downbeat sync from `audio-analysis`). |
| **Post-Production (`reaper` MCP)** | Deterministic frame-accurate assembly (**Remotion**, **FFmpeg**, or NLE bridge) locked to master BPM. |

---

## 5. Quickstart & Offline Verification

### Installation
1. **Copy anonymized templates:**
   ```bash
   cp .env.example .env
   cp mcp.example.json mcp_config.json
   ```
2. **Fill in local paths** inside `.env` and `mcp_config.json` (both files are excluded by `.gitignore`).
3. **Connect REAPER 7+ (optional):** install [`bonfire-systems/reaper-mcp`](https://github.com/bonfire-systems/reaper-mcp), enable Python 3.12 in REAPER preferences, run `python scripts/enable_reapy.py`, and restart REAPER.
4. **Launch the studio** in an MCP Apps-compatible client by invoking `open_suno_studio`.

### Offline Automated Tests (Zero Network / Zero Credits / No REAPER Required)
```bash
# Node MCP stdio server, ui:// resource, draft CRUD & static security audit
node --test tests/test_mcp_server.mjs

# Python enable_reapy utility tests (network-blocked)
python -m pytest -v tests
```

---

## 6. Governance & Documentation
- [AGENTS.md](AGENTS.md) — Normative engineering, FinOps, security, and DSP rules.
- [docs/EXECUTIVE_BRIEF_EN.md](docs/EXECUTIVE_BRIEF_EN.md) — One-page COMEX / Executive MBA brief.
- [README.fr.md](README.fr.md) — Documentation complète en français.
- [LICENSE](LICENSE) — MIT License.
