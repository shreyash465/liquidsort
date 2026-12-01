import { LIQUID_COLORS, WORLDS, THEMES, BOTTLE_SKINS, ACHIEVEMENTS, AVATARS, getWorldForLevel } from './core/config.js';
import { SaveManager, LeaderboardAdapter } from './core/save.js';
import { AenroxCloudClient, getAlchemistRank } from './core/cloud.js';
import { BottleState, LiquidSortEngine } from './game/sortEngine.js';
import { getLevel, getDailyLevel } from './game/levels.js';
import AudioEngine from './audio/audio.js';
import { LiquidSortRenderer } from './ui/renderer.js';

// --- State & Config ---
const state = {
  screen: 'home', // home, game, sub
  prevScreen: 'home',
  subTab: 'levels',
  selectedWorldId: 1,
  lbCategory: 'levels_cleared',
  activeThemeObj: THEMES[0],
  save: null,
  cloud: null,
  engine: null,
  levelConfig: null,
  dailyConfig: null,
  renderer: null,
  audio: null,
  leaderboard: null,
  selectedBottle: null,
  pourAnim: null,
  hintMove: null,
  hintStartTime: 0,
  invalidShake: null,
  sparkles: [],
  timeSec: 0,
  homeCssW: 360,
  homeCssH: 220,
  gameCssW: 360,
  gameCssH: 480,
  dpr: 1,
  isPaused: false
};

// --- DOM Elements ---
const DOM = {
  bg: document.getElementById('lab-bg-img'),
  screens: {
    home: document.getElementById('screen-home'),
    game: document.getElementById('screen-game'),
    sub: document.getElementById('screen-sub')
  },
  nav: document.getElementById('bottom-nav'),
  navBtns: document.querySelectorAll('.bnav-btn'),
  modal: {
    backdrop: document.getElementById('modal-backdrop'),
    card: document.getElementById('modal-card'),
    toast: document.getElementById('toast')
  },
  home: {
    btnMenuProfile: document.getElementById('btn-menu-profile'),
    avatar: document.getElementById('home-avatar'),
    name: document.getElementById('home-player-name'),
    lv: document.getElementById('home-player-lv'),
    xpFill: document.getElementById('home-xp-fill'),
    btnCoinsShop: document.getElementById('btn-coins-shop'),
    coins: document.getElementById('home-coins'),
    btnGemsShop: document.getElementById('btn-gems-shop'),
    gems: document.getElementById('home-gems'),
    btnHomeSettings: document.getElementById('btn-home-settings'),
    showcase: document.getElementById('menu-showcase-canvas'),
    btnPlay: document.getElementById('btn-main-play'),
    tiles: {
      levels: document.getElementById('btn-tile-levels'),
      daily: document.getElementById('btn-tile-daily'),
      bottles: document.getElementById('btn-tile-bottles'),
      themes: document.getElementById('btn-tile-themes')
    },
    dailyBadge: document.getElementById('daily-badge')
  },
  game: {
    back: document.getElementById('btn-game-back'),
    title: document.getElementById('game-level-title'),
    stars: document.getElementById('game-stars-pill'),
    shop: document.getElementById('btn-game-shop'),
    settings: document.getElementById('btn-game-settings'),
    canvas: document.getElementById('game-board-canvas'),
    controls: {
      undo: document.getElementById('btn-undo'),
      badgeUndo: document.getElementById('badge-undo'),
      restart: document.getElementById('btn-restart'),
      hint: document.getElementById('btn-hint'),
      badgeHint: document.getElementById('badge-hint'),
      addBottle: document.getElementById('btn-add-bottle'),
      badgeAdd: document.getElementById('badge-add')
    }
  },
  sub: {
    back: document.getElementById('btn-sub-back'),
    title: document.getElementById('sub-title'),
    coins: document.getElementById('sub-coins'),
    body: document.getElementById('sub-body')
  }
};

// --- Initialization ---
async function init() {
  state.audio = new AudioEngine();
  state.audio.init();
  state.save = new SaveManager(localStorage);
  state.save.load();
  state.cloud = new AenroxCloudClient(localStorage);
  state.audio.applySettings(state.save.data.settings);
  state.leaderboard = new LeaderboardAdapter();
  state.renderer = new LiquidSortRenderer();

  const unlockAudioOnce = () => {
    state.audio.handleUserInteraction();
    state.audio.playMusic(state.screen === 'game' ? 'gameplay' : 'menu');
  };
  window.addEventListener('pointerdown', unlockAudioOnce, { once: true });

  applyTheme(state.save.data.profile.activeTheme);
  updateHomeUI();
  setupResizeObserver();
  setupEventListeners();
  toggleScreen('home');

  window.handleNativeBack = handleNativeBack;
  window.onAppPause = () => { state.isPaused = true; if (state.audio.currentMusic) state.audio.currentMusic.pause(); };
  window.onAppResume = () => { state.isPaused = false; state.audio.handleUserInteraction(); };

  requestAnimationFrame(loop);
}

// --- Core Loop ---
let _lastFrameSec = 0;
function loop() {
  const now = performance.now() / 1000;
  const dt = _lastFrameSec ? Math.min(0.05, now - _lastFrameSec) : 0.016;
  _lastFrameSec = now;

  if (!state.isPaused) {
    state.timeSec = now;
    if (state.screen === 'home') {
      renderHomeShowcase();
    } else if (state.screen === 'game' && state.engine) {
      updateGameLogic(now, dt);
      renderGameBoard();
    }
  }
  requestAnimationFrame(loop);
}

// --- Resize Handling ---
function syncCanvasSize(canvas) {
  if (!canvas) return null;
  const rect = canvas.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return null;
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  const targetW = Math.round(rect.width * dpr);
  const targetH = Math.round(rect.height * dpr);
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }
  if (canvas.id === 'menu-showcase-canvas') {
    state.homeCssW = rect.width;
    state.homeCssH = rect.height;
  } else {
    state.gameCssW = rect.width;
    state.gameCssH = rect.height;
  }
  state.dpr = dpr;
  return { w: rect.width, h: rect.height, dpr };
}

function setupResizeObserver() {
  const obs = new ResizeObserver((entries) => {
    for (const entry of entries) syncCanvasSize(entry.target);
  });
  if (DOM.home.showcase) obs.observe(DOM.home.showcase);
  if (DOM.game.canvas) obs.observe(DOM.game.canvas);
}

// --- Rendering ---
function renderHomeShowcase() {
  const sized = syncCanvasSize(DOM.home.showcase);
  const w = sized ? sized.w : state.homeCssW;
  const h = sized ? sized.h : state.homeCssH;
  const dpr = sized ? sized.dpr : state.dpr;
  if (!w || !h) return;
  const ctx = DOM.home.showcase.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  state.renderer.renderMenuShowcase(ctx, w, h, state.timeSec, state.save.data.profile.activeSkin, state.activeThemeObj);
}

function updateGameLogic(now, dt) {
  if (state.pourAnim) {
    const elapsed = now - state.pourAnim.startTime;
    const progress = Math.min(elapsed / state.pourAnim.duration, 1);
    state.pourAnim.progress = progress;
    if (progress >= 1) {
      const doneAnim = state.pourAnim;
      state.pourAnim = null;
      finishPour(doneAnim);
    }
  }

  if (state.hintMove && now - state.hintStartTime > 3.5) {
    state.hintMove = null;
  }

  if (state.sparkles.length > 0) {
    for (let i = state.sparkles.length - 1; i >= 0; i--) {
      const sp = state.sparkles[i];
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.life -= dt * 1.4;
      if (sp.life <= 0) state.sparkles.splice(i, 1);
    }
  }
}

