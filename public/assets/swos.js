const INPUT_UP = 1;
const INPUT_DOWN = 2;
const INPUT_LEFT = 4;
const INPUT_RIGHT = 8;
const INPUT_FIRE = 16;
const INPUT_TACKLE = 32;
const PHASE_KICKOFF = 0;
const PHASE_PLAYING = 1;
const PHASE_SETPIECE = 2;
const PHASE_GOAL = 3;
const PHASE_FULLTIME = 4;
const SFX_WHISTLE = 1;
const SFX_KICK = 2;
const SFX_PASS = 4;
const SFX_SHOT = 8;
const SFX_GOAL = 16;
const SFX_TACKLE = 32;
const SFX_BOUNCE = 64;
const SFX_FULLTIME = 128;
const SFX_SAVE = 256;
const SFX_POST = 512;
const HUD_U32_COUNT = 14;
const HUD_BYTES = HUD_U32_COUNT * 4;
const KIT_NAMES = ["Day kits", "Night kits"];

function formatClock(ms) {
  const total = Math.max(0, Math.ceil(ms / 1e3));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

class PitchAudio {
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
    if (flags & SFX_WHISTLE) {
      this.tone(1760, 0.09, "square", 0.18, now);
      this.tone(1760, 0.16, "square", 0.16, now + 0.12);
    }
    if (flags & SFX_KICK) this.sweep(180, 70, 0.08, "triangle", 0.22, now);
    if (flags & SFX_PASS) this.sweep(240, 110, 0.07, "triangle", 0.18, now);
    if (flags & SFX_SHOT) this.sweep(160, 48, 0.12, "sawtooth", 0.26, now);
    if (flags & SFX_TACKLE) this.noise(0.1, 900, "bandpass", 0.22, now);
    if (flags & SFX_BOUNCE) this.tone(210, 0.05, "sine", 0.12, now);
    if (flags & SFX_SAVE) this.sweep(320, 140, 0.1, "triangle", 0.2, now);
    if (flags & SFX_POST) {
      this.tone(880, 0.06, "square", 0.18, now);
      this.tone(620, 0.1, "square", 0.14, now + 0.05);
    }
    if (flags & SFX_GOAL) {
      this.tone(523.25, 0.1, "square", 0.22, now);
      this.tone(659.25, 0.1, "square", 0.22, now + 0.1);
      this.tone(783.99, 0.1, "square", 0.24, now + 0.2);
      this.tone(1046.5, 0.28, "square", 0.26, now + 0.3);
      this.noise(0.45, 700, "lowpass", 0.18, now);
    }
    if (flags & SFX_FULLTIME) {
      this.tone(392, 0.16, "square", 0.2, now);
      this.tone(523.25, 0.16, "square", 0.2, now + 0.16);
      this.tone(659.25, 0.28, "square", 0.22, now + 0.32);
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

async function bootSwos() {
  if (activeSession) {
    activeSession.destroy();
    activeSession = void 0;
  }
  const rootNode = document.querySelector("[data-swos-root]");
  if (!(rootNode instanceof HTMLElement)) return;
  const root = rootNode;
  const canvasNode = root.querySelector("[data-swos-canvas]");
  if (!(canvasNode instanceof HTMLCanvasElement)) return;
  const canvas = canvasNode;
  const ctxNode = canvas.getContext("2d", { alpha: false });
  if (!ctxNode) return;
  const ctx = ctxNode;
  const abort = new AbortController();
  const audio = new PitchAudio();
  const keys = /* @__PURE__ */ new Set();
  const touchBits = { value: 0 };
  let kitId = 0;
  let rafId = 0;
  let destroyed = false;
  setText(root, "[data-swos-status]", "LOADING BLOOD WASM\u2026");
  let exports;
  try {
    const res = await fetch("/games/swos/swos.wasm");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const bytes = await res.arrayBuffer();
    const instantiated = await WebAssembly.instantiate(bytes);
    exports = instantiated.instance.exports;
    if (exports.__wasm_call_ctors) exports.__wasm_call_ctors();
  } catch {
    setText(root, "[data-swos-status]", "FAILED TO LOAD WASM");
    return;
  }
  if (destroyed) return;
  const width = exports.swos_width() >>> 0;
  const height = exports.swos_height() >>> 0;
  canvas.width = width;
  canvas.height = height;
  const fbBytes = width * height * 4;
  const fbPtr = exports.blood_alloc(fbBytes, 16) >>> 0;
  const hudPtr = exports.blood_alloc(HUD_BYTES, 16) >>> 0;
  const handle = exports.swos_create();
  if (!fbPtr || !hudPtr || handle === 0n) {
    setText(root, "[data-swos-status]", "WASM ALLOC FAILED");
    return;
  }
  const imageData = ctx.createImageData(width, height);
  const fullOverlay = root.querySelector("[data-swos-fulltime]");

  function applyKit() {
    if (typeof exports.swos_set_kit === "function") {
      exports.swos_set_kit(handle, kitId);
    } else {
      exports.swos_restart(handle);
    }
    if (fullOverlay instanceof HTMLElement) {
      fullOverlay.classList.add("hidden");
    }
    setText(root, "[data-swos-kit-label]", KIT_NAMES[kitId] ?? KIT_NAMES[0]);
  }
  function restartMatch() {
    exports.swos_restart(handle);
    if (fullOverlay instanceof HTMLElement) {
      fullOverlay.classList.add("hidden");
    }
  }
  function cycleKit() {
    kitId = (kitId + 1) % KIT_NAMES.length;
    applyKit();
  }

  const { signal } = abort;
  root.querySelectorAll("[data-swos-restart]").forEach((btn) => {
    btn.addEventListener(
      "click",
      () => {
        audio.unlock();
        restartMatch();
      },
      { signal }
    );
  });
  root.querySelectorAll("[data-swos-kit]").forEach((btn) => {
    btn.addEventListener(
      "click",
      () => {
        audio.unlock();
        cycleKit();
      },
      { signal }
    );
  });
  const muteBtn = root.querySelector("[data-swos-mute]");
  muteBtn?.addEventListener(
    "click",
    () => {
      audio.unlock();
      audio.setMuted(!audio.isMuted());
      muteBtn.textContent = audio.isMuted() ? "sound: off" : "sound: on";
    },
    { signal }
  );
  const fsBtn = root.querySelector("[data-swos-fs]");
  const stage = root.querySelector("[data-swos-stage]");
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
      touchBits.value |= bit;
    };
    const off = (e) => {
      e.preventDefault();
      touchBits.value &= ~bit;
    };
    btn.addEventListener("pointerdown", on, { signal });
    btn.addEventListener("pointerup", off, { signal });
    btn.addEventListener("pointerleave", off, { signal });
    btn.addEventListener("pointercancel", off, { signal });
  });
  const gameKeys = /* @__PURE__ */ new Set([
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
    "KeyX",
    "ShiftLeft",
    "ShiftRight"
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
      if (gameKeys.has(e.code)) {
        e.preventDefault();
        audio.unlock();
      }
      keys.add(e.code);
      if (e.code === "KeyR" && !e.repeat) {
        audio.unlock();
        restartMatch();
      } else if (e.code === "KeyN" && !e.repeat) {
        audio.unlock();
        cycleKit();
      } else if (e.code === "KeyM" && !e.repeat && muteBtn) {
        audio.unlock();
        audio.setMuted(!audio.isMuted());
        muteBtn.textContent = audio.isMuted() ? "sound: off" : "sound: on";
      } else if (e.code === "KeyF" && !e.repeat && fsBtn) {
        if (document.fullscreenElement) fsExitByKeyF = true;
        fsBtn.click();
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
      touchBits.value = 0;
    },
    { signal }
  );
  function readInput() {
    let bits = touchBits.value;
    if (keys.has("ArrowUp") || keys.has("KeyW")) bits |= INPUT_UP;
    if (keys.has("ArrowDown") || keys.has("KeyS")) bits |= INPUT_DOWN;
    if (keys.has("ArrowLeft") || keys.has("KeyA")) bits |= INPUT_LEFT;
    if (keys.has("ArrowRight") || keys.has("KeyD")) bits |= INPUT_RIGHT;
    if (keys.has("Space") || keys.has("KeyZ")) bits |= INPUT_FIRE;
    if (keys.has("KeyX") || keys.has("ShiftLeft") || keys.has("ShiftRight")) {
      bits |= INPUT_TACKLE;
    }
    return bits;
  }

  setText(root, "[data-swos-status]", "READY");
  setText(root, "[data-swos-kit-label]", KIT_NAMES[0]);
  let lastTs = performance.now();
  document.body.classList.add("is-playing");
  window.focus();
  let fullShown = false;
  function frame(ts) {
    if (destroyed) return;
    const dt = Math.min(0.05, Math.max(1e-3, (ts - lastTs) / 1e3));
    lastTs = ts;
    const input = readInput();
    exports.swos_step(handle, dt, input, hudPtr);
    exports.swos_render(handle, fbPtr, fbBytes);
    const fbView = new Uint8ClampedArray(exports.memory.buffer, fbPtr, fbBytes);
    imageData.data.set(fbView);
    ctx.putImageData(imageData, 0, 0);
    const hud = new Uint32Array(exports.memory.buffer, hudPtr, HUD_U32_COUNT);
    const phase = hud[0] ?? 0;
    const scoreHome = hud[1] ?? 0;
    const scoreAway = hud[2] ?? 0;
    const remainMs = hud[4] ?? 0;
    const sfxFlags = hud[8] ?? 0;
    const winner = hud[13] ?? 3;
    audio.trigger(sfxFlags);
    const status = phase === PHASE_FULLTIME ? "FULL TIME" : phase === PHASE_GOAL ? "GOAL!" : phase === PHASE_KICKOFF ? "KICK OFF" : phase === PHASE_SETPIECE ? "SET PIECE" : "LIVE";
    setText(root, "[data-swos-status]", status);
    setText(root, "[data-swos-score]", `${scoreHome} - ${scoreAway}`);
    setText(root, "[data-swos-time]", formatClock(remainMs));
    if (phase === PHASE_FULLTIME && !fullShown) {
      fullShown = true;
      if (fullOverlay instanceof HTMLElement) {
        document.body.classList.remove("is-playing");
        const title = winner === 0 ? "NORTHBANK WIN" : winner === 1 ? "RIVERSIDE WIN" : "DRAW";
        setText(root, "[data-swos-fulltime-title]", title);
        setText(root, "[data-swos-fulltime-sub]", `Full time ${scoreHome} - ${scoreAway}`);
        fullOverlay.classList.remove("hidden");
      }
    } else if (phase !== PHASE_FULLTIME) {
      if (fullShown) document.body.classList.add("is-playing");
      fullShown = false;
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
        exports.swos_destroy(handle);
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
  if (d.action === "restart") document.querySelector("[data-swos-restart]")?.click();
  else if (d.action === "mute") document.querySelector("[data-swos-mute]")?.click();
  else if (d.action === "crt") document.body.classList.toggle("crt-on", !!d.value);
});
void bootSwos();
