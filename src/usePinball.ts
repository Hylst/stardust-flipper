import Matter from 'matter-js';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createAudio } from './audio';
import type { DebugState, StardustDebug } from './debug';
import {
  clampBallSpeed,
  createBall,
  createWorld,
  driveFlipper,
  flipperPivotPoint,
  flipperTipPoint,
  nudgeBalls,
  stepWorld,
  type World,
} from './physics';
import { renderTable, type FloatScore, type Particle, type RenderState } from './render';
import {
  addNudge,
  createTiltState,
  decayTilt,
  nextMultiplier,
  scoreBumper,
  scoreWithMultiplier,
  updateStuck,
  type StuckState,
  type TiltState,
} from './rules';
import { BUMPERS, PLUNGER, TABLE, type FlipperSide } from './table';
import { consumeSteps } from './timing';

export type LaneView = { id: 'l' | 'c' | 'r'; lit: boolean };
export type BumperView = { id: string; hits: number };

export type PinballState = {
  score: number;
  highScore: number;
  ballsLeft: number;
  ballInPlay: number;
  multiplier: number;
  multiball: boolean;
  multiballTime: number;
  jackpotCount: number;
  gameOver: boolean;
  started: boolean;
  lastMessage: string;
  tiltLevel: number;
  tiltWarnings: number;
  tilted: boolean;
  searchCount: number;
  lanes: LaneView[];
  bumpers: BumperView[];
};

export type PinballApi = PinballState & {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  startGame: () => void;
  nudge: (direction: 'left' | 'right' | 'up') => void;
  setFlipper: (side: FlipperSide, up: boolean) => void;
  setPlunger: (held: boolean) => void;
  launch: (power: number) => void;
  reset: () => void;
  debug: StardustDebug | null;
};

type Setters = {
  setScore: (value: number) => void;
  setHighScore: (value: number) => void;
  setBallsLeft: (value: number) => void;
  setBallInPlay: (value: number) => void;
  setMultiplier: (value: number) => void;
  setMultiball: (value: boolean) => void;
  setMultiballTime: (value: number) => void;
  setJackpotCount: (value: number) => void;
  setGameOver: (value: boolean) => void;
  setStarted: (value: boolean) => void;
  setLastMessage: (value: string) => void;
  setTiltLevel: (value: number) => void;
  setTilted: (value: boolean) => void;
  setSearchCount: (value: number) => void;
  setLanes: (value: LaneView[]) => void;
  setBumpers: (value: BumperView[]) => void;
};

type BallTrack = { state: StuckState; last: { x: number; y: number }; window: number; apex: number };

type PlungerCharge = { held: boolean; charge: number };

type Runtime = {
  world: World;
  balls: Matter.Body[];
  particles: Particle[];
  floats: FloatScore[];
  lanes: LaneView[];
  reset: () => void;
  startGame: () => void;
  spawnBall: (x: number, y: number) => Matter.Body;
  launch: (power: number) => void;
  setFlipper: (side: FlipperSide, up: boolean) => void;
  setPlunger: (held: boolean) => void;
  nudge: (direction: 'left' | 'right' | 'up') => void;
  advance: (dtMs: number) => void;
  getState: () => DebugState;
  freezeBall: (index: number, frozen: boolean) => void;
  drain: () => void;
  startMultiball: () => void;
  getShake: () => number;
  getPlungerCharge: () => number;
  isPlungerHeld: () => boolean;
  getTiltLevel: () => number;
  destroy: () => void;
};

const STEP_MS = 1000 / 240;
const LANE_IDS: Array<'l' | 'c' | 'r'> = ['l', 'c', 'r'];

function readHighScore(): number {
  try {
    return Number(localStorage.getItem('pin87_hs') ?? 0) || 0;
  } catch {
    return 0;
  }
}

function writeHighScore(value: number): void {
  try {
    localStorage.setItem('pin87_hs', String(value));
  } catch {
    // stockage local indisponible
  }
}

