const INPUT_LEFT = 1;
const INPUT_RIGHT = 2;
const INPUT_FIRE = 4;
const INPUT_BOMB = 8;
const INPUT_UP = 16;
const INPUT_DOWN = 32;
const PHASE_WAVE_INTRO = 0;
const PHASE_SHOP = 2;
const PHASE_GAME_OVER = 3;
const SFX_LASER = 1;
const SFX_ALIEN_POP = 2;
const SFX_BOSS_CLANG = 4;
const SFX_TRACTOR = 8;
const SFX_COIN = 16;
const SFX_POWERUP = 32;
const SFX_SMART_BOMB = 64;
const SFX_PLAYER_EXPLODE = 128;
const SFX_WAVE_FANFARE = 256;
const SFX_BUY = 512;
const SFX_BUY_FAIL = 1024;
const SFX_RESCUE = 2048;
const HUD_U32_COUNT = 18;
const HUD_BYTES = HUD_U32_COUNT * 4;
const SHOP_COSTS = {
  1: 120,
  2: 260,
  3: 100,
  4: 90,
  5: 110,
  6: 220
};
const WEAPON_LABELS = {
  1: "SINGLE",
  2: "TWIN",
  3: "TRIPLE",
  4: "QUAD PLASMA"
};
class AmigaGalagaAudio {
  ctx;
  master;
  noiseBuf;
  tractorGain;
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
    const tractorOsc = ctx.createOscillator();
    tractorOsc.type = "triangle";
    tractorOsc.frequency.value = 260;
    const tractorLfo = ctx.createOscillator();
    tractorLfo.type = "sine";
    tractorLfo.frequency.value = 8.5;
    const lfoDepth = ctx.createGain();
    lfoDepth.gain.value = 95;
    tractorLfo.connect(lfoDepth);
    lfoDepth.connect(tractorOsc.frequency);
    const tractorGain = ctx.createGain();
    tractorGain.gain.value = 0;
    tractorOsc.connect(tractorGain);
    tractorGain.connect(master);
    tractorOsc.start();
    tractorLfo.start();
    this.ctx = ctx;
    this.master = master;
    this.noiseBuf = noiseBuf;
    this.tractorGain = tractorGain;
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
  updateTractor(active) {
    if (!this.ctx || !this.tractorGain) return;
    const target = active && !this.muted ? 0.22 : 0;
    this.tractorGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.04);
  }
  trigger(flags) {
    if (!this.ctx || !this.master || this.muted || flags === 0) return;
    const now = this.ctx.currentTime;
    if (flags & SFX_LASER) {
      this.sweep(1240, 310, 0.075, "square", 0.16, now);
    }
    if (flags & SFX_ALIEN_POP) {
      this.sweep(480, 110, 0.11, "sawtooth", 0.22, now);
      this.noise(0.1, 1400, "bandpass", 0.2, now);
    }
    if (flags & SFX_BOSS_CLANG) {
      this.tone(720, 0.08, "square", 0.24, now);
      this.tone(1080, 0.11, "triangle", 0.22, now + 0.03);
    }
    if (flags & SFX_TRACTOR) {
      this.sweep(180, 420, 0.22, "triangle", 0.2, now);
    }
    if (flags & SFX_COIN) {
      this.tone(987.77, 0.06, "square", 0.18, now);
      this.tone(1318.5, 0.12, "square", 0.2, now + 0.055);
    }
    if (flags & SFX_POWERUP) {
      this.tone(523.25, 0.07, "square", 0.2, now);
      this.tone(659.25, 0.07, "square", 0.2, now + 0.065);
      this.tone(783.99, 0.07, "square", 0.22, now + 0.13);
      this.tone(1046.5, 0.16, "square", 0.24, now + 0.195);
    }
    if (flags & SFX_SMART_BOMB) {
      this.noise(0.58, 420, "lowpass", 0.52, now);
      this.sweep(240, 34, 0.55, "sawtooth", 0.36, now);
    }
    if (flags & SFX_PLAYER_EXPLODE) {
      this.noise(0.46, 780, "lowpass", 0.45, now);
      this.sweep(320, 42, 0.42, "square", 0.3, now);
    }
    if (flags & SFX_WAVE_FANFARE) {
      const notes = [392, 523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, idx) => {
        this.tone(f, idx === 4 ? 0.24 : 0.085, "square", 0.2, now + idx * 0.085);
      });
    }
    if (flags & SFX_BUY) {
      this.tone(659.25, 0.06, "triangle", 0.22, now);
      this.tone(880, 0.07, "triangle", 0.22, now + 0.06);
      this.tone(1318.5, 0.14, "square", 0.2, now + 0.12);
    }
    if (flags & SFX_BUY_FAIL) {
      this.tone(165, 0.12, "sawtooth", 0.2, now);
    }
    if (flags & SFX_RESCUE) {
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
      notes.forEach((f, idx) => {
        this.tone(f, 0.12, "triangle", 0.24, now + idx * 0.07);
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
      this.tractorGain = void 0;
    }
  }
}
let activeSession;
function setText(root, selector, value) {
  const el = root.querySelector(selector);
  if (el) el.textContent = value;
}
async function bootGalaga() {
  if (activeSession) {
    activeSession.destroy();
    activeSession = void 0;
  }
  const rootNode = document.querySelector("[data-galaga-root]");
  if (!(rootNode instanceof HTMLElement)) return;
  const root = rootNode;
  const canvasNode = root.querySelector("[data-gal-canvas]");
  if (!(canvasNode instanceof HTMLCanvasElement)) return;
  const canvas = canvasNode;
  const ctxNode = canvas.getContext("2d", { alpha: false });
  if (!ctxNode) return;
  const ctx = ctxNode;
  const abort = new AbortController();
  const audio = new AmigaGalagaAudio();
  const keys = /* @__PURE__ */ new Set();
  const touchState = { bits: 0 };
  let rafId = 0;
  let destroyed = false;
  setText(root, "[data-gal-status]", "LOADING BLOOD WASM\u2026");
  let exports;
  try {
    const res = await fetch("/games/galaga/galaga.wasm");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const bytes = await res.arrayBuffer();
    const instantiated = await WebAssembly.instantiate(bytes);
    exports = instantiated.instance.exports;
    if (exports.__wasm_call_ctors) exports.__wasm_call_ctors();
  } catch {
    setText(root, "[data-gal-status]", "FAILED TO LOAD WASM");
    return;
  }
  if (destroyed) return;
  const width = exports.gal_width() >>> 0;
  const height = exports.gal_height() >>> 0;
  canvas.width = width;
  canvas.height = height;
  const fbBytes = width * height * 4;
  const fbPtr = exports.blood_alloc(fbBytes, 16) >>> 0;
  const hudPtr = exports.blood_alloc(HUD_BYTES, 16) >>> 0;
  const handle = exports.gal_create();
  if (!fbPtr || !hudPtr || handle === 0n) {
    setText(root, "[data-gal-status]", "WASM ALLOC FAILED");
    return;
  }
  const imageData = ctx.createImageData(width, height);
  const gameOverOverlay = root.querySelector("[data-gal-gameover]");
  const shopBanner = root.querySelector("[data-gal-shop-banner]");
  const shopButtons = Array.from(
    root.querySelectorAll("[data-gal-buy]")
  );
  function restartGame() {
    exports.gal_restart(handle);
    if (gameOverOverlay instanceof HTMLElement) {
      gameOverOverlay.classList.add("hidden");
    }
    if (shopBanner instanceof HTMLElement) {
      shopBanner.classList.add("hidden");
    }
  }
  function buyItem(itemId) {
    audio.unlock();
    const ok = exports.gal_buy(handle, itemId);
    audio.trigger(ok ? SFX_BUY : SFX_BUY_FAIL);
  }
  function nextWave() {
    audio.unlock();
    exports.gal_next_wave(handle);
  }
  const { signal } = abort;
  shopButtons.forEach((btn) => {
    btn.addEventListener(
      "click",
      () => {
        const id = Number(btn.dataset.galBuy) || 0;
        if (id >= 1 && id <= 6) buyItem(id);
      },
      { signal }
    );
  });
  root.querySelectorAll("[data-gal-next]").forEach((btn) => {
    btn.addEventListener("click", nextWave, { signal });
  });
  root.querySelectorAll("[data-gal-restart]").forEach((btn) => {
    btn.addEventListener(
      "click",
      () => {
        audio.unlock();
        restartGame();
      },
      { signal }
    );
  });
  const muteBtn = root.querySelector("[data-gal-mute]");
  muteBtn?.addEventListener(
    "click",
    () => {
      audio.unlock();
      audio.setMuted(!audio.isMuted());
      muteBtn.textContent = audio.isMuted() ? "sound: off" : "sound: on";
    },
    { signal }
  );
  const fsBtn = root.querySelector("[data-gal-fs]");
  const stage = root.querySelector("[data-gal-stage]");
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
        if (e.code === "Digit1") buyItem(1);
        else if (e.code === "Digit2") buyItem(2);
        else if (e.code === "Digit3") buyItem(3);
        else if (e.code === "Digit4") buyItem(4);
        else if (e.code === "Digit5") buyItem(5);
        else if (e.code === "Digit6") buyItem(6);
        else if (e.code === "Enter" || e.code === "KeyN") nextWave();
        else if (e.code === "KeyR") restartGame();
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
  let gameOverShown = false;
  function syncShopUi(cash, weaponTier, dualFighter, fireRateLv, shield, bombs, lives, phase) {
    shopButtons.forEach((btn) => {
      const id = Number(btn.dataset.galBuy) || 0;
      const cost = SHOP_COSTS[id] ?? 9999;
      let maxed = false;
      let label = btn.dataset.baseLabel ?? "";
      if (id === 1) {
        if (weaponTier >= 2 && !dualFighter) {
          label = "Dual Fighter";
        } else if (weaponTier >= 2 && dualFighter) {
          maxed = true;
          label = "Dual Active";
        }
      } else if (id === 2) {
        if (weaponTier === 3) {
          label = "Quad Plasma";
        } else if (weaponTier >= 4) {
          maxed = true;
          label = "Quad Max";
        }
      } else if (id === 3 && fireRateLv >= 5) {
        maxed = true;
      } else if (id === 4 && shield >= 3) {
        maxed = true;
      } else if (id === 5 && bombs >= 5) {
        maxed = true;
      } else if (id === 6 && lives >= 6) {
        maxed = true;
      }
      const labelEl = btn.querySelector("[data-shop-name]");
      if (labelEl && label) labelEl.textContent = label;
      const affordable = !maxed && cash >= cost && phase !== PHASE_GAME_OVER;
      btn.dataset.affordable = affordable ? "true" : "false";
      btn.dataset.maxed = maxed ? "true" : "false";
      btn.disabled = !affordable;
    });
  }
  function frame(ts) {
    if (destroyed) return;
    const dt = Math.min(0.05, Math.max(1e-3, (ts - lastTs) / 1e3));
    lastTs = ts;
    const input = readInput();
    exports.gal_step(handle, dt, input, hudPtr);
    exports.gal_render(handle, fbPtr, fbBytes);
    const fbView = new Uint8ClampedArray(exports.memory.buffer, fbPtr, fbBytes);
    imageData.data.set(fbView);
    ctx.putImageData(imageData, 0, 0);
    const hud = new Uint32Array(exports.memory.buffer, hudPtr, HUD_U32_COUNT);
    const phase = hud[0] ?? 0;
    const score = hud[1] ?? 0;
    const highScore = hud[2] ?? 0;
    const wave = hud[3] ?? 1;
    const cash = hud[4] ?? 0;
    const lives = hud[5] ?? 0;
    const bombs = hud[6] ?? 0;
    const shield = hud[7] ?? 0;
    const weaponTier = hud[8] ?? 1;
    const dualFighter = (hud[9] ?? 0) !== 0;
    const fireRateLv = hud[10] ?? 1;
    const speedLv = hud[11] ?? 1;
    const scoreMult = hud[12] ?? 1;
    const isMeteor = (hud[13] ?? 0) !== 0;
    const enemiesLeft = hud[14] ?? 0;
    const sfxFlags = hud[15] ?? 0;
    const tractorActive = (hud[16] ?? 0) !== 0;
    const waveTimerMs = hud[17] ?? 0;
    audio.trigger(sfxFlags);
    audio.updateTractor(tractorActive);
    const status = phase === PHASE_GAME_OVER ? "GAME OVER" : phase === PHASE_SHOP ? `SHOP \xB7 NEXT IN ${Math.ceil(waveTimerMs / 1e3)}s` : phase === PHASE_WAVE_INTRO ? isMeteor ? "METEOR STORM!" : `STAGE ${wave}` : tractorActive ? "TRACTOR BEAM!" : isMeteor ? `METEORS: ${enemiesLeft}` : `ALIENS: ${enemiesLeft}`;
    setText(root, "[data-gal-score]", String(score).padStart(6, "0"));
    setText(root, "[data-gal-hi]", String(highScore).padStart(6, "0"));
    setText(root, "[data-gal-wave]", String(wave));
    setText(root, "[data-gal-cash]", `$${cash}`);
    setText(root, "[data-gal-lives]", String(lives));
    setText(root, "[data-gal-bombs]", String(bombs));
    setText(root, "[data-gal-shield]", String(shield));
    setText(
      root,
      "[data-gal-weapon]",
      (WEAPON_LABELS[weaponTier] ?? "SINGLE") + (dualFighter ? " \xD72" : "")
    );
    setText(root, "[data-gal-firerate]", `LV ${fireRateLv}/5`);
    setText(root, "[data-gal-speed]", `LV ${speedLv}/4`);
    setText(root, "[data-gal-mult]", scoreMult > 1 ? "2X ACTIVE" : "1X");
    setText(root, "[data-gal-status]", status);
    syncShopUi(
      cash,
      weaponTier,
      dualFighter,
      fireRateLv,
      shield,
      bombs,
      lives,
      phase
    );
    if (shopBanner instanceof HTMLElement) {
      shopBanner.classList.toggle("hidden", phase !== PHASE_SHOP);
    }
    if (phase === PHASE_GAME_OVER && !gameOverShown) {
      gameOverShown = true;
      if (gameOverOverlay instanceof HTMLElement) {
        setText(
          root,
          "[data-gal-gameover-sub]",
          `Final Score ${score.toLocaleString()} \xB7 Reached Wave ${wave} \xB7 Hi-Score ${highScore.toLocaleString()}`
        );
        document.body.classList.remove("is-playing");
        gameOverOverlay.classList.remove("hidden");
      }
    } else if (phase !== PHASE_GAME_OVER) {
      if (gameOverShown) document.body.classList.add("is-playing");
      gameOverShown = false;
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
        exports.gal_destroy(handle);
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
  if (d.action === "restart") document.querySelector("[data-gal-restart]")?.click();
  else if (d.action === "mute") document.querySelector("[data-gal-mute]")?.click();
  else if (d.action === "crt") document.body.classList.toggle("crt-on", !!d.value);
});
void bootGalaga();
