import type { ColorName } from '../palette.ts';
import { VoxelModel } from '../voxel.ts';
import { barrel, treads } from './tanks.ts';

/**
 * Player tank classes (archetypes). Each class has its own silhouette so it reads
 * at game-camera distance; livery swaps gold (P1) / teal (P2) like the base tank.
 * 16×16 footprint, 14×14 body, front = +y. Draw the left half, then mirrorX.
 */

export type Scheme = 'p1' | 'p2';

export const CLASS_IDS = [
  'vanguard', // All-Rounder (main battle tank)
  'dart', // Scout / Flanker (light tank)
  'bulwark', // Juggernaut (heavy)
  'lance', // Sniper (tank destroyer)
  'breacher', // Siege / Breacher (assault)
  'skiff', // Amphibious
  'howler', // Artillery / Mortar
  'wrench', // Engineer / Support
] as const;
export type ClassId = (typeof CLASS_IDS)[number];

interface Livery { main: ColorName; dark: ColorName; light: ColorName }

function livery(s: Scheme): Livery {
  return s === 'p1'
    ? { main: 'gold', dark: 'goldDark', light: 'goldLight' }
    : { main: 'teal', dark: 'tealDark', light: 'tealLight' };
}

export function classModelName(id: ClassId, s: Scheme = 'p1'): string {
  return s === 'p1' ? `cls_${id}` : `cls_${id}_p2`;
}

/** All-Rounder: balanced proportions, angular turret with rear bustle, one medium gun. */
function vanguard(m: VoxelModel, c: Livery): void {
  treads(m, { x0: 1, w: 3, y0: 1, y1: 14, h: 4 });
  m.box(4, 2, 1, 7, 13, 3, c.dark);
  m.box(2, 2, 4, 7, 13, 4, c.main);
  m.box(1, 3, 4, 1, 12, 4, c.dark); // fender lip
  m.box(4, 14, 1, 7, 14, 3, c.dark); // glacis
  m.box(2, 14, 4, 7, 14, 4, c.dark);
  m.set(3, 14, 4, c.light); // headlight
  m.box(2, 4, 5, 2, 6, 5, 'iron'); // side stowage
  m.box(2, 9, 5, 2, 10, 5, 'iron');
  // angular turret + bustle
  m.box(4, 5, 5, 7, 10, 7, c.main);
  m.box(4, 5, 7, 4, 10, 7, c.dark); // roof edge
  m.box(5, 3, 5, 7, 4, 6, c.dark); // bustle
  m.box(4, 10, 5, 7, 10, 5, c.light); // front band
  m.box(6, 6, 8, 7, 8, 8, c.light); // hatch
  m.set(6, 7, 8, 'silver');
  m.mirrorX();
  barrel(m, 7, 11, 15, 6, 2, 'steel');
  m.box(6, 11, 5, 9, 11, 7, c.dark); // mantlet
  m.box(5, 4, 8, 5, 4, 9, 'ink'); // antenna
}

/** Scout / Flanker: very low, narrow tracks, wedge nose, booster glow, speed chevrons. */
function dart(m: VoxelModel, c: Livery): void {
  treads(m, { x0: 2, w: 2, y0: 2, y1: 13, h: 3 });
  m.box(4, 2, 1, 7, 12, 2, c.dark);
  m.box(3, 3, 3, 7, 11, 3, c.main);
  m.box(5, 13, 1, 7, 13, 2, c.dark); // wedge nose
  m.box(6, 14, 1, 7, 14, 1, c.main);
  m.set(5, 13, 3, c.light);
  // speed chevron on the deck
  m.set(4, 6, 3, c.light); m.set(5, 7, 3, c.light); m.set(6, 8, 3, c.light);
  // small set-back turret with canopy
  m.box(5, 4, 4, 7, 8, 4, c.main);
  m.box(6, 5, 5, 7, 7, 5, c.dark);
  m.set(7, 7, 5, 'cyan');
  // twin boosters
  m.box(3, 1, 2, 4, 1, 3, 'iron');
  m.set(4, 1, 2, 'orange');
  m.mirrorX();
  m.box(7, 9, 4, 8, 15, 4, 'steel'); // light gun
  m.box(7, 15, 4, 8, 15, 4, 'iron');
  m.box(4, 3, 5, 4, 3, 7, 'ink'); // whip antenna
  m.set(4, 3, 7, 'orange');
}

