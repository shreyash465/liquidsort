import { ACHIEVEMENTS, BOTTLE_SKINS, THEMES, AVATARS } from './config.js';

export const SAVE_KEY = 'liquidsort_save_v1';
export const SAVE_BACKUP_KEY = 'liquidsort_save_v1_backup';

export function createDefaultSave() {
  return {
    profile: {
      name: 'Shreyash',
      avatarId: AVATARS[0]?.id || 1,
      level: 28,
      xp: 450,
      coins: 12540,
      gems: 320,
      unlockedSkins: [BOTTLE_SKINS[0]?.id || 1],
      activeSkin: BOTTLE_SKINS[0]?.id || 1,
      unlockedThemes: [THEMES[0]?.id || 1],
      activeTheme: THEMES[0]?.id || 1
    },
    campaign: {
      currentLevel: 1,
      highestUnlocked: 1,
      levels: {}
    },
    inventory: {
      undo: 5,
      hint: 3,
      addBottle: 1
    },
    daily: {
      lastDate: '',
      completed: false,
      claimed: false,
      streak: 0
    },
    settings: {
      musicVolume: 0.55,
      sfxVolume: 0.8,
      muted: false,
      haptics: true,
      graphics: 'high'
    },
    stats: {
      levelsCleared: 0,
      totalPours: 0,
      perfectClears: 0,
      totalStars: 0
    },
    achievements: {
      unlocked: []
    }
  };
}

export class SaveManager {
  constructor(storage = null) {
    this.storage = storage || localStorage;
    this.data = null;
  }

  load() {
    try {
      const raw = this.storage.getItem(SAVE_KEY);
      if (raw) {
        this.data = JSON.parse(raw);
        this._validate();
        return this.data;
      }
    } catch (e) {
      console.warn('Primary save corrupted, attempting recovery...', e);
      this.data = this._recoverBackup();
    }

    if (!this.data) {
      this.data = createDefaultSave();
    }
    return this.data;
  }

  save(data = this.data) {
    if (!data) return;
    try {
      // Backup current primary before overwriting
      const currentPrimary = this.storage.getItem(SAVE_KEY);
      if (currentPrimary) {
        this.storage.setItem(SAVE_BACKUP_KEY, currentPrimary);
      }
      this.storage.setItem(SAVE_KEY, JSON.stringify(data));
    } catch (e) {
      console.error('Save failed:', e);
    }
  }

  _normalizeSkinId(val) {
    if (typeof val === 'number' && val >= 1 && val <= BOTTLE_SKINS.length) return val;
    if (typeof val === 'string') {
      const bySil = BOTTLE_SKINS.find(s => s.silhouette === val || String(s.id) === val);
      if (bySil) return bySil.id;
    }
    return 1;
  }

  _normalizeThemeId(val) {
    if (typeof val === 'number' && val >= 1 && val <= THEMES.length) return val;
    if (typeof val === 'string') {
      if (val === 'magical_lab') return 1;
      const byNum = THEMES.find(t => String(t.id) === val || t.name.toLowerCase() === val.toLowerCase());
      if (byNum) return byNum.id;
    }
    return 1;
  }

  _validate() {
    if (!this.data || typeof this.data !== 'object') {
      this.data = createDefaultSave();
      return;
    }
    const defaults = createDefaultSave();
    for (const key of Object.keys(defaults)) {
      if (!(key in this.data) || !this.data[key] || typeof this.data[key] !== 'object') {
        this.data[key] = defaults[key];
      }
    }
    const p = this.data.profile;
    p.activeSkin = this._normalizeSkinId(p.activeSkin);
    p.activeTheme = this._normalizeThemeId(p.activeTheme);
    const skins = Array.isArray(p.unlockedSkins) ? p.unlockedSkins.map(v => this._normalizeSkinId(v)) : [];
    const themes = Array.isArray(p.unlockedThemes) ? p.unlockedThemes.map(v => this._normalizeThemeId(v)) : [];
    p.unlockedSkins = Array.from(new Set([1, ...skins]));
    p.unlockedThemes = Array.from(new Set([1, ...themes]));
    if (!p.unlockedSkins.includes(p.activeSkin)) p.unlockedSkins.push(p.activeSkin);
    if (!p.unlockedThemes.includes(p.activeTheme)) p.unlockedThemes.push(p.activeTheme);
  }

  _recoverBackup() {
    try {
      const backup = this.storage.getItem(SAVE_BACKUP_KEY);
      if (backup) {
        const parsed = JSON.parse(backup);
        if (parsed && parsed.profile) {
          console.log('Recovered from backup');
          return parsed;
        }
      }
    } catch (e) {
      console.warn('Backup recovery failed', e);
    }
    return createDefaultSave();
  }

