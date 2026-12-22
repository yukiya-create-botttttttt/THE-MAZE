/* =====================================================================
   THE MAZE — 未知迷域
   第一人稱 3D 恐怖迷宮逃脫（Three.js + Web Audio API + BFS AI）
   ===================================================================== */

(function () {
  "use strict";

  // -------------------------------------------------------------------
  // 1. 常數與固定迷宮地圖（19 x 19，確保起點與出口可通行且具迴路）
  // -------------------------------------------------------------------
  const CELL_SIZE = 4.0;
  const WALL_HEIGHT = 3.8;
  const PLAYER_EYE_HEIGHT = 1.68;
  const PLAYER_RADIUS = 0.62;
  const PLAYER_SPEED = 4.55;
  const MONSTER_PATROL_SPEED = 2.65;
  const MONSTER_SEARCH_SPEED = 3.1;
  const MONSTER_CHASE_SPEED = 3.78;
  const MONSTER_CATCH_DIST = 1.2;
  const EXIT_REACH_DIST = 1.48;

  // 1 = 牆壁, 0 = 通道
  const MAZE_MAP = [
    [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
    [1,0,0,0,1,0,0,0,0,0,1,0,0,0,0,0,0,0,1],
    [1,0,1,0,1,0,1,1,1,0,1,0,1,1,1,1,1,0,1],
    [1,0,1,0,0,0,1,0,0,0,0,0,1,0,1,0,0,0,1],
    [1,0,1,1,1,0,1,0,1,1,1,1,1,0,1,0,1,1,1],
    [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0,0,0,1],
    [1,1,1,0,1,1,1,0,1,0,1,0,1,1,1,0,1,0,1],
    [1,0,0,0,0,0,1,0,0,0,1,0,0,0,0,0,1,0,1],
    [1,0,1,1,1,0,1,1,1,0,1,1,1,0,1,1,1,0,1],
    [1,0,1,0,0,0,0,0,1,0,0,0,0,0,1,0,0,0,1],
    [1,0,1,0,1,1,1,0,1,1,1,0,1,1,1,0,1,1,1],
    [1,0,0,0,1,0,0,0,0,0,1,0,0,0,0,0,1,0,1],
    [1,1,1,0,1,0,1,1,1,0,1,1,1,1,1,0,1,0,1],
    [1,0,0,0,0,0,1,0,0,0,0,0,1,0,1,0,1,0,1],
    [1,0,1,1,1,0,1,0,1,1,1,0,1,0,1,0,1,0,1],
    [1,0,1,0,0,0,0,0,1,0,0,0,1,0,0,0,1,0,1],
    [1,0,1,0,1,1,1,1,1,0,1,1,1,1,1,0,1,0,1],
    [1,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,1],
    [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1]
  ];

  const ROWS = MAZE_MAP.length;
  const COLS = MAZE_MAP[0].length;
  const START_CELL = { c: 1, r: 17 };
  const EXIT_CELL = { c: 17, r: 1 };
  const MONSTER_START_CELL = { c: 13, r: 5 };

  // 燈具配置（交叉口與轉角，使用少量動態 PointLight 池以確保手機流暢）
  const LIGHT_CELLS = [
    { c: 1, r: 16, warm: true, flicker: 0.15 },
    { c: 1, r: 13, warm: false, flicker: 0.45 },
    { c: 5, r: 13, warm: true, flicker: 0.0 },
    { c: 3, r: 9, warm: false, flicker: 0.25 },
    { c: 9, r: 9, warm: true, flicker: 0.55 },
    { c: 13, r: 7, warm: false, flicker: 0.0 },
    { c: 7, r: 5, warm: true, flicker: 0.35 },
    { c: 11, r: 3, warm: false, flicker: 0.2 },
    { c: 5, r: 1, warm: true, flicker: 0.0 },
    { c: 11, r: 11, warm: true, flicker: 0.4 },
    { c: 15, r: 11, warm: false, flicker: 0.1 },
    { c: 11, r: 17, warm: true, flicker: 0.25 },
    { c: 17, r: 9, warm: false, flicker: 0.5 },
    { c: 1, r: 5, warm: true, flicker: 0.3 },
    { c: 15, r: 3, warm: false, flicker: 0.15 }
  ];

  // -------------------------------------------------------------------
  // 2. DOM 參照
  // -------------------------------------------------------------------
  const canvas = document.getElementById("game-canvas");
  const webglErrorEl = document.getElementById("webgl-error");

  const menuScreen = document.getElementById("menu-screen");
  const pauseScreen = document.getElementById("pause-screen");
  const loseScreen = document.getElementById("lose-screen");
  const winScreen = document.getElementById("win-screen");
  const howtoScreen = document.getElementById("howto-screen");
  const settingsScreen = document.getElementById("settings-screen");

  const hud = document.getElementById("hud");
  const hudTimer = document.getElementById("hud-timer");
  const hudWarning = document.getElementById("hud-warning");
  const warningEn = document.getElementById("warning-en");
  const warningZh = document.getElementById("warning-zh");
  const fxDanger = document.getElementById("fx-danger");
  const fxDamageFlash = document.getElementById("fx-damage-flash");
  const pauseReason = document.getElementById("pause-reason");
  const loseTimeEl = document.getElementById("lose-time");
  const winTimeEl = document.getElementById("win-time");
  const muteStateIcon = document.getElementById("mute-state-icon");
  const btnMute = document.getElementById("btn-mute");
  const rotateHint = document.getElementById("rotate-hint");

  const touchControls = document.getElementById("touch-controls");
  const touchLookZone = document.getElementById("touch-look-zone");
  const joystickZone = document.getElementById("joystick-zone");
  const joystickKnob = document.getElementById("joystick-knob");

  const optMute = document.getElementById("opt-mute");
  const optVolume = document.getElementById("opt-volume");
  const optVolumeVal = document.getElementById("opt-volume-val");
  const optSens = document.getElementById("opt-sens");
  const optSensVal = document.getElementById("opt-sens-val");
  const optBright = document.getElementById("opt-bright");
  const optBrightVal = document.getElementById("opt-bright-val");
  const optFx = document.getElementById("opt-fx");
  const optQuality = document.getElementById("opt-quality");

  // -------------------------------------------------------------------
  // 3. 工具與設定持久化
  // -------------------------------------------------------------------
  const STORAGE_KEY = "the_maze_settings_v1";
  const settings = {
    muted: false,
    volume: 0.8,
    sensitivity: 1.0,
    brightness: 1.0,
    fxEnabled: true,
    quality: "auto"
  };

  function loadSettings() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (typeof parsed.muted === "boolean") settings.muted = parsed.muted;
        if (typeof parsed.volume === "number") settings.volume = Math.max(0, Math.min(1, parsed.volume));
        if (typeof parsed.sensitivity === "number") settings.sensitivity = Math.max(0.4, Math.min(2.2, parsed.sensitivity));
        if (typeof parsed.brightness === "number") settings.brightness = Math.max(0.7, Math.min(1.5, parsed.brightness));
        if (typeof parsed.fxEnabled === "boolean") settings.fxEnabled = parsed.fxEnabled;
        if (["auto", "retro", "high"].includes(parsed.quality)) settings.quality = parsed.quality;
      }
    } catch (_) {
      // 忽略瀏覽器儲存限制
    }
    syncSettingsUI();
  }

  function saveSettings() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch (_) {
      // 忽略瀏覽器儲存限制
    }
  }

  function syncSettingsUI() {
    optMute.checked = settings.muted;
    optVolume.value = Math.round(settings.volume * 100);
    optVolumeVal.textContent = `${Math.round(settings.volume * 100)}%`;
    optSens.value = settings.sensitivity.toFixed(1);
    optSensVal.textContent = `${settings.sensitivity.toFixed(1)}×`;
    optBright.value = Math.round(settings.brightness * 100);
    optBrightVal.textContent = `${Math.round(settings.brightness * 100)}%`;
    optFx.checked = settings.fxEnabled;
    optQuality.value = settings.quality;

    document.body.classList.toggle("fx-off", !settings.fxEnabled);
    muteStateIcon.textContent = settings.muted ? "MUTED" : "SFX ON";
    btnMute.classList.toggle("is-muted", settings.muted);

    applyBrightnessAndQuality();
    if (audio) audio.applyVolume();
  }

  function formatTime(sec) {
    const total = Math.max(0, Math.floor(sec));
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  function cellToWorld(c, r) {
    return {
      x: (c - COLS / 2 + 0.5) * CELL_SIZE,
      z: (r - ROWS / 2 + 0.5) * CELL_SIZE
    };
  }

  function worldToCell(x, z) {
    return {
      c: Math.floor(x / CELL_SIZE + COLS / 2),
      r: Math.floor(z / CELL_SIZE + ROWS / 2)
    };
  }

  function isWall(c, r) {
    if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return true;
    return MAZE_MAP[r][c] === 1;
  }

  function isWalkable(c, r) {
    return !isWall(c, r);
  }

  function normalizeAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  // -------------------------------------------------------------------
  // 4. 裝置觸控偵測
  // -------------------------------------------------------------------
  let isTouchDevice =
    "ontouchstart" in window ||
    navigator.maxTouchPoints > 0 ||
    (window.matchMedia && window.matchMedia("(pointer: coarse)").matches);
  let rotateHintDismissed = false;

  function updateTouchMode(forceTouch) {
    if (forceTouch) isTouchDevice = true;
    document.body.classList.toggle("is-touch", isTouchDevice);
    if (gameState === "playing") {
      touchControls.classList.toggle("hidden", !isTouchDevice);
    } else {
      touchControls.classList.add("hidden");
    }
    updateRotateHint();
  }

  function updateRotateHint() {
    const portrait = window.innerHeight > window.innerWidth;
    const show = isTouchDevice && portrait && gameState === "playing" && !rotateHintDismissed;
    rotateHint.classList.toggle("hidden", !show);
  }

  // -------------------------------------------------------------------
  // 5. Web Audio API 程序化恐怖音效系統
  // -------------------------------------------------------------------
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.ambientGain = null;
      this.noiseBuffer = null;
      this.ready = false;
      this.heartbeatTimer = 0;
      this.exitHumGain = null;
      this.lastSpottedAt = 0;
    }

    init() {
      if (this.ready) {
        if (this.ctx && this.ctx.state === "suspended") {
          this.ctx.resume().catch(() => {});
        }
        return;
      }
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;

      try {
        this.ctx = new AudioCtx();
      } catch (_) {
        return;
      }

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = settings.muted ? 0 : settings.volume;
      this.masterGain.connect(this.ctx.destination);

      // 建立 2 秒噪點緩衝區（供腳步與環境風噪使用）
      const sr = this.ctx.sampleRate;
      this.noiseBuffer = this.ctx.createBuffer(1, sr * 2, sr);
      const data = this.noiseBuffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < data.length; i++) {
        const white = Math.random() * 2 - 1;
        // 混合白噪與棕噪
        lastOut = (lastOut + 0.03 * white) / 1.03;
        data[i] = lastOut * 2.5 + white * 0.18;
      }

      this.setupAmbient();
      this.ready = true;
      this.applyVolume();
    }

    setupAmbient() {
      const ctx = this.ctx;
      this.ambientGain = ctx.createGain();
      this.ambientGain.gain.value = 0.0;
      this.ambientGain.connect(this.masterGain);

      // 低頻空氣壓迫噪聲
      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = this.noiseBuffer;
      noiseSrc.loop = true;

      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 150;
      lp.Q.value = 1.4;

      const noiseGain = ctx.createGain();
      noiseGain.gain.value = 0.24;

      noiseSrc.connect(lp);
      lp.connect(noiseGain);
      noiseGain.connect(this.ambientGain);
      noiseSrc.start();

      // 不和諧極低音嗡鳴
      const osc1 = ctx.createOscillator();
      osc1.type = "triangle";
      osc1.frequency.value = 46;

      const osc2 = ctx.createOscillator();
      osc2.type = "sine";
      osc2.frequency.value = 48.6;

      const lfo = ctx.createOscillator();
      lfo.type = "sine";
      lfo.frequency.value = 0.11;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 18;
      lfo.connect(lfoGain);
      lfoGain.connect(lp.frequency);

      const droneGain = ctx.createGain();
      droneGain.gain.value = 0.14;

      osc1.connect(droneGain);
      osc2.connect(droneGain);
      droneGain.connect(this.ambientGain);
      osc1.start();
      osc2.start();
      lfo.start();

      // 出口微弱安定共鳴音
      const exitOsc = ctx.createOscillator();
      exitOsc.type = "sine";
      exitOsc.frequency.value = 196;
      const exitOsc2 = ctx.createOscillator();
      exitOsc2.type = "sine";
      exitOsc2.frequency.value = 293.66;
      this.exitHumGain = ctx.createGain();
      this.exitHumGain.gain.value = 0;

      const exitLp = ctx.createBiquadFilter();
      exitLp.type = "lowpass";
      exitLp.frequency.value = 420;

      exitOsc.connect(exitLp);
      exitOsc2.connect(exitLp);
      exitLp.connect(this.exitHumGain);
      this.exitHumGain.connect(this.masterGain);
      exitOsc.start();
      exitOsc2.start();
    }

    applyVolume() {
      if (!this.ready || !this.masterGain) return;
      const now = this.ctx.currentTime;
      const target = settings.muted ? 0 : settings.volume;
      this.masterGain.gain.setTargetAtTime(target, now, 0.05);
    }

    setAmbientActive(active) {
      if (!this.ready || !this.ambientGain) return;
      const now = this.ctx.currentTime;
      this.ambientGain.gain.setTargetAtTime(active ? 0.85 : 0.18, now, 0.35);
      if (!active && this.exitHumGain) {
        this.exitHumGain.gain.setTargetAtTime(0, now, 0.25);
      }
    }

    updateExitProximity(dist) {
      if (!this.ready || !this.exitHumGain) return;
      const maxD = 22;
      const t = Math.max(0, 1 - dist / maxD);
      this.exitHumGain.gain.setTargetAtTime(t * t * 0.055, this.ctx.currentTime, 0.18);
    }

    playPlayerStep() {
      if (!this.ready || settings.muted) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;

      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 260 + Math.random() * 90;
      bp.Q.value = 1.6;

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.exponentialRampToValueAtTime(0.11, now + 0.014);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

      src.connect(bp);
      bp.connect(g);
      g.connect(this.masterGain);
      src.start(now, Math.random() * 1.2, 0.14);
    }

    playMonsterStep(dist) {
      if (!this.ready || settings.muted || dist > 30) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const att = Math.pow(Math.max(0, 1 - dist / 30), 1.65);

      // 沉重低音踏地
      const osc = ctx.createOscillator();
      osc.type = "sine";
      const baseFreq = 66 + Math.random() * 8;
      osc.frequency.setValueAtTime(baseFreq, now);
      osc.frequency.exponentialRampToValueAtTime(28, now + 0.22);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.exponentialRampToValueAtTime(Math.min(0.45, att * 0.42), now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);

      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.28);

      // 粗糙刮地雜音
      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 260;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.001, now);
      ng.gain.exponentialRampToValueAtTime(att * 0.12, now + 0.015);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      n.connect(lp);
      lp.connect(ng);
      ng.connect(this.masterGain);
      n.start(now, Math.random() * 1.2, 0.2);
    }

    playHeartbeat(intensity) {
      if (!this.ready || settings.muted || intensity <= 0.02) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;

      const beat = (offset, freq, vol) => {
        const osc = ctx.createOscillator();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + offset);
        osc.frequency.exponentialRampToValueAtTime(28, now + offset + 0.14);

        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now + offset);
        g.gain.exponentialRampToValueAtTime(vol, now + offset + 0.018);
        g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.16);

        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(now + offset);
        osc.stop(now + offset + 0.18);
      };

      const v = Math.min(0.42, 0.09 + intensity * 0.34);
      beat(0, 56, v);
      beat(0.19, 48, v * 0.68);
    }

    updateHeartbeat(dt, dist, isChasing) {
      if (!this.ready || settings.muted) return;
      const maxD = isChasing ? 32 : 20;
      if (dist > maxD && !isChasing) {
        this.heartbeatTimer = 0.2;
        return;
      }
      const proximity = Math.max(0, 1 - dist / maxD);
      const intensity = isChasing ? Math.max(0.65, proximity) : proximity * 0.85;
      const interval = Math.max(0.44, 1.18 - intensity * 0.72);

      this.heartbeatTimer -= dt;
      if (this.heartbeatTimer <= 0) {
        this.playHeartbeat(intensity);
        this.heartbeatTimer = interval;
      }
    }

    playSpotted() {
      if (!this.ready || settings.muted) return;
      const nowMs = performance.now();
      if (nowMs - this.lastSpottedAt < 5000) return;
      this.lastSpottedAt = nowMs;

      const ctx = this.ctx;
      const now = ctx.currentTime;
      // 不安的低頻金屬不諧和長音（非刺耳驚嚇）
      [92.5, 98.0, 138.6].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        osc.type = idx === 2 ? "sawtooth" : "triangle";
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.linearRampToValueAtTime(freq * 0.94, now + 1.3);

        const lp = ctx.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.setValueAtTime(520, now);
        lp.frequency.exponentialRampToValueAtTime(140, now + 1.35);

        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(idx === 2 ? 0.065 : 0.11, now + 0.12);
        g.gain.exponentialRampToValueAtTime(0.001, now + 1.45);

        osc.connect(lp);
        lp.connect(g);
        g.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 1.5);
      });
    }

    playLose() {
      if (!this.ready || settings.muted) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      [62, 65.5, 92].forEach((f, i) => {
        const osc = ctx.createOscillator();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(f, now);
        osc.frequency.exponentialRampToValueAtTime(f * 0.55, now + 1.5);

        const lp = ctx.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.value = 320;

        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.14 - i * 0.025, now + 0.06);
        g.gain.exponentialRampToValueAtTime(0.001, now + 1.6);

        osc.connect(lp);
        lp.connect(g);
        g.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 1.65);
      });
    }

    playWin() {
      if (!this.ready || settings.muted) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      [196, 246.94, 293.66, 392].forEach((f, i) => {
        const osc = ctx.createOscillator();
        osc.type = "sine";
        osc.frequency.setValueAtTime(f, now + i * 0.08);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now + i * 0.08);
        g.gain.linearRampToValueAtTime(0.075, now + i * 0.08 + 0.25);
        g.gain.exponentialRampToValueAtTime(0.001, now + 2.4);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(now + i * 0.08);
        osc.stop(now + 2.5);
      });
    }
  }

  const audio = new SoundEngine();

  // -------------------------------------------------------------------
  // 6. 程序化 PS1 / 混凝土材質生成（CanvasTexture，零外部圖片）
  // -------------------------------------------------------------------
  function hash2D(x, y) {
    const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return n - Math.floor(n);
  }

  function makePixelTexture(drawFn, size = 256, nearest = true) {
    const c = document.createElement("canvas");
    c.width = size;
    c.height = size;
    const ctx = c.getContext("2d");
    drawFn(ctx, size);
    const tex = new THREE.CanvasTexture(c);
    if (nearest) {
      tex.magFilter = THREE.NearestFilter;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
    }
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  function createConcreteWallTexture(variant) {
    return makePixelTexture((ctx, s) => {
      // 基礎混凝土灰
      const base = variant === 1 ? 66 : variant === 2 ? 72 : 76;
      ctx.fillStyle = `rgb(${base},${base - 1},${base - 3})`;
      ctx.fillRect(0, 0, s, s);

      // 粗糙顆粒與塊狀色斑（低解析感）
      const step = 4;
      for (let y = 0; y < s; y += step) {
        for (let x = 0; x < s; x += step) {
          const n = hash2D(x * 0.37 + variant * 19, y * 0.41);
          const n2 = hash2D(Math.floor(x / 16) + variant * 7, Math.floor(y / 16));
          const delta = (n - 0.5) * 26 + (n2 - 0.5) * 18;
          const v = Math.max(24, Math.min(130, Math.round(base + delta)));
          ctx.fillStyle = `rgb(${v},${v - 1},${v - 2})`;
          ctx.fillRect(x, y, step, step);
        }
      }

      // 水平與垂直模板縫
      ctx.fillStyle = "rgba(18, 18, 18, 0.55)";
      ctx.fillRect(0, Math.floor(s * 0.5), s, 3);
      ctx.fillRect(Math.floor(s * 0.5), 0, 2, s);
      ctx.fillStyle = "rgba(145, 145, 140, 0.12)";
      ctx.fillRect(0, Math.floor(s * 0.5) + 3, s, 2);

      // 螺栓凹孔
      const bolts = [
        [24, 34], [s - 24, 34],
        [24, s * 0.5 - 24], [s - 24, s * 0.5 - 24],
        [24, s * 0.5 + 24], [s - 24, s * 0.5 + 24]
      ];
      ctx.fillStyle = "rgba(20, 20, 20, 0.65)";
      bolts.forEach(([bx, by]) => {
        ctx.fillRect(bx - 2, by - 2, 5, 5);
      });

      // 垂直水漬與髒污條紋
      for (let i = 0; i < 14; i++) {
        const sx = Math.floor(hash2D(i * 3.1 + variant, 1.9) * s);
        const w = 3 + Math.floor(hash2D(i, 7.3) * 10);
        const len = 45 + Math.floor(hash2D(i, 4.7) * 150);
        const grad = ctx.createLinearGradient(0, 0, 0, len);
        grad.addColorStop(0, "rgba(16, 16, 14, 0.42)");
        grad.addColorStop(1, "rgba(16, 16, 14, 0)");
        ctx.fillStyle = grad;
        ctx.fillRect(sx, 0, w, len);
      }

      // 底部深色踢腳線與潮濕暈染
      const botGrad = ctx.createLinearGradient(0, s - 68, 0, s);
      botGrad.addColorStop(0, "rgba(12, 12, 12, 0)");
      botGrad.addColorStop(0.65, "rgba(12, 12, 12, 0.52)");
      botGrad.addColorStop(1, "rgba(8, 8, 8, 0.85)");
      ctx.fillStyle = botGrad;
      ctx.fillRect(0, s - 68, s, 68);

      // 頂部陰影邊緣
      const topGrad = ctx.createLinearGradient(0, 0, 0, 34);
      topGrad.addColorStop(0, "rgba(8, 8, 8, 0.72)");
      topGrad.addColorStop(1, "rgba(8, 8, 8, 0)");
      ctx.fillStyle = topGrad;
      ctx.fillRect(0, 0, s, 34);

      // 變體細節：淡淡的斑駁裂縫 / 警示編號 / 抓痕
      if (variant === 1) {
        ctx.strokeStyle = "rgba(16, 16, 16, 0.65)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(s * 0.28, s * 0.14);
        ctx.lineTo(s * 0.34, s * 0.36);
        ctx.lineTo(s * 0.31, s * 0.52);
        ctx.lineTo(s * 0.4, s * 0.76);
        ctx.stroke();

        // 暗淡警示線條
        ctx.fillStyle = "rgba(130, 38, 38, 0.34)";
        ctx.fillRect(18, s - 56, s - 36, 4);
      } else if (variant === 2) {
        ctx.fillStyle = "rgba(180, 180, 175, 0.22)";
        ctx.font = "bold 20px monospace";
        ctx.fillText("SEC-04", 26, s * 0.42);
        ctx.fillStyle = "rgba(180, 180, 175, 0.14)";
        ctx.fillRect(26, s * 0.44, 72, 2);

        // 微弱黃褐色鏽斑
        const rGrad = ctx.createRadialGradient(s * 0.74, s * 0.7, 4, s * 0.74, s * 0.7, 36);
        rGrad.addColorStop(0, "rgba(80, 38, 22, 0.38)");
        rGrad.addColorStop(1, "rgba(80, 38, 22, 0)");
        ctx.fillStyle = rGrad;
        ctx.fillRect(s * 0.5, s * 0.45, s * 0.5, s * 0.5);
      }
    }, 256, true);
  }

  function createFloorTexture() {
    return makePixelTexture((ctx, s) => {
      ctx.fillStyle = "#2b2b2b";
      ctx.fillRect(0, 0, s, s);

      const step = 4;
      for (let y = 0; y < s; y += step) {
        for (let x = 0; x < s; x += step) {
          const n = hash2D(x * 0.53, y * 0.47);
          const v = Math.round(34 + (n - 0.5) * 22);
          ctx.fillStyle = `rgb(${v},${v},${v})`;
          ctx.fillRect(x, y, step, step);
        }
      }

      // 地磚縫
      ctx.fillStyle = "rgba(10, 10, 10, 0.72)";
      ctx.fillRect(0, 0, s, 3);
      ctx.fillRect(0, s / 2, s, 3);
      ctx.fillRect(0, 0, 3, s);
      ctx.fillRect(s / 2, 0, 3, s);

      // 微弱反光潮濕斑塊
      const g = ctx.createRadialGradient(s * 0.35, s * 0.65, 8, s * 0.35, s * 0.65, 72);
      g.addColorStop(0, "rgba(18, 18, 18, 0.45)");
      g.addColorStop(1, "rgba(18, 18, 18, 0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);
    }, 256, true);
  }

  function createCeilingTexture() {
    return makePixelTexture((ctx, s) => {
      ctx.fillStyle = "#1b1b1b";
      ctx.fillRect(0, 0, s, s);

      const step = 4;
      for (let y = 0; y < s; y += step) {
        for (let x = 0; x < s; x += step) {
          const n = hash2D(x * 0.29, y * 0.71);
          const v = Math.round(24 + (n - 0.5) * 14);
          ctx.fillStyle = `rgb(${v},${v},${v})`;
          ctx.fillRect(x, y, step, step);
        }
      }

      // 天花板方格樑縫
      ctx.fillStyle = "rgba(6, 6, 6, 0.85)";
      for (let i = 0; i < 4; i++) {
        ctx.fillRect(0, i * (s / 4), s, 3);
        ctx.fillRect(i * (s / 4), 0, 3, s);
      }
    }, 128, true);
  }

  function createExitSignTexture() {
    return makePixelTexture((ctx, s) => {
      ctx.fillStyle = "#0b1410";
      ctx.fillRect(0, 0, s, s / 2);
      ctx.strokeStyle = "#638b72";
      ctx.lineWidth = 8;
      ctx.strokeRect(10, 10, s - 20, s / 2 - 20);

      ctx.fillStyle = "#a5d4b7";
      ctx.font = "bold 76px monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("EXIT", s / 2, s / 4 - 8);

      ctx.font = "bold 20px sans-serif";
      ctx.fillStyle = "#83b295";
      ctx.fillText("出 口", s / 2, s / 4 + 36);
    }, 256, true);
  }

  function createMonsterSkinTexture() {
    return makePixelTexture((ctx, s) => {
      ctx.fillStyle = "#191819";
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y += 4) {
        for (let x = 0; x < s; x += 4) {
          const n = hash2D(x * 0.6, y * 0.9);
          const v = Math.round(18 + n * 28);
          ctx.fillStyle = `rgb(${v + 4},${v},${v + 2})`;
          ctx.fillRect(x, y, 4, 4);
        }
      }
    }, 64, true);
  }

  // -------------------------------------------------------------------
  // 7. Three.js 場景、燈光、迷宮與怪物模型
  // -------------------------------------------------------------------
  let renderer, scene, camera, fog;
  let playerLight, exitLight, monsterLight;
  const pooledLights = [];
  const fixtureEntries = [];
  let exitBeaconMesh, exitPortalMesh;

  let monster = null;

  function initThree() {
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: false,
        powerPreference: "high-performance"
      });
    } catch (_) {
      webglErrorEl.classList.remove("hidden");
      return false;
    }

    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.setClearColor(0x070707, 1);

    scene = new THREE.Scene();
    fog = new THREE.FogExp2(0x070707, 0.088);
    scene.fog = fog;

    camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.12, 70);
    camera.rotation.order = "YXZ";
    scene.add(camera);

    // 基礎環境微光（確保貼圖細節可辨識但不破壞壓迫感）
    const hemi = new THREE.HemisphereLight(0x5f6468, 0x1a1918, 0.48);
    scene.add(hemi);

    // 玩家隨身極微弱照明（像微弱手電餘光，照亮眼前混凝土紋理）
    playerLight = new THREE.PointLight(0xd2cfc6, 1.05, 13.5, 1.75);
    camera.add(playerLight);

    // 建立少量動態池燈光（跟隨最靠近玩家的 4 盞天花板燈具，保證手機端極致流暢）
    for (let i = 0; i < 4; i++) {
      const pl = new THREE.PointLight(0xc9c2b2, 0.9, 13, 1.7);
      pl.position.set(0, -100, 0);
      scene.add(pl);
      pooledLights.push({ light: pl, entry: null });
    }

    buildMazeGeometry();
    buildExitArea();
    buildMonster();

    applyBrightnessAndQuality();
    window.addEventListener("resize", handleResize);
    handleResize();
    return true;
  }

  function applyBrightnessAndQuality() {
    if (!renderer || !fog) return;

    const b = settings.brightness;
    renderer.toneMapping = THREE.LinearToneMapping;
    renderer.toneMappingExposure = b;

    // 亮度提高時微微放寬霧氣密度，仍保有幽暗迷宮氛圍
    fog.density = Math.max(0.068, Math.min(0.105, 0.092 - (b - 1.0) * 0.032));
    if (playerLight) playerLight.intensity = 1.0 * b;

    const dpr = window.devicePixelRatio || 1;
    let mode = settings.quality;
    if (mode === "auto") {
      mode = isTouchDevice ? "retro" : "high";
    }

    if (mode === "retro") {
      renderer.setPixelRatio(Math.min(dpr, isTouchDevice ? 0.78 : 0.85));
      document.body.classList.add("retro-pixel");
    } else {
      renderer.setPixelRatio(Math.min(dpr, 1.5));
      document.body.classList.remove("retro-pixel");
    }
    renderer.setSize(window.innerWidth, window.innerHeight, false);
  }

  function handleResize() {
    if (!renderer || !camera) return;
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    applyBrightnessAndQuality();
    updateRotateHint();
  }

  function buildMazeGeometry() {
    const wallTex0 = createConcreteWallTexture(0);
    const wallTex1 = createConcreteWallTexture(1);
    const wallTex2 = createConcreteWallTexture(2);
    const floorTex = createFloorTexture();
    const ceilTex = createCeilingTexture();

    floorTex.repeat.set(COLS, ROWS);
    ceilTex.repeat.set(COLS, ROWS);

    const wallMats = [
      new THREE.MeshLambertMaterial({ map: wallTex0 }),
      new THREE.MeshLambertMaterial({ map: wallTex1 }),
      new THREE.MeshLambertMaterial({ map: wallTex2 })
    ];
    const pillarMat = new THREE.MeshLambertMaterial({ color: 0x3b3b3b, map: wallTex0 });

    const wallGeo = new THREE.BoxGeometry(CELL_SIZE, WALL_HEIGHT, CELL_SIZE);
    const pillarGeo = new THREE.BoxGeometry(0.42, WALL_HEIGHT, 0.42);

    // 地板與天花板
    const planeGeo = new THREE.PlaneGeometry(COLS * CELL_SIZE, ROWS * CELL_SIZE);
    const floorMat = new THREE.MeshLambertMaterial({ map: floorTex });
    const floor = new THREE.Mesh(planeGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0;
    scene.add(floor);

    const ceilMat = new THREE.MeshLambertMaterial({ map: ceilTex });
    const ceil = new THREE.Mesh(planeGeo, ceilMat);
    ceil.rotation.x = Math.PI / 2;
    ceil.position.y = WALL_HEIGHT;
    scene.add(ceil);

    // 牆壁方塊與牆角混凝土支柱（避免死板預設方塊感）
    const mazeGroup = new THREE.Group();
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (MAZE_MAP[r][c] === 1) {
          const pos = cellToWorld(c, r);
          const pick = hash2D(c * 1.7, r * 2.3);
          const matIdx = pick > 0.86 ? 2 : pick > 0.65 ? 1 : 0;
          const wall = new THREE.Mesh(wallGeo, wallMats[matIdx]);
          wall.position.set(pos.x, WALL_HEIGHT / 2, pos.z);
          mazeGroup.add(wall);
        } else {
          // 僅在相鄰角落加裝薄支柱，增添建築層次
          const pos = cellToWorld(c, r);
          if ((c + r) % 2 === 0 && isWall(c - 1, r) && isWall(c, r - 1)) {
            const p = new THREE.Mesh(pillarGeo, pillarMat);
            p.position.set(pos.x - CELL_SIZE * 0.48, WALL_HEIGHT / 2, pos.z - CELL_SIZE * 0.48);
            mazeGroup.add(p);
          }
        }
      }
    }
    scene.add(mazeGroup);

    // 天花板老舊燈具（低多邊形燈座 + 發光燈管）
    const housingGeo = new THREE.BoxGeometry(1.15, 0.12, 0.34);
    const tubeGeo = new THREE.BoxGeometry(0.96, 0.05, 0.14);
    const housingMat = new THREE.MeshLambertMaterial({ color: 0x222222 });

    LIGHT_CELLS.forEach((lc, idx) => {
      const pos = cellToWorld(lc.c, lc.r);
      const color = lc.warm ? 0xd9c7a4 : 0xadb8b8;

      const housing = new THREE.Mesh(housingGeo, housingMat);
      housing.position.set(pos.x, WALL_HEIGHT - 0.06, pos.z);
      if ((lc.c + lc.r) % 2 === 0) housing.rotation.y = Math.PI / 2;
      scene.add(housing);

      const tubeMat = new THREE.MeshBasicMaterial({ color });
      const tube = new THREE.Mesh(tubeGeo, tubeMat);
      tube.position.set(pos.x, WALL_HEIGHT - 0.13, pos.z);
      if ((lc.c + lc.r) % 2 === 0) tube.rotation.y = Math.PI / 2;
      scene.add(tube);

      fixtureEntries.push({
        x: pos.x,
        y: WALL_HEIGHT - 0.55,
        z: pos.z,
        color,
        baseIntensity: lc.warm ? 0.92 : 0.78,
        flicker: lc.flicker,
        seed: idx * 7.13 + 1.4,
        tubeMat
      });
    });

    // 在起點前方走廊加入一道微微閃爍的引導暗光
    const startPos = cellToWorld(START_CELL.c, START_CELL.r);
    const startFrameGeo = new THREE.BoxGeometry(CELL_SIZE * 0.98, 0.16, 0.16);
    const startFrameMat = new THREE.MeshBasicMaterial({ color: 0x2d2d2d });
    const startFloorMark = new THREE.Mesh(startFrameGeo, startFrameMat);
    startFloorMark.position.set(startPos.x, 0.01, startPos.z + CELL_SIZE * 0.42);
    scene.add(startFloorMark);
  }

  function buildExitArea() {
    const pos = cellToWorld(EXIT_CELL.c, EXIT_CELL.r);
    const exitGroup = new THREE.Group();
    exitGroup.position.set(pos.x, 0, pos.z);

    // 出口門框（位於北牆內側，朝南面向通道，也從西側通道清楚可見）
    const frameMat = new THREE.MeshLambertMaterial({ color: 0x1e2b24 });
    const glowMat = new THREE.MeshBasicMaterial({ color: 0x638b72 });
    const doorMat = new THREE.MeshBasicMaterial({ color: 0x3b634b });

    // 地面暗綠引導發光框
    const padGeo = new THREE.RingGeometry(0.95, 1.32, 4);
    const pad = new THREE.Mesh(padGeo, glowMat);
    pad.rotation.x = -Math.PI / 2;
    pad.rotation.z = Math.PI / 4;
    pad.position.y = 0.03;
    exitGroup.add(pad);

    // 門扇本體（貼在東牆與北牆交界角，呈現醒目出口光柱）
    const portalGeo = new THREE.BoxGeometry(1.75, 2.75, 0.18);
    exitPortalMesh = new THREE.Mesh(portalGeo, doorMat);
    exitPortalMesh.position.set(0, 1.38, -CELL_SIZE * 0.44);
    exitGroup.add(exitPortalMesh);

    const sideFrameGeo = new THREE.BoxGeometry(0.18, 2.9, 0.34);
    const leftPost = new THREE.Mesh(sideFrameGeo, frameMat);
    leftPost.position.set(-0.96, 1.45, -CELL_SIZE * 0.42);
    const rightPost = new THREE.Mesh(sideFrameGeo, frameMat);
    rightPost.position.set(0.96, 1.45, -CELL_SIZE * 0.42);
    const topPost = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.2, 0.34), frameMat);
    topPost.position.set(0, 2.86, -CELL_SIZE * 0.42);
    exitGroup.add(leftPost, rightPost, topPost);

    // EXIT 發光標示牌（雙向掛於出口上方，無論從西側或南側走來都能辨識）
    const signTex = createExitSignTexture();
    const signMat = new THREE.MeshBasicMaterial({ map: signTex });
    const signGeo = new THREE.PlaneGeometry(1.5, 0.72);

    const signSouth = new THREE.Mesh(signGeo, signMat);
    signSouth.position.set(0, 3.22, -CELL_SIZE * 0.32);
    exitGroup.add(signSouth);

    const signWest = new THREE.Mesh(signGeo, signMat);
    signWest.position.set(-CELL_SIZE * 0.15, 3.15, 0);
    signWest.rotation.y = -Math.PI / 2;
    exitGroup.add(signWest);

    // 懸浮暗綠信標
    const beaconGeo = new THREE.OctahedronGeometry(0.28, 0);
    exitBeaconMesh = new THREE.Mesh(beaconGeo, glowMat);
    exitBeaconMesh.position.set(0, 1.8, 0);
    exitGroup.add(exitBeaconMesh);

    // 出口專屬暗綠點光源
    exitLight = new THREE.PointLight(0x638b72, 1.85, 18, 1.5);
    exitLight.position.set(0, 2.2, 0.3);
    exitGroup.add(exitLight);

    scene.add(exitGroup);
  }

  function buildMonster() {
    const skinTex = createMonsterSkinTexture();
    const bodyMat = new THREE.MeshLambertMaterial({ color: 0x2a2526, map: skinTex });
    const darkMat = new THREE.MeshLambertMaterial({ color: 0x141214 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xe63535 });

    const root = new THREE.Group();
    const bodyPivot = new THREE.Group();
    root.add(bodyPivot);

    // 瘦高畸形低多邊形軀幹
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.25, 0.44), bodyMat);
    torso.position.set(0, 1.72, 0);
    torso.rotation.x = 0.16;
    bodyPivot.add(torso);

    // 隆起背脊與肋骨輪廓
    const hump = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), darkMat);
    hump.position.set(0, 2.2, -0.18);
    hump.scale.set(1.08, 0.9, 0.85);
    bodyPivot.add(hump);

    // 頭部組（可微微左右掃視）
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 2.48, 0.18);
    bodyPivot.add(headPivot);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.62, 0.5), bodyMat);
    head.position.set(0, 0.12, 0.05);
    head.rotation.z = 0.08;
    headPivot.add(head);

    const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.24), darkMat);
    jaw.position.set(0, -0.22, 0.12);
    headPivot.add(jaw);

    // 雙眼發光暗紅
    const eyeGeo = new THREE.BoxGeometry(0.085, 0.055, 0.06);
    const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
    leftEye.position.set(-0.11, 0.16, 0.3);
    const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
    rightEye.position.set(0.11, 0.16, 0.3);
    headPivot.add(leftEye, rightEye);

    // 長臂（關節垂地）
    const armGeo = new THREE.BoxGeometry(0.18, 1.48, 0.18);
    const clawGeo = new THREE.ConeGeometry(0.075, 0.28, 4);

    const leftArmPivot = new THREE.Group();
    leftArmPivot.position.set(-0.5, 2.18, 0.08);
    const leftArm = new THREE.Mesh(armGeo, bodyMat);
    leftArm.position.set(0, -0.68, 0);
    const leftClaw = new THREE.Mesh(clawGeo, darkMat);
    leftClaw.rotation.x = Math.PI;
    leftClaw.position.set(0, -1.48, 0.04);
    leftArmPivot.add(leftArm, leftClaw);
    bodyPivot.add(leftArmPivot);

    const rightArmPivot = new THREE.Group();
    rightArmPivot.position.set(0.5, 2.18, 0.08);
    const rightArm = new THREE.Mesh(armGeo, bodyMat);
    rightArm.position.set(0, -0.68, 0);
    const rightClaw = new THREE.Mesh(clawGeo, darkMat);
    rightClaw.rotation.x = Math.PI;
    rightClaw.position.set(0, -1.48, 0.04);
    rightArmPivot.add(rightArm, rightClaw);
    bodyPivot.add(rightArmPivot);

    // 長腿
    const legGeo = new THREE.BoxGeometry(0.22, 1.2, 0.24);
    const leftLegPivot = new THREE.Group();
    leftLegPivot.position.set(-0.22, 1.16, 0);
    const leftLeg = new THREE.Mesh(legGeo, darkMat);
    leftLeg.position.set(0, -0.58, 0);
    leftLegPivot.add(leftLeg);
    bodyPivot.add(leftLegPivot);

    const rightLegPivot = new THREE.Group();
    rightLegPivot.position.set(0.22, 1.16, 0);
    const rightLeg = new THREE.Mesh(legGeo, darkMat);
    rightLeg.position.set(0, -0.58, 0);
    rightLegPivot.add(rightLeg);
    bodyPivot.add(rightLegPivot);

    // 怪物紅眼微弱光暈
    monsterLight = new THREE.PointLight(0xb82424, 0.9, 7.5, 1.8);
    monsterLight.position.set(0, 2.55, 0.65);
    root.add(monsterLight);

    scene.add(root);

    const mStart = cellToWorld(MONSTER_START_CELL.c, MONSTER_START_CELL.r);
    monster = {
      mesh: root,
      bodyPivot,
      headPivot,
      leftArmPivot,
      rightArmPivot,
      leftLegPivot,
      rightLegPivot,
      eyeMat,
      x: mStart.x,
      z: mStart.z,
      yaw: Math.PI,
      state: "patrol", // patrol | search | chase
      path: [],
      pathTimer: 0,
      pauseTimer: 0,
      searchTimer: 0,
      lostSightTimer: 0,
      lastKnownCell: null,
      animPhase: 0,
      lastStepCycle: 0
    };
    monster.mesh.position.set(monster.x, 0, monster.z);
  }

  // -------------------------------------------------------------------
  // 8. BFS 網格尋路與視線判斷（絕不穿牆）
  // -------------------------------------------------------------------
  const DIRS = [
    { dc: 1, dr: 0 },
    { dc: -1, dr: 0 },
    { dc: 0, dr: 1 },
    { dc: 0, dr: -1 }
  ];

  function bfsPath(startC, startR, goalC, goalR) {
    if (startC === goalC && startR === goalR) return [];
    if (!isWalkable(goalC, goalR)) return [];

    const visited = new Uint8Array(ROWS * COLS);
    const parent = new Int16Array(ROWS * COLS).fill(-1);
    const queue = [];

    const startIdx = startR * COLS + startC;
    const goalIdx = goalR * COLS + goalC;
    visited[startIdx] = 1;
    queue.push(startIdx);

    let found = false;
    while (queue.length > 0) {
      const curr = queue.shift();
      if (curr === goalIdx) {
        found = true;
        break;
      }
      const cr = Math.floor(curr / COLS);
      const cc = curr % COLS;

      for (let i = 0; i < 4; i++) {
        const nc = cc + DIRS[i].dc;
        const nr = cr + DIRS[i].dr;
        if (!isWalkable(nc, nr)) continue;
        const ni = nr * COLS + nc;
        if (visited[ni]) continue;
        visited[ni] = 1;
        parent[ni] = curr;
        queue.push(ni);
      }
    }

    if (!found) return [];
    const path = [];
    let cur = goalIdx;
    while (cur !== startIdx && cur !== -1) {
      path.push({ c: cur % COLS, r: Math.floor(cur / COLS) });
      cur = parent[cur];
    }
    path.reverse();
    return path;
  }

  // 網格射線採樣檢查兩點之間是否無牆遮擋
  function hasLineOfSight(x1, z1, x2, z2) {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.05) return true;
    const steps = Math.ceil(dist / 0.45);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const px = x1 + dx * t;
      const pz = z1 + dz * t;
      const cell = worldToCell(px, pz);
      if (isWall(cell.c, cell.r)) return false;
    }
    return true;
  }

  function pickPatrolTarget(fromC, fromR) {
    const candidates = [];
    for (let r = 1; r < ROWS - 1; r++) {
      for (let c = 1; c < COLS - 1; c++) {
        if (!isWalkable(c, r)) continue;
        const d = Math.abs(c - fromC) + Math.abs(r - fromR);
        if (d >= 6) candidates.push({ c, r });
      }
    }
    if (candidates.length === 0) return { c: START_CELL.c, r: START_CELL.r };
    return candidates[Math.floor(Math.random() * candidates.length)];
  }

  // -------------------------------------------------------------------
  // 9. 遊戲狀態、玩家控制與碰撞判定
  // -------------------------------------------------------------------
  let gameState = "menu"; // menu | playing | paused | win | lose
  let prevModalReturn = "menu";
  let elapsedTime = 0;
  let lastFrameTime = performance.now();
  let menuClock = 0;
  let stepAccum = 0;
  let headBobPhase = 0;
  let headBobAmount = 0;
  let warningLockTimer = 0;
  let currentWarningKey = "exit";

  const player = {
    x: 0,
    z: 0,
    yaw: 0, // 0 朝北 (-Z)
    pitch: 0
  };

  // 鍵盤狀態
  const keys = Object.create(null);

  // 觸控搖桿與視角狀態
  const touchMove = { x: 0, y: 0, id: null, originX: 0, originY: 0 };
  const touchLook = { id: null, lastX: 0, lastY: 0 };

  function resetPlayer() {
    const sp = cellToWorld(START_CELL.c, START_CELL.r);
    player.x = sp.x;
    player.z = sp.z;
    player.yaw = 0; // 面朝北邊長走廊
    player.pitch = 0;
    stepAccum = 0;
    headBobPhase = 0;
    headBobAmount = 0;
    updateCameraTransform();
  }

  function resetMonster() {
    const mp = cellToWorld(MONSTER_START_CELL.c, MONSTER_START_CELL.r);
    monster.x = mp.x;
    monster.z = mp.z;
    monster.yaw = Math.PI;
    monster.state = "patrol";
    monster.path = [];
    monster.pathTimer = 0;
    monster.pauseTimer = 0.6;
    monster.searchTimer = 0;
    monster.lostSightTimer = 0;
    monster.lastKnownCell = null;
    monster.animPhase = 0;
    monster.lastStepCycle = 0;
    monster.mesh.position.set(monster.x, 0, monster.z);
    monster.mesh.rotation.y = monster.yaw;
  }

  function resetGame() {
    elapsedTime = 0;
    hudTimer.textContent = "00:00";
    warningLockTimer = 0;
    setWarning("exit", true);
    fxDanger.style.opacity = "0";
    fxDamageFlash.style.opacity = "0";
    clearInputs();
    resetPlayer();
    resetMonster();
  }

  function clearInputs() {
    for (const k in keys) keys[k] = false;
    touchMove.x = 0;
    touchMove.y = 0;
    touchMove.id = null;
    touchLook.id = null;
    joystickKnob.style.transform = "translate(0px, 0px)";
  }

  function resolveCircleWallCollision(x, z, radius) {
    let nx = x;
    let nz = z;
    const base = worldToCell(nx, nz);

    for (let r = base.r - 1; r <= base.r + 1; r++) {
      for (let c = base.c - 1; c <= base.c + 1; c++) {
        if (!isWall(c, r)) continue;
        const wc = cellToWorld(c, r);
        const half = CELL_SIZE / 2;
        const minX = wc.x - half;
        const maxX = wc.x + half;
        const minZ = wc.z - half;
        const maxZ = wc.z + half;

        const closestX = Math.max(minX, Math.min(nx, maxX));
        const closestZ = Math.max(minZ, Math.min(nz, maxZ));
        const dx = nx - closestX;
        const dz = nz - closestZ;
        const distSq = dx * dx + dz * dz;

        if (distSq < radius * radius) {
          const dist = Math.sqrt(distSq);
          if (dist > 0.0001) {
            const push = radius - dist;
            nx += (dx / dist) * push;
            nz += (dz / dist) * push;
          } else {
            // 極少見的中心重疊回退
            const left = Math.abs(nx - minX);
            const right = Math.abs(maxX - nx);
            const top = Math.abs(nz - minZ);
            const bot = Math.abs(maxZ - nz);
            const m = Math.min(left, right, top, bot);
            if (m === left) nx = minX - radius;
            else if (m === right) nx = maxX + radius;
            else if (m === top) nz = minZ - radius;
            else nz = maxZ + radius;
          }
        }
      }
    }

    return { x: nx, z: nz };
  }

  function updateCameraTransform() {
    const bobY = Math.sin(headBobPhase * 2) * 0.055 * headBobAmount;
    const bobX = Math.cos(headBobPhase) * 0.025 * headBobAmount;

    camera.position.set(
      player.x + Math.cos(player.yaw) * bobX,
      PLAYER_EYE_HEIGHT + bobY,
      player.z - Math.sin(player.yaw) * bobX
    );
    camera.rotation.y = player.yaw;
    camera.rotation.x = player.pitch;
    camera.rotation.z = Math.cos(headBobPhase) * 0.006 * headBobAmount;
  }

  function updatePlayer(dt) {
    let forward = 0;
    let strafe = 0;

    if (keys["KeyW"] || keys["ArrowUp"]) forward += 1;
    if (keys["KeyS"] || keys["ArrowDown"]) forward -= 1;
    if (keys["KeyD"] || keys["ArrowRight"]) strafe += 1;
    if (keys["KeyA"] || keys["ArrowLeft"]) strafe -= 1;

    // 結合手機虛擬搖桿
    if (Math.abs(touchMove.x) > 0.04 || Math.abs(touchMove.y) > 0.04) {
      strafe += touchMove.x;
      forward += -touchMove.y;
    }

    const len = Math.hypot(forward, strafe);
    if (len > 1) {
      forward /= len;
      strafe /= len;
    }

    const moving = len > 0.05;
    if (moving) {
      // Three.js 預設 yaw=0 朝向 -Z
      const fwdX = -Math.sin(player.yaw);
      const fwdZ = -Math.cos(player.yaw);
      const rightX = Math.cos(player.yaw);
      const rightZ = -Math.sin(player.yaw);

      const moveX = (fwdX * forward + rightX * strafe) * PLAYER_SPEED * dt;
      const moveZ = (fwdZ * forward + rightZ * strafe) * PLAYER_SPEED * dt;

      const resolved = resolveCircleWallCollision(player.x + moveX, player.z + moveZ, PLAYER_RADIUS);
      const movedDist = Math.hypot(resolved.x - player.x, resolved.z - player.z);
      player.x = resolved.x;
      player.z = resolved.z;

      const speedRatio = Math.min(1, movedDist / (PLAYER_SPEED * dt + 0.0001));
      headBobAmount += (speedRatio - headBobAmount) * Math.min(1, dt * 10);
      headBobPhase += dt * 4.9 * (0.4 + 0.6 * speedRatio);

      stepAccum += movedDist;
      if (stepAccum >= 2.05) {
        stepAccum = 0;
        audio.playPlayerStep();
      }
    } else {
      headBobAmount += (0 - headBobAmount) * Math.min(1, dt * 8);
      headBobPhase += dt * 0.8;
    }

    updateCameraTransform();
  }

  // -------------------------------------------------------------------
  // 10. 怪物 AI 與動畫更新（巡邏 / 搜尋 / 追逐）
  // -------------------------------------------------------------------
  function updateMonster(dt) {
    const m = monster;
    const dxToP = player.x - m.x;
    const dzToP = player.z - m.z;
    const distToP = Math.hypot(dxToP, dzToP);

    // 判斷是否看見玩家（距離 + 視角錐或極近聽覺 + 無牆遮擋）
    const los = distToP < 16.5 && hasLineOfSight(m.x, m.z, player.x, player.z);
    let spotted = false;
    if (los) {
      if (distToP < 6.0) {
        spotted = true; // 極近距離聽見腳步
      } else {
        const angleToPlayer = Math.atan2(dxToP, dzToP);
        const angleDiff = Math.abs(normalizeAngle(angleToPlayer - m.yaw));
        if (angleDiff < Math.PI * 0.52 || m.state === "chase") {
          spotted = true;
        }
      }
    }

    const pCell = worldToCell(player.x, player.z);
    const mCell = worldToCell(m.x, m.z);

    if (spotted) {
      if (m.state !== "chase") {
        audio.playSpotted();
      }
      m.state = "chase";
      m.lastKnownCell = { c: pCell.c, r: pCell.r };
      m.lostSightTimer = 0;
      m.pauseTimer = 0;
    } else if (m.state === "chase") {
      m.lostSightTimer += dt;
      if (m.lostSightTimer > 4.2) {
        m.state = "search";
        m.searchTimer = 4.0;
        m.path = m.lastKnownCell ? bfsPath(mCell.c, mCell.r, m.lastKnownCell.c, m.lastKnownCell.r) : [];
      }
    }

    // 依照狀態重新規劃 BFS 路徑
    m.pathTimer -= dt;
    if (m.state === "chase" && m.pathTimer <= 0) {
      m.pathTimer = 0.35;
      const target = spotted || !m.lastKnownCell ? pCell : m.lastKnownCell;
      m.path = bfsPath(mCell.c, mCell.r, target.c, target.r);
    } else if (m.state === "patrol" && m.pauseTimer <= 0 && m.path.length === 0) {
      const dest = pickPatrolTarget(mCell.c, mCell.r);
      m.path = bfsPath(mCell.c, mCell.r, dest.c, dest.r);
    }

    // 移動執行
    let speed = 0;
    if (m.state === "chase") {
      speed = MONSTER_CHASE_SPEED;
    } else if (m.state === "search") {
      speed = m.path.length > 0 ? MONSTER_SEARCH_SPEED : 0;
    } else if (m.pauseTimer > 0) {
      m.pauseTimer -= dt;
      speed = 0;
    } else {
      speed = MONSTER_PATROL_SPEED;
    }

    let isMoving = false;
    if (speed > 0) {
      let targetX = null;
      let targetZ = null;

      if (m.state === "chase" && spotted && distToP < 12) {
        // 視線暢通時直接朝玩家直線逼近（仍經牆體碰撞校正）
        targetX = player.x;
        targetZ = player.z;
      } else if (m.path.length > 0) {
        const nextCell = m.path[0];
        const nw = cellToWorld(nextCell.c, nextCell.r);
        targetX = nw.x;
        targetZ = nw.z;
        if (Math.hypot(targetX - m.x, targetZ - m.z) < 0.38) {
          m.path.shift();
          if (m.path.length === 0 && m.state === "patrol") {
            m.pauseTimer = 0.9 + Math.random() * 1.1;
          }
        }
      }

      if (targetX !== null) {
        const tx = targetX - m.x;
        const tz = targetZ - m.z;
        const d = Math.hypot(tx, tz);
        if (d > 0.05) {
          isMoving = true;
          const step = Math.min(d, speed * dt);
          const nextPos = resolveCircleWallCollision(
            m.x + (tx / d) * step,
            m.z + (tz / d) * step,
            0.55
          );
          m.x = nextPos.x;
          m.z = nextPos.z;

          const desiredYaw = Math.atan2(tx, tz);
          const diff = normalizeAngle(desiredYaw - m.yaw);
          m.yaw = normalizeAngle(m.yaw + diff * Math.min(1, dt * 6.5));
        }
      }
    }

    if (m.state === "search" && m.path.length === 0) {
      m.searchTimer -= dt;
      // 原地左右搜尋張望
      m.headPivot.rotation.y = Math.sin(m.searchTimer * 2.2) * 0.55;
      if (m.searchTimer <= 0) {
        m.state = "patrol";
        m.headPivot.rotation.y = 0;
        const dest = pickPatrolTarget(mCell.c, mCell.r);
        m.path = bfsPath(mCell.c, mCell.r, dest.c, dest.r);
      }
    } else if (m.state === "chase") {
      m.headPivot.rotation.y *= 0.85;
    } else {
      m.headPivot.rotation.y = Math.sin(m.animPhase * 0.45) * 0.22;
    }

    // 怪物低多邊形骨架動畫
    const animSpeed = m.state === "chase" ? 7.6 : isMoving ? 4.3 : 1.5;
    m.animPhase += dt * animSpeed;

    if (isMoving) {
      const swing = Math.sin(m.animPhase);
      const cycle = Math.floor(m.animPhase / Math.PI);
      if (cycle !== m.lastStepCycle) {
        m.lastStepCycle = cycle;
        audio.playMonsterStep(distToP);
      }

      m.leftLegPivot.rotation.x = swing * 0.48;
      m.rightLegPivot.rotation.x = -swing * 0.48;

      if (m.state === "chase") {
        // 追逐時前傾並舉起雙臂
        m.bodyPivot.rotation.x = 0.24;
        m.leftArmPivot.rotation.x = -1.05 + swing * 0.35;
        m.rightArmPivot.rotation.x = -1.05 - swing * 0.35;
      } else {
        m.bodyPivot.rotation.x = 0.08;
        m.leftArmPivot.rotation.x = -swing * 0.34 + 0.1;
        m.rightArmPivot.rotation.x = swing * 0.34 + 0.1;
      }
      m.bodyPivot.position.y = Math.abs(Math.cos(m.animPhase)) * 0.1;
      m.bodyPivot.rotation.z = swing * 0.055;
    } else {
      m.leftLegPivot.rotation.x *= 0.85;
      m.rightLegPivot.rotation.x *= 0.85;
      m.leftArmPivot.rotation.x = 0.12 + Math.sin(m.animPhase) * 0.06;
      m.rightArmPivot.rotation.x = 0.12 - Math.sin(m.animPhase) * 0.06;
      m.bodyPivot.rotation.x = 0.08;
      m.bodyPivot.rotation.z = Math.sin(m.animPhase * 0.6) * 0.03;
      m.bodyPivot.position.y = Math.sin(m.animPhase) * 0.04;
    }

    // 眼睛與危險光暈強度
    const eyePulse = m.state === "chase" ? 1.25 + Math.sin(performance.now() * 0.01) * 0.35 : 0.75;
    monsterLight.intensity = eyePulse * (m.state === "chase" ? 1.2 : 0.7);
    m.eyeMat.color.setHex(m.state === "chase" ? 0xff3b3b : 0xc42828);

    m.mesh.position.set(m.x, 0, m.z);
    m.mesh.rotation.y = m.yaw;

    // 玩家心跳音與紅暈警告
    audio.updateHeartbeat(dt, distToP, m.state === "chase");

    const dangerAlpha =
      m.state === "chase"
        ? Math.min(0.88, 0.35 + (1 - Math.min(1, distToP / 18)) * 0.55)
        : Math.max(0, 1 - distToP / 15) * 0.42;
    const pulse = m.state === "chase" ? 0.82 + Math.sin(performance.now() * 0.008) * 0.18 : 1;
    fxDanger.style.opacity = (dangerAlpha * pulse).toFixed(3);

    // 警示文字狀態
    warningLockTimer = Math.max(0, warningLockTimer - dt);
    const exitPos = cellToWorld(EXIT_CELL.c, EXIT_CELL.r);
    const distToExit = Math.hypot(player.x - exitPos.x, player.z - exitPos.z);
    audio.updateExitProximity(distToExit);

    let nextWarn = "exit";
    if (m.state === "chase") nextWarn = "found";
    else if (distToP < 13.5 || (m.state === "search" && distToP < 18)) nextWarn = "alone";
    else if (distToP < 22) nextWarn = "nearby";
    else nextWarn = "exit";

    if (nextWarn !== currentWarningKey && (warningLockTimer <= 0 || nextWarn === "found")) {
      setWarning(nextWarn, false);
    }

    // 判定接觸玩家 -> 遊戲失敗
    if (distToP < MONSTER_CATCH_DIST && hasLineOfSight(m.x, m.z, player.x, player.z)) {
      triggerLose();
      return;
    }

    // 判定抵達出口 -> 遊戲勝利
    if (distToExit < EXIT_REACH_DIST) {
      triggerWin();
    }
  }

  const WARNINGS = {
    exit: { en: "FIND THE EXIT.", zh: "找到出口。", cls: "is-exit" },
    nearby: { en: "SOMETHING IS NEARBY.", zh: "有東西正在附近徘徊。", cls: "is-near" },
    alone: { en: "YOU ARE NOT ALONE.", zh: "你並不是獨自一人。", cls: "is-near" },
    found: { en: "IT HAS FOUND YOU.", zh: "它發現你了。", cls: "is-danger" }
  };

  function setWarning(key, force) {
    if (!force && key === currentWarningKey) return;
    currentWarningKey = key;
    const w = WARNINGS[key];
    warningEn.textContent = w.en;
    warningZh.textContent = w.zh;
    hudWarning.classList.remove("is-near", "is-danger", "is-exit");
    if (w.cls) hudWarning.classList.add(w.cls);
    warningLockTimer = key === "found" ? 1.8 : 1.0;
  }

  // -------------------------------------------------------------------
  // 11. 動態燈光池與出口動畫（高效能、無強烈頻閃）
  // -------------------------------------------------------------------
  function updateEnvironmentFX(timeSec) {
    // 依距離排序，把 4 盞 PointLight 分配給距離相機最近的走廊燈具
    const cx = camera.position.x;
    const cz = camera.position.z;
    const sorted = fixtureEntries
      .map((entry) => ({
        entry,
        distSq: (entry.x - cx) * (entry.x - cx) + (entry.z - cz) * (entry.z - cz)
      }))
      .sort((a, b) => a.distSq - b.distSq);

    for (let i = 0; i < pooledLights.length; i++) {
      const slot = pooledLights[i];
      const item = sorted[i];
      if (!item || item.distSq > 680) {
        slot.light.intensity = 0;
        continue;
      }
      const e = item.entry;
      slot.light.position.set(e.x, e.y, e.z);
      slot.light.color.setHex(e.color);

      // 輕微老舊燈管明暗波動（不使用強烈頻閃）
      let mult = 1.0;
      if (e.flicker > 0) {
        const wave = Math.sin(timeSec * 3.1 + e.seed) * 0.5 + Math.sin(timeSec * 7.3 + e.seed * 1.7) * 0.5;
        mult = 1.0 - e.flicker * 0.28 * Math.max(0, wave);
      }
      slot.light.intensity = e.baseIntensity * mult * settings.brightness;
    }

    // 出口微光呼吸旋轉
    if (exitBeaconMesh) {
      exitBeaconMesh.rotation.y = timeSec * 0.9;
      exitBeaconMesh.position.y = 1.75 + Math.sin(timeSec * 2.0) * 0.14;
    }
    if (exitLight) {
      exitLight.intensity = (1.65 + Math.sin(timeSec * 1.8) * 0.35) * settings.brightness;
    }
  }

  // 主選單背景即時 3D 緩慢鏡頭呼吸與飄移
  function updateMenuCamera(dt) {
    menuClock += dt;
    const sp = cellToWorld(START_CELL.c, START_CELL.r);
    camera.position.set(
      sp.x + Math.sin(menuClock * 0.28) * 0.42,
      PLAYER_EYE_HEIGHT + Math.sin(menuClock * 0.52) * 0.08,
      sp.z - 1.2 + Math.cos(menuClock * 0.22) * 0.7
    );
    camera.rotation.y = Math.sin(menuClock * 0.19) * 0.14;
    camera.rotation.x = Math.sin(menuClock * 0.31) * 0.035;
    camera.rotation.z = 0;

    // 讓怪物偶爾從遠處走廊陰影掠過增加壓迫感，但不靠近起點
    if (monster) {
      const distant = cellToWorld(1, 13);
      monster.mesh.position.set(distant.x + Math.sin(menuClock * 0.4) * 1.6, 0, distant.z);
      monster.mesh.rotation.y = Math.sin(menuClock * 0.4) > 0 ? Math.PI / 2 : -Math.PI / 2;
      monster.bodyPivot.position.y = Math.abs(Math.sin(menuClock * 1.6)) * 0.06;
    }
  }

  // -------------------------------------------------------------------
  // 12. 畫面切換與 Pointer Lock 管理
  // -------------------------------------------------------------------
  function hideAllScreens() {
    [menuScreen, pauseScreen, loseScreen, winScreen, howtoScreen, settingsScreen].forEach((el) => {
      el.classList.remove("is-active");
    });
  }

  function showHud(visible) {
    hud.classList.toggle("hidden", !visible);
    hud.setAttribute("aria-hidden", visible ? "false" : "true");
    updateTouchMode(false);
  }

  function requestPointerLockSafe() {
    if (isTouchDevice || !canvas.requestPointerLock) return;
    try {
      const res = canvas.requestPointerLock();
      if (res && typeof res.catch === "function") res.catch(() => {});
    } catch (_) {
      // 忽略瀏覽器安全限制
    }
  }

  function exitPointerLockSafe() {
    if (document.pointerLockElement && document.exitPointerLock) {
      try {
        document.exitPointerLock();
      } catch (_) {
        // 忽略
      }
    }
  }

  function startGame() {
    audio.init();
    resetGame();
    gameState = "playing";
    hideAllScreens();
    showHud(true);
    audio.setAmbientActive(true);
    lastFrameTime = performance.now();
    requestPointerLockSafe();
  }

  function pauseGame(reasonText) {
    if (gameState !== "playing") return;
    gameState = "paused";
    clearInputs();
    pauseReason.textContent = reasonText || "按下繼續以返回迷宮。";
    hideAllScreens();
    pauseScreen.classList.add("is-active");
    touchControls.classList.add("hidden");
    rotateHint.classList.add("hidden");
    audio.setAmbientActive(false);
    exitPointerLockSafe();
  }

  function resumeGame() {
    if (gameState !== "paused") return;
    audio.init();
    gameState = "playing";
    hideAllScreens();
    showHud(true);
    audio.setAmbientActive(true);
    lastFrameTime = performance.now();
    requestPointerLockSafe();
  }

  function returnToMenu() {
    gameState = "menu";
    clearInputs();
    resetGame();
    hideAllScreens();
    showHud(false);
    menuScreen.classList.add("is-active");
    audio.setAmbientActive(false);
    exitPointerLockSafe();
  }

  function triggerLose() {
    if (gameState !== "playing") return;
    gameState = "lose";
    clearInputs();
    fxDamageFlash.style.opacity = "0.9";
    setTimeout(() => {
      fxDamageFlash.style.opacity = "0";
    }, 320);

    loseTimeEl.textContent = formatTime(elapsedTime);
    hideAllScreens();
    showHud(false);
    loseScreen.classList.add("is-active");
    audio.setAmbientActive(false);
    audio.playLose();
    exitPointerLockSafe();
  }

  function triggerWin() {
    if (gameState !== "playing") return;
    gameState = "win";
    clearInputs();
    winTimeEl.textContent = formatTime(elapsedTime);
    hideAllScreens();
    showHud(false);
    winScreen.classList.add("is-active");
    audio.setAmbientActive(false);
    audio.playWin();
    exitPointerLockSafe();
  }

  function openModal(modalEl, from) {
    prevModalReturn = from;
    hideAllScreens();
    modalEl.classList.add("is-active");
  }

  function closeModal() {
    hideAllScreens();
    if (prevModalReturn === "pause") {
      pauseScreen.classList.add("is-active");
    } else {
      menuScreen.classList.add("is-active");
    }
  }

  // -------------------------------------------------------------------
  // 13. 事件綁定（按鈕 / 鍵盤 / 滑鼠 Pointer Lock / 手機多點觸控）
  // -------------------------------------------------------------------
  function bindEvents() {
    // 主選單按鈕
    document.getElementById("btn-start").addEventListener("click", startGame);
    document.getElementById("btn-howto").addEventListener("click", () => openModal(howtoScreen, "menu"));
    document.getElementById("btn-settings").addEventListener("click", () => openModal(settingsScreen, "menu"));

    // 說明與設定返回
    document.getElementById("btn-howto-close").addEventListener("click", closeModal);
    document.getElementById("btn-settings-close").addEventListener("click", closeModal);

    // 暫停畫面
    document.getElementById("btn-resume").addEventListener("click", resumeGame);
    document.getElementById("btn-pause-settings").addEventListener("click", () => openModal(settingsScreen, "pause"));
    document.getElementById("btn-pause-restart").addEventListener("click", startGame);
    document.getElementById("btn-pause-menu").addEventListener("click", returnToMenu);

    // 勝敗畫面
    document.getElementById("btn-lose-restart").addEventListener("click", startGame);
    document.getElementById("btn-lose-menu").addEventListener("click", returnToMenu);
    document.getElementById("btn-win-restart").addEventListener("click", startGame);
    document.getElementById("btn-win-menu").addEventListener("click", returnToMenu);

    // HUD 按鈕
    document.getElementById("btn-pause").addEventListener("click", () => pauseGame("已暫停遊戲。"));
    document.getElementById("btn-pause-mobile").addEventListener("click", () => pauseGame("已暫停遊戲。"));
    btnMute.addEventListener("click", () => {
      audio.init();
      settings.muted = !settings.muted;
      syncSettingsUI();
      saveSettings();
    });

    document.getElementById("btn-dismiss-rotate").addEventListener("click", () => {
      rotateHintDismissed = true;
      rotateHint.classList.add("hidden");
    });

    // 設定控制
    optMute.addEventListener("change", () => {
      audio.init();
      settings.muted = optMute.checked;
      syncSettingsUI();
      saveSettings();
    });
    optVolume.addEventListener("input", () => {
      audio.init();
      settings.volume = Number(optVolume.value) / 100;
      if (settings.volume > 0 && settings.muted) settings.muted = false;
      syncSettingsUI();
      saveSettings();
    });
    optSens.addEventListener("input", () => {
      settings.sensitivity = Number(optSens.value);
      syncSettingsUI();
      saveSettings();
    });
    optBright.addEventListener("input", () => {
      settings.brightness = Number(optBright.value) / 100;
      syncSettingsUI();
      saveSettings();
    });
    optFx.addEventListener("change", () => {
      settings.fxEnabled = optFx.checked;
      syncSettingsUI();
      saveSettings();
    });
    optQuality.addEventListener("change", () => {
      settings.quality = optQuality.value;
      syncSettingsUI();
      saveSettings();
    });

    // 鍵盤
    window.addEventListener("keydown", (e) => {
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code) && gameState === "playing") {
        e.preventDefault();
      }
      if (e.code === "Escape") {
        if (gameState === "playing") {
          pauseGame("已按下 ESC 暫停遊戲。");
        } else if (gameState === "paused" && settingsScreen.classList.contains("is-active")) {
          closeModal();
        } else if (howtoScreen.classList.contains("is-active") || settingsScreen.classList.contains("is-active")) {
          closeModal();
        }
        return;
      }
      if (gameState === "playing") {
        keys[e.code] = true;
      }
    });

    window.addEventListener("keyup", (e) => {
      keys[e.code] = false;
    });

    window.addEventListener("blur", () => {
      if (gameState === "playing") {
        pauseGame("視窗已失去焦點，自動暫停。");
      }
    });

    // 電腦端滑鼠點擊鎖定與視角旋轉
    canvas.addEventListener("click", () => {
      if (gameState === "playing" && !isTouchDevice && document.pointerLockElement !== canvas) {
        requestPointerLockSafe();
      }
    });

    document.addEventListener("pointerlockchange", () => {
      if (gameState === "playing" && !isTouchDevice && document.pointerLockElement !== canvas) {
        pauseGame("已解除滑鼠鎖定，遊戲自動暫停。");
      }
    });

    document.addEventListener("mousemove", (e) => {
      if (gameState !== "playing" || document.pointerLockElement !== canvas) return;
      const sens = 0.0022 * settings.sensitivity;
      player.yaw = normalizeAngle(player.yaw - e.movementX * sens);
      player.pitch = Math.max(-1.05, Math.min(1.05, player.pitch - e.movementY * sens));
    });

    // 觸控偵測（支援觸控筆電切換）
    window.addEventListener(
      "touchstart",
      () => {
        if (!isTouchDevice) updateTouchMode(true);
      },
      { passive: true, once: true }
    );

    // 左下虛擬搖桿多點觸控
    const joystickBase = document.getElementById("joystick-base");
    const maxRadius = 38;
    joystickZone.addEventListener(
      "touchstart",
      (e) => {
        if (gameState !== "playing") return;
        e.preventDefault();
        audio.init();
        if (touchMove.id !== null) return;
        const t = e.changedTouches[0];
        const rect = joystickBase.getBoundingClientRect();
        touchMove.id = t.identifier;
        touchMove.originX = rect.left + rect.width / 2;
        touchMove.originY = rect.top + rect.height / 2;
        updateJoystick(t.clientX, t.clientY, maxRadius);
      },
      { passive: false }
    );

    joystickZone.addEventListener(
      "touchmove",
      (e) => {
        if (touchMove.id === null) return;
        e.preventDefault();
        for (let i = 0; i < e.changedTouches.length; i++) {
          const t = e.changedTouches[i];
          if (t.identifier === touchMove.id) {
            updateJoystick(t.clientX, t.clientY, maxRadius);
            break;
          }
        }
      },
      { passive: false }
    );

    const endJoystick = (e) => {
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === touchMove.id) {
          touchMove.id = null;
          touchMove.x = 0;
          touchMove.y = 0;
          joystickKnob.style.transform = "translate(0px, 0px)";
          break;
        }
      }
    };
    joystickZone.addEventListener("touchend", endJoystick, { passive: true });
    joystickZone.addEventListener("touchcancel", endJoystick, { passive: true });

    // 右半畫面滑動控制視角（支援與搖桿同時多點操作）
    touchLookZone.addEventListener(
      "touchstart",
      (e) => {
        if (gameState !== "playing") return;
        e.preventDefault();
        audio.init();
        if (touchLook.id !== null) return;
        const t = e.changedTouches[0];
        touchLook.id = t.identifier;
        touchLook.lastX = t.clientX;
        touchLook.lastY = t.clientY;
      },
      { passive: false }
    );

    touchLookZone.addEventListener(
      "touchmove",
      (e) => {
        if (touchLook.id === null) return;
        e.preventDefault();
        for (let i = 0; i < e.changedTouches.length; i++) {
          const t = e.changedTouches[i];
          if (t.identifier === touchLook.id) {
            const dx = t.clientX - touchLook.lastX;
            const dy = t.clientY - touchLook.lastY;
            touchLook.lastX = t.clientX;
            touchLook.lastY = t.clientY;

            const sens = 0.0052 * settings.sensitivity;
            player.yaw = normalizeAngle(player.yaw - dx * sens);
            player.pitch = Math.max(-1.0, Math.min(1.0, player.pitch - dy * sens));
            break;
          }
        }
      },
      { passive: false }
    );

    const endLook = (e) => {
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === touchLook.id) {
          touchLook.id = null;
          break;
        }
      }
    };
    touchLookZone.addEventListener("touchend", endLook, { passive: true });
    touchLookZone.addEventListener("touchcancel", endLook, { passive: true });

    // 防止手機雙指縮放破壞操作
    document.addEventListener(
      "gesturestart",
      (e) => {
        if (gameState === "playing") e.preventDefault();
      },
      { passive: false }
    );
  }

  function updateJoystick(clientX, clientY, maxR) {
    let dx = clientX - touchMove.originX;
    let dy = clientY - touchMove.originY;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    touchMove.x = dx / maxR;
    touchMove.y = dy / maxR;
    joystickKnob.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
  }

  // -------------------------------------------------------------------
  // 14. 主遊戲迴圈
  // -------------------------------------------------------------------
  function animate(now) {
    requestAnimationFrame(animate);
    const rawDt = (now - lastFrameTime) / 1000;
    lastFrameTime = now;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));

    if (gameState === "playing") {
      elapsedTime += dt;
      hudTimer.textContent = formatTime(elapsedTime);
      updatePlayer(dt);
      updateMonster(dt);
    } else if (gameState === "menu") {
      updateMenuCamera(dt);
    }

    updateEnvironmentFX(now * 0.001);
    renderer.render(scene, camera);
  }

  // -------------------------------------------------------------------
  // 15. 啟動初始化
  // -------------------------------------------------------------------
  function boot() {
    if (typeof THREE === "undefined") {
      webglErrorEl.classList.remove("hidden");
      return;
    }
    loadSettings();
    updateTouchMode(false);
    if (!initThree()) return;
    resetGame();
    bindEvents();
    lastFrameTime = performance.now();
    requestAnimationFrame(animate);
  }

  boot();
})();