/** Juggernaut: tall, full armour skirts, ram plate, squat turret, short fat gun, armour pips. */
function bulwark(m: VoxelModel, c: Livery): void {
  treads(m, { x0: 1, w: 3, y0: 1, y1: 14, h: 4 });
  m.box(1, 2, 1, 1, 13, 5, c.dark); // skirts
  m.box(1, 2, 5, 1, 13, 5, c.main);
  for (let y = 3; y <= 12; y += 3) m.set(1, y, 3, 'steel'); // rivets
  m.box(4, 2, 1, 7, 13, 5, 'iron');
  m.box(1, 2, 6, 7, 13, 6, c.main); // deck
  m.box(2, 14, 1, 7, 14, 5, c.dark); // layered front armour
  m.box(2, 15, 1, 7, 15, 3, 'steel'); // ram
  m.box(2, 15, 2, 7, 15, 2, c.main);
  // squat turret
  m.box(3, 4, 7, 7, 11, 9, c.dark);
  m.box(4, 5, 10, 7, 10, 10, c.main);
  m.box(4, 12, 7, 7, 12, 9, 'iron'); // mantlet
  for (const y of [5, 7, 9]) m.set(3, y, 8, c.light); // armour pips
  m.mirrorX();
  m.box(6, 13, 7, 9, 15, 8, 'steel'); // short fat gun
  m.box(6, 15, 7, 9, 15, 8, 'iron');
  m.box(7, 15, 7, 8, 15, 8, 'ink');
  m.box(5, 6, 11, 6, 7, 11, 'iron'); // periscope cupola
}

/** Sniper: turretless casemate, thin tracks, very long gun with muzzle brake, cyan scope. */
function lance(m: VoxelModel, c: Livery): void {
  treads(m, { x0: 2, w: 2, y0: 1, y1: 13, h: 3 });
  m.box(4, 1, 1, 7, 12, 2, c.dark);
  m.box(3, 1, 3, 7, 11, 3, c.main);
  m.box(4, 12, 3, 7, 12, 3, c.dark);
  // sloped casemate, set back so the long gun reads
  m.box(4, 2, 4, 7, 7, 5, c.main);
  m.box(4, 8, 4, 7, 8, 4, c.main);
  m.box(5, 3, 6, 7, 6, 6, c.dark);
  m.box(4, 2, 5, 4, 7, 5, c.dark);
  m.box(4, 1, 4, 6, 1, 4, 'ink'); // engine grille
  m.mirrorX();
  m.box(7, 7, 5, 8, 15, 5, 'silver'); // long gun
  m.box(6, 7, 4, 9, 8, 5, c.dark); // gun shield
  m.box(7, 11, 6, 8, 11, 6, 'steel'); // fume extractor
  m.box(6, 14, 5, 9, 15, 5, 'iron'); // muzzle brake
  m.box(5, 3, 7, 5, 6, 7, 'iron'); // scope
  m.set(5, 7, 7, 'cyan');
}

/** Siege / Breacher: boxy hazard-striped turret, huge bell-mouth gun, shell rack, front spikes. */
function breacher(m: VoxelModel, c: Livery): void {
  treads(m, { x0: 1, w: 3, y0: 1, y1: 14, h: 4 });
  m.box(4, 2, 1, 7, 13, 3, 'iron');
  m.box(2, 2, 4, 7, 13, 4, c.main);
  m.box(4, 14, 1, 7, 14, 4, c.dark);
  m.set(2, 15, 2, 'silver'); m.set(4, 15, 2, 'silver'); // breaching spikes
  // shell rack on the rear deck
  m.box(2, 2, 5, 3, 3, 6, 'brickLight');
  m.box(2, 2, 7, 3, 3, 7, 'red');
  // boxy turret with hazard stripes
  m.box(3, 5, 5, 7, 10, 8, c.dark);
  m.box(4, 6, 9, 7, 9, 9, c.main);
  m.box(3, 5, 6, 3, 10, 7, (_x, y, z) => ((y + z) % 4 < 2 ? 'orange' : 'ink'));
  m.mirrorX();
  m.box(6, 11, 5, 9, 14, 8, 'steel'); // fat gun
  m.box(6, 13, 5, 9, 13, 8, 'orange');
  m.box(5, 15, 4, 10, 15, 9, 'iron'); // bell muzzle
  m.box(6, 15, 5, 9, 15, 8, 'ink');
  m.box(7, 15, 6, 8, 15, 7, 'orange'); // charge glow
}

/** Amphibious: boat-shaped hull, flotation pontoons, bow prow, rear propeller, snorkel. */
function skiff(m: VoxelModel, c: Livery): void {
  treads(m, { x0: 1, w: 3, y0: 2, y1: 13, h: 3 });
  // pontoons over the tracks
  m.box(1, 2, 2, 3, 13, 3, 'water');
  m.box(1, 2, 2, 1, 13, 2, 'foam'); // waterline
  m.box(1, 2, 4, 3, 13, 4, c.main);
  m.box(1, 2, 2, 1, 2, 4, null); m.box(1, 13, 2, 1, 13, 4, null); // round ends
  // boat hull + prow
  m.box(4, 1, 1, 7, 13, 4, c.dark);
  m.box(5, 14, 1, 7, 14, 4, c.dark);
  m.box(6, 15, 2, 7, 15, 4, c.main);
  m.box(4, 2, 5, 7, 12, 5, c.main); // deck
  // small round turret
  m.box(5, 6, 6, 7, 10, 7, c.main);
  m.box(5, 6, 7, 5, 10, 7, c.dark);
  m.box(6, 7, 8, 7, 8, 8, c.light);
  m.mirrorX();
  barrel(m, 7, 11, 15, 6, 1, 'steel');
  m.box(8, 11, 6, 8, 15, 6, 'steel');
  // rear propeller
  m.box(6, 0, 2, 9, 0, 2, 'iron'); m.box(7, 0, 1, 8, 0, 3, 'iron');
  m.box(7, 0, 2, 8, 0, 2, 'ink');
  m.box(4, 3, 6, 4, 3, 8, 'iron'); // snorkel
  m.set(4, 3, 8, 'ink');
}