function renderGameBoard() {
  const sized = syncCanvasSize(DOM.game.canvas);
  const w = sized ? sized.w : state.gameCssW;
  const h = sized ? sized.h : state.gameCssH;
  const dpr = sized ? sized.dpr : state.dpr;
  if (!w || !h) return;
  const ctx = DOM.game.canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  state.renderer.renderBoard(ctx, w, h, {
    bottles: state.engine.bottles,
    skin: state.save.data.profile.activeSkin,
    theme: state.activeThemeObj,
    selectedIdx: state.selectedBottle === null ? -1 : state.selectedBottle,
    hintMove: state.hintMove,
    pourAnim: state.pourAnim,
    invalidShake: state.invalidShake,
    sparkles: state.sparkles,
    timeSec: state.timeSec
  });
}

// --- Game Logic ---
function startLevel(levelNum, isDaily = false) {
  const today = new Date().toISOString().split('T')[0];
  const config = isDaily ? getDailyLevel(today) : getLevel(levelNum);
  state.levelConfig = config;
  state.dailyConfig = isDaily ? config : null;

  state.engine = new LiquidSortEngine({
    level: isDaily ? 0 : config.level,
    bottles: config.bottles.map(layers => new BottleState(layers, 4)),
    parMoves: config.parMoves,
    moveLimit: config.moveLimit || 0
  });

  state.selectedBottle = null;
  state.pourAnim = null;
  state.hintMove = null;
  state.invalidShake = null;
  state.sparkles = [];

  toggleScreen('game');
  DOM.game.title.textContent = isDaily ? 'DAILY CHALLENGE' : `LEVEL ${config.level}`;
  updateGameControls();
  state.audio.playMusic('gameplay');
}

function handleCanvasTap(e) {
  state.audio.handleUserInteraction();
  if (state.pourAnim || state.isPaused || !state.engine) return;

  const rect = DOM.game.canvas.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  const bottleIdx = state.renderer.getBottleAtPoint(x, y);

  if (bottleIdx === -1) {
    if (state.selectedBottle !== null) {
      state.selectedBottle = null;
      state.audio.playDeselect();
    }
    return;
  }

  const tapped = state.engine.bottles[bottleIdx];

  if (state.selectedBottle === null) {
    if (tapped.isEmpty || tapped.isCompleted) {
      state.invalidShake = { idx: bottleIdx, until: state.timeSec + 0.25 };
      state.audio.playInvalid();
      return;
    }
    state.selectedBottle = bottleIdx;
    state.audio.playSelect();
    return;
  }

  if (state.selectedBottle === bottleIdx) {
    state.selectedBottle = null;
    state.audio.playDeselect();
    return;
  }

  const fromIdx = state.selectedBottle;
  const toIdx = bottleIdx;

  if (state.engine.canPour(fromIdx, toIdx)) {
    const srcBottle = state.engine.bottles[fromIdx];
    const amount = state.engine.getPourAmount(fromIdx, toIdx);
    const color = srcBottle.topColor;
    const srcLayersBefore = srcBottle.layers.slice();
    const dstLayersBefore = state.engine.bottles[toIdx].layers.slice();

    const res = state.engine.pour(fromIdx, toIdx);
    state.save.data.stats.totalPours = (state.save.data.stats.totalPours || 0) + amount;
    state.hintMove = null;
    state.selectedBottle = null;
    state.pourAnim = {
      srcIdx: fromIdx,
      dstIdx: toIdx,
      color,
      amount,
      srcLayersBefore,
      dstLayersBefore,
      startTime: state.timeSec,
      duration: 0.62,
      progress: 0,
      res
    };
    state.audio.playPour(380);
    updateGameControls();
  } else {
    state.invalidShake = { idx: toIdx, until: state.timeSec + 0.28 };
    state.audio.playInvalid();
    if (!tapped.isEmpty && !tapped.isCompleted) {
      state.selectedBottle = toIdx;
      state.audio.playSelect();
    } else {
      state.selectedBottle = null;
    }
  }
}

function finishPour(anim) {
  const res = anim.res;
  if (res.completedBottle) {
    const slot = state.renderer.lastLayout?.bottles?.[anim.dstIdx];
    if (slot) {
      const spec = LIQUID_COLORS.find(c => c.id === anim.color);
      for (let i = 0; i < 16; i++) {
        const ang = (Math.PI * 2 * i) / 16;
        const spd = 45 + Math.random() * 65;
        state.sparkles.push({
          x: slot.x + slot.w / 2,
          y: slot.y + slot.h * 0.25,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 20,
          color: spec ? spec.glow : '#ffd54f',
          size: 2.5 + Math.random() * 2,
          life: 1.0
        });
      }
    }
    state.audio.playBottleComplete();
  }

  updateGameControls();
  if (res.won) {
    handleWin(res.stars || 3);
  }
}

function getPredictedStars() {
  if (!state.engine) return 3;
  if (state.engine.moves <= state.engine.parMoves + 2) return 3;
  if (state.engine.moves <= state.engine.parMoves + 8) return 2;
  return 1;
}

function handleWin(stars) {
  state.audio.playWin();
  const coins = state.levelConfig.rewardCoins || 50;

  if (state.dailyConfig) {
    const dateKey = state.dailyConfig.dateKey || new Date().toISOString().split('T')[0];
    state.save.completeDaily(dateKey);
    state.save.claimDailyReward(dateKey);
  } else {
    const isPerfect = state.engine.moves <= state.levelConfig.parMoves;
    state.save.recordLevelWin(state.levelConfig.level, stars, state.engine.moves, isPerfect);
  }

  state.save.data.profile.coins += coins;
  checkAchievements();
  state.save.save();
  if (state.cloud?.isSignedIn()) {
    state.cloud.pushSave(state.save.data).catch(() => {});
  }
  updateHomeUI();
  showWinModal(stars, coins);
}

function checkAchievements() {
  const stats = state.save.data.stats;
  const prof = state.save.data.profile;
  const values = {
    levelsCompleted: stats.levelsCleared || 0,
    perfectLevels: stats.perfectClears || 0,
    colorsUnlocked: Math.min(12, 3 + Math.floor((state.save.data.campaign.highestUnlocked || 1) / 25)),
    worldsUnlocked: getWorldForLevel(state.save.data.campaign.highestUnlocked || 1).id,
    totalCoins: prof.coins || 0,
    totalGems: prof.gems || 0,
    themesUnlocked: (prof.unlockedThemes || []).length,
    bottlesUnlocked: (prof.unlockedSkins || []).length
  };
  ACHIEVEMENTS.forEach(ach => {
    if (!state.save.data.achievements.unlocked.includes(ach.id)) {
      if ((values[ach.statKey] || 0) >= ach.target) {
        state.save.data.achievements.unlocked.push(ach.id);
        prof.coins += ach.rewardCoins || 0;
        prof.gems += ach.rewardGems || 0;
        state.audio.playReward();
        showToast(`Unlocked: ${ach.title}!`);
      }
    }
  });
}

