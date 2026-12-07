import type { TankClassId } from './classes';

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
  /** Player weapon tier 0–3 (Shell+ pickups). Lost on death. */
  tier: number;
  /** Enemy flashes and drops a power-up when hit. */
  carrier: boolean;
  /** Player class (enemies use 'vanguard' stats where it matters). */
  cls: TankClassId;
  /** Ticks left frozen after a turn (Sniper's slow traverse). */
  turnLock: number;
  /** Ticks until the alt ability (Engineer barrier) is ready. */
  abilityCd: number;
}

export type PowerUpKind = 'shellPlus';

export interface PowerUp {
  id: number;
  kind: PowerUpKind;
  pos: Vec2; // tile centre
  /** Ticks until it disappears. */
  ttl: number;
}

export interface Bullet {
  id: number;
  ownerId: string;
  team: Team;
  pos: Vec2;
  dir: Dir;
  speed: number;
  /** Weapon tier of the tank that fired it (0 if omitted). Tier 3 breaks steel and clears foliage. */
  tier?: number;
  /** Tiles left before the shell fizzles (undefined = unlimited). */
  left?: number;
  /** Breaks steel sub-blocks (default: tier ≥ 3). */
  breaksSteel?: boolean;
  /** Siege: clears 2 tiles wide × 1 tile deep of wall per hit. */
  wide?: boolean;
  /** Sniper: destroys enemy shells head-on and flies on. */
  duelist?: boolean;
  /** Artillery: arcs over everything and bursts when `left` reaches 0 (tiles). */
  lob?: { left: number; total: number };
}

export type SimEvent =
  | { type: 'explode'; pos: Vec2; big: boolean }
  | { type: 'wallHit'; pos: Vec2; tile: Tile }
  | { type: 'build'; pos: Vec2 }
  | { type: 'fizzle'; pos: Vec2 }
  | { type: 'spawn'; pos: Vec2; tankId: string }
  | { type: 'powerUp'; pos: Vec2; kind: PowerUpKind }
  | { type: 'pickup'; pos: Vec2; kind: PowerUpKind; tankId: string; tier: number };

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
  powerUps: PowerUp[];
  /** Enemies spawned so far this stage (every CARRIER_EVERY-th is a carrier). */
  enemiesSpawned: number;
  tick: number;
  status: Status;
  coreAlive: boolean;
  lives: number;
  playerSpawn: Vec2;
  /** Class the player (re)spawns as. */
  playerClass: TankClassId;
  /** Brick tiles of the Core's walls at stage start (tile indices), for the Engineer to rebuild. */
  baseWalls: number[];
  /** Ticks until the Engineer rebuilds the next wall sub-block. */
  repairIn: number;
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
  /** Class ability (Engineer: drop a brick barrier). */
  alt?: boolean;
}
