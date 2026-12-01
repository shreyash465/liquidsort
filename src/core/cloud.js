// src/core/cloud.js
// AENROX Cloud Save & Global Ranking Client (dedicated slot: 2 for LIQUID SORT)

export const CLOUD_API_URL = 'https://overswarm-accounts.onrender.com';
const TOKEN_KEY = 'liquidsort_cloud_token_v1';
const USER_KEY = 'liquidsort_cloud_user_v1';
const LAST_SYNC_KEY = 'liquidsort_cloud_sync_v1';

export function getAlchemistRank(levelsCleared = 0, stars = 0) {
  const score = levelsCleared * 10 + stars * 2;
  if (score >= 2500) return { tier: 5, title: 'Mythic Sorcerer', color: '#ff4fd8', nextTarget: 0 };
  if (score >= 900) return { tier: 4, title: 'Grand Alchemist', color: '#ffd54f', nextTarget: 2500 - score };
  if (score >= 300) return { tier: 3, title: 'Master Elixirist', color: '#00e5ff', nextTarget: 900 - score };
  if (score >= 60) return { tier: 2, title: 'Apprentice Sorter', color: '#a855f7', nextTarget: 300 - score };
  return { tier: 1, title: 'Novice Alchemist', color: '#38bdf8', nextTarget: 60 - score };
}

export class AenroxCloudClient {
  constructor(storage = null, fetchImpl = null) {
    this.storage = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
    this.fetchFn = fetchImpl || (typeof fetch !== 'undefined' ? fetch.bind(globalThis) : null);
  }

  getToken() {
    try {
      return this.storage ? this.storage.getItem(TOKEN_KEY) || '' : '';
    } catch {
      return '';
    }
  }

  getUser() {
    try {
      const raw = this.storage ? this.storage.getItem(USER_KEY) : null;
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  getLastSyncAt() {
    try {
      return this.storage ? Number(this.storage.getItem(LAST_SYNC_KEY) || 0) : 0;
    } catch {
      return 0;
    }
  }

  isSignedIn() {
    return Boolean(this.getToken() && this.getUser());
  }

  _setSession(token, user) {
    if (!this.storage) return;
    if (token) this.storage.setItem(TOKEN_KEY, token);
    if (user) this.storage.setItem(USER_KEY, JSON.stringify(user));
  }

  logout() {
    if (!this.storage) return;
    this.storage.removeItem(TOKEN_KEY);
    this.storage.removeItem(USER_KEY);
  }

  async _request(path, { method = 'GET', body = null, auth = false } = {}) {
    if (!this.fetchFn) throw new Error('Network unavailable');
    const headers = { 'Content-Type': 'application/json' };
    if (auth) {
      const tok = this.getToken();
      if (!tok) throw new Error('Not signed in');
      headers.Authorization = `Bearer ${tok}`;
    }
    const resp = await this.fetchFn(`${CLOUD_API_URL}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) throw new Error(data.error || `HTTP ${resp.status}`);
    return data;
  }

  async signup(username, email, password) {
    const data = await this._request('/api/auth/register', {
      method: 'POST',
      body: { username, email, password }
    });
    this._setSession(data.token, data.user);
    return data.user;
  }

  async login(identifier, password) {
    const data = await this._request('/api/auth/login', {
      method: 'POST',
      body: { identifier, username: identifier, password }
    });
    this._setSession(data.token, data.user);
    return data.user;
  }

  async pushSave(saveData) {
    if (!this.isSignedIn()) throw new Error('Sign in to sync Cloud Save');
    const p = saveData?.profile || {};
    const c = saveData?.campaign || {};
    const st = saveData?.stats || {};
    const payload = {
      slot: 2,
      level: c.currentLevel || 1,
      world: Math.ceil((c.highestUnlocked || 1) / 100),
      coins: p.coins || 0,
      xp: p.xp || 0,
      squad_size: st.totalStars || 0,
      weapon_tier: p.level || 1,
      upgrades: { activeTheme: p.activeTheme || 1, activeSkin: p.activeSkin || 1 },
      stats: {
        maxUnlocked: c.highestUnlocked || 1,
        levelsCleared: st.levelsCleared || 0,
        totalStars: st.totalStars || 0,
        perfectClears: st.perfectClears || 0,
        liquidsortSave: saveData
      }
    };
    const res = await this._request('/save', { method: 'POST', body: payload, auth: true });
    if (this.storage) this.storage.setItem(LAST_SYNC_KEY, String(Date.now()));
    return res;
  }

  async pullSave() {
    if (!this.isSignedIn()) throw new Error('Sign in to restore Cloud Save');
    const res = await this._request('/save?slot=2', { auth: true });
    const remote = res?.save?.stats?.liquidsortSave || null;
    if (remote && this.storage) {
      this.storage.setItem(LAST_SYNC_KEY, String(Date.now()));
    }
    return remote;
  }

  async fetchGlobalLeaderboard(limit = 20) {
    const res = await this._request(`/leaderboard?limit=${limit}`);
    return Array.isArray(res?.leaderboard) ? res.leaderboard : [];
  }

  exportSaveCode(saveData) {
    const json = JSON.stringify({ v: 1, game: 'LIQUIDSORT', data: saveData });
    const bytes = new TextEncoder().encode(json);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    const b64 = typeof btoa === 'function' ? btoa(bin) : Buffer.from(bytes).toString('base64');
    return `LS1:${b64}`;
  }

  importSaveCode(code) {
    const trimmed = String(code || '').trim();
    if (!trimmed.startsWith('LS1:')) throw new Error('Invalid LIQUID SORT save code');
    const b64 = trimmed.slice(4);
    let bytes;
    if (typeof atob === 'function') {
      const bin = atob(b64);
      bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    } else {
      bytes = new Uint8Array(Buffer.from(b64, 'base64'));
    }
    const parsed = JSON.parse(new TextDecoder().decode(bytes));
    if (!parsed || parsed.game !== 'LIQUIDSORT' || !parsed.data?.profile) {
      throw new Error('Corrupt LIQUID SORT save code');
    }
    return parsed.data;
  }
}