// --- Vector Icon Helpers (zero emojis) ---
const ICONS = {
  coin: '<svg viewBox="0 0 24 24" class="inline-svg"><circle cx="12" cy="12" r="10" fill="#fbbf24" stroke="#fde68a" stroke-width="1.4"/><text x="12" y="15.8" text-anchor="middle" font-size="11" font-weight="900" fill="#78350f">$</text></svg>',
  gem: '<svg viewBox="0 0 24 24" class="inline-svg"><polygon points="7,4 17,4 22,10 12,21 2,10" fill="#d946ef" stroke="#f0abfc" stroke-width="1.3"/></svg>',
  trophy: '<svg viewBox="0 0 24 24" class="inline-svg lg"><path d="M7 4 H17 V10 C17 12.8 14.8 15 12 15 C9.2 15 7 12.8 7 10 Z M12 15 V19 M8.5 20 H15.5" fill="none" stroke="#ffbe26" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  lock: '<svg viewBox="0 0 24 24" class="inline-svg lg"><rect x="5" y="11" width="14" height="9" rx="2" fill="none" stroke="#94a3b8" stroke-width="2"/><path d="M8 11 V7.5 C8 5.3 9.8 3.5 12 3.5 C14.2 3.5 16 5.3 16 7.5 V11" fill="none" stroke="#94a3b8" stroke-width="2"/></svg>',
  calendar: '<svg viewBox="0 0 24 24" class="inline-svg xl"><rect x="3.5" y="5" width="17" height="15.5" rx="2.5" fill="none" stroke="#00e5ff" stroke-width="2"/><line x1="8" y1="3" x2="8" y2="6.8" stroke="#00e5ff" stroke-width="2" stroke-linecap="round"/><line x1="16" y1="3" x2="16" y2="6.8" stroke="#00e5ff" stroke-width="2" stroke-linecap="round"/><polyline points="8.5 14.8 11 17.2 15.8 12.2" fill="none" stroke="#f0abfc" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  bottle: '<svg viewBox="0 0 24 24" class="inline-svg lg"><path d="M9.5 3 H14.5 M10 3 V7.2 L7.6 10.2 C7.2 10.8 7 11.5 7 12.2 V19 C7 20.1 7.9 21 9 21 H15 C16.1 21 17 20.1 17 19 V12.2 C17 11.5 16.8 10.8 16.4 10.2 L14 7.2 V3" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  theme: '<svg viewBox="0 0 24 24" class="inline-svg lg"><path d="M12 3 C7 3 3 6.9 3 11.8 C3 15.8 5.9 18.6 9.3 18.6 C10.4 18.6 11.2 19.3 11.2 20.2 C11.2 21.1 11.9 21.6 12.8 21.5 C17.6 20.9 21 16.8 21 11.8 C21 6.9 17 3 12 3 Z" fill="none" stroke="#fff" stroke-width="2"/><circle cx="8.5" cy="10" r="1.2" fill="#fff"/><circle cx="13.5" cy="8.2" r="1.2" fill="#fff"/><circle cx="16" cy="13" r="1.2" fill="#fff"/></svg>',
  undo: '<svg viewBox="0 0 24 24" class="inline-svg"><path d="M9 14 L4 9 L9 4 M4 9 H14.5 C17.8 9 20 11.2 20 14.5 C20 17.8 17.8 20 14.5 20 H11" fill="none" stroke="#e879f9" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  hint: '<svg viewBox="0 0 24 24" class="inline-svg"><path d="M9 14.5 C7.8 13.4 7 11.9 7 10.2 C7 7.4 9.2 5.2 12 5.2 C14.8 5.2 17 7.4 17 10.2 C17 11.9 16.2 13.4 15 14.5 L14.4 16 H9.6 Z M10 19 H14" fill="none" stroke="#fde047" stroke-width="2" stroke-linejoin="round"/></svg>',
  play: '<svg viewBox="0 0 24 24" class="inline-svg"><path d="M7 4.8 L19.6 12 L7 19.2 Z" fill="#fff"/></svg>',
  restart: '<svg viewBox="0 0 24 24" class="inline-svg"><path d="M21 12 A9 9 0 1 1 18.3 5.7 M21 3.5 V8.5 H16" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  home: '<svg viewBox="0 0 24 24" class="inline-svg"><path d="M4 11 L12 4 L20 11 V20 H14.5 V15 H9.5 V20 H4 Z" fill="#fff"/></svg>'
};

function renderAvatarSvg(av) {
  const accent = av?.accent || '#ff4081';
  const glyph = {
    1: `<path d="M12 15.5 L24 15.5 L23 19.2 L13 19.2 Z" fill="${accent}"/><ellipse cx="15.3" cy="17.3" rx="1.6" ry="0.95" fill="#fef08a"/><ellipse cx="20.7" cy="17.3" rx="1.6" ry="0.95" fill="#fef08a"/>`,
    2: `<path d="M18 9 C14 15 12.5 18.5 12.5 21 C12.5 24 15 26.5 18 26.5 C21 26.5 23.5 24 23.5 21 C23.5 18.5 22 15 18 9 Z" fill="${accent}"/>`,
    3: `<polygon points="19.5,8 12.5,19 17.5,19 16,27 23.5,16 18.5,16" fill="${accent}"/>`,
    4: `<polygon points="18,8 25,15 18,26 11,15" fill="${accent}" stroke="#fff" stroke-width="1"/>`,
    5: `<path d="M12 24 C12 15 17 10 25 10 C25 18 20 24 12 24 Z" fill="${accent}"/>`,
    6: `<path d="M18 8 C21 13 24 16 24 20.5 C24 24 21.3 26.5 18 26.5 C14.7 26.5 12 24 12 20.5 C12 16 15 13 18 8 Z" fill="${accent}"/>`,
    7: `<path d="M21 9 A8.5 8.5 0 1 0 26 23 A6.8 6.8 0 1 1 21 9 Z" fill="${accent}"/>`,
    8: `<polygon points="18,8 20.6,14 27,14.6 22,18.8 23.6,25.2 18,21.8 12.4,25.2 14,18.8 9,14.6 15.4,14" fill="${accent}"/>`
  }[av?.id || 1] || `<path d="M12 15.5 L24 15.5 L23 19.2 L13 19.2 Z" fill="${accent}"/>`;
  return `<svg viewBox="0 0 36 36" class="avatar-svg" aria-hidden="true"><circle cx="18" cy="18" r="17" fill="#13122c"/><path d="M9 32 C9 25 13 22 18 22 C23 22 27 25 27 32" fill="#1d183b"/><circle cx="18" cy="16.5" r="7.5" fill="#0d1124" stroke="${accent}" stroke-opacity="0.55" stroke-width="1"/>${glyph}</svg>`;
}

// --- UI Updates ---
function updateHomeUI() {
  const p = state.save.data.profile;
  const av = AVATARS.find(a => a.id === p.avatarId) || AVATARS[0];
  DOM.home.avatar.innerHTML = renderAvatarSvg(av);
  DOM.home.name.textContent = p.name;
  DOM.home.lv.textContent = `Lv. ${p.level}`;

  const xpNeeded = p.level * 100;
  const xpPct = (p.xp / xpNeeded) * 100;
  DOM.home.xpFill.style.width = `${Math.min(100, xpPct)}%`;

  DOM.home.coins.textContent = Number(p.coins).toLocaleString();
  DOM.home.gems.textContent = Number(p.gems).toLocaleString();

  const today = new Date().toISOString().split('T')[0];
  const dailyState = state.save.getDailyState(today);
  DOM.home.dailyBadge.textContent = dailyState.claimed ? '✓' : '1';
  if (dailyState.claimed) {
    DOM.home.dailyBadge.classList.add('hidden');
  } else {
    DOM.home.dailyBadge.classList.remove('hidden');
  }
}

function updateGameControls() {
  const inv = state.save.data.inventory;
  DOM.game.controls.badgeUndo.textContent = inv.undo;
  DOM.game.controls.badgeHint.textContent = inv.hint;
  DOM.game.controls.badgeAdd.textContent = inv.addBottle;

  const stars = getPredictedStars();
  const spans = DOM.game.stars.querySelectorAll('.star');
  spans.forEach((el, idx) => {
    const on = idx < stars;
    el.classList.toggle('on', on);
    el.textContent = on ? '★' : '☆';
  });
}

function applyTheme(themeId) {
  const theme = THEMES.find(t => t.id === Number(themeId)) || THEMES[0];
  if (theme) {
    state.activeThemeObj = theme;
    DOM.bg.src = `${theme.bgFile}?v=2`;
    const vig = document.querySelector('.lab-vignette');
    if (vig) {
      vig.style.background = theme.id === 1
        ? 'radial-gradient(circle at 50% 42%, rgba(4, 7, 20, 0.14) 0%, rgba(3, 5, 14, 0.45) 100%)'
        : `radial-gradient(circle at 50% 42%, ${theme.ambientTint}22 0%, rgba(3, 5, 14, 0.56) 100%)`;
    }
  }
}

