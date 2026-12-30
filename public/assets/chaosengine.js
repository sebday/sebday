const INPUT_LEFT = 1;
const INPUT_RIGHT = 2;
const INPUT_FIRE = 4;
const INPUT_SPECIAL = 8;
const INPUT_UP = 16;
const INPUT_DOWN = 32;
const INPUT_AIM_LEFT = 64;
const INPUT_AIM_RIGHT = 128;
const INPUT_AIM_UP = 256;
const INPUT_AIM_DOWN = 512;
const INPUT_PARTNER = 1024;
const INPUT_NEXT = 2048;
const PHASE_INTRO = 0;
const PHASE_PLAYING = 1;
const PHASE_WORLD_CLEAR = 2;
const PHASE_GAME_OVER = 3;
const PHASE_VICTORY = 4;
const SFX_SHOT = 1;
const SFX_HIT = 2;
const SFX_EXPLODE = 4;
const SFX_PICKUP = 8;
const SFX_NODE = 16;
const SFX_KEY = 32;
const SFX_DOOR = 64;
const SFX_SPECIAL = 128;
const SFX_HURT = 256;
const SFX_WIN = 512;
const SFX_LOSE = 1024;
const SFX_SPAWN = 2048;
const HUD_U32_COUNT = 18;
const HUD_BYTES = HUD_U32_COUNT * 4;
const WORLD_NAMES = ["Brass Foundry", "Clockwork Vault", "Engine Core"];
const WEAPON_LABELS = { 1: "RIVET", 2: "TWIN", 3: "SPREAD" };

