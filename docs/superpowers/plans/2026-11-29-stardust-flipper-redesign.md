# Refonte du plateau de Flipper Stardust '87, plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remplacer le plateau et la physique du flipper par une table lisible, des flippers de 100 px à pivot réel, un tilt et une recherche de bille, sans changer le format de publication.

**Architecture:** Le jeu reste React 19, Matter.js et Canvas 2D, avec un build Vite en un seul fichier. La géométrie devient une source unique dans `src/table.ts`, la physique dans `src/physics.ts`, les règles pures dans `src/rules.ts`, le rendu dans `src/render.ts` et la boucle de jeu dans `src/usePinball.ts`. Une API de debug `?debug=1&manual=1` permet au garde-fou `deploy/check-flipper.mjs` de simuler 200 billes et de vérifier le pivot, la frappe, le tilt et la recherche de bille.

**Tech Stack:** React 19, TypeScript, Vite 7, Matter.js 0.20, Canvas 2D, Tailwind CSS 4, Vitest.

**Spec:** `docs/superpowers/specs/2026-11-29-stardust-flipper-redesign-design.md`

## Global Constraints

- Langue française, pas de tiret cadratin, pas d'emoji décoratif.
- Polices locales, aucune requête externe au runtime, build en un seul fichier, base `/stardust-flipper/`.
- La clé `localStorage` `pin87_hs` est conservée.
- Barème conservé : bumper 500 hors multiboule, 1 850 pendant, facteur 1,85, voie 950, cible 780, orbite 1 280, slingshot 160, banque 5 200, trois voies 7 400, multiplicateur de 1 à 6.
- Tilt : +1 par secousse, avertissement à 3,0, tilt à 4,0, décroissance 0,35 par seconde, délai de garde 300 ms.
- Bille immobile : moins de 3 px de déplacement sur 2 s. Recherche à 8 s, remplacement à 16 s.
- Physique : quatre sous-pas de 1/240 s par image, vitesse maximale 19 px par sous-pas, murs de 10 px.
- Flippers : 100 x 20 px, pivots (125, 638) et (335, 638), repos visuel plus ou moins 0,52 rad, haut plus ou moins 0,58 rad, drain central de 36 px.
- La page reste une des 78 cartes, 77 jeux et 79 URL du sitemap.
- Tous les garde-fous games restent verts.

## Review Focus

- Une bille dans le couloir du plongeur ne doit jamais déclencher la recherche, et `reset()` ne doit pas créer de bille en double. Test dans la tâche 5.
- Une bille tenue sur un flipper maintenu ne doit pas déclencher la recherche. Test dans la tâche 5.
- En multiboule, une seule bille coincée doit recevoir l'impulsion de recherche, pas les trois. Test dans la tâche 5.
- Un tilt pendant le multiboule doit retirer les trois billes, coûter une bille et laisser la partie continuer. Test dans la tâche 5.
- Le mouvement réduit doit supprimer la secousse du cabinet, et la barre mobile ne doit pas déborder en 390 x 844. Test dans la tâche 6.

---

### Task 1: Socle de tests et géométrie de la table

**Files:**
- Modify: `package.json`
- Create: `src/table.ts`
- Create: `src/table.test.ts`

**Interfaces:**
- Consumes: rien.
- Produces: `TABLE`, `PLAYFIELD`, `PLUNGER`, `FLIPPERS`, `BUMPERS`, `TARGETS`, `LANES`, `POSTS`, `SLINGS`, `RAILS`, `SENSORS`, `DRAIN`, `flipperTip`, `segmentsFromPoints`, `arcPoints`, `rotatePoint`, et les types `Point`, `Segment`, `FlipperSide`, `FlipperDef`, `BumperDef`, `TargetDef`, `LaneDef`, `PostDef`, `SlingDef`, `SensorDef`.

- [ ] **Step 1: Ajouter Vitest et le script de test**

Run: `npm install -D vitest`

Ajouter dans `package.json` : `"test": "vitest run"`, `"test:watch": "vitest"`.

- [ ] **Step 2: Écrire les tests de géométrie**

Créer `src/table.test.ts` avec les assertions suivantes.

```ts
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
```

- [ ] **Step 3: Lancer les tests pour voir échouer**

Run: `npm test -- src/table.test.ts`

Expected: FAIL, `Cannot find module './table'`.

- [ ] **Step 4: Implémenter `src/table.ts`**

Créer les types et les constantes de la spécification. Points d'attention :

