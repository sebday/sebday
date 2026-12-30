const INPUT_LEFT = 1;
const INPUT_RIGHT = 2;
const INPUT_UP = 4;
const INPUT_DOWN = 8;
const INPUT_PAUSE = 16;
const PHASE_PLAYING = 0;
const PHASE_PAUSED = 1;
const PHASE_WON = 2;
const PHASE_LOST = 3;
const SFX_PLACE = 1;
const SFX_CHOP = 2;
const SFX_BUILD = 4;
const SFX_CARRY = 8;
const SFX_TRAIN = 16;
const SFX_WIN = 32;
const SFX_LOSE = 64;
const SFX_DENY = 128;
const SFX_PAUSE = 256;
const HUD_U32_COUNT = 18;
const HUD_BYTES = HUD_U32_COUNT * 4;
const MAP_NAMES = ["Greenvale", "Rival Ridge"];
const BUILD_ROAD = 8;

class SettleAudio {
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
  trigger(flags) {
    if (!this.ctx || !this.master || this.muted || flags === 0) return;
    const now = this.ctx.currentTime;
    if (flags & SFX_PLACE) this.tone(420, 0.07, "triangle", 0.18, now);
    if (flags & SFX_CHOP) {
      this.tone(180, 0.06, "square", 0.16, now);
      this.tone(140, 0.08, "triangle", 0.14, now + 0.05);
    }
    if (flags & SFX_BUILD) {
      this.tone(523.25, 0.08, "square", 0.18, now);
      this.tone(659.25, 0.12, "square", 0.2, now + 0.08);
    }
    if (flags & SFX_CARRY) this.tone(660, 0.05, "triangle", 0.12, now);
    if (flags & SFX_TRAIN) {
      this.tone(392, 0.08, "square", 0.18, now);
      this.tone(523.25, 0.12, "square", 0.2, now + 0.08);
    }
    if (flags & SFX_WIN) {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, idx) => this.tone(f, 0.14, "square", 0.22, now + idx * 0.1));
    }
    if (flags & SFX_LOSE) this.sweep(280, 70, 0.4, "sawtooth", 0.24, now);
    if (flags & SFX_DENY) this.tone(140, 0.1, "sawtooth", 0.16, now);
    if (flags & SFX_PAUSE) this.tone(330, 0.08, "triangle", 0.16, now);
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

