export type Dir = 'up' | 'down' | 'left' | 'right';

export enum Tile {
  Empty = 0,
  Brick = 1,
  Steel = 2,
  Water = 3,
  Foliage = 4,
  Mud = 5,
  Core = 6,
}

export interface Vec2 {
  x: number;
  y: number;
}

export type Team = 'player' | 'enemy';
export type EnemyKind = 'grunt';

export interface Tank {
  id: string;
  team: Team;
  kind: 'player' | EnemyKind;
  pos: Vec2; // tile units, tank centre
  dir: Dir;
  speed: number; // tiles per second
  hp: number;
  /** Ticks until this tank may fire again. */
  cooldown: number;
  /** Enemy AI: ticks until it reconsiders its direction. */
  thinkIn: number;
}

export interface Bullet {
  id: number;
  ownerId: string;
  team: Team;
  pos: Vec2;
  dir: Dir;
  speed: number;
}

export type SimEvent =
  | { type: 'explode'; pos: Vec2; big: boolean }
  | { type: 'wallHit'; pos: Vec2; tile: Tile }
  | { type: 'spawn'; pos: Vec2; tankId: string };

export type Status = 'playing' | 'won' | 'lost';

export interface World {
  width: number;
  height: number;
  tiles: Tile[]; // row-major, length = width * height
  /**
   * Wall sub-blocks, 2×2 per tile, row-major on a (2·width)×(2·height) grid.
   * 1 = sub-block present. Only meaningful on Brick / Steel tiles.
   */
  sub: Uint8Array;
  tanks: Tank[];
  bullets: Bullet[];
  tick: number;
  status: Status;
  coreAlive: boolean;
  lives: number;
  playerSpawn: Vec2;
  enemySpawns: Vec2[];
  /** Enemies still to spawn this stage. */
  enemiesLeft: number;
  /** Ticks until the next enemy may spawn. */
  spawnIn: number;
  nextId: number;
  /** Seeded RNG state (mulberry32). */
  rng: number;
  /** Events produced during the last tick (for render/audio). Cleared every tick. */
  events: SimEvent[];
}

export interface InputCommand {
  tankId: string;
  move: Dir | null;
  fire?: boolean;
}
