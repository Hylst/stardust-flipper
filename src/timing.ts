export type StepAccumulator = { value: number };

/**
 * Consomme un temps ecoule en pas fixes et conserve le reste pour l'appel
 * suivant. Sans ce reste, 144 Hz avance de 20 % et 165 Hz de 37 %.
 */
export function consumeSteps(
  accumulator: StepAccumulator,
  dtMs: number,
  stepMs: number,
  maxSteps = 5,
): number {
  accumulator.value = Math.min(
    accumulator.value + Math.max(0, dtMs),
    stepMs * maxSteps,
  );
  let steps = 0;
  while (accumulator.value + 1e-9 >= stepMs && steps < maxSteps) {
    accumulator.value -= stepMs;
    steps += 1;
  }
  return steps;
}
