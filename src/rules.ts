export const TILT = {
  warningAt: 3,
  tiltAt: 4,
  decayPerSecond: 0.35,
  cooldownMs: 300,
} as const;

export type TiltState = { level: number; lastNudgeAt: number; tilted: boolean };

export type StuckState = { stillFor: number; searchedAt: number | null };

export function createTiltState(): TiltState {
  return { level: 0, lastNudgeAt: -TILT.cooldownMs, tilted: false };
}

export function addNudge(
  state: TiltState,
  now: number,
): { state: TiltState; accepted: boolean; warning: boolean; tilted: boolean } {
  if (state.tilted) {
    return { state, accepted: false, warning: false, tilted: true };
  }
  if (now - state.lastNudgeAt < TILT.cooldownMs) {
    return { state, accepted: false, warning: false, tilted: false };
  }
  const level = Math.min(TILT.tiltAt, state.level + 1);
  const warning = level >= TILT.warningAt && level < TILT.tiltAt;
  const tilted = level >= TILT.tiltAt;
  return {
    state: { level, lastNudgeAt: now, tilted },
    accepted: true,
    warning,
    tilted,
  };
}

export function decayTilt(state: TiltState, dtSeconds: number): TiltState {
  const level = Math.max(0, state.level - TILT.decayPerSecond * dtSeconds);
  return { ...state, level };
}

export function scoreBumper(multiball: boolean): number {
  return multiball ? 1850 : 500;
}

export function scoreWithMultiplier(base: number, multiplier: number, multiball: boolean): number {
  return Math.round(base * multiplier * (multiball ? 1.85 : 1));
}

export function nextMultiplier(current: number, delta: number): number {
  return Math.max(1, Math.min(6, current + delta));
}

export function updateStuck(
  state: StuckState,
  movedPx: number,
  dtSeconds: number,
  canSearch: boolean,
): { state: StuckState; search: boolean; replace: boolean } {
  if (!canSearch || movedPx >= 3) {
    return { state: { stillFor: 0, searchedAt: null }, search: false, replace: false };
  }

  const stillFor = state.stillFor + dtSeconds;
  const tolerance = 0.001;

  if (state.searchedAt !== null && stillFor >= 16 - tolerance) {
    return { state: { stillFor: 0, searchedAt: null }, search: false, replace: true };
  }

  if (state.searchedAt === null && stillFor >= 8 - tolerance) {
    return { state: { stillFor, searchedAt: stillFor }, search: true, replace: false };
  }

  return {
    state: { stillFor, searchedAt: state.searchedAt },
    search: false,
    replace: false,
  };
}
