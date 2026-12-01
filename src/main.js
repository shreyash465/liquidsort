import { LIQUID_COLORS, WORLDS, THEMES, BOTTLE_SKINS, ACHIEVEMENTS, AVATARS, getWorldForLevel } from './core/config.js';
import { SaveManager, LeaderboardAdapter } from './core/save.js';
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
  save: null,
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
  state.renderer.renderMenuShowcase(ctx, w, h, state.timeSec, state.save.data.profile.activeSkin);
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

// --- UI Updates ---
function updateHomeUI() {
  const p = state.save.data.profile;
  const av = AVATARS.find(a => a.id === p.avatarId) || AVATARS[0];
  DOM.home.avatar.textContent = av.emoji;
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
    DOM.bg.src = theme.bgFile;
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
    <div class="glass-card" style="text-align:center;display:flex;flex-direction:column;gap:10px;padding:18px;">
      <div style="font-size:28px;">📅</div>
      <h3 style="color:#7af3ff;font-size:18px;">Daily Challenge — ${today}</h3>
      <p style="font-size:13px;color:#cbd5e1;">Colors: ${dailyLevel.colorCount} • Par Moves: ${dailyLevel.parMoves}</p>
      <p style="font-size:13px;color:#ffd54f;font-weight:800;">Reward: ${dailyLevel.rewardCoins} 🪙 + ${dailyLevel.rewardGems} 💎 • Streak: ${dailyState.streak}d</p>
      ${!dailyState.completed
        ? `<button class="modal-btn" id="btn-play-daily">▶ PLAY DAILY PUZZLE</button>`
        : (!dailyState.claimed
          ? `<button class="modal-btn" id="btn-claim-daily">🎁 CLAIM REWARD</button>`
          : `<div style="color:#4ade80;font-weight:900;">✓ COMPLETED TODAY! Come back tomorrow.</div>`)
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
  items.forEach(item => {
    const isUnlocked = type === 'skin'
      ? state.save.data.profile.unlockedSkins.includes(item.id)
      : state.save.data.profile.unlockedThemes.includes(item.id);
    const isActive = type === 'skin'
      ? state.save.data.profile.activeSkin === item.id
      : state.save.data.profile.activeTheme === item.id;

    const card = document.createElement('div');
    card.className = 'glass-card';
    card.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:12px;';
    const badgeColor = item.rimTint || item.ambientTint || '#8c1eff';
    card.innerHTML = `
      <div style="display:flex;align-items:center;gap:10px;">
        <div style="width:42px;height:42px;border-radius:10px;background:${badgeColor};display:flex;align-items:center;justify-content:center;font-size:20px;border:1px solid rgba(255,255,255,0.3);">${type === 'skin' ? '🧪' : '🏛️'}</div>
        <div>
          <div style="font-weight:800;font-size:14px;">${item.name}</div>
          <div style="font-size:11px;color:#9eb0da;">${item.description || item.silhouette?.toUpperCase() || ''}</div>
        </div>
      </div>
      <button class="modal-btn ${isActive ? 'sec' : ''}" style="width:auto;padding:8px 14px;font-size:12px;">
        ${isActive ? 'Equipped' : (isUnlocked ? 'Equip' : `🪙 ${item.cost}`)}
      </button>
    `;

    card.querySelector('button').onclick = () => {
      if (isUnlocked) {
        if (type === 'skin') state.save.data.profile.activeSkin = item.id;
        else state.save.data.profile.activeTheme = item.id;
        applyTheme(state.save.data.profile.activeTheme);
        state.save.save();
        state.audio.playSelect();
        renderSubContent(type === 'skin' ? 'bottles' : 'themes');
      } else if (state.save.data.profile.coins >= item.cost) {
        if (type === 'skin') state.save.unlockSkin(item.id, item.cost);
        else state.save.unlockTheme(item.id, item.cost);
        applyTheme(state.save.data.profile.activeTheme);
        state.audio.playReward();
        DOM.sub.coins.textContent = Number(state.save.data.profile.coins).toLocaleString();
        renderSubContent(type === 'skin' ? 'bottles' : 'themes');
        updateHomeUI();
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
        <div style="font-size:24px;">${isUnlocked ? '🏆' : '🔒'}</div>
        <div>
          <div style="font-weight:800;font-size:14px;color:${isUnlocked ? '#ffd54f' : '#eef2ff'}">${ach.title}</div>
          <div style="font-size:11px;color:#9eb0da;">${ach.description}</div>
        </div>
      </div>
      <div style="font-size:11px;font-weight:800;color:${isUnlocked ? '#4ade80' : '#7af3ff'};">
        ${isUnlocked ? 'UNLOCKED' : `+${ach.rewardCoins} 🪙`}
      </div>
    `;
    container.appendChild(card);
  });
}

function renderLeaderboardTab(container) {
  state.leaderboard.entries = [];
  const p = state.save.data.profile;
  const st = state.save.data.stats;
  const rivals = [
    ['Alchemist Lyra', 142, 405, 88],
    ['Master Kael', 118, 330, 64],
    ['ZephyrLab', 94, 260, 48],
    ['NovaSort', 72, 198, 35],
    ['PotionVex', 45, 120, 19],
    ['CrystalAen', 24, 65, 9],
    ['ElixirPip', 8, 22, 3],
    [p.name, st.levelsCleared || 0, st.totalStars || 0, st.perfectClears || 0]
  ];
  rivals.forEach(r => state.leaderboard.addEntry(r[0], r[1], r[2], r[3]));

  const lb = state.leaderboard.getLeaderboard('levels_cleared', 10);
  const rank = state.leaderboard.getPlayerRank(p.name, 'levels_cleared');

  let html = `<div class="glass-card" style="text-align:center;font-weight:900;color:#7af3ff;">Your Global Rank: #${rank || '-'} • ${st.levelsCleared} Cleared</div>`;
  lb.forEach((entry, idx) => {
    const isMe = entry.name === p.name;
    html += `
      <div class="glass-card" style="display:flex;justify-content:space-between;align-items:center;${isMe ? 'border-color:#d500f9;background:rgba(140,30,255,0.22);' : ''}">
        <span style="font-weight:900;color:#ffd54f;width:34px;">#${idx + 1}</span>
        <span style="flex:1;font-weight:800;">${entry.name}</span>
        <span style="font-size:12px;color:#7af3ff;font-weight:800;">${entry.levelsCleared} Lvs • ★${entry.stars}</span>
      </div>
    `;
  });
  container.innerHTML = html;
}

function renderProfileTab(container) {
  const p = state.save.data.profile;
  const st = state.save.data.stats;
  const av = AVATARS.find(a => a.id === p.avatarId) || AVATARS[0];
  container.innerHTML = `
    <div class="glass-card" style="display:flex;flex-direction:column;gap:12px;align-items:center;">
      <div style="width:64px;height:64px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:34px;background:linear-gradient(135deg,#00e5ff,#d500f9);">${av.emoji}</div>
      <div style="display:flex;gap:8px;width:100%;">
        <input type="text" id="profile-name" value="${p.name}" maxlength="14" style="flex:1;padding:9px 12px;border-radius:10px;border:1px solid rgba(255,255,255,0.25);background:rgba(6,10,28,0.9);color:#fff;font-weight:700;" />
        <button class="modal-btn" id="btn-save-name" style="width:auto;padding:8px 14px;">Save</button>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;">
        ${AVATARS.map(a => `<button class="modal-btn ${a.id === p.avatarId ? '' : 'sec'} avatar-option" data-id="${a.id}" style="width:42px;height:42px;padding:0;font-size:20px;">${a.emoji}</button>`).join('')}
      </div>
    </div>
    <div class="glass-card" style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;text-align:center;">
      <div><div style="font-size:18px;font-weight:900;color:#7af3ff;">${st.levelsCleared}</div><div style="font-size:10px;color:#9eb0da;">CLEARED</div></div>
      <div><div style="font-size:18px;font-weight:900;color:#ffd54f;">${st.totalStars}</div><div style="font-size:10px;color:#9eb0da;">STARS</div></div>
      <div><div style="font-size:18px;font-weight:900;color:#f0abfc;">${state.save.data.daily.streak}d</div><div style="font-size:10px;color:#9eb0da;">STREAK</div></div>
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
}

function renderPowerupShop(container) {
  const inv = state.save.data.inventory;
  const items = [
    { key: 'undo', label: '↺ Undo Pack (+1)', count: inv.undo, cost: 50 },
    { key: 'hint', label: '💡 Hint Pack (+1)', count: inv.hint, cost: 80 },
    { key: 'addBottle', label: '🧪 Extra Bottle (+1)', count: inv.addBottle, cost: 120 }
  ];

  container.innerHTML = items.map(it => `
    <div class="glass-card" style="display:flex;justify-content:space-between;align-items:center;">
      <div>
        <div style="font-weight:800;font-size:14px;">${it.label}</div>
        <div style="font-size:11px;color:#9eb0da;">Owned: ${it.count}</div>
      </div>
      <button class="modal-btn" data-key="${it.key}" data-cost="${it.cost}" style="width:auto;padding:8px 14px;font-size:12px;">🪙 ${it.cost}</button>
    </div>
  `).join('') + `
    <div class="glass-card" style="display:flex;justify-content:space-between;align-items:center;">
      <div>
        <div style="font-weight:800;font-size:14px;">🪙 +500 Coins Pack</div>
        <div style="font-size:11px;color:#9eb0da;">Exchange Gems</div>
      </div>
      <button class="modal-btn" id="btn-gem-exchange" style="width:auto;padding:8px 14px;font-size:12px;">💎 25</button>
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
    <div style="text-align:center;font-size:14px;color:#cbd5e1;">Moves: ${state.engine.moves} • Reward: +${coins} 🪙</div>
    <button class="modal-btn" id="modal-next">${state.dailyConfig ? 'Back to Home' : '▶ Next Level'}</button>
    <button class="modal-btn sec" id="modal-replay">⟳ Replay</button>
    <button class="modal-btn sec" id="modal-home">⌂ Home</button>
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
