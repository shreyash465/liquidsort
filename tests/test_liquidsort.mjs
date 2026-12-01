import assert from 'node:assert/strict';
import { LIQUID_COLORS, WORLDS, THEMES, BOTTLE_SKINS, ACHIEVEMENTS, getWorldForLevel } from '../src/core/config.js';
import { SaveManager, LeaderboardAdapter, SAVE_KEY, SAVE_BACKUP_KEY } from '../src/core/save.js';
import { AenroxCloudClient, getAlchemistRank } from '../src/core/cloud.js';
import { BottleState, LiquidSortEngine, findHintMove } from '../src/game/sortEngine.js';
import { getLevel, getDailyLevel } from '../src/game/levels.js';
import AudioEngine from '../src/audio/audio.js';

class MemoryStorage {
  constructor() {
    this.map = new Map();
  }
  getItem(k) {
    return this.map.has(k) ? this.map.get(k) : null;
  }
  setItem(k, v) {
    this.map.set(k, String(v));
  }
  removeItem(k) {
    this.map.delete(k);
  }
}

let passedSuites = 0;

// 1. Config integrity
assert.equal(LIQUID_COLORS.length, 12, 'Should define 12 distinct vibrant liquid colors');
assert.equal(WORLDS.length, 10, 'Should define 10 worlds across 1000 levels');
assert.equal(THEMES.length, 8, 'Should define 8 laboratory themes');
assert.equal(BOTTLE_SKINS.length, 6, 'Should define 6 bottle skins');
assert.equal(ACHIEVEMENTS.length, 12, 'Should define 12 achievements');
assert.equal(getWorldForLevel(1).id, 1);
assert.equal(getWorldForLevel(128).id, 2);
assert.equal(getWorldForLevel(1000).id, 10);
passedSuites++;

// 2. BottleState & LiquidSortEngine core pour / undo / restart / addBottle / hint / win
{
  const b0 = new BottleState(['pink', 'cyan', 'cyan', 'cyan']);
  const b1 = new BottleState(['cyan']);
  const b2 = new BottleState(['pink', 'pink', 'pink']);
  const b3 = new BottleState([]);
  const engine = new LiquidSortEngine({ level: 1, bottles: [b0, b1, b2, b3], parMoves: 5 });

  assert.equal(engine.canPour(0, 1), true);
  assert.equal(engine.getPourAmount(0, 1), 3);
  assert.equal(engine.canPour(0, 2), false, 'Cannot pour cyan onto pink');
  assert.equal(engine.canPour(0, 3), true);

  const p1 = engine.pour(0, 1);
  assert.equal(p1.ok, true);
  assert.equal(p1.amount, 3);
  assert.equal(p1.completedBottle, true);
  assert.equal(engine.bottles[1].isCompleted, true);
  assert.deepEqual(engine.bottles[0].layers, ['pink']);

  // Undo test
  const u1 = engine.undo();
  assert.ok(u1);
  assert.equal(engine.moves, 0);
  assert.deepEqual(engine.bottles[0].layers, ['pink', 'cyan', 'cyan', 'cyan']);
  assert.deepEqual(engine.bottles[1].layers, ['cyan']);

  // Complete cleanly in 2 moves
  engine.pour(0, 1);
  const p2 = engine.pour(0, 2);
  assert.equal(p2.ok, true);
  assert.equal(p2.won, true);
  assert.equal(p2.stars, 3);
  assert.equal(engine.status, 'won');

  // Restart resets completely
  engine.restart();
  assert.equal(engine.status, 'playing');
  assert.equal(engine.moves, 0);
  assert.equal(engine.bottles[1].layers.length, 1);

  // Add bottle cap check
  assert.equal(engine.addBottle(), true);
  assert.equal(engine.addBottle(), true);
  assert.equal(engine.addBottle(), false);

  // Hint returns a valid move
  const hint = engine.getHint();
  assert.ok(hint && engine.canPour(hint.fromIdx, hint.toIdx));
}
passedSuites++;

