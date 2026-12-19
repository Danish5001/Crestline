import { SkinConfig } from './types';

export interface DrawCharacterOptions {
  x: number; // center x
  y: number; // feet y
  facing: number; // 1 or -1
  anim: string; // 'idle' | 'run' | 'jump' | 'fall' | 'wall' | 'dash'
  time: number;
  skin: SkinConfig;
  scale?: number;
  squashX?: number;
  squashY?: number;
  opacity?: number;
  nameTag?: string;
  isHost?: boolean;
  finished?: boolean;
  hasKey?: boolean;
  dashReady?: boolean;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export function drawCharacter(ctx: CanvasRenderingContext2D, opts: DrawCharacterOptions) {
  const {
    x,
    y,
    facing,
    anim,
    time,
    skin,
    scale = 1,
    squashX = 1,
    squashY = 1,
    opacity = 1,
    nameTag,
    isHost,
    finished,
    hasKey,
  } = opts;

  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.translate(x, y);

  // Soft ground shadow (subtle, helps readability against busy HD backdrops)
  if (anim !== 'fall' && anim !== 'jump' && anim !== 'dash') {
    ctx.fillStyle = 'rgba(10, 15, 30, 0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 1, 14 * scale, 4.5 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Name tag above head (not flipped)
  if (nameTag) {
    ctx.save();
    ctx.font = `600 ${Math.round(11 * Math.max(0.9, Math.min(1.1, scale)))}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    const label = finished ? `★ ${nameTag}` : isHost ? `♦ ${nameTag}` : nameTag;
    const textW = ctx.measureText(label).width;
    const tagY = -54 * scale;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    roundRect(ctx, -textW / 2 - 7, tagY - 17, textW + 14, 18, 5);
    ctx.fill();
    ctx.fillStyle = finished ? '#fde047' : '#f8fafc';
    ctx.fillText(label, 0, tagY - 2);
    ctx.restore();
  }

  // Subtle floating key indicator
  if (hasKey) {
    ctx.save();
    const bob = Math.sin(time * 5) * 3;
    ctx.translate(facing * -20 * scale, -34 * scale + bob);
    ctx.fillStyle = '#fbbf24';
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 4.5 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillRect(3 * scale, -1.5 * scale, 7 * scale, 3 * scale);
    ctx.fillRect(7 * scale, 1 * scale, 2 * scale, 3 * scale);
    ctx.restore();
  }

  // Transform with facing & squash-stretch
  ctx.scale(facing * scale * squashX, scale * squashY);

  const runCycle = anim === 'run' ? time * 14 : time * 3.2;
  const idleBob = anim === 'idle' ? Math.sin(time * 3.8) * 1.4 : 0;
  const lean =
    anim === 'dash' ? 0.28 : anim === 'run' ? 0.14 : anim === 'wall' ? -0.1 : anim === 'jump' ? 0.06 : 0;

  ctx.rotate(lean);

  // Back trail / scarf / cape / jetpack
  drawTrail(ctx, skin, anim, time, idleBob);

  // Legs
  const legSwing = anim === 'run' ? Math.sin(runCycle) * 8 : anim === 'jump' ? 5 : anim === 'fall' ? -4 : 0;
  const footLiftL = anim === 'run' ? Math.max(0, -Math.cos(runCycle)) * 5 : anim === 'jump' ? 4 : 0;
  const footLiftR = anim === 'run' ? Math.max(0, Math.cos(runCycle)) * 5 : anim === 'jump' ? 2 : 0;

  // Outline ink tone
  const outline = '#0f172a';
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Back leg
  ctx.fillStyle = skin.secondaryColor;
  ctx.strokeStyle = outline;
  roundRect(ctx, -6 - legSwing * 0.65, -13 - footLiftL, 7, 12, 3.5);
  ctx.fill();
  ctx.stroke();

  // Front leg
  ctx.fillStyle = skin.secondaryColor;
  roundRect(ctx, -1 + legSwing * 0.65, -13 - footLiftR, 7, 12, 3.5);
  ctx.fill();
  ctx.stroke();

  // Boots accent
  ctx.fillStyle = skin.accentColor;
  ctx.fillRect(-5.5 - legSwing * 0.65, -4 - footLiftL, 7.5, 3);
  ctx.fillRect(-0.5 + legSwing * 0.65, -4 - footLiftR, 7.5, 3);

  // Torso
  const torsoY = -30 + idleBob;
  if (skin.archetype === 'knight') {
    ctx.fillStyle = skin.primaryColor;
    roundRect(ctx, -11, torsoY, 22, 19, 5);
    ctx.fill();
    ctx.stroke();
    // Chest emblem plate
    ctx.fillStyle = skin.secondaryColor;
    roundRect(ctx, -7, torsoY + 3, 14, 11, 3);
    ctx.fill();
    ctx.fillStyle = skin.accentColor;
    ctx.fillRect(-2, torsoY + 4, 4, 9);
    ctx.fillRect(-5, torsoY + 7, 10, 3);
  } else if (skin.archetype === 'robot') {
    ctx.fillStyle = skin.primaryColor;
    roundRect(ctx, -10.5, torsoY, 21, 18, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = skin.secondaryColor;
    roundRect(ctx, -6.5, torsoY + 4, 13, 9, 2);
    ctx.fill();
    ctx.fillStyle = skin.visorColor;
    const pulse = 0.7 + Math.sin(time * 6) * 0.3;
    ctx.globalAlpha = opacity * pulse;
    ctx.fillRect(-4, torsoY + 7, 8, 3);
    ctx.globalAlpha = opacity;
  } else if (skin.archetype === 'astronaut') {
    ctx.fillStyle = skin.primaryColor;
    roundRect(ctx, -11.5, torsoY - 1, 23, 20, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = skin.secondaryColor;
    roundRect(ctx, -6, torsoY + 4, 12, 8, 2);
    ctx.fill();
    ctx.fillStyle = skin.accentColor;
    ctx.fillRect(-4, torsoY + 6, 4, 4);
    ctx.fillStyle = skin.visorColor;
    ctx.fillRect(1, torsoY + 6, 3, 4);
  } else {
    // Runner / Ranger / Fox sleek tunic torso
    ctx.fillStyle = skin.primaryColor;
    roundRect(ctx, -10, torsoY, 20, 18, 6);
    ctx.fill();
    ctx.stroke();
    // Diagonal sash or belt
    ctx.fillStyle = skin.secondaryColor;
    ctx.fillRect(-9.5, torsoY + 12, 19, 4.5);
    ctx.fillStyle = skin.accentColor;
    ctx.fillRect(1, torsoY + 11.5, 4.5, 5.5);
    if (skin.archetype === 'ranger') {
      ctx.beginPath();
      ctx.moveTo(-9, torsoY + 2);
      ctx.lineTo(9, torsoY + 13);
      ctx.strokeStyle = skin.secondaryColor;
      ctx.lineWidth = 3.5;
      ctx.stroke();
      ctx.lineWidth = 2;
      ctx.strokeStyle = outline;
    }
  }

  // Front arm swing
  const armSwing = anim === 'run' ? -Math.sin(runCycle) * 7 : anim === 'dash' ? -6 : 0;
  ctx.fillStyle = skin.primaryColor;
  roundRect(ctx, -2 + armSwing * 0.55, torsoY + 4, 6.5, 11, 3);
  ctx.fill();
  ctx.stroke();

  // Head
  const headY = -42 + idleBob * 1.15;
  ctx.fillStyle = skin.archetype === 'robot' ? skin.primaryColor : skin.archetype === 'fox' ? skin.primaryColor : skin.primaryColor;
  ctx.strokeStyle = outline;

  // Fox ears behind head
  if (skin.archetype === 'fox') {
    ctx.fillStyle = skin.primaryColor;
    ctx.beginPath();
    ctx.moveTo(-10, headY + 2);
    ctx.lineTo(-12, headY - 11);
    ctx.lineTo(-2, headY - 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(2, headY - 2);
    ctx.lineTo(10, headY - 12);
    ctx.lineTo(11, headY + 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner ear cream
    ctx.fillStyle = skin.secondaryColor;
    ctx.beginPath();
    ctx.moveTo(4, headY - 1);
    ctx.lineTo(8.5, headY - 8);
    ctx.lineTo(9, headY + 1);
    ctx.closePath();
    ctx.fill();
  }

  // Main head shape
  if (skin.archetype === 'astronaut') {
    ctx.fillStyle = skin.primaryColor;
    ctx.beginPath();
    ctx.arc(0, headY + 6, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (skin.archetype === 'robot') {
    ctx.fillStyle = skin.primaryColor;
    roundRect(ctx, -12, headY - 5, 24, 21, 5);
    ctx.fill();
    ctx.stroke();
  } else if (skin.archetype === 'knight') {
    ctx.fillStyle = skin.primaryColor;
    roundRect(ctx, -11.5, headY - 5, 23, 22, 6);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillStyle = skin.primaryColor;
    roundRect(ctx, -11, headY - 5, 22, 21, 8);
    ctx.fill();
    ctx.stroke();
  }

  // Ranger hood rim
  if (skin.archetype === 'ranger') {
    ctx.fillStyle = skin.secondaryColor;
    ctx.beginPath();
    ctx.arc(-1, headY + 5, 11.5, Math.PI * 0.72, Math.PI * 1.9);
    ctx.lineTo(11, headY - 3);
    ctx.lineTo(-10, headY - 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Face plate / Fox muzzle
  if (skin.archetype === 'fox') {
    ctx.fillStyle = skin.secondaryColor;
    ctx.beginPath();
    ctx.ellipse(3.5, headY + 10.5, 8.5, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Eyes / Visor
  drawFace(ctx, skin, headY, time);

  // Specular highlight on head
  ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.beginPath();
  ctx.ellipse(-4, headY - 1, 4.5, 2.2, -0.35, 0, Math.PI * 2);
  ctx.fill();

  // Headgear
  drawHeadgear(ctx, skin, headY, time);

  ctx.restore();
}

function drawFace(
  ctx: CanvasRenderingContext2D,
  skin: SkinConfig,
  headY: number,
  time: number
) {
  const blink = Math.sin(time * 0.9) > 0.97 && Math.sin(time * 13) > 0;
  const eyeY = headY + 6;

  if (skin.visorStyle === 'visor' || skin.archetype === 'astronaut') {
    ctx.fillStyle = '#0f172a';
    roundRect(ctx, -3, eyeY - 4.5, 15, 9.5, 4);
    ctx.fill();
    ctx.fillStyle = skin.visorColor;
    roundRect(ctx, -1.5, eyeY - 3, 12, 6.5, 3);
    ctx.fill();
    // Visor sheen
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.ellipse(2, eyeY - 1.2, 3.5, 1.4, -0.25, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  // Dark face recess for knight
  if (skin.archetype === 'knight') {
    ctx.fillStyle = '#0f172a';
    roundRect(ctx, -3, eyeY - 3.5, 14, 7.5, 2);
    ctx.fill();
  }

  if (skin.visorStyle === 'cyclops') {
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(4.5, eyeY, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = skin.visorColor;
    ctx.beginPath();
    ctx.arc(5, eyeY, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(5.8, eyeY - 1, 1, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (blink) {
    ctx.strokeStyle = skin.archetype === 'knight' ? skin.visorColor : '#0f172a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, eyeY);
    ctx.lineTo(4, eyeY);
    ctx.moveTo(6.5, eyeY);
    ctx.lineTo(10, eyeY);
    ctx.stroke();
    return;
  }

  if (skin.visorStyle === 'happy') {
    ctx.strokeStyle = skin.archetype === 'knight' ? skin.visorColor : '#0f172a';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(1.8, eyeY + 1, 2.4, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(8, eyeY + 1, 2.4, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
    return;
  }

  if (skin.visorStyle === 'determined') {
    ctx.fillStyle = skin.archetype === 'knight' ? skin.visorColor : '#0f172a';
    roundRect(ctx, 0, eyeY - 1.5, 3.8, 4.5, 1.5);
    ctx.fill();
    roundRect(ctx, 6.2, eyeY - 1.5, 3.8, 4.5, 1.5);
    ctx.fill();
    // Angled brow
    ctx.strokeStyle = skin.archetype === 'knight' ? skin.visorColor : '#0f172a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-0.5, eyeY - 3.5);
    ctx.lineTo(4.2, eyeY - 1.8);
    ctx.moveTo(10.5, eyeY - 3.5);
    ctx.lineTo(5.8, eyeY - 1.8);
    ctx.stroke();
    return;
  }

  // Classic crisp eyes with glowing iris tint
  ctx.fillStyle = skin.archetype === 'knight' ? skin.visorColor : '#0f172a';
  roundRect(ctx, 0, eyeY - 3, 3.6, 6.5, 1.8);
  ctx.fill();
  roundRect(ctx, 6.2, eyeY - 3, 3.6, 6.5, 1.8);
  ctx.fill();
  if (skin.archetype !== 'knight') {
    ctx.fillStyle = skin.visorColor;
    ctx.fillRect(1, eyeY - 2, 1.8, 2.6);
    ctx.fillRect(7.2, eyeY - 2, 1.8, 2.6);
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(1.2, eyeY - 2.2, 1.2, 1.4);
  ctx.fillRect(7.4, eyeY - 2.2, 1.2, 1.4);
}

function drawHeadgear(
  ctx: CanvasRenderingContext2D,
  skin: SkinConfig,
  headY: number,
  time: number
) {
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.8;

  if (skin.headgear === 'headband') {
    ctx.fillStyle = skin.accentColor;
    ctx.fillRect(-11.5, headY - 2.5, 23, 5);
    ctx.strokeRect(-11.5, headY - 2.5, 23, 5);
    // Flowing tails
    const wave = Math.sin(time * 9) * 3;
    ctx.beginPath();
    ctx.moveTo(-11, headY - 1);
    ctx.quadraticCurveTo(-19, headY - 2 + wave, -24, headY + 3 + wave * 1.2);
    ctx.lineTo(-22, headY + 7 + wave);
    ctx.quadraticCurveTo(-17, headY + 2, -11, headY + 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (skin.headgear === 'crown') {
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.moveTo(-9, headY - 4);
    ctx.lineTo(-10, headY - 14);
    ctx.lineTo(-4, headY - 9);
    ctx.lineTo(0, headY - 16);
    ctx.lineTo(4, headY - 9);
    ctx.lineTo(10, headY - 14);
    ctx.lineTo(9, headY - 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = skin.accentColor;
    ctx.beginPath();
    ctx.arc(0, headY - 7.5, 2, 0, Math.PI * 2);
    ctx.fill();
  } else if (skin.headgear === 'cap') {
    ctx.fillStyle = skin.accentColor;
    ctx.beginPath();
    ctx.arc(0, headY - 1, 11.5, Math.PI, Math.PI * 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Visor brim
    ctx.beginPath();
    ctx.moveTo(2, headY - 1);
    ctx.lineTo(16, headY - 0.5);
    ctx.quadraticCurveTo(15, headY - 4, 9, headY - 4);
    ctx.lineTo(2, headY - 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (skin.headgear === 'horns') {
    ctx.fillStyle = skin.accentColor;
    ctx.beginPath();
    ctx.moveTo(-8, headY - 4);
    ctx.quadraticCurveTo(-15, headY - 14, -9, headY - 19);
    ctx.quadraticCurveTo(-7, headY - 12, -3, headY - 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(4, headY - 5);
    ctx.quadraticCurveTo(9, headY - 12, 11, headY - 19);
    ctx.quadraticCurveTo(16, headY - 13, 9, headY - 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (skin.headgear === 'wizard') {
    ctx.fillStyle = skin.secondaryColor;
    ctx.beginPath();
    ctx.ellipse(0, headY - 4, 16, 4.5, -0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = skin.accentColor;
    ctx.beginPath();
    ctx.moveTo(-10, headY - 5);
    ctx.quadraticCurveTo(-4, headY - 22, -8, headY - 26);
    ctx.quadraticCurveTo(4, headY - 20, 9, headY - 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(-9, headY - 8, 18, 3);
  } else if (skin.headgear === 'halo') {
    const hover = Math.sin(time * 4.5) * 1.8;
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, headY - 13 + hover, 10, 3.2, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(0, headY - 13 + hover, 10, 3.2, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (skin.headgear === 'antenna') {
    const sway = Math.sin(time * 7) * 2.5;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, headY - 5);
    ctx.quadraticCurveTo(sway, headY - 13, sway * 1.4, headY - 18);
    ctx.stroke();
    ctx.fillStyle = skin.visorColor;
    ctx.beginPath();
    ctx.arc(sway * 1.4, headY - 19, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

function drawTrail(
  ctx: CanvasRenderingContext2D,
  skin: SkinConfig,
  anim: string,
  time: number,
  idleBob: number
) {
  if (skin.trail === 'none') return;
  const speed = anim === 'dash' ? 16 : anim === 'run' ? 11 : 4.5;
  const wave1 = Math.sin(time * speed) * 4;
  const wave2 = Math.cos(time * speed) * 3;
  const stretch = anim === 'dash' ? 28 : anim === 'run' ? 20 : 12;

  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.8;

  if (skin.trail === 'scarf') {
    ctx.fillStyle = skin.accentColor;
    ctx.beginPath();
    ctx.moveTo(-6, -27 + idleBob);
    ctx.quadraticCurveTo(-6 - stretch * 0.5, -26 + wave1, -8 - stretch, -21 + wave2);
    ctx.lineTo(-7 - stretch, -15 + wave2);
    ctx.quadraticCurveTo(-6 - stretch * 0.5, -19 + wave1, -6, -21 + idleBob);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (skin.trail === 'cape') {
    ctx.fillStyle = skin.accentColor;
    ctx.beginPath();
    ctx.moveTo(-5, -28 + idleBob);
    ctx.quadraticCurveTo(-14 - stretch * 0.4, -20 + wave1 * 0.6, -13 - stretch * 0.85, -8 + wave2);
    ctx.lineTo(-6 - stretch * 0.35, -10 + wave1 * 0.4);
    ctx.lineTo(-3, -15 + idleBob);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (skin.trail === 'jetpack') {
    ctx.fillStyle = skin.secondaryColor;
    roundRect(ctx, -16, -28 + idleBob, 8, 15, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = skin.accentColor;
    ctx.fillRect(-15, -26 + idleBob, 6, 4);
    if (anim === 'jump' || anim === 'dash' || anim === 'fall') {
      ctx.fillStyle = skin.visorColor;
      const flame = 8 + Math.sin(time * 28) * 4;
      ctx.beginPath();
      ctx.moveTo(-15, -13 + idleBob);
      ctx.lineTo(-12, -13 + idleBob + flame);
      ctx.lineTo(-9, -13 + idleBob);
      ctx.closePath();
      ctx.fill();
    }
  } else if (skin.trail === 'comet') {
    const grad = ctx.createLinearGradient(-4, -22, -16 - stretch, -22);
    grad.addColorStop(0, skin.accentColor);
    grad.addColorStop(0.5, skin.visorColor);
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-4, -28 + idleBob);
    ctx.quadraticCurveTo(-12 - stretch * 0.5, -22 + wave1 * 0.6, -18 - stretch, -20 + wave2);
    ctx.quadraticCurveTo(-12 - stretch * 0.5, -14 + wave1 * 0.4, -4, -14 + idleBob);
    ctx.closePath();
    ctx.fill();
  }
}