- `FLIPPERS.left` : pivot `{ x: 125, y: 638 }`, `length: 100`, `height: 20`, `restAngle: 0.52`, `upAngle: -0.58`.
- `FLIPPERS.right` : pivot `{ x: 335, y: 638 }`, `restAngle: Math.PI - 0.52`, `upAngle: Math.PI + 0.58`. L'angle est celui de l'axe local du corps, de la base vers la pointe.
- `flipperTip(def, angle = def.restAngle)` retourne `pivot + length * (cos angle, sin angle)`.
- `RAILS` contient les murs latéraux, l'arche en 16 segments, les guides d'orbite, les guides d'inlane, le mur arrière des cibles, la rampe sous les cibles et les parois du couloir du plongeur.
- `SENSORS` contient les trois voies et les deux orbites. `DRAIN` est séparé, de `x = 32` à `x = 406`, à `y = 748`.
- `SLINGS` contient les triangles `(70,592)-(168,566)-(120,520)` et `(390,592)-(292,566)-(340,520)`.
- `TARGETS` : `x = 104`, `y = 185, 225, 265`, `width: 18`, `height: 30`.
- `BUMPERS` : `(230,255)`, `(170,345)`, `(290,345)`, rayon 24.
- `LANES` : `(150,158)`, `(230,158)`, `(310,158)`, 38 x 14.
- `POSTS` : `(168,560)` et `(292,560)`, rayon 6.

- [ ] **Step 5: Relancer les tests**

Run: `npm test -- src/table.test.ts`

Expected: PASS, 5 tests.

- [ ] **Step 6: Commit**

```bash
git add package.json package-lock.json src/table.ts src/table.test.ts
git commit -m "Ajoute la geometrie unique du nouveau plateau"
```

---

### Task 2: Règles pures, tilt, score et immobilité

**Files:**
- Create: `src/rules.ts`
- Create: `src/rules.test.ts`

**Interfaces:**
- Consumes: rien.
- Produces: `TILT`, `TiltState`, `createTiltState`, `addNudge`, `decayTilt`, `scoreBumper`, `scoreWithMultiplier`, `nextMultiplier`, `StuckState`, `updateStuck`.

- [ ] **Step 1: Écrire les tests des règles**

Créer `src/rules.test.ts`.

```ts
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
```

- [ ] **Step 2: Lancer les tests pour voir échouer**

Run: `npm test -- src/rules.test.ts`

Expected: FAIL, `Cannot find module './rules'`.

- [ ] **Step 3: Implémenter `src/rules.ts`**

Signature exacte :

```ts
export const TILT = { warningAt: 3, tiltAt: 4, decayPerSecond: 0.35, cooldownMs: 300 } as const;
export type TiltState = { level: number; lastNudgeAt: number; tilted: boolean };
export function createTiltState(): TiltState;
export function addNudge(state: TiltState, now: number): { state: TiltState; accepted: boolean; warning: boolean; tilted: boolean };
export function decayTilt(state: TiltState, dtSeconds: number): TiltState;
export function scoreBumper(multiball: boolean): number;
export function scoreWithMultiplier(base: number, multiplier: number, multiball: boolean): number;
export function nextMultiplier(current: number, delta: number): number;
export type StuckState = { stillFor: number; searchedAt: number | null };
export function updateStuck(state: StuckState, movedPx: number, dtSeconds: number, canSearch: boolean): { state: StuckState; search: boolean; replace: boolean };
```

Règles : `addNudge` refuse une secousse si `now - lastNudgeAt < cooldownMs`; sinon il ajoute 1,0, borne à 4,0, met `warning` à vrai si le niveau atteint 3,0 et `tilted` à vrai si le niveau atteint 4,0. `decayTilt` retire `0,35 * dtSeconds`, sans descendre sous 0. `updateStuck` remet `stillFor` à 0 si `movedPx >= 3` ou `canSearch === false`; sinon il accumule et renvoie `search` au premier passage à 8 s, `replace` au premier passage à 16 s après une recherche.

- [ ] **Step 4: Relancer les tests**

Run: `npm test -- src/rules.test.ts`

Expected: PASS, 7 tests.

- [ ] **Step 5: Commit**

```bash
git add src/rules.ts src/rules.test.ts
git commit -m "Ajoute les regles de tilt, de score et d'immobilite"
```

---

### Task 3: Physique du flipper et de la bille

**Files:**
- Create: `src/physics.ts`
- Create: `src/physics.test.ts`

**Interfaces:**
- Consumes: `TABLE`, `FLIPPERS`, `FlipperDef`, `FlipperSide`, `Point` depuis `src/table.ts`.
- Produces: `createEngine`, `createFlipper`, `createBall`, `stepWorld`, `driveFlipper`, `flipperPivotPoint`, `flipperTipPoint`, `clampBallSpeed`, `nudgeBalls`, `FlipperBody`, `World`.

- [ ] **Step 1: Écrire les tests du pivot et de la frappe**

Créer `src/physics.test.ts`.

```ts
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
```

