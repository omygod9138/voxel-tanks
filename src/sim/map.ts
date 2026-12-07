import type { TankClassId } from './classes';
import { Tile, type Vec2, type World } from './types';

const CHARS: Record<string, Tile> = {
  '.': Tile.Empty,
  '#': Tile.Brick,
  S: Tile.Steel,
  '~': Tile.Water,
  '"': Tile.Foliage,
  m: Tile.Mud,
  C: Tile.Core,
  P: Tile.Empty,
  E: Tile.Empty,
};

export interface StageOptions {
  enemies?: number;
  lives?: number;
  seed?: number;
  playerClass?: TankClassId;
}

/**
 * Parse an ASCII stage (see docs/DESIGN.md) into a fresh world.
 * `P` = player spawn, `E` = enemy spawn, `C` = Core tiles. Unknown chars become Empty.
 */
export function parseMap(rows: string[], opts: StageOptions = {}): World {
  const height = rows.length;
  const width = rows[0]?.length ?? 0;
  if (rows.some((r) => r.length !== width)) {
    throw new Error('All map rows must have the same width');
  }
  const tiles: Tile[] = [];
  const enemySpawns: Vec2[] = [];
  let playerSpawn: Vec2 = { x: 0.5, y: height - 0.5 };
  rows.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      tiles.push(CHARS[ch] ?? Tile.Empty);
      if (ch === 'P') playerSpawn = { x: x + 0.5, y: y + 0.5 };
      if (ch === 'E') enemySpawns.push({ x: x + 0.5, y: y + 0.5 });
    }),
  );
  const sub = new Uint8Array(width * 2 * height * 2);
  tiles.forEach((t, i) => {
    if (t !== Tile.Brick && t !== Tile.Steel) return;
    const tx = i % width, ty = Math.floor(i / width);
    for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) sub[(ty * 2 + dy) * width * 2 + tx * 2 + dx] = 1;
  });
  // brick within 2 tiles of the Core = its walls
  const cores = tiles.flatMap((t, i) => (t === Tile.Core ? [i] : []));
  const baseWalls = tiles.flatMap((t, i) => {
    if (t !== Tile.Brick) return [];
    const x = i % width, y = Math.floor(i / width);
    return cores.some((c) => Math.abs((c % width) - x) <= 2 && Math.abs(Math.floor(c / width) - y) <= 2) ? [i] : [];
  });
  return {
    width, height, tiles, sub,
    playerClass: opts.playerClass ?? 'vanguard',
    baseWalls,
    repairIn: 0,
    tanks: [], bullets: [], powerUps: [], enemiesSpawned: 0, tick: 0,
    status: 'playing',
    coreAlive: true,
    lives: opts.lives ?? 3,
    playerSpawn, enemySpawns,
    enemiesLeft: opts.enemies ?? 0,
    spawnIn: 60,
    nextId: 1,
    rng: opts.seed ?? 1,
    events: [],
  };
}

export function tileAt(world: World, x: number, y: number): Tile {
  if (x < 0 || y < 0 || x >= world.width || y >= world.height) return Tile.Steel; // map edge = solid
  return world.tiles[y * world.width + x];
}

/** Is the half-tile cell (sx, sy) solid for tanks? Coordinates on the 2× sub grid. */
export function subBlocksTank(world: World, sx: number, sy: number, amphibious = false): boolean {
  if (sx < 0 || sy < 0 || sx >= world.width * 2 || sy >= world.height * 2) return true; // map edge
  const tile = tileAt(world, Math.floor(sx / 2), Math.floor(sy / 2));
  if (tile === Tile.Brick || tile === Tile.Steel) return world.sub[sy * world.width * 2 + sx] === 1;
  return (tile === Tile.Water && !amphibious) || tile === Tile.Core;
}

export function hasSub(world: World, sx: number, sy: number): boolean {
  if (sx < 0 || sy < 0 || sx >= world.width * 2 || sy >= world.height * 2) return false;
  return world.sub[sy * world.width * 2 + sx] === 1;
}

/** Kept for callers that think in whole tiles. */
export function blocksTank(tile: Tile): boolean {
  return tile === Tile.Brick || tile === Tile.Steel || tile === Tile.Water || tile === Tile.Core;
}