async function bootSettlers() {
  if (activeSession) {
    activeSession.destroy();
    activeSession = void 0;
  }
  const rootNode = document.querySelector("[data-settlers-root]");
  if (!(rootNode instanceof HTMLElement)) return;
  const root = rootNode;
  const canvasNode = root.querySelector("[data-set-canvas]");
  if (!(canvasNode instanceof HTMLCanvasElement)) return;
  const canvas = canvasNode;
  const ctxNode = canvas.getContext("2d", { alpha: false });
  if (!ctxNode) return;
  const ctx = ctxNode;
  const abort = new AbortController();
  const audio = new SettleAudio();
  const keys = /* @__PURE__ */ new Set();
  let mapId = 0;
  let rafId = 0;
  let destroyed = false;
  let pointerX = 0;
  let pointerY = 0;
  let pointerButtons = 0;
  let pausePulse = false;
  setText(root, "[data-set-status]", "LOADING BLOOD WASM…");
  let exports;
  try {
    const res = await fetch("/games/settlers/settlers.wasm");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const bytes = await res.arrayBuffer();
    const instantiated = await WebAssembly.instantiate(bytes);
    exports = instantiated.instance.exports;
    if (exports.__wasm_call_ctors) exports.__wasm_call_ctors();
  } catch {
    setText(root, "[data-set-status]", "FAILED TO LOAD WASM");
    return;
  }
  if (destroyed) return;
  const width = exports.set_width() >>> 0;
  const height = exports.set_height() >>> 0;
  canvas.width = width;
  canvas.height = height;
  const fbBytes = width * height * 4;
  const fbPtr = exports.blood_alloc(fbBytes, 16) >>> 0;
  const hudPtr = exports.blood_alloc(HUD_BYTES, 16) >>> 0;
  const handle = exports.set_create(mapId);
  if (!fbPtr || !hudPtr || handle === 0n) {
    setText(root, "[data-set-status]", "WASM ALLOC FAILED");
    return;
  }
  const imageData = ctx.createImageData(width, height);
  const overlay = root.querySelector("[data-set-overlay]");

  function canvasPos(e) {
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) * canvas.width) / Math.max(1, rect.width);
    const y = ((e.clientY - rect.top) * canvas.height) / Math.max(1, rect.height);
    return { x: x | 0, y: y | 0 };
  }
  function restartGame() {
    exports.set_restart(handle);
    if (overlay instanceof HTMLElement) overlay.classList.add("hidden");
  }
  function nextMap() {
    mapId = (mapId + 1) % MAP_NAMES.length;
    exports.set_map(handle, mapId);
    if (overlay instanceof HTMLElement) overlay.classList.add("hidden");
  }
  function selectBuild(kind) {
    audio.unlock();
    exports.set_build(handle, kind);
    root.querySelectorAll("[data-build]").forEach((btn) => {
      btn.classList.toggle("is-accent", Number(btn.dataset.build) === kind);
    });
  }

  const { signal } = abort;
  root.querySelectorAll("[data-set-restart]").forEach((btn) => {
    btn.addEventListener("click", () => {
      audio.unlock();
      restartGame();
    }, { signal });
  });
  root.querySelectorAll("[data-set-next]").forEach((btn) => {
    btn.addEventListener("click", () => {
      audio.unlock();
      nextMap();
    }, { signal });
  });
  root.querySelectorAll("[data-build]").forEach((btn) => {
    btn.addEventListener("click", () => {
      selectBuild(Number(btn.dataset.build) || BUILD_ROAD);
    }, { signal });
  });
  root.querySelector("[data-set-pause]")?.addEventListener("click", () => {
    audio.unlock();
    pausePulse = true;
  }, { signal });

  canvas.addEventListener("pointermove", (e) => {
    const p = canvasPos(e);
    pointerX = p.x;
    pointerY = p.y;
  }, { signal });
  canvas.addEventListener("pointerdown", (e) => {
    audio.unlock();
    canvas.setPointerCapture?.(e.pointerId);
    const p = canvasPos(e);
    pointerX = p.x;
    pointerY = p.y;
    if (e.button === 2) pointerButtons |= 2;
    else pointerButtons |= 1;
  }, { signal });
  canvas.addEventListener("pointerup", (e) => {
    if (e.button === 2) pointerButtons &= ~2;
    else pointerButtons &= ~1;
  }, { signal });
  canvas.addEventListener("pointerleave", () => {
    pointerButtons = 0;
  }, { signal });
  canvas.addEventListener("contextmenu", (e) => {
    e.preventDefault();
  }, { signal });

  const preventKeys = new Set([
    "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space",
    "KeyW", "KeyA", "KeyS", "KeyD"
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
      if (e.code === "Digit1") selectBuild(8);
      else if (e.code === "Digit2") selectBuild(2);
      else if (e.code === "Digit3") selectBuild(3);
      else if (e.code === "Digit4") selectBuild(4);
      else if (e.code === "Digit5") selectBuild(5);
      else if (e.code === "Digit6") selectBuild(6);
      else if (e.code === "Digit7") selectBuild(7);
      else if (e.code === "KeyP" || e.code === "Space") pausePulse = true;
      else if (e.code === "KeyR") restartGame();
      else if (e.code === "KeyN") nextMap();
      else if (e.code === "KeyM") audio.setMuted(!audio.isMuted());
      else if (e.code === "KeyF") {
        const stage = root.querySelector("[data-set-stage]");
        if (document.fullscreenElement) {
          fsExitByKeyF = true;
          void document.exitFullscreen();
        } else if (stage) {
          void stage.requestFullscreen();
        }
      }
    }
  }, { signal });
  window.addEventListener("keyup", (e) => {
    keys.delete(e.code);
  }, { signal });
  window.addEventListener("blur", () => {
    keys.clear();
    pointerButtons = 0;
  }, { signal });

  function readInput() {
    let bits = 0;
    if (keys.has("ArrowLeft") || keys.has("KeyA")) bits |= INPUT_LEFT;
    if (keys.has("ArrowRight") || keys.has("KeyD")) bits |= INPUT_RIGHT;
    if (keys.has("ArrowUp") || keys.has("KeyW")) bits |= INPUT_UP;
    if (keys.has("ArrowDown") || keys.has("KeyS")) bits |= INPUT_DOWN;
    if (pausePulse) {
      bits |= INPUT_PAUSE;
      pausePulse = false;
    }
    return bits;
  }

  setText(root, "[data-set-status]", "READY");
  let lastTs = performance.now();
  document.body.classList.add("is-playing");
  window.focus();
  let endShown = false;

  function frame(ts) {
    if (destroyed) return;
    const dt = Math.min(0.05, Math.max(1e-3, (ts - lastTs) / 1e3));
    lastTs = ts;
    exports.set_pointer(handle, pointerX, pointerY, pointerButtons);
    exports.set_step(handle, dt, readInput(), hudPtr);
    exports.set_render(handle, fbPtr, fbBytes);
    const fbView = new Uint8ClampedArray(exports.memory.buffer, fbPtr, fbBytes);
    imageData.data.set(fbView);
    ctx.putImageData(imageData, 0, 0);
    const hud = new Uint32Array(exports.memory.buffer, hudPtr, HUD_U32_COUNT);
    const phase = hud[0] ?? 0;
    const wood = hud[2] ?? 0;
    const stone = hud[3] ?? 0;
    const planks = hud[4] ?? 0;
    const settlers = hud[5] ?? 0;
    const soldiers = hud[6] ?? 0;
    const sfxFlags = hud[13] ?? 0;
    audio.trigger(sfxFlags);
    const status = phase === PHASE_WON ? "VICTORY" : phase === PHASE_LOST ? "DEFEAT" : phase === PHASE_PAUSED ? "PAUSED" : "SETTLING";
    setText(root, "[data-set-status]", status);
    setText(root, "[data-set-wood]", String(wood));
    setText(root, "[data-set-stone]", String(stone));
    setText(root, "[data-set-planks]", String(planks));
    setText(root, "[data-set-settlers]", String(settlers));
    setText(root, "[data-set-soldiers]", String(soldiers));
    setText(root, "[data-set-map-label]", MAP_NAMES[hud[1] ?? 0] ?? MAP_NAMES[0]);
    if ((phase === PHASE_WON || phase === PHASE_LOST) && !endShown) {
      endShown = true;
      if (overlay instanceof HTMLElement) {
        document.body.classList.remove("is-playing");
        setText(root, "[data-set-overlay-title]", phase === PHASE_WON ? "VICTORY" : "DEFEAT");
        setText(root, "[data-set-overlay-sub]", `${MAP_NAMES[hud[1] ?? 0]} · ${planks} planks · ${stone} stone · ${soldiers} soldiers`);
        overlay.classList.remove("hidden");
      }
    } else if (phase === PHASE_PLAYING || phase === PHASE_PAUSED) {
      if (endShown) document.body.classList.add("is-playing");
      endShown = false;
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
        exports.set_destroy(handle);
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
  if (d.action === "restart") document.querySelector("[data-set-restart]")?.click();
  else if (d.action === "mute") {
    /* mute is keyboard-only unless a button exists */
  } else if (d.action === "crt") document.body.classList.toggle("crt-on", !!d.value);
});
void bootSettlers();
