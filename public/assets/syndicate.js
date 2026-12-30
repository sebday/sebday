const INPUT_UP = 1;
const INPUT_DOWN = 2;
const INPUT_LEFT = 4;
const INPUT_RIGHT = 8;
const INPUT_FIRE = 16;
const INPUT_PERSUADE = 32;
const INPUT_SEL1 = 64;
const INPUT_SEL2 = 128;
const INPUT_SEL3 = 256;
const INPUT_CYCLE = 512;
const INPUT_GROUP = 1024;
const INPUT_RELOAD = 2048;
const INPUT_NEXT = 4096;
const PHASE_PLAYING = 0;
const PHASE_COMPLETE = 1;
const PHASE_FAILED = 2;
const SFX_SHOT = 1;
const SFX_HIT = 2;
const SFX_ENEMY_SHOT = 4;
const SFX_PERSUADE = 8;
const SFX_PERSUADE_FAIL = 16;
const SFX_DOWN = 32;
const SFX_WIN = 64;
const SFX_LOSE = 128;
const SFX_SELECT = 256;
const SFX_RELOAD = 512;
const SFX_ALERT = 1024;
const HUD_U32_COUNT = 16;
const HUD_BYTES = HUD_U32_COUNT * 4;
const MISSION_NAMES = ["Neon Raid", "Mind Lock", "Harbor Run"];
class SyndicateAudio {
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
      this.master.gain.setTargetAtTime(muted ? 0 : 0.22, this.ctx.currentTime, 0.02);
    }
  }
  isMuted() {
    return this.muted;
  }
  trigger(flags) {
    if (!this.ctx || !this.master || this.muted || flags === 0) return;
    const now = this.ctx.currentTime;
    if (flags & SFX_SHOT) this.sweep(980, 220, 0.07, "square", 0.16, now);
    if (flags & SFX_HIT) this.noise(0.08, 1800, "bandpass", 0.18, now);
    if (flags & SFX_ENEMY_SHOT) this.sweep(620, 140, 0.08, "sawtooth", 0.12, now);
    if (flags & SFX_PERSUADE) {
      this.tone(392, 0.08, "triangle", 0.18, now);
      this.tone(587.3, 0.12, "triangle", 0.2, now + 0.07);
    }
    if (flags & SFX_PERSUADE_FAIL) this.tone(140, 0.12, "sawtooth", 0.16, now);
    if (flags & SFX_DOWN) {
      this.noise(0.22, 500, "lowpass", 0.28, now);
      this.sweep(220, 50, 0.2, "square", 0.18, now);
    }
    if (flags & SFX_WIN) {
      const notes = [392, 523.25, 659.25, 783.99];
      notes.forEach((f, idx) => this.tone(f, 0.12, "square", 0.2, now + idx * 0.09));
    }
    if (flags & SFX_LOSE) this.sweep(280, 60, 0.4, "sawtooth", 0.24, now);
    if (flags & SFX_SELECT) this.tone(740, 0.05, "square", 0.12, now);
    if (flags & SFX_RELOAD) this.tone(210, 0.08, "triangle", 0.14, now);
    if (flags & SFX_ALERT) this.tone(880, 0.1, "square", 0.14, now);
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
function canvasPoint(canvas, ev) {
  const rect = canvas.getBoundingClientRect();
  const x = ((ev.clientX - rect.left) / rect.width) * canvas.width;
  const y = ((ev.clientY - rect.top) / rect.height) * canvas.height;
  return { x: x | 0, y: y | 0 };
}
async function bootSyndicate() {
  if (activeSession) {
    activeSession.destroy();
    activeSession = void 0;
  }
  const rootNode = document.querySelector("[data-syndicate-root]");
  if (!(rootNode instanceof HTMLElement)) return;
  const root = rootNode;
  const canvasNode = root.querySelector("[data-syn-canvas]");
  if (!(canvasNode instanceof HTMLCanvasElement)) return;
  const canvas = canvasNode;
  const ctxNode = canvas.getContext("2d", { alpha: false });
  if (!ctxNode) return;
  const ctx = ctxNode;
  const abort = new AbortController();
  const audio = new SyndicateAudio();
  const keys = /* @__PURE__ */ new Set();
  const touchState = { bits: 0 };
  const pointer = { x: 0, y: 0, buttons: 0 };
  let missionId = 0;
  let rafId = 0;
  let destroyed = false;
  setText(root, "[data-syn-status]", "LOADING BLOOD WASM\u2026");
  let exports;
  try {
    const res = await fetch("/games/syndicate/syndicate.wasm");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const bytes = await res.arrayBuffer();
    const instantiated = await WebAssembly.instantiate(bytes);
    exports = instantiated.instance.exports;
    if (exports.__wasm_call_ctors) exports.__wasm_call_ctors();
  } catch {
    setText(root, "[data-syn-status]", "FAILED TO LOAD WASM");
    return;
  }
  if (destroyed) return;
  const width = exports.syn_width() >>> 0;
  const height = exports.syn_height() >>> 0;
  canvas.width = width;
  canvas.height = height;
  const fbBytes = width * height * 4;
  const fbPtr = exports.blood_alloc(fbBytes, 16) >>> 0;
  const hudPtr = exports.blood_alloc(HUD_BYTES, 16) >>> 0;
  const handle = exports.syn_create();
  if (!fbPtr || !hudPtr || handle === 0n) {
    setText(root, "[data-syn-status]", "WASM ALLOC FAILED");
    return;
  }
  const imageData = ctx.createImageData(width, height);
  const overlay = root.querySelector("[data-syn-overlay]");
  function syncButtons() {
    root.querySelectorAll("[data-mission]").forEach((btn) => {
      const active = Number(btn.dataset.mission) === missionId;
      btn.dataset.active = active ? "true" : "false";
    });
    setText(root, "[data-syn-mission]", MISSION_NAMES[missionId] ?? MISSION_NAMES[0]);
  }
  function selectMission(id) {
    missionId = ((id % MISSION_NAMES.length) + MISSION_NAMES.length) % MISSION_NAMES.length;
    if (exports.syn_configure) exports.syn_configure(handle, missionId);
    if (overlay instanceof HTMLElement) overlay.classList.add("hidden");
    syncButtons();
  }
  function restartMission() {
    exports.syn_restart(handle);
    if (overlay instanceof HTMLElement) overlay.classList.add("hidden");
  }
  function nextMission() {
    selectMission(missionId + 1);
  }
  const { signal } = abort;
  root.querySelectorAll("[data-mission]").forEach((btn) => {
    btn.addEventListener(
      "click",
      () => {
        audio.unlock();
        selectMission(Number(btn.dataset.mission) || 0);
      },
      { signal }
    );
  });
  root.querySelectorAll("[data-syn-restart]").forEach((btn) => {
    btn.addEventListener(
      "click",
      () => {
        audio.unlock();
        restartMission();
      },
      { signal }
    );
  });
  root.querySelectorAll("[data-syn-next]").forEach((btn) => {
    btn.addEventListener(
      "click",
      () => {
        audio.unlock();
        nextMission();
      },
      { signal }
    );
  });
  const muteBtn = root.querySelector("[data-syn-mute]");
  muteBtn?.addEventListener(
    "click",
    () => {
      audio.unlock();
      audio.setMuted(!audio.isMuted());
      muteBtn.textContent = audio.isMuted() ? "sound: off" : "sound: on";
    },
    { signal }
  );
  const fsBtn = root.querySelector("[data-syn-fs]");
  const stage = root.querySelector("[data-syn-stage]");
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
  function sendPointer(ev, buttons) {
    const pt = canvasPoint(canvas, ev);
    pointer.x = pt.x;
    pointer.y = pt.y;
    pointer.buttons = buttons;
    exports.syn_pointer(handle, pointer.x, pointer.y, pointer.buttons);
  }
  canvas.addEventListener(
    "pointermove",
    (e) => {
      sendPointer(e, pointer.buttons);
    },
    { signal }
  );
  canvas.addEventListener(
    "pointerdown",
    (e) => {
      e.preventDefault();
      audio.unlock();
      canvas.setPointerCapture?.(e.pointerId);
      const buttons = e.button === 2 ? 2 : 1;
      sendPointer(e, buttons);
    },
    { signal }
  );
  canvas.addEventListener(
    "pointerup",
    (e) => {
      sendPointer(e, 0);
    },
    { signal }
  );
  canvas.addEventListener(
    "pointercancel",
    (e) => {
      sendPointer(e, 0);
    },
    { signal }
  );
  canvas.addEventListener("contextmenu", (e) => e.preventDefault(), { signal });
  const preventKeys = /* @__PURE__ */ new Set([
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
        if (e.code === "KeyR") restartMission();
        else if (e.code === "KeyN") nextMission();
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
      pointer.buttons = 0;
    },
    { signal }
  );
  function readInput() {
    let bits = touchState.bits;
    if (keys.has("ArrowUp") || keys.has("KeyW")) bits |= INPUT_UP;
    if (keys.has("ArrowDown") || keys.has("KeyS")) bits |= INPUT_DOWN;
    if (keys.has("ArrowLeft") || keys.has("KeyA")) bits |= INPUT_LEFT;
    if (keys.has("ArrowRight") || keys.has("KeyD")) bits |= INPUT_RIGHT;
    if (keys.has("Space") || keys.has("KeyZ")) bits |= INPUT_FIRE;
    if (keys.has("KeyP")) bits |= INPUT_PERSUADE;
    if (keys.has("Digit1") || keys.has("Numpad1")) bits |= INPUT_SEL1;
    if (keys.has("Digit2") || keys.has("Numpad2")) bits |= INPUT_SEL2;
    if (keys.has("Digit3") || keys.has("Numpad3")) bits |= INPUT_SEL3;
    if (keys.has("Tab")) bits |= INPUT_CYCLE;
    if (keys.has("ShiftLeft") || keys.has("ShiftRight")) bits |= INPUT_GROUP;
    if (keys.has("KeyC")) bits |= INPUT_RELOAD;
    if (keys.has("Enter")) bits |= INPUT_NEXT;
    return bits;
  }
  syncButtons();
  setText(root, "[data-syn-status]", "READY");
  let lastTs = performance.now();
  document.body.classList.add("is-playing");
  window.focus();
  let endShown = false;
  function frame(ts) {
    if (destroyed) return;
    const dt = Math.min(0.05, Math.max(1e-3, (ts - lastTs) / 1e3));
    lastTs = ts;
    exports.syn_pointer(handle, pointer.x, pointer.y, pointer.buttons);
    const input = readInput();
    exports.syn_step(handle, dt, input, hudPtr);
    exports.syn_render(handle, fbPtr, fbBytes);
    const fbView = new Uint8ClampedArray(exports.memory.buffer, fbPtr, fbBytes);
    imageData.data.set(fbView);
    ctx.putImageData(imageData, 0, 0);
    const hud = new Uint32Array(exports.memory.buffer, hudPtr, HUD_U32_COUNT);
    const phase = hud[0] ?? 0;
    const mission = hud[1] ?? 0;
    const selected = hud[2] ?? 0;
    const health = hud[3] ?? 0;
    const ammo = hud[5] ?? 0;
    const targets = hud[7] ?? 0;
    const squad = hud[8] ?? 0;
    const score = hud[10] ?? 0;
    const sfxFlags = hud[11] ?? 0;
    const alert = (hud[15] ?? 0) !== 0;
    audio.trigger(sfxFlags);
    const status =
      phase === PHASE_FAILED
        ? "SQUAD DOWN"
        : phase === PHASE_COMPLETE
          ? "MISSION COMPLETE"
          : alert
            ? `ALERT \xB7 ${MISSION_NAMES[mission] ?? "MISSION"}`
            : `${MISSION_NAMES[mission] ?? "MISSION"} \xB7 ${targets} LEFT`;
    setText(root, "[data-syn-status]", status);
    setText(root, "[data-syn-mission]", MISSION_NAMES[mission] ?? MISSION_NAMES[0]);
    setText(root, "[data-syn-agent]", String(selected + 1));
    setText(root, "[data-syn-hp]", String(health));
    setText(root, "[data-syn-ammo]", String(ammo));
    setText(root, "[data-syn-score]", String(score).padStart(5, "0"));
    if ((phase === PHASE_COMPLETE || phase === PHASE_FAILED) && !endShown) {
      endShown = true;
      if (overlay instanceof HTMLElement) {
        document.body.classList.remove("is-playing");
        setText(root, "[data-syn-overlay-title]", phase === PHASE_COMPLETE ? "MISSION COMPLETE" : "SQUAD DOWN");
        setText(root, "[data-syn-overlay-sub]", `Score ${score} \xB7 Agents left ${squad}`);
        overlay.classList.remove("hidden");
      }
    } else if (phase === PHASE_PLAYING) {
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
        exports.syn_destroy(handle);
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
  if (d.action === "restart") document.querySelector("[data-syn-restart]")?.click();
  else if (d.action === "mute") document.querySelector("[data-syn-mute]")?.click();
  else if (d.action === "crt") document.body.classList.toggle("crt-on", !!d.value);
});
void bootSyndicate();
