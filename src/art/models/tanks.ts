import type { ColorName } from '../palette.ts';
import { VoxelModel } from '../voxel.ts';

/** Tanks: 16×16 footprint model (14×14 body + 1 voxel margin), front = +y. */

interface Treads {
  x0: number; // outer x of left tread (right is mirrored)
  w: number; // tread width
  y0: number;
  y1: number;
  h: number; // height (z 0..h-1)
}

export function treads(m: VoxelModel, t: Treads): void {
  for (let x = t.x0; x < t.x0 + t.w; x++) {
    m.box(x, t.y0, 0, x, t.y1, t.h - 1, 'slate');
  }
  // tread cleats on the outer face + top, alternate every 2 voxels
  for (let y = t.y0; y <= t.y1; y += 2) {
    m.box(t.x0, y, 0, t.x0, y, t.h - 1, 'ink');
    m.box(t.x0, y, t.h - 1, t.x0 + t.w - 1, y, t.h - 1, 'ink');
  }
  // round off front/back bottom corners
  m.box(t.x0, t.y0, 0, t.x0 + t.w - 1, t.y0, 0, null);
  m.box(t.x0, t.y1, 0, t.x0 + t.w - 1, t.y1, 0, null);
  // road wheels on outer face
  for (let y = t.y0 + 2; y <= t.y1 - 2; y += 3) m.set(t.x0, y, 1, 'steel');
}

export function barrel(m: VoxelModel, x: number, y0: number, y1: number, z: number, thick: 1 | 2, c: ColorName = 'steel'): void {
  m.box(x, y0, z, x + thick - 1, y1, z + thick - 1, c);
  // muzzle ring
  m.box(x - 1 + (thick === 2 ? 0 : 0), y1, z, x + thick - 1, y1, z + thick - 1, 'iron');
}

export type Tier = 0 | 1 | 2 | 3;
export const TIERS: Tier[] = [0, 1, 2, 3];

/** Model file name for a player tank: `player`, `player_t2`, `player2_t3`… */
export function playerModelName(scheme: 'p1' | 'p2', tier: Tier = 0): string {
  const base = scheme === 'p1' ? 'player' : 'player2';
  return tier ? `${base}_t${tier}` : base;
}

/**
 * Player tank. `scheme` swaps gold (P1) for teal (P2).
 * `tier` = weapon upgrade: 1 muzzle brake + vents, 2 twin barrels, 3 heavy twin guns + armour skirts.
 */
