const INPUT_FWD = 1;
const INPUT_BACK = 2;
const INPUT_LEFT = 4;
const INPUT_RIGHT = 8;
const INPUT_UP = 16;
const INPUT_DOWN = 32;
const INPUT_FIRE = 64;
const INPUT_MISSILE = 128;
const PHASE_PLAYING = 0;
const PHASE_COMPLETE = 1;
const PHASE_DESTROYED = 2;
const SFX_CANNON = 1;
const SFX_MISSILE = 2;
const SFX_EXPLODE_SM = 4;
const SFX_EXPLODE_LG = 8;
const SFX_SPLASH = 16;
const SFX_HIT_PLAYER = 32;
const SFX_REFUEL = 64;
const SFX_WIN = 128;
const SFX_LOSE = 256;
const SFX_ENEMY_FIRE = 512;
const HUD_U32_COUNT = 16;
const HUD_BYTES = HUD_U32_COUNT * 4;
const MISSION_NAMES = [
  "Coastal Outpost",
  "Archipelago Raid",
  "Volcano Fortress"
];
function formatMs(ms) {
  const mins = Math.floor(ms / 6e4);
  const secs = Math.floor(ms % 6e4 / 1e3);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}
class ZeewolfAudio {
  ctx;
  master;
  rotorLfo;
  rotorGain;
  turbineOsc;
  turbineGain;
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
    const rotorNoise = ctx.createBufferSource();
    rotorNoise.buffer = noiseBuf;
    rotorNoise.loop = true;
    const rotorFilter = ctx.createBiquadFilter();
    rotorFilter.type = "lowpass";
    rotorFilter.frequency.value = 185;
    rotorFilter.Q.value = 2.1;
    const rotorPulse = ctx.createGain();
    rotorPulse.gain.value = 0.55;
    const lfo = ctx.createOscillator();
    lfo.type = "triangle";
    lfo.frequency.value = 12.5;
    const lfoDepth = ctx.createGain();
    lfoDepth.gain.value = 0.45;
    lfo.connect(lfoDepth);
    lfoDepth.connect(rotorPulse.gain);
    const rotorGain = ctx.createGain();
    rotorGain.gain.value = 0;
    rotorNoise.connect(rotorFilter);
    rotorFilter.connect(rotorPulse);
    rotorPulse.connect(rotorGain);
    rotorGain.connect(master);
    rotorNoise.start();
    lfo.start();
    const turbineOsc = ctx.createOscillator();
    turbineOsc.type = "sawtooth";
    turbineOsc.frequency.value = 148;
    const turbineFilter = ctx.createBiquadFilter();
    turbineFilter.type = "bandpass";
    turbineFilter.frequency.value = 340;
    turbineFilter.Q.value = 3;
    const turbineGain = ctx.createGain();
    turbineGain.gain.value = 0;
    turbineOsc.connect(turbineFilter);
    turbineFilter.connect(turbineGain);
    turbineGain.connect(master);
    turbineOsc.start();
    this.ctx = ctx;
    this.master = master;
    this.rotorLfo = lfo;
    this.rotorGain = rotorGain;
    this.turbineOsc = turbineOsc;
    this.turbineGain = turbineGain;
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
  updateRotor(throttlePct, onPad, alive) {
    if (!this.ctx || !this.rotorLfo || !this.rotorGain || !this.turbineOsc || !this.turbineGain) {
      return;
    }
    const now = this.ctx.currentTime;
    if (!alive) {
      this.rotorGain.gain.setTargetAtTime(0, now, 0.08);
      this.turbineGain.gain.setTargetAtTime(0, now, 0.08);
      return;
    }
    const thr = Math.max(0.15, Math.min(1, throttlePct / 100));
    const bladeHz = onPad ? 9.5 : 11.5 + thr * 6.5;
    const vol = onPad ? 0.16 : 0.24 + thr * 0.16;
    this.rotorLfo.frequency.setTargetAtTime(bladeHz, now, 0.06);
    this.rotorGain.gain.setTargetAtTime(vol, now, 0.06);
    this.turbineOsc.frequency.setTargetAtTime(132 + thr * 84, now, 0.06);
    this.turbineGain.gain.setTargetAtTime(onPad ? 0.03 : 0.055, now, 0.06);
  }
  trigger(flags) {
    if (!this.ctx || !this.master || this.muted || flags === 0) return;
    const now = this.ctx.currentTime;
    if (flags & SFX_CANNON) {
      this.noiseBurst(0.055, 950, 1.4, 0.28, now, "bandpass");
      this.sweep(240, 82, 0.05, "square", 0.16, now);
    }
    if (flags & SFX_MISSILE) {
      this.noiseBurst(0.32, 1650, 1.2, 0.32, now, "bandpass");
      this.sweep(480, 140, 0.28, "sawtooth", 0.18, now);
    }
    if (flags & SFX_EXPLODE_SM) {
      this.noiseBurst(0.28, 320, 0.8, 0.42, now, "lowpass");
      this.sweep(130, 34, 0.24, "triangle", 0.32, now);
    }
    if (flags & SFX_EXPLODE_LG) {
      this.noiseBurst(0.62, 240, 0.7, 0.56, now, "lowpass");
      this.sweep(115, 24, 0.52, "sawtooth", 0.36, now);
    }
    if (flags & SFX_SPLASH) {
      this.noiseBurst(0.22, 1900, 1.6, 0.22, now, "bandpass");
    }
    if (flags & SFX_HIT_PLAYER) {
      this.sweep(190, 52, 0.18, "sawtooth", 0.38, now);
      this.tone(720, 0.06, "square", 0.2, now + 0.04);
      this.tone(540, 0.08, "square", 0.2, now + 0.11);
    }
    if (flags & SFX_ENEMY_FIRE) {
      this.sweep(640, 290, 0.11, "triangle", 0.12, now);
    }
    if (flags & SFX_REFUEL) {
      this.tone(660, 0.07, "square", 0.18, now);
      this.tone(880, 0.1, "square", 0.18, now + 0.07);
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
async function bootZeewolf() {
  if (activeSession) {
    activeSession.destroy();
    activeSession = void 0;
  }
  const rootNode = document.querySelector("[data-zeewolf-root]");
  if (!(rootNode instanceof HTMLElement)) return;
  const root = rootNode;
  const canvasNode = root.querySelector("[data-zee-canvas]");
  if (!(canvasNode instanceof HTMLCanvasElement)) return;
  const canvas = canvasNode;
  const ctxNode = canvas.getContext("2d", { alpha: false });
  if (!ctxNode) return;
  const ctx = ctxNode;
  const abort = new AbortController();
  const audio = new ZeewolfAudio();
  const keys = /* @__PURE__ */ new Set();
  const touchBits = { value: 0 };
  let missionId = 0;
  let rafId = 0;
  let destroyed = false;
  setText(root, "[data-zee-status]", "LOADING BLOOD WASM\u2026");
  let exports;
  try {
    const res = await fetch("/games/zeewolf/zeewolf.wasm");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const bytes = await res.arrayBuffer();
    const instantiated = await WebAssembly.instantiate(bytes);
    exports = instantiated.instance.exports;
    if (exports.__wasm_call_ctors) exports.__wasm_call_ctors();
  } catch {
    setText(root, "[data-zee-status]", "FAILED TO LOAD WASM");
    return;
  }
  if (destroyed) return;
  const width = exports.zee_width() >>> 0;
  const height = exports.zee_height() >>> 0;
  canvas.width = width;
  canvas.height = height;
  const fbBytes = width * height * 4;
  const fbPtr = exports.blood_alloc(fbBytes, 16) >>> 0;
  const hudPtr = exports.blood_alloc(HUD_BYTES, 16) >>> 0;
  const handle = exports.zee_create(missionId);
  if (!fbPtr || !hudPtr || handle === 0n) {
    setText(root, "[data-zee-status]", "WASM ALLOC FAILED");
    return;
  }
  const imageData = ctx.createImageData(width, height);
  const overlay = root.querySelector("[data-zee-overlay]");
  function syncButtons() {
    root.querySelectorAll("[data-mission]").forEach((btn) => {
      const active = Number(btn.dataset.mission) === missionId;
      btn.dataset.active = active ? "true" : "false";
    });
    setText(
      root,
      "[data-zee-mission-label]",
      MISSION_NAMES[missionId] ?? MISSION_NAMES[0]
    );
  }
  function selectMission(id) {
    missionId = (id % MISSION_NAMES.length + MISSION_NAMES.length) % MISSION_NAMES.length;
    exports.zee_configure(handle, missionId);
    if (overlay instanceof HTMLElement) {
      overlay.classList.add("hidden");
    }
    syncButtons();
  }
  function restartMission() {
    exports.zee_restart(handle);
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
  root.querySelectorAll("[data-zee-restart]").forEach((btn) => {
    btn.addEventListener(
      "click",
      () => {
        audio.unlock();
        restartMission();
      },
      { signal }
    );
  });
  root.querySelectorAll("[data-zee-next]").forEach((btn) => {
    btn.addEventListener(
      "click",
      () => {
        audio.unlock();
        selectMission(missionId + 1);
      },
      { signal }
    );
  });
  const muteBtn = root.querySelector("[data-zee-mute]");
  muteBtn?.addEventListener(
    "click",
    () => {
      audio.unlock();
      audio.setMuted(!audio.isMuted());
      muteBtn.textContent = audio.isMuted() ? "sound: off" : "sound: on";
    },
    { signal }
  );
  const fsBtn = root.querySelector("[data-zee-fs]");
  const stage = root.querySelector("[data-zee-stage]");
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
    if (keys.has("KeyW") || keys.has("ArrowUp")) bits |= INPUT_FWD;
    if (keys.has("KeyS") || keys.has("ArrowDown")) bits |= INPUT_BACK;
    if (keys.has("KeyA") || keys.has("ArrowLeft")) bits |= INPUT_LEFT;
    if (keys.has("KeyD") || keys.has("ArrowRight")) bits |= INPUT_RIGHT;
    if (keys.has("KeyQ") || keys.has("ShiftLeft") || keys.has("ShiftRight")) {
      bits |= INPUT_UP;
    }
    if (keys.has("KeyE") || keys.has("ControlLeft") || keys.has("ControlRight")) {
      bits |= INPUT_DOWN;
    }
    if (keys.has("Space") || keys.has("KeyZ")) bits |= INPUT_FIRE;
    if (keys.has("KeyX") || keys.has("Enter") || keys.has("KeyC")) {
      bits |= INPUT_MISSILE;
    }
    return bits;
  }
  syncButtons();
  setText(root, "[data-zee-status]", "AIRBORNE");
  let lastTs = performance.now();
  document.body.classList.add("is-playing");
  window.focus();
  let overlayShown = false;
  function frame(ts) {
    if (destroyed) return;
    const dt = Math.min(0.05, Math.max(1e-3, (ts - lastTs) / 1e3));
    lastTs = ts;
    const input = readInput();
    exports.zee_step(handle, dt, input, hudPtr);
    exports.zee_render(handle, fbPtr, fbBytes);
    const fbView = new Uint8ClampedArray(exports.memory.buffer, fbPtr, fbBytes);
    imageData.data.set(fbView);
    ctx.putImageData(imageData, 0, 0);
    const hud = new Uint32Array(exports.memory.buffer, hudPtr, HUD_U32_COUNT);
    const phase = hud[0] ?? 0;
    const targetsLeft = hud[2] ?? 0;
    const targetsTotal = hud[3] ?? 0;
    const altitude = hud[4] ?? 0;
    const armorPct = hud[6] ?? 100;
    const fuelPct = hud[7] ?? 100;
    const missiles = hud[8] ?? 0;
    const score = hud[9] ?? 0;
    const missionMs = hud[10] ?? 0;
    const onPad = (hud[11] ?? 0) !== 0;
    const throttlePct = hud[12] ?? 35;
    const sfxFlags = hud[13] ?? 0;
    audio.trigger(sfxFlags);
    audio.updateRotor(throttlePct, onPad, phase !== PHASE_DESTROYED);
    const status = phase === PHASE_COMPLETE ? "MISSION COMPLETE" : phase === PHASE_DESTROYED ? "SHOT DOWN" : onPad ? "HELIPAD REARM" : fuelPct <= 20 ? "LOW FUEL!" : armorPct <= 30 ? "HULL CRITICAL" : "AIRBORNE";
    setText(root, "[data-zee-status]", status);
    setText(root, "[data-zee-targets]", `${targetsLeft} / ${targetsTotal}`);
    setText(root, "[data-zee-alt]", `${altitude} ft`);
    setText(root, "[data-zee-armor]", `${armorPct}%`);
    setText(root, "[data-zee-fuel]", `${fuelPct}%`);
    setText(root, "[data-zee-missiles]", String(missiles));
    setText(root, "[data-zee-score]", String(score));
    if (phase !== PHASE_PLAYING && !overlayShown) {
      overlayShown = true;
      if (overlay instanceof HTMLElement) {
        const won = phase === PHASE_COMPLETE;
        setText(
          root,
          "[data-zee-overlay-title]",
          won ? "MISSION COMPLETE" : "CHOPPER DESTROYED"
        );
        setText(
          root,
          "[data-zee-overlay-sub]",
          won ? `${MISSION_NAMES[missionId]} cleared in ${formatMs(missionMs)} \xB7 Score ${score}` : `${targetsLeft} targets remaining \xB7 Score ${score}`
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
        exports.zee_destroy(handle);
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
  if (d.action === "restart") document.querySelector("[data-zee-restart]")?.click();
  else if (d.action === "mute") document.querySelector("[data-zee-mute]")?.click();
  else if (d.action === "crt") document.body.classList.toggle("crt-on", !!d.value);
});
void bootZeewolf();