// --- Navigation & Screens ---
function toggleScreen(screenName) {
  Object.values(DOM.screens).forEach(s => {
    s.classList.remove('active');
    s.classList.add('hidden');
  });
  const target = DOM.screens[screenName];
  target.classList.remove('hidden');
  target.classList.add('active');

  if (screenName === 'home') {
    DOM.nav.classList.remove('hidden');
    state.screen = 'home';
  } else if (screenName === 'game') {
    DOM.nav.classList.add('hidden');
    state.screen = 'game';
  } else if (screenName === 'sub') {
    const showNavTabs = ['achievements', 'leaderboard', 'profile'].includes(state.subTab);
    DOM.nav.classList.toggle('hidden', !showNavTabs);
    state.screen = 'sub';
  }
}

function showSubScreen(tab) {
  if (state.screen !== 'sub') state.prevScreen = state.screen;
  state.subTab = tab;
  toggleScreen('sub');
  DOM.sub.title.textContent = getSubTitle(tab).toUpperCase();
  DOM.sub.coins.textContent = Number(state.save.data.profile.coins).toLocaleString();
  renderSubContent(tab);
}

function getSubTitle(tab) {
  const titles = {
    levels: 'Levels (1–1000)',
    daily: 'Daily Challenge',
    bottles: 'Bottle Skins',
    themes: 'Lab Themes',
    achievements: 'Achievements',
    leaderboard: 'Leaderboard',
    profile: 'Alchemist Profile',
    shop: 'Lab Shop',
    settings: 'Settings'
  };
  return titles[tab] || 'Menu';
}

function renderSubContent(tab) {
  const body = DOM.sub.body;
  body.innerHTML = '';

  if (tab === 'levels') renderLevelsTab(body);
  else if (tab === 'daily') renderDailyTab(body);
  else if (tab === 'bottles') renderShopTab(body, BOTTLE_SKINS, 'skin');
  else if (tab === 'themes') renderShopTab(body, THEMES, 'theme');
  else if (tab === 'achievements') renderAchievementsTab(body);
  else if (tab === 'leaderboard') renderLeaderboardTab(body);
  else if (tab === 'profile') renderProfileTab(body);
  else if (tab === 'shop') renderPowerupShop(body);
  else if (tab === 'settings') renderSettingsTab(body);
}

function renderLevelsTab(container) {
  const highest = state.save.data.campaign.highestUnlocked || 1;
  if (!state.selectedWorldId) state.selectedWorldId = getWorldForLevel(state.save.data.campaign.currentLevel).id;
  const world = WORLDS.find(w => w.id === state.selectedWorldId) || WORLDS[0];

  const worldBtns = WORLDS.map(w =>
    `<button class="modal-btn ${w.id === world.id ? '' : 'sec'}" data-world="${w.id}" style="padding:6px 10px;font-size:11px;width:auto;white-space:nowrap;">W${w.id}: ${w.name}</button>`
  ).join('');

  container.innerHTML = `
    <div class="glass-card" style="display:flex;justify-content:space-between;align-items:center;">
      <div>
        <div style="font-size:12px;color:#7af3ff;font-weight:800;">${world.name.toUpperCase()} (${world.startLevel}–${world.endLevel})</div>
        <div style="font-size:11px;color:#a5b4dc;">Highest Unlocked: Lv. ${highest} / 1000</div>
      </div>
      <button class="modal-btn" id="btn-jump-current" style="width:auto;padding:7px 12px;font-size:12px;">Play Lv.${state.save.data.campaign.currentLevel}</button>
    </div>
    <div style="display:flex;gap:6px;overflow-x:auto;padding:2px 0 6px;">${worldBtns}</div>
    <div class="levels-grid" id="world-levels-grid"></div>
  `;

  document.getElementById('btn-jump-current').onclick = () => startLevel(state.save.data.campaign.currentLevel);

  container.querySelectorAll('[data-world]').forEach(btn => {
    btn.onclick = () => {
      state.audio.playClick();
      state.selectedWorldId = Number(btn.dataset.world);
      renderLevelsTab(container);
    };
  });

  const grid = document.getElementById('world-levels-grid');
  for (let i = world.startLevel; i <= world.endLevel; i++) {
    const isUnlocked = i <= highest;
    const stars = state.save.data.campaign.levels[i]?.stars || 0;
    const tile = document.createElement('button');
    tile.className = `lv-tile ${isUnlocked ? '' : 'locked'}`;
    tile.innerHTML = `<span>${i}</span><small>${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</small>`;
    if (isUnlocked) tile.onclick = () => startLevel(i);
    grid.appendChild(tile);
  }
}

function renderDailyTab(container) {
  const today = new Date().toISOString().split('T')[0];
  const dailyState = state.save.getDailyState(today);
  const dailyLevel = getDailyLevel(today);

  container.innerHTML = `
    <div class="glass-card" style="text-align:center;display:flex;flex-direction:column;gap:12px;padding:20px;align-items:center;">
      <div>${ICONS.calendar}</div>
      <h3 style="color:#7af3ff;font-size:18px;">Daily Challenge — ${today}</h3>
      <p style="font-size:13px;color:#cbd5e1;">Colors: ${dailyLevel.colorCount} &bull; Par Moves: ${dailyLevel.parMoves}</p>
      <p style="font-size:13px;color:#ffd54f;font-weight:800;display:flex;align-items:center;gap:6px;">Reward: ${dailyLevel.rewardCoins} ${ICONS.coin} + ${dailyLevel.rewardGems} ${ICONS.gem} &bull; Streak: ${dailyState.streak}d</p>
      ${!dailyState.completed
        ? `<button class="modal-btn" id="btn-play-daily">${ICONS.play} PLAY DAILY PUZZLE</button>`
        : (!dailyState.claimed
          ? `<button class="modal-btn" id="btn-claim-daily">CLAIM REWARD</button>`
          : `<div style="color:#4ade80;font-weight:900;">COMPLETED TODAY! Come back tomorrow.</div>`)
      }
    </div>
  `;

  const playBtn = document.getElementById('btn-play-daily');
  if (playBtn) playBtn.onclick = () => startLevel(0, true);

  const claimBtn = document.getElementById('btn-claim-daily');
  if (claimBtn) claimBtn.onclick = () => {
    state.save.claimDailyReward(today);
    state.audio.playReward();
    renderDailyTab(container);
    updateHomeUI();
    showToast('Daily Reward Claimed!');
  };
}