export function playerTank(scheme: 'p1' | 'p2' = 'p1', tier: Tier = 0): VoxelModel {
  const c = scheme === 'p1'
    ? { main: 'gold', dark: 'goldDark', light: 'goldLight' } as const
    : { main: 'teal', dark: 'tealDark', light: 'tealLight' } as const;
  const m = new VoxelModel(playerModelName(scheme, tier), 16, 16, 10);

  treads(m, { x0: 1, w: 3, y0: 1, y1: 14, h: 4 });
  // hull
  m.box(4, 2, 1, 7, 13, 3, c.dark);
  m.box(2, 1, 4, 7, 14, 4, c.main); // deck / fenders
  m.box(1, 2, 4, 1, 13, 4, c.dark); // fender lip
  m.set(1, 1, 4, null);
  // sloped front glacis
  m.box(2, 14, 4, 7, 14, 4, c.dark);
  m.box(4, 14, 2, 7, 14, 3, c.dark);
  m.set(4, 15, 3, c.light); // headlight
  m.set(3, 14, 4, c.light);
  // rear: exhaust + stowage
  m.box(3, 1, 5, 4, 2, 5, 'iron');
  m.set(3, 1, 6, 'ink');
  // turret: rounded octagon
  m.box(5, 5, 5, 7, 10, 7, c.main);
  m.box(4, 6, 5, 4, 9, 6, c.main);
  m.box(5, 5, 7, 7, 5, 7, null); // bevel top-back edge
  m.box(4, 6, 6, 4, 9, 6, c.dark);
  m.box(6, 7, 8, 7, 8, 8, c.light); // hatch
  m.set(6, 7, 8, 'silver');
  // stripe across turret
  m.box(5, 9, 5, 7, 9, 7, c.light);
  if (tier >= 3) {
    // armour skirts over the treads + raised turret ridge
    m.box(1, 3, 2, 1, 12, 3, 'silver');
    m.box(1, 3, 3, 1, 12, 3, 'steel');
    m.box(6, 6, 8, 7, 9, 8, c.dark);
    m.set(6, 7, 8, 'silver');
  }
  if (tier >= 1) {
    // cooling vents on the rear deck
    m.box(5, 2, 5, 6, 3, 5, 'ink');
    m.set(5, 2, 5, 'orange');
  }
  m.mirrorX();
  if (tier <= 1) {
    barrel(m, 7, 11, 15, 6, 2);
    m.box(7, 11, 6, 8, 11, 7, c.dark); // mantlet
    if (tier === 1) {
      m.box(6, 14, 6, 9, 14, 7, 'iron'); // muzzle brake
      m.box(7, 12, 7, 8, 12, 7, c.light); // bore stripe
    }
  } else if (tier === 2) {
    barrel(m, 6, 11, 15, 6, 1);
    barrel(m, 9, 11, 15, 6, 1);
    m.box(5, 11, 6, 10, 11, 7, c.dark);
  } else {
    barrel(m, 5, 11, 15, 6, 2, 'silver');
    barrel(m, 9, 11, 15, 6, 2, 'silver');
    m.box(4, 11, 5, 11, 11, 7, c.dark);
    m.box(5, 13, 8, 6, 13, 8, c.light);
    m.box(9, 13, 8, 10, 13, 8, c.light);
  }
  // antenna (left only, after mirror)
  m.box(5, 6, 8, 5, 6, 9, 'ink');
  return m;
}

/** Grunt: standard enemy. Boxy, single barrel, red bands. */
export function grunt(): VoxelModel {
  const m = new VoxelModel('grunt', 16, 16, 10);
  treads(m, { x0: 1, w: 3, y0: 1, y1: 14, h: 4 });
  m.box(4, 2, 1, 7, 13, 3, 'iron');
  m.box(2, 2, 4, 7, 13, 4, 'iron');
  m.box(2, 13, 4, 7, 13, 4, 'redDark');
  m.box(4, 14, 1, 7, 14, 3, 'redDark');
  // square turret
  m.box(4, 4, 5, 7, 10, 7, 'steel');
  m.box(4, 4, 7, 7, 10, 7, 'iron');
  m.box(4, 8, 5, 7, 8, 7, 'red'); // red band
  m.box(4, 4, 5, 4, 4, 7, 'slate');
  m.set(6, 6, 8, 'red'); m.set(7, 6, 8, 'red');
  m.mirrorX();
  barrel(m, 7, 11, 15, 6, 2, 'steel');
  // eye slit
  m.box(5, 11, 6, 6, 11, 6, 'redLight');
  m.box(9, 11, 6, 10, 11, 6, 'redLight');
  return m;
}

/** Scout: fast & low, narrow wedge, twin needle guns. */
export function scout(): VoxelModel {
  const m = new VoxelModel('scout', 16, 16, 8);
  treads(m, { x0: 2, w: 2, y0: 2, y1: 13, h: 3 });
  // wedge hull: narrower toward the front
  m.box(4, 2, 1, 7, 12, 3, 'iron');
  m.box(3, 2, 3, 7, 10, 3, 'slate');
  m.box(5, 13, 1, 7, 13, 2, 'iron');
  m.box(6, 14, 1, 7, 14, 1, 'red');
  // red racing stripe + nose
  m.box(7, 2, 4, 7, 12, 4, 'red');
  m.box(5, 4, 4, 6, 9, 4, 'iron');
  // cockpit dome
  m.box(6, 5, 5, 7, 8, 5, 'steel');
  m.box(7, 6, 6, 7, 7, 6, 'redLight');
  // tail fins
  m.box(3, 1, 3, 3, 2, 5, 'red');
  m.set(3, 1, 5, 'redLight');
  m.mirrorX();
  // twin needle guns on the sides
  m.box(4, 10, 4, 4, 15, 4, 'silver');
  m.box(11, 10, 4, 11, 15, 4, 'silver');
  m.set(4, 15, 4, 'ink'); m.set(11, 15, 4, 'ink');
  return m;
}