- [ ] **Step 2: Lancer les tests pour voir échouer**

Run: `npm test -- src/physics.test.ts`

Expected: FAIL, `Cannot find module './physics'`.

- [ ] **Step 3: Implémenter le socle de `src/physics.ts`**

Signature exacte :

```ts
export type FlipperBody = { body: Matter.Body; constraint: Matter.Constraint; def: FlipperDef };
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
export function createEngine(): Matter.Engine;
export function createFlipper(def: FlipperDef): FlipperBody;
export function createBall(x: number, y: number): Matter.Body;
export function stepWorld(engine: Matter.Engine, deltaMs: number): void;
export function driveFlipper(flipper: FlipperBody, up: boolean): void;
export function flipperPivotPoint(flipper: FlipperBody): Matter.Vector;
export function flipperTipPoint(flipper: FlipperBody): Matter.Vector;
export function clampBallSpeed(ball: Matter.Body, maxStep: number): void;
export function nudgeBalls(balls: Matter.Body[], direction: 'left' | 'right' | 'up'): void;
```

Points d'attention :

- `createEngine` fixe `positionIterations = 12`, `velocityIterations = 10`, `constraintIterations = 4`.
- `createFlipper` crée un trapèze de `length` x `height`, place son centre à `pivot + (length / 2) * (cos angle, sin angle)`, met l'angle du corps à `restAngle`, puis crée une contrainte `pointA: { x: -length / 2, y: 0 }`, `pointB: pivot`, `length: 0`, `stiffness: 1`.
- `driveFlipper` calcule l'écart d'angle normalisé entre l'angle cible et l'angle courant, puis fixe `angularVelocity` pour parcourir 1,1 rad en 40 à 80 ms à 240 Hz, borné à 0,12 rad par sous-pas. La valeur exacte se calibre avec le test de pivot : la pointe doit parcourir au moins 95 px en 0,5 s.
- `clampBallSpeed` normalise la vitesse si elle dépasse `maxStep`.
- `nudgeBalls` ajoute une impulsion de 4,5 px par sous-pas horizontalement et 1,2 verticalement.

- [ ] **Step 4: Relancer les tests**

Run: `npm test -- src/physics.test.ts`

Expected: PASS, 3 tests.

- [ ] **Step 5: Commit**

```bash
git add src/physics.ts src/physics.test.ts
git commit -m "Ajoute la physique du flipper a pivot reel"
```

---

### Task 4: Construction de la table complete

**Files:**
- Modify: `src/physics.ts`
- Create: `src/world.test.ts`

**Interfaces:**
- Consumes: `RAILS`, `SLINGS`, `BUMPERS`, `TARGETS`, `LANES`, `POSTS`, `SENSORS`, `DRAIN`, `PLUNGER` depuis `src/table.ts`.
- Produces: `createWorld(): World`.

- [ ] **Step 1: Écrire les tests de la table**

Créer `src/world.test.ts`.

```ts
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
      return bounds.max.x > 416 && bounds.min.x < 446 && bounds.max.y > 110 && bounds.min.y < 690;
    });
    expect(blockers).toHaveLength(0);
  });
});
```

- [ ] **Step 2: Lancer les tests pour voir échouer**

Run: `npm test -- src/world.test.ts`

Expected: FAIL, `createWorld is not a function`.

- [ ] **Step 3: Implémenter `createWorld`**

Construire les corps statiques depuis `RAILS` et `SLINGS`, les bumpers, les cibles, les capteurs de voies et d'orbites, les poteaux, le drain, le ressort et le clapet. Chaque corps reçoit un `label` stable : `rail:<label>`, `sling:left`, `sling:right`, `bumper:b1`, `target:t1`, `lane:l`, `orbit:left`, `post:1`, `drain`, `plungerSpring`, `plungerGate`.

Le clapet du plongeur est un capteur à `(410, 150)` de 24 x 40 px. La logique de non-retour est dans la tâche 5 : si une bille est dans la zone et que `velocity.x > 0`, elle est repoussée à `x = 399` avec `velocity.x = -abs(velocity.x) * 0.8`.

- [ ] **Step 4: Relancer les tests**

Run: `npm test -- src/world.test.ts`

Expected: PASS, 3 tests.

- [ ] **Step 5: Commit**

```bash
git add src/physics.ts src/world.test.ts
git commit -m "Construit la table complete du nouveau plateau"
```

---

### Task 5: Boucle de jeu, API de debug et garde-fou navigateur

**Files:**
- Create: `src/audio.ts`
- Create: `src/debug.ts`
- Create: `src/usePinball.ts`
- Create: `src/render.ts` (rendu de base)
- Modify: `src/App.tsx`
- Create: `D:\0CODE\hylst.fr.platforms\games.hylst.fr\deploy\check-flipper.mjs`

