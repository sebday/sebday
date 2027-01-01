# Sebastien Day

[sebday.dev](https://sebday.dev) · [X (@sebday_)](https://x.com/sebday_) · [day.marketing](https://day.marketing) · [day.technology](https://day.technology)

Given an Amiga A600 at 8 by my Uncle Tim and never really stopped. Tinkering with Linux, hardware, websites, sheds, and today an Arch shell & Amiga emulator written in [Blood*](https://github.com/anomalyco/blood). I'm also good at selling things online — running numerous Shopify stores and developing apps at [day.marketing](https://day.marketing) and [day.technology](https://day.technology).

`Arch Linux` · `Hyprland` · `Ghostty` · `Blood`

---

## Written in Blood

This repository powers **[sebday.dev](https://sebday.dev)** — built end-to-end in **Blood (`0.0.29`)** on [blood-web](https://github.com/anomalyco/blood-web) and hosted on **Cloudflare Pages**.

- **Zero `node_modules`**, zero JS build tools, and **`0 B` JS** on all 34 blog posts, `/posts/`, `/about/`, `/tags/`, and `/archives/`.
- **Two pure-Blood WASM islands** — the interactive terminal homepage and the WebGL2 3D shed configurator.
- **Native Blood SSG** (`ssg/`) — compiles Markdown posts from `content/blog/` and static pages straight into `dist/`.

### What's in this repo

- **`launcher/`** — Pure-Blood WASM terminal / MOTD homepage for [sebday.dev](https://sebday.dev) with live `now playing` status (synced from EvoPlayer via `scripts/publish-nowplaying.mjs`), theme switcher, and an interactive `❯` prompt with live autosuggest and inline math.
- **`shed/`** — **[sebday.dev/3d/shed](https://sebday.dev/3d/shed/)**: interactive 3D Office Studio with zero Three.js — rendered via a pure-Blood WebGL2 PBR raytracer (grounded shadows, glossy reflections, beveled geometry, live stove fire, and separable Gaussian bloom).
- **`ssg/`** — Native Blood static site generator.
- **`scripts/`** — Build (`build.sh`), Cloudflare Pages deploy (`deploy.sh`), asset cache-busting, and the systemd user service for live `now playing` updates.

### Companion Projects

- **[AmiBlood](https://amiblood.dev)** — Amiga A1200 emulator, clean-room Bloodstart ROM & Bloodbench desktop running live in WASM.
- **[EvoShell](https://evoshell.dev)** — Arch Linux + Hyprland desktop shell, bar, TUI dashboard, audio player & runner written in Blood.

---

## Build & Deploy

```bash
./scripts/build.sh   # builds launcher & shed WASM islands + native SSG -> dist/
./scripts/deploy.sh  # deploys dist/ to Cloudflare Pages
```
