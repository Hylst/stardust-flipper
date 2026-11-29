export type Point = { x: number; y: number };

export type Segment = {
  a: Point;
  b: Point;
  thickness: number;
  label: string;
};

export type FlipperSide = 'left' | 'right';

export type FlipperDef = {
  side: FlipperSide;
  pivot: Point;
  length: number;
  height: number;
  restAngle: number;
  upAngle: number;
};

export type BumperDef = { id: string; x: number; y: number; radius: number; base: number };
export type TargetDef = { id: string; x: number; y: number; width: number; height: number; index: number };
export type LaneDef = { id: 'l' | 'c' | 'r'; x: number; y: number; width: number; height: number };
export type PostDef = { x: number; y: number; radius: number };
export type SlingDef = { side: FlipperSide; points: [Point, Point, Point] };
export type SensorDef = { id: string; x: number; y: number; width: number; height: number };

export const TABLE = {
  width: 460,
  height: 740,
  ballRadius: 11.5,
  wallThickness: 10,
} as const;

export const PLAYFIELD = { left: 32, right: 402, top: 52, bottom: 700 } as const;

export const PLUNGER = {
  left: 410,
  right: 452,
  top: 200,
  bottom: 700,
  springY: 698,
  spawnX: 431,
  spawnY: 681,
  exitX: 390,
  exitY: 160,
} as const;

export const FLIPPERS: Record<FlipperSide, FlipperDef> = {
  left: {
    side: 'left',
    pivot: { x: 125, y: 638 },
    length: 100,
    height: 20,
    restAngle: 0.52,
    upAngle: -0.58,
  },
  right: {
    side: 'right',
    pivot: { x: 335, y: 638 },
    length: 100,
    height: 20,
    restAngle: Math.PI - 0.52,
    upAngle: Math.PI + 0.58,
  },
};

export const BUMPERS: BumperDef[] = [
  { id: 'b1', x: 230, y: 255, radius: 24, base: 500 },
  { id: 'b2', x: 180, y: 350, radius: 24, base: 500 },
  { id: 'b3', x: 290, y: 345, radius: 24, base: 500 },
];

export const TARGETS: TargetDef[] = [
  { id: 't1', x: 112, y: 185, width: 18, height: 30, index: 0 },
  { id: 't2', x: 112, y: 225, width: 18, height: 30, index: 1 },
  { id: 't3', x: 112, y: 265, width: 18, height: 30, index: 2 },
];

export const LANES: LaneDef[] = [
  { id: 'l', x: 150, y: 158, width: 38, height: 14 },
  { id: 'c', x: 230, y: 158, width: 38, height: 14 },
  { id: 'r', x: 310, y: 158, width: 38, height: 14 },
];

export const POSTS: PostDef[] = [
  { x: 168, y: 560, radius: 6 },
  { x: 292, y: 560, radius: 6 },
];

export const SLINGS: SlingDef[] = [
  {
    side: 'left',
    points: [
      { x: 70, y: 592 },
      { x: 168, y: 566 },
      { x: 120, y: 520 },
    ],
  },
  {
    side: 'right',
    points: [
      { x: 365, y: 592 },
      { x: 292, y: 566 },
      { x: 340, y: 520 },
    ],
  },
];

export const SENSORS: SensorDef[] = [
  ...LANES.map((lane) => ({
    id: `lane:${lane.id}`,
    x: lane.x,
    y: lane.y,
    width: lane.width,
    height: lane.height,
  })),
  { id: 'orbit:left', x: 49, y: 240, width: 30, height: 20 },
  { id: 'orbit:right', x: 385, y: 240, width: 30, height: 20 },
];

export const DRAIN: SensorDef = { id: 'drain', x: 219, y: 748, width: 374, height: 24 };

export function segmentsFromPoints(points: Point[], label: string, thickness = 8): Segment[] {
  const segments: Segment[] = [];
  for (let index = 0; index < points.length - 1; index += 1) {
    segments.push({
      a: points[index],
      b: points[index + 1],
      thickness,
      label: `${label}:${index}`,
    });
  }
  return segments;
}

