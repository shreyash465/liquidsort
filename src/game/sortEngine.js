// src/game/sortEngine.js

class BottleState {
  constructor(layers = [], capacity = 4) {
    // Clone input layers to ensure immutability of external arrays
    // Index 0 is bottom, index length-1 is top
    this.layers = layers.slice();
    this.capacity = capacity;
  }

  get volume() {
    return this.layers.length;
  }

  get freeSpace() {
    return this.capacity - this.layers.length;
  }

  get isEmpty() {
    return this.layers.length === 0;
  }

  get isFull() {
    return this.layers.length >= this.capacity;
  }

  get topColor() {
    return this.layers.length > 0 ? this.layers[this.layers.length - 1] : null;
  }

  get isCompleted() {
    if (!this.isFull) return false;
    const topColor = this.topColor;
    if (!topColor) return false;
    return this.layers.every(c => c === topColor);
  }

  get isUniform() {
    if (this.isEmpty) return true;
    const topColor = this.topColor;
    return this.layers.every(c => c === topColor);
  }

  topRunLength() {
    if (this.isEmpty) return 0;
    const topColor = this.topColor;
    let count = 0;
    for (let i = this.layers.length - 1; i >= 0; i--) {
      if (this.layers[i] === topColor) {
        count++;
      } else {
        break;
      }
    }
    return count;
  }

  clone() {
    return new BottleState([...this.layers], this.capacity);
  }
}

function findHintMove(bottles) {
  let bestMove = null;
  let bestScore = -Infinity;

  for (let i = 0; i < bottles.length; i++) {
    const src = bottles[i];
    if (src.isEmpty || src.isCompleted) continue;

    for (let j = 0; j < bottles.length; j++) {
      if (i === j) continue;
      const dst = bottles[j];
      if (dst.isFull) continue;
      if (!dst.isEmpty && dst.topColor !== src.topColor) continue;

      // Calculate score
      let score = 0;

      // Simulate pour to check outcomes
      const srcColor = src.topColor;
      const srcRun = src.topRunLength();
      const dstFree = dst.freeSpace;
      const amount = Math.min(srcRun, dstFree);

      // Check if destination becomes completed
      // Only possible if dst is not empty and we fill it completely with matching color
      if (!dst.isEmpty && dst.topColor === srcColor && dst.volume + amount === dst.capacity) {
        score += 100;
      }

      // Check if pouring onto matching color (already checked above, but good to emphasize)
      if (!dst.isEmpty && dst.topColor === srcColor) {
        score += 50;
      }

      // Check if moving an already-uniform bottle into an empty bottle (useless shuffle)
      if (src.isUniform && dst.isEmpty) {
        score -= 40;
      }

      // Check if exposing a matching group or emptying a mixed bottle cleanly
      // If src is mixed (not uniform) and we empty it completely
      if (!src.isUniform && src.volume === amount) {
        score += 30;
      }
      // If src is uniform, we are moving the whole bottle, so no exposure logic needed for src
      // But if dst was empty and we pour uniform, we already penalized.
      // If dst was not empty, we are adding to a stack.
      
      // Additional heuristic: if pouring onto empty bottle that is not uniform (impossible since empty has no color)
      // If pouring onto empty bottle, it's a fresh start.
      if (dst.isEmpty) {
        // If src is uniform, it's a penalty (handled above)
        // If src is not uniform, it's a neutral/positive move to organize
        if (!src.isUniform) {
          score += 10; // Slight bonus for starting a new stack
        }
      }

      if (score > bestScore) {
        bestScore = score;
        bestMove = { fromIdx: i, toIdx: j, score };
      }
    }
  }

  return bestMove;
}

class LiquidSortEngine {
  constructor({ level = 1, bottles = [], parMoves = 12, moveLimit = 0, maxAddBottles = 2 } = {}) {
    this.level = level;
    this.parMoves = parMoves;
    this.moveLimit = moveLimit;
    this.maxAddBottles = maxAddBottles;
    this.status = 'playing';
    this.moves = 0;
    this.addedBottles = 0;
    this.history = [];
    
    // Deep clone initial bottles
    this.initialBottles = bottles.map(b => b.clone());
    this.bottles = this.initialBottles.map(b => b.clone());
  }

  canPour(fromIdx, toIdx) {
    if (this.status !== 'playing') return false;
    if (fromIdx === toIdx) return false;
    
    const src = this.bottles[fromIdx];
    const dst = this.bottles[toIdx];
    
    if (!src || !dst) return false;
    if (src.isEmpty) return false;
    if (dst.isFull) return false;
    if (!dst.isEmpty && dst.topColor !== src.topColor) return false;
    
    return true;
  }

  getPourAmount(fromIdx, toIdx) {
    if (!this.canPour(fromIdx, toIdx)) return 0;
    
    const src = this.bottles[fromIdx];
    const dst = this.bottles[toIdx];
    
    return Math.min(src.topRunLength(), dst.freeSpace);
  }

  pour(fromIdx, toIdx) {
    if (!this.canPour(fromIdx, toIdx)) {
      return { ok: false };
    }
    
    const src = this.bottles[fromIdx];
    const dst = this.bottles[toIdx];
    const amount = this.getPourAmount(fromIdx, toIdx);
    const color = src.topColor;
    
    // Save snapshot for undo
    this.history.push({
      fromIdx,
      toIdx,
      amount,
      color,
      srcLayersBefore: src.layers.slice(),
      dstLayersBefore: dst.layers.slice()
    });
    
    // Perform pour
    // Remove 'amount' layers from src top
    for (let i = 0; i < amount; i++) {
      src.layers.pop();
    }
    
    // Add 'amount' layers to dst top
    for (let i = 0; i < amount; i++) {
      dst.layers.push(color);
    }
    
    this.moves++;
    
    // Check win condition
    const won = this.checkWin();
    
    if (won) {
      this.status = 'won';
      let stars = 1;
      if (this.moves <= this.parMoves + 2) {
        stars = 3;
      } else if (this.moves <= this.parMoves + 8) {
        stars = 2;
      }
      return { ok: true, won: true, stars, amount, color, completedBottle: dst.isCompleted };
    }
    
    // Check lose condition
    if (this.moveLimit > 0 && this.moves >= this.moveLimit) {
      this.status = 'lost';
      return { ok: true, won: false, amount, color, completedBottle: dst.isCompleted };
    }
    
    return { ok: true, won: false, amount, color, completedBottle: dst.isCompleted };
  }

  checkWin() {
    // Win if every non-empty bottle is completed
    for (const bottle of this.bottles) {
      if (!bottle.isEmpty && !bottle.isCompleted) {
        return false;
      }
    }
    return true;
  }

  undo() {
    if (this.history.length === 0) return null;
    
    const lastMove = this.history.pop();
    
    // Restore src
    this.bottles[lastMove.fromIdx].layers = lastMove.srcLayersBefore;
    // Restore dst
    this.bottles[lastMove.toIdx].layers = lastMove.dstLayersBefore;
    
    this.moves--;
    if (this.moves < 0) this.moves = 0;
    
    this.status = 'playing';
    
    return lastMove;
  }

  restart() {
    this.bottles = this.initialBottles.map(b => b.clone());
    this.history = [];
    this.moves = 0;
    this.addedBottles = 0;
    this.status = 'playing';
  }

  addBottle() {
    if (this.addedBottles >= this.maxAddBottles) return false;
    
    const newBottle = new BottleState([], 4);
    this.bottles.push(newBottle);
    this.addedBottles++;
    
    return true;
  }

  getHint() {
    return findHintMove(this.bottles);
  }
}

export { BottleState, LiquidSortEngine, findHintMove };
