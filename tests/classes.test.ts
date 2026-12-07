import { describe, expect, it } from 'vitest';
import {
  BARRIER_COOLDOWN, CLASS_ORDER, hasSub, makeTank, parseMap, PLAYER_BULLET_SPEED, spawnPlayer, step, TANK_CLASSES, Tile, tileAt,
  type InputCommand, type TankClassId, type World,
} from '../src/sim';
import { STAGES } from '../src/stages';

const idle = (w: World, ticks: number, input: InputCommand[] = []) => {
  for (let i = 0; i < ticks; i++) step(w, input);
};
const FIRE: InputCommand[] = [{ tankId: 'p1', move: null, fire: true }];
const player = (w: World) => w.tanks.find((t) => t.id === 'p1')!;
const world = (rows: string[], cls: TankClassId, opts = {}) => {
  const w = parseMap(rows, { playerClass: cls, ...opts });
  spawnPlayer(w);
  return w;
};
/** Parked enemy that never moves or fires. */
const dummy = (w: World, x: number, y: number) => {
  const e = makeTank(w, `e${x}_${y}`, 'enemy', { x, y }, 'down');
  Object.assign(e, { thinkIn: 1e9, speed: 0, cooldown: 1e9 });
  w.tanks.push(e);
  return e;
};

describe('tank classes', () => {
  it('All-Rounder is the default and keeps the base stats', () => {
    const w = parseMap(['.', '.', 'P']);
    spawnPlayer(w);
    expect(player(w).cls).toBe('vanguard');
    step(w, FIRE);
    expect(w.bullets[0].speed).toBe(PLAYER_BULLET_SPEED);
  });

  it('every class has a showcase map', () => {
    for (const id of CLASS_ORDER) expect(STAGES.some((s) => s.best === id), id).toBe(true);
  });

  it('shells fizzle at the class range; the Sniper reaches furthest', () => {
    const rows = [...Array(17).fill('.'), 'P'];
    const reach = (cls: TankClassId) => {
      const w = world(rows, cls);
      step(w, FIRE);
      let y = 17.5;
      while (w.bullets.length) { y = w.bullets[0].pos.y; step(w, []); }
      return 17.5 - y;
    };
    expect(reach('vanguard')).toBeCloseTo(TANK_CLASSES.vanguard.range + 0.5, 0);
    expect(reach('dart')).toBeLessThan(reach('vanguard'));
    expect(reach('lance')).toBeGreaterThan(15);
  });

  it('Scout ignores mud', () => {
    const go = (cls: TankClassId) => {
      const w = world(['.', 'm', 'm', 'm', 'm', 'P'], cls);
      w.tiles[5] = Tile.Mud;
      idle(w, 30, [{ tankId: 'p1', move: 'up' }]);
      return 5.5 - player(w).pos.y;
    };
    expect(go('dart')).toBeCloseTo(TANK_CLASSES.dart.speed * 0.5, 1);
    expect(go('vanguard')).toBeCloseTo(TANK_CLASSES.vanguard.speed * 0.25, 1);
  });

  it('Scout hides in foliage: enemy shells pass through', () => {
    const w = world(['.', '.', '"'], 'dart');
    w.playerSpawn = { x: 0.5, y: 2.5 };
    w.tanks = [];
    spawnPlayer(w);
    w.bullets.push({ id: 99, ownerId: 'x', team: 'enemy', pos: { x: 0.5, y: 1 }, dir: 'down', speed: 6 });
    idle(w, 20);
    expect(w.lives).toBe(3);
  });

  it('Juggernaut takes 4 hits and crushes brick it drives into', () => {
    const w = world(['.', '#', '.', 'P'], 'bulwark');
    expect(player(w).hp).toBe(4);
    idle(w, 90, [{ tankId: 'p1', move: 'up' }]);
    expect(tileAt(w, 0, 1)).toBe(Tile.Empty);
    expect(player(w).pos.y).toBeLessThan(1.5);
  });

  it('Sniper shells win head-on duels; turning costs a pause', () => {
    const w = world(['.', '.', '.', '.', '.', '.', 'P'], 'lance');
    w.bullets.push({ id: 99, ownerId: 'x', team: 'enemy', pos: { x: 0.5, y: 0.5 }, dir: 'down', speed: 6 });
    step(w, FIRE);
    idle(w, 20);
    expect(w.lives).toBe(3);
    const w2 = world(['...', '.P.'], 'lance');
    idle(w2, 5, [{ tankId: 'p1', move: 'left' }]);
    expect(player(w2).pos.x).toBe(1.5);
    idle(w2, 20, [{ tankId: 'p1', move: 'left' }]);
    expect(player(w2).pos.x).toBeLessThan(1.5);
  });

  it('Siege shells clear a 2-tile-wide, 1-tile-deep hole and break steel from Shell+ 1', () => {
    const w = world(['....', '####', '....', '.P..'], 'breacher');
    step(w, FIRE);
    idle(w, 30);
    // shell centred on x = 1.5 spans sub-columns 1–4 (2 tiles), both sub-rows of the brick row
    for (let sx = 1; sx <= 4; sx++) for (const sy of [2, 3]) expect(hasSub(w, sx, sy), `${sx},${sy}`).toBe(false);
    expect(hasSub(w, 0, 2)).toBe(true);
    expect(hasSub(w, 5, 2)).toBe(true);
    expect(tileAt(w, 1, 1)).toBe(Tile.Empty);
    const s = world(['....', 'SSSS', '....', '.P..'], 'breacher');
    step(s, FIRE); idle(s, 40);
    expect(hasSub(s, 2, 2)).toBe(true);
    player(s).tier = 1; player(s).cooldown = 0;
    step(s, FIRE); idle(s, 40);
    expect(hasSub(s, 2, 2)).toBe(false);
  });

  it('Amphibious tanks drive over water', () => {
    const go = (cls: TankClassId) => {
      const w = world(['.', '~', 'P'], cls);
      idle(w, 40, [{ tankId: 'p1', move: 'up' }]);
      return player(w).pos.y;
    };
    expect(go('skiff')).toBeLessThan(1.5);
    expect(go('vanguard')).toBeGreaterThan(2.4);
  });

  it('Artillery lobs over steel and hits 4 tiles ahead, not point-blank', () => {
    const w = world(['.', '.', 'S', '.', '.', 'P'], 'howler');
    const far = dummy(w, 0.5, 1.5);
    const near = dummy(w, 0.5, 4.5);
    w.tanks = w.tanks.filter((t) => t !== near);
    step(w, FIRE);
    idle(w, 60);
    expect(w.tanks.includes(far)).toBe(false);
    expect(hasSub(w, 0, 4)).toBe(true); // steel untouched
    const w2 = world(['.', '.', '.', '.', '.', 'P'], 'howler');
    const close = dummy(w2, 0.5, 4.5);
    w2.tanks = w2.tanks.filter((t) => t.id === 'p1');
    w2.tanks.push(close);
    close.pos = { x: 0.5, y: 4.5 };
    step(w2, FIRE);
    idle(w2, 60);
    expect(w2.tanks.includes(close)).toBe(true);
  });

  it('Engineer drops brick barriers and rebuilds the Core walls', () => {
    const w = world(['....', '....', '#CC#', 'P...'], 'wrench');
    // barrier: face up, open tile ahead
    player(w).dir = 'up';
    w.tiles[0 * 4 + 0] = Tile.Empty;
    step(w, [{ tankId: 'p1', move: null, alt: true }]);
    expect(tileAt(w, 0, 2)).toBe(Tile.Brick); // in front is the wall, so nothing new
    const w2 = world(['....', 'P...', '....', '.CC#'], 'wrench');
    player(w2).dir = 'up';
    step(w2, [{ tankId: 'p1', move: null, alt: true }]);
    expect(tileAt(w2, 0, 0)).toBe(Tile.Brick);
    expect(player(w2).abilityCd).toBe(BARRIER_COOLDOWN - 1);
    // rebuild: knock out the Core wall, engineer stands nearby
    w2.sub.fill(0, (3 * 2) * 8 + 6, (3 * 2) * 8 + 8);
    idle(w2, 120);
    expect(hasSub(w2, 6, 6)).toBe(true);
    expect(hasSub(w2, 7, 6)).toBe(true);
  });
});
