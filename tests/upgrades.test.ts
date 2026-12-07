import { describe, expect, it } from 'vitest';
import {
  CARRIER_EVERY, dropPowerUp, FAST_BULLET_SPEED, hasSub, makeTank, parseMap, PLAYER_BULLET_SPEED, spawnPlayer, step,
  Tile, tileAt, type InputCommand, type World,
} from '../src/sim';

const idle = (w: World, ticks: number, input: InputCommand[] = []) => {
  for (let i = 0; i < ticks; i++) step(w, input);
};
const FIRE: InputCommand[] = [{ tankId: 'p1', move: null, fire: true }];
const player = (w: World) => w.tanks.find((t) => t.id === 'p1')!;

describe('weapon tiers', () => {
  it('tier 1 fires faster shells', () => {
    const w = parseMap(['.', '.', '.', '.', '.', '.', 'P']);
    spawnPlayer(w);
    step(w, FIRE);
    expect(w.bullets[0].speed).toBe(PLAYER_BULLET_SPEED);
    w.bullets = [];
    player(w).tier = 1;
    player(w).cooldown = 0;
    step(w, FIRE);
    expect(w.bullets[0].speed).toBe(FAST_BULLET_SPEED);
  });

  it('tier 2 allows two shells in flight, never three', () => {
    const w = parseMap(Array(20).fill('.').concat(['P']));
    spawnPlayer(w);
    player(w).tier = 2;
    let most = 0;
    for (let i = 0; i < 40; i++) { step(w, FIRE); most = Math.max(most, w.bullets.length); }
    expect(most).toBe(2);
  });

  it('tier 3 shells break steel and cut through foliage', () => {
    const w = parseMap(['.S..', '."".', '....', '.P..']);
    spawnPlayer(w);
    player(w).tier = 3;
    step(w, FIRE);
    idle(w, 30);
    expect(tileAt(w, 1, 1)).toBe(Tile.Empty); // foliage shredded on the way
    expect(hasSub(w, 2, 1)).toBe(false);
    expect(hasSub(w, 3, 1)).toBe(false);
    expect(hasSub(w, 2, 0)).toBe(true);
    step(w, FIRE);
    idle(w, 30);
    expect(tileAt(w, 1, 0)).toBe(Tile.Empty);
  });

  it('lower tiers bounce off steel', () => {
    const w = parseMap(['.S..', '....', '.P..']);
    spawnPlayer(w);
    player(w).tier = 2;
    step(w, FIRE);
    idle(w, 30);
    expect(hasSub(w, 2, 1)).toBe(true);
  });
});

describe('Shell+ pickups', () => {
  it('picking up Shell+ raises the tier, capped at 3', () => {
    const w = parseMap(['....', '.P..']);
    spawnPlayer(w);
    for (let i = 0; i < 5; i++) {
      w.powerUps = [{ id: 100 + i, kind: 'shellPlus', pos: { x: 1.5, y: 1.5 }, ttl: 100 }];
      step(w, []);
      expect(w.powerUps).toHaveLength(0);
    }
    expect(player(w).tier).toBe(3);
  });

  it('upgrades are lost on death', () => {
    const w = parseMap(['.', '.', '.', 'P'], { lives: 3 });
    spawnPlayer(w);
    player(w).tier = 3;
    w.bullets.push({ id: 99, ownerId: 'x', team: 'enemy', pos: { x: 0.5, y: 2.5 }, dir: 'down', speed: 6 });
    idle(w, 20);
    expect(w.lives).toBe(2);
    expect(player(w).tier).toBe(0);
  });

  it('power-ups expire', () => {
    const w = parseMap(['....', '....']);
    dropPowerUp(w);
    expect(w.powerUps).toHaveLength(1);
    expect(tileAt(w, Math.floor(w.powerUps[0].pos.x), Math.floor(w.powerUps[0].pos.y))).toBe(Tile.Empty);
    idle(w, w.powerUps[0].ttl);
    expect(w.powerUps).toHaveLength(0);
  });

  it(`every ${CARRIER_EVERY}th enemy is a carrier`, () => {
    const w = parseMap(['E.E.E.E.', '........', '........', '........'], { enemies: 8, seed: 3 });
    w.spawnIn = 0;
    const carriers: boolean[] = [];
    for (let i = 0; i < 8; i++) {
      w.tanks = [];
      w.spawnIn = 0;
      step(w, []);
      carriers.push(w.tanks[0].carrier);
    }
    expect(carriers).toEqual([false, false, false, true, false, false, false, true]);
  });

  it('shooting a carrier drops a power-up', () => {
    const w = parseMap(['....', '....', '....', '.P..']);
    spawnPlayer(w);
    const e = makeTank(w, 'e1', 'enemy', { x: 1.5, y: 0.5 }, 'down');
    Object.assign(e, { thinkIn: 999, speed: 0, cooldown: 999, carrier: true });
    w.tanks.push(e);
    step(w, FIRE);
    idle(w, 30);
    expect(w.tanks.map((t) => t.id)).toEqual(['p1']);
    expect(w.powerUps).toHaveLength(1);
  });
});
