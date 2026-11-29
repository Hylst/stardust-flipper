import { describe, expect, it } from 'vitest';
import { createWorld } from './physics';

describe('world', () => {
  it('construit tous les elements', () => {
    const world = createWorld();
    expect(world.bumpers).toHaveLength(3);
    expect(world.targets).toHaveLength(3);
    expect(world.lanes).toHaveLength(3);
    expect(world.orbits).toHaveLength(2);
    expect(world.drain).toBeDefined();
    expect(world.spring).toBeDefined();
    expect(world.gate).toBeDefined();
    expect(world.flippers.left.body).toBeDefined();
    expect(world.flippers.right.body).toBeDefined();
  });

  it('garde les corps statiques dans le cadre', () => {
    const world = createWorld();
    for (const body of world.engine.world.bodies) {
      if (!body.isStatic) continue;
      for (const vertex of body.vertices) {
        expect(vertex.x).toBeGreaterThanOrEqual(0);
        expect(vertex.x).toBeLessThanOrEqual(460);
        expect(vertex.y).toBeGreaterThanOrEqual(0);
        expect(vertex.y).toBeLessThanOrEqual(760);
      }
    }
  });

  it('laisse le couloir du plongeur libre', () => {
    const world = createWorld();
    const blockers = world.engine.world.bodies.filter((body) => {
      if (!body.isStatic || body.isSensor) return false;
      if (body.label === 'plungerSpring') return false;
      const bounds = body.bounds;
      return bounds.max.x > 416 && bounds.min.x < 446 && bounds.max.y > 190 && bounds.min.y < 690;
    });
    expect(blockers).toHaveLength(0);
  });
});