/** Artillery / Mortar: open-top hull, big steep mortar tube, rear spades, ammo crates, no front gun. */
function howler(m: VoxelModel, c: Livery): void {
  treads(m, { x0: 1, w: 3, y0: 1, y1: 14, h: 4 });
  m.box(4, 2, 1, 7, 13, 3, 'iron');
  m.box(2, 2, 4, 7, 13, 4, c.main);
  m.box(4, 14, 1, 7, 14, 3, c.dark);
  // open-top compartment walls
  m.box(2, 2, 5, 7, 9, 6, c.dark);
  m.box(3, 3, 5, 7, 8, 6, null);
  m.box(2, 2, 6, 2, 9, 6, c.light);
  // rear stabiliser spades
  m.box(2, 0, 0, 3, 0, 2, 'iron');
  // ammo crates on the front deck
  m.box(3, 11, 5, 5, 13, 6, 'mud');
  m.box(3, 11, 6, 5, 13, 6, 'mudDark');
  m.mirrorX();
  // mortar tube rising steeply toward the front
  m.box(6, 4, 5, 9, 6, 6, 'iron');
  m.box(6, 5, 7, 9, 7, 8, 'slate');
  m.box(6, 6, 9, 9, 8, 10, 'slate');
  m.box(6, 7, 11, 9, 9, 12, 'steel');
  m.box(7, 8, 12, 8, 9, 12, 'ink');
  m.box(6, 6, 9, 9, 6, 9, 'orange'); // band
  m.box(12, 12, 5, 12, 13, 6, 'steel'); // rangefinder
  m.set(12, 14, 6, 'cyan');
}

/** Engineer / Support: crane with a carried brick, front bucket, cab, toolboxes, beacon. */
function wrench(m: VoxelModel, c: Livery): void {
  treads(m, { x0: 1, w: 3, y0: 1, y1: 13, h: 4 });
  m.box(4, 2, 1, 7, 12, 3, 'iron');
  m.box(2, 2, 4, 7, 12, 4, c.main);
  // front bucket
  m.box(2, 15, 0, 7, 15, 3, 'steel');
  m.box(2, 15, 0, 7, 15, 0, 'silver');
  m.box(2, 14, 0, 7, 14, 0, 'iron');
  m.box(3, 13, 2, 3, 14, 3, 'iron');
  // toolboxes
  m.box(2, 2, 5, 3, 4, 6, 'red');
  m.box(2, 3, 6, 3, 3, 6, 'silver');
  // cab
  m.box(4, 3, 5, 7, 7, 7, c.main);
  m.box(5, 7, 6, 7, 7, 6, 'cyan'); // windscreen
  m.box(4, 3, 7, 7, 7, 7, c.dark);
  m.mirrorX();
  m.set(6, 5, 8, 'orange'); m.set(9, 5, 8, 'cyan'); // beacons
  // crane: turntable, mast, boom, cable, carried brick
  m.box(9, 9, 5, 11, 11, 5, 'iron');
  m.box(10, 10, 6, 10, 10, 10, 'steel');
  m.box(10, 10, 11, 10, 14, 11, (_x, y) => (y % 2 ? c.light : 'ink'));
  m.box(10, 14, 9, 10, 14, 10, 'ink');
  m.box(9, 13, 7, 11, 15, 8, (x, y) => ((x + y) % 3 ? 'brick' : 'mortar'));
  m.box(10, 14, 8, 10, 14, 8, 'iron');
}

const BUILDERS: Record<ClassId, (m: VoxelModel, c: Livery) => void> = {
  vanguard, dart, bulwark, lance, breacher, skiff, howler, wrench,
};

const HEIGHT: Record<ClassId, number> = {
  vanguard: 10, dart: 8, bulwark: 12, lance: 9, breacher: 11, skiff: 9, howler: 13, wrench: 12,
};

export function classTank(id: ClassId, s: Scheme = 'p1'): VoxelModel {
  const m = new VoxelModel(classModelName(id, s), 16, 16, HEIGHT[id]);
  BUILDERS[id](m, livery(s));
  return m;
}
