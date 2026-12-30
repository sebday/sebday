const INPUT_LEFT = 1;
const INPUT_RIGHT = 2;
const INPUT_UP = 4;
const INPUT_DOWN = 8;
const INPUT_FIRE = 16;
const INPUT_JUMP = 32;
const INPUT_WPN_NEXT = 64;
const INPUT_WPN_PREV = 128;
const INPUT_MOUSE = 256;
const PHASE_INTRO = 0;
const PHASE_TURN = 1;
const PHASE_FLIGHT = 2;
const PHASE_SETTLE = 3;
const PHASE_WIN = 4;
const PHASE_LOSE = 5;
const SFX_WALK = 1;
const SFX_JUMP = 2;
const SFX_FIRE = 4;
const SFX_EXPLODE = 8;
const SFX_HIT = 16;
const SFX_SPLASH = 32;
const SFX_BOUNCE = 64;
const SFX_TURN = 128;
const SFX_WIN = 256;
const SFX_LOSE = 512;
const SFX_CRATE = 1024;
const SFX_SHOTGUN = 2048;
const SFX_CHARGE = 4096;
const HUD_U32_COUNT = 16;
const HUD_BYTES = HUD_U32_COUNT * 4;
const MAP_NAMES = ["Rolling Hills", "Red Canyon", "Twin Isles"];
const WEAPON_LABELS = ["BAZOOKA", "GRENADE", "SHOTGUN"];
class WormsAudio {
  ctx;
  master;
  noiseBuf;
  muted = false;
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") {
        void this.ctx.resume();
      }
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const master = ctx.createGain();
    master.gain.value = this.muted ? 0 : 0.24;
    master.connect(ctx.destination);
    const noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const ch = noiseBuf.getChannelData(0);
    for (let i = 0; i < ch.length; i++) {
      ch[i] = Math.random() * 2 - 1;
    }
    this.ctx = ctx;
    this.master = master;
    this.noiseBuf = noiseBuf;
  }
  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(
        muted ? 0 : 0.24,
        this.ctx.currentTime,
        0.02
      );
    }
  }
  isMuted() {
    return this.muted;
  }
  trigger(flags) {
    if (!this.ctx || !this.master || this.muted || flags === 0) return;
    const now = this.ctx.currentTime;
    if (flags & SFX_WALK) this.tone(180, 0.03, "square", 0.05, now);
    if (flags & SFX_JUMP) this.sweep(220, 420, 0.09, "triangle", 0.14, now);
    if (flags & SFX_CHARGE) this.tone(140, 0.04, "sawtooth", 0.05, now);
    if (flags & SFX_FIRE) {
      this.sweep(420, 90, 0.16, "square", 0.2, now);
      this.noise(0.08, 900, "bandpass", 0.16, now);
    }
    if (flags & SFX_SHOTGUN) {
      this.noise(0.12, 700, "lowpass", 0.28, now);
      this.sweep(260, 70, 0.12, "square", 0.18, now);
    }
    if (flags & SFX_EXPLODE) {
      this.noise(0.42, 380, "lowpass", 0.46, now);
      this.sweep(180, 36, 0.38, "sawtooth", 0.28, now);
    }
    if (flags & SFX_HIT) this.sweep(340, 90, 0.1, "triangle", 0.16, now);
    if (flags & SFX_SPLASH) this.noise(0.18, 1200, "bandpass", 0.18, now);
    if (flags & SFX_BOUNCE) this.tone(240, 0.05, "square", 0.1, now);
    if (flags & SFX_TURN) {
      this.tone(392, 0.07, "square", 0.14, now);
      this.tone(523.25, 0.1, "square", 0.16, now + 0.07);
    }
    if (flags & SFX_CRATE) {
      this.tone(659.25, 0.06, "triangle", 0.16, now);
      this.tone(880, 0.1, "triangle", 0.18, now + 0.06);
    }
    if (flags & SFX_WIN) {
      const notes = [392, 523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, idx) => {
        this.tone(f, idx === 4 ? 0.22 : 0.08, "square", 0.18, now + idx * 0.08);
      });
    }
    if (flags & SFX_LOSE) {
      this.sweep(220, 70, 0.45, "sawtooth", 0.22, now);
    }
  }
  tone(freq, dur, type, vol, at) {
    if (!this.ctx || !this.master) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, at);
    g.gain.setValueAtTime(vol, at);
    g.gain.exponentialRampToValueAtTime(1e-3, at + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(at);
    osc.stop(at + dur + 0.01);
  }
  sweep(f0, f1, dur, type, vol, at) {
    if (!this.ctx || !this.master) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, at);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), at + dur);
    g.gain.setValueAtTime(vol, at);
    g.gain.exponentialRampToValueAtTime(1e-3, at + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(at);
    osc.stop(at + dur + 0.01);
  }
  noise(dur, freq, filterType, vol, at) {
    if (!this.ctx || !this.master || !this.noiseBuf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freq, at);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, at);
    g.gain.exponentialRampToValueAtTime(1e-3, at + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(at);
    src.stop(at + dur + 0.01);
  }
  close() {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = void 0;
    }
  }
}
let activeSession;
function setText(root, selector, value) {
  const el = root.querySelector(selector);
  if (el) el.textContent = value;
}
async function bootWorms() {
  if (activeSession) {
    activeSession.destroy();
    activeSession = void 0;
  }
  const rootNode = document.querySelector("[data-worms-root]");
  if (!(rootNode instanceof HTMLElement)) return;
  const root = rootNode;
  const canvasNode = root.querySelector("[data-wrm-canvas]");
  if (!(canvasNode instanceof HTMLCanvasElement)) return;
  const canvas = canvasNode;
  const ctxNode = canvas.getContext("2d", { alpha: false });
  if (!ctxNode) return;
  const ctx = ctxNode;
  const abort = new AbortController();
  const audio = new WormsAudio();
  const keys = /* @__PURE__ */ new Set();
  const touchState = { bits: 0 };
  let mapId = 0;
  let rafId = 0;
  let destroyed = false;
  let mouseAim = false;
  let mouseFire = false;
  setText(root, "[data-wrm-status]", "LOADING BLOOD WASM\u2026");
  let exports;
  try {
    const res = await fetch("/games/worms/worms.wasm");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const bytes = await res.arrayBuffer();
    const instantiated = await WebAssembly.instantiate(bytes);
    exports = instantiated.instance.exports;
    if (exports.__wasm_call_ctors) exports.__wasm_call_ctors();
  } catch {
    setText(root, "[data-wrm-status]", "FAILED TO LOAD WASM");
    return;
  }
  if (destroyed) return;
  const width = exports.wrm_width() >>> 0;
  const height = exports.wrm_height() >>> 0;
  canvas.width = width;
  canvas.height = height;
  const fbBytes = width * height * 4;
  const fbPtr = exports.blood_alloc(fbBytes, 16) >>> 0;
  const hudPtr = exports.blood_alloc(HUD_BYTES, 16) >>> 0;
  const handle = exports.wrm_create();
  if (!fbPtr || !hudPtr || handle === 0n) {
    setText(root, "[data-wrm-status]", "WASM ALLOC FAILED");
    return;
  }
  const imageData = ctx.createImageData(width, height);
  const overlay = root.querySelector("[data-wrm-overlay]");
  function hideOverlay() {
    if (overlay instanceof HTMLElement) overlay.classList.add("hidden");
  }
  function restartGame() {
    exports.wrm_restart(handle);
    hideOverlay();
  }
  function nextMap() {
    mapId = (mapId + 1) % MAP_NAMES.length;
    if (exports.wrm_next) exports.wrm_next(handle);
    else if (exports.wrm_configure) exports.wrm_configure(handle, mapId);
    hideOverlay();
  }
  const { signal } = abort;
  root.querySelectorAll("[data-wrm-restart]").forEach((btn) => {
    btn.addEventListener(
      "click",
      () => {
        audio.unlock();
        restartGame();
      },
      { signal }
    );
  });
  root.querySelectorAll("[data-wrm-next]").forEach((btn) => {
    btn.addEventListener(
      "click",
      () => {
        audio.unlock();
        nextMap();
      },
      { signal }
    );
  });
  const muteBtn = root.querySelector("[data-wrm-mute]");
  muteBtn?.addEventListener(
    "click",
    () => {
      audio.unlock();
      audio.setMuted(!audio.isMuted());
      muteBtn.textContent = audio.isMuted() ? "sound: off" : "sound: on";
    },
    { signal }
  );
  const fsBtn = root.querySelector("[data-wrm-fs]");
  const stage = root.querySelector("[data-wrm-stage]");
  fsBtn?.addEventListener(
    "click",
    () => {
      audio.unlock();
      if (!stage) return;
      if (document.fullscreenElement) {
        void document.exitFullscreen();
      } else {
        void stage.requestFullscreen();
      }
    },
    { signal }
  );
  root.querySelectorAll("[data-touch-bit]").forEach((btn) => {
    const bit = Number(btn.dataset.touchBit) || 0;
    const on = (e) => {
      e.preventDefault();
      audio.unlock();
      touchState.bits |= bit;
    };
    const off = (e) => {
      e.preventDefault();
      touchState.bits &= ~bit;
    };
    btn.addEventListener("pointerdown", on, { signal });
    btn.addEventListener("pointerup", off, { signal });
    btn.addEventListener("pointerleave", off, { signal });
    btn.addEventListener("pointercancel", off, { signal });
  });
  function canvasPoint(e) {
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) * canvas.width) / Math.max(1, rect.width);
    const y = ((e.clientY - rect.top) * canvas.height) / Math.max(1, rect.height);
    return { x: Math.round(x), y: Math.round(y) };
  }
  canvas.addEventListener(
    "pointermove",
    (e) => {
      const p = canvasPoint(e);
      mouseAim = true;
      if (exports.wrm_aim) exports.wrm_aim(handle, p.x, p.y);
    },
    { signal }
  );
  canvas.addEventListener(
    "pointerdown",
    (e) => {
      e.preventDefault();
      audio.unlock();
      mouseFire = true;
      const p = canvasPoint(e);
      mouseAim = true;
      if (exports.wrm_aim) exports.wrm_aim(handle, p.x, p.y);
    },
    { signal }
  );
  window.addEventListener(
    "pointerup",
    () => {
      mouseFire = false;
    },
    { signal }
  );
  const preventKeys = /* @__PURE__ */ new Set([
    "ArrowUp",
    "ArrowDown",
    "ArrowLeft",
    "ArrowRight",
    "Space",
    "KeyW",
    "KeyA",
    "KeyS",
    "KeyD",
    "KeyZ",
    "KeyQ",
    "KeyE"
  ]);
  let wasFullscreen = false;
  let fsExitByKeyF = false;
  function quitGame() {
    document.body.classList.remove("is-playing");
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch?.(() => {});
    }
    if (window.parent && window.parent !== window && window.name === "sebstage") {
      try {
        if (window.parent.document.fullscreenElement) {
          window.parent.document.exitFullscreen?.().catch?.(() => {});
        }
        window.parent.document.getElementById("btn-stop")?.click();
      } catch {}
    } else {
      window.location.href = "/";
    }
  }
  document.addEventListener(
    "fullscreenchange",
    () => {
      const isFs = !!document.fullscreenElement;
      if (wasFullscreen && !isFs && !fsExitByKeyF) {
        quitGame();
      }
      wasFullscreen = isFs;
      fsExitByKeyF = false;
    },
    { signal }
  );
  window.addEventListener(
    "keydown",
    (e) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (e.code === "Escape" && !e.repeat) {
        e.preventDefault();
        quitGame();
        return;
      }
      if (preventKeys.has(e.code)) {
        e.preventDefault();
      }
      audio.unlock();
      keys.add(e.code);
      if (!e.repeat) {
        if (e.code === "KeyR") restartGame();
        else if (e.code === "KeyN") nextMap();
        else if (e.code === "KeyM" && muteBtn) muteBtn.click();
        else if (e.code === "KeyF" && fsBtn) {
          if (document.fullscreenElement) fsExitByKeyF = true;
          fsBtn.click();
        } else if (e.code === "Digit1") {
          /* weapon keys handled as bits below */
        }
      }
    },
    { signal }
  );
  window.addEventListener(
    "keyup",
    (e) => {
      keys.delete(e.code);
    },
    { signal }
  );
  window.addEventListener(
    "blur",
    () => {
      keys.clear();
      touchState.bits = 0;
      mouseFire = false;
    },
    { signal }
  );
  function readInput() {
    let bits = touchState.bits;
    if (keys.has("ArrowLeft") || keys.has("KeyA")) {
      bits |= INPUT_LEFT;
      mouseAim = false;
    }
    if (keys.has("ArrowRight") || keys.has("KeyD")) {
      bits |= INPUT_RIGHT;
      mouseAim = false;
    }
    if (keys.has("ArrowUp") || keys.has("KeyW")) {
      bits |= INPUT_UP;
      mouseAim = false;
    }
    if (keys.has("ArrowDown") || keys.has("KeyS")) {
      bits |= INPUT_DOWN;
      mouseAim = false;
    }
    if (keys.has("Space") || mouseFire) bits |= INPUT_FIRE;
    if (keys.has("KeyZ") || keys.has("Enter")) bits |= INPUT_JUMP;
    if (keys.has("KeyE") || keys.has("Tab")) bits |= INPUT_WPN_NEXT;
    if (keys.has("KeyQ")) bits |= INPUT_WPN_PREV;
    if (mouseAim) bits |= INPUT_MOUSE;
    return bits;
  }
  let lastTs = performance.now();
  document.body.classList.add("is-playing");
  window.focus();
  let overlayShown = false;
  function frame(ts) {
    if (destroyed) return;
    const dt = Math.min(0.05, Math.max(1e-3, (ts - lastTs) / 1e3));
    lastTs = ts;
    const input = readInput();
    exports.wrm_step(handle, dt, input, hudPtr);
    exports.wrm_render(handle, fbPtr, fbBytes);
    const fbView = new Uint8ClampedArray(exports.memory.buffer, fbPtr, fbBytes);
    imageData.data.set(fbView);
    ctx.putImageData(imageData, 0, 0);
    const hud = new Uint32Array(exports.memory.buffer, hudPtr, HUD_U32_COUNT);
    const phase = hud[0] ?? 0;
    const hudMap = hud[1] ?? 0;
    const turnTeam = hud[2] ?? 0;
    const weapon = hud[3] ?? 0;
    const windBias = hud[4] ?? 100;
    const timerMs = hud[5] ?? 0;
    const powerPct = hud[6] ?? 0;
    const playerHp = hud[7] ?? 0;
    const cpuHp = hud[8] ?? 0;
    const playerAlive = hud[9] ?? 0;
    const cpuAlive = hud[10] ?? 0;
    const wormHp = hud[11] ?? 0;
    const sfxFlags = hud[12] ?? 0;
    const winner = hud[13] ?? 0;
    const charging = (hud[14] ?? 0) !== 0;
    mapId = hudMap;
    audio.trigger(sfxFlags);
    const wind = (windBias - 100) / 100;
    const windLabel = `${wind >= 0 ? "→" : "←"} ${Math.abs(wind).toFixed(2)}`;
    const status =
      phase === PHASE_WIN
        ? "VICTORY"
        : phase === PHASE_LOSE
          ? "DEFEAT"
          : phase === PHASE_INTRO
            ? "READY"
            : phase === PHASE_FLIGHT
              ? "SHOT AWAY"
              : phase === PHASE_SETTLE
                ? "SETTLING"
                : turnTeam === 0
                  ? "YOUR TURN"
                  : "CPU TURN";
    setText(root, "[data-wrm-status]", status);
    setText(root, "[data-wrm-php]", String(playerHp));
    setText(root, "[data-wrm-chp]", String(cpuHp));
    setText(root, "[data-wrm-weapon]", WEAPON_LABELS[weapon] ?? "BAZOOKA");
    setText(root, "[data-wrm-wind]", windLabel);
    setText(root, "[data-wrm-timer]", String(Math.ceil(timerMs / 1e3)));
    setText(root, "[data-wrm-team]", turnTeam === 0 ? "BLUE" : "RED");
    setText(root, "[data-wrm-map]", MAP_NAMES[hudMap] ?? MAP_NAMES[0]);
    const ended = phase === PHASE_WIN || phase === PHASE_LOSE;
    if (ended && !overlayShown) {
      overlayShown = true;
      if (overlay instanceof HTMLElement) {
        const won = phase === PHASE_WIN || winner === 1;
        setText(root, "[data-wrm-overlay-title]", won ? "VICTORY" : "DEFEAT");
        setText(
          root,
          "[data-wrm-overlay-sub]",
          `${MAP_NAMES[hudMap] ?? MAP_NAMES[0]} · Blue ${playerAlive} worms / ${playerHp} hp · Red ${cpuAlive} worms / ${cpuHp} hp · Last worm ${wormHp} hp${charging ? ` · Power ${powerPct}` : ""}`
        );
        document.body.classList.remove("is-playing");
        overlay.classList.remove("hidden");
      }
    } else if (!ended) {
      if (overlayShown) document.body.classList.add("is-playing");
      overlayShown = false;
    }
    rafId = requestAnimationFrame(frame);
  }
  rafId = requestAnimationFrame(frame);
  activeSession = {
    destroy() {
      destroyed = true;
      cancelAnimationFrame(rafId);
      abort.abort();
      audio.close();
      try {
        exports.blood_free(fbPtr, fbBytes);
        exports.blood_free(hudPtr, HUD_BYTES);
        exports.wrm_destroy(handle);
      } catch {
      }
    }
  };
}
window.addEventListener("pagehide", () => {
  if (activeSession) {
    activeSession.destroy();
    activeSession = void 0;
  }
});
window.addEventListener("message", (ev) => {
  if (ev.origin !== window.location.origin) return;
  const d = ev.data;
  if (!d || d.type !== "sebday-game") return;
  if (d.action === "restart") document.querySelector("[data-wrm-restart]")?.click();
  else if (d.action === "mute") document.querySelector("[data-wrm-mute]")?.click();
  else if (d.action === "crt") document.body.classList.toggle("crt-on", !!d.value);
});
void bootWorms();
