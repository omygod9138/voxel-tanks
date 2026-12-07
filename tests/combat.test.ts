import { describe, expect, it } from 'vitest';
import {
  hasSub, makeTank, parseMap, spawnPlayer, step, Tile, tileAt, TICK_RATE,
  type InputCommand, type World,
} from '../src/sim';

const idle = (w: World, ticks: number, input: InputCommand[] = []) => {
  for (let i = 0; i < ticks; i++) step(w, input);
};

describe('combat', () => {
  it('a shell knocks out two brick sub-blocks side by side, then the next row', () => {
    const w = parseMap(['....', '.#..', '....', '.P..']);
    spawnPlayer(w);
    step(w, [{ tankId: 'p1', move: null, fire: true }]);
    idle(w, 30);
    // tank centred on x=1.5 → hits both bottom sub-blocks of the brick at (1,1)
    expect(hasSub(w, 2, 3)).toBe(false);
    expect(hasSub(w, 3, 3)).toBe(false);
    expect(hasSub(w, 2, 2)).toBe(true);
    expect(tileAt(w, 1, 1)).toBe(Tile.Brick);
    step(w, [{ tankId: 'p1', move: null, fire: true }]);
    idle(w, 30);
    expect(tileAt(w, 1, 1)).toBe(Tile.Empty);
  });

  it('steel stops shells without damage', () => {
    const w = parseMap(['.S..', '....', '.P..']);
    spawnPlayer(w);
    step(w, [{ tankId: 'p1', move: null, fire: true }]);
    idle(w, 30);
    expect(w.bullets).toHaveLength(0);
    expect(tileAt(w, 1, 0)).toBe(Tile.Steel);
    expect(hasSub(w, 2, 1)).toBe(true);
  });

  it('only one player shell in flight at a time', () => {
    const w = parseMap(['....', '....', '....', '....', '....', '....', '....', '....', '.P..']);
    spawnPlayer(w);
    idle(w, 40, [{ tankId: 'p1', move: null, fire: true }]);
    expect(w.bullets.length).toBeLessThanOrEqual(1);
  });

  it('shooting an enemy destroys it', () => {
    const w = parseMap(['....', '....', '....', '.P..']);
    spawnPlayer(w);
    w.tanks.push(makeTank(w, 'e1', 'enemy', { x: 1.5, y: 0.5 }, 'down'));
    Object.assign(w.tanks[1], { thinkIn: 999, speed: 0, cooldown: 999 });
    step(w, [{ tankId: 'p1', move: null, fire: true }]);
    idle(w, 30);
    expect(w.tanks.map((t) => t.id)).toEqual(['p1']);
  });

  it('hitting the Core loses the game', () => {
    const w = parseMap(['....', '.CC.', '.CC.', '....']);
    w.tanks.push(makeTank(w, 'e1', 'enemy', { x: 1.5, y: 0.5 }, 'down'));
    const e = w.tanks[0];
    e.thinkIn = 999; e.speed = 0;
    w.bullets.push({ id: 99, ownerId: 'e1', team: 'enemy', pos: { x: 1.5, y: 0.6 }, dir: 'down', speed: 6 });
    idle(w, 20);
    expect(w.status).toBe('lost');
  });

  it('losing all lives loses the game', () => {
    const w = parseMap(['.', '.', '.', 'P'], { lives: 1 });
    spawnPlayer(w);
    w.bullets.push({ id: 99, ownerId: 'x', team: 'enemy', pos: { x: 0.5, y: 0.5 }, dir: 'down', speed: 6 });
    idle(w, 40);
    expect(w.status).toBe('lost');
  });

  it('enemies spawn up to the stage total and clearing them wins', () => {
    const w = parseMap(['E..E', '....', '....', '....', '..P.'], { enemies: 2, seed: 7 });
    spawnPlayer(w);
    idle(w, 61);
    expect(w.tanks.filter((t) => t.team === 'enemy')).toHaveLength(1);
    idle(w, 160);
    expect(w.tanks.filter((t) => t.team === 'enemy')).toHaveLength(2);
    expect(w.enemiesLeft).toBe(0);
    // remove enemies as if destroyed
    w.tanks = w.tanks.filter((t) => t.team === 'player');
    w.bullets = [];
    step(w, []);
    expect(w.status).toBe('won');
  });

  it('mud halves speed', () => {
    const w = parseMap(['mmmmmmmm']);
    w.tanks.push(makeTank(w, 'p1', 'player', { x: 0.5, y: 0.5 }, 'right'));
    idle(w, TICK_RATE, [{ tankId: 'p1', move: 'right' }]);
    expect(w.tanks[0].pos.x).toBeCloseTo(2, 5);
  });

  it('turning snaps to the half-tile grid', () => {
    const w = parseMap(['....', '....', '....']);
    w.tanks.push(makeTank(w, 'p1', 'player', { x: 1.37, y: 1.5 }, 'right'));
    step(w, [{ tankId: 'p1', move: 'down' }]);
    expect(w.tanks[0].pos.x).toBe(1.5);
  });

  it('a full stage simulation is deterministic', () => {
    const run = () => {
      const w = parseMap(['E....E', '.#..#.', '......', '.S..#.', '..CC..', '.PCC..'], { enemies: 4, seed: 42 });
      spawnPlayer(w);
      for (let i = 0; i < 1200; i++) step(w, [{ tankId: 'p1', move: i % 200 < 100 ? 'left' : 'right', fire: i % 20 === 0 }]);
      return JSON.stringify({ t: w.tanks, b: w.bullets, s: Array.from(w.sub), st: w.status });
    };
    expect(run()).toEqual(run());
  });
});
