const INPUT_LEFT = 1;
const INPUT_RIGHT = 2;
const INPUT_FIRE = 4;
const INPUT_BOMB = 8;
const INPUT_UP = 16;
const INPUT_DOWN = 32;
const PHASE_INTRO = 0;
const PHASE_PLAYING = 1;
const PHASE_STAGE_CLEAR = 2;
const PHASE_GAME_OVER = 3;
const PHASE_VICTORY = 4;
const SFX_COLLECT = 1;
const SFX_HURT = 2;
const SFX_BUBBLE = 4;
const SFX_AIR = 8;
const SFX_STAGE = 16;
const SFX_DIE = 32;
const SFX_EXIT = 64;
const SFX_STUN = 128;
const SFX_KEY = 256;
const SFX_WIN = 512;
const HUD_U32_COUNT = 16;
const HUD_BYTES = HUD_U32_COUNT * 4;
class PondAudio {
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
    master.gain.value = this.muted ? 0 : 0.22;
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
        muted ? 0 : 0.22,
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
    if (flags & SFX_COLLECT) {
      this.tone(740, 0.07, "square", 0.16, now);
      this.tone(988, 0.1, "square", 0.16, now + 0.05);
    }
    if (flags & SFX_HURT) {
      this.sweep(280, 70, 0.16, "sawtooth", 0.2, now);
    }
    if (flags & SFX_BUBBLE) {
      this.sweep(420, 880, 0.09, "sine", 0.14, now);
    }
    if (flags & SFX_AIR) {
      this.tone(620, 0.08, "triangle", 0.14, now);
      this.tone(930, 0.1, "triangle", 0.12, now + 0.05);
    }
    if (flags & SFX_STAGE) {
      this.tone(392, 0.08, "square", 0.16, now);
      this.tone(523, 0.12, "square", 0.16, now + 0.08);
    }
    if (flags & SFX_DIE) {
      this.noise(0.28, 500, "lowpass", 0.28, now);
      this.sweep(240, 40, 0.3, "square", 0.2, now);
    }
    if (flags & SFX_EXIT) {
      this.tone(523, 0.08, "triangle", 0.18, now);
      this.tone(659, 0.08, "triangle", 0.18, now + 0.07);
      this.tone(784, 0.14, "triangle", 0.2, now + 0.14);
    }
    if (flags & SFX_STUN) {
      this.sweep(900, 240, 0.12, "square", 0.14, now);
    }
    if (flags & SFX_KEY) {
      this.tone(880, 0.06, "square", 0.16, now);
      this.tone(1320, 0.12, "square", 0.16, now + 0.06);
    }
    if (flags & SFX_WIN) {
      const notes = [392, 523, 659, 784, 1046];
      notes.forEach((f, idx) => {
        this.tone(f, idx === 4 ? 0.22 : 0.08, "square", 0.18, now + idx * 0.08);
      });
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
async function bootJamesPond() {
  if (activeSession) {
    activeSession.destroy();
    activeSession = void 0;
  }
  const rootNode = document.querySelector("[data-jamespond-root]");
  if (!(rootNode instanceof HTMLElement)) return;
  const root = rootNode;
  const canvasNode = root.querySelector("[data-jp-canvas]");
  if (!(canvasNode instanceof HTMLCanvasElement)) return;
  const canvas = canvasNode;
  const ctxNode = canvas.getContext("2d", { alpha: false });
  if (!ctxNode) return;
  const ctx = ctxNode;
  const abort = new AbortController();
  const audio = new PondAudio();
  const keys = /* @__PURE__ */ new Set();
  const touchState = { bits: 0 };
  let rafId = 0;
  let destroyed = false;
  setText(root, "[data-jp-status]", "LOADING BLOOD WASM\u2026");
  let exports;
  try {
    const res = await fetch("/games/jamespond/jamespond.wasm");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const bytes = await res.arrayBuffer();
    const instantiated = await WebAssembly.instantiate(bytes);
    exports = instantiated.instance.exports;
    if (exports.__wasm_call_ctors) exports.__wasm_call_ctors();
  } catch {
    setText(root, "[data-jp-status]", "FAILED TO LOAD WASM");
    return;
  }
  if (destroyed) return;
  const width = exports.jp_width() >>> 0;
  const height = exports.jp_height() >>> 0;
  canvas.width = width;
  canvas.height = height;
  const fbBytes = width * height * 4;
  const fbPtr = exports.blood_alloc(fbBytes, 16) >>> 0;
  const hudPtr = exports.blood_alloc(HUD_BYTES, 16) >>> 0;
  const handle = exports.jp_create();
  if (!fbPtr || !hudPtr || handle === 0n) {
    setText(root, "[data-jp-status]", "WASM ALLOC FAILED");
    return;
  }
  const imageData = ctx.createImageData(width, height);
  const overlay = root.querySelector("[data-jp-overlay]");
  function restartGame() {
    exports.jp_restart(handle);
    if (overlay instanceof HTMLElement) {
      overlay.hidden = true;
      overlay.classList.add("hidden");
    }
  }
  const { signal } = abort;
  root.querySelectorAll("[data-jp-restart]").forEach((btn) => {
    btn.addEventListener(
      "click",
      () => {
        audio.unlock();
        restartGame();
      },
      { signal }
    );
  });
  const muteBtn = root.querySelector("[data-jp-mute]");
  muteBtn?.addEventListener(
    "click",
    () => {
      audio.unlock();
      audio.setMuted(!audio.isMuted());
      muteBtn.textContent = audio.isMuted() ? "sound: off" : "sound: on";
    },
    { signal }
  );
  const fsBtn = root.querySelector("[data-jp-fs]");
  const stage = root.querySelector("[data-jp-stage]");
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
  const preventKeys = /* @__PURE__ */ new Set([
    "ArrowUp",
    "ArrowDown",
    "ArrowLeft",
    "ArrowRight",
    "Space"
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
        else if (e.code === "KeyM" && muteBtn) muteBtn.click();
        else if (e.code === "KeyF" && fsBtn) {
          if (document.fullscreenElement) fsExitByKeyF = true;
          fsBtn.click();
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
    },
    { signal }
  );
  function readInput() {
    let bits = touchState.bits;
    if (keys.has("ArrowLeft") || keys.has("KeyA")) bits |= INPUT_LEFT;
    if (keys.has("ArrowRight") || keys.has("KeyD")) bits |= INPUT_RIGHT;
    if (keys.has("ArrowUp") || keys.has("KeyW")) bits |= INPUT_UP;
    if (keys.has("ArrowDown") || keys.has("KeyS")) bits |= INPUT_DOWN;
    if (keys.has("Space") || keys.has("KeyZ")) bits |= INPUT_FIRE;
    if (keys.has("KeyX") || keys.has("ShiftLeft") || keys.has("ShiftRight")) {
      bits |= INPUT_BOMB;
    }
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
    exports.jp_step(handle, dt, input, hudPtr);
    exports.jp_render(handle, fbPtr, fbBytes);
    const fbView = new Uint8ClampedArray(exports.memory.buffer, fbPtr, fbBytes);
    imageData.data.set(fbView);
    ctx.putImageData(imageData, 0, 0);
    const hud = new Uint32Array(exports.memory.buffer, hudPtr, HUD_U32_COUNT);
    const phase = hud[0] ?? 0;
    const score = hud[1] ?? 0;
    const highScore = hud[2] ?? 0;
    const stageNum = hud[3] ?? 1;
    const air = hud[4] ?? 0;
    const energy = hud[5] ?? 0;
    const lives = hud[6] ?? 0;
    const collected = hud[7] ?? 0;
    const quota = hud[8] ?? 0;
    const keysGot = hud[9] ?? 0;
    const keysNeed = hud[10] ?? 0;
    const sfxFlags = hud[11] ?? 0;
    const exitOpen = (hud[12] ?? 0) !== 0;
    audio.trigger(sfxFlags);
    const status = phase === PHASE_GAME_OVER ? "GAME OVER" : phase === PHASE_VICTORY ? "MISSION DONE" : phase === PHASE_STAGE_CLEAR ? "STAGE CLEAR" : phase === PHASE_INTRO ? `STAGE ${stageNum}` : exitOpen ? "EXIT OPEN" : `AIR ${air}`;
    setText(root, "[data-jp-score]", String(score).padStart(6, "0"));
    setText(root, "[data-jp-mission]", String(stageNum));
    setText(root, "[data-jp-air]", String(air));
    setText(root, "[data-jp-energy]", String(energy));
    setText(root, "[data-jp-items]", `${collected}/${quota}` + (keysNeed ? ` K${keysGot}/${keysNeed}` : ""));
    setText(root, "[data-jp-status]", status);
    const ended = phase === PHASE_GAME_OVER || phase === PHASE_VICTORY;
    if (ended && !overlayShown) {
      overlayShown = true;
      if (overlay instanceof HTMLElement) {
        setText(root, "[data-jp-overlay-title]", phase === PHASE_VICTORY ? "MISSION DONE" : "GAME OVER");
        setText(
          root,
          "[data-jp-overlay-sub]",
          `Score ${score.toLocaleString()} \xB7 Hi ${highScore.toLocaleString()} \xB7 Lives ${lives}`
        );
        overlay.hidden = false;
        overlay.classList.remove("hidden");
      }
    } else if (!ended) {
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
        exports.jp_destroy(handle);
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
  if (d.action === "restart") document.querySelector("[data-jp-restart]")?.click();
  else if (d.action === "mute") document.querySelector("[data-jp-mute]")?.click();
  else if (d.action === "crt") document.body.classList.toggle("crt-on", !!d.value);
});
void bootJamesPond();