function renderShopTab(container, items, type) {
  const activeVal = type === 'skin'
    ? Number(state.save.data.profile.activeSkin)
    : Number(state.save.data.profile.activeTheme);
  const unlockedList = (type === 'skin'
    ? state.save.data.profile.unlockedSkins
    : state.save.data.profile.unlockedThemes).map(Number);

  items.forEach(item => {
    const isUnlocked = unlockedList.includes(item.id);
    const isActive = activeVal === item.id;

    const card = document.createElement('div');
    card.className = 'glass-card';
    card.style.cssText = `display:flex;align-items:center;justify-content:space-between;gap:12px;${isActive ? 'border-color:#00e5ff;box-shadow:0 0 18px rgba(0,229,255,0.35);' : ''}`;
    const badgeColor = item.rimTint || item.ambientTint || '#8c1eff';
    const previewHtml = type === 'theme'
      ? `<img src="${item.bgFile}?v=2" alt="${item.name}" style="width:48px;height:48px;object-fit:cover;border-radius:12px;border:1.5px solid ${isActive ? '#00e5ff' : 'rgba(255,255,255,0.35)'};flex-shrink:0;" />`
      : `<div style="width:46px;height:46px;border-radius:12px;background:${badgeColor};display:flex;align-items:center;justify-content:center;border:1.5px solid ${isActive ? '#00e5ff' : 'rgba(255,255,255,0.35)'};box-shadow:inset 0 2px 4px rgba(255,255,255,0.35);flex-shrink:0;">${ICONS.bottle}</div>`;

    card.innerHTML = `
      <div style="display:flex;align-items:center;gap:10px;min-width:0;">
        ${previewHtml}
        <div style="min-width:0;">
          <div style="font-weight:800;font-size:14px;">${item.name}</div>
          <div style="font-size:11px;color:#9eb0da;">${item.description || item.silhouette?.toUpperCase() || ''}</div>
        </div>
      </div>
      <button class="modal-btn ${isActive ? 'sec' : ''}" style="width:auto;padding:8px 14px;font-size:12px;display:inline-flex;align-items:center;gap:5px;flex-shrink:0;">
        ${isActive ? 'Equipped' : (isUnlocked ? 'Equip' : `${ICONS.coin} ${item.cost}`)}
      </button>
    `;

    card.querySelector('button').onclick = () => {
      if (isUnlocked) {
        if (type === 'skin') state.save.data.profile.activeSkin = item.id;
        else state.save.data.profile.activeTheme = item.id;
        applyTheme(state.save.data.profile.activeTheme);
        state.save.save();
        if (state.cloud?.isSignedIn()) state.cloud.pushSave(state.save.data).catch(() => {});
        state.audio.playSelect();
        showToast(`${type === 'skin' ? 'Bottle' : 'Theme'} Equipped: ${item.name}`);
        renderSubContent(type === 'skin' ? 'bottles' : 'themes');
      } else if (state.save.data.profile.coins >= item.cost) {
        const ok = type === 'skin' ? state.save.unlockSkin(item.id, item.cost) : state.save.unlockTheme(item.id, item.cost);
        if (ok) {
          applyTheme(state.save.data.profile.activeTheme);
          if (state.cloud?.isSignedIn()) state.cloud.pushSave(state.save.data).catch(() => {});
          state.audio.playReward();
          DOM.sub.coins.textContent = Number(state.save.data.profile.coins).toLocaleString();
          showToast(`Unlocked & Equipped: ${item.name}!`);
          renderSubContent(type === 'skin' ? 'bottles' : 'themes');
          updateHomeUI();
        }
      } else {
        state.audio.playInvalid();
        showToast('Not enough coins!');
      }
    };
    container.appendChild(card);
  });
}

function renderAchievementsTab(container) {
  ACHIEVEMENTS.forEach(ach => {
    const isUnlocked = state.save.data.achievements.unlocked.includes(ach.id);
    const card = document.createElement('div');
    card.className = 'glass-card';
    card.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:10px;';
    card.innerHTML = `
      <div style="display:flex;align-items:center;gap:10px;">
        <div style="width:38px;height:38px;border-radius:10px;background:rgba(255,255,255,0.06);display:flex;align-items:center;justify-content:center;">${isUnlocked ? ICONS.trophy : ICONS.lock}</div>
        <div>
          <div style="font-weight:800;font-size:14px;color:${isUnlocked ? '#ffd54f' : '#eef2ff'}">${ach.title}</div>
          <div style="font-size:11px;color:#9eb0da;">${ach.description}</div>
        </div>
      </div>
      <div style="font-size:11px;font-weight:800;display:inline-flex;align-items:center;gap:4px;color:${isUnlocked ? '#4ade80' : '#7af3ff'};">
        ${isUnlocked ? 'UNLOCKED' : `+${ach.rewardCoins} ${ICONS.coin}`}
      </div>
    `;
    container.appendChild(card);
  });
}

function renderLeaderboardTab(container, remoteEntries = null) {
  const cat = state.lbCategory || 'levels_cleared';
  state.leaderboard.entries = [];
  const p = state.save.data.profile;
  const st = state.save.data.stats;
  const tierInfo = getAlchemistRank(st.levelsCleared || 0, st.totalStars || 0);

  const rivals = [
    ['AENROX_PRIME', 185, 540, 122],
    ['Alchemist Lyra', 142, 405, 88],
    ['Master Kael', 118, 330, 64],
    ['ZephyrLab', 94, 260, 48],
    ['NovaSort', 72, 198, 35],
    ['PotionVex', 45, 120, 19],
    ['CrystalAen', 24, 65, 9],
    ['ElixirPip', 8, 22, 3],
    [p.name, st.levelsCleared || 0, st.totalStars || 0, st.perfectClears || 0]
  ];
  const seen = new Set();
  rivals.forEach(r => {
    seen.add(r[0].toLowerCase());
    state.leaderboard.addEntry(r[0], r[1], r[2], r[3]);
  });

  if (Array.isArray(remoteEntries)) {
    remoteEntries.forEach(row => {
      const uname = String(row.username || '').trim();
      if (uname && !seen.has(uname.toLowerCase())) {
        seen.add(uname.toLowerCase());
        state.leaderboard.addEntry(uname, Number(row.max_level || 1), Number(row.squad_size || row.max_level || 1), Math.floor(Number(row.max_level || 1) / 2));
      }
    });
  }

  const lb = state.leaderboard.getLeaderboard(cat, 15);
  const rank = state.leaderboard.getPlayerRank(p.name, cat);
  const valLabel = entry => {
    if (cat === 'total_stars') return `${entry.stars} ★`;
    if (cat === 'perfect') return `${entry.perfect} Perfect`;
    return `${entry.levelsCleared} Lvs`;
  };

  container.innerHTML = `
    <div class="glass-card" style="display:flex;justify-content:space-between;align-items:center;border-color:${tierInfo.color};">
      <div>
        <div style="font-size:11px;color:#9eb0da;font-weight:700;">ALCHEMIST RANK</div>
        <div style="font-size:16px;font-weight:900;color:${tierInfo.color};">${tierInfo.title}</div>
      </div>
      <div style="text-align:right;">
        <div style="font-size:18px;font-weight:900;color:#ffd54f;">#${rank || '-'}</div>
        <div style="font-size:10px;color:#9eb0da;">GLOBAL POSITION</div>
      </div>
    </div>
    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;">
      <button class="modal-btn ${cat === 'levels_cleared' ? '' : 'sec'}" data-lb-cat="levels_cleared" style="padding:8px 4px;font-size:11px;">Levels</button>
      <button class="modal-btn ${cat === 'total_stars' ? '' : 'sec'}" data-lb-cat="total_stars" style="padding:8px 4px;font-size:11px;">Stars</button>
      <button class="modal-btn ${cat === 'perfect' ? '' : 'sec'}" data-lb-cat="perfect" style="padding:8px 4px;font-size:11px;">Perfect</button>
    </div>
    <div id="lb-rows" style="display:flex;flex-direction:column;gap:8px;"></div>
  `;

  container.querySelectorAll('[data-lb-cat]').forEach(btn => {
    btn.onclick = () => {
      state.audio.playClick();
      state.lbCategory = btn.dataset.lbCat;
      renderLeaderboardTab(container, remoteEntries);
    };
  });

  const rowsWrap = document.getElementById('lb-rows');
  lb.forEach((entry, idx) => {
    const isMe = entry.name === p.name;
    const avObj = isMe ? (AVATARS.find(a => a.id === p.avatarId) || AVATARS[0]) : AVATARS[idx % AVATARS.length];
    const row = document.createElement('div');
    row.className = 'glass-card';
    row.style.cssText = `display:flex;justify-content:space-between;align-items:center;gap:10px;${isMe ? 'border-color:#d500f9;background:rgba(140,30,255,0.24);box-shadow:0 0 16px rgba(213,0,249,0.3);' : ''}`;
    row.innerHTML = `
      <span style="font-weight:900;color:${idx < 3 ? '#ffd54f' : '#9eb0da'};width:30px;">#${idx + 1}</span>
      <div style="width:28px;height:28px;border-radius:50%;overflow:hidden;flex-shrink:0;">${renderAvatarSvg(avObj)}</div>
      <span style="flex:1;font-weight:800;font-size:13px;">${entry.name}${isMe ? ' (YOU)' : ''}</span>
      <span style="font-size:12px;color:#7af3ff;font-weight:900;">${valLabel(entry)}</span>
    `;
    rowsWrap.appendChild(row);
  });

  if (remoteEntries === null && state.cloud) {
    state.cloud.fetchGlobalLeaderboard(15).then(remote => {
      if (state.screen === 'sub' && state.subTab === 'leaderboard' && remote.length > 0) {
        renderLeaderboardTab(container, remote);
      }
    }).catch(() => {});
  }
}

