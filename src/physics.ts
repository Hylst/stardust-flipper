import Matter from 'matter-js';
import {
  TABLE,
  rotatePoint,
  type FlipperDef,
  type FlipperSide,
} from './table';

export type FlipperBody = {
  body: Matter.Body;
  constraint: Matter.Constraint;
  def: FlipperDef;
};

export type World = {
  engine: Matter.Engine;
  world: Matter.World;
  flippers: Record<FlipperSide, FlipperBody>;
  balls: Matter.Body[];
  bumpers: Matter.Body[];
  targets: Matter.Body[];
  lanes: Matter.Body[];
  orbits: Matter.Body[];
  drain: Matter.Body;
  spring: Matter.Body;
  gate: Matter.Body;
};

let ballSequence = 0;

export function createEngine(): Matter.Engine {
  const engine = Matter.Engine.create();
  engine.positionIterations = 12;
  engine.velocityIterations = 10;
  engine.constraintIterations = 4;
  return engine;
}

export function createFlipper(def: FlipperDef): FlipperBody {
  const angle = def.restAngle;
  const center = {
    x: def.pivot.x + (Math.cos(angle) * def.length) / 2,
    y: def.pivot.y + (Math.sin(angle) * def.length) / 2,
  };
  const body = Matter.Bodies.trapezoid(center.x, center.y, def.length, def.height, 0.35, {
    density: 1.15,
    friction: 0.11,
    restitution: 0.3,
    collisionFilter: { group: -1 },
    label: `flipper:${def.side}`,
  });
  Matter.Body.setAngle(body, angle);
  Matter.Body.setAngularVelocity(body, 0);
  // Matter.js attend un pointA deja tourne dans le repere du corps a l'angle
  // de creation. Un pointA local brut decalerait le pivot de la moitie du
  // flipper et la bille serait frappee par un levier fantome.
  const baseLocal = rotatePoint({ x: -def.length / 2, y: 0 }, angle);
  const constraint = Matter.Constraint.create({
    bodyA: body,
    pointA: baseLocal,
    pointB: def.pivot,
    length: 0,
    stiffness: 1,
    damping: 0,
  });
  return { body, constraint, def };
}

export function createBall(x: number, y: number): Matter.Body {
  ballSequence += 1;
  return Matter.Bodies.circle(x, y, TABLE.ballRadius, {
    restitution: 0.3,
    friction: 0.03,
    frictionAir: 0.0012,
    density: 0.0022,
    label: `ball:${ballSequence}`,
  });
}

export function stepWorld(engine: Matter.Engine, deltaMs: number): void {
  Matter.Engine.update(engine, deltaMs);
}

function normalizeAngle(angle: number): number {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

export function driveFlipper(flipper: FlipperBody, up: boolean): void {
  const target = up ? flipper.def.upAngle : flipper.def.restAngle;
  const diff = normalizeAngle(target - flipper.body.angle);
  const desired = diff * 2.2;
  const next = flipper.body.angularVelocity * 0.45 + desired * 0.55;
  const clamped = Math.max(-0.12, Math.min(0.12, next));
  Matter.Body.setAngularVelocity(flipper.body, clamped);
}

export function flipperPivotPoint(flipper: FlipperBody): Matter.Vector {
  const local = rotatePoint({ x: -flipper.def.length / 2, y: 0 }, flipper.body.angle);
  return {
    x: flipper.body.position.x + local.x,
    y: flipper.body.position.y + local.y,
  };
}

export function flipperTipPoint(flipper: FlipperBody): Matter.Vector {
  const local = rotatePoint({ x: flipper.def.length / 2, y: 0 }, flipper.body.angle);
  return {
    x: flipper.body.position.x + local.x,
    y: flipper.body.position.y + local.y,
  };
}

export function clampBallSpeed(ball: Matter.Body, maxStep: number): void {
  const speed = Math.hypot(ball.velocity.x, ball.velocity.y);
  if (speed <= maxStep) return;
  const scale = maxStep / speed;
  Matter.Body.setVelocity(ball, {
    x: ball.velocity.x * scale,
    y: ball.velocity.y * scale,
  });
}

export function nudgeBalls(balls: Matter.Body[], direction: 'left' | 'right' | 'up'): void {
  const impulse = direction === 'left'
    ? { x: -4.5, y: -1.2 }
    : direction === 'right'
      ? { x: 4.5, y: -1.2 }
      : { x: 0, y: -4.0 };
  for (const ball of balls) {
    Matter.Body.setVelocity(ball, {
      x: ball.velocity.x + impulse.x,
      y: ball.velocity.y + impulse.y,
    });
  }
}
