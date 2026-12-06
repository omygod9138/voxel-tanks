export type Dir = 'up' | 'down' | 'left' | 'right';

export enum Tile {
  Empty = 0,
  Brick = 1,
  Steel = 2,
  Water = 3,
  Foliage = 4,
  Mud = 5,
}

export interface Vec2 {
  x: number;
  y: number;
}

export interface Tank {
  id: string;
  pos: Vec2; // tile units, tank centre
  dir: Dir;
  speed: number; // tiles per second
}

export interface World {
  width: number;
  height: number;
  tiles: Tile[]; // row-major, length = width * height
  tanks: Tank[];
  tick: number;
}

export interface InputCommand {
  tankId: string;
  move: Dir | null;
}