function showCloudAuthModal(onSuccess) {
  DOM.modal.card.innerHTML = `
    <h2 style="text-align:center;color:#7af3ff;">Aenrox Cloud Save</h2>
    <p style="font-size:12px;color:#9eb0da;text-align:center;">Sync your 1,000-level campaign, coins, gems, bottle skins &amp; themes across Web and Android.</p>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
      <button class="modal-btn" id="cloud-tab-login" style="padding:8px;font-size:12px;">Sign In</button>
      <button class="modal-btn sec" id="cloud-tab-reg" style="padding:8px;font-size:12px;">Create Account</button>
    </div>
    <input type="text" id="cloud-user" placeholder="Username or Email" style="padding:10px 12px;border-radius:10px;border:1px solid rgba(255,255,255,0.25);background:rgba(6,10,28,0.9);color:#fff;" />
    <input type="email" id="cloud-email" placeholder="Email (for new account)" class="hidden" style="padding:10px 12px;border-radius:10px;border:1px solid rgba(255,255,255,0.25);background:rgba(6,10,28,0.9);color:#fff;" />
    <input type="password" id="cloud-pass" placeholder="Password (min 6 chars)" style="padding:10px 12px;border-radius:10px;border:1px solid rgba(255,255,255,0.25);background:rgba(6,10,28,0.9);color:#fff;" />
    <div id="cloud-err" style="font-size:12px;color:#f87171;text-align:center;min-height:16px;"></div>
    <button class="modal-btn" id="cloud-submit">Sign In</button>
    <button class="modal-btn sec" id="cloud-cancel">Cancel</button>
  `;
  DOM.modal.backdrop.classList.remove('hidden');

  let mode = 'login';
  const tLogin = document.getElementById('cloud-tab-login');
  const tReg = document.getElementById('cloud-tab-reg');
  const emailEl = document.getElementById('cloud-email');
  const submitBtn = document.getElementById('cloud-submit');
  const errEl = document.getElementById('cloud-err');

  tLogin.onclick = () => {
    mode = 'login';
    tLogin.classList.remove('sec'); tReg.classList.add('sec');
    emailEl.classList.add('hidden');
    submitBtn.textContent = 'Sign In';
  };
  tReg.onclick = () => {
    mode = 'register';
    tReg.classList.remove('sec'); tLogin.classList.add('sec');
    emailEl.classList.remove('hidden');
    submitBtn.textContent = 'Create Account & Sync';
  };
  document.getElementById('cloud-cancel').onclick = hideModal;

  submitBtn.onclick = async () => {
    const userVal = document.getElementById('cloud-user').value.trim();
    const emailVal = emailEl.value.trim();
    const passVal = document.getElementById('cloud-pass').value;
    if (!userVal || passVal.length < 6) {
      errEl.textContent = 'Enter username and 6+ character password.';
      return;
    }
    submitBtn.disabled = true;
    submitBtn.textContent = 'Connecting...';
    errEl.textContent = '';
    try {
      if (mode === 'register') {
        await state.cloud.signup(userVal, emailVal || `${userVal}@aenrox.local`, passVal);
      } else {
        await state.cloud.login(userVal, passVal);
      }
      await state.cloud.pushSave(state.save.data);
      hideModal();
      state.audio.playReward();
      showToast('Cloud Account Connected & Synced!');
      if (onSuccess) onSuccess();
    } catch (err) {
      errEl.textContent = err.message || 'Authentication failed';
      submitBtn.disabled = false;
      submitBtn.textContent = mode === 'register' ? 'Create Account & Sync' : 'Sign In';
    }
  };
}

function renderProfileTab(container) {
  const p = state.save.data.profile;
  const st = state.save.data.stats;
  const av = AVATARS.find(a => a.id === p.avatarId) || AVATARS[0];
  const tierInfo = getAlchemistRank(st.levelsCleared || 0, st.totalStars || 0);
  const cloudUser = state.cloud?.getUser();
  const signedIn = state.cloud?.isSignedIn();
  const lastSync = state.cloud?.getLastSyncAt();
  const syncText = lastSync ? `Last synced: ${new Date(lastSync).toLocaleTimeString()}` : 'Connected & Ready';

  container.innerHTML = `
    <div class="glass-card" style="display:flex;flex-direction:column;gap:12px;align-items:center;">
      <div style="width:68px;height:68px;border-radius:50%;overflow:hidden;border:2px solid #d500f9;box-shadow:0 0 18px rgba(213,0,249,0.5);">${renderAvatarSvg(av)}</div>
      <div style="font-size:12px;font-weight:900;color:${tierInfo.color};letter-spacing:1px;">${tierInfo.title.toUpperCase()}</div>
      <div style="display:flex;gap:8px;width:100%;">
        <input type="text" id="profile-name" value="${p.name}" maxlength="14" style="flex:1;padding:9px 12px;border-radius:10px;border:1px solid rgba(255,255,255,0.25);background:rgba(6,10,28,0.9);color:#fff;font-weight:700;" />
        <button class="modal-btn" id="btn-save-name" style="width:auto;padding:8px 14px;">Save</button>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;">
        ${AVATARS.map(a => `<button class="modal-btn ${a.id === p.avatarId ? '' : 'sec'} avatar-option" data-id="${a.id}" style="width:44px;height:44px;padding:3px;border-radius:50%;">${renderAvatarSvg(a)}</button>`).join('')}
      </div>
    </div>
    <div class="glass-card" style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;text-align:center;">
      <div><div style="font-size:18px;font-weight:900;color:#7af3ff;">${st.levelsCleared}</div><div style="font-size:10px;color:#9eb0da;">CLEARED</div></div>
      <div><div style="font-size:18px;font-weight:900;color:#ffd54f;">${st.totalStars}</div><div style="font-size:10px;color:#9eb0da;">STARS</div></div>
      <div><div style="font-size:18px;font-weight:900;color:#f0abfc;">${state.save.data.daily.streak}d</div><div style="font-size:10px;color:#9eb0da;">STREAK</div></div>
    </div>
    <div class="glass-card" style="display:flex;flex-direction:column;gap:10px;">
      <div style="font-size:12px;font-weight:900;color:#7af3ff;letter-spacing:1px;">AENROX CLOUD SAVE</div>
      ${signedIn && cloudUser ? `
        <div style="font-size:12px;color:#cbd5e1;">Signed in as <strong style="color:#fff;">@${cloudUser.username}</strong> &bull; ${syncText}</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          <button class="modal-btn" id="btn-cloud-push" style="padding:9px;font-size:12px;">Upload Sync</button>
          <button class="modal-btn sec" id="btn-cloud-pull" style="padding:9px;font-size:12px;">Restore Cloud</button>
        </div>
        <button class="modal-btn danger" id="btn-cloud-logout" style="padding:8px;font-size:11px;">Sign Out</button>
      ` : `
        <div style="font-size:11px;color:#9eb0da;">Sign in with your Aenrox Cloud account to back up progress &amp; sync across devices.</div>
        <button class="modal-btn" id="btn-cloud-auth" style="padding:10px;font-size:13px;">Sign In / Create Cloud Account</button>
      `}
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:2px;">
        <button class="modal-btn sec" id="btn-export-code" style="padding:8px;font-size:11px;">Export Save Code</button>
        <button class="modal-btn sec" id="btn-import-code" style="padding:8px;font-size:11px;">Import Save Code</button>
      </div>
    </div>
  `;

  document.getElementById('btn-save-name').onclick = () => {
    const val = document.getElementById('profile-name').value.trim();
    if (val) {
      p.name = val;
      state.save.save();
      updateHomeUI();
      showToast('Name updated!');
    }
  };

  container.querySelectorAll('.avatar-option').forEach(btn => {
    btn.onclick = () => {
      p.avatarId = Number(btn.dataset.id);
      state.save.save();
      state.audio.playSelect();
      renderProfileTab(container);
      updateHomeUI();
    };
  });

  const authBtn = document.getElementById('btn-cloud-auth');
  if (authBtn) authBtn.onclick = () => showCloudAuthModal(() => renderProfileTab(container));

  const pushBtn = document.getElementById('btn-cloud-push');
  if (pushBtn) pushBtn.onclick = async () => {
    pushBtn.textContent = 'Syncing...';
    try {
      await state.cloud.pushSave(state.save.data);
      state.audio.playReward();
      showToast('Cloud Save Synced!');
      renderProfileTab(container);
    } catch (e) {
      showToast(e.message || 'Cloud sync failed');
      pushBtn.textContent = 'Upload Sync';
    }
  };

  const pullBtn = document.getElementById('btn-cloud-pull');
  if (pullBtn) pullBtn.onclick = async () => {
    pullBtn.textContent = 'Loading...';
    try {
      const remote = await state.cloud.pullSave();
      if (remote) {
        state.save.data = remote;
        state.save._validate();
        state.save.save();
        applyTheme(state.save.data.profile.activeTheme);
        updateHomeUI();
        state.audio.playReward();
        showToast('Cloud Progress Restored!');
        renderProfileTab(container);
      } else {
        showToast('No remote cloud save found yet.');
        pullBtn.textContent = 'Restore Cloud';
      }
    } catch (e) {
      showToast(e.message || 'Restore failed');
      pullBtn.textContent = 'Restore Cloud';
    }
  };

  const logoutBtn = document.getElementById('btn-cloud-logout');
  if (logoutBtn) logoutBtn.onclick = () => {
    state.cloud.logout();
    renderProfileTab(container);
    showToast('Signed out of Cloud');
  };

  document.getElementById('btn-export-code').onclick = () => {
    const code = state.cloud.exportSaveCode(state.save.data);
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(code).catch(() => {});
    DOM.modal.card.innerHTML = `
      <h3 style="color:#7af3ff;text-align:center;">Offline Backup Save Code</h3>
      <textarea readonly style="width:100%;height:96px;padding:8px;border-radius:10px;background:#060a1c;color:#fff;font-size:11px;border:1px solid rgba(0,229,255,0.4);">${code}</textarea>
      <button class="modal-btn" id="exp-ok">Done</button>
    `;
    DOM.modal.backdrop.classList.remove('hidden');
    document.getElementById('exp-ok').onclick = hideModal;
  };

  document.getElementById('btn-import-code').onclick = () => {
    DOM.modal.card.innerHTML = `
      <h3 style="color:#7af3ff;text-align:center;">Restore From Save Code</h3>
      <textarea id="imp-area" placeholder="Paste LS1:... code here" style="width:100%;height:96px;padding:8px;border-radius:10px;background:#060a1c;color:#fff;font-size:11px;border:1px solid rgba(213,0,249,0.5);"></textarea>
      <button class="modal-btn" id="imp-go">Restore Progress</button>
      <button class="modal-btn sec" id="imp-cancel">Cancel</button>
    `;
    DOM.modal.backdrop.classList.remove('hidden');
    document.getElementById('imp-cancel').onclick = hideModal;
    document.getElementById('imp-go').onclick = () => {
      try {
        const imported = state.cloud.importSaveCode(document.getElementById('imp-area').value);
        state.save.data = imported;
        state.save._validate();
        state.save.save();
        applyTheme(state.save.data.profile.activeTheme);
        updateHomeUI();
        hideModal();
        renderProfileTab(container);
        showToast('Backup Save Restored!');
      } catch (e) {
        showToast(e.message || 'Invalid save code');
      }
    };
  };
}

