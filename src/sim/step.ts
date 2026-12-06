import { blocksTank, tileAt } from './map';
import type { Dir, InputCommand, Tank, Vec2, World } from './types';

export const TICK_RATE = 60;
export const DT = 1 / TICK_RATE;
/** Tanks occupy slightly less than one tile so they fit through 1-tile gaps. */
export const TANK_HALF = 0.45;

const DIR_VEC: Record<Dir, Vec2> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

function collides(world: World, pos: Vec2): boolean {
  const minX = Math.floor(pos.x - TANK_HALF);
  const maxX = Math.floor(pos.x + TANK_HALF - 1e-6);
  const minY = Math.floor(pos.y - TANK_HALF);
  const maxY = Math.floor(pos.y + TANK_HALF - 1e-6);
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      if (blocksTank(tileAt(world, x, y))) return true;
    }
  }
  return false;
}

function moveTank(world: World, tank: Tank, dir: Dir): void {
  tank.dir = dir;
  const v = DIR_VEC[dir];
  const next = {
    x: tank.pos.x + v.x * tank.speed * DT,
    y: tank.pos.y + v.y * tank.speed * DT,
  };
  if (!collides(world, next)) tank.pos = next;
}

/** Advance the world by exactly one fixed tick. Pure apart from mutating `world`. */
export function step(world: World, inputs: InputCommand[]): World {
  for (const cmd of inputs) {
    const tank = world.tanks.find((t) => t.id === cmd.tankId);
    if (tank && cmd.move) moveTank(world, tank, cmd.move);
  }
  world.tick++;
  return world;
}
