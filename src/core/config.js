// src/core/config.js
// LIQUID SORT — SORT. POUR. SOLVE.
// © AENROX STUDIOS

export const LIQUID_COLORS = [
  {
    id: 'pink',
    name: 'Neon Pink',
    top: '#ff66c4',
    mid: '#ff2a9d',
    bottom: '#b8006b',
    glow: '#ff47b3',
    meniscus: '#ffb8e6'
  },
  {
    id: 'yellow',
    name: 'Bright Yellow',
    top: '#fff066',
    mid: '#ffd000',
    bottom: '#c48a00',
    glow: '#ffe033',
    meniscus: '#fffad6'
  },
  {
    id: 'cyan',
    name: 'Cyan Blue',
    top: '#70f3ff',
    mid: '#00bfff',
    bottom: '#006cb5',
    glow: '#29e3ff',
    meniscus: '#d6fbff'
  },
  {
    id: 'green',
    name: 'Emerald Neon',
    top: '#7eff66',
    mid: '#2ad618',
    bottom: '#0e8000',
    glow: '#4dff33',
    meniscus: '#dcffd6'
  },
  {
    id: 'purple',
    name: 'Royal Amethyst',
    top: '#d470ff',
    mid: '#8c1eff',
    bottom: '#48009e',
    glow: '#b84dff',
    meniscus: '#f2ccff'
  },
  {
    id: 'orange',
    name: 'Bright Amber',
    top: '#ffb040',
    mid: '#ff6d00',
    bottom: '#b83b00',
    glow: '#ff9100',
    meniscus: '#ffe4b8'
  },
  {
    id: 'red',
    name: 'Crimson Liquid',
    top: '#ff4d4d',
    mid: '#cc0000',
    bottom: '#800000',
    glow: '#ff1a1a',
    meniscus: '#ffcccc'
  },
  {
    id: 'teal',
    name: 'Deep Teal',
    top: '#00e5cc',
    mid: '#00b399',
    bottom: '#006659',
    glow: '#00ffdb',
    meniscus: '#ccfff5'
  },
  {
    id: 'indigo',
    name: 'Midnight Indigo',
    top: '#6633ff',
    mid: '#3300cc',
    bottom: '#1a0066',
    glow: '#804dff',
    meniscus: '#e6ccff'
  },
  {
    id: 'gold',
    name: 'Liquid Gold',
    top: '#ffd700',
    mid: '#e6b800',
    bottom: '#997a00',
    glow: '#ffea00',
    meniscus: '#fff5cc'
  },
  {
    id: 'lime',
    name: 'Acid Lime',
    top: '#ccff00',
    mid: '#99cc00',
    bottom: '#669900',
    glow: '#e6ff33',
    meniscus: '#f2ffcc'
  },
  {
    id: 'magenta',
    name: 'Electric Magenta',
    top: '#ff00ff',
    mid: '#cc00cc',
    bottom: '#800080',
    glow: '#ff4dff',
    meniscus: '#ffccff'
  }
];

export const WORLDS = [
  { id: 1, name: 'Emerald Garden', startLevel: 1, endLevel: 100, accent: '#7eff66', shelfTint: '#1a3300', unlockReward: 50 },
  { id: 2, name: 'Crystal Laboratory', startLevel: 101, endLevel: 200, accent: '#70f3ff', shelfTint: '#001a33', unlockReward: 100 },
  { id: 3, name: 'Neon Nights', startLevel: 201, endLevel: 300, accent: '#ff00ff', shelfTint: '#1a0033', unlockReward: 150 },
  { id: 4, name: 'Tropical Paradise', startLevel: 301, endLevel: 400, accent: '#ffb040', shelfTint: '#331a00', unlockReward: 200 },
  { id: 5, name: 'Frozen Kingdom', startLevel: 401, endLevel: 500, accent: '#ffffff', shelfTint: '#001a33', unlockReward: 250 },
  { id: 6, name: 'Sunset Valley', startLevel: 501, endLevel: 600, accent: '#ff6600', shelfTint: '#330000', unlockReward: 300 },
  { id: 7, name: 'Cosmic Chamber', startLevel: 601, endLevel: 700, accent: '#8c1eff', shelfTint: '#0a001a', unlockReward: 400 },
  { id: 8, name: 'Rainbow Realm', startLevel: 701, endLevel: 800, accent: '#ffcc00', shelfTint: '#1a1a00', unlockReward: 500 },
  { id: 9, name: 'Enchanted Forest', startLevel: 801, endLevel: 900, accent: '#00ff99', shelfTint: '#001a0d', unlockReward: 600 },
  { id: 10, name: 'Infinity Lab', startLevel: 901, endLevel: 1000, accent: '#ff4d4d', shelfTint: '#1a0000', unlockReward: 1000 }
];