  recordLevelWin(levelNum, stars, moves, isPerfect) {
    if (!this.data) this.load();
    
    // Update campaign progress
    if (levelNum > this.data.campaign.highestUnlocked) {
      this.data.campaign.highestUnlocked = levelNum;
    }
    if (levelNum === this.data.campaign.highestUnlocked) {
      this.data.campaign.currentLevel = levelNum + 1;
    }

    // Store level details
    if (!this.data.campaign.levels[levelNum]) {
      this.data.campaign.levels[levelNum] = { stars: 0, moves: Infinity };
    }
    const levelData = this.data.campaign.levels[levelNum];
    if (stars > levelData.stars) levelData.stars = stars;
    if (moves < levelData.moves) levelData.moves = moves;

    // Update stats
    this.data.stats.levelsCleared++;
    this.data.stats.totalStars += stars;
    if (isPerfect) this.data.stats.perfectClears++;

    // Update XP and Level
    const xpGain = 10 + (stars * 5);
    this.data.profile.xp += xpGain;
    this._checkLevelUp();

    this.save();
  }

  _checkLevelUp() {
    const currentLevel = this.data.profile.level;
    const xpNeeded = currentLevel * 100; // Simple formula
    if (this.data.profile.xp >= xpNeeded) {
      this.data.profile.level++;
      this.data.profile.xp -= xpNeeded;
      // Could trigger level up notification here
    }
  }

  usePowerup(key) {
    if (!this.data) this.load();
    if (this.data.inventory[key] > 0) {
      this.data.inventory[key]--;
      this.save();
      return true;
    }
    return false;
  }

  buyPowerup(key, costCoins) {
    if (!this.data) this.load();
    if (this.data.profile.coins >= costCoins) {
      this.data.profile.coins -= costCoins;
      this.data.inventory[key]++;
      this.save();
      return true;
    }
    return false;
  }

  unlockSkin(id, cost) {
    if (!this.data) this.load();
    const sid = this._normalizeSkinId(id);
    if (this.data.profile.unlockedSkins.includes(sid)) {
      this.data.profile.activeSkin = sid;
      this.save();
      return true;
    }
    if (this.data.profile.coins >= cost) {
      this.data.profile.coins -= cost;
      this.data.profile.unlockedSkins.push(sid);
      this.data.profile.activeSkin = sid;
      this.save();
      return true;
    }
    return false;
  }

  unlockTheme(id, cost) {
    if (!this.data) this.load();
    const tid = this._normalizeThemeId(id);
    if (this.data.profile.unlockedThemes.includes(tid)) {
      this.data.profile.activeTheme = tid;
      this.save();
      return true;
    }
    if (this.data.profile.coins >= cost) {
      this.data.profile.coins -= cost;
      this.data.profile.unlockedThemes.push(tid);
      this.data.profile.activeTheme = tid;
      this.save();
      return true;
    }
    return false;
  }

  getDailyState(dateKey) {
    if (!this.data) this.load();
    return {
      completed: this.data.daily.lastDate === dateKey && this.data.daily.completed,
      claimed: this.data.daily.lastDate === dateKey && this.data.daily.claimed,
      streak: this.data.daily.streak
    };
  }

  completeDaily(dateKey) {
    if (!this.data) this.load();
    if (this.data.daily.lastDate !== dateKey) {
      this.data.daily.streak = 0;
    }
    this.data.daily.completed = true;
    this.data.daily.lastDate = dateKey;
    this.save();
  }

  claimDailyReward(dateKey) {
    if (!this.data) this.load();
    if (this.data.daily.completed && !this.data.daily.claimed) {
      this.data.daily.claimed = true;
      this.data.daily.streak++;
      // Add rewards
      this.data.profile.coins += 100;
      this.data.profile.gems += 10;
      this.save();
      return true;
    }
    return false;
  }

  resetProgress() {
    this.data = createDefaultSave();
    this.save();
  }
}

export class LeaderboardAdapter {
  constructor() {
    this.entries = [];
  }

  addEntry(name, levelsCleared, stars, perfect) {
    this.entries.push({ name, levelsCleared, stars, perfect });
  }

  _sortKey(type) {
    if (type === 'levels_cleared' || type === 'levelsCleared') return 'levelsCleared';
    if (type === 'total_stars' || type === 'stars') return 'stars';
    if (type === 'perfect' || type === 'perfectClears') return 'perfect';
    return 'levelsCleared';
  }

  getLeaderboard(type = 'levels_cleared', limit = 10) {
    const key = this._sortKey(type);
    const sorted = [...this.entries].sort((a, b) => (b[key] || 0) - (a[key] || 0));
    return sorted.slice(0, limit);
  }

  getPlayerRank(name, type = 'levels_cleared') {
    const key = this._sortKey(type);
    const sorted = [...this.entries].sort((a, b) => (b[key] || 0) - (a[key] || 0));
    const index = sorted.findIndex(e => e.name === name);
    return index !== -1 ? index + 1 : null;
  }

  getLivePlayerEntry(name, stats) {
    return {
      name,
      levelsCleared: stats.levelsCleared,
      stars: stats.totalStars,
      perfect: stats.perfectClears,
      isLive: true
    };
  }
}