**Interfaces:**
- Consumes: `createWorld`, `createBall`, `stepWorld`, `driveFlipper`, `flipperPivotPoint`, `flipperTipPoint`, `clampBallSpeed`, `nudgeBalls`, `updateStuck`, `addNudge`, `decayTilt`, `scoreBumper`, `scoreWithMultiplier`, `nextMultiplier`.
- Produces: `usePinball(): PinballApi`, `StardustDebug`, `createDebugApi`.

Définir dans `src/debug.ts` :

```ts
export type DebugState = {
  score: number;
  ballsLeft: number;
  ballInPlay: number;
  multiplier: number;
  multiball: boolean;
  gameOver: boolean;
  tiltLevel: number;
  tilted: boolean;
  searchCount: number;
  shake: number;
  lastMessage: string;
  balls: Array<{ x: number; y: number; vx: number; vy: number }>;
  pivots: { left: { x: number; y: number }; right: { x: number; y: number } };
  tips: { left: { x: number; y: number }; right: { x: number; y: number } };
};
export type StardustDebug = {
  getState(): DebugState;
  spawnBall(x: number, y: number): void;
  step(ms: number): void;
  setFlipper(side: 'left' | 'right', up: boolean): void;
  nudge(direction: 'left' | 'right' | 'up'): void;
  freezeBall(index: number, frozen: boolean): void;
  launch(power: number): void;
  startMultiball(): void;
  reset(): void;
};
export function createDebugApi(api: StardustDebug): StardustDebug;
```

- [ ] **Step 1: Écrire `check-flipper.mjs` avant l'implémentation**

Créer le script dans le dépôt games, en copiant la structure CDP de `check-game-interactions.mjs` (Chrome headless, `Runtime.evaluate`, collecte des erreurs console, réseau et requêtes externes). Il accepte `--url`, `--chrome`, `--json` et `--count` (200 par défaut).

Les contrôles, dans l'ordre :

1. **Pluie** : `reset()`, puis 200 fois `spawnBall(x aléatoire entre 80 et 380, y aléatoire entre 90 et 130)`, `step(16)` jusqu'au drain ou 20 s. Échec si une bille reste immobile plus de 2 s (déplacement inférieur à 3 px) ou n'a pas drainé en étant immobile à 20 s. Avertissement si elle circule encore à 20 s. Rapport : position des échecs, durée totale.
2. **Recherche** : `reset()`, `spawnBall(230, 300)`, `freezeBall(0, true)`, `step(8000)`, vérifier `searchCount === 1` et le message `RECHERCHE DE BILLE`; `step(8000)`, vérifier que la bille a été remplacée au centre haut.
3. **Couloir** : `reset()`, `spawnBall(431, 681)`, `freezeBall(0, true)`, `step(20000)`, vérifier `searchCount === 0`.
4. **Flipper tenu** : `reset()`, `spawnBall(185, 620)`, `setFlipper('left', true)`, `freezeBall(0, true)`, `step(10000)`, vérifier `searchCount === 0`.
5. **Multiboule** : `reset()`, `startMultiball()`, `spawnBall(230, 300)`, puis `freezeBall(getState().balls.length - 1, true)`. Avancer de 1 s et vérifier que les deux autres billes ont bougé. Avancer jusqu'à 8 s et vérifier `searchCount === 1`.
6. **Pivot et frappe** : vérifier le pivot à 1 px et la pointe à 95 px, puis la frappe d'une bille vers le haut et le centre.
7. **Lancement** : `reset()`, `spawnBall(431, 681)`, `launch(0.6)`, `step(3000)`, vérifier que la bille a quitté le couloir et n'y est pas revenue.
8. **Tilt** : `reset()`, quatre `nudge('left')` espacées de 400 ms, vérifier l'avertissement à la troisième et `tilted` à la quatrième, puis `step(1500)` et vérifier la perte de la bille.
9. **Tilt en multiboule** : `reset()`, `startMultiball()`, quatre `nudge`, vérifier `tilted`, `ballInPlay === 0` et `ballsLeft === 2`. Vérifier aussi qu'une seule pénalité est appliquée : le multiplicateur de départ est 1, donc la valeur reste 1, mais `ballsLeft` ne doit descendre que de 1.
10. **Mobile** : en 390 x 844, vérifier la présence et la taille des boutons GAUCHE, DROITE, LANCER, SECOUER GAUCHE, SECOUER DROITE, et l'absence de débordement horizontal.
11. **Erreurs** : zéro erreur console, zéro exception, zéro 404, zéro requête externe.

- [ ] **Step 2: Lancer le test contre la version actuelle**

Run: `node deploy/check-flipper.mjs --url=http://127.0.0.1:4173`

