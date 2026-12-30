const INPUT_THROTTLE_UP = 1;
const INPUT_THROTTLE_DOWN = 2;
const INPUT_LEFT = 4;
const INPUT_RIGHT = 8;
const INPUT_PITCH_UP = 16;
const INPUT_PITCH_DOWN = 32;
const INPUT_FIRE = 64;
const INPUT_MISSILE = 128;
const PHASE_PLAYING = 0;
const PHASE_COMPLETE = 1;
const PHASE_DESTROYED = 2;
const SFX_CANNON = 1;
const SFX_MISSILE = 2;
const SFX_EXPLODE_SM = 4;
const SFX_EXPLODE_LG = 8;
const SFX_DUST = 16;
const SFX_HIT_PLAYER = 32;
const SFX_REARM = 64;
const SFX_WIN = 128;
const SFX_LOSE = 256;
const SFX_ENEMY_FIRE = 512;
const SFX_STALL = 1024;
const HUD_U32_COUNT = 16;
const HUD_BYTES = HUD_U32_COUNT * 4;
const MISSION_NAMES = [
  "Desert Patrol",
  "Armored Column",
  "Fortress Strike"
];
function formatMs(ms) {
  const mins = Math.floor(ms / 6e4);
  const secs = Math.floor(ms % 6e4 / 1e3);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}
