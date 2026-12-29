// Full-Screen Ghostty Terminal -> Short BIOS -> Real Linux 6.8.12 (v86 x86 WASM + zsh + 9p /mnt + OSC 777)
const root = document.querySelector("[data-linux-boot]");
const termHost = document.getElementById("boot-term");
const overlayEl = document.getElementById("app-overlay");
const frameEl = document.getElementById("app-frame");

if (
  root instanceof HTMLElement &&
  termHost instanceof HTMLElement &&
  overlayEl instanceof HTMLElement &&
  frameEl instanceof HTMLIFrameElement
) {
  const evo = window.__evoshell;
  const THEMES = evo?.THEMES ?? [];
  const nowUrl = root.dataset.nowUrl || "";
  const lat = root.dataset.lat || "52.9225";
  const lon = root.dataset.lon || "-1.4746";

  function readEvoXtermTheme() {
    const cs = getComputedStyle(document.documentElement);
    const v = name => cs.getPropertyValue(name).trim() || undefined;
    const bg = v("--bg") || "#0b0708";
    const fg = v("--fg") || "#e4d8dc";
    const cursor = v("--cursor") || "#ff1a35";
    const selBg = v("--sel-bg") || "#7a1020";
    const muted = v("--muted") || "#8e6d77";
    const red = v("--red") || "#ff1a35";
    const green = v("--green") || "#7ed49b";
    const yellow = v("--yellow") || "#e8b468";
    const blue = v("--blue") || "#d92638";
    const magenta = v("--magenta") || "#e84a70";
    const cyan = v("--cyan") || "#ff6677";

    return {
      background: bg,
      foreground: fg,
      cursor,
      cursorAccent: bg,
      selectionBackground: selBg,
      black: v("--mantle") || bg,
      red,
      green,
      yellow,
      blue,
      magenta,
      cyan,
      white: fg,
      brightBlack: muted,
      brightRed: red,
      brightGreen: green,
      brightYellow: yellow,
      brightBlue: blue,
      brightMagenta: magenta,
      brightCyan: cyan,
      brightWhite: fg,
    };
  }

  function shQuote(str) {
    return "'" + String(str || "").replace(/'/g, "'\\''") + "'";
  }

  function postPaths(p) {
    // slug is e.g. "2026-06-20-geohot" -> year "2026", file "06-20-geohot.md"
    const m = /^(\d{4})-(.+)$/.exec(p.slug || "");
    const year = m ? m[1] : (String(p.date || "other").slice(0, 4) || "other");
    const file = `${m ? m[2] : p.slug}.md`;
    return { year, file, rel: `posts/${year}/${file}`, abs: `/posts/${year}/${file}` };
  }

  function buildInitScript(bundle) {
    const ff = bundle?.fastfetch || {};
    const posts = Array.isArray(bundle?.posts) ? bundle.posts : [];
    const themeIds = THEMES.map(t => t.id).join(" ");

    const postMapLines = posts
      .map(p => {
        const pp = postPaths(p);
        return `  ${pp.rel}|${pp.year}/${pp.file}|${pp.file}|${p.slug}) printf '\\033]777;app;${p.url}\\007' ;;`;
      })
      .join("\n");

    return `export HOME=/mnt
export TERM=xterm-256color
export EDITOR=vi
cd /mnt

PS1="$(printf '\\033[1;31mseb@shed\\033[0m:\\033[36m')\\w$(printf '\\033[1;31m$\\033[0m ')"

# Real bat-style viewer with crisp ANSI colors, line numbers, word wrap & paging!
bat() {
  if [ -z "$1" ]; then
    echo "usage: bat <file>  (try: bat about.md, bat posts/2026/12-28-shed.md)"
    return 1
  fi
  target="$1"
  if [ ! -f "$target" ]; then
    if [ -f "/mnt/$target" ]; then
      target="/mnt/$target"
    elif [ -f "/mnt/posts/$target" ]; then
      target="/mnt/posts/$target"
    else
      echo "bat: $1: No such file or directory"
      return 1
    fi
  fi
  cols=$(stty size 2>/dev/null | awk '{print $2}')
  rows=$(stty size 2>/dev/null | awk '{print $1}')
  [ -z "$cols" ] && cols=90
  [ -z "$rows" ] && rows=28
  bw=$((cols - 10))
  [ "$bw" -lt 40 ] && bw=40
  out=$(awk -v fname="$1" -v bw="$bw" '
    function rep(s, n,   r, i) { r=""; for(i=0;i<n;i++) r=r s; return r }
    function emit_wrapped(nr, text, c, e,   rem, cut, sp, part, first) {
      first = 1
      rem = text
      if (length(rem) == 0) {
        printf "\\033[90m%6d │\\033[0m\\n", nr
        return
      }
      while (length(rem) > 0) {
        if (length(rem) <= bw - 1) {
          part = rem; rem = ""
        } else {
          cut = bw - 1
          sp = cut
          while (sp > 20 && substr(rem, sp, 1) != " ") sp--
          if (sp > 20) { part = substr(rem, 1, sp - 1); rem = substr(rem, sp + 1) }
          else         { part = substr(rem, 1, cut);    rem = substr(rem, cut + 1) }
        }
        if (first) {
          if (part ~ /^- /) { sub(/^- /, "\\033[1;31m•\\033[0m ", part) }
          printf "\\033[90m%6d │\\033[0m %s%s%s\\n", nr, c, part, e
          first = 0
        } else {
          printf "\\033[90m       │\\033[0m %s%s%s\\n", c, part, e
        }
      }
    }
    BEGIN {
      bar = rep("─", bw)
      printf "\\033[90m───────┬%s\\033[0m\\n", bar
      printf "\\033[90m       │\\033[0m File: \\033[1;31m%s\\033[0m\\n", fname
      printf "\\033[90m───────┼%s\\033[0m\\n", bar
    }
    {
      line = $0
      if (line ~ /^# /)         { c = "\\033[1;31m"; e = "\\033[0m" }
      else if (line ~ /^## /)   { c = "\\033[1;36m"; e = "\\033[0m" }
      else if (line ~ /^### /)  { c = "\\033[1;33m"; e = "\\033[0m" }
      else if (line ~ /^> /)    { c = "\\033[36m";   e = "\\033[0m" }
      else if (line ~ /^\`\`\`/) { c = "\\033[90m";  e = "\\033[0m" }
      else                      { c = "";            e = "" }
      emit_wrapped(NR, line, c, e)
    }
    END {
      printf "\\033[90m───────┴%s\\033[0m\\n", bar
    }
  ' "$target")
  out_lines=$(printf '%s\\n' "$out" | wc -l)
  if [ "$out_lines" -gt $((rows - 2)) ]; then
    printf '%s\\n' "$out" | more
  else
    printf '%s\\n' "$out"
  fi
}

# Blood WASM Arcade Games & EvoShell Desktop Bridges
skidmarks() { printf '\\033]777;game;/skidmarks/\\007'; }
galaga()    { printf '\\033]777;game;/galaga/\\007'; }
zeewolf()   { printf '\\033]777;game;/zeewolf/\\007'; }
shed()      { printf '\\033]777;app;/2026/12/28-shed/\\007'; }
office()    { printf '\\033]777;app;/3d/shed/\\007'; }
alias 3d='office'
radar()     { printf '\\033]777;app;/weather/\\007'; }
weather()   { printf '\\033]777;panel;weather\\007'; }
cal()       { printf '\\033]777;panel;calendar\\007'; }
clock()     { printf '\\033]777;panel;calendar\\007'; }
github()    { printf '\\033]777;panel;github\\007'; }
reboot()    { printf '\\033]777;reboot;\\007'; }
now()       { printf '\\033]777;live;now\\007'; }
about()     { bat /mnt/about.md; }
books()     { less -FRX /mnt/books.txt; }
x()         { printf '\\033]777;ext;https://x.com/sebday_\\007'; }
soundcloud(){ printf '\\033]777;ext;https://soundcloud.com/seb-day/sets/drum-bass\\007'; }
email()     { printf '\\033]777;ext;mailto:sebday@gmail.com\\007'; }
alias ll='ls -la'
alias ff='fastfetch'

theme() {
  if [ -z "$1" ]; then
    printf '\\033]777;theme-list;\\007'
  else
    printf '\\033]777;theme;%s\\007' "$1"
  fi
}

open() {
  case "$1" in
    about|about.md|/about/) printf '\\033]777;app;/about/\\007' ;;
    skidmarks|games/skidmarks.wasm) skidmarks ;;
    galaga|games/galaga.wasm) galaga ;;
    zeewolf|games/zeewolf.wasm) zeewolf ;;
    shed|3d) shed ;;
    radar|weather) radar ;;
    github) github ;;
    x|twitter) x ;;
    soundcloud) soundcloud ;;
    email) email ;;
${postMapLines}
    /*) printf '\\033]777;app;%s\\007' "$1" ;;
    *) echo "open: unknown target '$1' (try: open about.md, open shed, open skidmarks, open posts/...)" ;;
  esac
}

fastfetch() {
  printf '\\033[1;31m   /\\\\\\033[0m        \\033[1;31mhost\\033[0m      %s\\n' ${shQuote(ff.host || "Dell Precision Tower 5810")}
  printf '\\033[1;31m  /  \\\\\\033[0m       \\033[1;31mcpu\\033[0m       %s\\n' ${shQuote(ff.cpu || "Intel Xeon E5-1620 v3")}
  printf '\\033[1;31m / /\\\\ \\\\\\033[0m      \\033[1;31mgpu\\033[0m       %s\\n' ${shQuote(ff.gpu || "AMD Radeon RX 7600")}
  printf '\\033[1;31m/ ____ \\\\\\033[0m     \\033[1;31mdisplays\\033[0m  %s\\n' ${shQuote(ff.displays || "2560x1440 x3, 3840x2160")}
  printf '\\033[1;31m/_/  \\\\_\\\\\\033[0m    \\033[1;31mos\\033[0m        %s (guest: Linux 6.8.12 x86 WASM)\\n' ${shQuote(ff.os || "Arch Linux")}
  printf '             \\033[1;31mkernel\\033[0m    %s\\n' ${shQuote(ff.kernel || "Linux 7.3.10-arch1-1")}
  printf '             \\033[1;31mwm\\033[0m        %s\\n' ${shQuote(ff.wm || "Hyprland 0.57.2")}
  printf '             \\033[1;31mpackages\\033[0m  %s\\n' ${shQuote(ff.packages || "")}
  printf '             \\033[1;31mtheme\\033[0m     %s\\n' ${shQuote(ff.theme || "Blood")}
  printf '             \\033[40m   \\033[41m   \\033[42m   \\033[43m   \\033[44m   \\033[45m   \\033[46m   \\033[47m   \\033[0m\\n'
}

help() {
  printf '\\033[1;31msebday.dev\\033[0m — Real Linux 6.8.12 (x86 WASM) + zsh\\n\\n'
  printf '  \\033[36mls / ls posts / ls games\\033[0m   browse real files in ~ (/mnt)\\n'
  printf '  \\033[36mbat about.md\\033[0m               read full bio & 08->42 timeline (auto-paged)\\n'
  printf '  \\033[36mbat posts/<file>.md\\033[0m        read any of 35 blog posts (use Tab!)\\n'
  printf '  \\033[36msk idmarks / galaga / zeewolf\\033[0m launch full-screen Blood WASM games (Esc returns)\\n' | sed 's/sk idmarks/skidmarks/'
  printf '  \\033[36mshed / 3d\\033[0m                  interactive 3D office studio model\\n'
  printf '  \\033[36mfastfetch\\033[0m                  machine specs & ANSI palette\\n'
  printf '  \\033[36mweather / radar / now\\033[0m      Derby forecast, pixel rain radar & EvoPlayer\\n'
  printf '  \\033[36mbooks\\033[0m                      Play Books shelf\\n'
  printf '  \\033[36mtheme [name]\\033[0m               switch EvoShell palette (%s)\\n' ${shQuote(themeIds)}
  printf '  \\033[36mopen <target>\\033[0m              open rich web view (posts, about, github, x)\\n'
  printf '  \\033[90m+ full real Linux: uname -a, grep, vi, top, free -h, dmesg, find, awk, sh\\033[0m\\n'
}

# Signal host Ghostty that Linux 6.8 + zsh is initialized!
printf '__SEB_READY__'
`;
  }

  function startGhosttyLinux() {
    const TerminalCtor = window.Terminal;
    const FitAddonCtor = window.FitAddon?.FitAddon;
    const V86Ctor = window.V86;
    if (!TerminalCtor || !V86Ctor) {
      termHost.textContent = "Failed to load Ghostty / v86 runtime.";
      return;
    }

    const isTiledDesktop = Boolean(document.getElementById("hypr-stage"));

    function calcFontSize() {
      if (!isTiledDesktop) return 17;
      const w = termHost.clientWidth || 500;
      if (w >= 960) return 15;
      if (w >= 640) return 14;
      return 13;
    }

    const term = new TerminalCtor({
      cursorBlink: true,
      cursorStyle: "block",
      fontFamily: '"Google Sans Code", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
      fontSize: calcFontSize(),
      lineHeight: 1.35,
      scrollback: 3000,
      theme: readEvoXtermTheme(),
    });

    const fitAddon = FitAddonCtor ? new FitAddonCtor() : null;
    if (fitAddon) term.loadAddon(fitAddon);
    term.open(termHost);
    fitAddon?.fit();
    if (!isTiledDesktop) {
      term.focus();
    }

    let emulator = null;
    let bootStage = "bios"; // "bios" -> "init" -> "ready"
    let serialTail = "";
    let initSent = false;
    let bundleData = null;
    let injectPromise = null;
    let overlayOpen = false;
    let flushRaf = 0;
    let pendingBytes = [];

    // Fish/Zsh-style inline ghost autocomplete overlay right at xterm's cursor!
    const ghostInline = document.createElement("span");
    ghostInline.className = "vm-ghost-inline hidden";
    root.append(ghostInline);

    let atPrompt = false;
    let currentCwd = "~";
    let lineBuf = "";
    let baseSuggestions = [
      "help",
      "ls",
      "ls -la",
      "ls posts",
      "ls games",
      "cd posts",
      "cd ~",
      "bat about.md",
      "fastfetch",
      "skidmarks",
      "galaga",
      "zeewolf",
      "shed",
      "3d",
      "weather",
      "radar",
      "now",
      "books",
      "about",
      "theme",
      ...THEMES.map(t => `theme ${t.id}`),
      "open about.md",
      "open shed",
      "github",
      "x",
      "soundcloud",
      "email",
      "uname -a",
      "free -h",
      "dmesg",
      "top",
      "clear",
    ];
    let postItems = [];
    let yearDirs = [];
    let currentSuggestion = null; // { full, suffix, isPrefix }
    let currentMatches = [];
    let matchCycleIdx = 0;

    function buildActivePool() {
      const pool = [...baseSuggestions];
      // Add CWD-aware year directory navigation and post paths!
      if (currentCwd === "~") {
        for (const yr of yearDirs) {
          pool.push(`ls posts/${yr}`, `cd posts/${yr}`);
        }
        for (const pp of postItems) {
          pool.push(`bat ${pp.rel}`, `open ${pp.rel}`);
        }
      } else if (currentCwd === "~/posts") {
        for (const yr of yearDirs) {
          pool.push(`ls ${yr}`, `cd ${yr}`);
        }
        for (const pp of postItems) {
          pool.push(`bat ${pp.year}/${pp.file}`, `open ${pp.year}/${pp.file}`);
        }
      } else if (currentCwd.startsWith("~/posts/")) {
        const curYr = currentCwd.slice("~/posts/".length);
        for (const pp of postItems) {
          if (pp.year === curYr) {
            pool.push(`bat ${pp.file}`, `open ${pp.file}`);
          } else {
            pool.push(`bat ${pp.rel}`);
          }
        }
      } else {
        for (const pp of postItems) {
          pool.push(`bat ${pp.rel}`, `open ${pp.rel}`);
        }
      }
      return pool;
    }

    function hideGhost() {
      currentSuggestion = null;
      currentMatches = [];
      ghostInline.classList.add("hidden");
    }

    function positionGhost() {
      const termFocused = !isTiledDesktop || Boolean(window.__evodesktop?.isTerminalFocused?.());
      if (!currentSuggestion || !atPrompt || overlayOpen || !termFocused || term.buffer.active.type !== "normal") {
        ghostInline.classList.add("hidden");
        return;
      }
      const screenEl = termHost.querySelector(".xterm-screen");
      if (!screenEl) return;
      const rect = screenEl.getBoundingClientRect();
      const cols = Math.max(1, term.cols || 80);
      const rows = Math.max(1, term.rows || 24);
      const cellW = rect.width / cols;
      const cellH = rect.height / rows;
      const cx = term.buffer.active.cursorX;
      const cy = term.buffer.active.cursorY;

      ghostInline.style.left = `${rect.left + cx * cellW}px`;
      ghostInline.style.top = `${rect.top + cy * cellH}px`;
      ghostInline.style.height = `${cellH}px`;
      ghostInline.style.lineHeight = `${cellH}px`;
      ghostInline.style.fontSize = `${term.options.fontSize || 17}px`;
      ghostInline.textContent = currentSuggestion.isPrefix
        ? currentSuggestion.suffix
        : `  → ${currentSuggestion.full}`;
      ghostInline.classList.remove("hidden");
    }

    function computeGhost(resetCycle = true) {
      if (bootStage !== "ready" || !atPrompt || overlayOpen || term.buffer.active.type !== "normal") {
        hideGhost();
        return;
      }
      const q = lineBuf;
      const trimmed = q.trim();
      if (!trimmed) {
        hideGhost();
        return;
      }

      const lower = q.toLowerCase();
      const tokens = trimmed.toLowerCase().split(/\s+/).filter(Boolean);

      // Score contiguous matches (prefix first, then word-boundary contiguous, then substring)
      const scored = [];
      for (const cmd of buildActivePool()) {
        const cl = cmd.toLowerCase();
        if (cl === lower) continue; // already fully typed
        if (cl.startsWith(lower)) {
          scored.push({ cmd, score: 500 - cmd.length * 0.2, isPrefix: true });
          continue;
        }
        let ok = true;
        let sc = 0;
        for (const tok of tokens) {
          const i = cl.indexOf(tok);
          if (i === -1) {
            ok = false;
            break;
          }
          const boundary = i === 0 || "/ -_.".includes(cl[i - 1]);
          sc += (boundary ? 260 : 160) + tok.length * 10 - i * 0.2;
        }
        if (ok) scored.push({ cmd, score: sc, isPrefix: false });
      }

      scored.sort((a, b) => b.score - a.score);
      if (scored.length === 0) {
        hideGhost();
        return;
      }

      currentMatches = scored.map(s => s.cmd);
      if (resetCycle) matchCycleIdx = 0;
      else matchCycleIdx = matchCycleIdx % currentMatches.length;

      const pick = scored[matchCycleIdx];
      currentSuggestion = {
        full: pick.cmd,
        suffix: pick.isPrefix ? pick.cmd.slice(q.length) : "",
        isPrefix: pick.isPrefix,
      };
      requestAnimationFrame(positionGhost);
    }

    // Fetch site bundle & live Derby temp in parallel with BIOS + Linux boot!
    const bundlePromise = fetch("/fs-bundle.json")
      .then(r => (r.ok ? r.json() : null))
      .then(d => {
        bundleData = d;
        if (d && Array.isArray(d.posts)) {
          postItems = d.posts.map(p => postPaths(p));
          yearDirs = [...new Set(postItems.map(pp => pp.year))].sort().reverse();
        }
        return d;
      })
      .catch(() => null);

    let derbyTemp = "";
    fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}&current=temperature_2m,apparent_temperature,wind_speed_10m,relative_humidity_2m`
    )
      .then(r => r.json())
      .then(d => {
        const t = d?.current?.temperature_2m;
        if (typeof t === "number") {
          derbyTemp = `${Math.round(t * 10) / 10}°C`;
        }
      })
      .catch(() => {});

    const ALLOWED_EXT = new Set([
      "https://github.com/sebday",
      "https://x.com/sebday_",
      "https://soundcloud.com/seb-day/sets/drum-bass",
      "mailto:sebday@gmail.com",
    ]);

    // App launcher: on the EvoShell Hyprland desktop, route straight into the Browser tile!
    function openAppOverlay(url) {
      if (!/^\/(?!\/)[A-Za-z0-9._\-\/]*$/.test(url)) return;
      if (isTiledDesktop && window.__evodesktop?.navigateBrowser) {
        hideGhost();
        window.__evodesktop.navigateBrowser(url, true);
        term.writeln(`\r\n\x1b[36m→ brave: https://sebday.dev${url === "/site/" ? "/" : url}\x1b[0m`);
        return;
      }
      overlayOpen = true;
      hideGhost();
      try {
        emulator?.stop?.();
      } catch {}
      frameEl.src = url;
      overlayEl.classList.remove("hidden");
      frameEl.addEventListener(
        "load",
        () => {
          try {
            frameEl.contentWindow?.focus();
          } catch {}
        },
        { once: true }
      );
    }

    function closeAppOverlay() {
      if (!overlayOpen) return;
      overlayOpen = false;
      overlayEl.classList.add("hidden");
      frameEl.src = "about:blank";
      try {
        emulator?.run?.();
      } catch {}
      atPrompt = true;
      lineBuf = "";
      hideGhost();
      term.focus();
    }

    window.addEventListener("message", e => {
      if (e.origin !== location.origin) return;
      if (e.data && e.data.type === "ghostty:close") {
        closeAppOverlay();
      }
    });

    // Backup Escape listener on parent window when overlay is open
    window.addEventListener("keydown", e => {
      if (overlayOpen && e.key === "Escape" && !document.fullscreenElement) {
        e.preventDefault();
        closeAppOverlay();
      }
    });

    function writeFastfetchHero(ff) {
      const f = ff || {};
      term.writeln("\x1b[1;31m~ ➜\x1b[0m fastfetch");
      term.writeln("");
      term.writeln(`  \x1b[1;31m   /\\\x1b[0m        \x1b[1;31mhost\x1b[0m      ${f.host || "Dell Precision Tower 5810"}`);
      term.writeln(`  \x1b[1;31m  /  \\\x1b[0m       \x1b[1;31mcpu\x1b[0m       ${f.cpu || "Intel Xeon E5-1620 v3 (4c/8t)"}`);
      term.writeln(`  \x1b[1;31m / /\\ \\\x1b[0m      \x1b[1;31mgpu\x1b[0m       ${f.gpu || "AMD Radeon RX 7600"}`);
      term.writeln(`  \x1b[1;31m/ ____ \\\x1b[0m     \x1b[1;31mdisplays\x1b[0m  ${f.displays || "2560×1440 ×3, 3840×2160"}`);
      term.writeln(`  \x1b[1;31m/_/  \\_\\\x1b[0m     \x1b[1;31mos\x1b[0m        ${f.os || "Arch Linux"}`);
      term.writeln(`               \x1b[1;31mkernel\x1b[0m    ${f.kernel || "Linux 7.3.10-arch1-1"}`);
      term.writeln(`               \x1b[1;31mwm\x1b[0m        ${f.wm || "Hyprland 0.57.2"}`);
      term.writeln(`               \x1b[1;31mpackages\x1b[0m  ${f.packages || "641 (pacman) 17 (mise)"}`);
      term.writeln(`               \x1b[1;31mtheme\x1b[0m     ${f.theme || "Blood"}`);
      term.writeln("               \x1b[40m   \x1b[41m   \x1b[42m   \x1b[43m   \x1b[44m   \x1b[45m   \x1b[46m   \x1b[47m   \x1b[0m");
      term.writeln("");
    }

    let fastfetchPrinted = false;

    function finishBootToShell() {
      if (bootStage === "ready") return;
      bootStage = "ready";
      if (isTiledDesktop) {
        if (!fastfetchPrinted) {
          fastfetchPrinted = true;
          writeFastfetchHero(bundleData?.fastfetch);
        }
        term.writeln("\x1b[90mLinux 6.8.12 ready · try: help, ls, bat, weather, cal, github, skidmarks, theme\x1b[0m");
      } else {
        term.writeln("\x1b[32m[  OK  ]\x1b[0m Mounted \x1b[1m/mnt\x1b[0m (host9p: 35 posts, about.md, 3 Blood WASM games)");
        term.writeln("\x1b[32m[  OK  ]\x1b[0m Reached target \x1b[1;31msebday.dev\x1b[0m (Linux 6.8.12)\r\n");
        const themeName = evo ? evo.currentTheme() : "blood";
        const wxStr = derbyTemp ? ` · Derby ${derbyTemp}` : "";
        term.writeln(
          `\x1b[1;31msebday.dev\x1b[0m \x1b[90m· Linux 6.8.12 (x86 WASM) · Arch/Blood${wxStr} · theme: ${themeName}\x1b[0m`
        );
        term.writeln(
          `\x1b[90mTry: \x1b[0mhelp\x1b[90m, \x1b[0mls\x1b[90m, \x1b[0mbat\x1b[90m, \x1b[0mfastfetch\x1b[90m, \x1b[0mskidmarks\x1b[90m, \x1b[0mgalaga\x1b[90m, \x1b[0mzeewolf\x1b[90m, \x1b[0mshed\x1b[90m, \x1b[0mtheme\x1b[90m (or any real Linux cmd)\x1b[0m`
        );
      }
      emulator?.serial0_send("\n");
      if (!isTiledDesktop || window.__evodesktop?.isTerminalFocused?.()) {
        term.focus();
      }
    }

    // OSC 777 Bridge: Real Linux 6.8 <-> Ghostty Host!
    term.parser.registerOscHandler(777, payload => {
      const semi = payload.indexOf(";");
      const action = semi === -1 ? payload : payload.slice(0, semi);
      const arg = semi === -1 ? "" : payload.slice(semi + 1).trim();

      if (action === "ready") {
        finishBootToShell();
        return true;
      }

      if (action === "app" && arg) {
        openAppOverlay(arg);
        return true;
      }

      if (action === "game" && arg) {
        if (isTiledDesktop && window.__evodesktop?.loadGameInTile) {
          window.__evodesktop.loadGameInTile(arg, "", true);
          term.writeln(`\r\n\x1b[36m→ game tile: ${arg}\x1b[0m`);
        } else {
          openAppOverlay(arg);
        }
        return true;
      }

      if (action === "panel" && arg && window.__evodesktop?.openPanel) {
        window.__evodesktop.openPanel(arg);
        term.writeln(`\r\n\x1b[36m→ evopanel ${arg}\x1b[0m`);
        return true;
      }

      if (action === "tile" && arg && window.__evodesktop?.focusTile) {
        window.__evodesktop.focusTile(arg);
        term.writeln(`\r\n\x1b[36m→ hyprland focus ${arg}\x1b[0m`);
        return true;
      }

      if (action === "reboot" && window.__evodesktop?.replayBoot) {
        window.__evodesktop.replayBoot();
        return true;
      }

      if (action === "ext" && ALLOWED_EXT.has(arg)) {
        window.open(arg, "_blank", "noopener,noreferrer");
        term.writeln(`\r\n\x1b[36mopening ${arg} ↗\x1b[0m`);
        return true;
      }

      if (action === "theme-list") {
        const cur = evo ? evo.currentTheme() : "blood";
        term.writeln("\r\n\x1b[1;31mEVOSHELL THEMES\x1b[0m  \x1b[90m(run: theme <name>)\x1b[0m");
        for (const t of THEMES) {
          const mark = t.id === cur ? "\x1b[1;31m●\x1b[0m" : " ";
          term.writeln(`  ${mark} ${t.id.padEnd(13, " ")} \x1b[90m${t.name}\x1b[0m`);
        }
        return true;
      }

      if (action === "theme" && arg) {
        const hit = THEMES.find(t => t.id === arg.toLowerCase() || t.name.toLowerCase() === arg.toLowerCase());
        if (hit && evo) {
          evo.applyTheme(hit.id);
          term.options.theme = readEvoXtermTheme();
          term.writeln(`\r\n\x1b[32m✓\x1b[0m evoshell theme set to \x1b[1;31m${hit.id}\x1b[0m \x1b[90m(${hit.name})\x1b[0m`);
        } else {
          term.writeln(`\r\n\x1b[31mtheme: unknown '${arg}' — run 'theme' to list all 10\x1b[0m`);
        }
        return true;
      }

      if (action === "live" && arg === "weather") {
        fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}&current=temperature_2m,apparent_temperature,wind_speed_10m,relative_humidity_2m`
        )
          .then(r => r.json())
          .then(d => {
            const c = d?.current;
            if (c) {
              term.writeln(
                `\r\n\x1b[1;31mDerby, UK\x1b[0m  ${Math.round(c.temperature_2m * 10) / 10}°C  \x1b[90m(feels ${Math.round(c.apparent_temperature * 10) / 10}°C · wind ${Math.round(c.wind_speed_10m)} km/h · humidity ${c.relative_humidity_2m}% · run 'radar' for 64x64 pixel rain radar)\x1b[0m`
              );
            }
          })
          .catch(() => term.writeln("\r\n\x1b[90mweather: unavailable\x1b[0m"));
        return true;
      }

      if (action === "live" && arg === "now") {
        if (!nowUrl) return true;
        fetch(`${nowUrl}/now`)
          .then(r => (r.ok ? r.json() : null))
          .then(d => {
            if (d && d.title) {
              term.writeln(`\r\n\x1b[1;31m♪ ${d.title}\x1b[0m \x1b[90m— ${d.artist || "unknown"} (${d.state || "playing"})\x1b[0m`);
            } else {
              term.writeln("\r\n\x1b[90mevoplayer: nothing playing right now\x1b[0m");
            }
          })
          .catch(() => term.writeln("\r\n\x1b[90mnow: could not reach now.sebday.dev\x1b[0m"));
        return true;
      }

      return false;
    });

    // Inject all site files into v86 9p host filesystem (/mnt)!
    const enc = new TextEncoder();
    function injectSiteFiles() {
      if (injectPromise) return injectPromise;
      injectPromise = (async () => {
        if (!emulator) return;
        const bundle = bundleData || (await bundlePromise);
        if (!bundle) return;

        // Create /games, /posts, and /posts/<year> directories in 9p before writing files!
        try {
          const fs9p = emulator.fs9p;
          if (fs9p && typeof fs9p.CreateDirectory === "function") {
            if (fs9p.SearchPath("/games").id === -1) fs9p.CreateDirectory("games", 0);
            if (fs9p.SearchPath("/posts").id === -1) fs9p.CreateDirectory("posts", 0);
            const postsDirId = fs9p.SearchPath("/posts").id;
            if (postsDirId !== -1) {
              const years = new Set((bundle.posts || []).map(p => postPaths(p).year));
              for (const yr of years) {
                if (fs9p.SearchPath(`/posts/${yr}`).id === -1) {
                  fs9p.CreateDirectory(yr, postsDirId);
                }
              }
            }
          }
        } catch {}

        try {
          await emulator.create_file("/.sebinit.sh", enc.encode(buildInitScript(bundle)));
        } catch {}

        try {
          await emulator.create_file("/about.md", enc.encode(bundle.about_md || ""));
          await emulator.create_file(
            "/books.txt",
            enc.encode(`# Play Books (${(bundle.books || []).length})\n\n${(bundle.books || []).join("\n")}\n`)
          );
          await emulator.create_file("/games/skidmarks.wasm", enc.encode("Run 'skidmarks' to launch Skidmarks (75 KB Blood WASM)\n"));
          await emulator.create_file("/games/galaga.wasm", enc.encode("Run 'galaga' to launch Deluxe Galaga (103 KB Blood WASM)\n"));
          await emulator.create_file("/games/zeewolf.wasm", enc.encode("Run 'zeewolf' to launch Zeewolf 3D (92 KB Blood WASM)\n"));

          for (const p of bundle.posts || []) {
            const pp = postPaths(p);
            const header = `# ${p.title}\n> ${p.date}${p.tags ? ` · #${p.tags.split(" ").join(" #")}` : ""}\n\n`;
            await emulator.create_file(pp.abs, enc.encode(header + (p.md || "") + "\n"));
          }
        } catch {}
      })();
      return injectPromise;
    }

    // In tiled Hyprland mode, show fastfetch immediately in the Ghostty tile (full BIOS plays on #bios-splash!)
    if (isTiledDesktop) {
      bundlePromise.then(d => {
        if (!fastfetchPrinted) {
          fastfetchPrinted = true;
          writeFastfetchHero(d?.fastfetch);
        }
      });
    } else {
      const themeNow = evo ? evo.currentTheme() : "blood";
      const postLines = [
        [0, "\x1b[1;31mSEBDAY.DEV UEFI/BIOS v0.0.26\x1b[0m \x1b[90m(Blood/WASM x86_32)\x1b[0m"],
        [70, "\x1b[90mCopyright (C) 1993-2026 Sebastien Day · Derby, UK\x1b[0m"],
        [140, ""],
        [210, "CPU  : \x1b[1mIntel x86 Emulated Core\x1b[0m (v86 WebAssembly JIT)"],
        [310, "MEM  : \x1b[32m65536 KB OK\x1b[0m"],
        [420, "TERM : Ghostty 13pt · EvoShell [\x1b[31m" + themeNow + "\x1b[0m]"],
        [540, "BOOT : SeaBIOS -> \x1b[1m/boot/vmlinuz-6.8.12\x1b[0m (Arch Buildroot)"],
        [680, ""],
        [760, "\x1b[90m[    0.000000] Linux version 6.8.12 (builder@archlinux) #5 PREEMPT_DYNAMIC\x1b[0m"],
        [920, "\x1b[90m[    0.118402] x86/fpu: x87 FPU will use FXSAVE\x1b[0m"],
        [1080, "\x1b[90m[    0.241910] Serial: 8250/16550 driver, ttyS0 at I/O 0x3f8 (irq = 4)\x1b[0m"],
        [1260, "\x1b[90m[    0.389104] 9p: Installing v9fs 9p2000 file system support\x1b[0m"],
      ];

      for (const [delay, line] of postLines) {
        setTimeout(() => {
          if (bootStage === "bios") term.writeln(line);
        }, delay);
      }
    }

    // Start real Linux 6.8.12 in v86 immediately!
    emulator = new V86Ctor({
      wasm_path: "/vm/v86.wasm",
      memory_size: 64 * 1024 * 1024,
      vga_memory_size: 2 * 1024 * 1024,
      bios: { url: "/vm/seabios.bin" },
      vga_bios: { url: "/vm/vgabios.bin" },
      bzimage: { url: "/vm/buildroot-bzimage68.bin" },
      filesystem: {},
      cmdline: "tsc=reliable mitigations=off random.trust_cpu=on console=ttyS0",
      autostart: true,
      disable_keyboard: true,
      disable_mouse: true,
      disable_speaker: true,
    });

    emulator.add_listener("emulator-ready", () => {
      injectSiteFiles();
    });

    const flushSerial = () => {
      flushRaf = 0;
      if (pendingBytes.length === 0) return;
      const chunk = new Uint8Array(pendingBytes);
      pendingBytes = [];

      if (bootStage === "ready") {
        term.write(chunk, () => {
          if (currentSuggestion) positionGhost();
        });
        // Detect prompt arrival + CWD cleanly so autocomplete adapts to `~`, `~/posts`, `~/posts/2026`!
        const txtReady = new TextDecoder("latin1").decode(chunk);
        const cleanReady = txtReady.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, "").replace(/\x1b\][^\x07]*\x07/g, "");
        serialTail = (serialTail + cleanReady).slice(-160);
        const promptMatch = /seb@shed:([^\n$]*)\$\s*$/.exec(serialTail);
        if (promptMatch) {
          currentCwd = promptMatch[1].trim() || "~";
          atPrompt = true;
          lineBuf = "";
          hideGhost();
        }
        return;
      }

      // Strip ANSI escapes before checking prompt/ready markers
      const txt = new TextDecoder("latin1").decode(chunk);
      const clean = txt.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, "").replace(/\x1b\][^\x07]*\x07/g, "");
      serialTail = (serialTail + clean).slice(-240);

      if (bootStage === "bios" && !initSent && (serialTail.includes("~%") || serialTail.includes("appear in /mnt/") || serialTail.includes("/ #"))) {
        initSent = true;
        bootStage = "init";
        injectSiteFiles().then(() => {
          const cols = term.cols || 100;
          const rows = term.rows || 32;
          setTimeout(() => {
            emulator.serial0_send(`stty rows ${rows} cols ${cols} 2>/dev/null; . /mnt/.sebinit.sh\n`);
          }, 150);
        });
        return;
      }

      // During "init", watch for our ready marker while keeping init command echo hidden!
      if (bootStage === "init" && serialTail.includes("__SEB_READY__")) {
        finishBootToShell();
      }
    };

    emulator.add_listener("serial0-output-byte", byte => {
      pendingBytes.push(byte);
      if (!flushRaf) flushRaf = requestAnimationFrame(flushSerial);
    });

    term.onData(data => {
      if (overlayOpen || !emulator || bootStage !== "ready") return;

      // Right arrow or Tab accepts inline ghost suggestion when at the shell prompt!
      if (atPrompt && currentSuggestion && term.buffer.active.type === "normal") {
        if (data === "\x1b[C" || data === "\t") {
          if (currentSuggestion.isPrefix && currentSuggestion.suffix) {
            const add = currentSuggestion.suffix;
            lineBuf += add;
            emulator.serial0_send(add);
            computeGhost(true);
            return;
          }
          if (!currentSuggestion.isPrefix) {
            const full = currentSuggestion.full;
            lineBuf = full;
            // Clear current partial input in ash (Ctrl+U) and send full matched command
            emulator.serial0_send("\x15" + full);
            computeGhost(true);
            return;
          }
        }
      }

      // Track live typed buffer at prompt for instant ghost suggestions
      if (atPrompt && term.buffer.active.type === "normal") {
        if (data === "\r" || data === "\n") {
          atPrompt = false;
          lineBuf = "";
          hideGhost();
        } else if (data === "\x03" || data === "\x15") {
          lineBuf = "";
          hideGhost();
        } else if (data === "\x7f" || data === "\b") {
          lineBuf = lineBuf.slice(0, -1);
          computeGhost(true);
        } else if (data === "\x17") {
          lineBuf = lineBuf.replace(/\S+\s*$/, "");
          computeGhost(true);
        } else if (data === "\x1b[A" || data === "\x1b[B") {
          // Shell history navigation (up/down) — hide ghost to avoid stale lineBuf
          lineBuf = "";
          hideGhost();
        } else if (/^[\x20-\x7e]+$/.test(data)) {
          lineBuf += data;
          computeGhost(true);
        }
      }

      emulator.serial0_send(data);
    });

    let resizeTimer = 0;
    let vmPausedForGame = false;

    function refitTerminal() {
      try {
        const nextFont = calcFontSize();
        if (term.options.fontSize !== nextFont) {
          term.options.fontSize = nextFont;
        }
        fitAddon?.fit();
        if (currentSuggestion) positionGhost();
      } catch {}
      if (bootStage === "ready" && emulator) {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
          if (!overlayOpen && term.cols && term.rows) {
            // fitAddon handles visual wrapping cleanly without disrupting active prompt
          }
        }, 200);
      }
    }

    window.addEventListener("resize", refitTerminal);
    window.addEventListener("evodesktop:resize", refitTerminal);

    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(() => refitTerminal());
      ro.observe(termHost);
    }

    window.addEventListener("evodesktop:focus", e => {
      if (e.detail === "terminal") {
        if (vmPausedForGame) {
          vmPausedForGame = false;
          try { emulator?.run?.(); } catch {}
        }
        term.focus();
        if (currentSuggestion) positionGhost();
      } else {
        hideGhost();
        if (e.detail === "game" && !vmPausedForGame && bootStage === "ready") {
          vmPausedForGame = true;
          try { emulator?.stop?.(); } catch {}
        } else if (e.detail === "browser" && vmPausedForGame) {
          vmPausedForGame = false;
          try { emulator?.run?.(); } catch {}
        }
      }
    });

    window.addEventListener("evodesktop:browser-game", e => {
      const isGame = Boolean(e.detail);
      if (isGame && !vmPausedForGame) {
        vmPausedForGame = true;
        try { emulator?.stop?.(); } catch {}
      } else if (!isGame && vmPausedForGame) {
        vmPausedForGame = false;
        try { emulator?.run?.(); } catch {}
      }
    });

    window.addEventListener("evoshell:theme", () => {
      term.options.theme = readEvoXtermTheme();
    });

    termHost.addEventListener("click", () => {
      if (!overlayOpen) {
        window.__evodesktop?.focusTile?.("terminal");
        term.focus();
      }
    });
  }

  // Wait for deferred xterm + v86 scripts if needed
  if (window.Terminal && window.V86) {
    startGhosttyLinux();
  } else {
    window.addEventListener("load", startGhosttyLinux, { once: true });
  }
}