Expected: FAIL, `window.__stardust` absent.

- [ ] **Step 3: Implémenter la boucle dans `src/usePinball.ts`**

Contrat :

```ts
export type PinballState = {
  score: number; highScore: number; ballsLeft: number; ballInPlay: number;
  multiplier: number; multiball: boolean; multiballTime: number;
  jackpotCount: number; gameOver: boolean; started: boolean;
  lastMessage: string; tiltLevel: number; tiltWarnings: number; tilted: boolean;
  searchCount: number;
};
export type PinballApi = PinballState & {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  startGame: () => void;
  nudge: (direction: 'left' | 'right' | 'up') => void;
  setFlipper: (side: FlipperSide, up: boolean) => void;
  launch: (power: number) => void;
  reset: () => void;
  debug: StardustDebug | null;
};
export function usePinball(): PinballApi;
```

Points d'attention :

- Toute la physique et tous les compteurs temporels (multiboule, tilt, recherche, drain) avancent dans une seule fonction `advance(dtMs)` appelée par la boucle `requestAnimationFrame` ou par `debug.step(ms)`. Aucun `setInterval` pour le jeu.
- Quatre sous-pas de `1000 / 240` par image, avec un accumulateur et un maximum de cinq sous-pas.
- `startGame` appelle `reset()`, puis `spawnBall` dans le couloir. `reset()` ne crée aucune bille.
- `debug` n'est exposé que si `new URLSearchParams(location.search).get('debug') === '1'`. Avec `manual=1`, la boucle ne fait que rendre, sans avancer la physique.
- Les valeurs lues par `getState` viennent des refs, pas des états React, pour rester déterministes pendant `step`.
- La recherche de bille utilise `updateStuck` avec le déplacement mesuré sur une fenêtre de 2 s. `canSearch` est faux si la bille est dans le couloir du plongeur ou si un flipper est maintenu.
- Le tilt retire toutes les billes, applique une seule pénalité de multiplicateur et prépare la bille suivante après 1,2 s.
- Le clapet du plongeur repousse toute bille qui tente de rentrer dans le couloir avec `velocity.x > 0`.
- `startMultiball()` de l'API de debug appelle la même fonction que le jackpot, pour les tests.

- [ ] **Step 4: Écrire le rendu de base et l'interface**

`src/render.ts` dessine le fond, les rails depuis `RAILS`, les slings depuis `SLINGS`, les bumpers, les cibles, les capteurs, les poteaux, les flippers depuis leurs sommets, les billes et les particules. `src/App.tsx` reprend la structure actuelle : panneau DMD, panneau d'état, canvas, barre mobile. Les boutons `COMMENCER`, `Rejouer`, `GAUCHE`, `DROITE`, `LANCER`, `SECOUER GAUCHE` et `SECOUER DROITE` doivent être présents.

- [ ] **Step 5: Construire et servir localement**

Run: `npm run build`

Run: `npm run preview -- --host 127.0.0.1 --port 4173`

- [ ] **Step 6: Relancer `check-flipper`**

Run: `node deploy/check-flipper.mjs --url=http://127.0.0.1:4173`

Expected: PASS, 11 contrôles, 0 échec. Les avertissements de pluie sont acceptés.

- [ ] **Step 7: Commit**

```bash
git add src/audio.ts src/debug.ts src/usePinball.ts src/render.ts src/App.tsx
git commit -m "Branche la nouvelle table, le tilt et la recherche de bille"
```

Puis, dans le dépôt games :

```bash
git add deploy/check-flipper.mjs
git commit -m "Ajoute le garde-fou du flipper Stardust"
```

---

### Task 6: Rendu final, accessibilité et mouvement réduit

**Files:**
- Modify: `src/render.ts`
- Modify: `src/App.tsx`
- Modify: `src/index.css`
- Modify: `D:\0CODE\hylst.fr.platforms\games.hylst.fr\deploy\check-a11y.mjs`

**Interfaces:**
- Consumes: `PinballApi`, `TABLE`, `RAILS`, `SLINGS`, `FLIPPERS`.
- Produces: rendu final, boutons accessibles, `prefers-reduced-motion`.

- [ ] **Step 1: Ajouter Stardust au contrôle d'accessibilité**

Dans `check-a11y.mjs`, ajouter `'stardust-flipper'` à `defaultSlugs` et `stardust-flipper: { type: 'text', text: 'COMMENCER' }` à `starts`.

- [ ] **Step 2: Lancer le contrôle pour voir échouer ou passer partiellement**

Run: `node deploy/check-a11y.mjs --games=stardust-flipper --url=http://127.0.0.1:4173`

Expected: au moins un échec si un bouton n'a pas de nom accessible, sinon PASS.

- [ ] **Step 3: Finaliser le rendu et l'interface**

