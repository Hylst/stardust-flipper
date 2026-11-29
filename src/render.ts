import type Matter from 'matter-js';
import { flipperPivotPoint, flipperTipPoint, type FlipperBody } from './physics';
import {
  TABLE,
  PLUNGER,
  RAILS,
  DRAIN,
  type FlipperSide,
  type Point,
} from './table';

export type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  col: string;
  size: number;
};

export type FloatScore = {
  x: number;
  y: number;
  vy: number;
  life: number;
  value: string;
  col: string;
};

export type RenderState = {
  balls: Matter.Body[];
  flippers: Record<FlipperSide, FlipperBody>;
  bumpers: Matter.Body[];
  targets: Matter.Body[];
  lanes: Matter.Body[];
  posts: Matter.Body[];
  slings: Matter.Body[];
  particles: Particle[];
  floats: FloatScore[];
  shake: number;
  plungerCharge: number;
  plungerHeld: boolean;
  tiltLevel: number;
  reducedMotion: boolean;
};

const STARS = Array.from({ length: 90 }, (_, index) => ({
  x: (index * 137 + 29) % TABLE.width,
  y: (index * 89 + 41) % TABLE.height,
  r: 0.5 + ((index * 7) % 11) / 10,
  a: 0.12 + ((index * 13) % 45) / 100,
}));

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function pathFromPoints(ctx: CanvasRenderingContext2D, points: Point[]) {
  ctx.beginPath();
  points.forEach((point, index) => {
    if (index === 0) ctx.moveTo(point.x, point.y);
    else ctx.lineTo(point.x, point.y);
  });
  ctx.closePath();
}

function drawBackground(ctx: CanvasRenderingContext2D) {
  const width = TABLE.width;
  const height = TABLE.height;

  const background = ctx.createLinearGradient(0, 0, 0, height);
  background.addColorStop(0, '#121a33');
  background.addColorStop(0.45, '#0c1225');
  background.addColorStop(1, '#070a15');
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, width, height);

  const glow = ctx.createRadialGradient(width / 2, 120, 20, width / 2, 120, 320);
  glow.addColorStop(0, 'rgba(82, 226, 255, 0.11)');
  glow.addColorStop(0.55, 'rgba(255, 104, 196, 0.05)');
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, 420);

  for (const star of STARS) {
    ctx.globalAlpha = star.a;
    ctx.fillStyle = '#dff6ff';
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.strokeStyle = 'rgba(90, 130, 210, 0.13)';
  ctx.lineWidth = 1;
  for (let y = 96; y < height - 110; y += 46) {
    ctx.beginPath();
    ctx.moveTo(35, y);
    ctx.lineTo(width - 56, y);
    ctx.stroke();
  }

  ctx.strokeStyle = '#d6d9e6';
  ctx.lineWidth = 3;
  ctx.strokeRect(2.5, 2.5, width - 5, height - 5);
  ctx.strokeStyle = 'rgba(255,255,255,0.42)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(8, 8, width - 16, height - 16);
}

function drawRails(ctx: CanvasRenderingContext2D) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const segment of RAILS) {
    ctx.strokeStyle = '#1b2542';
    ctx.lineWidth = segment.thickness;
    ctx.beginPath();
    ctx.moveTo(segment.a.x, segment.a.y);
    ctx.lineTo(segment.b.x, segment.b.y);
    ctx.stroke();

    ctx.strokeStyle = segment.label.startsWith('arch') || segment.label.startsWith('orbit')
      ? 'rgba(96, 210, 255, 0.34)'
      : 'rgba(150, 190, 255, 0.24)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.restore();

  ctx.fillStyle = 'rgba(126,245,255,0.65)';
  ctx.font = '700 9px "Fragment Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('SORTIE', 398, 214);
  ctx.save();
  ctx.translate(399, 560);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = 'rgba(126,245,255,0.42)';
  ctx.fillText('PLONGEUR', 0, 0);
  ctx.restore();
}

function drawOrbitLabels(ctx: CanvasRenderingContext2D) {
  ctx.save();
  ctx.font = '700 9px "Fragment Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(126,245,255,0.56)';
  ctx.translate(49, 380);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText('ORBITE', 0, 0);
  ctx.restore();
  ctx.save();
  ctx.translate(385, 380);
  ctx.rotate(Math.PI / 2);
  ctx.fillStyle = 'rgba(126,245,255,0.56)';
  ctx.fillText('ORBITE', 0, 0);
  ctx.restore();
}

