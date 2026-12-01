import { LIQUID_COLORS } from '../core/config.js';

// --- Skin Definitions ---
const SKIN_DEFS = {
  'classic': 1, '1': 1,
  'crystal': 2, '2': 2,
  'flask': 3, '3': 3,
  'cyber': 4, '4': 4,
  'vial': 5, '5': 5,
  'amphora': 6, '6': 6
};

// --- Helpers ---
function getColorSpec(colorId) {
  if (!colorId) return { id: 'gray', name: 'Unknown', top: '#888', mid: '#666', bottom: '#444', glow: '#333', meniscus: '#aaa' };
  const found = LIQUID_COLORS.find(c => c.id === colorId);
  return found || { id: 'gray', name: 'Unknown', top: '#888', mid: '#666', bottom: '#444', glow: '#333', meniscus: '#aaa' };
}

function getSkinId(skinId) {
  return SKIN_DEFS[skinId] || 1;
}

// --- Path Generators ---
function createBottlePath(cx, bottomY, w, h, skin) {
  const path = new Path2D();
  const interior = new Path2D();
  const inset = 3.5;
  const topY = bottomY - h;
  const halfW = w / 2;
  const neckW = w * 0.22;
  const neckH = h * 0.14;
  const shoulderH = h * 0.14;
  const shoulderY = topY + neckH;
  const bodyTopY = shoulderY + shoulderH;
  const bodyBottomY = bottomY;

  let bodyPath = new Path2D();
  let intPath = new Path2D();

  if (skin === 1) { // Classic Laboratory Bottle (matches reference art)
    const r = Math.min(12, w * 0.22);
    bodyPath.moveTo(cx - neckW - 3.5, topY);
    bodyPath.lineTo(cx + neckW + 3.5, topY);
    bodyPath.lineTo(cx + neckW, topY + 5);
    bodyPath.lineTo(cx + neckW, shoulderY);
    bodyPath.bezierCurveTo(cx + neckW, shoulderY + shoulderH * 0.45, cx + halfW, shoulderY + shoulderH * 0.35, cx + halfW, bodyTopY);
    bodyPath.lineTo(cx + halfW, bodyBottomY - r);
    bodyPath.quadraticCurveTo(cx + halfW, bodyBottomY, cx + halfW - r, bodyBottomY);
    bodyPath.lineTo(cx - halfW + r, bodyBottomY);
    bodyPath.quadraticCurveTo(cx - halfW, bodyBottomY, cx - halfW, bodyBottomY - r);
    bodyPath.lineTo(cx - halfW, bodyTopY);
    bodyPath.bezierCurveTo(cx - halfW, shoulderY + shoulderH * 0.35, cx - neckW, shoulderY + shoulderH * 0.45, cx - neckW, shoulderY);
    bodyPath.lineTo(cx - neckW, topY + 5);
    bodyPath.closePath();

    const ir = Math.max(4, r - inset);
    intPath.moveTo(cx - neckW + inset, topY + 6);
    intPath.lineTo(cx + neckW - inset, topY + 6);
    intPath.lineTo(cx + neckW - inset, shoulderY);
    intPath.bezierCurveTo(cx + neckW - inset, shoulderY + shoulderH * 0.45, cx + halfW - inset, shoulderY + shoulderH * 0.35, cx + halfW - inset, bodyTopY);
    intPath.lineTo(cx + halfW - inset, bodyBottomY - inset - ir);
    intPath.quadraticCurveTo(cx + halfW - inset, bodyBottomY - inset, cx + halfW - inset - ir, bodyBottomY - inset);
    intPath.lineTo(cx - halfW + inset + ir, bodyBottomY - inset);
    intPath.quadraticCurveTo(cx - halfW + inset, bodyBottomY - inset, cx - halfW + inset, bodyBottomY - inset - ir);
    intPath.lineTo(cx - halfW + inset, bodyTopY);
    intPath.bezierCurveTo(cx - halfW + inset, shoulderY + shoulderH * 0.35, cx - neckW + inset, shoulderY + shoulderH * 0.45, cx - neckW + inset, shoulderY);
    intPath.closePath();
  } 
  else if (skin === 2) { // Crystal
    const pts = 8;
    const r = halfW;
    bodyPath.moveTo(cx - r, bodyBottomY);
    for (let i = 0; i < pts; i++) {
        const angle = (Math.PI / pts) * i;
        const x = cx + Math.cos(Math.PI / 2 + angle) * r;
        const y = bodyBottomY - Math.sin(Math.PI / 2 + angle) * r;
        bodyPath.lineTo(x, y);
    }
    bodyPath.lineTo(cx - neckW, shoulderY);
    bodyPath.lineTo(cx - neckW, topY);
    bodyPath.lineTo(cx + neckW, topY);
    bodyPath.lineTo(cx + neckW, shoulderY);
    for (let i = 0; i < pts; i++) {
        const angle = (Math.PI / pts) * i;
        const x = cx + Math.cos(-Math.PI / 2 - angle) * r;
        const y = bodyBottomY - Math.sin(-Math.PI / 2 - angle) * r;
        bodyPath.lineTo(x, y);
    }
    bodyPath.closePath();
    
    intPath.moveTo(cx - r + inset, bodyBottomY - inset);
    for (let i = 0; i < pts; i++) {
        const angle = (Math.PI / pts) * i;
        const x = cx + Math.cos(Math.PI / 2 + angle) * (r - inset);
        const y = bodyBottomY - inset - Math.sin(Math.PI / 2 + angle) * (r - inset);
        intPath.lineTo(x, y);
    }
    intPath.lineTo(cx - neckW + inset, shoulderY);
    intPath.lineTo(cx - neckW + inset, topY + inset);
    intPath.lineTo(cx + neckW - inset, topY + inset);
    intPath.lineTo(cx + neckW - inset, shoulderY);
    for (let i = 0; i < pts; i++) {
        const angle = (Math.PI / pts) * i;
        const x = cx + Math.cos(-Math.PI / 2 - angle) * (r - inset);
        const y = bodyBottomY - inset - Math.sin(-Math.PI / 2 - angle) * (r - inset);
        intPath.lineTo(x, y);
    }
    intPath.closePath();
  }
  else if (skin === 3) { // Flask
    bodyPath.moveTo(cx - halfW, bodyBottomY);
    bodyPath.lineTo(cx - halfW, bodyTopY + shoulderH);
    bodyPath.quadraticCurveTo(cx - halfW, shoulderY, cx - neckW, shoulderY);
    bodyPath.lineTo(cx - neckW, topY);
    bodyPath.lineTo(cx + neckW, topY);
    bodyPath.lineTo(cx + neckW, shoulderY);
    bodyPath.quadraticCurveTo(cx + halfW, shoulderY, cx + halfW, bodyTopY + shoulderH);
    bodyPath.lineTo(cx + halfW, bodyBottomY);
    bodyPath.quadraticCurveTo(cx, bodyBottomY + 10, cx - halfW, bodyBottomY);
    bodyPath.closePath();

    intPath.moveTo(cx - halfW + inset, bodyBottomY - inset);
    intPath.lineTo(cx - halfW + inset, bodyTopY + shoulderH);
    intPath.quadraticCurveTo(cx - halfW + inset, shoulderY + inset, cx - neckW + inset, shoulderY);
    intPath.lineTo(cx - neckW + inset, topY + inset);
    intPath.lineTo(cx + neckW - inset, topY + inset);
    intPath.lineTo(cx + neckW - inset, shoulderY);
    intPath.quadraticCurveTo(cx + halfW - inset, shoulderY, cx + halfW - inset, bodyTopY + shoulderH);
    intPath.lineTo(cx + halfW - inset, bodyBottomY - inset);
    intPath.quadraticCurveTo(cx, bodyBottomY - inset - 10, cx - halfW + inset, bodyBottomY - inset);
    intPath.closePath();
  }
  else if (skin === 4) { // Cyber
    bodyPath.rect(cx - halfW, bodyBottomY - h + neckH + shoulderH, w, h - neckH - shoulderH);
    bodyPath.rect(cx - halfW, topY, w, neckH);
    bodyPath.rect(cx - halfW - 4, topY - 4, w + 8, 4);
    // Cyber is complex to combine into one path, simplified to rect for body + rect for neck
    // Re-doing as one path
    bodyPath = new Path2D();
    bodyPath.moveTo(cx - halfW, bodyBottomY);
    bodyPath.lineTo(cx - halfW, bodyTopY);
    bodyPath.lineTo(cx - neckW, shoulderY);
    bodyPath.lineTo(cx - neckW, topY);
    bodyPath.lineTo(cx - neckW - 4, topY - 4);
    bodyPath.lineTo(cx + neckW + 4, topY - 4);
    bodyPath.lineTo(cx + neckW, topY);
    bodyPath.lineTo(cx + neckW, shoulderY);
    bodyPath.lineTo(cx + halfW, bodyTopY);
    bodyPath.lineTo(cx + halfW, bodyBottomY);
    bodyPath.closePath();

    intPath = new Path2D();
    intPath.rect(cx - halfW + inset, bodyBottomY - inset - (h - neckH - shoulderH), w - inset*2, (h - neckH - shoulderH) - inset);
    intPath.rect(cx - neckW + inset, topY + inset, neckW*2 - inset*2, neckH - inset);
  }
  else if (skin === 5) { // Vial
    bodyPath.moveTo(cx - halfW * 0.6, bodyBottomY);
    bodyPath.lineTo(cx - halfW * 0.6, bodyTopY + shoulderH);
    bodyPath.quadraticCurveTo(cx - halfW * 0.6, shoulderY, cx - neckW, shoulderY);
    bodyPath.lineTo(cx - neckW, topY);
    bodyPath.lineTo(cx + neckW, topY);
    bodyPath.lineTo(cx + neckW, shoulderY);
    bodyPath.quadraticCurveTo(cx + halfW * 0.6, shoulderY, cx + halfW * 0.6, bodyTopY + shoulderH);
    bodyPath.lineTo(cx + halfW * 0.6, bodyBottomY);
    bodyPath.quadraticCurveTo(cx, bodyBottomY + 10, cx - halfW * 0.6, bodyBottomY);
    bodyPath.closePath();

    intPath = new Path2D();
    intPath.moveTo(cx - halfW * 0.6 + inset, bodyBottomY - inset);
    intPath.lineTo(cx - halfW * 0.6 + inset, bodyTopY + shoulderH);
    intPath.quadraticCurveTo(cx - halfW * 0.6 + inset, shoulderY + inset, cx - neckW + inset, shoulderY);
    intPath.lineTo(cx - neckW + inset, topY + inset);
    intPath.lineTo(cx + neckW - inset, topY + inset);
    intPath.lineTo(cx + neckW - inset, shoulderY);
    intPath.quadraticCurveTo(cx + halfW * 0.6 - inset, shoulderY, cx + halfW * 0.6 - inset, bodyTopY + shoulderH);
    intPath.lineTo(cx + halfW * 0.6 - inset, bodyBottomY - inset);
    intPath.quadraticCurveTo(cx, bodyBottomY - inset - 10, cx - halfW * 0.6 + inset, bodyBottomY - inset);
    intPath.closePath();
  }
  else if (skin === 6) { // Amphora
    bodyPath.moveTo(cx - halfW * 0.8, bodyBottomY);
    bodyPath.quadraticCurveTo(cx - halfW, bodyBottomY - h*0.2, cx - halfW * 0.9, bodyTopY + shoulderH);
    bodyPath.quadraticCurveTo(cx - halfW * 0.8, shoulderY, cx - neckW, shoulderY);
    bodyPath.lineTo(cx - neckW, topY);
    bodyPath.lineTo(cx + neckW, topY);
    bodyPath.lineTo(cx + neckW, shoulderY);
    bodyPath.quadraticCurveTo(cx + halfW * 0.8, shoulderY, cx + halfW * 0.9, bodyTopY + shoulderH);
    bodyPath.quadraticCurveTo(cx + halfW, bodyBottomY - h*0.2, cx + halfW * 0.8, bodyBottomY);
    bodyPath.quadraticCurveTo(cx, bodyBottomY + 10, cx - halfW * 0.8, bodyBottomY);
    bodyPath.closePath();

    intPath = new Path2D();
    intPath.moveTo(cx - halfW * 0.8 + inset, bodyBottomY - inset);
    intPath.quadraticCurveTo(cx - halfW + inset, bodyBottomY - h*0.2, cx - halfW * 0.9 + inset, bodyTopY + shoulderH);
    intPath.quadraticCurveTo(cx - halfW * 0.8 + inset, shoulderY + inset, cx - neckW + inset, shoulderY);
    intPath.lineTo(cx - neckW + inset, topY + inset);
    intPath.lineTo(cx + neckW - inset, topY + inset);
    intPath.lineTo(cx + neckW - inset, shoulderY);
    intPath.quadraticCurveTo(cx + halfW * 0.8 - inset, shoulderY, cx + halfW * 0.9 - inset, bodyTopY + shoulderH);
    intPath.quadraticCurveTo(cx + halfW - inset, bodyBottomY - h*0.2, cx + halfW * 0.8 - inset, bodyBottomY - inset);
    intPath.quadraticCurveTo(cx, bodyBottomY - inset - 10, cx - halfW * 0.8 + inset, bodyBottomY - inset);
    intPath.closePath();
  }

  return { path: bodyPath, interior: intPath };
}

