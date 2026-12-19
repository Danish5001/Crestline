import { TILE_SIZE, ThemeStyle } from './constants';

export function drawTile(
  ctx: CanvasRenderingContext2D,
  ch: string,
  px: number,
  py: number,
  col: number,
  row: number,
  theme: ThemeStyle,
  time: number,
  neighbors?: { top: string; bottom: string; left: string; right: string },
  state?: { crumbleProgress?: number; springCompress?: number; locked?: boolean }
) {
  const s = TILE_SIZE;
  const solid = (c: string) => c === '#' || c === 'G' || c === 'B' || c === 'I' || c === 'D';
  const topOpen = neighbors ? !solid(neighbors.top) : true;
  const bottomOpen = neighbors ? !solid(neighbors.bottom) : true;
  const leftOpen = neighbors ? !solid(neighbors.left) : true;
  const rightOpen = neighbors ? !solid(neighbors.right) : true;

  if (ch === '#' || ch === 'G') {
    // Rich stone body
    ctx.fillStyle = theme.stoneBase;
    ctx.fillRect(px, py, s + 0.5, s + 0.5);

    // Subtle stone ashlar pattern (deterministic by col/row)
    const hash = ((col * 73 + row * 37) & 255) / 255;
    ctx.fillStyle = hash > 0.5 ? theme.stoneLight : theme.stoneDark;
    ctx.globalAlpha = 0.22;
    ctx.fillRect(px + 4, py + 6, s * 0.42, s * 0.34);
    ctx.fillRect(px + s * 0.52, py + s * 0.5, s * 0.4, s * 0.36);
    ctx.globalAlpha = 1;

    // Stone hairline seams
    ctx.strokeStyle = theme.stoneDark;
    ctx.lineWidth = 1.5;
    ctx.globalAlpha = 0.42;
    ctx.beginPath();
    ctx.moveTo(px, py + s * 0.5);
    ctx.lineTo(px + s, py + s * 0.5);
    const vSplit = (row % 2 === 0 ? 0.5 : 0.25) * s;
    ctx.moveTo(px + vSplit, py);
    ctx.lineTo(px + vSplit, py + s * 0.5);
    ctx.moveTo(px + (vSplit + s * 0.5) % s, py + s * 0.5);
    ctx.lineTo(px + (vSplit + s * 0.5) % s, py + s);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Edge bevel shading
    if (leftOpen) {
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.fillRect(px, py, 3, s);
    }
    if (rightOpen) {
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(px + s - 3, py, 3, s);
    }
    if (bottomOpen) {
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(px, py + s - 4, s, 4);
    }

    // Lush turf / snow / sand cap
    if (ch === 'G' || (ch === '#' && topOpen && ch !== '#')) {
      ctx.fillStyle = theme.grassMid;
      ctx.fillRect(px - (leftOpen ? 1 : 0), py, s + (leftOpen ? 1 : 0) + (rightOpen ? 1 : 0), 13);
      ctx.fillStyle = theme.grassTop;
      ctx.fillRect(px - (leftOpen ? 1 : 0), py, s + (leftOpen ? 1 : 0) + (rightOpen ? 1 : 0), 8);
      ctx.fillStyle = theme.grassHighlight;
      ctx.fillRect(px, py, s, 2.5);

      // Hanging scalloped turf lips
      ctx.fillStyle = theme.grassMid;
      for (let i = 0; i < 4; i++) {
        const drop = 4 + ((col * 13 + i * 7) % 6);
        ctx.beginPath();
        ctx.arc(px + 6 + i * 12, py + 12, 4.5 + (drop > 6 ? 1.5 : 0), 0, Math.PI);
        ctx.fill();
      }
      // Subtle grass blades on sunlit edges
      if (topOpen) {
        ctx.fillStyle = theme.grassHighlight;
        const bx = px + ((col * 19) % 24) + 6;
        ctx.fillRect(bx, py - 3, 2, 4);
        ctx.fillRect(bx + 14, py - 2, 2, 3);
      }
    }
    return;
  }

  if (ch === 'B') {
    ctx.fillStyle = theme.brickBase;
    ctx.fillRect(px, py, s + 0.5, s + 0.5);
    ctx.strokeStyle = theme.brickMortar;
    ctx.lineWidth = 2;
    ctx.strokeRect(px + 1, py + 1, s - 2, s - 2);
    ctx.beginPath();
    ctx.moveTo(px, py + s / 2);
    ctx.lineTo(px + s, py + s / 2);
    ctx.moveTo(px + s / 2, py);
    ctx.lineTo(px + s / 2, py + s / 2);
    ctx.moveTo(px + s * 0.25, py + s / 2);
    ctx.lineTo(px + s * 0.25, py + s);
    ctx.moveTo(px + s * 0.75, py + s / 2);
    ctx.lineTo(px + s * 0.75, py + s);
    ctx.stroke();
    // Top warm highlight
    if (topOpen) {
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.fillRect(px + 2, py + 2, s - 4, 4);
    }
    if (bottomOpen) {
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(px + 2, py + s - 4, s - 4, 3);
    }
    return;
  }

  if (ch === 'I') {
    const grad = ctx.createLinearGradient(px, py, px, py + s);
    grad.addColorStop(0, '#c8f0ff');
    grad.addColorStop(0.55, '#6ec6e8');
    grad.addColorStop(1, '#3994bf');
    ctx.fillStyle = grad;
    ctx.fillRect(px, py, s + 0.5, s + 0.5);
    // Diagonal crystal glint
    ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.beginPath();
    ctx.moveTo(px + 6, py);
    ctx.lineTo(px + 18, py);
    ctx.lineTo(px + 2, py + 22);
    ctx.lineTo(px, py + 12);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(px + 26, py + s);
    ctx.lineTo(px + s, py + 14);
    ctx.lineTo(px + s, py + 24);
    ctx.lineTo(px + 34, py + s);
    ctx.closePath();
    ctx.fill();
    if (topOpen) {
      ctx.fillStyle = '#f0fcff';
      ctx.fillRect(px, py, s, 5);
    }
    ctx.strokeStyle = 'rgba(15, 50, 80, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(px + 0.75, py + 0.75, s - 1.5, s - 1.5);
    return;
  }

  if (ch === 'P') {
    // One-way timber bridge
    ctx.fillStyle = theme.platformDark;
    ctx.fillRect(px, py + 4, s, 14);
    ctx.fillStyle = theme.platformWood;
    ctx.fillRect(px, py, s, 11);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(px, py, s, 2.5);
    // Support pegs
    ctx.fillStyle = theme.platformDark;
    ctx.fillRect(px + 6, py + 2, 4, 8);
    ctx.fillRect(px + s - 10, py + 2, 4, 8);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(px + 7, py + 4, 2, 2);
    ctx.fillRect(px + s - 9, py + 4, 2, 2);
    return;
  }

  if (ch === '=') {
    // Ladder
    ctx.fillStyle = '#8b5e3c';
    ctx.fillRect(px + 8, py, 6, s);
    ctx.fillRect(px + s - 14, py, 6, s);
    ctx.fillStyle = '#c49060';
    for (let ry = 6; ry < s; ry += 12) {
      ctx.fillRect(px + 10, py + ry, s - 20, 4.5);
    }
    return;
  }

  if (ch === 'C') {
    const shake = state?.crumbleProgress ? Math.sin(time * 55) * 3 * state.crumbleProgress : 0;
    const x = px + shake;
    ctx.fillStyle = '#8c6d53';
    ctx.fillRect(x + 2, py + 2, s - 4, s - 4);
    ctx.strokeStyle = '#3b2b1e';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 2, py + 2, s - 4, s - 4);
    // Warning fracture lines
    ctx.beginPath();
    ctx.moveTo(x + 8, py + 6);
    ctx.lineTo(x + 22, py + 22);
    ctx.lineTo(x + 15, py + 38);
    ctx.moveTo(x + 22, py + 22);
    ctx.lineTo(x + 38, py + 18);
    ctx.stroke();
    // Amber dust edge
    ctx.fillStyle = '#d6b48a';
    ctx.fillRect(x + 4, py + 4, s - 8, 4);
    return;
  }

  if (ch === 'S') {
    const comp = state?.springCompress || 0;
    const h = 16 - comp * 6;
    // Base bracket
    ctx.fillStyle = '#334155';
    ctx.fillRect(px + 6, py + s - 8, s - 12, 8);
    // Coils
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(px + 12, py + s - 8);
    ctx.lineTo(px + s - 12, py + s - 8 - h * 0.45);
    ctx.lineTo(px + 12, py + s - 8 - h * 0.9);
    ctx.stroke();
    // Bounce cap
    const capY = py + s - 8 - h - 7;
    ctx.fillStyle = '#f59e0b';
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 2;
    ctx.fillRect(px + 4, capY, s - 8, 10);
    ctx.strokeRect(px + 4, capY, s - 8, 10);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(px + 6, capY + 2, s - 12, 3);
    return;
  }

  if (ch === 'R' || ch === 'Q') {
    const dir = ch === 'R' ? 1 : -1;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(px + 2, py + s - 12, s - 4, 12);
    ctx.fillStyle = '#0ea5e9';
    const shift = ((time * 48) % 16) * dir;
    for (let i = -1; i < 4; i++) {
      const cx = px + 10 + ((i * 14 + shift + 56) % 42);
      ctx.beginPath();
      ctx.moveTo(cx - 4 * dir, py + s - 10);
      ctx.lineTo(cx + 4 * dir, py + s - 6);
      ctx.lineTo(cx - 4 * dir, py + s - 2);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
    return;
  }

  if (ch === '^' || ch === 'v') {
    const flip = ch === 'v';
    ctx.fillStyle = '#cbd5e1';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.8;
    for (let i = 0; i < 3; i++) {
      const sx = px + 2 + i * 15;
      ctx.beginPath();
      if (!flip) {
        ctx.moveTo(sx, py + s);
        ctx.lineTo(sx + 7, py + s - 22);
        ctx.lineTo(sx + 14, py + s);
      } else {
        ctx.moveTo(sx, py);
        ctx.lineTo(sx + 7, py + 22);
        ctx.lineTo(sx + 14, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Glint half
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      if (!flip) {
        ctx.moveTo(sx + 7, py + s - 22);
        ctx.lineTo(sx + 7, py + s - 2);
        ctx.lineTo(sx + 2, py + s - 2);
      } else {
        ctx.moveTo(sx + 7, py + 22);
        ctx.lineTo(sx + 7, py + 2);
        ctx.lineTo(sx + 2, py + 2);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#cbd5e1';
    }
    return;
  }

  if (ch === 'L') {
    const topOpenL = neighbors ? neighbors.top !== 'L' : true;
    const grad = ctx.createLinearGradient(px, py, px, py + s);
    grad.addColorStop(0, '#fb923c');
    grad.addColorStop(0.35, '#ea580c');
    grad.addColorStop(1, '#991b1b');
    ctx.fillStyle = grad;
    ctx.fillRect(px, py, s + 0.5, s + 0.5);
    if (topOpenL) {
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(px, py + 5);
      for (let i = 0; i <= 4; i++) {
        const wx = px + (i / 4) * s;
        const wy = py + 3 + Math.sin(time * 5 + col * 1.4 + i) * 3;
        ctx.lineTo(wx, wy);
      }
      ctx.lineTo(px + s, py + 11);
      ctx.lineTo(px, py + 11);
      ctx.closePath();
      ctx.fill();
    }
    return;
  }

  if (ch === 'D') {
    const locked = state?.locked !== false;
    if (!locked) return;
    ctx.fillStyle = '#475569';
    ctx.fillRect(px + 2, py, s - 4, s);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(px + 3, py + 1, s - 6, s - 2);
    // Gold lock plate
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(px + 13, py + 15, s - 26, s - 22);
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 2;
    ctx.strokeRect(px + 13, py + 15, s - 26, s - 22);
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(px + s / 2, py + 24, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(px + s / 2 - 2, py + 25, 4, 7);
    return;
  }

  if (ch === 'o') {
    const bob = Math.sin(time * 4.2 + col * 0.7) * 4;
    const cx = px + s / 2;
    const cy = py + s / 2 + bob;
    const pulse = 1 + Math.sin(time * 6 + col) * 0.08;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(pulse, pulse);
    // Outer soft glow
    ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();
    // Diamond crystal
    ctx.fillStyle = '#38bdf8';
    ctx.strokeStyle = '#0c4a6e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.lineTo(10, 0);
    ctx.lineTo(0, 11);
    ctx.lineTo(-10, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Highlight facet
    ctx.fillStyle = '#bae6fd';
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(6, -1);
    ctx.lineTo(0, 1);
    ctx.lineTo(-6, -1);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    return;
  }

  if (ch === '*') {
    const bob = Math.sin(time * 3.2 + col) * 5;
    const rot = Math.sin(time * 2.1 + col) * 0.2;
    ctx.save();
    ctx.translate(px + s / 2, py + s / 2 + bob);
    ctx.rotate(rot);
    ctx.fillStyle = 'rgba(250, 204, 21, 0.28)';
    ctx.beginPath();
    ctx.arc(0, 0, 20, 0, Math.PI * 2);
    ctx.fill();
    drawStarPath(ctx, 0, 0, 5, 16, 7.5);
    ctx.fillStyle = '#fbbf24';
    ctx.fill();
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 2;
    ctx.stroke();
    drawStarPath(ctx, 0, -1, 5, 9, 4.2);
    ctx.fillStyle = '#fef9c3';
    ctx.fill();
    ctx.restore();
    return;
  }

  if (ch === 'k') {
    const bob = Math.sin(time * 3.8 + col) * 4;
    ctx.save();
    ctx.translate(px + s / 2, py + s / 2 + bob);
    ctx.rotate(Math.sin(time * 2) * 0.14);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.26)';
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fbbf24';
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-8, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(-8, 0, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(-2, -3, 18, 6);
    ctx.strokeRect(-2, -3, 18, 6);
    ctx.fillRect(9, 3, 4, 6);
    ctx.fillRect(14, 3, 3, 5);
    ctx.restore();
    return;
  }

  if (ch === 'K') {
    // Checkpoint flag
    const active = Boolean(state?.crumbleProgress);
    ctx.fillStyle = '#475569';
    ctx.fillRect(px + s / 2 - 3, py + 4, 6, s - 4);
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(px + s / 2, py + 6, 4.5, 0, Math.PI * 2);
    ctx.fill();
    const wave = Math.sin(time * (active ? 8 : 3)) * 2.5;
    ctx.fillStyle = active ? '#10b981' : '#94a3b8';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px + s / 2 + 2, py + 8);
    ctx.lineTo(px + s / 2 + 28, py + 15 + wave);
    ctx.lineTo(px + s / 2 + 2, py + 26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    return;
  }

  if (ch === 'E') {
    // Finish Portal Beacon
    const cx = px + s / 2;
    const cy = py + s / 2 - 4;
    ctx.save();
    // Outer ring glow
    ctx.fillStyle = 'rgba(251, 191, 36, 0.24)';
    ctx.beginPath();
    ctx.arc(cx, cy, 30 + Math.sin(time * 4) * 3, 0, Math.PI * 2);
    ctx.fill();
    // Arch base
    ctx.fillStyle = '#334155';
    ctx.fillRect(px + 4, py + s - 10, s - 8, 10);
    // Spinning portal vortex
    const r = 19;
    const grad = ctx.createRadialGradient(cx, cy, 3, cx, cy, r);
    grad.addColorStop(0, '#fef9c3');
    grad.addColorStop(0.5, '#38bdf8');
    grad.addColorStop(1, '#0369a1');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(cx, cy, r * 0.85, r * 1.15, 0, 0, Math.PI * 2);
    ctx.fill();
    // Rotating golden rune ring
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(cx, cy, r * 0.9, r * 1.2, 0, time * 2.4, time * 2.4 + Math.PI * 1.5);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (ch === '@' || ch === 'H' || ch === 'V' || ch === 'e' || ch === 'O') {
    // Editor-only preview drawing (during play, these become dynamic entities)
    drawDynamicPreview(ctx, ch, px, py, time, theme);
  }
}

export function drawMovingPlatform(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  theme: ThemeStyle
) {
  ctx.fillStyle = 'rgba(10,15,30,0.22)';
  ctx.fillRect(x + 2, y + 4, w, h);
  ctx.fillStyle = theme.platformDark;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = theme.accent;
  ctx.fillRect(x + 2, y + 2, w - 4, h - 7);
  ctx.fillStyle = 'rgba(255,255,255,0.32)';
  ctx.fillRect(x + 2, y + 2, w - 4, 3);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(x + 6, y + 6, 4, 4);
  ctx.fillRect(x + w - 10, y + 6, 4, 4);
}

export function drawCrawler(
  ctx: CanvasRenderingContext2D,
  cx: number,
  by: number,
  facing: number,
  time: number,
  squash = 1
) {
  const wobble = Math.sin(time * 9) * 1.5;
  ctx.save();
  ctx.translate(cx, by);
  ctx.scale(facing * (2 - squash), squash);
  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 15, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  // Shell body
  ctx.fillStyle = '#be123c';
  ctx.strokeStyle = '#4c0519';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, -11, 14, Math.PI, 0);
  ctx.lineTo(14, -4 + wobble * 0.5);
  ctx.lineTo(-14, -4 - wobble * 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Spots / crest
  ctx.fillStyle = '#fda4af';
  ctx.beginPath();
  ctx.arc(-5, -18, 3, 0, Math.PI * 2);
  ctx.arc(3, -20, 2.2, 0, Math.PI * 2);
  ctx.fill();
  // Angry eyes
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(5, -11, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(6.5, -11, 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawSaw(ctx: CanvasRenderingContext2D, cx: number, cy: number, radius: number, time: number) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(time * 5.2);
  const teeth = 10;
  ctx.fillStyle = '#cbd5e1';
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < teeth * 2; i++) {
    const a = (i / (teeth * 2)) * Math.PI * 2;
    const r = i % 2 === 0 ? radius : radius * 0.68;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Danger red core
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.36, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fef2f2';
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.14, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawDynamicPreview(
  ctx: CanvasRenderingContext2D,
  ch: string,
  px: number,
  py: number,
  time: number,
  theme: ThemeStyle
) {
  const s = TILE_SIZE;
  if (ch === '@') {
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 3]);
    ctx.strokeRect(px + 6, py + 4, s - 12, s - 6);
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(16, 185, 129, 0.25)';
    ctx.fillRect(px + 6, py + 4, s - 12, s - 6);
    ctx.fillStyle = '#10b981';
    ctx.font = '700 10px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('START', px + s / 2, py + s / 2 + 4);
  } else if (ch === 'H' || ch === 'V') {
    drawMovingPlatform(ctx, px + 2, py + 12, s - 4, 16, theme);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(ch === 'H' ? '↔' : '↕', px + s / 2, py + 40);
  } else if (ch === 'e') {
    drawCrawler(ctx, px + s / 2, py + s, 1, time, 1);
  } else if (ch === 'O') {
    drawSaw(ctx, px + s / 2, py + s / 2, 18, time);
  }
}

function drawStarPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  spikes: number,
  outerR: number,
  innerR: number
) {
  let rot = (Math.PI / 2) * 3;
  const step = Math.PI / spikes;
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerR);
  for (let i = 0; i < spikes; i++) {
    ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
    rot += step;
    ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
    rot += step;
  }
  ctx.closePath();
}