class A10Audio {
  ctx;
  master;
  engineOsc;
  engineGain;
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
    const noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const ch = noiseBuf.getChannelData(0);
    for (let i = 0; i < ch.length; i++) {
      ch[i] = Math.random() * 2 - 1;
    }
    const engineOsc = ctx.createOscillator();
    engineOsc.type = "sawtooth";
    engineOsc.frequency.value = 92;
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = "lowpass";
    engineFilter.frequency.value = 420;
    engineFilter.Q.value = 1.4;
    const engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(master);
    engineOsc.start();
    this.ctx = ctx;
    this.master = master;
    this.engineOsc = engineOsc;
    this.engineGain = engineGain;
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
  updateEngine(throttlePct, onRunway, alive) {
    if (!this.ctx || !this.engineOsc || !this.engineGain) return;
    const now = this.ctx.currentTime;
    if (!alive) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      return;
    }
    const thr = Math.max(0.18, Math.min(1, throttlePct / 100));
    this.engineOsc.frequency.setTargetAtTime(78 + thr * 96, now, 0.06);
    this.engineGain.gain.setTargetAtTime(onRunway ? 0.05 : 0.07 + thr * 0.08, now, 0.06);
  }
  trigger(flags) {
    if (!this.ctx || !this.master || this.muted || flags === 0) return;
    const now = this.ctx.currentTime;
    if (flags & SFX_CANNON) {
      this.noiseBurst(0.048, 780, 1.6, 0.30, now, "bandpass");
      this.sweep(210, 70, 0.045, "square", 0.18, now);
    }
    if (flags & SFX_MISSILE) {
      this.noiseBurst(0.34, 1550, 1.2, 0.32, now, "bandpass");
      this.sweep(460, 130, 0.30, "sawtooth", 0.18, now);
    }
    if (flags & SFX_EXPLODE_SM) {
      this.noiseBurst(0.28, 300, 0.8, 0.42, now, "lowpass");
      this.sweep(130, 34, 0.24, "triangle", 0.32, now);
    }
    if (flags & SFX_EXPLODE_LG) {
      this.noiseBurst(0.62, 220, 0.7, 0.56, now, "lowpass");
      this.sweep(110, 22, 0.52, "sawtooth", 0.36, now);
    }
    if (flags & SFX_DUST) {
      this.noiseBurst(0.18, 1400, 1.4, 0.16, now, "bandpass");
    }
    if (flags & SFX_HIT_PLAYER) {
      this.sweep(190, 52, 0.18, "sawtooth", 0.38, now);
      this.tone(720, 0.06, "square", 0.2, now + 0.04);
      this.tone(540, 0.08, "square", 0.2, now + 0.11);
    }
    if (flags & SFX_ENEMY_FIRE) {
      this.sweep(640, 290, 0.11, "triangle", 0.12, now);
    }
    if (flags & SFX_REARM) {
      this.tone(660, 0.07, "square", 0.18, now);
      this.tone(880, 0.1, "square", 0.18, now + 0.07);
    }
    if (flags & SFX_STALL) {
      this.tone(420, 0.08, "square", 0.12, now);
    }
    if (flags & SFX_WIN) {
      this.tone(523.25, 0.11, "square", 0.24, now);
      this.tone(659.25, 0.11, "square", 0.24, now + 0.11);
      this.tone(783.99, 0.11, "square", 0.24, now + 0.22);
      this.tone(1046.5, 0.36, "square", 0.28, now + 0.33);
    }
    if (flags & SFX_LOSE) {
      this.tone(311.13, 0.16, "sawtooth", 0.26, now);
      this.tone(261.63, 0.16, "sawtooth", 0.26, now + 0.16);
      this.tone(196, 0.38, "sawtooth", 0.28, now + 0.32);
    }
  }
  noiseBurst(dur, freq, q, vol, at, type) {
    if (!this.ctx || !this.master || !this.noiseBuf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(freq, at);
    filter.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, at);
    g.gain.exponentialRampToValueAtTime(1e-3, at + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(at, Math.random() * 0.5, dur + 0.02);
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
    osc.frequency.exponentialRampToValueAtTime(f1, at + dur);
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
async function bootA10() {
  if (activeSession) {
    activeSession.destroy();
    activeSession = void 0;
  }
  const rootNode = document.querySelector("[data-a10-root]");
  if (!(rootNode instanceof HTMLElement)) return;
  const root = rootNode;
  const canvasNode = root.querySelector("[data-a10-canvas]");
  if (!(canvasNode instanceof HTMLCanvasElement)) return;
  const canvas = canvasNode;
  const ctxNode = canvas.getContext("2d", { alpha: false });
  if (!ctxNode) return;
  const ctx = ctxNode;
  const abort = new AbortController();
  const audio = new A10Audio();
  const keys = /* @__PURE__ */ new Set();
  const touchBits = { value: 0 };
  const pulseBits = { value: 0 };
  let missionId = 0;
  let rafId = 0;
  let destroyed = false;
  setText(root, "[data-a10-status]", "LOADING BLOOD WASM\u2026");
  let exports;
  try {
    const res = await fetch("/games/a10/a10.wasm");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const bytes = await res.arrayBuffer();
    const instantiated = await WebAssembly.instantiate(bytes);
    exports = instantiated.instance.exports;
    if (exports.__wasm_call_ctors) exports.__wasm_call_ctors();
  } catch {
    setText(root, "[data-a10-status]", "FAILED TO LOAD WASM");
    return;
  }
  if (destroyed) return;
  const width = exports.a10_width() >>> 0;
  const height = exports.a10_height() >>> 0;
  canvas.width = width;
  canvas.height = height;
  const fbBytes = width * height * 4;
  const fbPtr = exports.blood_alloc(fbBytes, 16) >>> 0;
  const hudPtr = exports.blood_alloc(HUD_BYTES, 16) >>> 0;
  const handle = exports.a10_create(missionId);
  if (!fbPtr || !hudPtr || handle === 0n) {
    setText(root, "[data-a10-status]", "WASM ALLOC FAILED");
    return;
  }
  const imageData = ctx.createImageData(width, height);
  const overlay = root.querySelector("[data-a10-overlay]");
  function syncButtons() {
    root.querySelectorAll("[data-mission]").forEach((btn) => {
      const active = Number(btn.dataset.mission) === missionId;
      btn.dataset.active = active ? "true" : "false";
    });
    setText(
      root,
      "[data-a10-mission-label]",
      MISSION_NAMES[missionId] ?? MISSION_NAMES[0]
    );
  }
  function selectMission(id) {
    missionId = (id % MISSION_NAMES.length + MISSION_NAMES.length) % MISSION_NAMES.length;
    exports.a10_configure(handle, missionId);
    if (overlay instanceof HTMLElement) {
      overlay.classList.add("hidden");
    }
    syncButtons();
  }
  function restartMission() {
    exports.a10_restart(handle);
    if (overlay instanceof HTMLElement) {
      overlay.classList.add("hidden");
    }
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
  root.querySelectorAll("[data-a10-restart]").forEach((btn) => {
    btn.addEventListener(
      "click",
      () => {
        audio.unlock();
        restartMission();
      },
      { signal }
    );
  });
  root.querySelectorAll("[data-a10-next]").forEach((btn) => {
    btn.addEventListener(
      "click",
      () => {
        audio.unlock();
        selectMission(missionId + 1);
      },
      { signal }
    );
  });
  const muteBtn = root.querySelector("[data-a10-mute]");
  muteBtn?.addEventListener(
    "click",
    () => {
      audio.unlock();
      audio.setMuted(!audio.isMuted());
      muteBtn.textContent = audio.isMuted() ? "sound: off" : "sound: on";
    },
    { signal }
  );
  const fsBtn = root.querySelector("[data-a10-fs]");
  const stage = root.querySelector("[data-a10-stage]");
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
    btn.addEventListener("pointerdown", (e) => {
      if (bit === INPUT_MISSILE) pulseBits.value |= INPUT_MISSILE;
      on(e);
    }, { signal });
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
    "KeyQ",
    "KeyE",
    "KeyZ",
    "KeyX",
    "KeyC",
    "ShiftLeft",
    "ShiftRight",
    "ControlLeft",
    "ControlRight",
    "Enter"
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
      if (!e.repeat && (e.code === "KeyX" || e.code === "KeyC" || e.code === "Enter")) {
        pulseBits.value |= INPUT_MISSILE;
      }
      if (e.code === "KeyR" && !e.repeat) {
        audio.unlock();
        restartMission();
      } else if (e.code === "KeyN" && !e.repeat) {
        audio.unlock();
        selectMission(missionId + 1);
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
    if (keys.has("KeyW")) bits |= INPUT_THROTTLE_UP;
    if (keys.has("KeyS")) bits |= INPUT_THROTTLE_DOWN;
    if (keys.has("KeyA") || keys.has("ArrowLeft")) bits |= INPUT_LEFT;
    if (keys.has("KeyD") || keys.has("ArrowRight")) bits |= INPUT_RIGHT;
    if (keys.has("ArrowUp") || keys.has("KeyQ") || keys.has("ShiftLeft") || keys.has("ShiftRight")) {
      bits |= INPUT_PITCH_UP;
    }
    if (keys.has("ArrowDown") || keys.has("KeyE") || keys.has("ControlLeft") || keys.has("ControlRight")) {
      bits |= INPUT_PITCH_DOWN;
    }
    if (keys.has("Space") || keys.has("KeyZ")) bits |= INPUT_FIRE;
    if (keys.has("KeyX") || keys.has("Enter") || keys.has("KeyC")) {
      bits |= INPUT_MISSILE;
    }
    bits |= pulseBits.value;
    pulseBits.value = 0;
    return bits;
  }
  syncButtons();
  setText(root, "[data-a10-status]", "AIRBORNE");
  let lastTs = performance.now();
  document.body.classList.add("is-playing");
  window.focus();
  let overlayShown = false;
  function frame(ts) {
    if (destroyed) return;
    const dt = Math.min(0.05, Math.max(1e-3, (ts - lastTs) / 1e3));
    lastTs = ts;
    const input = readInput();
    exports.a10_step(handle, dt, input, hudPtr);
    exports.a10_render(handle, fbPtr, fbBytes);
    const fbView = new Uint8ClampedArray(exports.memory.buffer, fbPtr, fbBytes);
    imageData.data.set(fbView);
    ctx.putImageData(imageData, 0, 0);
    const hud = new Uint32Array(exports.memory.buffer, hudPtr, HUD_U32_COUNT);
    const phase = hud[0] ?? 0;
    const targetsLeft = hud[2] ?? 0;
    const targetsTotal = hud[3] ?? 0;
    const altitude = hud[4] ?? 0;
    const speed = hud[5] ?? 0;
    const armorPct = hud[6] ?? 100;
    const gunAmmo = hud[7] ?? 0;
    const missiles = hud[8] ?? 0;
    const score = hud[9] ?? 0;
    const missionMs = hud[10] ?? 0;
    const onRunway = (hud[11] ?? 0) !== 0;
    const throttlePct = hud[12] ?? 62;
    const sfxFlags = hud[13] ?? 0;
    audio.trigger(sfxFlags);
    audio.updateEngine(throttlePct, onRunway, phase !== PHASE_DESTROYED);
    const status = phase === PHASE_COMPLETE ? "MISSION COMPLETE" : phase === PHASE_DESTROYED ? "SHOT DOWN" : onRunway ? "RUNWAY REARM" : armorPct <= 30 ? "ARMOR CRITICAL" : "AIRBORNE";
    setText(root, "[data-a10-status]", status);
    setText(root, "[data-a10-targets]", `${targetsLeft} / ${targetsTotal}`);
    setText(root, "[data-a10-alt]", `${altitude} ft`);
    setText(root, "[data-a10-speed]", `${speed} kt`);
    setText(root, "[data-a10-armor]", `${armorPct}%`);
    setText(root, "[data-a10-gun]", String(gunAmmo));
    setText(root, "[data-a10-missiles]", String(missiles));
    setText(root, "[data-a10-score]", String(score));
    if (phase !== PHASE_PLAYING && !overlayShown) {
      overlayShown = true;
      if (overlay instanceof HTMLElement) {
        const won = phase === PHASE_COMPLETE;
        setText(
          root,
          "[data-a10-overlay-title]",
          won ? "MISSION COMPLETE" : "JET DESTROYED"
        );
        setText(
          root,
          "[data-a10-overlay-sub]",
          won ? `${MISSION_NAMES[missionId]} cleared in ${formatMs(missionMs)} · Score ${score}` : `${targetsLeft} targets remaining · Score ${score}`
        );
        document.body.classList.remove("is-playing");
        overlay.classList.remove("hidden");
      }
    } else if (phase === PHASE_PLAYING) {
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
        exports.a10_destroy(handle);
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
  if (d.action === "restart") document.querySelector("[data-a10-restart]")?.click();
  else if (d.action === "mute") document.querySelector("[data-a10-mute]")?.click();
  else if (d.action === "crt") document.body.classList.toggle("crt-on", !!d.value);
});
void bootA10();
