const INPUT_UP = 1;
const INPUT_DOWN = 2;
const INPUT_LEFT = 4;
const INPUT_RIGHT = 8;
const INPUT_DRIFT = 16;
const PHASE_COUNTDOWN = 0;
const PHASE_FINISHED = 2;
const SFX_BEEP_LOW = 1;
const SFX_BEEP_GO = 2;
const SFX_BUMP = 4;
const SFX_JUMP = 8;
const SFX_LAND = 16;
const SFX_LAP = 32;
const SFX_FINISH = 64;
const HUD_U32_COUNT = 20;
const HUD_BYTES = HUD_U32_COUNT * 4;
const TRACK_NAMES = [
  "Alpine Dirt",
  "Derby Oval",
  "Glacier Drift",
  "Super Circuit"
];
const VEHICLE_NAMES = ["Mini", "Buggy", "GT Turbo", "Camper"];
const SURFACE_LABELS = {
  0: "WALL",
  1: "GRASS",
  2: "TARMAC",
  3: "KERB",
  4: "GRAVEL",
  5: "ICE",
  6: "RAMP",
  7: "START"
};
function ordinal(pos) {
  if (pos === 1) return "1ST";
  if (pos === 2) return "2ND";
  if (pos === 3) return "3RD";
  return `${pos}TH`;
}
function formatMs(ms) {
  if (ms <= 0) return "--:--.--";
  const mins = Math.floor(ms / 6e4);
  const secs = Math.floor(ms % 6e4 / 1e3);
  const hund = Math.floor(ms % 1e3 / 10);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${String(hund).padStart(2, "0")}`;
}
class RetroAudio {
  ctx;
  master;
  engineOsc;
  engineSub;
  engineGain;
  skidGain;
  skidFilter;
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
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = "lowpass";
    engineFilter.frequency.value = 420;
    const engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineFilter.connect(engineGain);
    engineGain.connect(master);
    const osc1 = ctx.createOscillator();
    osc1.type = "sawtooth";
    osc1.frequency.value = 65;
    osc1.connect(engineFilter);
    osc1.start();
    const osc2 = ctx.createOscillator();
    osc2.type = "square";
    osc2.frequency.value = 32.5;
    const subGain = ctx.createGain();
    subGain.gain.value = 0.35;
    osc2.connect(subGain);
    subGain.connect(engineFilter);
    osc2.start();
    const noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const ch = noiseBuf.getChannelData(0);
    for (let i = 0; i < ch.length; i++) {
      ch[i] = Math.random() * 2 - 1;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuf;
    noise.loop = true;
    const skidFilter = ctx.createBiquadFilter();
    skidFilter.type = "bandpass";
    skidFilter.frequency.value = 1450;
    skidFilter.Q.value = 4.2;
    const skidGain = ctx.createGain();
    skidGain.gain.value = 0;
    noise.connect(skidFilter);
    skidFilter.connect(skidGain);
    skidGain.connect(master);
    noise.start();
    this.ctx = ctx;
    this.master = master;
    this.engineOsc = osc1;
    this.engineSub = osc2;
    this.engineGain = engineGain;
    this.skidGain = skidGain;
    this.skidFilter = skidFilter;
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
  updateContinuous(speed, skidPct, air, surface, active) {
    if (!this.ctx || !this.engineOsc || !this.engineSub || !this.engineGain || !this.skidGain || !this.skidFilter) {
      return;
    }
    const now = this.ctx.currentTime;
    const pitch = active ? 56 + speed * 0.92 + (air ? 38 : 0) : 48;
    this.engineOsc.frequency.setTargetAtTime(pitch, now, 0.04);
    this.engineSub.frequency.setTargetAtTime(pitch * 0.5, now, 0.04);
    this.engineGain.gain.setTargetAtTime(active ? 0.22 : 0.08, now, 0.05);
    const skidLevel = active && !air ? skidPct / 100 * 0.28 : 0;
    const freq = surface === 4 || surface === 1 ? 620 : surface === 5 ? 2100 : 1450;
    this.skidFilter.frequency.setTargetAtTime(freq, now, 0.04);
    this.skidGain.gain.setTargetAtTime(skidLevel, now, 0.03);
  }
  trigger(flags) {
    if (!this.ctx || !this.master || this.muted || flags === 0) return;
    const now = this.ctx.currentTime;
    if (flags & SFX_BEEP_LOW) this.tone(440, 0.14, "square", 0.28, now);
    if (flags & SFX_BEEP_GO) this.tone(880, 0.26, "square", 0.32, now);
    if (flags & SFX_BUMP) this.sweep(150, 48, 0.12, "triangle", 0.36, now);
    if (flags & SFX_JUMP) this.sweep(210, 520, 0.18, "sawtooth", 0.2, now);
    if (flags & SFX_LAND) this.sweep(120, 42, 0.1, "sine", 0.32, now);
    if (flags & SFX_LAP) {
      this.tone(587.3, 0.09, "square", 0.22, now);
      this.tone(880, 0.16, "square", 0.24, now + 0.09);
    }
    if (flags & SFX_FINISH) {
      this.tone(523.25, 0.11, "square", 0.24, now);
      this.tone(659.25, 0.11, "square", 0.24, now + 0.11);
      this.tone(783.99, 0.11, "square", 0.24, now + 0.22);
      this.tone(1046.5, 0.34, "square", 0.28, now + 0.33);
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
async function bootSkidmarks() {
  if (activeSession) {
    activeSession.destroy();
    activeSession = void 0;
  }
  const rootNode = document.querySelector("[data-skidmarks-root]");
  if (!(rootNode instanceof HTMLElement)) return;
  const root = rootNode;
  const canvasNode = root.querySelector("[data-skid-canvas]");
  if (!(canvasNode instanceof HTMLCanvasElement)) return;
  const canvas = canvasNode;
  const ctxNode = canvas.getContext("2d", { alpha: false });
  if (!ctxNode) return;
  const ctx = ctxNode;
  const abort = new AbortController();
  const audio = new RetroAudio();
  const keys = /* @__PURE__ */ new Set();
  const touchBits = { p1: 0 };
  let trackId = 0;
  let p1Veh = 0;
  let p2Veh = 1;
  let twoPlayer = false;
  let isoMode = true;
  let rafId = 0;
  let destroyed = false;
  setText(root, "[data-skid-status]", "LOADING BLOOD WASM\u2026");
  let exports;
  try {
    const res = await fetch("/games/skidmarks/skidmarks.wasm");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const bytes = await res.arrayBuffer();
    const instantiated = await WebAssembly.instantiate(bytes);
    exports = instantiated.instance.exports;
    if (exports.__wasm_call_ctors) exports.__wasm_call_ctors();
  } catch {
    setText(root, "[data-skid-status]", "FAILED TO LOAD WASM");
    return;
  }
  if (destroyed) return;
  const width = exports.skid_width() >>> 0;
  const height = exports.skid_height() >>> 0;
  canvas.width = width;
  canvas.height = height;
  const fbBytes = width * height * 4;
  const fbPtr = exports.blood_alloc(fbBytes, 16) >>> 0;
  const hudPtr = exports.blood_alloc(HUD_BYTES, 16) >>> 0;
  const handle = exports.skid_create(trackId, p1Veh, p2Veh, twoPlayer ? 1 : 0);
  if (!fbPtr || !hudPtr || handle === 0n) {
    setText(root, "[data-skid-status]", "WASM ALLOC FAILED");
    return;
  }
  const imageData = ctx.createImageData(width, height);
  const finishOverlay = root.querySelector("[data-skid-finish]");
  function syncButtons() {
    root.querySelectorAll("[data-track]").forEach((btn) => {
      const active = Number(btn.dataset.track) === trackId;
      btn.dataset.active = active ? "true" : "false";
    });
    root.querySelectorAll("[data-p1-veh]").forEach((btn) => {
      const active = Number(btn.dataset.p1Veh) === p1Veh;
      btn.dataset.active = active ? "true" : "false";
    });
    root.querySelectorAll("[data-p2-veh]").forEach((btn) => {
      const active = Number(btn.dataset.p2Veh) === p2Veh;
      btn.dataset.active = active ? "true" : "false";
    });
    root.querySelectorAll("[data-mode]").forEach((btn) => {
      const active = btn.dataset.mode === "2p" === twoPlayer;
      btn.dataset.active = active ? "true" : "false";
    });
    const p2Row = root.querySelector("[data-p2-row]");
    if (p2Row instanceof HTMLElement) {
      p2Row.classList.toggle("hidden", !twoPlayer);
    }
    const p2Hud = root.querySelector("[data-p2-hud]");
    if (p2Hud instanceof HTMLElement) {
      p2Hud.classList.toggle("hidden", !twoPlayer);
    }
    setText(
      root,
      "[data-skid-track-label]",
      TRACK_NAMES[trackId] ?? TRACK_NAMES[0]
    );
  }
  function applyConfig() {
    exports.skid_configure(
      handle,
      trackId,
      p1Veh,
      p2Veh,
      twoPlayer ? 1 : 0
    );
    if (finishOverlay instanceof HTMLElement) {
      finishOverlay.classList.add("hidden");
    }
    syncButtons();
  }
  function restartRace() {
    exports.skid_restart(handle);
    if (finishOverlay instanceof HTMLElement) {
      finishOverlay.classList.add("hidden");
    }
  }
  const { signal } = abort;
  root.querySelectorAll("[data-track]").forEach((btn) => {
    btn.addEventListener(
      "click",
      () => {
        audio.unlock();
        trackId = Number(btn.dataset.track) || 0;
        applyConfig();
      },
      { signal }
    );
  });
  root.querySelectorAll("[data-p1-veh]").forEach((btn) => {
    btn.addEventListener(
      "click",
      () => {
        audio.unlock();
        p1Veh = Number(btn.dataset.p1Veh) || 0;
        applyConfig();
      },
      { signal }
    );
  });
  root.querySelectorAll("[data-p2-veh]").forEach((btn) => {
    btn.addEventListener(
      "click",
      () => {
        audio.unlock();
        p2Veh = Number(btn.dataset.p2Veh) || 0;
        applyConfig();
      },
      { signal }
    );
  });
  root.querySelectorAll("[data-mode]").forEach((btn) => {
    btn.addEventListener(
      "click",
      () => {
        audio.unlock();
        twoPlayer = btn.dataset.mode === "2p";
        applyConfig();
      },
      { signal }
    );
  });
  root.querySelectorAll("[data-skid-restart]").forEach((btn) => {
    btn.addEventListener(
      "click",
      () => {
        audio.unlock();
        restartRace();
      },
      { signal }
    );
  });
  root.querySelectorAll("[data-skid-next]").forEach((btn) => {
    btn.addEventListener(
      "click",
      () => {
        audio.unlock();
        trackId = (trackId + 1) % TRACK_NAMES.length;
        applyConfig();
      },
      { signal }
    );
  });
  const muteBtn = root.querySelector("[data-skid-mute]");
  muteBtn?.addEventListener(
    "click",
    () => {
      audio.unlock();
      audio.setMuted(!audio.isMuted());
      muteBtn.textContent = audio.isMuted() ? "sound: off" : "sound: on";
    },
    { signal }
  );
  const camBtn = root.querySelector("[data-skid-cam]");
  camBtn?.addEventListener(
    "click",
    () => {
      audio.unlock();
      isoMode = !isoMode;
      exports.skid_set_iso(handle, isoMode ? 1 : 0);
      camBtn.textContent = isoMode ? "view: iso [v]" : "view: top [v]";
    },
    { signal }
  );
  const fsBtn = root.querySelector("[data-skid-fs]");
  const stage = root.querySelector("[data-skid-stage]");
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
      touchBits.p1 |= bit;
    };
    const off = (e) => {
      e.preventDefault();
      touchBits.p1 &= ~bit;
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
        restartRace();
      } else if (e.code === "KeyN" && !e.repeat) {
        audio.unlock();
        trackId = (trackId + 1) % TRACK_NAMES.length;
        applyConfig();
      } else if (e.code === "KeyM" && !e.repeat && muteBtn) {
        audio.unlock();
        audio.setMuted(!audio.isMuted());
        muteBtn.textContent = audio.isMuted() ? "sound: off" : "sound: on";
      } else if (e.code === "KeyV" && !e.repeat && camBtn) {
        camBtn.click();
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
      touchBits.p1 = 0;
    },
    { signal }
  );
  function readInputs() {
    let p1 = touchBits.p1;
    let p2 = 0;
    const wasd = (keys.has("KeyW") ? INPUT_UP : 0) | (keys.has("KeyS") ? INPUT_DOWN : 0) | (keys.has("KeyA") ? INPUT_LEFT : 0) | (keys.has("KeyD") ? INPUT_RIGHT : 0) | (keys.has("ShiftLeft") ? INPUT_DRIFT : 0);
    const arrows = (keys.has("ArrowUp") ? INPUT_UP : 0) | (keys.has("ArrowDown") ? INPUT_DOWN : 0) | (keys.has("ArrowLeft") ? INPUT_LEFT : 0) | (keys.has("ArrowRight") ? INPUT_RIGHT : 0) | (keys.has("Space") || keys.has("ShiftRight") ? INPUT_DRIFT : 0);
    if (twoPlayer) {
      p1 |= wasd;
      p2 |= arrows;
    } else {
      p1 |= wasd | arrows;
    }
    return { p1, p2 };
  }
  syncButtons();
  setText(root, "[data-skid-status]", "READY");
  let lastTs = performance.now();
  document.body.classList.add("is-playing");
  window.focus();
  let finishShown = false;
  function frame(ts) {
    if (destroyed) return;
    const dt = Math.min(0.05, Math.max(1e-3, (ts - lastTs) / 1e3));
    lastTs = ts;
    const { p1, p2 } = readInputs();
    exports.skid_step(handle, dt, p1, p2, hudPtr);
    exports.skid_render(handle, fbPtr, fbBytes);
    const fbView = new Uint8ClampedArray(exports.memory.buffer, fbPtr, fbBytes);
    imageData.data.set(fbView);
    ctx.putImageData(imageData, 0, 0);
    const hud = new Uint32Array(exports.memory.buffer, hudPtr, HUD_U32_COUNT);
    const phase = hud[0] ?? 0;
    const countdown = hud[1] ?? 0;
    const totalLaps = hud[4] ?? 3;
    const raceMs = hud[5] ?? 0;
    const p1Lap = hud[6] ?? 1;
    const p1Pos = hud[7] ?? 1;
    const p1Speed = hud[8] ?? 0;
    const p1Skid = hud[9] ?? 0;
    const p1Air = (hud[10] ?? 0) !== 0;
    const p1Surface = hud[11] ?? 2;
    const p1BestLap = hud[12] ?? 0;
    const p1Finish = hud[13] ?? 0;
    const p2Lap = hud[14] ?? 1;
    const p2Pos = hud[15] ?? 2;
    const p2Speed = hud[16] ?? 0;
    const p2Finish = hud[17] ?? 0;
    const sfxFlags = hud[18] ?? 0;
    const winnerIdx = hud[19] ?? 0;
    audio.trigger(sfxFlags);
    audio.updateContinuous(
      p1Speed,
      p1Skid,
      p1Air,
      p1Surface,
      phase !== PHASE_COUNTDOWN
    );
    const status = phase === PHASE_COUNTDOWN ? countdown > 0 ? `READY ${countdown}\u2026` : "GO!" : phase === PHASE_FINISHED ? "FINISHED" : p1Air ? "AIRBORNE!" : SURFACE_LABELS[p1Surface] ?? "TARMAC";
    setText(root, "[data-skid-status]", status);
    setText(root, "[data-skid-pos]", `${ordinal(p1Pos)} / 4`);
    setText(root, "[data-skid-lap]", `${Math.min(p1Lap, totalLaps)} / ${totalLaps}`);
    setText(root, "[data-skid-speed]", `${p1Speed} km/h`);
    setText(root, "[data-skid-time]", formatMs(raceMs));
    setText(root, "[data-skid-best]", formatMs(p1BestLap));
    if (twoPlayer) {
      setText(
        root,
        "[data-p2-hud]",
        `P2 ${ordinal(p2Pos)} \xB7 L${Math.min(p2Lap, totalLaps)}/${totalLaps} \xB7 ${p2Speed} km/h`
      );
    }
    if (phase === PHASE_FINISHED && !finishShown) {
      finishShown = true;
      if (finishOverlay instanceof HTMLElement) {
        document.body.classList.remove("is-playing");
        const winnerLabel = winnerIdx === 0 ? `P1 (${VEHICLE_NAMES[p1Veh]}) WINS!` : winnerIdx === 1 && twoPlayer ? `P2 (${VEHICLE_NAMES[p2Veh]}) WINS!` : `CPU ${winnerIdx} WINS`;
        setText(root, "[data-skid-finish-title]", winnerLabel);
        const summary = twoPlayer ? `P1 ${ordinal(p1Pos)} (${formatMs(p1Finish)}) \xB7 P2 ${ordinal(p2Pos)} (${formatMs(p2Finish)})` : `Finished ${ordinal(p1Pos)} in ${formatMs(p1Finish)} \xB7 Best lap ${formatMs(p1BestLap)}`;
        setText(root, "[data-skid-finish-sub]", summary);
        finishOverlay.classList.remove("hidden");
      }
    } else if (phase !== PHASE_FINISHED) {
      if (finishShown) document.body.classList.add("is-playing");
      finishShown = false;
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
        exports.skid_destroy(handle);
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
  if (d.action === "restart") document.querySelector("[data-skid-restart]")?.click();
  else if (d.action === "mute") document.querySelector("[data-skid-mute]")?.click();
  else if (d.action === "crt") document.body.classList.toggle("crt-on", !!d.value);
});
void bootSkidmarks();
