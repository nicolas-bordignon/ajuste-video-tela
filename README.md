# Ajuste de Vídeo à Tela — Ultrawide Fullscreen Fit for Firefox

A lightweight, zero-dependency **Firefox WebExtension** that removes hardcoded letterbox bars on ultrawide monitors (e.g., `21:9`) in fullscreen mode — **automatically on cinema streaming sites** and **on demand (`Alt+Shift+Z`)** everywhere else, while leaving `16:9` and `16:10` screens completely untouched.

---

## Behavior & Features

* **Automatic on cinema streaming platforms:** activates automatically in fullscreen on Netflix, Prime Video (`primevideo.com` and `amazon.*/gp/video`), Disney+, Max / HBO Max, Apple TV+, Paramount+, and Globoplay (where widescreen movies typically ship with baked-in black bars).
* **On demand everywhere else (`Alt+Shift+Z`):** on YouTube and other sites, nothing is cropped automatically. Press **`Alt+Shift+Z`** in fullscreen to toggle fill for the current video (also overrides/disables fill on streaming sites). Exiting fullscreen restores the default state.
* **Toolbar button toggle:** clicks on the extension icon toggle automatic cinema-site mode on/off (persisted in `browser.storage.local` with badge indicator).
* **Safe on non-ultrawide screens:** compares actual fullscreen aspect ratio against video aspect ratio with a `1.02` tolerance — if the screen is not wider than the video, the extension is a complete no-op.
* **Privacy-first:** zero telemetry, zero external requests (`data_collection_permissions: none`), requires only `storage`.

---

## Engineering Highlights

* **Anti-flicker CSS injection:** instead of mutating inline `video.style` (which players like YouTube continuously overwrite, causing visible flicker), the script stamps a `data-ajuste-video-tela` attribute and injects a scoped `<style>` rule with `!important`.
* **Dual layout strategy (no displacement):**
  * When `<video>` fills the fullscreen container (`>= 97%` layout width & height, e.g., Netflix), applies `object-fit: cover !important`.
  * When `<video>` is a boxed element inside the viewport (e.g., YouTube), reads `getComputedStyle(video).transform` *before* applying the attribute and **composes** `scale(zoom)` onto the player's existing transform instead of replacing it.
* **Wayland multi-monitor accuracy:** measures the fullscreen container (`clientWidth`/`clientHeight`) rather than `window.screen`, which can misreport the primary monitor's dimensions under Wayland.
* **Fullscreen hotkey capture:** video players frequently swallow browser extension shortcuts in fullscreen; the content script runs at `document_start` and intercepts `Alt+Shift+Z` during the capture phase (with a `400 ms` debounce against `browser.commands`) and sends visual `ON` / `OFF` badge feedback to the background script.

---

## Repository Structure

```text
src/
├── manifest.json     # Manifest V2 (Firefox / Gecko 128+)
├── background.js     # Toolbar toggle, storage sync, command relay & badge feedback
├── ajuste.js         # Fullscreen aspect-ratio engine, CSS injection & capture-phase hotkey
└── icons/icone.svg   # Extension icon
```

---

## Installation (Local / Development)

### Temporary install in Firefox
1. Open `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on…** and select `src/manifest.json`.

### Package `.xpi`
```bash
cd src && zip -r ../ajuste-video-tela.xpi manifest.json background.js ajuste.js icons/
```
