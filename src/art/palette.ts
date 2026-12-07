/**
 * Shared 32-colour palette for every voxel model.
 * Index = MagicaVoxel colour index (1-based; 0 = empty).
 * Keep names stable: models refer to colours by name.
 */
export const PALETTE = {
  ink: 0x1b1d23,
  slate: 0x3a3f4b,
  iron: 0x5d6573,
  steel: 0x8b95a3,
  silver: 0xc4ccd6,
  white: 0xf2f4f7,
  // player 1 (gold)
  gold: 0xf2b632,
  goldDark: 0xc07f16,
  goldLight: 0xffe08a,
  // player 2 (teal, co-op)
  teal: 0x2fc4b2,
  tealDark: 0x1b8a80,
  tealLight: 0x8ef0e2,
  // enemy faction (red)
  red: 0xd6453d,
  redDark: 0x8f2a2a,
  redLight: 0xff8a75,
  // heavy armour (violet)
  violet: 0x8a4fd6,
  violetDark: 0x5a2f99,
  // brick
  brick: 0xb5562c,
  brickDark: 0x7e3a1e,
  brickLight: 0xd98455,
  mortar: 0xc9b79a,
  // water
  water: 0x2f6fd6,
  waterDeep: 0x1c4a9e,
  foam: 0x7fc4ff,
  // foliage
  leaf: 0x3f9a3a,
  leafDark: 0x24682a,
  leafLight: 0x8fd36a,
  // mud / ground
  mud: 0x6b4f2a,
  mudDark: 0x4a3519,
  // glow / fx
  cyan: 0x46e6ff,
  magenta: 0xff4fd8,
  orange: 0xff9f1c,
} as const;

export type ColorName = keyof typeof PALETTE;

export const COLOR_NAMES = Object.keys(PALETTE) as ColorName[];

/** 1-based MagicaVoxel index of a named colour. */
export function colorIndex(name: ColorName): number {
  return COLOR_NAMES.indexOf(name) + 1;
}