/** Bruiser: heavy, tall, violet armour skirts, twin thick cannons. */
export function bruiser(): VoxelModel {
  const m = new VoxelModel('bruiser', 16, 16, 12);
  treads(m, { x0: 1, w: 3, y0: 1, y1: 14, h: 4 });
  // armour skirts over treads
  m.box(1, 2, 2, 1, 13, 4, 'violetDark');
  m.box(1, 2, 2, 1, 13, 2, 'violet');
  for (let y = 4; y <= 12; y += 4) m.set(1, y, 3, 'steel'); // bolts
  m.box(2, 1, 5, 7, 14, 5, 'violet');
  m.box(4, 2, 1, 7, 13, 4, 'iron');
  m.box(3, 15, 1, 7, 15, 3, 'violetDark'); // ram plate
  m.box(3, 15, 2, 7, 15, 2, 'steel');
  // big turret
  m.box(3, 4, 6, 7, 11, 9, 'violetDark');
  m.box(4, 5, 10, 7, 10, 10, 'violet');
  m.box(3, 4, 9, 3, 11, 9, 'violet');
  m.box(4, 11, 7, 7, 11, 7, 'red'); // visor
  m.set(5, 11, 7, 'redLight');
  // commander cupola
  m.box(4, 6, 11, 5, 7, 11, 'iron');
  m.set(4, 6, 11, 'red');
  m.mirrorX();
  // twin cannons
  barrel(m, 5, 12, 15, 7, 2, 'iron');
  barrel(m, 9, 12, 15, 7, 2, 'iron');
  m.box(5, 15, 7, 6, 15, 8, 'ink'); m.box(9, 15, 7, 10, 15, 8, 'ink');
  return m;
}

/** Sapper: demolition tank. Hazard-striped dozer blade, stubby mortar. */
export function sapper(): VoxelModel {
  const m = new VoxelModel('sapper', 16, 16, 11);
  treads(m, { x0: 1, w: 3, y0: 1, y1: 13, h: 4 });
  m.box(4, 2, 1, 7, 12, 3, 'iron');
  m.box(2, 2, 4, 7, 12, 4, 'slate');
  // dozer blade with hazard stripes
  m.box(1, 15, 0, 7, 15, 4, (x, _y, z) => ((x + z) % 4 < 2 ? 'orange' : 'ink'));
  m.box(1, 14, 0, 7, 14, 0, 'iron');
  m.box(3, 13, 2, 3, 14, 3, 'steel'); // blade arms
  // stubby mortar housing
  m.box(4, 5, 5, 7, 10, 7, 'iron');
  m.box(4, 5, 5, 4, 10, 5, 'orange');
  m.box(5, 4, 5, 7, 4, 6, 'red'); // rear tanks
  m.mirrorX();
  // mortar tube stepping up toward the front
  m.box(6, 8, 7, 9, 10, 8, 'slate');
  m.box(6, 10, 8, 9, 12, 9, 'steel');
  m.box(6, 12, 9, 9, 13, 10, 'steel');
  m.box(7, 13, 10, 8, 13, 10, 'ink');
  m.box(7, 12, 10, 8, 12, 10, 'iron');
  // warning beacon
  m.set(4, 6, 8, 'orange');
  return m;
}

/** Shell / bullet. */
export function shell(): VoxelModel {
  const m = new VoxelModel('shell', 2, 4, 2);
  m.box(0, 0, 0, 1, 2, 1, 'goldLight');
  m.box(0, 3, 0, 1, 3, 1, 'white');
  m.box(0, 0, 0, 1, 0, 1, 'orange');
  return m;
}