- Dessiner les rails comme une polyligne lumineuse continue, sans barre oblique qui traverse un slingshot.
- Dessiner les flippers, les slingshots et les cibles depuis les sommets réels des corps, avec un cabochon au pivot des flippers.
- Faire descendre visuellement les cibles tombantes quand `dropHit > 0`, en plus de désactiver leur collision.
- Ajouter les labels ORBITE, VOIES, CIBLES, TILT.
- Ajouter le pendule de tilt à trois crans dans le panneau de droite, avec PRÊT, ATTENTION, TILT.
- Remplacer le pied de page TILT DÉSACTIVÉ par TILT ACTIF.
- Ajouter `aria-label` au canvas, `role="status"` et `aria-live="polite"` au bandeau DMD.
- Ajouter les boutons SECOUER GAUCHE et SECOUER DROITE dans la barre mobile, avec un texte explicite.
- Respecter `prefers-reduced-motion` : si la préférence est réduite, `shakeRef` reste à 0 et les particules sont limitées.
- Mettre à jour le guide du plateau et les astuces : tilt actif, inlanes, outlanes, recherche de bille.

- [ ] **Step 4: Vérifier le mobile et le mouvement réduit**

Run: `node deploy/check-a11y.mjs --games=stardust-flipper --url=http://127.0.0.1:4173`

Expected: PASS.

Vérifier en 390 x 844 : aucun débordement horizontal, les cinq boutons visibles, le canvas dans la largeur.

- [ ] **Step 5: Commit**

```bash
git add src/render.ts src/App.tsx src/index.css
git commit -m "Finalise le rendu, le tilt et l'accessibilite du flipper"
```

Puis, dans le dépôt games :

```bash
git add deploy/check-a11y.mjs
git commit -m "Ajoute Stardust au controle d'accessibilite"
```

---

### Task 7: Garde-fous de plateforme

**Files:**
- Modify: `D:\0CODE\hylst.fr.platforms\games.hylst.fr\deploy\check-game-interactions.mjs`
- Modify: `D:\0CODE\hylst.fr.platforms\games.hylst.fr\deploy\check-lighthouse.mjs`
- Modify: `D:\0CODE\hylst.fr.platforms\games.hylst.fr\deploy\check-assets.mjs`
- Modify: `D:\0CODE\hylst.fr.platforms\games.hylst.fr\deploy\check-motion.mjs`
- Modify: `D:\0CODE\hylst.fr.platforms\games.hylst.fr\deploy\README.md`

**Interfaces:**
- Consumes: `window.__stardust`, `?debug=1&manual=1`.
- Produces: garde-fous à jour.

- [ ] **Step 1: Étendre le bloc Stardust de `check-game-interactions.mjs`**

Remplacer la navigation par `/stardust-flipper/?debug=1&manual=1`. Après le lancement, appeler `step(2000)` pour avancer la physique, puis vérifier `ballInPlay === 1`; appeler `setFlipper('left', true)` et `step(400)`, vérifier que la bille a bougé; appeler quatre `nudge('left')` espacées de 400 ms, vérifier `tilted`. Conserver le parcours visuel : `COMMENCER`, `Espace`, message `LANCEMENT RÉUSSI`, perte et relance, avec un `step` après chaque action clavier.

- [ ] **Step 2: Ajouter la cible Lighthouse**

Dans `check-lighthouse.mjs`, ajouter :

```js
{
  slug: 'stardust-flipper',
  path: '/stardust-flipper/',
  budgets: { performance: 0.90, accessibility: 0.95, bestPractices: 0.95, seo: 0.95 },
  maxCls: 0.05,
},
```

- [ ] **Step 3: Mettre à jour le badge**

Dans `check-assets.mjs`, remplacer `['stardust-flipper', '2026-11-26']` par `['stardust-flipper', '2026-11-29']`.

- [ ] **Step 4: Ajouter Stardust au contrôle du mouvement réduit**

Dans `check-motion.mjs`, ajouter `stardust-flipper` à la liste des pages. Le contrôle doit vérifier qu'avec `prefers-reduced-motion: reduce`, la secousse du cabinet reste à 0 et que les particules sont limitées.

- [ ] **Step 5: Documenter le nouveau garde-fou**

Dans `deploy/README.md`, ajouter une entrée `check-flipper.mjs` : objet, commande, options `--url`, `--chrome`, `--json`, `--count`, et la limite (le test de pluie ne prouve pas le plaisir de jeu).

- [ ] **Step 6: Lancer les contrôles locaux**

Run: `node deploy/check-game-interactions.mjs --url=http://127.0.0.1:4173`

Run: `node deploy/check-lighthouse.mjs --only=stardust-flipper --url=http://127.0.0.1:4173`

