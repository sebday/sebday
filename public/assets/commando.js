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
const SFX_RIFLE = 1;
const SFX_HIT = 2;
const SFX_EXPLODE = 4;
const SFX_GRENADE = 8;
const SFX_PICKUP = 16;
const SFX_PLAYER_HIT = 32;
const SFX_STAGE = 64;
const SFX_ENEMY_FIRE = 128;
const SFX_BOSS = 256;
const SFX_EXTRACT = 512;
const HUD_U32_COUNT = 16;
const HUD_BYTES = HUD_U32_COUNT * 4;
const WEAPON_LABELS = {
  0: "RIFLE",
  1: "RAPID",
  2: "SPREAD"
};
class CommandoAudio {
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
    master.gain.value = this.muted ? 0 : 0.24;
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
        muted ? 0 : 0.24,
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
    if (flags & SFX_RIFLE) {
      this.sweep(980, 220, 0.055, "square", 0.14, now);
    }
    if (flags & SFX_HIT) {
      this.tone(420, 0.05, "square", 0.12, now);
    }
    if (flags & SFX_EXPLODE) {
      this.noise(0.28, 520, "lowpass", 0.38, now);
      this.sweep(180, 40, 0.26, "sawtooth", 0.22, now);
    }
    if (flags & SFX_GRENADE) {
      this.sweep(240, 90, 0.12, "triangle", 0.16, now);
    }
    if (flags & SFX_PICKUP) {
      this.tone(659.25, 0.06, "square", 0.18, now);
      this.tone(987.77, 0.1, "square", 0.18, now + 0.055);
    }
    if (flags & SFX_PLAYER_HIT) {
      this.noise(0.4, 700, "lowpass", 0.42, now);
      this.sweep(280, 46, 0.36, "square", 0.26, now);
    }
    if (flags & SFX_STAGE) {
      const notes = [392, 523.25, 659.25, 783.99];
      notes.forEach((f, idx) => {
        this.tone(f, 0.09, "square", 0.18, now + idx * 0.08);
      });
    }
    if (flags & SFX_ENEMY_FIRE) {
      this.sweep(620, 180, 0.05, "sawtooth", 0.08, now);
    }
    if (flags & SFX_BOSS) {
      this.tone(180, 0.08, "square", 0.2, now);
      this.tone(240, 0.1, "triangle", 0.16, now + 0.03);
    }
    if (flags & SFX_EXTRACT) {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, idx) => {
        this.tone(f, 0.12, "triangle", 0.22, now + idx * 0.09);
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
async function bootCommando() {
  if (activeSession) {
    activeSession.destroy();
    activeSession = void 0;
  }
  const rootNode = document.querySelector("[data-commando-root]");
  if (!(rootNode instanceof HTMLElement)) return;
  const root = rootNode;
  const canvasNode = root.querySelector("[data-cmd-canvas]");
  if (!(canvasNode instanceof HTMLCanvasElement)) return;
  const canvas = canvasNode;
  const ctxNode = canvas.getContext("2d", { alpha: false });
  if (!ctxNode) return;
  const ctx = ctxNode;
  const abort = new AbortController();
  const audio = new CommandoAudio();
  const keys = /* @__PURE__ */ new Set();
  const touchState = { bits: 0 };
  let rafId = 0;
  let destroyed = false;
  setText(root, "[data-cmd-status]", "LOADING BLOOD WASM\u2026");
  let exports;
  try {
    const res = await fetch("/games/commando/commando.wasm");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const bytes = await res.arrayBuffer();
    const instantiated = await WebAssembly.instantiate(bytes);
    exports = instantiated.instance.exports;
    if (exports.__wasm_call_ctors) exports.__wasm_call_ctors();
  } catch {
    setText(root, "[data-cmd-status]", "FAILED TO LOAD WASM");
    return;
  }
  if (destroyed) return;
  const width = exports.cmd_width() >>> 0;
  const height = exports.cmd_height() >>> 0;
  canvas.width = width;
  canvas.height = height;
  const fbBytes = width * height * 4;
  const fbPtr = exports.blood_alloc(fbBytes, 16) >>> 0;
  const hudPtr = exports.blood_alloc(HUD_BYTES, 16) >>> 0;
  const handle = exports.cmd_create();
  if (!fbPtr || !hudPtr || handle === 0n) {
    setText(root, "[data-cmd-status]", "WASM ALLOC FAILED");
    return;
  }
  const imageData = ctx.createImageData(width, height);
  const gameOverOverlay = root.querySelector("[data-cmd-gameover]");
  function restartGame() {
    exports.cmd_restart(handle);
    if (gameOverOverlay instanceof HTMLElement) {
      gameOverOverlay.classList.add("hidden");
    }
  }
  const { signal } = abort;
  root.querySelectorAll("[data-cmd-restart]").forEach((btn) => {
    btn.addEventListener(
      "click",
      () => {
        audio.unlock();
        restartGame();
      },
      { signal }
    );
  });
  const muteBtn = root.querySelector("[data-cmd-mute]");
  muteBtn?.addEventListener(
    "click",
    () => {
      audio.unlock();
      audio.setMuted(!audio.isMuted());
      muteBtn.textContent = audio.isMuted() ? "sound: off" : "sound: on";
    },
    { signal }
  );
  const fsBtn = root.querySelector("[data-cmd-fs]");
  const stage = root.querySelector("[data-cmd-stage]");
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
    if (keys.has("KeyX") || keys.has("KeyB") || keys.has("ShiftLeft") || keys.has("ShiftRight")) {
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
    exports.cmd_step(handle, dt, input, hudPtr);
    exports.cmd_render(handle, fbPtr, fbBytes);
    const fbView = new Uint8ClampedArray(exports.memory.buffer, fbPtr, fbBytes);
    imageData.data.set(fbView);
    ctx.putImageData(imageData, 0, 0);
    const hud = new Uint32Array(exports.memory.buffer, hudPtr, HUD_U32_COUNT);
    const phase = hud[0] ?? 0;
    const score = hud[1] ?? 0;
    const highScore = hud[2] ?? 0;
    const stageNum = hud[3] ?? 1;
    const lives = hud[4] ?? 0;
    const grenades = hud[5] ?? 0;
    const weapon = hud[6] ?? 0;
    const enemiesLeft = hud[7] ?? 0;
    const sfxFlags = hud[8] ?? 0;
    const bossHp = hud[9] ?? 0;
    const progress = hud[11] ?? 0;
    const extractReady = (hud[15] ?? 0) !== 0;
    audio.trigger(sfxFlags);
    const status = phase === PHASE_GAME_OVER ? "GAME OVER" : phase === PHASE_VICTORY ? "MISSION COMPLETE" : phase === PHASE_STAGE_CLEAR ? "STAGE CLEAR" : phase === PHASE_INTRO ? `STAGE ${stageNum}` : extractReady ? "EXTRACT" : bossHp > 0 && progress > 78 ? `BOSS ${bossHp}` : `HOSTILES ${enemiesLeft}`;
    setText(root, "[data-cmd-score]", String(score).padStart(6, "0"));
    setText(root, "[data-cmd-hi]", String(highScore).padStart(6, "0"));
    setText(root, "[data-cmd-stage-num]", String(stageNum));
    setText(root, "[data-cmd-lives]", String(lives));
    setText(root, "[data-cmd-grenades]", String(grenades));
    setText(root, "[data-cmd-weapon]", WEAPON_LABELS[weapon] ?? "RIFLE");
    setText(root, "[data-cmd-status]", status);
    const ended = phase === PHASE_GAME_OVER || phase === PHASE_VICTORY;
    if (ended && !overlayShown) {
      overlayShown = true;
      if (gameOverOverlay instanceof HTMLElement) {
        setText(root, "[data-cmd-overlay-title]", phase === PHASE_VICTORY ? "MISSION COMPLETE" : "GAME OVER");
        setText(
          root,
          "[data-cmd-gameover-sub]",
          `Final Score ${score.toLocaleString()} \xB7 Stage ${stageNum} \xB7 Hi-Score ${highScore.toLocaleString()}`
        );
        document.body.classList.remove("is-playing");
        gameOverOverlay.classList.remove("hidden");
      }
    } else if (!ended) {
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
        exports.cmd_destroy(handle);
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
  if (d.action === "restart") document.querySelector("[data-cmd-restart]")?.click();
  else if (d.action === "mute") document.querySelector("[data-cmd-mute]")?.click();
  else if (d.action === "crt") document.body.classList.toggle("crt-on", !!d.value);
});
void bootCommando();
