[English](README.md) | [Français](README.fr.md)

# Suno Studio MCP — Console Graphique & Orchestration Suno ↔ REAPER

> **Dossier RNCP Niveau 7 / Executive MBA Chief AI Officer (CAIO)**  
> Application **MCP App (`ui://`)** illustrant l'industrialisation d'une chaîne de production audio agentique : séparation des responsabilités, gouvernance FinOps stricte, contrôle déterministe et post-production DAW fondée sur la mesure physique du signal DSP.

---

## 1. Architecture de l'application MCP & Gouvernance FinOps

L'application repose sur le **Model Context Protocol (MCP)** et son extension **MCP Apps (SEP-1865)** : une interface graphique autonome (`ui/app.html`, servie via `ui://suno-studio/app.html`) dialogue sur stdio avec son serveur MCP local Node.js (`mcp/studio-server.cjs`) pour la persistance des brouillons et orchestre **deux serveurs MCP métiers** distincts via l'agent conversationnel :

```mermaid
flowchart LR
    UI["Suno Studio v3<br/>(MCP App ui:// isolée)"]
    StudioSrv["suno-studio<br/>(Serveur MCP local Node.js)"]
    Agent["Agent Orchestrateur<br/>(Garde-fous FinOps + Protocole 4 étapes)"]
    SunoMCP["suno-official<br/>(MCP distant OAuth — 36 outils Audio actifs)"]
    ReaperMCP["reaper<br/>(MCP local Python/reapy — Pilotage DAW & DSP)"]
    DAW["REAPER 7+<br/>(Mix, FX, Mastering -14 LUFS)"]

    UI <-->|"tools/call (persistance réservée à l'UI)"| StudioSrv
    UI -->|"sendMessage / updateModelContext"| Agent
    Agent -->|"Validation explicite (GO)"| SunoMCP
    Agent -->|"Lecture seule 0 cr. (analysis/listen)"| SunoMCP
    Agent <-->|"Pilotage live & télémétrie DSP"| ReaperMCP
    ReaperMCP <-->|"Distant API (reapy HTTP 2307)"| DAW
```

### Principes clés d'architecture & gouvernance FinOps
- **Zero Secret in Repo :** aucun jeton OAuth, cookie de session, clé API, email ou chemin local en dur n'est présent dans les fichiers suivis. Les identifiants Suno restent gérés par le flux OAuth de l'hôte MCP ; les chemins locaux et presets privés passent par `.env` et `mcp_config.json` (ignorés par Git, initialisés depuis `.env.example` et `mcp.example.json`).
- **Périmètre audio strict (36 outils Audio / Visuals OFF) :** l'orchestration vers `suno-official` est strictement bornée aux **36 outils Audio actifs** (`audio-create`, `audio-covers-create`, `audio-extensions-create`, `audio-full-song`, `audio-mashups-create`, `audio-stems-create`, `audio-midi`, `speech-create`, `sounds-create`, `audio-analysis`, `audio-listen`, `audio-download`), tandis que les **16 outils Visuels/Vidéo** restent verrouillés (`VISUALS OFF`). En local, `mcp/studio-server.cjs` expose 4 outils Studio (`open_suno_studio`, `show_suno_studio`, `save_suno_track` et `app_mutate_studio` réservé à l'UI).
- **Zéro déclenchement autonome payant :** la barre de transport sépare strictement **`Préparer (0 cr.)`** (soumet le Master Prompt compilé pour revue sans dépense de crédits) et **`Générer (GO)`** (feu vert explicite exigé avant tout appel facturant).

---

## 2. Routage métier en quatre étapes (Protocole Master)

Pour éliminer le tâtonnement génératif à perte, l'onglet *Composer* intègre un **stepper déterministe en 4 étapes** en amont de la génération :

1. **Étape 1 — Déconstruction & Anti-biais (`0 cr.`) :** formulation de l'intention artistique et neutralisation des biais statistiques du moteur V6 en remplaçant les étiquettes de genre/époque génériques par des descripteurs mécaniques purs (`< 120` caractères), verrouillage `variety: 0` et balise d'intro anti-fioritures.
2. **Étape 2 — Matrice Comparative Hardware (`0 cr.`) :** sélection raisonnée des registres (batterie, basse, nappes, voix/lead) selon le triptyque *Avantages / Risques de mix / Référence studio*.
3. **Étape 3 — Métrique & Architecture Temporelle (`0 cr.`) :** arbitrage prose rythmée vs schémas de rimes (`AABB`, `ABAB`, `AAB`, `ABC`), calibrage syllabique, verrouillage de cadence (`+ MPC Lock`) et plafond de structure `<= 3:30` en 1er tir avant extension.
4. **Étape 4 — Compilation & Validation du Master Prompt (`0 cr. → GO`) :** contrôle de la jauge **Front-Loading (< 120 caractères)**, réglage des sliders V6 (`variety`, `weirdness`, `style_influence`, `audio_influence`), choix du moteur (`v6`, `v6-wild`, `custom_model_id`), garde-fou `max_mode`, puis exécution contrôlée vers `suno-official`.

---

## 3. Orchestration Suno ↔ REAPER & valeur de la mesure physique