Run: `node deploy/check-motion.mjs --url=http://127.0.0.1:4173`

Run: `node deploy/check-assets.mjs`

Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add deploy/check-game-interactions.mjs deploy/check-lighthouse.mjs deploy/check-assets.mjs deploy/check-motion.mjs deploy/README.md
git commit -m "Etend les garde-fous au nouveau flipper"
```

---

### Task 8: Documentation, capture et carte Open Graph

**Files:**
- Modify: `README.md`
- Modify: `changelog.md`
- Modify: `package.json`
- Modify: `index.html`
- Modify: `public/og-image.png`
- Modify: `D:\0CODE\hylst.fr.platforms\games.hylst.fr\docs\jeux\stardust-flipper.md`
- Modify: `D:\0CODE\hylst.fr.platforms\games.hylst.fr\docs\screenshots\stardust-flipper.png`
- Modify: `D:\0CODE\hylst.fr.platforms\games.hylst.fr\assets\img\thumbs\stardust-flipper.webp`
- Modify: `D:\0CODE\hylst.fr.platforms\games.hylst.fr\stardust-flipper\og-image.png`

**Interfaces:**
- Consumes: le build final.
- Produces: version 1.1.0, fiche à jour, capture 1600 x 1000, vignette 800 x 500, carte 1200 x 630.

- [ ] **Step 1: Passer en version 1.1.0 et mettre à jour les textes**

`package.json` : `"version": "1.1.0"`. `changelog.md` : entrée 1.1.0 avec le nouveau plateau, le tilt, la recherche de bille et les tests. `README.md` : contrôles X, C, V, tilt actif, recherche de bille. `index.html` : description et Open Graph mentionnant le tilt et le nouveau plateau.

- [ ] **Step 2: Capturer la nouvelle table**

Servir le build local, démarrer une partie, lancer une bille, attendre 1 s, capturer en 1600 x 1000 dans `docs/screenshots/stardust-flipper.png`. Cadrer le haut de page et la table comme l'ancienne capture. Le bas du plateau peut être coupé, c'est le format de la vignette qui le veut.

- [ ] **Step 3: Générer la vignette**

Recadrer la capture sur la table et redimensionner en 800 x 500, enregistrer en WebP qualité 90 dans `assets/img/thumbs/stardust-flipper.webp`.

- [ ] **Step 4: Recomposer la carte Open Graph**

Créer `stardust-flipper/og-image.png` en 1200 x 630 avec Pillow et les polices locales : fond sombre dégradé, grille discrète, `ARCADE · FLIPPER` en rose, titre en Syne, sous-titre, texte de présentation, `HYLST.GAMES` en haut à droite, URL en bas à gauche, et un extrait arrondi de la nouvelle table à droite. Copier la même image dans `public/og-image.png`. Faire valider le rendu visuel avant de le considérer terminé.

- [ ] **Step 5: Mettre à jour la fiche du jeu**

Dans `docs/jeux/stardust-flipper.md`, remplacer la description longue : tilt actif, inlanes et outlanes, flippers de 100 px, recherche de bille. Garder le format et les catégories.

- [ ] **Step 6: Vérifier les images et les documents**

Run: `python -c "from PIL import Image; print(Image.open('docs/screenshots/stardust-flipper.png').size, Image.open('assets/img/thumbs/stardust-flipper.webp').size, Image.open('stardust-flipper/og-image.png').size)"`

Expected: `(1600, 1000) (800, 500) (1200, 630)`.

Run: `node deploy/check-assets.mjs`, `node deploy/check-docs.mjs`, `node deploy/check-seo.mjs`

Expected: PASS.

- [ ] **Step 7: Commit**

Dans le dépôt source :

```bash
git add README.md changelog.md package.json index.html public/og-image.png
git commit -m "Prepare la version 1.1.0 du flipper"
```

Dans le dépôt games :

```bash
git add docs/jeux/stardust-flipper.md docs/screenshots/stardust-flipper.png assets/img/thumbs/stardust-flipper.webp stardust-flipper/og-image.png
git commit -m "Met a jour la fiche et les visuels du flipper"
```

---

### Task 9: Validation locale, deploiement et verification en production

**Files:**
- Modify: `D:\0CODE\hylst.fr.platforms\games.hylst.fr\stardust-flipper\` (contenu de `dist/`)
- Modify: `D:\0CODE\hylst.fr.platforms\games.hylst.fr\docs\sources.md`
- Modify: `D:\0CODE\hylst.fr.platforms\games.hylst.fr\continue.md`
- Modify: `D:\0CODE\hylst.fr.platforms\games.hylst.fr\changelog.md`
- Modify: `D:\0CODE\hylst.fr.platforms\games.hylst.fr\deploiements.md`
- Modify: `D:\0CODE\hylst.fr.platforms\it.hylst.fr\continue.md`
- Modify: `D:\0CODE\hylst.fr.platforms\it.hylst.fr\changelog.md`
- Modify: `D:\0CODE\hylst.fr.platforms\it.hylst.fr\deploiements.md`

**Interfaces:**
- Consumes: le build final et les garde-fous.
- Produces: version 1.1.0 en ligne, documentation à jour.

- [ ] **Step 1: Construire et servir localement**

Run: `npm run build`

Run: `npm run preview -- --host 127.0.0.1 --port 4173`

Donner l'URL locale à Geoffroy. Il joue trois billes, teste une prise sur chaque flipper, les deux orbites, la banque de cibles, le multiboule et un tilt volontaire. Attendre son accord avant de déployer.

- [ ] **Step 2: Copier le build dans le dépôt games**

Copier le contenu de `dist/` dans `stardust-flipper/`, sans supprimer `og-image.png` s'il a été composé à l'étape 8. Vérifier que `index.html` est bien le build en un fichier et que la base est `/stardust-flipper/`.

- [ ] **Step 3: Lancer les garde-fous locaux**

Run: `node deploy/check-flipper.mjs --url=http://127.0.0.1:4173`