// --- Renderer Class ---
export class LiquidSortRenderer {
  constructor() {
    this.colorMap = new Map();
    LIQUID_COLORS.forEach(c => this.colorMap.set(c.id, c));
    this.lastLayout = null;
    this.bubbles = [];
    this.sparks = [];
    this.droplets = [];
  }

  computeBoardLayout(width, height, bottleCount) {
    const padX = Math.max(14, width * 0.04);
    const availableW = Math.max(120, width - padX * 2);
    const bottles = [];
    const shelves = [];

    if (bottleCount <= 6) {
      const gapRatio = 0.24;
      const maxSlot = availableW / (bottleCount + Math.max(0, bottleCount - 1) * gapRatio);
      const bottleW = Math.min(64, Math.max(36, maxSlot));
      const bottleH = Math.min(height * 0.44, bottleW * 2.42);
      const gap = bottleW * gapRatio;
      const rowW = bottleCount * bottleW + Math.max(0, bottleCount - 1) * gap;
      const startX = (width - rowW) / 2;
      const shelfTopY = height * 0.72;
      const y = shelfTopY - bottleH;

      for (let i = 0; i < bottleCount; i++) {
        bottles.push({ index: i, x: startX + i * (bottleW + gap), y, w: bottleW, h: bottleH, row: 0 });
      }
      shelves.push({ x: Math.max(10, startX - 24), y: shelfTopY, w: Math.min(width - 20, rowW + 48), h: 14, row: 0 });
      this.lastLayout = { bottles, shelves, bottleW, bottleH };
      return this.lastLayout;
    }

    const upperCount = Math.ceil(bottleCount / 2);
    const lowerCount = bottleCount - upperCount;
    const gapRatio = 0.22;
    const maxCols = Math.max(upperCount, lowerCount);
    const maxSlot = availableW / (maxCols + Math.max(0, maxCols - 1) * gapRatio);
    const bottleW = Math.min(58, Math.max(32, maxSlot));
    const bottleH = Math.min(height * 0.31, bottleW * 2.38);
    const gap = bottleW * gapRatio;

    const upperW = upperCount * bottleW + (upperCount - 1) * gap;
    const lowerW = lowerCount * bottleW + (lowerCount - 1) * gap;
    const upperStartX = (width - upperW) / 2;
    const lowerStartX = (width - lowerW) / 2;

    const upperShelfY = height * 0.47;
    const lowerShelfY = height * 0.88;
    const upperY = upperShelfY - bottleH;
    const lowerY = lowerShelfY - bottleH;

    for (let i = 0; i < upperCount; i++) {
      bottles.push({ index: i, x: upperStartX + i * (bottleW + gap), y: upperY, w: bottleW, h: bottleH, row: 0 });
    }
    shelves.push({ x: Math.max(10, upperStartX - 22), y: upperShelfY, w: Math.min(width - 20, upperW + 44), h: 13, row: 0 });

    for (let i = 0; i < lowerCount; i++) {
      bottles.push({ index: upperCount + i, x: lowerStartX + i * (bottleW + gap), y: lowerY, w: bottleW, h: bottleH, row: 1 });
    }
    shelves.push({ x: Math.max(10, lowerStartX - 22), y: lowerShelfY, w: Math.min(width - 20, lowerW + 44), h: 13, row: 1 });

    this.lastLayout = { bottles, shelves, bottleW, bottleH };
    return this.lastLayout;
  }