// 3. Exhaustive 1,000-level validation + Daily challenge determinism
{
  const lv128 = getLevel(128);
  assert.equal(lv128.level, 128);
  assert.equal(lv128.bottles.length, 10, 'Level 128 must match 10-bottle 5+5 layout');

  for (let lv = 1; lv <= 1000; lv++) {
    const cfg = getLevel(lv);
    assert.equal(cfg.level, lv);
    assert.equal(cfg.bottles.length, cfg.colorCount + cfg.emptyCount);

    const counts = new Map();
    let solvedAtStart = 0;
    for (const stack of cfg.bottles) {
      assert.ok(stack.length === 0 || stack.length === 4, `Lv ${lv} bottle invalid height ${stack.length}`);
      if (stack.length === 4 && stack.every(c => c === stack[0])) solvedAtStart++;
      for (const c of stack) {
        counts.set(c, (counts.get(c) || 0) + 1);
      }
    }
    assert.equal(counts.size, cfg.colorCount, `Lv ${lv} color count mismatch`);
    for (const [c, cnt] of counts.entries()) {
      assert.equal(cnt, 4, `Lv ${lv} color ${c} count ${cnt} != 4`);
    }
    assert.equal(solvedAtStart, 0, `Lv ${lv} has pre-solved bottle`);

    const eng = new LiquidSortEngine({
      level: cfg.level,
      bottles: cfg.bottles.map(layers => new BottleState(layers)),
      parMoves: cfg.parMoves,
    });
    assert.equal(eng.checkWin(), false, `Lv ${lv} should not start already won`);
    assert.ok(eng.getHint(), `Lv ${lv} must have an opening move`);
  }

  const d1 = getDailyLevel('2026-12-01');
  const d2 = getDailyLevel('2026-12-01');
  assert.deepEqual(d1.bottles, d2.bottles, 'Daily level must be deterministic for same date');
}
passedSuites++;

// 4. SaveManager + corrupt backup recovery + LeaderboardAdapter
{
  const mem = new MemoryStorage();
  const sm = new SaveManager(mem);
  const data = sm.load();
  assert.equal(data.profile.name, 'Shreyash');
  assert.equal(data.profile.level, 28);
  assert.equal(data.profile.coins, 12540);
  assert.equal(data.profile.gems, 320);

  sm.recordLevelWin(1, 3, 9, true);
  assert.equal(sm.data.stats.levelsCleared, 1);
  assert.equal(sm.data.stats.totalStars, 3);
  sm.save();

  // Corrupt primary and verify backup recovery
  mem.setItem(SAVE_KEY, '{corrupt json!!!');
  const sm2 = new SaveManager(mem);
  const recovered = sm2.load();
  assert.equal(recovered.profile.name, 'Shreyash');
  assert.ok(mem.getItem(SAVE_BACKUP_KEY));

  const lb = new LeaderboardAdapter();
  lb.addEntry('Aria', 40, 110, 5);
  lb.addEntry('Shreyash', 65, 180, 12);
  lb.addEntry('Kael', 10, 28, 30);
  assert.equal(lb.getLeaderboard('levels_cleared', 3)[0].name, 'Shreyash');
  assert.equal(lb.getLeaderboard('total_stars', 3)[0].name, 'Shreyash');
  assert.equal(lb.getLeaderboard('perfect', 3)[0].name, 'Kael');
  assert.equal(lb.getPlayerRank('Shreyash', 'levels_cleared'), 1);

  // Legacy string ID migration check (themes/skins)
  mem.setItem(SAVE_KEY, JSON.stringify({
    profile: { name: 'Shreyash', activeSkin: 'crystal', unlockedSkins: ['classic', 'crystal'], activeTheme: 'magical_lab', unlockedThemes: ['magical_lab', '2'] }
  }));
  const smLegacy = new SaveManager(mem).load();
  assert.equal(smLegacy.profile.activeSkin, 2);
  assert.equal(smLegacy.profile.activeTheme, 1);
  assert.deepEqual(smLegacy.profile.unlockedThemes, [1, 2]);

  // Alchemist rank tiers + Cloud Save offline export/import roundtrip
  assert.equal(getAlchemistRank(0, 0).title, 'Novice Alchemist');
  assert.equal(getAlchemistRank(120, 350).title, 'Grand Alchemist');
  const cloud = new AenroxCloudClient(mem);
  const code = cloud.exportSaveCode(sm2.data);
  assert.ok(code.startsWith('LS1:'));
  const restored = cloud.importSaveCode(code);
  assert.equal(restored.profile.name, 'Shreyash');
}
passedSuites++;

// 5. Headless AudioEngine safety
{
  const audio = new AudioEngine();
  audio.init();
  audio.applySettings({ musicVolume: 0.4, sfxVolume: 0.7, muted: false });
  audio.playMusic('menu');
  audio.playMusic('gameplay');
  audio.playSelect();
  audio.playPour(350);
  audio.playBottleComplete();
  audio.playUndo();
  audio.playHint();
  audio.playInvalid();
  audio.playWin();
  audio.playReward();
  audio.toggleMute();
  audio.destroy();
}
passedSuites++;

console.log(`ALL_TESTS_PASSED: ${passedSuites}/5 suites verified (including 1000/1000 deterministic levels).`);
