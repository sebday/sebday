const INPUT_UP = 1;
const INPUT_DOWN = 2;
const INPUT_LEFT = 4;
const INPUT_RIGHT = 8;
const INPUT_ACTION = 16;
const INPUT_SWITCH = 32;
const PHASE_KICKOFF = 0;
const PHASE_PLAY = 1;
const PHASE_GOAL = 2;
const PHASE_OVER = 3;
const SFX_KICK = 1;
const SFX_PASS = 2;
const SFX_TACKLE = 4;
const SFX_GOAL = 8;
const SFX_STAR = 16;
const SFX_WHISTLE = 32;
const SFX_BOUNCE = 64;
const SFX_WIN = 128;
const SFX_LOSE = 256;
const SFX_PICKUP = 512;
const SFX_BEEP = 1024;
const HUD_U32_COUNT = 12;
const HUD_BYTES = HUD_U32_COUNT * 4;

function formatTimer(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

class ArenaAudio {
  ctx;
  master;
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
    this.ctx = ctx;
    this.master = master;
  }
  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.24, this.ctx.currentTime, 0.02);
    }
  }
  isMuted() {
    return this.muted;
  }
  trigger(flags) {
    if (!this.ctx || !this.master || this.muted || flags === 0) return;
    const now = this.ctx.currentTime;
    if (flags & SFX_KICK) this.sweep(280, 90, 0.09, "square", 0.22, now);
    if (flags & SFX_PASS) this.tone(520, 0.07, "triangle", 0.18, now);
    if (flags & SFX_TACKLE) {
      this.sweep(180, 48, 0.14, "sawtooth", 0.28, now);
      this.noise(0.1, 900, 0.22, now);
    }
    if (flags & SFX_GOAL) {
      this.tone(523.25, 0.1, "square", 0.22, now);
      this.tone(659.25, 0.1, "square", 0.22, now + 0.1);
      this.tone(783.99, 0.18, "square", 0.26, now + 0.2);
    }
    if (flags & SFX_STAR) {
      this.tone(880, 0.06, "square", 0.18, now);
      this.tone(1174.7, 0.1, "square", 0.2, now + 0.06);
    }
    if (flags & SFX_WHISTLE) this.tone(1480, 0.16, "square", 0.2, now);
    if (flags & SFX_BOUNCE) this.tone(210, 0.05, "triangle", 0.14, now);
    if (flags & SFX_WIN) {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, idx) => this.tone(f, 0.12, "square", 0.22, now + idx * 0.1));
    }
    if (flags & SFX_LOSE) this.sweep(320, 70, 0.4, "sawtooth", 0.24, now);
    if (flags & SFX_PICKUP) this.tone(340, 0.04, "triangle", 0.12, now);
    if (flags & SFX_BEEP) this.tone(440, 0.12, "square", 0.22, now);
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
  noise(dur, freq, vol, at) {
    if (!this.ctx || !this.master) return;
    const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * dur, this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = freq;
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

async function bootSpeedball2() {
  if (activeSession) {
    activeSession.destroy();
    activeSession = void 0;
  }
  const rootNode = document.querySelector("[data-speedball2-root]");
  if (!(rootNode instanceof HTMLElement)) return;
  const root = rootNode;
  const canvasNode = root.querySelector("[data-sb2-canvas]");
  if (!(canvasNode instanceof HTMLCanvasElement)) return;
  const canvas = canvasNode;
  const ctxNode = canvas.getContext("2d", { alpha: false });
  if (!ctxNode) return;
  const ctx = ctxNode;
  const abort = new AbortController();
  const audio = new ArenaAudio();
  const keys = new Set();
  const touchState = { bits: 0 };
  let rafId = 0;
  let destroyed = false;
  setText(root, "[data-sb2-status]", "LOADING BLOOD WASM…");
  let exports;
  try {
    const res = await fetch("/games/speedball2/speedball2.wasm");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const bytes = await res.arrayBuffer();
    const instantiated = await WebAssembly.instantiate(bytes);
    exports = instantiated.instance.exports;
    if (exports.__wasm_call_ctors) exports.__wasm_call_ctors();
  } catch {
    setText(root, "[data-sb2-status]", "FAILED TO LOAD WASM");
    return;
  }
  if (destroyed) return;
  const width = exports.sb2_width() >>> 0;
  const height = exports.sb2_height() >>> 0;
  canvas.width = width;
  canvas.height = height;
  const fbBytes = width * height * 4;
  const fbPtr = exports.blood_alloc(fbBytes, 16) >>> 0;
  const hudPtr = exports.blood_alloc(HUD_BYTES, 16) >>> 0;
  const handle = exports.sb2_create();
  if (!fbPtr || !hudPtr || handle === 0n) {
    setText(root, "[data-sb2-status]", "WASM ALLOC FAILED");
    return;
  }
  const imageData = ctx.createImageData(width, height);
  const overlay = root.querySelector("[data-sb2-overlay]");
  function restartMatch() {
    exports.sb2_restart(handle);
    if (overlay instanceof HTMLElement) overlay.classList.add("hidden");
  }
  const { signal } = abort;
  root.querySelectorAll("[data-sb2-restart]").forEach((btn) => {
    btn.addEventListener(
      "click",
      () => {
        audio.unlock();
        restartMatch();
      },
      { signal }
    );
  });
  const muteBtn = root.querySelector("[data-sb2-mute]");
  muteBtn?.addEventListener(
    "click",
    () => {
      audio.unlock();
      audio.setMuted(!audio.isMuted());
      muteBtn.textContent = audio.isMuted() ? "sound: off" : "sound: on";
    },
    { signal }
  );
  const fsBtn = root.querySelector("[data-sb2-fs]");
  const stage = root.querySelector("[data-sb2-stage]");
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
  const preventKeys = new Set([
    "ArrowUp",
    "ArrowDown",
    "ArrowLeft",
    "ArrowRight",
    "Space",
    "Tab"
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
      if (preventKeys.has(e.code)) e.preventDefault();
      audio.unlock();
      keys.add(e.code);
      if (!e.repeat) {
        if (e.code === "KeyR") restartMatch();
        else if (e.code === "KeyM" && muteBtn) muteBtn.click();
        else if (e.code === "KeyF" && fsBtn) {
          if (document.fullscreenElement) fsExitByKeyF = true;
          fsBtn.click();
        }
      }
    },
    { signal }
  );
  window.addEventListener("keyup", (e) => keys.delete(e.code), { signal });
  window.addEventListener(
    "blur",
    () => {
      keys.clear();
      touchState.bits = 0;
    },
    { signal }
  );
  function readInput() {
    let bits = touchState.bits;
    if (keys.has("ArrowUp") || keys.has("KeyW")) bits |= INPUT_UP;
    if (keys.has("ArrowDown") || keys.has("KeyS")) bits |= INPUT_DOWN;
    if (keys.has("ArrowLeft") || keys.has("KeyA")) bits |= INPUT_LEFT;
    if (keys.has("ArrowRight") || keys.has("KeyD")) bits |= INPUT_RIGHT;
    if (keys.has("Space") || keys.has("KeyZ") || keys.has("KeyX")) bits |= INPUT_ACTION;
    if (keys.has("KeyC") || keys.has("Tab") || keys.has("ShiftLeft")) bits |= INPUT_SWITCH;
    return bits;
  }
  let lastTs = performance.now();
  document.body.classList.add("is-playing");
  window.focus();
  let overShown = false;
  function frame(ts) {
    if (destroyed) return;
    const dt = Math.min(0.05, Math.max(1e-3, (ts - lastTs) / 1e3));
    lastTs = ts;
    exports.sb2_step(handle, dt, readInput(), hudPtr);
    exports.sb2_render(handle, fbPtr, fbBytes);
    const fbView = new Uint8ClampedArray(exports.memory.buffer, fbPtr, fbBytes);
    imageData.data.set(fbView);
    ctx.putImageData(imageData, 0, 0);
    const hud = new Uint32Array(exports.memory.buffer, hudPtr, HUD_U32_COUNT);
    const phase = hud[0] ?? 0;
    const score = hud[1] ?? 0;
    const scoreAway = hud[2] ?? 0;
    const timer = hud[3] ?? 0;
    const sfxFlags = hud[6] ?? 0;
    const winner = hud[7] ?? 0;
    const countdown = hud[8] ?? 0;
    audio.trigger(sfxFlags);
    const status =
      phase === PHASE_OVER
        ? winner === 1
          ? "YOU WIN"
          : winner === 2
            ? "YOU LOSE"
            : "DRAW"
        : phase === PHASE_GOAL
          ? "GOAL"
          : phase === PHASE_KICKOFF
            ? countdown > 0
              ? `KICKOFF ${countdown}`
              : "GO"
            : "PLAY";
    setText(root, "[data-sb2-score]", String(score));
    setText(root, "[data-sb2-away]", String(scoreAway));
    setText(root, "[data-sb2-timer]", formatTimer(timer));
    setText(root, "[data-sb2-status]", status);
    if (phase === PHASE_OVER && !overShown) {
      overShown = true;
      if (overlay instanceof HTMLElement) {
        const title = winner === 1 ? "YOU WIN" : winner === 2 ? "YOU LOSE" : "DRAW";
        setText(root, "[data-sb2-overlay-title]", title);
        setText(root, "[data-sb2-overlay-sub]", `HOME ${score}  ·  AWAY ${scoreAway}  ·  rematch [r]`);
        document.body.classList.remove("is-playing");
        overlay.classList.remove("hidden");
      }
    } else if (phase !== PHASE_OVER) {
      if (overShown) document.body.classList.add("is-playing");
      overShown = false;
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
        exports.sb2_destroy(handle);
      } catch {}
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
  if (d.action === "restart") document.querySelector("[data-sb2-restart]")?.click();
  else if (d.action === "mute") document.querySelector("[data-sb2-mute]")?.click();
  else if (d.action === "crt") document.body.classList.toggle("crt-on", !!d.value);
});
void bootSpeedball2();