  getBottleAtPoint(px, py) {
    if (!this.lastLayout) return -1;
    for (let i = 0; i < this.lastLayout.bottles.length; i++) {
      const b = this.lastLayout.bottles[i];
      if (px >= b.x - 10 && px <= b.x + b.w + 10 && py >= b.y - 14 && py <= b.y + b.h + 12) {
        return i;
      }
    }
    return -1;
  }

  buildBottlePath(ctx, cx, bottomY, w, h, skin) {
    return createBottlePath(cx, bottomY, w, h, getSkinId(skin));
  }

  drawWoodenShelf(ctx, shelf, glowEntries = [], theme = null) {
    const { x, y, w, h } = shelf;
    const rad = Math.min(8, h * 0.55);

    ctx.save();
    // Cast shadow beneath shelf
    ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 8;
    ctx.fillStyle = '#1b0e08';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, rad);
    ctx.fill();
    ctx.restore();

    // Rich walnut beveled slab (with subtle theme tint wash when unlocked)
    const grad = ctx.createLinearGradient(x, y - 3, x, y + h);
    grad.addColorStop(0, '#784c2b');
    grad.addColorStop(0.28, '#58341b');
    grad.addColorStop(0.7, '#341d0e');
    grad.addColorStop(1, '#1a0c05');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, rad);
    ctx.fill();

    if (theme && theme.id !== 1 && theme.ambientTint) {
      ctx.save();
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = theme.ambientTint;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, rad);
      ctx.fill();
      ctx.restore();
    }

    // Crisp warm top lip highlight + bevel border
    ctx.fillStyle = 'rgba(255, 215, 165, 0.24)';
    ctx.fillRect(x + 4, y + 1, Math.max(0, w - 8), 2);
    ctx.strokeStyle = theme && theme.id !== 1 && theme.ambientTint ? theme.ambientTint + '88' : 'rgba(255, 200, 140, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, rad);
    ctx.stroke();

    // Soft liquid light bounce washes on shelf top
    glowEntries.forEach(entry => {
      if (!entry || !entry.color) return;
      const gx = entry.cx;
      const c = entry.color;
      const gradGlow = ctx.createRadialGradient(gx, y + 2, 1, gx, y + 2, 34);
      gradGlow.addColorStop(0, (c.glow || '#ffffff') + '66');
      gradGlow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gradGlow;
      ctx.fillRect(gx - 36, y - 6, 72, h + 14);
    });
  }

  drawBottle(ctx, opts) {
    const {
      cx, bottomY, w, h, layers = [], capacity = 4, skin = 'classic',
      angle = 0, scale = 1, selected = false, hintRole = null, completed = false,
      shakeOffset = 0, timeSec = 0, topFraction = 1
    } = opts;

    const skinId = getSkinId(skin);
    const { path, interior } = createBottlePath(cx, bottomY, w, h, skinId);

    ctx.save();
    if (shakeOffset > 0) {
      ctx.translate(Math.sin(timeSec * 36) * shakeOffset, 0);
    }

    const pivotY = bottomY - h * 0.45;
    ctx.translate(cx, pivotY);
    ctx.scale(scale, scale);
    ctx.rotate(angle);
    ctx.translate(-cx, -pivotY);

    // Contact shadow on shelf (when grounded)
    if (Math.abs(angle) < 0.05 && !selected) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.beginPath();
      ctx.ellipse(cx, bottomY + 1, w * 0.46, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Selection / Hint Aura
    if (selected) {
      ctx.save();
      ctx.shadowColor = '#00e5ff';
      ctx.shadowBlur = 22;
      ctx.strokeStyle = 'rgba(110, 243, 255, 0.9)';
      ctx.lineWidth = 2.6;
      ctx.stroke(path);
      ctx.restore();
    } else if (hintRole === 'src') {
      ctx.save();
      ctx.shadowColor = '#fbbf24';
      ctx.shadowBlur = 18 + Math.sin(timeSec * 6) * 6;
      ctx.strokeStyle = 'rgba(255, 215, 70, 0.95)';
      ctx.lineWidth = 2.8;
      ctx.stroke(path);
      ctx.restore();
    } else if (hintRole === 'dst') {
      ctx.save();
      ctx.shadowColor = '#00e5ff';
      ctx.shadowBlur = 14;
      ctx.strokeStyle = `rgba(0, 229, 255, ${0.45 + Math.sin(timeSec * 6) * 0.35})`;
      ctx.lineWidth = 2.4;
      ctx.setLineDash([5, 4]);
      ctx.stroke(path);
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Back translucent glass body
    const glassGrad = ctx.createLinearGradient(cx - w / 2, bottomY, cx + w / 2, bottomY);
    glassGrad.addColorStop(0, 'rgba(195, 225, 255, 0.14)');
    glassGrad.addColorStop(0.35, 'rgba(255, 255, 255, 0.04)');
    glassGrad.addColorStop(0.75, 'rgba(180, 220, 255, 0.06)');
    glassGrad.addColorStop(1, 'rgba(210, 235, 255, 0.16)');
    ctx.fillStyle = glassGrad;
    ctx.fill(path);

    // Interior liquids
    if (layers.length > 0) {
      ctx.save();
      ctx.clip(interior);

      const liqPivotY = bottomY - h * 0.35;
      if (Math.abs(angle) > 0.01) {
        ctx.translate(cx, liqPivotY);
        ctx.rotate(-angle);
        ctx.translate(-cx, -liqPivotY);
      }

      const chamberBot = bottomY - 3;
      const fillableH = h * 0.68;
      const unitH = fillableH / capacity;
      const spanW = w * 2.2;
      let currentFill = 0;

      layers.forEach((layer, idx) => {
        const colorSpec = getColorSpec(layer);
        const frac = idx === layers.length - 1 ? Math.max(0.02, topFraction) : 1;
        const layerH = unitH * frac;
        const yTop = chamberBot - currentFill - layerH;
        const yBot = chamberBot - currentFill;

        const vGrad = ctx.createLinearGradient(cx, yTop, cx, yBot + 1);
        vGrad.addColorStop(0, colorSpec.top);
        vGrad.addColorStop(0.55, colorSpec.mid);
        vGrad.addColorStop(1, colorSpec.bottom);
        ctx.fillStyle = vGrad;
        ctx.fillRect(cx - spanW / 2, yTop, spanW, layerH + 1);

        // Cylindrical glossy shading
        const hGrad = ctx.createLinearGradient(cx - w / 2 + 2, yTop, cx + w / 2 - 2, yTop);
        hGrad.addColorStop(0, 'rgba(0, 0, 0, 0.28)');
        hGrad.addColorStop(0.24, 'rgba(255, 255, 255, 0.22)');
        hGrad.addColorStop(0.55, 'rgba(255, 255, 255, 0.04)');
        hGrad.addColorStop(0.86, 'rgba(0, 0, 0, 0.08)');
        hGrad.addColorStop(1, 'rgba(0, 0, 0, 0.32)');
        ctx.fillStyle = hGrad;
        ctx.fillRect(cx - spanW / 2, yTop, spanW, layerH + 1);

        // Subtle meniscus divider between distinct colors
        if (idx < layers.length - 1 && layers[idx + 1] !== layer) {
          ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
          ctx.fillRect(cx - spanW / 2, yTop - 0.6, spanW, 1.5);
        }

        // Top 3D brighter elliptical meniscus + micro bubbles
        if (idx === layers.length - 1) {
          const wave = Math.sin(timeSec * 3.4 + idx) * 0.8;
          ctx.fillStyle = colorSpec.meniscus || '#ffffff';
          ctx.beginPath();
          ctx.ellipse(cx, yTop + wave, w * 0.44, 3.0, 0, 0, Math.PI * 2);
          ctx.fill();

          for (let b = 0; b < 3; b++) {
            const bx = cx + Math.sin(timeSec * 2.2 + b * 2.1) * (w * 0.22);
            const by = yTop + 6 + ((timeSec * 14 + b * 9) % Math.max(8, currentFill + layerH - 8));
            ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
            ctx.beginPath();
            ctx.arc(bx, by, 1.6, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        currentFill += layerH;
      });

      ctx.restore();
    }

    // Front 3D glass outline, vertical specular streak & rim
    ctx.strokeStyle = 'rgba(225, 242, 255, 0.56)';
    ctx.lineWidth = 1.6;
    ctx.stroke(path);

    ctx.save();
    ctx.clip(path);
    const leftHL = ctx.createLinearGradient(cx - w * 0.42, 0, cx - w * 0.16, 0);
    leftHL.addColorStop(0, 'rgba(255,255,255,0)');
    leftHL.addColorStop(0.45, 'rgba(255,255,255,0.48)');
    leftHL.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = leftHL;
    ctx.fillRect(cx - w * 0.42, bottomY - h * 0.82, w * 0.26, h * 0.78);

    const rightHL = ctx.createLinearGradient(cx + w * 0.26, 0, cx + w * 0.48, 0);
    rightHL.addColorStop(0, 'rgba(255,255,255,0)');
    rightHL.addColorStop(0.55, 'rgba(205,232,255,0.24)');
    rightHL.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = rightHL;
    ctx.fillRect(cx + w * 0.26, bottomY - h * 0.82, w * 0.22, h * 0.78);
    ctx.restore();

    // Twin rolled glass mouth rim
    const rimW = w * 0.235;
    ctx.strokeStyle = 'rgba(240, 248, 255, 0.82)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.ellipse(cx, bottomY - h + 1, rimW, 2.5, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Completed sparkle crown above bottle
    if (completed) {
      ctx.save();
      ctx.translate(cx, bottomY - h - 12);
      ctx.fillStyle = '#ffd54f';
      ctx.shadowColor = '#ffb300';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        ctx.lineTo(Math.cos(((18 + i * 72) * Math.PI) / 180) * 7, Math.sin(((18 + i * 72) * Math.PI) / 180) * 7);
        ctx.lineTo(Math.cos(((54 + i * 72) * Math.PI) / 180) * 3.2, Math.sin(((54 + i * 72) * Math.PI) / 180) * 3.2);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  drawPourStream(ctx, pourState, timeSec) {
    if (!pourState) return;
    const { startX, startY, endX, endY, colorId, width } = pourState;
    const color = getColorSpec(colorId);
    
    const midX = (startX + endX) / 2;
    const midY = (startY + endY) / 2 + 50; // Curve down

    ctx.save();
    
    // Outer Glow
    ctx.shadowColor = color.glow;
    ctx.shadowBlur = 10;
    
    // Stream Body
    const grad = ctx.createLinearGradient(startX, startY, endX, endY);
    grad.addColorStop(0, color.mid);
    grad.addColorStop(0.5, color.top);
    grad.addColorStop(1, color.mid);
    
    ctx.strokeStyle = grad;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.quadraticCurveTo(midX, midY, endX, endY);
    ctx.stroke();

    // Inner Core
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = width * 0.3;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.quadraticCurveTo(midX, midY, endX, endY);
    ctx.stroke();

    // Splash Droplets
    const splashCount = 5;
    for(let i=0; i<splashCount; i++) {
        const t = (timeSec * 5 + i) % 1;
        const dx = endX + (Math.random() - 0.5) * 20;
        const dy = endY + t * 20;
        const alpha = 1 - t;
        ctx.fillStyle = `rgba(255,255,255,${alpha})`;
        ctx.beginPath();
        ctx.arc(dx, dy, 2 * alpha, 0, Math.PI*2);
        ctx.fill();
    }

    // Ripples
    ctx.strokeStyle = `rgba(255,255,255,0.5)`;
    ctx.lineWidth = 1;
    const rippleR = 5 + (timeSec * 10) % 10;
    ctx.beginPath();
    ctx.ellipse(endX, endY, rippleR, rippleR * 0.3, 0, 0, Math.PI*2);
    ctx.stroke();

    ctx.restore();
  }

  renderMenuShowcase(ctx, width, height, timeSec, skin = 'classic', theme = null) {
    ctx.clearRect(0, 0, width, height);

    const bottleW = Math.min(width * 0.145, height * 0.24);
    const bottleH = bottleW * 2.42;
    const gap = bottleW * 0.22;
    const shelfTotalW = 5 * bottleW + 4 * gap;
    const startX = (width - shelfTotalW) / 2;
    const shelfY = height * 0.87;

    const showcaseBottles = [
      { layers: ['yellow', 'cyan', 'pink'] },
      { layers: ['purple', 'yellow', 'green'] },
      { layers: ['purple', 'purple'], topFraction: 0.72 + 0.14 * Math.sin(timeSec * 1.8) },
      { layers: ['pink', 'pink', 'cyan'] },
      { layers: ['cyan', 'green', 'yellow'] }
    ];

    const glows = showcaseBottles.map((b, i) => ({
      cx: startX + i * (bottleW + gap) + bottleW / 2,
      color: getColorSpec(b.layers[0])
    }));
    this.drawWoodenShelf(ctx, { x: startX - 24, y: shelfY, w: shelfTotalW + 48, h: 16, row: 0 }, glows, theme);

    showcaseBottles.forEach((b, i) => {
      const cx = startX + i * (bottleW + gap) + bottleW / 2;
      this.drawBottle(ctx, {
        cx,
        bottomY: shelfY,
        w: bottleW,
        h: bottleH,
        layers: b.layers,
        capacity: 4,
        skin,
        topFraction: b.topFraction ?? 1,
        timeSec
      });
    });

    // Hovering tilted bottle pouring glowing purple liquid into center bottle
    const centerCx = startX + 2 * (bottleW + gap) + bottleW / 2;
    const sway = Math.sin(timeSec * 1.6) * 3;
    const floatCx = centerCx + bottleW * 1.18 + sway;
    const floatBottomY = shelfY - bottleH * 1.10;
    const floatAngle = (-62 + Math.sin(timeSec * 1.6) * 2.5) * (Math.PI / 180);

    // Exact world coordinates of rotated bottle mouth
    const pivotY = floatBottomY - bottleH * 0.45;
    const localMouthDy = (floatBottomY - bottleH) - pivotY;
    const mouthX = floatCx - Math.sin(floatAngle) * localMouthDy;
    const mouthY = pivotY + Math.cos(floatAngle) * localMouthDy;

    const centerSurfY = shelfY - bottleH * 0.30;
    this.drawPourStream(ctx, {
      startX: mouthX - 2,
      startY: mouthY + 2,
      endX: centerCx,
      endY: centerSurfY,
      colorId: 'purple',
      width: 6.5
    }, timeSec);

    this.drawBottle(ctx, {
      cx: floatCx,
      bottomY: floatBottomY,
      w: bottleW * 0.94,
      h: bottleH * 0.94,
      layers: ['purple', 'purple'],
      capacity: 4,
      skin,
      angle: floatAngle,
      topFraction: 0.78,
      timeSec
    });
  }

  renderBoard(ctx, width, height, state) {
    const {
      bottles = [],
      skin = 'classic',
      theme = null,
      selectedIdx = -1,
      hintMove = null,
      pourAnim = null,
      invalidShake = null,
      sparkles = [],
      timeSec = 0
    } = state;

    ctx.clearRect(0, 0, width, height);
    const layout = this.computeBoardLayout(width, height, bottles.length);

    // 1. Beveled wooden shelves with bottom bottle color glow reflections
    layout.shelves.forEach(shelf => {
      const glows = layout.bottles
        .filter(b => b.row === shelf.row && bottles[b.index]?.layers?.length > 0)
        .map(b => ({
          cx: b.x + b.w / 2,
          color: getColorSpec(bottles[b.index].layers[0])
        }));
      this.drawWoodenShelf(ctx, shelf, glows, theme);
    });

    // Compute smooth pour state overrides
    let animProgress = 0;
    let pourInfo = null;
    if (pourAnim) {
      animProgress = Math.min(1, Math.max(0, (timeSec - pourAnim.startTime) / (pourAnim.duration || 0.62)));
      pourInfo = { ...pourAnim, progress: animProgress };
    }

    // 2. Draw all stationary bottles first
    layout.bottles.forEach(b => {
      if (pourInfo && b.index === pourInfo.srcIdx) return; // drawn elevated on top pass

      const bottleState = bottles[b.index];
      let drawLayers = bottleState.layers;
      let topFraction = 1;

      // Gradually raise destination bottle layers during stream window (0.22..0.76)
      if (pourInfo && b.index === pourInfo.dstIdx && animProgress < 0.76) {
        const fillT = Math.max(0, Math.min(1, (animProgress - 0.22) / 0.54));
        const before = pourInfo.dstLayersBefore || [];
        const addExact = pourInfo.amount * fillT;
        const fullUnits = Math.floor(addExact);
        const rem = addExact - fullUnits;
        drawLayers = [...before];
        for (let k = 0; k < fullUnits; k++) drawLayers.push(pourInfo.color);
        if (rem > 0.03) {
          drawLayers.push(pourInfo.color);
          topFraction = rem;
        }
      }

      const isSelected = selectedIdx === b.index && !pourInfo;
      const liftY = isSelected ? -14 : 0;
      let shake = 0;
      if (invalidShake && invalidShake.idx === b.index && timeSec < invalidShake.until) {
        shake = 6;
      }

      let hintRole = null;
      if (hintMove) {
        if (hintMove.fromIdx === b.index) hintRole = 'src';
        else if (hintMove.toIdx === b.index) hintRole = 'dst';
      }

      this.drawBottle(ctx, {
        cx: b.x + b.w / 2,
        bottomY: b.y + b.h + liftY,
        w: b.w,
        h: b.h,
        layers: drawLayers,
        capacity: bottleState.capacity,
        skin,
        selected: isSelected,
        hintRole,
        completed: bottleState.isCompleted && !(pourInfo && b.index === pourInfo.dstIdx && animProgress < 0.76),
        shakeOffset: shake,
        topFraction,
        timeSec
      });
    });

    // 3. Draw active elevated pouring bottle & Bezier stream on top
    if (pourInfo) {
      const srcSlot = layout.bottles[pourInfo.srcIdx];
      const dstSlot = layout.bottles[pourInfo.dstIdx];
      if (srcSlot && dstSlot) {
        const p = animProgress;
        const srcCx0 = srcSlot.x + srcSlot.w / 2;
        const srcBot0 = srcSlot.y + srcSlot.h;
        const dstCx = dstSlot.x + dstSlot.w / 2;
        const dstTop = dstSlot.y;

        const dir = srcCx0 <= dstCx ? 1 : -1;
        const hoverCx = dstCx - dir * dstSlot.w * 0.92;
        const hoverBot = dstTop + dstSlot.h * 0.14;
        const pourAngle = dir * (62 * Math.PI / 180);

        let curCx = srcCx0;
        let curBot = srcBot0;
        let curAngle = 0;

        const ease = t => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

        if (p < 0.22) {
          const t = ease(p / 0.22);
          curCx = srcCx0 + (hoverCx - srcCx0) * t;
          curBot = srcBot0 + (hoverBot - srcBot0) * t - Math.sin(t * Math.PI) * 26;
          curAngle = pourAngle * t;
        } else if (p < 0.76) {
          curCx = hoverCx;
          curBot = hoverBot;
          curAngle = pourAngle;
        } else {
          const t = ease((p - 0.76) / 0.24);
          curCx = hoverCx + (srcCx0 - hoverCx) * t;
          curBot = hoverBot + (srcBot0 - hoverBot) * t - Math.sin(t * Math.PI) * 18;
          curAngle = pourAngle * (1 - t);
        }

        // Source bottle drains smoothly during 0.22..0.76
        const srcBefore = pourInfo.srcLayersBefore || [];
        let drawSrcLayers = srcBefore.slice();
        let srcTopFrac = 1;
        if (p >= 0.22 && p < 0.76) {
          const drainT = (p - 0.22) / 0.54;
          const remaining = Math.max(0, pourInfo.amount * (1 - drainT));
          const keepBase = srcBefore.length - pourInfo.amount;
          const wholeExtra = Math.floor(remaining);
          const rem = remaining - wholeExtra;
          drawSrcLayers = srcBefore.slice(0, keepBase + wholeExtra);
          if (rem > 0.03) {
            drawSrcLayers.push(pourInfo.color);
            srcTopFrac = rem;
          }
        } else if (p >= 0.76) {
          drawSrcLayers = bottles[pourInfo.srcIdx].layers.slice();
        }

        // Draw Bezier stream during pour phase
        if (p >= 0.20 && p <= 0.76) {
          const pivotY = curBot - srcSlot.h * 0.45;
          const localMouthDy = (curBot - srcSlot.h) - pivotY;
          const mouthX = curCx - Math.sin(curAngle) * localMouthDy;
          const mouthY = pivotY + Math.cos(curAngle) * localMouthDy;
          const fillLvl = Math.min(4, (pourInfo.dstLayersBefore?.length || 0) + pourInfo.amount * 0.6);
          const dstSurfY = (dstSlot.y + dstSlot.h) - 6 - (dstSlot.h * 0.68) * (fillLvl / 4);

          this.drawPourStream(ctx, {
            startX: mouthX,
            startY: mouthY + 2,
            endX: dstCx,
            endY: dstSurfY,
            colorId: pourInfo.color,
            width: 6
          }, timeSec);
        }

        this.drawBottle(ctx, {
          cx: curCx,
          bottomY: curBot,
          w: srcSlot.w,
          h: srcSlot.h,
          layers: drawSrcLayers,
          capacity: bottles[pourInfo.srcIdx].capacity,
          skin,
          angle: curAngle,
          selected: true,
          topFraction: srcTopFrac,
          timeSec
        });
      }
    }

    // 4. Completion sparkles
    for (const sp of sparkles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, sp.life);
      ctx.fillStyle = sp.color || '#ffd54f';
      ctx.shadowColor = sp.color || '#ffd54f';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.size || 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}
