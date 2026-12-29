// EvoShell + Hyprland Tiling Desktop Controller (BIOS Boot + 3-Tile Dwindle + EvoBar + EvoPanel)
(() => {
  const desktop = document.getElementById("evoshell-desktop");
  const stage = document.getElementById("hypr-stage");
  const rightStack = document.getElementById("hypr-right-stack");
  const tileBrowser = document.getElementById("tile-browser");
  const tileTerminal = document.getElementById("tile-terminal");
  const tileGame = document.getElementById("tile-game");
  const splitH = document.getElementById("hypr-split");
  const splitV = document.getElementById("hypr-split-v");
  const browserFrame = document.getElementById("browser-frame");
  const gameFrame = document.getElementById("game-frame");
  const gameBinEl = document.getElementById("game-tile-bin");
  const urlForm = document.getElementById("brave-bar");
  const urlInput = document.getElementById("brave-url");
  const tabTitleEl = document.getElementById("brave-tab-title");
  const extLink = document.getElementById("brave-ext");

  const biosSplash = document.getElementById("bios-splash");
  const biosLog = document.getElementById("bios-log");
  const biosStatus = document.getElementById("bios-status");

  const panelEl = document.getElementById("evopanel");
  const panelCmdEl = document.getElementById("evopanel-cmd");
  const panelBodyEl = document.getElementById("evopanel-body");
  const panelPinBtn = document.getElementById("evopanel-pin");
  const panelCloseBtn = document.getElementById("evopanel-close");

  if (
    !(desktop instanceof HTMLElement) ||
    !(stage instanceof HTMLElement) ||
    !(tileBrowser instanceof HTMLElement) ||
    !(tileTerminal instanceof HTMLElement) ||
    !(browserFrame instanceof HTMLIFrameElement)
  ) {
    return;
  }

  let focusedTile = "browser";
  let currentPath = "/site/";
  let currentGamePath = "/skidmarks/";
  let splitColPct = 54;
  let splitRowPct = 52;
  let activePanel = "";
  let panelPinned = false;
  let calClockTimer = 0;
  let calMonthOffset = 0;

  const GAME_PATHS = new Set(["/skidmarks/", "/galaga/", "/zeewolf/"]);
  const githubUser = desktop.dataset.githubUser || "sebday";
  const lat = desktop.dataset.lat || "52.9225";
  const lon = desktop.dataset.lon || "-1.4746";

  // =========================================================================
  // 1. Full-Screen BIOS -> Arch Linux 6.8 -> Hyprland 0.57.2 Boot Sequence
  // =========================================================================
  let bootDone = false;
  let bootTimers = [];

  function finishBiosBoot() {
    if (bootDone) return;
    bootDone = true;
    for (const id of bootTimers) clearTimeout(id);
    bootTimers = [];

    desktop.classList.remove("is-booting");
    desktop.classList.add("is-hypr-entering");
    if (biosSplash instanceof HTMLElement) {
      biosSplash.classList.add("is-done");
      setTimeout(() => biosSplash.classList.add("hidden"), 340);
    }

    // Boot the 3rd-tile WASM game right after BIOS finishes so v86 + BIOS don't contend on load
    if (
      gameFrame instanceof HTMLIFrameElement &&
      stage.dataset.gameClosed !== "true" &&
      (!gameFrame.src || gameFrame.src === "about:blank")
    ) {
      const initialGame = gameFrame.dataset.src || currentGamePath;
      currentGamePath = initialGame;
      gameFrame.src = initialGame;
    }

    setTimeout(() => {
      desktop.classList.remove("is-hypr-entering");
      emitResize();
    }, 420);
  }

  function runBiosBoot() {
    if (location.search.includes("nobios")) {
      finishBiosBoot();
      return;
    }
    if (!(biosSplash instanceof HTMLElement) || !(biosLog instanceof HTMLElement)) {
      desktop.classList.remove("is-booting");
      return;
    }
    bootDone = false;
    for (const id of bootTimers) clearTimeout(id);
    bootTimers = [];

    biosSplash.classList.remove("hidden", "is-done");
    desktop.classList.add("is-booting");
    biosLog.replaceChildren();
    if (biosStatus) biosStatus.textContent = "UEFI POST";

    const themeNow = window.__evoshell?.currentTheme?.() || document.documentElement.dataset.theme || "blood";
    const steps = [
      [0,    "SEBDAY.DEV UEFI/BIOS v0.0.26  (Dell Precision Tower 5810 · Blood/WASM)", "is-accent"],
      [60,   "Copyright (C) 1993-2026 Sebastien Day · Derby, UK", "is-muted"],
      [120,  "", ""],
      [160,  "CPU  : Intel(R) Xeon(R) E5-1620 v3 @ 3.60GHz  [v86 x86_32 JIT]", ""],
      [240,  "GPU  : AMD Radeon RX 7600  (2560x1440 x3, 3840x2160)", ""],
      [320,  "MEM  : 65536 KB WASM RAM OK  ·  31.3 GiB Host", "is-ok"],
      [410,  "BOOT : /boot/vmlinuz-6.8.12  root=/dev/host9p  console=tty1", ""],
      [510,  "", ""],
      [570,  "[    0.000000] Linux version 6.8.12 (builder@archlinux) #5 PREEMPT_DYNAMIC", "is-muted", "tty1 · KERNEL"],
      [660,  "[    0.118402] x86/fpu: Supporting XSAVE feature set", "is-muted"],
      [750,  "[    0.241910] 9p: Installing v9fs 9p2000 file system support", "is-muted"],
      [860,  "[  OK  ] Mounted /mnt  (host9p: 35 blog posts, about.md, 3 Blood WASM games)", "is-ok", "tty1 · SYSTEMD"],
      [1010, "[  OK  ] Started evotheme.service  (palette: " + themeNow + ")", "is-ok", "tty1 · EVOSHELL"],
      [1150, "[  OK  ] Started evobar.service    (34px layer-shell · BTC · Weather · Clock)", "is-ok"],
      [1290, "[  OK  ] Started Ghostty 1.4.0     (fastfetch + interactive Linux 6.8)", "is-ok"],
      [1430, "[  OK  ] Started Brave + Skidmarks (Blood WASM arcade · workspace 1)", "is-ok"],
      [1580, "[  OK  ] Starting Hyprland 0.57.2 (Wayland)...", "is-accent", "tty1 · HYPRLAND"],
    ];

    const cursorSpan = document.createElement("span");
    cursorSpan.className = "bios-cursor";
    cursorSpan.setAttribute("aria-hidden", "true");

    for (const [delay, text, cls, status] of steps) {
      bootTimers.push(setTimeout(() => {
        if (bootDone) return;
        const line = document.createElement("div");
        line.className = "bios-line" + (cls ? " " + cls : "");
        line.textContent = text || " ";
        biosLog.append(line);
        line.append(cursorSpan);
        if (status && biosStatus) biosStatus.textContent = status;
      }, delay));
    }

    bootTimers.push(setTimeout(finishBiosBoot, 1950));
  }

  // Skip BIOS on click or key press
  biosSplash?.addEventListener("pointerdown", finishBiosBoot);
  window.addEventListener("keydown", e => {
    if (!bootDone && biosSplash && !biosSplash.classList.contains("hidden")) {
      if (e.key === "Escape" || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        finishBiosBoot();
      }
    }
  });

  // Start BIOS boot immediately on first load!
  runBiosBoot();

  // =========================================================================
  // 2. Hyprland 3-Tile Dwindle Focus, Swap, Maximize & Split Resize
  // =========================================================================
  function emitResize() {
    window.dispatchEvent(new CustomEvent("evodesktop:resize"));
  }

  function updateTrayActive() {
    desktop.querySelectorAll("[data-tray-focus]").forEach(btn => {
      if (btn instanceof HTMLElement) {
        const name = btn.dataset.trayFocus;
        const isClosed = name === "game" && stage.dataset.gameClosed === "true";
        btn.dataset.active = !isClosed && name === focusedTile ? "true" : "false";
      }
    });
  }

  function focusTile(name) {
    if (name !== "browser" && name !== "terminal" && name !== "game") return;
    if (name === "game" && stage.dataset.gameClosed === "true") {
      stage.dataset.gameClosed = "false";
      if (gameFrame instanceof HTMLIFrameElement && (!gameFrame.src || gameFrame.src === "about:blank")) {
        gameFrame.src = currentGamePath;
      }
      emitResize();
    }

    focusedTile = name;
    tileBrowser.dataset.focused = name === "browser" ? "true" : "false";
    tileTerminal.dataset.focused = name === "terminal" ? "true" : "false";
    if (tileGame instanceof HTMLElement) {
      tileGame.dataset.focused = name === "game" ? "true" : "false";
    }
    updateTrayActive();

    const maxTile = stage.dataset.maximized || "";
    if (maxTile && maxTile !== name) {
      stage.dataset.maximized = "";
      emitResize();
    }

    window.dispatchEvent(new CustomEvent("evodesktop:focus", { detail: name }));
    if (name === "game" && gameFrame instanceof HTMLIFrameElement) {
      try { gameFrame.contentWindow?.focus(); } catch {}
    }
  }

  function loadGameInTile(path, binLabel, focus = true) {
    if (!(gameFrame instanceof HTMLIFrameElement)) return;
    const wasClosed = stage.dataset.gameClosed === "true";
    if (wasClosed) {
      stage.dataset.gameClosed = "false";
      emitResize();
    }
    const clean = GAME_PATHS.has(path) ? path : "/skidmarks/";
    currentGamePath = clean;
    if (wasClosed || gameFrame.src === "about:blank" || !gameFrame.src.endsWith(clean)) {
      gameFrame.src = clean;
    }
    const bin = binLabel || (clean === "/galaga/" ? "./galaga" : clean === "/zeewolf/" ? "./zeewolf" : "./skidmarks");
    if (gameBinEl) gameBinEl.textContent = bin;
    desktop.querySelectorAll("[data-game-pick]").forEach(btn => {
      if (btn instanceof HTMLElement) {
        btn.dataset.active = btn.dataset.gamePick === clean ? "true" : "false";
      }
    });
    if (focus) focusTile("game");
  }

  function swapTiles() {
    stage.dataset.swapped = stage.dataset.swapped === "true" ? "false" : "true";
    emitResize();
  }

  function toggleMaximize(tileName) {
    const cur = stage.dataset.maximized || "";
    stage.dataset.maximized = cur === tileName ? "" : tileName;
    if (stage.dataset.maximized) {
      focusTile(tileName);
    }
    setTimeout(emitResize, 30);
  }

  function closeGameTile() {
    if (stage.dataset.maximized === "game") stage.dataset.maximized = "";
    stage.dataset.gameClosed = "true";
    if (gameFrame instanceof HTMLIFrameElement) {
      try { gameFrame.contentWindow?.dispatchEvent(new Event("pagehide")); } catch {}
      gameFrame.src = "about:blank";
    }
    if (focusedTile === "game") focusTile("terminal");
    updateTrayActive();
    setTimeout(emitResize, 30);
  }

  function setBarPos(pos) {
    const next = pos === "bottom" ? "bottom" : "top";
    desktop.dataset.barPos = next;
    try { localStorage.setItem("evoshell-bar-pos", next); } catch {}
    if (activePanel) positionPanel(activePanel);
    setTimeout(emitResize, 30);
  }

  try {
    const savedPos = localStorage.getItem("evoshell-bar-pos");
    if (savedPos === "top" || savedPos === "bottom") {
      desktop.dataset.barPos = savedPos;
    }
  } catch {}

  tileBrowser.addEventListener("pointerdown", () => focusTile("browser"));
  tileTerminal.addEventListener("pointerdown", () => focusTile("terminal"));
  tileGame?.addEventListener("pointerdown", () => focusTile("game"));

  // Detect clicks inside either iframe (Browser or Blood WASM Game)
  window.addEventListener("blur", () => {
    setTimeout(() => {
      if (document.activeElement === browserFrame) focusTile("browser");
      else if (document.activeElement === gameFrame) focusTile("game");
    }, 0);
  });

  desktop.querySelectorAll("[data-tray-focus]").forEach(btn => {
    btn.addEventListener("click", () => {
      const target = btn.getAttribute("data-tray-focus");
      if (!target) return;
      if (target === "game" && stage.dataset.gameClosed === "true") {
        loadGameInTile(currentGamePath, "", true);
        setTimeout(emitResize, 30);
      } else {
        focusTile(target);
      }
    });
  });

  desktop.querySelectorAll("[data-game-pick]").forEach(btn => {
    btn.addEventListener("click", e => {
      e.stopPropagation();
      const path = btn.getAttribute("data-game-pick");
      const bin = btn.getAttribute("data-game-bin");
      if (path) loadGameInTile(path, bin, true);
    });
  });

  desktop.querySelectorAll("[data-tile-close]").forEach(btn => {
    btn.addEventListener("click", e => {
      e.stopPropagation();
      if (btn.getAttribute("data-tile-close") === "game") closeGameTile();
    });
  });

  desktop.querySelectorAll("[data-tile-max]").forEach(btn => {
    btn.addEventListener("click", e => {
      e.stopPropagation();
      const target = btn.getAttribute("data-tile-max");
      if (target) toggleMaximize(target);
    });
  });

  desktop.querySelector('[data-tray-action="swap"]')?.addEventListener("click", swapTiles);
  desktop.querySelector('[data-tray-action="barpos"]')?.addEventListener("click", () => {
    setBarPos(desktop.dataset.barPos === "bottom" ? "top" : "bottom");
  });

  // Draggable Vertical Hyprland Split (Left Master <-> Right Stack)
  function applyColSplit(pct) {
    splitColPct = Math.max(30, Math.min(76, pct));
    stage.style.setProperty("--split-pct", `${splitColPct.toFixed(1)}%`);
    emitResize();
  }

  if (splitH instanceof HTMLElement) {
    let dragging = false;
    splitH.addEventListener("pointerdown", e => {
      dragging = true;
      splitH.classList.add("is-dragging");
      desktop.classList.add("is-resizing");
      splitH.setPointerCapture(e.pointerId);
    });
    splitH.addEventListener("pointermove", e => {
      if (!dragging) return;
      const rect = stage.getBoundingClientRect();
      const pad = 14;
      const usable = Math.max(1, rect.width - pad * 2);
      const rel = ((e.clientX - (rect.left + pad)) / usable) * 100;
      applyColSplit(stage.dataset.swapped === "true" ? 100 - rel : rel);
    });
    const endDrag = () => {
      if (!dragging) return;
      dragging = false;
      splitH.classList.remove("is-dragging");
      desktop.classList.remove("is-resizing");
      emitResize();
    };
    splitH.addEventListener("pointerup", endDrag);
    splitH.addEventListener("pointercancel", endDrag);
    splitH.addEventListener("dblclick", () => applyColSplit(54));
    splitH.addEventListener("keydown", e => {
      if (e.key === "ArrowLeft") { e.preventDefault(); applyColSplit(splitColPct - 4); }
      else if (e.key === "ArrowRight") { e.preventDefault(); applyColSplit(splitColPct + 4); }
      else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); applyColSplit(54); }
    });
  }

  // Draggable Horizontal Hyprland Split (Top-Right Ghostty <-> Bottom-Right 3D Shed)
  function applyRowSplit(pct) {
    splitRowPct = Math.max(24, Math.min(78, pct));
    if (rightStack instanceof HTMLElement) {
      rightStack.style.setProperty("--stack-pct", `${splitRowPct.toFixed(1)}%`);
    }
    emitResize();
  }

  if (splitV instanceof HTMLElement && rightStack instanceof HTMLElement) {
    let dragging = false;
    splitV.addEventListener("pointerdown", e => {
      dragging = true;
      splitV.classList.add("is-dragging");
      desktop.classList.add("is-resizing-v");
      splitV.setPointerCapture(e.pointerId);
    });
    splitV.addEventListener("pointermove", e => {
      if (!dragging) return;
      const rect = rightStack.getBoundingClientRect();
      const rel = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 100;
      applyRowSplit(rel);
    });
    const endDrag = () => {
      if (!dragging) return;
      dragging = false;
      splitV.classList.remove("is-dragging");
      desktop.classList.remove("is-resizing-v");
      emitResize();
    };
    splitV.addEventListener("pointerup", endDrag);
    splitV.addEventListener("pointercancel", endDrag);
    splitV.addEventListener("dblclick", () => applyRowSplit(52));
    splitV.addEventListener("keydown", e => {
      if (e.key === "ArrowUp") { e.preventDefault(); applyRowSplit(splitRowPct - 5); }
      else if (e.key === "ArrowDown") { e.preventDefault(); applyRowSplit(splitRowPct + 5); }
      else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); applyRowSplit(52); }
    });
  }

  // =========================================================================
  // 3. Brave Browser Navigation (Blog Tile)
  // =========================================================================
  function formatDisplayUrl(path) {
    if (!path || path === "/site/" || path === "/site") return "https://sebday.dev/";
    return `https://sebday.dev${path.startsWith("/") ? path : "/" + path}`;
  }

  function updateBrowserChrome(path, title) {
    const clean = path || "/site/";
    currentPath = clean;
    if (urlInput instanceof HTMLInputElement && document.activeElement !== urlInput) {
      urlInput.value = formatDisplayUrl(clean);
    }
    if (extLink instanceof HTMLAnchorElement) {
      extLink.href = clean;
    }

    const isHome = clean === "/site/" || clean === "/site";
    if (tabTitleEl) {
      if (isHome) tabTitleEl.textContent = "sebday.dev";
      else if (title) tabTitleEl.textContent = title.replace(/\s*[—|-]\s*seb@shed.*$/i, "").trim() || "sebday.dev";
      else tabTitleEl.textContent = clean.replace(/^\/|\/$/g, "") || "sebday.dev";
    }

    const isGameInBrowser = GAME_PATHS.has(clean);
    if (isGameInBrowser && stage.dataset.gameClosed !== "true") {
      // Avoid running two WASM games / audio engines simultaneously
      closeGameTile();
    }
    window.dispatchEvent(new CustomEvent("evodesktop:browser-game", { detail: isGameInBrowser }));
  }

  function normalizeTargetPath(raw) {
    let v = String(raw || "").trim();
    if (!v || v === "/" || v === "sebday.dev" || v === "https://sebday.dev" || v === "https://sebday.dev/") {
      return "/site/";
    }
    v = v.replace(/^https?:\/\/(www\.)?sebday\.dev/i, "");
    if (!v.startsWith("/")) v = "/" + v;
    if (v === "/") return "/site/";
    if (!/\.[a-z0-9]+$/i.test(v) && !v.endsWith("/")) v += "/";
    if (!/^\/(?!\/)[A-Za-z0-9._\-\/]*$/.test(v)) return "/site/";
    return v;
  }

  function navigateBrowser(rawPath, focus = true) {
    const target = normalizeTargetPath(rawPath);
    if (focus) focusTile("browser");
    updateBrowserChrome(target, "");
    browserFrame.src = target;
  }

  desktop.querySelectorAll("[data-tray-nav], [data-browser-nav]").forEach(btn => {
    btn.addEventListener("click", () => {
      const target = btn.getAttribute("data-tray-nav") || btn.getAttribute("data-browser-nav");
      if (target) navigateBrowser(target, true);
    });
  });

  document.getElementById("brave-back")?.addEventListener("click", () => {
    focusTile("browser");
    try { browserFrame.contentWindow?.history.back(); } catch {}
  });
  document.getElementById("brave-fwd")?.addEventListener("click", () => {
    focusTile("browser");
    try { browserFrame.contentWindow?.history.forward(); } catch {}
  });
  document.getElementById("brave-reload")?.addEventListener("click", () => {
    focusTile("browser");
    try { browserFrame.contentWindow?.location.reload(); } catch { browserFrame.src = currentPath; }
  });
  document.getElementById("brave-home")?.addEventListener("click", () => navigateBrowser("/site/", true));

  urlForm?.addEventListener("submit", e => {
    e.preventDefault();
    if (urlInput instanceof HTMLInputElement) {
      navigateBrowser(urlInput.value, true);
      urlInput.blur();
    }
  });
  urlInput?.addEventListener("focus", () => {
    focusTile("browser");
    if (urlInput instanceof HTMLInputElement) urlInput.select();
  });

  function syncThemeToFrames() {
    const theme = window.__evoshell?.currentTheme?.() || document.documentElement.dataset.theme || "blood";
    try {
      browserFrame.contentWindow?.postMessage({ type: "evoshell:set-theme", theme }, location.origin);
    } catch {}
    if (gameFrame instanceof HTMLIFrameElement && gameFrame.src && gameFrame.src !== "about:blank") {
      try {
        gameFrame.contentWindow?.postMessage({ type: "evoshell:set-theme", theme }, location.origin);
      } catch {}
    }
  }

  browserFrame.addEventListener("load", () => {
    try {
      const loc = browserFrame.contentWindow?.location;
      const doc = browserFrame.contentDocument;
      if (loc && loc.origin === location.origin) updateBrowserChrome(loc.pathname, doc?.title || "");
    } catch {}
    syncThemeToFrames();
  });

  gameFrame?.addEventListener("load", syncThemeToFrames);

  window.addEventListener("evoshell:theme", syncThemeToFrames);

  window.addEventListener("message", e => {
    if (e.origin !== location.origin || !e.data) return;
    if (e.data.type === "tile:focus" && (e.data.tile === "browser" || e.data.tile === "terminal" || e.data.tile === "game")) {
      focusTile(e.data.tile);
      if (!panelPinned && activePanel) closePanel();
    } else if (e.data.type === "game:escape") {
      if (stage.dataset.maximized === "game") {
        stage.dataset.maximized = "";
        setTimeout(emitResize, 30);
      }
      focusTile("terminal");
    } else if (e.data.type === "evoshell:open-theme") {
      desktop.querySelector("[data-theme-trigger]")?.click();
    } else if (e.data.type === "browser:nav") {
      updateBrowserChrome(e.data.path || "/site/", e.data.title || "");
    } else if (e.data.type === "browser:go" && typeof e.data.path === "string") {
      navigateBrowser(e.data.path, true);
    }
  });

  // =========================================================================
  // 4. EvoPanel Popout Ghostty TUIs (Weather, Clock/Calendar, GitHub)
  // =========================================================================
  const WMO_LABELS = {
    0: "Clear sky", 1: "Mainly clear", 2: "Partly cloudy", 3: "Overcast",
    45: "Fog", 48: "Rime fog", 51: "Light drizzle", 53: "Drizzle", 55: "Dense drizzle",
    61: "Light rain", 63: "Rain", 65: "Heavy rain", 71: "Light snow", 73: "Snow",
    80: "Showers", 81: "Rain showers", 82: "Heavy showers", 95: "Thunderstorm",
  };

  let cachedWeather = null;
  let cachedWeatherAt = 0;
  let cachedGithubEvents = null;
  let cachedGithubContribs = null;
  let cachedGithubAt = 0;
  const WEATHER_TTL_MS = 10 * 60 * 1000;
  const GITHUB_TTL_MS = 5 * 60 * 1000;

  function londonNowHourIso() {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/London",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      hour12: false,
    }).formatToParts(new Date());
    const get = type => parts.find(p => p.type === type)?.value || "00";
    return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}`;
  }

  function setPanelTriggerActive(name) {
    desktop.querySelectorAll("[data-panel-toggle]").forEach(btn => {
      if (btn instanceof HTMLElement) {
        btn.dataset.panelOpen = btn.dataset.panelToggle === name ? "true" : "false";
      }
    });
  }

  function positionPanel(name) {
    if (!(panelEl instanceof HTMLElement)) return;
    const isBottom = desktop.dataset.barPos === "bottom";
    panelEl.style.top = isBottom ? "auto" : "44px";
    panelEl.style.bottom = isBottom ? "44px" : "auto";

    if (name === "github") {
      panelEl.style.left = "50%";
      panelEl.style.right = "auto";
      panelEl.style.transform = "translateX(-50%)";
    } else {
      panelEl.style.left = "auto";
      panelEl.style.right = "14px";
      panelEl.style.transform = "none";
    }
  }

  function closePanel() {
    if (!(panelEl instanceof HTMLElement)) return;
    activePanel = "";
    panelPinned = false;
    panelEl.dataset.panel = "";
    panelEl.classList.add("hidden");
    if (panelPinBtn) panelPinBtn.dataset.active = "false";
    setPanelTriggerActive("");
    if (calClockTimer) {
      clearInterval(calClockTimer);
      calClockTimer = 0;
    }
  }

  function escapeHtml(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function fieldsetHtml(sup, title, right, inner) {
    return `<div class="ep-fieldset">
      <div class="ep-legend">
        <span class="ep-legend-left"><span class="ep-sup">${sup}</span><span>${escapeHtml(title)}</span></span>
        ${right ? `<span class="ep-legend-right">${right}</span>` : ""}
      </div>
      <div class="ep-fieldset-body">${inner}</div>
    </div>`;
  }

  async function renderWeatherPanel() {
    if (!(panelBodyEl instanceof HTMLElement)) return;
    if (panelCmdEl) panelCmdEl.innerHTML = `<span class="accent">evopanel</span> <span class="muted">weather · Derby</span>`;
    panelBodyEl.innerHTML = fieldsetHtml("¹", "Weather", "Derby · 52.92°N", `<p class="muted-sm">⠋ Loading Open-Meteo…</p>`);

    try {
      if (!cachedWeather || Date.now() - cachedWeatherAt > WEATHER_TTL_MS) {
        const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}&current=temperature_2m,apparent_temperature,wind_speed_10m,relative_humidity_2m,precipitation,weather_code&hourly=temperature_2m,precipitation_probability&forecast_days=2&timezone=Europe%2FLondon`;
        const res = await fetch(url);
        cachedWeather = await res.json();
        cachedWeatherAt = Date.now();
      }
      if (activePanel !== "weather") return;
      const c = cachedWeather?.current || {};
      const temp = typeof c.temperature_2m === "number" ? `${Math.round(c.temperature_2m * 10) / 10}°C` : "—";
      const feels = typeof c.apparent_temperature === "number" ? `${Math.round(c.apparent_temperature)}°C` : "—";
      const wind = typeof c.wind_speed_10m === "number" ? `${Math.round(c.wind_speed_10m)} km/h` : "—";
      const hum = typeof c.relative_humidity_2m === "number" ? `${c.relative_humidity_2m}%` : "—";
      const prec = typeof c.precipitation === "number" ? `${c.precipitation} mm` : "0 mm";
      const desc = WMO_LABELS[c.weather_code] || "Mixed";

      const nowHtml = `
        <div class="ep-wx-hero">
          <span class="ep-kpi">${escapeHtml(temp)}</span>
          <div class="ep-wx-meta">
            <div class="bold">${escapeHtml(desc)}</div>
            <div class="muted-xs">feels ${escapeHtml(feels)} · wind ${escapeHtml(wind)}</div>
          </div>
        </div>
        <div class="ep-kv-row">
          <span><span class="muted">humidity</span> <strong>${escapeHtml(hum)}</strong></span>
          <span><span class="muted">precip</span> <strong>${escapeHtml(prec)}</strong></span>
        </div>
      `;

      // Next 8 hours strip (matched in Europe/London local time, BST-safe)
      const times = cachedWeather?.hourly?.time || [];
      const temps = cachedWeather?.hourly?.temperature_2m || [];
      const probs = cachedWeather?.hourly?.precipitation_probability || [];
      const nowIso = londonNowHourIso();
      let startIdx = times.findIndex(t => t >= nowIso);
      if (startIdx < 0) startIdx = 0;
      const slice = [];
      for (let i = startIdx; i < Math.min(times.length, startIdx + 8); i++) {
        slice.push({ hr: String(times[i]).slice(11, 16), t: temps[i], p: probs[i] ?? 0 });
      }
      const minT = Math.min(...slice.map(x => x.t ?? 0));
      const maxT = Math.max(...slice.map(x => x.t ?? 1), minT + 1);
      const rowsHtml = slice.map(x => {
        const frac = ((x.t - minT) / (maxT - minT));
        const blocks = Math.max(2, Math.round(frac * 12));
        const bar = "█".repeat(blocks);
        return `<div class="ep-wx-row">
          <span class="muted tabular">${escapeHtml(x.hr)}</span>
          <span class="tabular bold">${Math.round(x.t)}°C</span>
          <span class="ep-wx-bar">${bar}</span>
          <span class="muted-xs tabular">${x.p}%</span>
        </div>`;
      }).join("");

      const actionHtml = `<div class="ep-actions">
        <button type="button" class="ui-btn is-accent" data-ep-open="/weather/">Open Pixel Rain Radar →</button>
      </div>`;

      panelBodyEl.innerHTML =
        fieldsetHtml("¹", "Derby", escapeHtml(desc), nowHtml) +
        fieldsetHtml("²", "Hourly", "next 8h · rain %", rowsHtml) +
        actionHtml;

      panelBodyEl.querySelector("[data-ep-open]")?.addEventListener("click", () => {
        navigateBrowser("/weather/", true);
        if (!panelPinned) closePanel();
      });
    } catch {
      if (activePanel === "weather") {
        panelBodyEl.innerHTML = fieldsetHtml("¹", "Weather", "Derby", `<p class="muted-sm">Unable to reach Open-Meteo.</p>`);
      }
    }
  }

  function isoWeekNumber(d) {
    const dt = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const day = dt.getUTCDay() || 7;
    dt.setUTCDate(dt.getUTCDate() + 4 - day);
    const yearStart = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
    return Math.ceil((((dt - yearStart) / 86400000) + 1) / 7);
  }

  function renderCalendarPanel() {
    if (!(panelBodyEl instanceof HTMLElement)) return;
    if (panelCmdEl) panelCmdEl.innerHTML = `<span class="accent">evopanel</span> <span class="muted">calendar · Europe/London</span>`;

    const now = new Date();
    const viewDate = new Date(now.getFullYear(), now.getMonth() + calMonthOffset, 1);
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    const monthLabel = viewDate.toLocaleDateString("en-GB", { month: "long", year: "numeric" });
    const firstDow = (viewDate.getDay() + 6) % 7; // Mon = 0
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const todayY = now.getFullYear(), todayM = now.getMonth(), todayD = now.getDate();

    const fullDate = now.toLocaleDateString("en-GB", {
      timeZone: "Europe/London",
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });

    const clockHtml = `
      <div class="ep-clock-wrap">
        <div class="ep-kpi tabular" id="ep-live-time">--:--:--</div>
        <div class="muted-xs">${escapeHtml(fullDate)} · W${isoWeekNumber(now)}</div>
      </div>
    `;

    let grid = `<div class="ep-cal-head"><span>Mo</span><span>Tu</span><span>We</span><span>Th</span><span>Fr</span><span>Sa</span><span>Su</span></div><div class="ep-cal-grid">`;
    for (let i = 0; i < firstDow; i++) grid += `<span class="ep-cal-empty"></span>`;
    for (let d = 1; d <= daysInMonth; d++) {
      const isToday = year === todayY && month === todayM && d === todayD;
      grid += `<span class="ep-cal-day tabular${isToday ? " is-today" : ""}">${d}</span>`;
    }
    grid += `</div>`;

    const navRight = `<button type="button" class="ep-mini-btn" data-cal-nav="-1">‹</button> <span>${escapeHtml(monthLabel)}</span> <button type="button" class="ep-mini-btn" data-cal-nav="1">›</button>`;

    panelBodyEl.innerHTML =
      fieldsetHtml("¹", "Time", "Europe/London", clockHtml) +
      fieldsetHtml("²", "Calendar", navRight, grid);

    panelBodyEl.querySelectorAll("[data-cal-nav]").forEach(btn => {
      btn.addEventListener("click", () => {
        calMonthOffset += Number(btn.getAttribute("data-cal-nav") || 0);
        renderCalendarPanel();
      });
    });

    const fmt = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/London",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    });
    const tick = () => {
      const el = document.getElementById("ep-live-time");
      if (el) el.textContent = fmt.format(new Date());
    };
    tick();
    if (calClockTimer) clearInterval(calClockTimer);
    calClockTimer = setInterval(tick, 1000);
  }

  function describeGhEvent(type, repo) {
    switch (type) {
      case "PushEvent": return `Pushed to ${repo}`;
      case "CreateEvent": return `Created ${repo}`;
      case "WatchEvent": return `Starred ${repo}`;
      case "ForkEvent": return `Forked ${repo}`;
      case "IssuesEvent": return `Issue on ${repo}`;
      case "IssueCommentEvent": return `Commented on ${repo}`;
      case "PullRequestEvent": return `PR on ${repo}`;
      case "ReleaseEvent": return `Released ${repo}`;
      default: return `${type.replace(/Event$/, "")} on ${repo}`;
    }
  }

  function relativeTime(iso) {
    const then = Date.parse(iso);
    if (Number.isNaN(then)) return "";
    const diffSec = Math.round((then - Date.now()) / 1000);
    const abs = Math.abs(diffSec);
    const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
    if (abs < 3600) return rtf.format(Math.round(diffSec / 60), "minute");
    if (abs < 86400) return rtf.format(Math.round(diffSec / 3600), "hour");
    return rtf.format(Math.round(diffSec / 86400), "day");
  }

  async function renderGithubPanel() {
    if (!(panelBodyEl instanceof HTMLElement)) return;
    if (panelCmdEl) panelCmdEl.innerHTML = `<span class="accent">evopanel</span> <span class="muted">github · @${escapeHtml(githubUser)}</span>`;
    panelBodyEl.innerHTML = fieldsetHtml("¹", "GitHub", `@${escapeHtml(githubUser)}`, `<p class="muted-sm">⠋ Fetching GitHub activity…</p>`);

    try {
      const ghFresh = cachedGithubEvents && Date.now() - cachedGithubAt <= GITHUB_TTL_MS;
      const [events, contribs] = await Promise.all([
        ghFresh
          ? Promise.resolve(cachedGithubEvents)
          : fetch(`https://api.github.com/users/${encodeURIComponent(githubUser)}/events/public?per_page=15`).then(r => r.ok ? r.json() : []).catch(() => []),
        ghFresh && cachedGithubContribs
          ? Promise.resolve(cachedGithubContribs)
          : fetch(`https://github-contributions-api.jogruber.de/v4/${encodeURIComponent(githubUser)}?y=last`).then(r => r.ok ? r.json() : null).catch(() => null),
      ]);
      cachedGithubEvents = Array.isArray(events) ? events : [];
      cachedGithubContribs = contribs;
      cachedGithubAt = Date.now();
      if (activePanel !== "github") return;

      const seen = new Set();
      const rows = [];
      for (const ev of cachedGithubEvents) {
        if (!ev?.repo?.name || !ev?.type) continue;
        const text = describeGhEvent(ev.type, ev.repo.name);
        if (seen.has(text)) continue;
        seen.add(text);
        rows.push(`<li class="ep-gh-row"><span class="truncate">${escapeHtml(text)}</span><span class="muted-xs tabular">${escapeHtml(relativeTime(ev.created_at))}</span></li>`);
        if (rows.length >= 6) break;
      }

      const evHtml = rows.length
        ? `<ul class="ep-gh-list">${rows.join("")}</ul>`
        : `<p class="muted-sm">No recent public events</p>`;

      const last30 = Array.isArray(contribs?.contributions) ? contribs.contributions.slice(-30) : [];
      const total30 = last30.reduce((sum, d) => sum + Number(d.count || 0), 0);
      const dotsHtml = last30.length
        ? `<div class="seb-gh-dots ep-gh-dots">${last30.map(d => `<span data-gh-level="${Math.max(0, Math.min(4, Number(d.level || 0)))}" title="${Number(d.count || 0)} contributions on ${escapeHtml(d.date)}"></span>`).join("")}</div>`
        : `<p class="muted-sm">Contribution graph unavailable</p>`;

      const actionHtml = `<div class="ep-actions">
        <a href="https://github.com/${encodeURIComponent(githubUser)}" target="_blank" rel="noreferrer" class="ui-btn is-accent">github.com/${escapeHtml(githubUser)} ↗</a>
      </div>`;

      panelBodyEl.innerHTML =
        fieldsetHtml("¹", "Activity", `@${escapeHtml(githubUser)}`, evHtml) +
        fieldsetHtml("²", "Contributions", `${total30} in 30d`, dotsHtml) +
        actionHtml;
    } catch {
      if (activePanel === "github") {
        panelBodyEl.innerHTML = fieldsetHtml("¹", "GitHub", `@${escapeHtml(githubUser)}`, `<p class="muted-sm">GitHub API unavailable.</p>`);
      }
    }
  }

  function openPanel(name) {
    if (!(panelEl instanceof HTMLElement)) return;
    if (activePanel === name) {
      closePanel();
      return;
    }
    if (calClockTimer) {
      clearInterval(calClockTimer);
      calClockTimer = 0;
    }
    activePanel = name;
    panelEl.dataset.panel = name;
    positionPanel(name);
    panelEl.classList.remove("hidden");
    setPanelTriggerActive(name);

    if (name === "weather") void renderWeatherPanel();
    else if (name === "calendar") { calMonthOffset = 0; renderCalendarPanel(); }
    else if (name === "github") void renderGithubPanel();
  }

  desktop.querySelectorAll("[data-panel-toggle]").forEach(btn => {
    btn.addEventListener("click", e => {
      e.stopPropagation();
      const target = btn.getAttribute("data-panel-toggle");
      if (target) openPanel(target);
    });
  });

  panelCloseBtn?.addEventListener("click", closePanel);
  panelPinBtn?.addEventListener("click", () => {
    panelPinned = !panelPinned;
    if (panelPinBtn) panelPinBtn.dataset.active = panelPinned ? "true" : "false";
  });

  document.addEventListener("pointerdown", e => {
    if (!activePanel || panelPinned || !(panelEl instanceof HTMLElement)) return;
    const t = e.target;
    const el = t instanceof Element ? t : t instanceof Node ? t.parentElement : null;
    if (el && (panelEl.contains(el) || el.closest("[data-panel-toggle]"))) return;
    closePanel();
  });

  window.addEventListener("keydown", e => {
    if (activePanel && e.key === "Escape") {
      e.preventDefault();
      closePanel();
    }
  });

  // =========================================================================
  // 5. EvoBar Live Telemetry (Clock, Weather, Now Playing, BTC)
  // =========================================================================
  const clockEl = desktop.querySelector("[data-bar-clock]");
  if (clockEl instanceof HTMLElement) {
    const dayFmt = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", weekday: "short", day: "2-digit" });
    const timeFmt = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", hour: "2-digit", minute: "2-digit", hour12: false });
    const tick = () => {
      const now = new Date();
      const parts = dayFmt.formatToParts(now);
      const wd = parts.find(p => p.type === "weekday")?.value || "";
      const dy = parts.find(p => p.type === "day")?.value || "";
      clockEl.textContent = `${wd} ${dy} ${timeFmt.format(now)}`;
    };
    tick();
    setInterval(tick, 10000);
  }

  const wxEl = desktop.querySelector("[data-bar-wx]");
  if (wxEl instanceof HTMLElement) {
    fetch(`https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}&current=temperature_2m`)
      .then(r => r.json())
      .then(d => {
        const t = d?.current?.temperature_2m;
        if (typeof t === "number") wxEl.textContent = `${Math.round(t)}°C`;
      })
      .catch(() => {});
  }

  const nowBtn = document.getElementById("bar-now");
  const nowTextEl = desktop.querySelector("[data-bar-now]");
  const nowUrl = (desktop.dataset.nowUrl || "").replace(/\/+$/, "");
  function pollNowPlaying() {
    if (document.hidden || !nowUrl || !(nowBtn instanceof HTMLElement) || !(nowTextEl instanceof HTMLElement)) return;
    fetch(`${nowUrl}/now`)
      .then(r => (r.ok ? r.json() : null))
      .then(d => {
        if (d && d.title) {
          const line = d.artist ? `${d.title} — ${d.artist}` : d.title;
          nowTextEl.textContent = line;
          nowBtn.title = `EvoPlayer (${d.state || "playing"}): ${line}`;
          nowBtn.classList.remove("hidden");
        }
      })
      .catch(() => {});
  }
  pollNowPlaying();
  setInterval(pollNowPlaying, 30000);

  const btcPxEl = desktop.querySelector("[data-bar-btc-px]");
  const btcDltEl = desktop.querySelector("[data-bar-btc-dlt]");
  if (btcPxEl instanceof HTMLElement) {
    fetch("https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd&include_24hr_change=true")
      .then(r => (r.ok ? r.json() : null))
      .then(d => {
        const usd = d?.bitcoin?.usd;
        const chg = d?.bitcoin?.usd_24h_change;
        if (typeof usd === "number") {
          btcPxEl.textContent = `$${(usd / 1000).toFixed(1)}k`;
          if (btcDltEl instanceof HTMLElement && typeof chg === "number") {
            const sign = chg >= 0 ? "+" : "";
            btcDltEl.textContent = `${sign}${chg.toFixed(1)}%`;
            btcDltEl.classList.toggle("is-up", chg >= 0);
            btcDltEl.classList.toggle("is-down", chg < 0);
          }
        } else {
          throw new Error("no price");
        }
      })
      .catch(() => {
        btcPxEl.textContent = "$94.2k";
        if (btcDltEl instanceof HTMLElement) {
          btcDltEl.textContent = "+0.3%";
          btcDltEl.classList.add("is-up");
        }
      });
  }

  window.__evodesktop = {
    focusTile,
    navigateBrowser,
    loadGameInTile,
    toggleMaximize,
    swapTiles,
    openPanel,
    closePanel,
    replayBoot: runBiosBoot,
    getFocusedTile: () => focusedTile,
    isTerminalFocused: () => focusedTile === "terminal",
  };
})();
