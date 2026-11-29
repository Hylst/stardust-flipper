import { describe, expect, it } from 'vitest';
import {
  TABLE, PLAYFIELD, FLIPPERS, BUMPERS, TARGETS, LANES, POSTS, SLINGS, RAILS, SENSORS, DRAIN,
  flipperTip, segmentsFromPoints,
} from './table';

describe('table', () => {
  it('fixe les dimensions et la bille', () => {
    expect(TABLE.width).toBe(460);
    expect(TABLE.height).toBe(740);
    expect(TABLE.ballRadius).toBe(11.5);
    expect(PLAYFIELD).toEqual({ left: 32, right: 402, top: 52, bottom: 700 });
  });

  it('laisse 36 px entre les pointes au repos', () => {
    const left = flipperTip(FLIPPERS.left, FLIPPERS.left.restAngle);
    const right = flipperTip(FLIPPERS.right, FLIPPERS.right.restAngle);
    expect(left.x).toBeCloseTo(211.8, 0);
    expect(right.x).toBeCloseTo(248.2, 0);
    expect(right.x - left.x).toBeGreaterThanOrEqual(34);
    expect(right.x - left.x).toBeLessThanOrEqual(38);
  });

  it('compte les elements', () => {
    expect(BUMPERS).toHaveLength(3);
    expect(TARGETS).toHaveLength(3);
    expect(LANES).toHaveLength(3);
    expect(POSTS).toHaveLength(2);
    expect(SLINGS).toHaveLength(2);
    expect(SENSORS).toHaveLength(5);
    expect(DRAIN.y).toBe(748);
  });

  it('garde les rails dans le plateau', () => {
    for (const segment of RAILS) {
      for (const point of [segment.a, segment.b]) {
        expect(point.x).toBeGreaterThanOrEqual(0);
        expect(point.x).toBeLessThanOrEqual(TABLE.width);
        expect(point.y).toBeGreaterThanOrEqual(0);
        expect(point.y).toBeLessThanOrEqual(TABLE.height);
      }
    }
    for (const segment of RAILS.filter((item) => item.label.startsWith('arch'))) {
      expect(Math.hypot(segment.b.x - segment.a.x, segment.b.y - segment.a.y)).toBeLessThanOrEqual(60);
    }
  });

  it('decoupe une polyligne en segments', () => {
    const segments = segmentsFromPoints([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }], 'test', 8);
    expect(segments).toHaveLength(2);
    expect(segments[0].a).toEqual({ x: 0, y: 0 });
    expect(segments[1].b).toEqual({ x: 10, y: 10 });
  });
});
