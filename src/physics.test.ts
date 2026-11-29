import Matter from 'matter-js';
import { describe, expect, it } from 'vitest';
import { FLIPPERS } from './table';
import {
  createEngine, createFlipper, driveFlipper, flipperPivotPoint, flipperTipPoint, clampBallSpeed,
} from './physics';

describe('flipper', () => {
  it('tourne autour du pivot', () => {
    const engine = createEngine();
    engine.gravity.y = 0;
    const flipper = createFlipper(FLIPPERS.left);
    Matter.World.add(engine.world, [flipper.body, flipper.constraint]);
    const pivotBefore = flipperPivotPoint(flipper);
    const tipBefore = flipperTipPoint(flipper);
    for (let i = 0; i < 120; i += 1) {
      driveFlipper(flipper, true);
      Matter.Engine.update(engine, 1000 / 240);
    }
    const pivotAfter = flipperPivotPoint(flipper);
    const tipAfter = flipperTipPoint(flipper);
    expect(Math.hypot(pivotAfter.x - pivotBefore.x, pivotAfter.y - pivotBefore.y)).toBeLessThan(1);
    expect(Math.hypot(tipAfter.x - tipBefore.x, tipAfter.y - tipBefore.y)).toBeGreaterThanOrEqual(95);
    Matter.Engine.clear(engine);
  });

  it('propulse une bille vers le haut et le centre', () => {
    const engine = createEngine();
    engine.gravity.y = 0;
    const flipper = createFlipper(FLIPPERS.left);
    const ball = Matter.Bodies.circle(195, 658, 11.5, { label: 'ball' });
    Matter.World.add(engine.world, [flipper.body, flipper.constraint, ball]);
    for (let i = 0; i < 30; i += 1) Matter.Engine.update(engine, 1000 / 240);
    for (let i = 0; i < 120; i += 1) {
      driveFlipper(flipper, true);
      Matter.Engine.update(engine, 1000 / 240);
    }
    expect(ball.velocity.y).toBeLessThan(-1);
    expect(ball.velocity.x).toBeGreaterThan(0);
    Matter.Engine.clear(engine);
  });
});

describe('bille', () => {
  it('borne la vitesse', () => {
    const ball = Matter.Bodies.circle(0, 0, 11.5, { label: 'ball' });
    Matter.Body.setVelocity(ball, { x: 100, y: 0 });
    clampBallSpeed(ball, 19);
    expect(Math.hypot(ball.velocity.x, ball.velocity.y)).toBeLessThanOrEqual(19.001);
  });
});
