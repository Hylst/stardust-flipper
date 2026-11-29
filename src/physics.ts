import Matter from 'matter-js';
import {
  TABLE,
  PLUNGER,
  FLIPPERS,
  RAILS,
  SLINGS,
  BUMPERS,
  TARGETS,
  LANES,
  POSTS,
  SENSORS,
  DRAIN,
  rotatePoint,
  type FlipperDef,
  type FlipperSide,
  type Segment,
  type SlingDef,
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
  posts: Matter.Body[];
  slings: Matter.Body[];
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
    frictionAir: 0.0022,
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

export function nudgeBalls(balls: Matter.Body[], direction: 'left' | 'right' | 'up', scale = 1): void {
  const impulse = direction === 'left'
    ? { x: -4.5 * scale, y: -1.2 * scale }
    : direction === 'right'
      ? { x: 4.5 * scale, y: -1.2 * scale }
      : { x: 0, y: -4.0 * scale };
  for (const ball of balls) {
    Matter.Body.setVelocity(ball, {
      x: ball.velocity.x + impulse.x,
      y: ball.velocity.y + impulse.y,
    });
  }
}

function createRail(segment: Segment): Matter.Body {
  const dx = segment.b.x - segment.a.x;
  const dy = segment.b.y - segment.a.y;
  const length = Math.hypot(dx, dy);
  const angle = Math.atan2(dy, dx);
  return Matter.Bodies.rectangle(
    (segment.a.x + segment.b.x) / 2,
    (segment.a.y + segment.b.y) / 2,
    length,
    segment.thickness,
    {
      isStatic: true,
      angle,
      restitution: 0.3,
      friction: 0.04,
      label: `rail:${segment.label}`,
    },
  );
}

function createSling(sling: SlingDef): Matter.Body {
  const [p0, p1, p2] = sling.points;
  const cx = (p0.x + p1.x + p2.x) / 3;
  const cy = (p0.y + p1.y + p2.y) / 3;
  const verts = [p0, p1, p2].map((point) => ({ x: point.x - cx, y: point.y - cy }));
  return Matter.Bodies.fromVertices(cx, cy, [verts], {
    isStatic: true,
    restitution: 0.95,
    friction: 0.03,
    label: `sling:${sling.side}`,
  }, true);
}

export function createWorld(): World {
  const engine = createEngine();
  engine.gravity.y = 0.95;
  const world = engine.world;

  const rails = RAILS.map(createRail);
  const slings = SLINGS.map(createSling);

  const bumpers = BUMPERS.map((bumper) => Matter.Bodies.circle(bumper.x, bumper.y, bumper.radius, {
    isStatic: true,
    restitution: 0.95,
    friction: 0,
    label: `bumper:${bumper.id}`,
  }));

  const targets = TARGETS.map((target) => {
    const body = Matter.Bodies.rectangle(target.x, target.y, target.width, target.height, {
      isStatic: true,
      restitution: 0.7,
      label: `target:${target.id}`,
    });
    (body as Matter.Body & { dropHit: number; targetIndex: number }).dropHit = 0;
    (body as Matter.Body & { dropHit: number; targetIndex: number }).targetIndex = target.index;
    return body;
  });

  const lanes = LANES.map((lane) => Matter.Bodies.rectangle(lane.x, lane.y, lane.width, lane.height, {
    isStatic: true,
    isSensor: true,
    label: `lane:${lane.id}`,
  }));

  const orbits = SENSORS
    .filter((sensor) => sensor.id.startsWith('orbit:'))
    .map((sensor) => Matter.Bodies.rectangle(sensor.x, sensor.y, sensor.width, sensor.height, {
      isStatic: true,
      isSensor: true,
      label: sensor.id,
    }));

  const posts = POSTS.map((post, index) => Matter.Bodies.circle(post.x, post.y, post.radius, {
    isStatic: true,
    restitution: 0.7,
    label: `post:${index}`,
  }));

  const drain = Matter.Bodies.rectangle(DRAIN.x, DRAIN.y, DRAIN.width, DRAIN.height, {
    isStatic: true,
    isSensor: true,
    label: 'drain',
  });

  const spring = Matter.Bodies.rectangle(
    PLUNGER.spawnX,
    PLUNGER.springY,
    PLUNGER.right - PLUNGER.left - 6,
    10,
    {
      isStatic: true,
      restitution: 0,
      friction: 0.6,
      label: 'plungerSpring',
    },
  );

  const gate = Matter.Bodies.rectangle(410, 150, 24, 40, {
    isStatic: true,
    isSensor: true,
    label: 'plungerGate',
  });

  const left = createFlipper({ ...FLIPPERS.left });
  const right = createFlipper({ ...FLIPPERS.right });

  Matter.World.add(world, [
    ...rails,
    ...slings,
    ...bumpers,
    ...targets,
    ...lanes,
    ...orbits,
    ...posts,
    drain,
    spring,
    gate,
    left.body,
    left.constraint,
    right.body,
    right.constraint,
  ]);

  return {
    engine,
    world,
    flippers: { left, right },
    balls: [],
    bumpers,
    targets,
    lanes,
    orbits,
    posts,
    slings,
    drain,
    spring,
    gate,
  };
}
