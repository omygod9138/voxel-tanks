import { describe, expect, it } from 'vitest';
import { makeTank, parseMap, step, Tile, tileAt, TICK_RATE, type World } from '../src/sim';

function worldWithTank(rows: string[], x: number, y: number): World {
  const w = parseMap(rows);
  w.tanks.push(makeTank(w, 'p1', 'player', { x, y }, 'up'));
  return w;
}

describe('parseMap', () => {
  it('parses tiles row-major', () => {
    const w = parseMap(['.#', 'S~']);
    expect(w.width).toBe(2);
    expect(w.height).toBe(2);
    expect(tileAt(w, 1, 0)).toBe(Tile.Brick);
    expect(tileAt(w, 0, 1)).toBe(Tile.Steel);
    expect(tileAt(w, 1, 1)).toBe(Tile.Water);
  });

  it('treats out of bounds as solid', () => {
    expect(tileAt(parseMap(['.']), -1, 0)).toBe(Tile.Steel);
  });

  it('rejects ragged rows', () => {
    expect(() => parseMap(['..', '.'])).toThrow();
  });
});

describe('step', () => {
  it('moves a tank 3 tiles in 1 second on open ground', () => {
    const w = worldWithTank(['......'], 0.5, 0.5);
    for (let i = 0; i < TICK_RATE; i++) step(w, [{ tankId: 'p1', move: 'right' }]);
    expect(w.tanks[0].pos.x).toBeCloseTo(3.5, 5);
    expect(w.tanks[0].dir).toBe('right');
    expect(w.tick).toBe(TICK_RATE);
  });

  it('is stopped by a brick wall', () => {
    const w = worldWithTank(['..#...'], 0.5, 0.5);
    for (let i = 0; i < TICK_RATE * 2; i++) step(w, [{ tankId: 'p1', move: 'right' }]);
    expect(w.tanks[0].pos.x).toBeLessThan(2 - 0.45 + 1e-6);
  });

  it('cannot leave the map', () => {
    const w = worldWithTank(['...'], 0.5, 0.5);
    for (let i = 0; i < TICK_RATE; i++) step(w, [{ tankId: 'p1', move: 'left' }]);
    expect(w.tanks[0].pos.x).toBeGreaterThanOrEqual(0.45);
  });

  it('is deterministic for the same inputs', () => {
    const run = () => {
      const w = worldWithTank(['....', '.#..', '....'], 0.5, 0.5);
      const seq = ['right', 'down', 'right', 'up'] as const;
      for (let i = 0; i < 240; i++) step(w, [{ tankId: 'p1', move: seq[Math.floor(i / 60)] }]);
      return w.tanks[0].pos;
    };
    expect(run()).toEqual(run());
  });
});