export const THEMES = [
  { id: 1, name: 'Magical Laboratory', bgFile: 'assets/bg/theme_1.webp', shelfColor: '#2a2a35', ambientTint: '#4a4a5a', cost: 0, description: 'The starting point of your journey.' },
  { id: 2, name: 'Crystal Cave', bgFile: 'assets/bg/theme_2.webp', shelfColor: '#1a2a35', ambientTint: '#2a4a5a', cost: 300, description: 'Glowing crystals illuminate the path.' },
  { id: 3, name: 'Tropical Laboratory', bgFile: 'assets/bg/theme_3.webp', shelfColor: '#2a351a', ambientTint: '#4a5a2a', cost: 600, description: 'Nature meets science.' },
  { id: 4, name: 'Frozen Workshop', bgFile: 'assets/bg/theme_4.webp', shelfColor: '#1a2a35', ambientTint: '#3a5a7a', cost: 900, description: 'Cold precision in a frozen world.' },
  { id: 5, name: 'Neon City', bgFile: 'assets/bg/theme_5.webp', shelfColor: '#2a1a35', ambientTint: '#5a2a7a', cost: 1200, description: 'Lights of the future.' },
  { id: 6, name: 'Underwater Lab', bgFile: 'assets/bg/theme_6.webp', shelfColor: '#0a2a35', ambientTint: '#1a4a5a', cost: 1600, description: 'Deep sea exploration.' },
  { id: 7, name: 'Cosmic Observatory', bgFile: 'assets/bg/theme_7.webp', shelfColor: '#1a1a35', ambientTint: '#2a2a5a', cost: 2200, description: 'Stargazing and sorting.' },
  { id: 8, name: 'Golden Palace', bgFile: 'assets/bg/theme_8.webp', shelfColor: '#352a1a', ambientTint: '#5a4a2a', cost: 3000, description: 'Luxury and elegance.' }
];

export const BOTTLE_SKINS = [
  { id: 1, name: 'Classic', silhouette: 'classic', rimTint: '#cccccc', cost: 0 },
  { id: 2, name: 'Crystal', silhouette: 'crystal', rimTint: '#ffffff', cost: 150 },
  { id: 3, name: 'Flask', silhouette: 'flask', rimTint: '#aaaaaa', cost: 300 },
  { id: 4, name: 'Cyber', silhouette: 'cyber', rimTint: '#00ffcc', cost: 500 },
  { id: 5, name: 'Vial', silhouette: 'vial', rimTint: '#dddddd', cost: 750 },
  { id: 6, name: 'Amphora', silhouette: 'amphora', rimTint: '#ccaa77', cost: 1000 }
];

export const ACHIEVEMENTS = [
  { id: 1, title: 'First Drop', description: 'Complete your first level.', rewardCoins: 10, rewardGems: 0, statKey: 'levelsCompleted', target: 1 },
  { id: 2, title: 'Liquid Master', description: 'Complete 10 levels.', rewardCoins: 50, rewardGems: 5, statKey: 'levelsCompleted', target: 10 },
  { id: 3, title: 'Color Collector', description: 'Unlock 5 colors.', rewardCoins: 100, rewardGems: 10, statKey: 'colorsUnlocked', target: 5 },
  { id: 4, title: 'World Traveler', description: 'Unlock 3 worlds.', rewardCoins: 200, rewardGems: 20, statKey: 'worldsUnlocked', target: 3 },
  { id: 5, title: 'Puzzle Solver', description: 'Complete 50 levels.', rewardCoins: 500, rewardGems: 50, statKey: 'levelsCompleted', target: 50 },
  { id: 6, title: 'Perfectionist', description: 'Complete a level with 0 moves.', rewardCoins: 1000, rewardGems: 100, statKey: 'perfectLevels', target: 1 },
  { id: 7, title: 'Rich', description: 'Accumulate 10,000 coins.', rewardCoins: 0, rewardGems: 0, statKey: 'totalCoins', target: 10000 },
  { id: 8, title: 'Gem Hoarder', description: 'Accumulate 100 gems.', rewardCoins: 0, rewardGems: 0, statKey: 'totalGems', target: 100 },
  { id: 9, title: 'Theme Seeker', description: 'Unlock 2 themes.', rewardCoins: 300, rewardGems: 30, statKey: 'themesUnlocked', target: 2 },
  { id: 10, title: 'Bottle Collector', description: 'Unlock 3 bottle skins.', rewardCoins: 400, rewardGems: 40, statKey: 'bottlesUnlocked', target: 3 },
  { id: 11, title: 'Halfway There', description: 'Complete 500 levels.', rewardCoins: 5000, rewardGems: 500, statKey: 'levelsCompleted', target: 500 },
  { id: 12, title: 'Legend', description: 'Complete all 1000 levels.', rewardCoins: 10000, rewardGems: 1000, statKey: 'levelsCompleted', target: 1000 }
];

export const AVATARS = [
  { id: 1, name: 'Aenrox', emoji: '🤖', accent: '#ff66c4' },
  { id: 2, name: 'Liquid', emoji: '💧', accent: '#00bfff' },
  { id: 3, name: 'Spark', emoji: '⚡', accent: '#ffd700' },
  { id: 4, name: 'Crystal', emoji: '💎', accent: '#d470ff' },
  { id: 5, name: 'Leaf', emoji: '🍃', accent: '#7eff66' },
  { id: 6, name: 'Flame', emoji: '🔥', accent: '#ff4d4d' },
  { id: 7, name: 'Moon', emoji: '🌙', accent: '#cccccc' },
  { id: 8, name: 'Star', emoji: '⭐', accent: '#ffcc00' }
];

export function getWorldForLevel(level) {
  if (level < 1) return WORLDS[0];
  if (level > 1000) return WORLDS[9];
  const index = Math.floor((level - 1) / 100);
  return WORLDS[index];
}
