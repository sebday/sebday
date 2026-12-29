(() => {
  const THEMES = [
    { id: "blood", name: "Blood", swatches: ["#0b0708", "#e01e3b", "#5ec28b", "#e89b4a", "#ede4e6"] },
    { id: "catppuccin", name: "Catppuccin", swatches: ["#1e1e2e", "#89b4fa", "#a6e3a1", "#f9e2af", "#f5c2e7"] },
    { id: "darkula", name: "Darkula", swatches: ["#0a0e19", "#8be9fd", "#50fa7b", "#ffb86c", "#bd93f9"] },
    { id: "everforest", name: "Everforest", swatches: ["#2d353b", "#7fbbb3", "#a7c080", "#dbbc7f", "#d699b6"] },
    { id: "gruvbox", name: "Gruvbox", swatches: ["#282828", "#7daea3", "#a9b665", "#d8a657", "#ea6962"] },
    { id: "lumon", name: "Lumon", swatches: ["#16242d", "#6fb8e3", "#5e95bc", "#9dcae5", "#f2fcff"] },
    { id: "matte-black", name: "Matte Black", swatches: ["#121212", "#e68e0d", "#ffc107", "#d35f5f", "#d4d4d4"] },
    { id: "nord", name: "Nord", swatches: ["#2e3440", "#81a1c1", "#a3be8c", "#ebcb8b", "#88c0d0"] },
    { id: "osaka-jade", name: "Osaka Jade", swatches: ["#111c18", "#509475", "#63b07a", "#e5c736", "#2dd5b7"] },
    { id: "rose-pink", name: "Rose Pink", swatches: ["#fdf5f7", "#c45d87", "#6b8e6e", "#b87c4b", "#472c3b"] },
  ];

  const VALID = new Set(THEMES.map(t => t.id));
  const STORAGE_KEY = "evoshell-theme";

  function savedTheme() {
    try {
      const s = localStorage.getItem(STORAGE_KEY);
      if (s && VALID.has(s)) return s;
    } catch {}
    return "blood";
  }

  function currentTheme() {
    const attr = document.documentElement.dataset.theme;
    return attr && VALID.has(attr) ? attr : "blood";
  }

  function previewTheme(id) {
    if (!VALID.has(id)) return;
    document.documentElement.dataset.theme = id;
    const label = document.querySelector("[data-theme-label]");
    if (label) label.textContent = id;
    window.dispatchEvent(new CustomEvent("evoshell:theme", { detail: id }));
  }

  function applyTheme(id) {
    if (!VALID.has(id)) return false;
    try { localStorage.setItem(STORAGE_KEY, id); } catch {}
    previewTheme(id);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      const bg = getComputedStyle(document.documentElement).getPropertyValue("--bg").trim();
      if (bg) meta.setAttribute("content", bg);
    }
    renderModalList();
    return true;
  }

  // Expose tiny theme API for terminal.js fzf live preview!
  window.__evoshell = { THEMES, applyTheme, previewTheme, savedTheme, currentTheme };

  // Theme picker modal
  const backdrop = document.getElementById("theme-modal-backdrop");
  const listEl = document.getElementById("theme-modal-list");
  const triggerBtn = document.querySelector("[data-theme-trigger]");

  function renderModalList() {
    if (!listEl) return;
    const active = currentTheme();
    listEl.replaceChildren();
    for (const t of THEMES) {
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "theme-option";
      btn.dataset.selected = t.id === active ? "true" : "false";
      const left = document.createElement("span");
      left.className = "theme-option-left";
      const arrow = document.createElement("span");
      arrow.className = "theme-option-arrow";
      arrow.textContent = t.id === active ? "▸" : " ";
      const name = document.createElement("span");
      name.textContent = t.name;
      left.append(arrow, name);
      const swWrap = document.createElement("span");
      swWrap.className = "theme-swatches";
      for (const hex of t.swatches) {
        const sq = document.createElement("span");
        sq.className = "theme-sw";
        sq.style.background = hex;
        swWrap.append(sq);
      }
      btn.append(left, swWrap);
      btn.addEventListener("click", () => { applyTheme(t.id); closeModal(); });
      li.append(btn);
      listEl.append(li);
    }
  }

  function openModal() { if (!backdrop) return; renderModalList(); backdrop.classList.remove("hidden"); }
  function closeModal() { backdrop?.classList.add("hidden"); }
  function isModalOpen() { return Boolean(backdrop && !backdrop.classList.contains("hidden")); }

  triggerBtn?.addEventListener("click", () => { isModalOpen() ? closeModal() : openModal(); });
  backdrop?.addEventListener("click", e => { if (e.target === backdrop) closeModal(); });

  const isTerminalHome = Boolean(document.querySelector("[data-terminal-home], [data-linux-boot]"));
  const isGamePage = Boolean(document.querySelector("[data-skidmarks-root], [data-galaga-root], [data-zeewolf-root]"));
  const isZeewolf = Boolean(document.querySelector("[data-zeewolf-root]"));
  const isEmbedded = window.parent !== window;
  const isBrowserTile = isEmbedded && window.name === "evobrowser";
  const isGameTile = isEmbedded && window.name === "evogame";

  function returnToTerminal() {
    if (isGameTile) {
      window.parent.postMessage({ type: "game:escape" }, location.origin);
    } else if (isBrowserTile) {
      location.href = isGamePage ? "/games/" : "/site/";
    } else if (isEmbedded) {
      window.parent.postMessage({ type: "ghostty:close" }, location.origin);
    } else {
      location.href = "/";
    }
  }

  if (isGameTile) {
    const notifyFocus = () => {
      try {
        window.parent.postMessage({ type: "tile:focus", tile: "game" }, location.origin);
      } catch {}
    };
    window.addEventListener("pointerdown", notifyFocus, { passive: true });
    window.addEventListener("focus", notifyFocus);
    window.addEventListener("message", e => {
      if (e.origin !== location.origin || !e.data) return;
      if (e.data.type === "evoshell:set-theme" && typeof e.data.theme === "string") {
        applyTheme(e.data.theme);
      }
    });
  } else if (isBrowserTile) {
    // Keep home links inside the Brave browser tile pointing at /site/ (never nesting the whole desktop!)
    document.querySelectorAll('a[href="/"]').forEach(a => {
      a.setAttribute("href", "/site/");
    });

    // Notify parent Hyprland desktop of current path/title & pointer focus
    const notifyNav = () => {
      try {
        window.parent.postMessage(
          { type: "browser:nav", path: location.pathname, title: document.title },
          location.origin
        );
      } catch {}
    };
    notifyNav();
    window.addEventListener("pageshow", notifyNav);

    const notifyFocus = () => {
      try {
        window.parent.postMessage({ type: "tile:focus", tile: "browser" }, location.origin);
      } catch {}
    };
    window.addEventListener("pointerdown", notifyFocus, { passive: true });
    window.addEventListener("focus", notifyFocus);

    // Live theme sync from EvoShell desktop (evotheme + webthemes!)
    window.addEventListener("message", e => {
      if (e.origin !== location.origin || !e.data) return;
      if (e.data.type === "evoshell:set-theme" && typeof e.data.theme === "string") {
        applyTheme(e.data.theme);
      }
    });
  } else if (isEmbedded) {
    // Intercept `cd ~` / `quit [esc]` links when running inside the Ghostty overlay iframe for instant 0ms return!
    document.querySelectorAll('a[href="/"]').forEach(a => {
      a.addEventListener("click", e => {
        e.preventDefault();
        returnToTerminal();
      });
    });
  }

  window.addEventListener("keydown", e => {
    if (isModalOpen()) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "Escape" || e.key === "Enter") { e.preventDefault(); closeModal(); return; }
      if (e.key === "ArrowDown" || e.key === "j") {
        e.preventDefault();
        const i = THEMES.findIndex(t => t.id === currentTheme());
        applyTheme(THEMES[(i + 1) % THEMES.length].id);
      } else if (e.key === "ArrowUp" || e.key === "k") {
        e.preventDefault();
        const i = THEMES.findIndex(t => t.id === currentTheme());
        applyTheme(THEMES[(i - 1 + THEMES.length) % THEMES.length].id);
      }
      return;
    }

    // On game pages: Esc, Ctrl+C (and Q on Skidmarks/Galaga) return cleanly!
    if (isGamePage) {
      if (e.key === "Escape" && !document.fullscreenElement) {
        e.preventDefault();
        returnToTerminal();
      } else if (e.ctrlKey && e.key.toLowerCase() === "c") {
        e.preventDefault();
        returnToTerminal();
      } else if (!isZeewolf && !e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === "q") {
        e.preventDefault();
        returnToTerminal();
      }
      return;
    }

    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (isTerminalHome) return;
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

    if (e.key === "Escape" && !isBrowserTile) {
      e.preventDefault();
      returnToTerminal();
    } else if (e.key === "t" || e.key === "T") {
      e.preventDefault();
      if (backdrop) openModal();
      else if (isBrowserTile) {
        try { window.parent.postMessage({ type: "evoshell:open-theme" }, location.origin); } catch {}
      }
    }
  });

  applyTheme(currentTheme());
})();