Run: `node deploy/check-game-interactions.mjs --url=http://127.0.0.1:4173`

Run: `node deploy/check-a11y.mjs --games=stardust-flipper --url=http://127.0.0.1:4173`

Run: `node deploy/check-lighthouse.mjs --only=stardust-flipper --url=http://127.0.0.1:4173`

Expected: PASS.

- [ ] **Step 4: Mettre à jour `docs/sources.md`**

Ajouter le commit source de la 1.1.0 et la correspondance build vers source.

- [ ] **Step 5: Pousser le dépôt games**

```bash
git add stardust-flipper docs/sources.md docs/jeux/stardust-flipper.md docs/screenshots/stardust-flipper.png assets/img/thumbs/stardust-flipper.webp
git commit -m "Publie Flipper Stardust 1.1.0"
git push
```

- [ ] **Step 6: Attendre le déploiement et vérifier la production**

Attendre le webhook, puis :

Run: `node deploy/check-flipper.mjs --url=https://games.hylst.fr`

Run: `node deploy/check-prod.mjs`

Run: `node deploy/check-seo.mjs`

Run: `node deploy/check-assets.mjs`

Run: `node deploy/check-counts.mjs`

Run: `node deploy/check-docs.mjs`

Run: `node deploy/check-sources.mjs`

Run: `node deploy/check-smoke-all.mjs`

Run: `node deploy/check-game-interactions.mjs`

Run: `node deploy/check-a11y.mjs`

Run: `node deploy/check-lighthouse.mjs --only=stardust-flipper`

Run: `node deploy/check-motion.mjs`

Run: `node deploy/check-portals.mjs`

Run: `node deploy/check-storage.mjs`

Run: `node deploy/check-renames.mjs`

Run: `node deploy/check-archives.mjs`

Expected: PASS.

- [ ] **Step 7: Documenter le déploiement**

Dans le dépôt games, mettre à jour `continue.md`, `changelog.md` et `deploiements.md` avec le numéro de déploiement, le commit et les résultats. Dans le dépôt du hub, ajouter l'entrée 2.18.380 et le déploiement correspondant.

- [ ] **Step 8: Commit final**

```bash
git add continue.md changelog.md deploiements.md
git commit -m "[skip ci] Documentation : Flipper Stardust 1.1.0"
git push
```

Puis, dans le dépôt du hub :

```bash
git add continue.md changelog.md deploiements.md
git commit -m "[skip ci] Documentation : 2.18.380 et Flipper Stardust 1.1.0"
git push
```

---

## Self-Review

- **Couverture de la spécification** : géométrie (tâche 1), règles (tâche 2), physique (tâches 3 et 4), boucle de jeu, tilt et recherche (tâche 5), rendu et accessibilité (tâche 6), garde-fous (tâche 7), documentation et visuels (tâche 8), déploiement (tâche 9). Les critères d'acceptation sont couverts par `check-flipper` et les garde-fous.
- **Cohérence des types** : `FlipperSide`, `FlipperDef`, `World`, `StardustDebug` et `PinballApi` sont définis une fois et réutilisés. Les angles des flippers sont des angles de corps, pas des angles visuels.
- **Review Focus** : les cinq cas sont couverts par les contrôles 3, 4, 5, 9 et 10 de `check-flipper`, et par la tâche 6 pour le mouvement réduit.
- **Proportion** : le plan décrit les interfaces et les tests, pas le corps complet du jeu. Les implémentations laissées au builder sont la boucle, le rendu et l'interface, avec leurs contrats.