export function createRuntime(setters: Setters): Runtime {
  const audio = createAudio();
  const world = createWorld();
  const balls: Matter.Body[] = [];
  const particles: Particle[] = [];
  const floats: FloatScore[] = [];
  const lanes: LaneView[] = LANE_IDS.map((id) => ({ id, lit: false }));
  const bumperHits = new Map<string, number>();
  const targetTimers = new Map<Matter.Body, number>();
  const tracks = new Map<Matter.Body, BallTrack>();
  const keys: { left: boolean; right: boolean } = { left: false, right: false };
  const plunger: PlungerCharge = { held: false, charge: 0 };

  let score = 0;
  let highScore = readHighScore();
  let multiplier = 1;
  let multiball = false;
  let multiballTimer = 0;
  let ballsLeft = 3;
  let gameOver = false;
  let tilt: TiltState = createTiltState();
  let tilted = false;
  let tiltTimer = 0;
  let tiltApplied = false;
  let spawnTimer = 0;
  let pendingSpawn = false;
  let searchCount = 0;
  let shake = 0;
  const accumulator = { value: 0 };

  const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const addShake = (amount: number) => {
    if (prefersReducedMotion()) return;
    shake = Math.min(8, shake + amount);
  };
  let lastMessage = '';
  let lastSearch: { x: number; y: number } | null = null;
  let plungerBall: Matter.Body | null = null;
  let lastMultiballDisplay = -1;
  let lastTiltDisplay = -1;

  const setMessage = (message: string) => {
    lastMessage = message;
    setters.setLastMessage(message);
  };

  const pushLanes = () => setters.setLanes(lanes.map((lane) => ({ ...lane })));
  const pushBumpers = () => setters.setBumpers(BUMPERS.map((bumper) => ({
    id: bumper.id,
    hits: bumperHits.get(bumper.id) ?? 0,
  })));

  const spawnParticles = (x: number, y: number, col: string, count = 14) => {
    if (prefersReducedMotion()) return;
    for (let index = 0; index < count; index += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.6 + Math.random() * 3.6;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 28 + Math.random() * 24,
        max: 36,
        col,
        size: 1.6 + Math.random() * 2.1,
      });
    }
    if (particles.length > 560) particles.splice(0, particles.length - 560);
  };

  const addScore = (base: number, x?: number, y?: number, col = '#ffe27a') => {
    const total = scoreWithMultiplier(base, multiplier, multiball);
    score += total;
    setters.setScore(score);
    if (x !== undefined && y !== undefined) {
      floats.push({
        x,
        y,
        vy: -0.9,
        life: 66,
        value: `+${total.toLocaleString('fr-FR')}`,
        col,
      });
    }
  };

  const saveHighScore = () => {
    if (score <= highScore) return;
    highScore = score;
    writeHighScore(score);
    setters.setHighScore(score);
  };

  const removeBall = (ball: Matter.Body) => {
    Matter.World.remove(world.world, ball);
    const index = balls.indexOf(ball);
    if (index >= 0) balls.splice(index, 1);
    tracks.delete(ball);
    if (plungerBall === ball) plungerBall = null;
    setters.setBallInPlay(balls.length);
  };

  const spawnBall = (x: number, y: number): Matter.Body => {
    const ball = createBall(x, y);
    Matter.World.add(world.world, ball);
    balls.push(ball);
    tracks.set(ball, { state: { stillFor: 0, searchedAt: null }, last: { x, y }, window: 0, apex: 0.6 });
    setters.setBallInPlay(balls.length);
    if (x > PLUNGER.left && x < PLUNGER.right && y > PLUNGER.top) {
      plungerBall = ball;
    }
    return ball;
  };

  const spawnNext = () => {
    tiltTimer = 0;
    tilt = createTiltState();
    tilted = false;
    tiltApplied = false;
    setters.setTilted(false);
    setters.setTiltLevel(0);
    const ball = spawnBall(PLUNGER.spawnX, PLUNGER.spawnY);
    plungerBall = ball;
    setMessage('BILLE PRÊTE • TIREZ LE PLONGEUR');
  };

  const applyTilt = () => {
    for (const ball of [...balls]) removeBall(ball);
    multiplier = nextMultiplier(multiplier, -1);
    setters.setMultiplier(multiplier);
    if (multiball) {
      multiball = false;
      setters.setMultiball(false);
      setters.setMultiballTime(0);
    }
    ballsLeft -= 1;
    setters.setBallsLeft(ballsLeft);
    if (ballsLeft <= 0) {
      gameOver = true;
      setters.setGameOver(true);
      setMessage('TILT • PARTIE TERMINÉE');
      saveHighScore();
    } else {
      pendingSpawn = true;
      spawnTimer = 0.9;
      setMessage('TILT • BILLE PERDUE');
    }
  };

  const onDrain = (ball: Matter.Body) => {
    removeBall(ball);
    spawnParticles(ball.position.x, TABLE.height - 36, '#ff8c7a', 16);
    audio.beep(240, 0.22, 'sawtooth', 0.13, 110);
    if (balls.length > 0) return;
    if (tilted) return;
    multiplier = nextMultiplier(multiplier, -1);
    setters.setMultiplier(multiplier);
    if (multiball) {
      multiball = false;
      setters.setMultiball(false);
      setters.setMultiballTime(0);
    }
    ballsLeft -= 1;
    setters.setBallsLeft(ballsLeft);
    if (ballsLeft <= 0) {
      gameOver = true;
      setters.setGameOver(true);
      setMessage('PARTIE TERMINÉE • APPUYEZ SUR N');
      saveHighScore();
    } else {
      pendingSpawn = true;
      spawnTimer = 0.8;
      setMessage('BILLE PERDUE • ESPACE POUR LANCER');
    }
  };

  const startMultiball = () => {
    if (multiball) return;
    multiball = true;
    multiballTimer = 22;
    setters.setMultiball(true);
    setters.setMultiballTime(22);
    lastMultiballDisplay = 22;
    setMessage('★ MULTIBOULE ★');
    spawnBall(230 + (Math.random() - 0.5) * 18, 132);
    spawnBall(230 + (Math.random() - 0.5) * 18, 132);
    bumperHits.clear();
    BUMPERS.forEach((bumper) => bumperHits.set(bumper.id, 0));
    pushBumpers();
    setters.setJackpotCount(0);
    spawnParticles(230, 250, '#ffd9ff', 52);
    addShake(12);
    audio.beep(440, 0.22, 'square', 0.21);
    window.setTimeout(() => audio.beep(660, 0.2, 'square', 0.19), 140);
    window.setTimeout(() => audio.beep(880, 0.33, 'square', 0.19), 278);
  };

  const launch = (power: number) => {
    let ball = plungerBall;
    if (!ball) {
      ball = balls.find((candidate) => candidate.position.x > PLUNGER.left && candidate.position.y > PLUNGER.top + 40) ?? null;
      if (ball) plungerBall = ball;
    }
    if (!ball) return;
    const normalized = Math.max(0, Math.min(1, power));
    const speed = 18 + normalized * 6;
    Matter.Body.setPosition(ball, { x: ball.position.x, y: ball.position.y - 6 });
    Matter.Body.setVelocity(ball, { x: -0.2, y: -speed });
    Matter.Body.setAngularVelocity(ball, 0);
    plungerBall = null;
    audio.beep(200, 0.22, 'sawtooth', 0.18, 620);
    setMessage('BILLE EN JEU !');
  };

  const setPlunger = (held: boolean) => {
    if (held) {
      plunger.held = true;
      audio.resume();
      return;
    }
    if (!plunger.held) return;
    const power = plunger.charge;
    plunger.held = false;
    plunger.charge = 0;
    launch(Math.max(0.3, power));
  };

  const setFlipper = (side: FlipperSide, up: boolean) => {
    if (up && !keys[side]) audio.beep(side === 'left' ? 520 : 570, 0.035, 'square', 0.07);
    keys[side] = up;
  };

  const nudge = (direction: 'left' | 'right' | 'up') => {
    if (balls.length === 0 || pendingSpawn || gameOver) return;
    const result = addNudge(tilt, performance.now());
    if (!result.accepted) return;
    tilt = result.state;
    setters.setTiltLevel(tilt.level);
    nudgeBalls(balls, direction);
    addShake(3.5);
    audio.beep(120, 0.08, 'sawtooth', 0.18, 80);
    if (result.warning) setMessage('ATTENTION TILT');
    if (result.tilted) {
      tilted = true;
      setters.setTilted(true);
      setMessage('TILT');
      tiltTimer = 1.2;
      tiltApplied = false;
      keys.left = false;
      keys.right = false;
    }
  };

  const reset = () => {
    for (const ball of [...balls]) {
      Matter.World.remove(world.world, ball);
    }
    balls.length = 0;
    tracks.clear();
    targetTimers.clear();
    particles.length = 0;
    floats.length = 0;
    for (const lane of lanes) lane.lit = false;
    for (const lane of world.lanes) (lane as Matter.Body & { lit?: boolean }).lit = false;
    for (const body of [...world.bumpers, ...world.slings]) {
      (body as Matter.Body & { flash?: number }).flash = 0;
    }
    for (const target of world.targets) {
      (target as Matter.Body & { dropHit?: number }).dropHit = 0;
      target.collisionFilter.mask = 0xFFFFFFFF;
    }
    bumperHits.clear();
    BUMPERS.forEach((bumper) => bumperHits.set(bumper.id, 0));
    score = 0;
    multiplier = 1;
    multiball = false;
    multiballTimer = 0;
    ballsLeft = 3;
    gameOver = false;
    tilt = createTiltState();
    tilted = false;
    tiltTimer = 0;
    tiltApplied = false;
    spawnTimer = 0;
    pendingSpawn = false;
    searchCount = 0;
    accumulator.value = 0;
    lastSearch = null;
    shake = 0;
    keys.left = false;
    keys.right = false;
    plungerBall = null;
    plunger.held = false;
    plunger.charge = 0;
    lastMultiballDisplay = -1;
    lastTiltDisplay = -1;
    setters.setScore(0);
    setters.setBallsLeft(3);
    setters.setBallInPlay(0);
    setters.setMultiplier(1);
    setters.setMultiball(false);
    setters.setMultiballTime(0);
    setters.setJackpotCount(0);
    setters.setGameOver(false);
    setters.setStarted(true);
    setters.setTiltLevel(0);
    setters.setTilted(false);
    setters.setSearchCount(0);
    lastMessage = '';
    setters.setLastMessage('');
    pushLanes();
    pushBumpers();
  };

  const startGame = () => {
    reset();
    const ball = spawnBall(PLUNGER.spawnX, PLUNGER.spawnY);
    plungerBall = ball;
    setMessage('TIREZ LE PLONGEUR • ESPACE');
    audio.resume();
  };

  const handleBumper = (body: Matter.Body, ball: Matter.Body) => {
    const id = body.label.slice('bumper:'.length);
    const hits = (bumperHits.get(id) ?? 0) + 1;
    bumperHits.set(id, hits);
    pushBumpers();
    (body as Matter.Body & { flash?: number }).flash = 20;
    addScore(scoreBumper(multiball), body.position.x, body.position.y - 34);
    spawnParticles(body.position.x, body.position.y, '#ffe37a', 13);
    addShake(1.9);
    audio.beep(670 + Math.random() * 120, 0.087, 'square', 0.13);
    audio.beep(1020, 0.055, 'triangle', 0.07);
    const dx = ball.position.x - body.position.x;
    const dy = ball.position.y - body.position.y;
    const length = Math.max(0.001, Math.hypot(dx, dy));
    Matter.Body.setVelocity(ball, {
      x: ball.velocity.x + (dx / length) * 0.08,
      y: ball.velocity.y + (dy / length) * 0.08,
    });
    const totalHits = [...bumperHits.values()].reduce((sum, value) => sum + value, 0);
    setters.setJackpotCount(totalHits);
    if (!multiball && totalHits >= 22) startMultiball();
  };

  const handleLane = (body: Matter.Body) => {
    const id = body.label.slice('lane:'.length) as 'l' | 'c' | 'r';
    const lane = lanes.find((candidate) => candidate.id === id);
    if (!lane || lane.lit) return;
    lane.lit = true;
    (body as Matter.Body & { lit?: boolean }).lit = true;
    pushLanes();
    addScore(950, body.position.x, body.position.y + 28, '#7fefff');
    audio.beep(540 + (id === 'l' ? 0 : id === 'c' ? 140 : 260), 0.125, 'sawtooth', 0.105);
    spawnParticles(body.position.x, body.position.y, '#7ef5ff', 10);
    if (lanes.every((candidate) => candidate.lit)) {
      lanes.forEach((candidate) => { candidate.lit = false; });
      for (const laneBody of world.lanes) (laneBody as Matter.Body & { lit?: boolean }).lit = false;
      multiplier = nextMultiplier(multiplier, 1);
      setters.setMultiplier(multiplier);
      addScore(7400, TABLE.width / 2, 210, '#ff7adf');
      spawnParticles(TABLE.width / 2, 200, '#ffa9ee', 34);
      setMessage('MULTIPLICATEUR +1 !');
      audio.beep(480, 0.12, 'square', 0.17);
      window.setTimeout(() => audio.beep(660, 0.12, 'square', 0.15), 90);
      window.setTimeout(() => audio.beep(900, 0.2, 'square', 0.15), 175);
      addShake(6.5);
      pushLanes();
    }
  };

  const handleTarget = (body: Matter.Body) => {
    const target = body as Matter.Body & { dropHit?: number };
    if ((target.dropHit ?? 0) > 0) return;
    target.dropHit = 1;
    target.collisionFilter.mask = 0;
    targetTimers.set(body, 4.8);
    addScore(780, body.position.x + 24, body.position.y, '#b2ff88');
    spawnParticles(body.position.x, body.position.y, '#cfffad', 11);
    audio.beep(755, 0.08, 'triangle', 0.125);
    const downs = world.targets.filter((candidate) => ((candidate as Matter.Body & { dropHit?: number }).dropHit ?? 0) > 0).length;
    if (downs === world.targets.length) {
      for (const candidate of world.targets) {
        (candidate as Matter.Body & { dropHit?: number }).dropHit = 0;
        candidate.collisionFilter.mask = 0xFFFFFFFF;
      }
      targetTimers.clear();
      multiplier = nextMultiplier(multiplier, 1);
      setters.setMultiplier(multiplier);
      addScore(5200, 90, 295, '#7bffd9');
      setMessage('BANQUE DE CIBLES TERMINÉE !');
      audio.beep(880, 0.18, 'square', 0.18);
    }
  };

  const collisionHandler = (event: Matter.IEventCollision<Matter.Engine>) => {
    for (const pair of event.pairs) {
      const ball = pair.bodyA.label.startsWith('ball:')
        ? pair.bodyA
        : pair.bodyB.label.startsWith('ball:')
          ? pair.bodyB
          : null;
      if (!ball) continue;
      const other = ball === pair.bodyA ? pair.bodyB : pair.bodyA;
      const label = other.label;
      if (label.startsWith('bumper:')) handleBumper(other, ball);
      else if (label.startsWith('lane:')) handleLane(other);
      else if (label.startsWith('target:')) handleTarget(other);
      else if (label === 'orbit:left' || label === 'orbit:right') {
        addScore(1280, ball.position.x, ball.position.y, '#aabfff');
        audio.beep(840, 0.065, 'sawtooth', 0.105);
      } else if (label.startsWith('sling:')) {
        (other as Matter.Body & { flash?: number }).flash = 8;
        addScore(160, other.position.x, other.position.y - 18, '#ffb56b');
        spawnParticles(other.position.x, other.position.y, '#ffc88c', 7);
        audio.beep(310, 0.05, 'square', 0.1);
      } else if (label.startsWith('post:')) {
        audio.beep(210 + Math.random() * 60, 0.035, 'square', 0.073);
      }
    }
  };

  Matter.Events.on(world.engine, 'collisionStart', collisionHandler);

  const simulate = (dtMs: number) => {
    const dt = dtMs / 1000;

    for (const body of [...world.bumpers, ...world.slings]) {
      const item = body as Matter.Body & { flash?: number };
      if (item.flash) item.flash = Math.max(0, item.flash - dt * 60);
    }

    if (plunger.held) plunger.charge = Math.min(1, plunger.charge + dt * 1.8);

    if (tiltTimer > 0) {
      tiltTimer -= dt;
      if (tiltTimer <= 0 && !tiltApplied) {
        tiltApplied = true;
        applyTilt();
      }
    }

    if (pendingSpawn) {
      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        pendingSpawn = false;
        spawnNext();
      }
    }

    if (multiball) {
      multiballTimer -= dt;
      const display = Math.max(0, Math.ceil(multiballTimer));
      if (display !== lastMultiballDisplay) {
        lastMultiballDisplay = display;
        setters.setMultiballTime(display);
      }
      if (multiballTimer <= 0) {
        multiball = false;
        setters.setMultiball(false);
        setters.setMultiballTime(0);
        setMessage('FIN DU MULTIBOULE');
      }
    }

    tilt = decayTilt(tilt, dt);
    const tiltDisplay = Math.round(tilt.level * 10) / 10;
    if (tiltDisplay !== lastTiltDisplay) {
      lastTiltDisplay = tiltDisplay;
      setters.setTiltLevel(tiltDisplay);
    }

    for (const [target, timer] of [...targetTimers.entries()]) {
      const next = timer - dt;
      if (next <= 0) {
        (target as Matter.Body & { dropHit?: number }).dropHit = 0;
        target.collisionFilter.mask = 0xFFFFFFFF;
        targetTimers.delete(target);
      } else {
        targetTimers.set(target, next);
      }
    }

    driveFlipper(world.flippers.left, keys.left);
    driveFlipper(world.flippers.right, keys.right);

    for (const ball of balls) {
      const inLane = ball.position.x > PLUNGER.left && ball.position.x < PLUNGER.right + 4 && ball.position.y > 140;
      clampBallSpeed(ball, inLane ? 24 : 19);
      if (ball.position.x > 398 && ball.position.x < 424 && ball.position.y > 120 && ball.position.y < 225 && ball.velocity.x > 0) {
        Matter.Body.setPosition(ball, { x: 397, y: ball.position.y });
        Matter.Body.setVelocity(ball, { x: -Math.abs(ball.velocity.x) * 0.8, y: ball.velocity.y });
      }
      const track = tracks.get(ball);
      if (track) {
        track.apex = Math.max(0, track.apex - dt);
        if (track.apex === 0 && Math.hypot(ball.velocity.x, ball.velocity.y) < 0.3) {
          for (const bumper of world.bumpers) {
            if (
              ball.position.y < bumper.position.y - 4
              && Math.hypot(ball.position.x - bumper.position.x, ball.position.y - bumper.position.y) < 50
            ) {
              Matter.Body.setVelocity(ball, {
                x: ball.velocity.x + (Math.random() < 0.5 ? -0.9 : 0.9),
                y: ball.velocity.y + 0.2,
              });
              track.apex = 0.6;
              break;
            }
          }
        }
        if (track.apex === 0 && Math.hypot(ball.velocity.x, ball.velocity.y) < 0.4) {
          for (const sling of world.slings) {
            if (Math.hypot(ball.position.x - sling.position.x, ball.position.y - sling.position.y) < 55) {
              const angle = Math.random() * Math.PI * 2;
              Matter.Body.setVelocity(ball, {
                x: ball.velocity.x + Math.cos(angle) * 1.2,
                y: ball.velocity.y + Math.sin(angle) * 1.2 - 0.3,
              });
              track.apex = 0.6;
              break;
            }
          }
        }
      }
    }

    stepWorld(world.engine, dtMs);

    for (const ball of [...balls]) {
      if (ball.position.y > TABLE.height + 12) {
        onDrain(ball);
      }
    }

    for (const ball of [...balls]) {
      const track = tracks.get(ball);
      if (!track) continue;
      track.window += dt;
      if (track.window < 2) continue;
      const moved = Math.hypot(ball.position.x - track.last.x, ball.position.y - track.last.y);
      const inLane = ball.position.x > PLUNGER.left && ball.position.x < PLUNGER.right + 4 && ball.position.y > 140;
      const canSearch = !inLane && !keys.left && !keys.right;
      const result = updateStuck(track.state, moved, track.window, canSearch);
      track.state = result.state;
      track.last = { x: ball.position.x, y: ball.position.y };
      track.window = 0;
      if (result.search) {
        searchCount += 1;
        lastSearch = { x: ball.position.x, y: ball.position.y };
        setters.setSearchCount(searchCount);
        setMessage('RECHERCHE DE BILLE');
        nudgeBalls([ball], Math.random() < 0.5 ? 'left' : 'right', 0.35);
        addShake(3);
      }
      if (result.replace) {
        const { x, y } = ball.position;
        removeBall(ball);
        const replacement = spawnBall(210, 140);
        Matter.Body.setVelocity(replacement, { x: 1.6, y: 0.4 });
        spawnParticles(x, y, '#9fdfff', 12);
        setMessage('BILLE REMPLACÉE');
      }
    }

    shake *= 0.9;
  };

  const advance = (dtMs: number) => {
    const steps = consumeSteps(accumulator, dtMs, STEP_MS, 5);
    for (let index = 0; index < steps; index += 1) simulate(STEP_MS);
  };

  const getState = (): DebugState => ({
    score,
    ballsLeft,
    ballInPlay: balls.length,
    multiplier,
    multiball,
    gameOver,
    tiltLevel: tilt.level,
    tilted,
    searchCount,
    shake,
    lastMessage,
    lastSearch,
    balls: balls.map((ball) => ({
      x: ball.position.x,
      y: ball.position.y,
      vx: ball.velocity.x,
      vy: ball.velocity.y,
      static: ball.isStatic,
      sleeping: ball.isSleeping,
    })),
    pivots: {
      left: flipperPivotPoint(world.flippers.left),
      right: flipperPivotPoint(world.flippers.right),
    },
    tips: {
      left: flipperTipPoint(world.flippers.left),
      right: flipperTipPoint(world.flippers.right),
    },
  });

  const drain = () => {
    for (const ball of balls) Matter.Body.setPosition(ball, { x: 230, y: TABLE.height + 20 });
  };

  const freezeBall = (index: number, frozen: boolean) => {
    const ball = balls[index];
    if (!ball) return;
    Matter.Body.setStatic(ball, frozen);
    if (frozen) {
      Matter.Body.setVelocity(ball, { x: 0, y: 0 });
      Matter.Body.setAngularVelocity(ball, 0);
    }
  };

  const destroy = () => {
    Matter.Events.off(world.engine, 'collisionStart', collisionHandler);
    Matter.World.clear(world.world, false);
    Matter.Engine.clear(world.engine);
  };

  return {
    world,
    balls,
    particles,
    floats,
    lanes,
    reset,
    startGame,
    spawnBall,
    launch,
    setFlipper,
    setPlunger,
    nudge,
    advance,
    getState,
    freezeBall,
    drain,
    startMultiball,
    getShake: () => shake,
    getPlungerCharge: () => plunger.charge,
    isPlungerHeld: () => plunger.held,
    getTiltLevel: () => tilt.level,
    destroy,
  };
}

