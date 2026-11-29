import { describe, expect, it } from 'vitest';
import {
  addNudge, createTiltState, decayTilt, nextMultiplier, scoreBumper, scoreWithMultiplier, updateStuck,
} from './rules';

describe('tilt', () => {
  it('avertit a la troisieme secousse et tilte a la quatrieme', () => {
    let state = createTiltState();
    const results = [0, 400, 800, 1200].map((now) => {
      const result = addNudge(state, now);
      state = result.state;
      return result;
    });
    expect(results.map((r) => r.accepted)).toEqual([true, true, true, true]);
    expect(results[2].warning).toBe(true);
    expect(results[3].tilted).toBe(true);
    expect(state.tilted).toBe(true);
  });

  it('ignore une secousse pendant le delai de garde', () => {
    let state = createTiltState();
    const first = addNudge(state, 0);
    state = first.state;
    const second = addNudge(state, 100);
    expect(second.accepted).toBe(false);
    expect(second.state.level).toBe(1);
  });

  it('redescend avec le temps', () => {
    let state = createTiltState();
    for (const now of [0, 400, 800]) state = addNudge(state, now).state;
    state = decayTilt(state, 10);
    expect(state.level).toBe(0);
  });
});

describe('score', () => {
  it('garde le bareme du code', () => {
    expect(scoreBumper(false)).toBe(500);
    expect(scoreBumper(true)).toBe(1850);
    expect(scoreWithMultiplier(1850, 1, true)).toBe(3423);
    expect(scoreWithMultiplier(500, 2, false)).toBe(1000);
  });

  it('borne le multiplicateur', () => {
    expect(nextMultiplier(1, 1)).toBe(2);
    expect(nextMultiplier(6, 1)).toBe(6);
    expect(nextMultiplier(1, -1)).toBe(1);
  });
});

describe('stuck', () => {
  it('recherche a 8 s et remplace a 16 s', () => {
    let state = { stillFor: 0, searchedAt: null as number | null };
    let search = false;
    let replace = false;
    for (let i = 0; i < 1600; i += 1) {
      const result = updateStuck(state, 1, 0.01, true);
      state = result.state;
      if (result.search) search = true;
      if (result.replace) replace = true;
    }
    expect(search).toBe(true);
    expect(replace).toBe(true);
  });

  it('ne compte pas une bille qui bouge ou un flipper tenu', () => {
    const moved = updateStuck({ stillFor: 0, searchedAt: null }, 10, 0.01, true);
    expect(moved.state.stillFor).toBe(0);
    const held = updateStuck({ stillFor: 0, searchedAt: null }, 1, 0.01, false);
    expect(held.state.stillFor).toBe(0);
  });
});