export function arcPoints(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  start: number,
  end: number,
  count: number,
): Point[] {
  const points: Point[] = [];
  for (let index = 0; index < count; index += 1) {
    const t = index / (count - 1);
    const angle = start + (end - start) * t;
    points.push({ x: cx + Math.cos(angle) * rx, y: cy + Math.sin(angle) * ry });
  }
  return points;
}

export function cubicPoints(p0: Point, c1: Point, c2: Point, p1: Point, count: number): Point[] {
  const points: Point[] = [];
  for (let index = 0; index < count; index += 1) {
    const t = index / (count - 1);
    const mt = 1 - t;
    points.push({
      x: mt ** 3 * p0.x + 3 * mt ** 2 * t * c1.x + 3 * mt * t ** 2 * c2.x + t ** 3 * p1.x,
      y: mt ** 3 * p0.y + 3 * mt ** 2 * t * c1.y + 3 * mt * t ** 2 * c2.y + t ** 3 * p1.y,
    });
  }
  return points;
}

export function rotatePoint(point: Point, angle: number): Point {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return {
    x: point.x * cos - point.y * sin,
    y: point.x * sin + point.y * cos,
  };
}

export function flipperTip(def: FlipperDef, angle = def.restAngle): Point {
  return {
    x: def.pivot.x + Math.cos(angle) * def.length,
    y: def.pivot.y + Math.sin(angle) * def.length,
  };
}

const arch = arcPoints(217, 190, 185, 134, Math.PI, 5.596, 15);
const launchCurve = arcPoints(390, 200, 62, 62, 0, -Math.PI / 2, 9);

export const RAILS: Segment[] = [
  { a: { x: 32, y: 190 }, b: { x: 32, y: 700 }, thickness: 10, label: 'wall:left' },
  { a: { x: 402, y: 190 }, b: { x: 402, y: 700 }, thickness: 10, label: 'wall:right' },
  ...segmentsFromPoints(arch, 'arch', 10),
  ...segmentsFromPoints(
    [
      { x: 66, y: 190 },
      { x: 66, y: 330 },
      { x: 100, y: 380 },
      { x: 130, y: 420 },
    ],
    'orbit:left',
    8,
  ),
  ...segmentsFromPoints(
    [
      { x: 368, y: 190 },
      { x: 368, y: 330 },
      { x: 340, y: 380 },
      { x: 310, y: 420 },
    ],
    'orbit:right',
    8,
  ),
  ...segmentsFromPoints(
    [
      { x: 168, y: 566 },
      { x: 178, y: 570 },
      { x: 185, y: 570 },
    ],
    'inlane:left',
    8,
  ),
  ...segmentsFromPoints(
    [
      { x: 292, y: 566 },
      { x: 282, y: 570 },
      { x: 275, y: 570 },
    ],
    'inlane:right',
    8,
  ),
  ...segmentsFromPoints(
    [
      { x: 70, y: 592 },
      { x: 95, y: 615 },
      { x: 115, y: 625 },
    ],
    'inlane:left:feed',
    8,
  ),
  ...segmentsFromPoints(
    [
      { x: 365, y: 592 },
      { x: 355, y: 615 },
      { x: 345, y: 625 },
    ],
    'inlane:right:feed',
    8,
  ),
  { a: { x: 102, y: 175 }, b: { x: 102, y: 282 }, thickness: 8, label: 'targets:back' },
  { a: { x: 100, y: 300 }, b: { x: 135, y: 315 }, thickness: 8, label: 'targets:ramp' },
  { a: { x: 452, y: 200 }, b: { x: 452, y: 700 }, thickness: 10, label: 'plunger:outer' },
  { a: { x: 410, y: 200 }, b: { x: 410, y: 700 }, thickness: 10, label: 'plunger:inner' },
  ...segmentsFromPoints(launchCurve, 'plunger:curve', 10),
];