### Pourquoi mesurer le signal plutôt que diagnostiquer « à l'aveugle » ?
Un LLM qui critique un mix uniquement sur texte ou ressenti subjectif reste exposé aux hallucinations. En couplant **Suno MCP** (`audio-analysis` / `audio-listen`) avec **REAPER MCP** (`bonfire-systems/reaper-mcp` fondé sur `python-reapy`, `librosa`, `pyloudnorm`, `numpy` et `soundfile`, complété par **FFmpeg**), chaque correction DAW s'appuie sur des **mesures physiques objectives** :

| Dimension mesurée | Méthode / Outil DSP | Décision d'ingénierie déclenchée dans REAPER |
| :--- | :--- | :--- |
| **Spectre & bandes de fréquences** | Transformée de Fourier (**FFT / STFT** via `librosa` / `analyze_frequency_spectrum`) | Détection objective de dureté / sibilance (`7–9 kHz` → de-esser dynamique `ReaXcomp` 2–4 dB) ou d'empâtement bas-médium (`200–400 Hz`). |
| **Loudness intégré (LUFS)** | Norme ITU-R BS.1770 / EBU R128 (`pyloudnorm` / `analyze_loudness` / FFmpeg `ebur128`) | Calibration broadcast exacte à **−14 LUFS** sans surcompression destructive. |
| **Crêtes & True Peak (ISP)** | `detect_clipping` / mesure inter-sample peak | Plafond limiteur fixé entre **−1,0 et −1,5 dBTP** pour éviter l'écrêtage lors de l'encodage streaming (AAC/Opus). |
| **Dynamique & transitoires** | Crest factor et LRA (`analyze_dynamics`, `analyze_transients`) | Préservation du punch rythmique et maîtrise du taux de compression sur le bus master. |
| **Champ stéréo & phase** | Corrélation Mid/Side (`analyze_stereo_field`) | Garantie de sommation mono et contrôle coupe-bas Mid/Side **< 80–100 Hz** (impératif club / voix off). |

Ce bouclage **Génération IA → Mesure physique DSP → Correction DAW automatisée → Vérification post-export** transforme l'IA générative en **chaîne de production industrielle auditable**, conforme aux exigences de traçabilité (gouvernance IA / AI Act).

---

## 4. Duplication de l'architecture vers un pipeline vidéo dédié

Le patron architectural en 4 couches (**Console MCP App `ui://` isolée + Routage métier en 4 étapes + Serveur génératif + Serveur de mesure/montage physique**) se transpose directement vers un **pipeline vidéo souverain** sans réécriture du socle :

| Couche Audio (`Suno Studio MCP`) | Équivalent Vidéo (console générique `demo-video-mcp`) |
| :--- | :--- |
| **Console MCP App (`ui://`)** | Panneau de storyboard, timing, paramètres optiques/caméra et validation FinOps par plan. |
| **Protocole Master en 4 étapes** | `1. Intention & script` → `2. Direction photo / optiques` → `3. Découpage temporel (timeline.json)` → `4. Compilation & GO`. |
| **Génération (`suno-official`)** | Génération visuelle dédiée (ex. workers GPU auto-hébergés ou cloud, ou modèles vidéo/image spécialisés). |
| **Contrôle physique (`librosa` / `pyloudnorm`)** | Contrôle qualité objectif via **FFmpeg / OpenCV** (débit, colorimétrie Rec.709, histogrammes de luminance, détection de frames corrompues, sync A/V sur les *downbeats* `audio-analysis`). |
| **Post-production (`reaper` MCP)** | Assemblage déterministe et rendu programmatique (**Remotion**, **FFmpeg**, ou pont NLE) calé au BPM exact du master audio. |

---

## 5. Installation & Vérification hors ligne

### Démarrage rapide
1. **Copier les modèles anonymisés :**
   ```bash
   cp .env.example .env
   cp mcp.example.json mcp_config.json
   ```
2. **Renseigner vos chemins locaux** dans `.env` et `mcp_config.json` (tous deux exclus par `.gitignore`).
3. **Connecter REAPER 7+ (optionnel) :** installer [`bonfire-systems/reaper-mcp`](https://github.com/bonfire-systems/reaper-mcp), activer Python 3.12 dans REAPER, exécuter `python scripts/enable_reapy.py`, puis redémarrer REAPER.
4. **Lancer le studio** dans votre client compatible MCP Apps via l'outil `open_suno_studio`.

### Tests automatisés 100 % hors ligne (zéro réseau / zéro crédit / sans REAPER)
```bash
# Serveur MCP stdio, ressource ui://, persistance des brouillons et audit statique sécurité
node --test tests/test_mcp_server.mjs

# Tests unitaires Python du pont enable_reapy (réseau bloqué)
python -m pytest -v tests
```

---

## 6. Gouvernance & Documentation
- [AGENTS.md](AGENTS.md) — Règles normatives d'ingénierie, FinOps, sécurité et DSP.
- [docs/EXECUTIVE_BRIEF_EN.md](docs/EXECUTIVE_BRIEF_EN.md) — Note de synthèse COMEX / Executive MBA (EN).
- [README.md](README.md) — Executive English documentation.
- [LICENSE](LICENSE) — Licence MIT.