class ChaosEngineAudio {
  ctx;
  master;
  noiseBuf;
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
    const noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const ch = noiseBuf.getChannelData(0);
    for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
    this.ctx = ctx;
    this.master = master;
    this.noiseBuf = noiseBuf;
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
  trigger(flags) {
    if (!this.ctx || !this.master || this.muted || flags === 0) return;
    const now = this.ctx.currentTime;
    if (flags & SFX_SHOT) this.sweep(980, 240, 0.06, "square", 0.14, now);
    if (flags & SFX_HIT) this.tone(420, 0.05, "square", 0.12, now);
    if (flags & SFX_EXPLODE) {
      this.noise(0.22, 700, "lowpass", 0.28, now);
      this.sweep(220, 48, 0.2, "sawtooth", 0.18, now);
    }
    if (flags & SFX_PICKUP) {
      this.tone(880, 0.05, "triangle", 0.16, now);
      this.tone(1320, 0.08, "square", 0.14, now + 0.05);
    }
    if (flags & SFX_NODE) {
      this.tone(523.25, 0.07, "square", 0.16, now);
      this.tone(784, 0.12, "triangle", 0.18, now + 0.07);
    }
    if (flags & SFX_KEY) {
      this.tone(1174, 0.06, "square", 0.16, now);
      this.tone(1568, 0.1, "square", 0.14, now + 0.06);
    }
    if (flags & SFX_DOOR) this.sweep(180, 90, 0.16, "sawtooth", 0.16, now);
    if (flags & SFX_SPECIAL) {
      this.noise(0.28, 900, "bandpass", 0.26, now);
      this.sweep(320, 80, 0.26, "triangle", 0.2, now);
    }
    if (flags & SFX_HURT) this.sweep(280, 70, 0.16, "sawtooth", 0.2, now);
    if (flags & SFX_WIN) {
      [392, 523.25, 659.25, 784].forEach((f, i) => this.tone(f, 0.1, "square", 0.18, now + i * 0.08));
    }
    if (flags & SFX_LOSE) this.sweep(240, 50, 0.4, "sawtooth", 0.22, now);
    if (flags & SFX_SPAWN) this.tone(160, 0.05, "square", 0.08, now);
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

async function bootChaosEngine() {
  if (activeSession) {
    activeSession.destroy();
    activeSession = void 0;
  }
  const rootNode = document.querySelector("[data-chaosengine-root]");
  if (!(rootNode instanceof HTMLElement)) return;
  const root = rootNode;
  const canvasNode = root.querySelector("[data-ce-canvas]");
  if (!(canvasNode instanceof HTMLCanvasElement)) return;
  const canvas = canvasNode;
  const ctxNode = canvas.getContext("2d", { alpha: false });
  if (!ctxNode) return;
  const ctx = ctxNode;
  const abort = new AbortController();
  const audio = new ChaosEngineAudio();
  const keys = new Set();
  const touchState = { bits: 0 };
  let rafId = 0;
  let destroyed = false;
  setText(root, "[data-ce-status]", "LOADING BLOOD WASM…");
  let exports;
  try {
    const res = await fetch("/games/chaosengine/chaosengine.wasm");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const bytes = await res.arrayBuffer();
    const instantiated = await WebAssembly.instantiate(bytes);
    exports = instantiated.instance.exports;
    if (exports.__wasm_call_ctors) exports.__wasm_call_ctors();
  } catch {
    setText(root, "[data-ce-status]", "FAILED TO LOAD WASM");
    return;
  }
  if (destroyed) return;
  const width = exports.ce_width() >>> 0;
  const height = exports.ce_height() >>> 0;
  canvas.width = width;
  canvas.height = height;
  const fbBytes = width * height * 4;
  const fbPtr = exports.blood_alloc(fbBytes, 16) >>> 0;
  const hudPtr = exports.blood_alloc(HUD_BYTES, 16) >>> 0;
  const handle = exports.ce_create();
  if (!fbPtr || !hudPtr || handle === 0n) {
    setText(root, "[data-ce-status]", "WASM ALLOC FAILED");
    return;
  }
  const imageData = ctx.createImageData(width, height);
  const overlay = root.querySelector("[data-ce-overlay]");
  function restartGame() {
    exports.ce_restart(handle);
    if (overlay instanceof HTMLElement) overlay.classList.add("hidden");
  }
  function pulseNext() {
    keys.add("KeyN");
    setTimeout(() => keys.delete("KeyN"), 80);
  }
  const { signal } = abort;
  root.querySelectorAll("[data-ce-restart]").forEach((btn) => {
    btn.addEventListener("click", () => {
      audio.unlock();
      restartGame();
    }, { signal });
  });
  root.querySelectorAll("[data-ce-next]").forEach((btn) => {
    btn.addEventListener("click", () => {
      audio.unlock();
      pulseNext();
    }, { signal });
  });
  const muteBtn = root.querySelector("[data-ce-mute]");
  muteBtn?.addEventListener("click", () => {
    audio.unlock();
    audio.setMuted(!audio.isMuted());
    muteBtn.textContent = audio.isMuted() ? "sound: off" : "sound: on";
  }, { signal });
  const fsBtn = root.querySelector("[data-ce-fs]");
  const stage = root.querySelector("[data-ce-stage]");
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
      if (e.code === "KeyR") restartGame();
      else if (e.code === "KeyM" && muteBtn) muteBtn.click();
      else if (e.code === "KeyF" && fsBtn) {
        if (document.fullscreenElement) fsExitByKeyF = true;
        fsBtn.click();
      }
    }
  }, { signal });
  window.addEventListener("keyup", (e) => keys.delete(e.code), { signal });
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
    if (keys.has("KeyJ")) bits |= INPUT_AIM_LEFT;
    if (keys.has("KeyL")) bits |= INPUT_AIM_RIGHT;
    if (keys.has("KeyI")) bits |= INPUT_AIM_UP;
    if (keys.has("KeyK")) bits |= INPUT_AIM_DOWN;
    if (keys.has("Space") || keys.has("KeyZ")) bits |= INPUT_FIRE;
    if (keys.has("KeyX") || keys.has("ShiftLeft") || keys.has("ShiftRight")) bits |= INPUT_SPECIAL;
    if (keys.has("KeyP")) bits |= INPUT_PARTNER;
    if (keys.has("KeyN") || keys.has("Enter")) bits |= INPUT_NEXT;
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
    exports.ce_step(handle, dt, readInput(), hudPtr);
    exports.ce_render(handle, fbPtr, fbBytes);
    const fbView = new Uint8ClampedArray(exports.memory.buffer, fbPtr, fbBytes);
    imageData.data.set(fbView);
    ctx.putImageData(imageData, 0, 0);
    const hud = new Uint32Array(exports.memory.buffer, hudPtr, HUD_U32_COUNT);
    const phase = hud[0] ?? 0;
    const score = hud[1] ?? 0;
    const highScore = hud[2] ?? 0;
    const world = hud[3] ?? 1;
    const gold = hud[4] ?? 0;
    const lives = hud[5] ?? 0;
    const hp = hud[6] ?? 0;
    const maxHp = hud[7] ?? 8;
    const keyCount = hud[8] ?? 0;
    const nodesLeft = hud[9] ?? 0;
    const nodesTotal = hud[10] ?? 0;
    const weaponTier = hud[11] ?? 1;
    const specialReady = (hud[12] ?? 0) !== 0;
    const partnerOn = (hud[13] ?? 0) !== 0;
    const enemiesLeft = hud[14] ?? 0;
    const sfxFlags = hud[15] ?? 0;
    const exitOpen = (hud[16] ?? 0) !== 0;
    audio.trigger(sfxFlags);
    const worldName = WORLD_NAMES[world - 1] ?? `World ${world}`;
    const status = phase === PHASE_GAME_OVER ? "GAME OVER"
      : phase === PHASE_VICTORY ? "ENGINE STOPPED"
      : phase === PHASE_WORLD_CLEAR ? "WORLD CLEAR"
      : phase === PHASE_INTRO ? worldName.toUpperCase()
      : exitOpen ? "EXIT OPEN"
      : `NODES ${nodesLeft}/${nodesTotal} · FOES ${enemiesLeft}`;
    setText(root, "[data-ce-score]", String(score).padStart(6, "0"));
    setText(root, "[data-ce-gold]", String(gold));
    setText(root, "[data-ce-hp]", `${hp}/${maxHp}`);
    setText(root, "[data-ce-lives]", String(lives));
    setText(root, "[data-ce-nodes]", `${nodesLeft}/${nodesTotal}`);
    setText(root, "[data-ce-keys]", String(keyCount));
    setText(root, "[data-ce-weapon]", WEAPON_LABELS[weaponTier] ?? "RIVET");
    setText(root, "[data-ce-world]", worldName);
    setText(root, "[data-ce-status]", `${status}${partnerOn ? " · AID" : ""}${specialReady ? " · SPEC" : ""} · HI ${highScore}`);
    const endPhase = phase === PHASE_GAME_OVER || phase === PHASE_VICTORY || phase === PHASE_WORLD_CLEAR;
    if (endPhase && !overlayShown) {
      overlayShown = true;
      if (overlay instanceof HTMLElement) {
        setText(root, "[data-ce-overlay-title]", phase === PHASE_GAME_OVER ? "GAME OVER" : phase === PHASE_VICTORY ? "VICTORY" : "WORLD CLEAR");
        setText(root, "[data-ce-overlay-sub]", `Score ${score.toLocaleString()} · ${worldName} · Hi ${highScore.toLocaleString()}`);
        overlay.classList.remove("hidden");
      }
    } else if (!endPhase) {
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
        exports.ce_destroy(handle);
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
  if (d.action === "restart") document.querySelector("[data-ce-restart]")?.click();
  else if (d.action === "mute") document.querySelector("[data-ce-mute]")?.click();
  else if (d.action === "crt") document.body.classList.toggle("crt-on", !!d.value);
});
void bootChaosEngine();
