import { describe, expect, it } from 'vitest';
import { consumeSteps } from './timing';

describe('timing', () => {
  it('conserve le reste entre deux images', () => {
    const accumulator = { value: 0 };
    expect(consumeSteps(accumulator, 6.94, 1000 / 240)).toBe(1);
    expect(consumeSteps(accumulator, 6.94, 1000 / 240)).toBe(2);
    expect(accumulator.value).toBeGreaterThan(0);
    expect(accumulator.value).toBeLessThan(1000 / 240);
  });

  it('simule 100 pas sur 60 images a 144 Hz', () => {
    const accumulator = { value: 0 };
    let steps = 0;
    for (let index = 0; index < 60; index += 1) {
      steps += consumeSteps(accumulator, 1000 / 144, 1000 / 240);
    }
    expect(steps).toBeGreaterThanOrEqual(99);
    expect(steps).toBeLessThanOrEqual(100);
  });

  it('borne une image longue a cinq pas', () => {
    const accumulator = { value: 0 };
    expect(consumeSteps(accumulator, 500, 1000 / 240)).toBe(5);
    expect(accumulator.value).toBeLessThan(1000 / 240);
  });
});