function renderPowerupShop(container) {
  const inv = state.save.data.inventory;
  const items = [
    { key: 'undo', ico: ICONS.undo, label: 'Undo Pack (+1)', count: inv.undo, cost: 50 },
    { key: 'hint', ico: ICONS.hint, label: 'Hint Pack (+1)', count: inv.hint, cost: 80 },
    { key: 'addBottle', ico: ICONS.bottle, label: 'Extra Bottle (+1)', count: inv.addBottle, cost: 120 }
  ];

  container.innerHTML = items.map(it => `
    <div class="glass-card" style="display:flex;justify-content:space-between;align-items:center;">
      <div style="display:flex;align-items:center;gap:10px;">
        <div style="width:38px;height:38px;border-radius:10px;background:rgba(255,255,255,0.08);display:flex;align-items:center;justify-content:center;">${it.ico}</div>
        <div>
          <div style="font-weight:800;font-size:14px;">${it.label}</div>
          <div style="font-size:11px;color:#9eb0da;">Owned: ${it.count}</div>
        </div>
      </div>
      <button class="modal-btn" data-key="${it.key}" data-cost="${it.cost}" style="width:auto;padding:8px 14px;font-size:12px;display:inline-flex;align-items:center;gap:5px;">${ICONS.coin} ${it.cost}</button>
    </div>
  `).join('') + `
    <div class="glass-card" style="display:flex;justify-content:space-between;align-items:center;">
      <div style="display:flex;align-items:center;gap:10px;">
        <div style="width:38px;height:38px;border-radius:10px;background:rgba(255,255,255,0.08);display:flex;align-items:center;justify-content:center;">${ICONS.coin}</div>
        <div>
          <div style="font-weight:800;font-size:14px;">+500 Coins Pack</div>
          <div style="font-size:11px;color:#9eb0da;">Exchange Gems</div>
        </div>
      </div>
      <button class="modal-btn" id="btn-gem-exchange" style="width:auto;padding:8px 14px;font-size:12px;display:inline-flex;align-items:center;gap:5px;">${ICONS.gem} 25</button>
    </div>
  `;

  container.querySelectorAll('[data-key]').forEach(btn => {
    btn.onclick = () => {
      const key = btn.dataset.key;
      const cost = Number(btn.dataset.cost);
      if (state.save.buyPowerup(key, cost)) {
        state.audio.playReward();
        updateHomeUI();
        updateGameControls();
        DOM.sub.coins.textContent = Number(state.save.data.profile.coins).toLocaleString();
        renderPowerupShop(container);
      } else {
        state.audio.playInvalid();
        showToast('Not enough coins!');
      }
    };
  });

  document.getElementById('btn-gem-exchange').onclick = () => {
    if (state.save.data.profile.gems >= 25) {
      state.save.data.profile.gems -= 25;
      state.save.data.profile.coins += 500;
      state.save.save();
      state.audio.playReward();
      updateHomeUI();
      DOM.sub.coins.textContent = Number(state.save.data.profile.coins).toLocaleString();
      renderPowerupShop(container);
    } else {
      showToast('Not enough gems!');
    }
  };
}

function renderSettingsTab(container) {
  const s = state.save.data.settings;
  container.innerHTML = `
    <div class="glass-card" style="display:flex;flex-direction:column;gap:14px;">
      <label style="display:flex;justify-content:space-between;align-items:center;">
        <span>Music Volume</span>
        <input type="range" min="0" max="1" step="0.05" value="${s.musicVolume}" id="set-music">
      </label>
      <label style="display:flex;justify-content:space-between;align-items:center;">
        <span>SFX Volume</span>
        <input type="range" min="0" max="1" step="0.05" value="${s.sfxVolume}" id="set-sfx">
      </label>
      <label style="display:flex;justify-content:space-between;align-items:center;">
        <span>Mute All Audio</span>
        <input type="checkbox" ${s.muted ? 'checked' : ''} id="set-mute">
      </label>
      <label style="display:flex;justify-content:space-between;align-items:center;">
        <span>Vibration Haptics</span>
        <input type="checkbox" ${s.haptics ? 'checked' : ''} id="set-haptics">
      </label>
    </div>
    <button class="modal-btn danger" id="btn-reset">Reset All Progress</button>
  `;

  document.getElementById('set-music').oninput = (e) => { s.musicVolume = parseFloat(e.target.value); state.audio.applySettings(s); state.save.save(); };
  document.getElementById('set-sfx').oninput = (e) => { s.sfxVolume = parseFloat(e.target.value); state.audio.applySettings(s); state.save.save(); };
  document.getElementById('set-mute').onchange = (e) => { s.muted = e.target.checked; state.audio.applySettings(s); state.save.save(); };
  document.getElementById('set-haptics').onchange = (e) => { s.haptics = e.target.checked; state.save.save(); };
  document.getElementById('btn-reset').onclick = () => {
    if (confirm('Reset all LIQUID SORT progress?')) {
      state.save.resetProgress();
      location.reload();
    }
  };
}