function drawLanes(ctx: CanvasRenderingContext2D, lanes: Matter.Body[]) {
  for (const lane of lanes) {
    const lit = Boolean((lane as Matter.Body & { lit?: boolean }).lit);
    const x = lane.position.x - 19;
    const y = lane.position.y - 10;
    ctx.save();
    ctx.shadowColor = lit ? '#50e8ff' : 'transparent';
    ctx.shadowBlur = lit ? 20 : 0;
    ctx.fillStyle = lit ? '#b8fbff' : '#1b2746';
    roundRect(ctx, x, y, 38, 20, 10);
    ctx.fill();
    ctx.strokeStyle = lit ? '#e8ffff' : 'rgba(120, 200, 255, 0.28)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = lit ? '#071019' : 'rgba(159, 223, 255, 0.55)';
    ctx.font = '700 11px "Fragment Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText((lane.label.split(':')[1] ?? '').toUpperCase(), lane.position.x, y + 14);
    ctx.restore();
  }
}

function drawBumpers(ctx: CanvasRenderingContext2D, bumpers: Matter.Body[]) {
  for (const bumper of bumpers) {
    const flash = Number((bumper as Matter.Body & { flash?: number }).flash ?? 0);
    const power = Math.min(1, flash / 20);
    const radius = bumper.circleRadius ?? 24;
    const r = radius + power * 4;
    ctx.save();
    ctx.translate(bumper.position.x, bumper.position.y);
    ctx.shadowColor = power > 0 ? '#ffd45e' : '#ff9130';
    ctx.shadowBlur = 20 + power * 26;
    ctx.fillStyle = '#111a33';
    ctx.beginPath();
    ctx.arc(0, 0, r + 4, 0, Math.PI * 2);
    ctx.fill();
    const gradient = ctx.createRadialGradient(-6, -7, 4, 0, 0, r);
    gradient.addColorStop(0, power > 0 ? '#fff8d7' : '#ffe09a');
    gradient.addColorStop(0.45, power > 0 ? '#ffcf62' : '#ff9a44');
    gradient.addColorStop(1, '#cf4d1b');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    ctx.beginPath();
    ctx.arc(-5, -6, 8.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = power > 0 ? '#fff5ca' : '#ffcf7a';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, r - 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = 'rgba(255,232,175,0.78)';
    ctx.font = '700 10px "Fragment Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('500', bumper.position.x, bumper.position.y + radius + 18);
  }
}

function drawTargets(ctx: CanvasRenderingContext2D, targets: Matter.Body[]) {
  targets.forEach((target, index) => {
    const hit = Number((target as Matter.Body & { dropHit?: number }).dropHit ?? 0) > 0;
    ctx.save();
    ctx.translate(target.position.x, target.position.y + (hit ? 9 : 0));
    ctx.globalAlpha = hit ? 0.35 : 1;
    ctx.fillStyle = hit ? '#1a233c' : '#101a36';
    ctx.strokeStyle = hit ? '#33436c' : '#ffe180';
    ctx.lineWidth = 2;
    roundRect(ctx, -9, -15, 18, 30, 5);
    ctx.fill();
    ctx.stroke();
    if (!hit) {
      ctx.fillStyle = '#ffe19a';
      ctx.font = '700 12px "Fragment Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(String(index + 1), 0, 4.5);
    }
    ctx.restore();
  });
}

function drawSlings(ctx: CanvasRenderingContext2D, slings: Matter.Body[]) {
  for (const sling of slings) {
    const flash = Number((sling as Matter.Body & { flash?: number }).flash ?? 0);
    const points = sling.vertices.filter((vertex) => Number.isFinite(vertex.x) && Number.isFinite(vertex.y));
    if (points.length < 3) continue;
    ctx.save();
    ctx.shadowColor = flash > 0 ? '#ffd166' : 'transparent';
    ctx.shadowBlur = flash > 0 ? 24 : 0;
    ctx.fillStyle = flash > 0 ? 'rgba(255, 209, 102, 0.28)' : 'rgba(25, 35, 68, 0.96)';
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2.2;
    pathFromPoints(ctx, points);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

function drawPosts(ctx: CanvasRenderingContext2D, posts: Matter.Body[]) {
  for (const post of posts) {
    const radius = post.circleRadius ?? 6;
    ctx.fillStyle = '#e6ecff';
    ctx.beginPath();
    ctx.arc(post.position.x, post.position.y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffbe6b';
    ctx.beginPath();
    ctx.arc(post.position.x, post.position.y, radius * 0.42, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFlippers(ctx: CanvasRenderingContext2D, flippers: Record<FlipperSide, FlipperBody>) {
  (['left', 'right'] as const).forEach((side) => {
    const flipper = flippers[side];
    const body = flipper.body;
    const pivot = flipperPivotPoint(flipper);
    const tip = flipperTipPoint(flipper);
    const up = Math.abs(body.angularVelocity) > 0.02;
    const gradient = ctx.createLinearGradient(pivot.x, pivot.y, tip.x, tip.y);
    if (side === 'left') {
      gradient.addColorStop(0, '#ff6fbb');
      gradient.addColorStop(1, '#ff398c');
    } else {
      gradient.addColorStop(0, '#66ddff');
      gradient.addColorStop(1, '#1aa9dd');
    }
    ctx.save();
    ctx.shadowColor = up ? (side === 'left' ? '#ff67d6' : '#53d5ff') : 'transparent';
    ctx.shadowBlur = up ? 18 : 8;
    ctx.fillStyle = gradient;
    pathFromPoints(ctx, body.vertices);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.38)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = '#f2f5ff';
    ctx.beginPath();
    ctx.arc(pivot.x, pivot.y, 5.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7b88a8';
    ctx.beginPath();
    ctx.arc(pivot.x, pivot.y, 2.2, 0, Math.PI * 2);
    ctx.fill();
  });
}

function drawBalls(ctx: CanvasRenderingContext2D, balls: Matter.Body[]) {
  for (const ball of balls) {
    const x = ball.position.x;
    const y = ball.position.y;
    ctx.globalAlpha = 0.14;
    ctx.fillStyle = '#74eaff';
    ctx.beginPath();
    ctx.arc(x - ball.velocity.x * 2.2, y - ball.velocity.y * 2.2, TABLE.ballRadius * 0.78, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    ctx.save();
    ctx.translate(x, y);
    ctx.shadowColor = '#55e1ff';
    ctx.shadowBlur = 15;
    const gradient = ctx.createRadialGradient(-4, -5, 2, 0, 0, TABLE.ballRadius);
    gradient.addColorStop(0, '#ffffff');
    gradient.addColorStop(0.32, '#d8faff');
    gradient.addColorStop(1, '#35bfe6');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(0, 0, TABLE.ballRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    ctx.beginPath();
    ctx.arc(-3.6, -4.4, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[]) {
  for (let index = particles.length - 1; index >= 0; index -= 1) {
    const particle = particles[index];
    particle.x += particle.vx;
    particle.y += particle.vy;
    particle.vx *= 0.985;
    particle.vy += 0.032;
    particle.life -= 1;
    if (particle.life <= 0) {
      particles.splice(index, 1);
      continue;
    }
    ctx.globalAlpha = particle.life / particle.max;
    ctx.fillStyle = particle.col;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawFloats(ctx: CanvasRenderingContext2D, floats: FloatScore[]) {
  for (let index = floats.length - 1; index >= 0; index -= 1) {
    const float = floats[index];
    float.y += float.vy;
    float.vy *= 0.965;
    float.life -= 1;
    if (float.life <= 0) {
      floats.splice(index, 1);
      continue;
    }
    ctx.globalAlpha = Math.min(1, float.life / 30);
    ctx.fillStyle = float.col;
    ctx.font = '700 15px "Fragment Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(float.value, float.x, float.y);
  }
  ctx.globalAlpha = 1;
}

function drawPlungerBase(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = 'rgba(10, 15, 30, 0.92)';
  ctx.fillRect(PLUNGER.left + 4, 204, PLUNGER.right - PLUNGER.left - 8, TABLE.height - 204);

  ctx.fillStyle = '#c9a55a';
  ctx.fillRect(PLUNGER.spawnX - 18, PLUNGER.springY - 5, 36, 10);
  ctx.fillStyle = '#e8c87a';
  ctx.fillRect(PLUNGER.spawnX - 16, PLUNGER.springY - 4, 32, 4);

  ctx.strokeStyle = '#8b6f3a';
  ctx.lineWidth = 2;
  for (let index = 0; index < 6; index += 1) {
    const y = PLUNGER.springY + 8 + index * 5;
    ctx.beginPath();
    ctx.moveTo(PLUNGER.spawnX - 16, y);
    ctx.lineTo(PLUNGER.spawnX + 16, y);
    ctx.stroke();
  }
}

function drawPlungerMeter(ctx: CanvasRenderingContext2D, state: RenderState) {
  if (state.plungerHeld) {
    const charge = Math.max(0, Math.min(1, state.plungerCharge));
    ctx.fillStyle = 'rgba(10,16,34,0.85)';
    ctx.fillRect(PLUNGER.spawnX - 16, 610, 32, 55);
    const gradient = ctx.createLinearGradient(0, 665, 0, 610);
    gradient.addColorStop(0, '#ff4d4d');
    gradient.addColorStop(0.5, '#ffd44d');
    gradient.addColorStop(1, '#4dff88');
    ctx.fillStyle = gradient;
    ctx.fillRect(PLUNGER.spawnX - 13, 665 - 45 * charge, 26, 45 * charge);
    ctx.strokeStyle = '#fff1c7';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(PLUNGER.spawnX - 16, 610, 32, 55);
    ctx.fillStyle = '#ffeab7';
    ctx.font = '700 9px "Fragment Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('PUISSANCE', PLUNGER.spawnX, 602);
  }
}

function drawPlayfieldArt(ctx: CanvasRenderingContext2D) {
  ctx.save();
  ctx.translate(230, 470);
  ctx.strokeStyle = 'rgba(82, 226, 255, 0.22)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, 0, 54, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 43, 0, Math.PI * 2);
  ctx.stroke();

  ctx.shadowColor = '#52e2ff';
  ctx.shadowBlur = 18;
  ctx.fillStyle = 'rgba(126, 245, 255, 0.55)';
  ctx.beginPath();
  for (let index = 0; index < 10; index += 1) {
    const radius = index % 2 === 0 ? 26 : 11;
    const angle = -Math.PI / 2 + (index * Math.PI) / 5;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (index === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.fillStyle = 'rgba(159, 223, 255, 0.58)';
  ctx.font = '700 10px "Fragment Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('STARDUST', 0, 82);
  ctx.restore();

  ctx.save();
  ctx.translate(78, 230);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = 'rgba(255, 225, 128, 0.55)';
  ctx.font = '700 9px "Fragment Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('CIBLES', 0, 0);
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = 'rgba(82, 226, 255, 0.18)';
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 6]);
  ctx.beginPath();
  ctx.moveTo(130, 420);
  ctx.bezierCurveTo(150, 440, 180, 455, 205, 470);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(330, 420);
  ctx.bezierCurveTo(310, 440, 280, 455, 255, 470);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

function drawHud(ctx: CanvasRenderingContext2D, state: RenderState) {
  ctx.fillStyle = 'rgba(10, 15, 30, 0.74)';
  ctx.fillRect(34, 90, TABLE.width - 68 - 50, 30);
  ctx.fillStyle = '#9fdfff';
  ctx.font = '600 11px "Fragment Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText('ORBITES STARDUST • COMPTEUR JACKPOT', 44, 109);

  if (state.tiltLevel >= 3) {
    ctx.fillStyle = 'rgba(10, 15, 30, 0.85)';
    roundRect(ctx, 140, 704, 180, 26, 10);
    ctx.fill();
    ctx.strokeStyle = state.tiltLevel >= 4 ? '#ff6b8a' : '#ffd166';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = state.tiltLevel >= 4 ? '#ff9db2' : '#ffe19a';
    ctx.font = '700 11px "Fragment Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(state.tiltLevel >= 4 ? 'TILT' : 'ATTENTION TILT', 230, 721);
  }

  ctx.strokeStyle = 'rgba(255, 140, 122, 0.45)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(DRAIN.x - 70, 734);
  ctx.lineTo(DRAIN.x + 70, 734);
  ctx.stroke();
}

export function renderTable(ctx: CanvasRenderingContext2D, state: RenderState) {
  const width = TABLE.width;
  const height = TABLE.height;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, width, height);

  if (!state.reducedMotion && state.shake > 0.1) {
    ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
  }

  drawBackground(ctx);
  drawPlungerBase(ctx);
  drawRails(ctx);
  drawOrbitLabels(ctx);
  drawLanes(ctx, state.lanes);
  drawBumpers(ctx, state.bumpers);
  drawTargets(ctx, state.targets);
  drawSlings(ctx, state.slings);
  drawPosts(ctx, state.posts);
  drawPlayfieldArt(ctx);
  drawFlippers(ctx, state.flippers);
  drawBalls(ctx, state.balls);
  drawParticles(ctx, state.particles);
  drawFloats(ctx, state.floats);
  drawPlungerMeter(ctx, state);
  drawHud(ctx, state);
}
