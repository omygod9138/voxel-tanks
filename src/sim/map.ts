import { Tile, type World } from './types';

const CHARS: Record<string, Tile> = {
  '.': Tile.Empty,
  '#': Tile.Brick,
  S: Tile.Steel,
  '~': Tile.Water,
  '"': Tile.Foliage,
  m: Tile.Mud,
};

/** Parse an ASCII stage (see docs/DESIGN.md) into an empty world. Unknown chars become Empty. */
export function parseMap(rows: string[]): World {
  const height = rows.length;
  const width = rows[0]?.length ?? 0;
  if (rows.some((r) => r.length !== width)) {
    throw new Error('All map rows must have the same width');
  }
  const tiles: Tile[] = [];
  for (const row of rows) {
    for (const ch of row) tiles.push(CHARS[ch] ?? Tile.Empty);
  }
  return { width, height, tiles, tanks: [], tick: 0 };
}

export function tileAt(world: World, x: number, y: number): Tile {
  if (x < 0 || y < 0 || x >= world.width || y >= world.height) return Tile.Steel; // map edge = solid
  return world.tiles[y * world.width + x];
}

export function blocksTank(tile: Tile): boolean {
  return tile === Tile.Brick || tile === Tile.Steel || tile === Tile.Water;
}