export function usePinball(): PinballApi {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const runtimeRef = useRef<Runtime | null>(null);
  const manualRef = useRef(false);
  const [debug, setDebug] = useState<StardustDebug | null>(null);

  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(() => readHighScore());
  const [ballsLeft, setBallsLeft] = useState(3);
  const [ballInPlay, setBallInPlay] = useState(0);
  const [multiplier, setMultiplier] = useState(1);
  const [multiball, setMultiball] = useState(false);
  const [multiballTime, setMultiballTime] = useState(0);
  const [jackpotCount, setJackpotCount] = useState(0);
  const [gameOver, setGameOver] = useState(false);
  const [started, setStarted] = useState(false);
  const [lastMessage, setLastMessage] = useState('APPUYEZ SUR DÉPART • ESPACE');
  const [tiltLevel, setTiltLevel] = useState(0);
  const [tilted, setTilted] = useState(false);
  const [searchCount, setSearchCount] = useState(0);
  const [lanes, setLanes] = useState<LaneView[]>(() => LANE_IDS.map((id) => ({ id, lit: false })));
  const [bumpers, setBumpers] = useState<BumperView[]>(() => BUMPERS.map((bumper) => ({ id: bumper.id, hits: 0 })));

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    manualRef.current = params.get('manual') === '1';
    const runtime = createRuntime({
      setScore,
      setHighScore,
      setBallsLeft,
      setBallInPlay,
      setMultiplier,
      setMultiball,
      setMultiballTime,
      setJackpotCount,
      setGameOver,
      setStarted,
      setLastMessage,
      setTiltLevel,
      setTilted,
      setSearchCount,
      setLanes,
      setBumpers,
    });
    runtimeRef.current = runtime;

    if (params.get('debug') === '1') {
      const api: StardustDebug = {
        getState: runtime.getState,
        spawnBall: (x, y) => { runtime.spawnBall(x, y); },
        step: (ms) => {
          let remaining = ms;
          while (remaining > 0) {
            const slice = Math.min(16, remaining);
            runtime.advance(slice);
            remaining -= slice;
          }
        },
        setFlipper: runtime.setFlipper,
        nudge: runtime.nudge,
        freezeBall: runtime.freezeBall,
        drain: runtime.drain,
        launch: runtime.launch,
        startMultiball: runtime.startMultiball,
        reset: runtime.reset,
      };
      window.__stardust = api;
      setDebug(api);
    }

    return () => {
      if (window.__stardust) delete window.__stardust;
      runtime.destroy();
      runtimeRef.current = null;
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;
    let raf = 0;
    let last = performance.now();
    let lastRender = 0;

    const frame = (now: number) => {
      const dt = Math.min(50, now - last);
      last = now;
      const runtime = runtimeRef.current;
      if (runtime) {
        if (!manualRef.current) runtime.advance(dt);
        if (now - lastRender >= 1000 / 60 - 1) {
          lastRender = now;
          const state: RenderState = {
            balls: runtime.balls,
            flippers: runtime.world.flippers,
            bumpers: runtime.world.bumpers,
            targets: runtime.world.targets,
            lanes: runtime.world.lanes,
            posts: runtime.world.posts,
            slings: runtime.world.slings,
            particles: runtime.particles,
            floats: runtime.floats,
            shake: runtime.getShake(),
            plungerCharge: runtime.getPlungerCharge(),
            plungerHeld: runtime.isPlungerHeld(),
            tiltLevel: runtime.getTiltLevel(),
            reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
          };
          renderTable(ctx, state);
        }
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  const startGame = useCallback(() => {
    runtimeRef.current?.startGame();
  }, []);

  const reset = useCallback(() => {
    runtimeRef.current?.reset();
  }, []);

  const nudge = useCallback((direction: 'left' | 'right' | 'up') => {
    runtimeRef.current?.nudge(direction);
  }, []);

  const setFlipper = useCallback((side: FlipperSide, up: boolean) => {
    runtimeRef.current?.setFlipper(side, up);
  }, []);

  const setPlunger = useCallback((held: boolean) => {
    runtimeRef.current?.setPlunger(held);
  }, []);

  const launch = useCallback((power: number) => {
    runtimeRef.current?.launch(power);
  }, []);

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if (['arrowleft', 'a', 'z', 'q'].includes(key)) {
        event.preventDefault();
        setFlipper('left', true);
      } else if (['arrowright', 'd'].includes(key)) {
        event.preventDefault();
        setFlipper('right', true);
      } else if ([' ', 'arrowdown', 'enter'].includes(key)) {
        event.preventDefault();
        if (!started) startGame();
        setPlunger(true);
      } else if (key === 'x') {
        nudge('left');
      } else if (key === 'c') {
        nudge('right');
      } else if (key === 'v') {
        nudge('up');
      } else if (key === 'n' && gameOver) {
        startGame();
      }
    };
    const up = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if (['arrowleft', 'a', 'z', 'q'].includes(key)) setFlipper('left', false);
      else if (['arrowright', 'd'].includes(key)) setFlipper('right', false);
      else if ([' ', 'arrowdown', 'enter'].includes(key)) {
        event.preventDefault();
        setPlunger(false);
      }
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [gameOver, started, startGame, setFlipper, setPlunger, nudge]);

  return {
    canvasRef,
    score,
    highScore,
    ballsLeft,
    ballInPlay,
    multiplier,
    multiball,
    multiballTime,
    jackpotCount,
    gameOver,
    started,
    lastMessage,
    tiltLevel,
    tiltWarnings: Math.min(3, Math.ceil(tiltLevel)),
    tilted,
    searchCount,
    lanes,
    bumpers,
    startGame,
    nudge,
    setFlipper,
    setPlunger,
    launch,
    reset,
    debug,
  };
}
