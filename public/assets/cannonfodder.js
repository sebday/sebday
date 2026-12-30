const INPUT_UP = 1;
const INPUT_DOWN = 2;
const INPUT_LEFT = 4;
const INPUT_RIGHT = 8;
const INPUT_FIRE = 16;
const INPUT_GRENADE = 32;
const INPUT_ROCKET = 64;
const INPUT_SELECT_ALL = 128;
const INPUT_CONFIRM = 256;
const BTN_LEFT = 1;
const BTN_RIGHT = 2;
const PHASE_BRIEFING = 0;
const PHASE_PLAYING = 1;
const PHASE_RECRUIT = 2;
const PHASE_GAME_OVER = 3;
const PHASE_VICTORY = 4;
const SFX_FIRE = 1;
const SFX_HIT = 2;
const SFX_EXPLODE = 4;
const SFX_GRENADE = 8;
const SFX_ROCKET = 16;
const SFX_DIE = 32;
const SFX_WIN = 64;
const SFX_LOSE = 128;
const SFX_ORDER = 256;
const SFX_RECRUIT = 512;
const HUD_U32_COUNT = 14;
const HUD_BYTES = HUD_U32_COUNT * 4;

class CannonAudio {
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
    if (flags & SFX_FIRE) this.sweep(980, 240, 0.05, "square", 0.12, now);
    if (flags & SFX_HIT) this.tone(180, 0.06, "triangle", 0.16, now);
    if (flags & SFX_EXPLODE) {
      this.noise(0.38, 420, "lowpass", 0.42, now);
      this.sweep(180, 36, 0.34, "sawtooth", 0.28, now);
    }
    if (flags & SFX_GRENADE) this.sweep(320, 140, 0.12, "triangle", 0.18, now);
    if (flags & SFX_ROCKET) this.sweep(220, 640, 0.16, "sawtooth", 0.2, now);
    if (flags & SFX_DIE) this.sweep(260, 50, 0.18, "square", 0.2, now);
    if (flags & SFX_WIN) {
      this.tone(523.25, 0.1, "square", 0.2, now);
      this.tone(659.25, 0.1, "square", 0.2, now + 0.1);
      this.tone(783.99, 0.18, "square", 0.22, now + 0.2);
    }
    if (flags & SFX_LOSE) this.sweep(200, 40, 0.4, "sawtooth", 0.24, now);
    if (flags & SFX_ORDER) this.tone(640, 0.05, "square", 0.12, now);
    if (flags & SFX_RECRUIT) {
      this.tone(440, 0.07, "triangle", 0.18, now);
      this.tone(660, 0.1, "triangle", 0.18, now + 0.07);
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

async function bootCannonfodder() {
  if (activeSession) {
    activeSession.destroy();
    activeSession = void 0;
  }
  const rootNode = document.querySelector("[data-cannonfodder-root]");
  if (!(rootNode instanceof HTMLElement)) return;
  const root = rootNode;
  const canvasNode = root.querySelector("[data-cf-canvas]");
  if (!(canvasNode instanceof HTMLCanvasElement)) return;
  const canvas = canvasNode;
  const ctxNode = canvas.getContext("2d", { alpha: false });
  if (!ctxNode) return;
  const ctx = ctxNode;
  const abort = new AbortController();
  const audio = new CannonAudio();
  const keys = new Set();
  const touchBits = { value: 0 };
  const pointer = { x: 240, y: 150, buttons: 0, hold: 0 };
  let rafId = 0;
  let destroyed = false;
  setText(root, "[data-cf-status]", "LOADING BLOOD WASM\u2026");
  let exports;
  try {
    const res = await fetch("/games/cannonfodder/cannonfodder.wasm");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const bytes = await res.arrayBuffer();
    const instantiated = await WebAssembly.instantiate(bytes);
    exports = instantiated.instance.exports;
    if (exports.__wasm_call_ctors) exports.__wasm_call_ctors();
  } catch {
    setText(root, "[data-cf-status]", "FAILED TO LOAD WASM");
    return;
  }
  if (destroyed) return;
  const width = exports.cf_width() >>> 0;
  const height = exports.cf_height() >>> 0;
  canvas.width = width;
  canvas.height = height;
  const fbBytes = width * height * 4;
  const fbPtr = exports.blood_alloc(fbBytes, 16) >>> 0;
  const hudPtr = exports.blood_alloc(HUD_BYTES, 16) >>> 0;
  const handle = exports.cf_create();
  if (!fbPtr || !hudPtr || handle === 0n) {
    setText(root, "[data-cf-status]", "WASM ALLOC FAILED");
    return;
  }
  const imageData = ctx.createImageData(width, height);
  const { signal } = abort;

  function canvasPos(e) {
    const rect = canvas.getBoundingClientRect();
    const x = Math.floor(((e.clientX - rect.left) * canvas.width) / Math.max(1, rect.width));
    const y = Math.floor(((e.clientY - rect.top) * canvas.height) / Math.max(1, rect.height));
    return {
      x: Math.max(0, Math.min(canvas.width - 1, x)),
      y: Math.max(0, Math.min(canvas.height - 1, y))
    };
  }
  function sendPointer() {
    exports.cf_pointer(handle, pointer.x, pointer.y, pointer.buttons);
  }
  function restartGame() {
    exports.cf_restart(handle);
  }

  canvas.addEventListener("contextmenu", (e) => e.preventDefault(), { signal });
  canvas.addEventListener(
    "pointermove",
    (e) => {
      const p = canvasPos(e);
      pointer.x = p.x;
      pointer.y = p.y;
    },
    { signal }
  );
  canvas.addEventListener(
    "pointerdown",
    (e) => {
      e.preventDefault();
      audio.unlock();
      canvas.setPointerCapture?.(e.pointerId);
      const p = canvasPos(e);
      pointer.x = p.x;
      pointer.y = p.y;
      if (e.button === 2) {
        pointer.buttons |= BTN_RIGHT;
        pointer.hold |= BTN_RIGHT;
      } else {
        pointer.buttons |= BTN_LEFT;
        pointer.hold |= BTN_LEFT;
      }
      sendPointer();
    },
    { signal }
  );
  const releasePointer = (e) => {
    if (e.button === 2) pointer.buttons &= ~BTN_RIGHT;
    else pointer.buttons &= ~BTN_LEFT;
    sendPointer();
  };
  canvas.addEventListener("pointerup", releasePointer, { signal });
  canvas.addEventListener("pointercancel", releasePointer, { signal });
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

  const preventKeys = new Set([
    "ArrowUp",
    "ArrowDown",
    "ArrowLeft",
    "ArrowRight",
    "Space",
    "Tab"
  ]);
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
  window.addEventListener(
    "keydown",
    (e) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === "Escape" && !e.repeat) {
        e.preventDefault();
        quitGame();
        return;
      }
      if (preventKeys.has(e.code)) e.preventDefault();
      audio.unlock();
      keys.add(e.code);
      if (!e.repeat && e.code === "KeyR") restartGame();
      if (!e.repeat && e.code === "KeyM") audio.setMuted(!audio.isMuted());
    },
    { signal }
  );
  window.addEventListener("keyup", (e) => keys.delete(e.code), { signal });
  window.addEventListener(
    "blur",
    () => {
      keys.clear();
      pointer.buttons = 0;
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
    if (keys.has("KeyG")) bits |= INPUT_GRENADE;
    if (keys.has("KeyX") || keys.has("ShiftLeft") || keys.has("ShiftRight")) bits |= INPUT_ROCKET;
    if (keys.has("Tab") || keys.has("KeyQ")) bits |= INPUT_SELECT_ALL;
    if (keys.has("Enter") || keys.has("KeyN")) bits |= INPUT_CONFIRM;
    return bits;
  }

  setText(root, "[data-cf-status]", "READY");
  let lastTs = performance.now();
  document.body.classList.add("is-playing");
  window.focus();

  function frame(ts) {
    if (destroyed) return;
    const dt = Math.min(0.05, Math.max(1e-3, (ts - lastTs) / 1e3));
    lastTs = ts;
    pointer.buttons |= pointer.hold;
    sendPointer();
    exports.cf_step(handle, dt, readInput(), hudPtr);
    pointer.hold = 0;
    exports.cf_render(handle, fbPtr, fbBytes);
    const fbView = new Uint8ClampedArray(exports.memory.buffer, fbPtr, fbBytes);
    imageData.data.set(fbView);
    ctx.putImageData(imageData, 0, 0);
    const hud = new Uint32Array(exports.memory.buffer, hudPtr, HUD_U32_COUNT);
    const phase = hud[0] ?? 0;
    const mission = hud[1] ?? 1;
    const alive = hud[2] ?? 0;
    const ammo = hud[3] ?? 0;
    const grenades = hud[4] ?? 0;
    const rockets = hud[5] ?? 0;
    const enemies = hud[6] ?? 0;
    const buildings = hud[7] ?? 0;
    const score = hud[8] ?? 0;
    const sfxFlags = hud[9] ?? 0;
    const ready = (hud[10] ?? 0) !== 0;
    audio.trigger(sfxFlags);
    const status =
      phase === PHASE_GAME_OVER
        ? "SQUAD DOWN"
        : phase === PHASE_VICTORY
          ? `VICTORY  ${score}`
          : phase === PHASE_RECRUIT
            ? "MISSION CLEAR"
            : phase === PHASE_BRIEFING
              ? `MISSION ${mission}`
              : ready
                ? `EXIT OPEN  ALIVE ${alive}  AMMO ${ammo}  G ${grenades}  R ${rockets}`
                : `M${mission}  ALIVE ${alive}  AMMO ${ammo}  NADES ${grenades}  RKT ${rockets}  EN ${enemies}  BLD ${buildings}`;
    setText(root, "[data-cf-status]", status);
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
        exports.cf_destroy(handle);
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
  if (d.action === "restart") {
    document.querySelector("[data-cannonfodder-root]") && window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyR" }));
  } else if (d.action === "mute") {
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyM" }));
  } else if (d.action === "crt") document.body.classList.toggle("crt-on", !!d.value);
});
void bootCannonfodder();
