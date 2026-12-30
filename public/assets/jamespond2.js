const INPUT_LEFT = 1;
const INPUT_RIGHT = 2;
const INPUT_JUMP = 4;
const INPUT_FIRE = 8;
const INPUT_UP = 16;
const INPUT_DOWN = 32;
const PHASE_INTRO = 0;
const PHASE_PLAYING = 1;
const PHASE_CLEAR = 2;
const PHASE_GAME_OVER = 3;
const PHASE_WIN = 4;
const SFX_JUMP = 1;
const SFX_STRETCH = 2;
const SFX_COIN = 4;
const SFX_STOMP = 8;
const SFX_HURT = 16;
const SFX_DIE = 32;
const SFX_EXIT = 64;
const SFX_WIN = 128;
const SFX_GRAB = 256;
const SFX_LAND = 512;
const HUD_U32_COUNT = 16;
const HUD_BYTES = HUD_U32_COUNT * 4;
const STAGE_NAMES = ["Dockworks", "Frosthold", "Foundry"];

class StretchAudio {
  ctx;
  master;
  muted = false;
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") void this.ctx.resume();
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const master = ctx.createGain();
    master.gain.value = this.muted ? 0 : 0.22;
    master.connect(ctx.destination);
    this.ctx = ctx;
    this.master = master;
  }
  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.22, this.ctx.currentTime, 0.02);
    }
  }
  isMuted() {
    return this.muted;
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
  trigger(flags) {
    if (!this.ctx || !this.master || this.muted || flags === 0) return;
    const now = this.ctx.currentTime;
    if (flags & SFX_JUMP) this.sweep(280, 520, 0.09, "square", 0.16, now);
    if (flags & SFX_STRETCH) this.sweep(180, 340, 0.12, "triangle", 0.14, now);
    if (flags & SFX_COIN) {
      this.tone(988, 0.06, "square", 0.16, now);
      this.tone(1318, 0.1, "square", 0.16, now + 0.05);
    }
    if (flags & SFX_STOMP) this.sweep(420, 90, 0.12, "sawtooth", 0.18, now);
    if (flags & SFX_HURT) this.sweep(220, 70, 0.16, "square", 0.18, now);
    if (flags & SFX_DIE) this.sweep(300, 40, 0.35, "sawtooth", 0.22, now);
    if (flags & SFX_EXIT) {
      this.tone(523, 0.08, "square", 0.16, now);
      this.tone(659, 0.08, "square", 0.16, now + 0.08);
      this.tone(784, 0.14, "square", 0.18, now + 0.16);
    }
    if (flags & SFX_WIN) {
      [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.12, "triangle", 0.18, now + i * 0.09));
    }
    if (flags & SFX_GRAB) this.tone(640, 0.08, "triangle", 0.16, now);
    if (flags & SFX_LAND) this.tone(140, 0.05, "square", 0.1, now);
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

async function bootJamesPond2() {
  if (activeSession) {
    activeSession.destroy();
    activeSession = void 0;
  }
  const rootNode = document.querySelector("[data-jamespond2-root]");
  if (!(rootNode instanceof HTMLElement)) return;
  const root = rootNode;
  const canvasNode = root.querySelector("[data-jp2-canvas]");
  if (!(canvasNode instanceof HTMLCanvasElement)) return;
  const canvas = canvasNode;
  const ctxNode = canvas.getContext("2d", { alpha: false });
  if (!ctxNode) return;
  const ctx = ctxNode;
  const abort = new AbortController();
  const audio = new StretchAudio();
  const keys = new Set();
  const touchState = { bits: 0 };
  let rafId = 0;
  let destroyed = false;
  setText(root, "[data-jp2-status]", "LOADING BLOOD WASM…");
  let exports;
  try {
    const res = await fetch("/games/jamespond2/jamespond2.wasm");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const bytes = await res.arrayBuffer();
    const instantiated = await WebAssembly.instantiate(bytes);
    exports = instantiated.instance.exports;
    if (exports.__wasm_call_ctors) exports.__wasm_call_ctors();
  } catch {
    setText(root, "[data-jp2-status]", "FAILED TO LOAD WASM");
    return;
  }
  if (destroyed) return;
  const width = exports.jp2_width() >>> 0;
  const height = exports.jp2_height() >>> 0;
  canvas.width = width;
  canvas.height = height;
  const fbBytes = width * height * 4;
  const fbPtr = exports.blood_alloc(fbBytes, 16) >>> 0;
  const hudPtr = exports.blood_alloc(HUD_BYTES, 16) >>> 0;
  const handle = exports.jp2_create();
  if (!fbPtr || !hudPtr || handle === 0n) {
    setText(root, "[data-jp2-status]", "WASM ALLOC FAILED");
    return;
  }
  const imageData = ctx.createImageData(width, height);
  const overlay = root.querySelector("[data-jp2-overlay]");

  function restartGame() {
    exports.jp2_restart(handle);
    if (overlay instanceof HTMLElement) overlay.classList.add("hidden");
  }
  function nextStage() {
    audio.unlock();
    exports.jp2_next(handle);
  }

  const { signal } = abort;
  root.querySelectorAll("[data-jp2-restart]").forEach((btn) => {
    btn.addEventListener("click", () => {
      audio.unlock();
      restartGame();
    }, { signal });
  });
  root.querySelectorAll("[data-jp2-next]").forEach((btn) => {
    btn.addEventListener("click", nextStage, { signal });
  });
  const muteBtn = root.querySelector("[data-jp2-mute]");
  muteBtn?.addEventListener("click", () => {
    audio.unlock();
    audio.setMuted(!audio.isMuted());
    muteBtn.textContent = audio.isMuted() ? "sound: off" : "sound: on";
  }, { signal });
  const fsBtn = root.querySelector("[data-jp2-fs]");
  const stage = root.querySelector("[data-jp2-stage]");
  fsBtn?.addEventListener("click", () => {
    audio.unlock();
    if (!stage) return;
    if (document.fullscreenElement) void document.exitFullscreen();
    else void stage.requestFullscreen();
  }, { signal });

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

  const preventKeys = new Set(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"]);
  let wasFullscreen = false;
  let fsExitByKeyF = false;
  function quitGame() {
    document.body.classList.remove("is-playing");
    if (document.fullscreenElement) document.exitFullscreen?.().catch?.(() => {});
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
  document.addEventListener("fullscreenchange", () => {
    const isFs = !!document.fullscreenElement;
    if (wasFullscreen && !isFs && !fsExitByKeyF) quitGame();
    wasFullscreen = isFs;
    fsExitByKeyF = false;
  }, { signal });
  window.addEventListener("keydown", (e) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    if (e.code === "Escape" && !e.repeat) {
      e.preventDefault();
      quitGame();
      return;
    }
    if (preventKeys.has(e.code)) e.preventDefault();
    audio.unlock();
    keys.add(e.code);
    if (!e.repeat) {
      if (e.code === "Enter" || e.code === "KeyN") nextStage();
      else if (e.code === "KeyR") restartGame();
      else if (e.code === "KeyM" && muteBtn) muteBtn.click();
      else if (e.code === "KeyF" && fsBtn) {
        if (document.fullscreenElement) fsExitByKeyF = true;
        fsBtn.click();
      }
    }
  }, { signal });
  window.addEventListener("keyup", (e) => {
    keys.delete(e.code);
  }, { signal });
  window.addEventListener("blur", () => {
    keys.clear();
    touchState.bits = 0;
  }, { signal });

  function readInput() {
    let bits = touchState.bits;
    if (keys.has("ArrowLeft") || keys.has("KeyA")) bits |= INPUT_LEFT;
    if (keys.has("ArrowRight") || keys.has("KeyD")) bits |= INPUT_RIGHT;
    if (keys.has("ArrowUp") || keys.has("KeyW")) bits |= INPUT_UP;
    if (keys.has("ArrowDown") || keys.has("KeyS")) bits |= INPUT_DOWN;
    if (keys.has("Space") || keys.has("KeyZ")) bits |= INPUT_JUMP;
    if (keys.has("KeyX") || keys.has("ShiftLeft") || keys.has("ShiftRight")) bits |= INPUT_FIRE;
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
    exports.jp2_step(handle, dt, readInput(), hudPtr);
    exports.jp2_render(handle, fbPtr, fbBytes);
    const fbView = new Uint8ClampedArray(exports.memory.buffer, fbPtr, fbBytes);
    imageData.data.set(fbView);
    ctx.putImageData(imageData, 0, 0);
    const hud = new Uint32Array(exports.memory.buffer, hudPtr, HUD_U32_COUNT);
    const phase = hud[0] ?? 0;
    const score = hud[1] ?? 0;
    const highScore = hud[2] ?? 0;
    const stageNo = hud[3] ?? 1;
    const lives = hud[4] ?? 0;
    const energy = hud[5] ?? 0;
    const coins = hud[6] ?? 0;
    const stretch = hud[7] ?? 0;
    const sfxFlags = hud[8] ?? 0;
    audio.trigger(sfxFlags);
    const stageName = STAGE_NAMES[(stageNo - 1) % 3] ?? "Dockworks";
    const status = phase === PHASE_GAME_OVER
      ? "GAME OVER"
      : phase === PHASE_WIN
        ? "ALL STAGES CLEAR"
        : phase === PHASE_CLEAR
          ? "STAGE CLEAR"
          : phase === PHASE_INTRO
            ? `STAGE ${stageNo} · ${stageName}`
            : `${stageName} · STRETCH ${stretch}%`;
    setText(root, "[data-jp2-score]", String(score).padStart(6, "0"));
    setText(root, "[data-jp2-stage-no]", String(stageNo));
    setText(root, "[data-jp2-lives]", String(lives));
    setText(root, "[data-jp2-energy]", String(energy));
    setText(root, "[data-jp2-status]", status);

    const ended = phase === PHASE_GAME_OVER || phase === PHASE_WIN;
    if (ended && !overlayShown) {
      overlayShown = true;
      if (overlay instanceof HTMLElement) {
        setText(root, "[data-jp2-overlay-title]", phase === PHASE_WIN ? "YOU WIN" : "GAME OVER");
        setText(root, "[data-jp2-overlay-sub]", `Score ${score} · Hi ${highScore} · Coins ${coins}`);
        overlay.classList.remove("hidden");
      }
    } else if (!ended) {
      overlayShown = false;
      if (overlay instanceof HTMLElement) overlay.classList.add("hidden");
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
        exports.jp2_destroy(handle);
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
  if (d.action === "restart") document.querySelector("[data-jp2-restart]")?.click();
  else if (d.action === "mute") document.querySelector("[data-jp2-mute]")?.click();
  else if (d.action === "crt") document.body.classList.toggle("crt-on", !!d.value);
});
void bootJamesPond2();