// --- Modal & Toast ---
function showWinModal(stars, coins) {
  DOM.modal.card.innerHTML = `
    <h2 style="text-align:center;color:#7af3ff;">${state.dailyConfig ? 'Daily Complete!' : `Level ${state.levelConfig.level} Cleared!`}</h2>
    <div style="text-align:center;font-size:32px;color:#ffbe26;">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</div>
    <div style="text-align:center;font-size:14px;color:#cbd5e1;display:flex;align-items:center;justify-content:center;gap:6px;">Moves: ${state.engine.moves} &bull; Reward: +${coins} ${ICONS.coin}</div>
    <button class="modal-btn" id="modal-next" style="display:inline-flex;align-items:center;justify-content:center;gap:8px;">${state.dailyConfig ? 'Back to Home' : `${ICONS.play} Next Level`}</button>
    <button class="modal-btn sec" id="modal-replay" style="display:inline-flex;align-items:center;justify-content:center;gap:8px;">${ICONS.restart} Replay</button>
    <button class="modal-btn sec" id="modal-home" style="display:inline-flex;align-items:center;justify-content:center;gap:8px;">${ICONS.home} Home</button>
  `;
  DOM.modal.backdrop.classList.remove('hidden');

  document.getElementById('modal-home').onclick = () => {
    hideModal();
    state.audio.playMusic('menu');
    toggleScreen('home');
  };
  document.getElementById('modal-replay').onclick = () => {
    hideModal();
    startLevel(state.levelConfig.level || 1, !!state.dailyConfig);
  };
  document.getElementById('modal-next').onclick = () => {
    hideModal();
    if (state.dailyConfig) {
      state.audio.playMusic('menu');
      toggleScreen('home');
      return;
    }
    const nextLvl = state.levelConfig.level + 1;
    if (nextLvl <= 1000) startLevel(nextLvl);
    else {
      showToast('All 1000 Levels Mastered!');
      toggleScreen('home');
    }
  };
}

function hideModal() {
  DOM.modal.backdrop.classList.add('hidden');
}

function showToast(msg) {
  DOM.modal.toast.textContent = msg;
  DOM.modal.toast.classList.remove('hidden');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => DOM.modal.toast.classList.add('hidden'), 2200);
}

// --- Event Listeners ---
function setupEventListeners() {
  DOM.navBtns.forEach(btn => {
    btn.onclick = () => {
      state.audio.handleUserInteraction();
      state.audio.playClick();
      DOM.navBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const tab = btn.dataset.tab;
      if (tab === 'home') {
        state.audio.playMusic('menu');
        toggleScreen('home');
      } else {
        showSubScreen(tab);
      }
    };
  });

  DOM.home.btnPlay.onclick = () => {
    state.audio.handleUserInteraction();
    state.audio.playClick();
    const nextLvl = Math.min(1000, state.save.data.campaign.currentLevel || 1);
    startLevel(nextLvl);
  };

  DOM.home.tiles.levels.onclick = () => { state.audio.playClick(); showSubScreen('levels'); };
  DOM.home.tiles.daily.onclick = () => { state.audio.playClick(); showSubScreen('daily'); };
  DOM.home.tiles.bottles.onclick = () => { state.audio.playClick(); showSubScreen('bottles'); };
  DOM.home.tiles.themes.onclick = () => { state.audio.playClick(); showSubScreen('themes'); };

  DOM.home.btnMenuProfile.onclick = () => { state.audio.playClick(); showSubScreen('profile'); };
  DOM.home.btnCoinsShop.onclick = () => { state.audio.playClick(); showSubScreen('shop'); };
  DOM.home.btnGemsShop.onclick = () => { state.audio.playClick(); showSubScreen('shop'); };
  DOM.home.btnHomeSettings.onclick = () => { state.audio.playClick(); showSubScreen('settings'); };

  DOM.game.back.onclick = () => { state.audio.playClick(); closeSubOrGame(); };
  DOM.game.shop.onclick = () => { state.audio.playClick(); showSubScreen('shop'); };
  DOM.game.settings.onclick = () => { state.audio.playClick(); showSubScreen('settings'); };

  DOM.game.controls.undo.onclick = () => {
    if (!state.engine || state.pourAnim || state.engine.history.length === 0) {
      state.audio.playInvalid();
      return;
    }
    if (!state.save.usePowerup('undo')) {
      if (state.save.data.profile.coins >= 50) {
        state.save.data.profile.coins -= 50;
        state.save.save();
        updateHomeUI();
      } else {
        state.audio.playInvalid();
        showToast('No Undos left!');
        return;
      }
    }
    state.engine.undo();
    state.selectedBottle = null;
    state.hintMove = null;
    state.audio.playUndo();
    updateGameControls();
  };

  DOM.game.controls.restart.onclick = () => {
    if (!state.engine || state.pourAnim) return;
    state.audio.playClick();
    state.engine.restart();
    state.selectedBottle = null;
    state.hintMove = null;
    updateGameControls();
  };

  DOM.game.controls.hint.onclick = () => {
    if (!state.engine || state.pourAnim) return;
    const hint = state.engine.getHint();
    if (!hint) {
      state.audio.playInvalid();
      showToast('No moves left — try Undo or Add Bottle!');
      return;
    }
    if (!state.save.usePowerup('hint')) {
      if (state.save.data.profile.coins >= 80) {
        state.save.data.profile.coins -= 80;
        state.save.save();
        updateHomeUI();
      } else {
        state.audio.playInvalid();
        showToast('No Hints left!');
        return;
      }
    }
    state.hintMove = hint;
    state.hintStartTime = state.timeSec;
    state.audio.playHint();
    updateGameControls();
  };

  DOM.game.controls.addBottle.onclick = () => {
    if (!state.engine || state.pourAnim) return;
    if (state.engine.addedBottles >= state.engine.maxAddBottles) {
      state.audio.playInvalid();
      showToast('Max extra bottles reached!');
      return;
    }
    if (!state.save.usePowerup('addBottle')) {
      if (state.save.data.profile.coins >= 120) {
        state.save.data.profile.coins -= 120;
        state.save.save();
        updateHomeUI();
      } else {
        state.audio.playInvalid();
        showToast('Need 120 coins!');
        return;
      }
    }
    state.engine.addBottle();
    state.audio.playSelect();
    updateGameControls();
  };

  DOM.game.canvas.addEventListener('pointerdown', handleCanvasTap);
  DOM.sub.back.onclick = () => { state.audio.playClick(); closeSubOrGame(); };
  DOM.modal.backdrop.onclick = (e) => { if (e.target === DOM.modal.backdrop) hideModal(); };
}

function closeSubOrGame() {
  if (state.screen === 'sub') {
    if (state.prevScreen === 'game' && state.engine) {
      toggleScreen('game');
      updateGameControls();
    } else {
      DOM.navBtns.forEach(b => b.classList.toggle('active', b.dataset.tab === 'home'));
      state.audio.playMusic('menu');
      toggleScreen('home');
    }
  } else if (state.screen === 'game') {
    state.audio.playMusic('menu');
    toggleScreen('home');
  }
}

function handleNativeBack() {
  if (!DOM.modal.backdrop.classList.contains('hidden')) {
    hideModal();
    return true;
  }
  if (state.screen !== 'home') {
    closeSubOrGame();
    return true;
  }
  return false;
}

// --- Bootstrap ---
document.addEventListener('DOMContentLoaded', init);
