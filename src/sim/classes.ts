/**
 * Player tank classes. All-Rounder is the default; the others are picked before a stage.
 * Weapon tiers (Shell+) stack on top of a class.
 */

export type TankClassId = 'vanguard' | 'dart' | 'bulwark' | 'lance' | 'breacher' | 'skiff' | 'howler' | 'wrench';

export interface TankClass {
  id: TankClassId;
  name: string;
  role: string;
  /** Tiles per second. */
  speed: number;
  /** Hits it can take. */
  hp: number;
  /** Shell speed, tiles per second (×1.5 at weapon tier 1+). */
  shellSpeed: number;
  /** Ticks between shots. */
  cooldown: number;
  /** Shell range in tiles (shells fizzle after this). */
  range: number;
  /** Ticks frozen in place after changing direction (slow turret traverse). */
  turnDelay: number;
  /** Ignores the mud slowdown. */
  mudProof?: boolean;
  /** Hidden in foliage: enemy shells pass through it there. */
  stealth?: boolean;
  /** Crushes brick and foliage by driving into it. */
  rams?: boolean;
  /** Drives over water. */
  amphibious?: boolean;
  /** Shells win head-on clashes: they destroy enemy shells and fly on. */
  duelist?: boolean;
  /** Wide demolition shells: clear 2 tiles wide × 1 tile deep of brick per hit. */
  wideShells?: boolean;
  /** Weapon tier from which shells break steel (default 3). */
  steelAtTier?: number;
  /** Shells arc over walls and tanks and burst this many tiles ahead (minimum range). */
  lobRange?: number;
  /** Rebuilds base walls and can drop brick barriers (alt fire). */
  engineer?: boolean;
  blurb: string;
}

export const TANK_CLASSES: Record<TankClassId, TankClass> = {
  vanguard: {
    id: 'vanguard', name: 'All-Rounder', role: 'Main battle tank',
    speed: 3, hp: 1, shellSpeed: 9, cooldown: 15, range: 8, turnDelay: 0,
    blurb: 'Balanced speed, armour and reload.',
  },
  dart: {
    id: 'dart', name: 'Scout', role: 'Light tank',
    speed: 4.5, hp: 1, shellSpeed: 9, cooldown: 15, range: 6, turnDelay: 0, mudProof: true, stealth: true,
    blurb: 'Very fast, ignores mud, hidden in bushes. Short range. Dies in one hit.',
  },
  bulwark: {
    id: 'bulwark', name: 'Juggernaut', role: 'Heavy tank',
    speed: 2, hp: 4, shellSpeed: 8, cooldown: 20, range: 7, turnDelay: 0, rams: true,
    blurb: 'Takes 4 hits. Slow. Crushes brick and bushes it drives into.',
  },
  lance: {
    id: 'lance', name: 'Sniper', role: 'Tank destroyer',
    speed: 3, hp: 1, shellSpeed: 16, cooldown: 24, range: 16, turnDelay: 12, duelist: true,
    blurb: 'Longest range. Fast shells win head-on duels. Slow to turn.',
  },
  breacher: {
    id: 'breacher', name: 'Siege', role: 'Assault tank',
    speed: 2.5, hp: 2, shellSpeed: 7, cooldown: 30, range: 6, turnDelay: 0, wideShells: true, steelAtTier: 1,
    blurb: 'Wide shells carve 2-tile lanes. Breaks steel from Shell+ 1.',
  },
  skiff: {
    id: 'skiff', name: 'Amphibious', role: 'Specialist',
    speed: 3, hp: 1, shellSpeed: 9, cooldown: 15, range: 8, turnDelay: 0, amphibious: true,
    blurb: 'Drives across water.',
  },
  howler: {
    id: 'howler', name: 'Artillery', role: 'Specialist',
    speed: 2.5, hp: 1, shellSpeed: 7, cooldown: 45, range: 4, turnDelay: 0, lobRange: 4,
    blurb: 'Lobs shells over every wall, bursting 4 tiles ahead. Useless point-blank.',
  },
  wrench: {
    id: 'wrench', name: 'Engineer', role: 'Specialist',
    speed: 3, hp: 2, shellSpeed: 8, cooldown: 18, range: 7, turnDelay: 0, engineer: true,
    blurb: 'Rebuilds base walls nearby. K / Shift drops a brick barrier.',
  },
};

export const CLASS_ORDER: TankClassId[] = ['vanguard', 'dart', 'bulwark', 'lance', 'breacher', 'skiff', 'howler', 'wrench'];

/** Engineer: ticks between barrier drops, ticks per rebuilt wall sub-block, and rebuild reach (tiles from the Core). */
export const BARRIER_COOLDOWN = 180;
export const REPAIR_EVERY = 30;
export const REPAIR_RANGE = 5;
/** Artillery splash: tanks within this many tiles (per axis) of the burst take a hit. */
export const LOB_SPLASH = 1.2;
