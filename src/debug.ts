export type DebugPoint = { x: number; y: number };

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
  lastSearch: { x: number; y: number } | null;
  balls: Array<{ x: number; y: number; vx: number; vy: number; static: boolean; sleeping: boolean }>;
  pivots: { left: DebugPoint; right: DebugPoint };
  tips: { left: DebugPoint; right: DebugPoint };
};

export type StardustDebug = {
  getState: () => DebugState;
  spawnBall: (x: number, y: number) => void;
  step: (ms: number) => void;
  setFlipper: (side: 'left' | 'right', up: boolean) => void;
  nudge: (direction: 'left' | 'right' | 'up') => void;
  freezeBall: (index: number, frozen: boolean) => void;
  drain: () => void;
  launch: (power: number) => void;
  startMultiball: () => void;
  reset: () => void;
};

declare global {
  interface Window {
    __stardust?: StardustDebug;
  }
}
