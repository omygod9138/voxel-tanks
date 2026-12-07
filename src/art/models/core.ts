import { VoxelModel } from '../voxel.ts';

/** The Core: player base, 2×2 tiles (32×32 voxels). A reactor crystal on an armoured plinth. */
export function core(): VoxelModel {
  const S = 32;
  const m = new VoxelModel('core', S, S, 26);
  const c = (S - 1) / 2;
  const oct = (x: number, y: number, r: number) =>
    Math.abs(x - c) <= r && Math.abs(y - c) <= r && Math.abs(x - c) + Math.abs(y - c) <= r * 1.42;

  // plinth: 3 octagonal steps
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      if (oct(x, y, 14.5)) m.box(x, y, 0, x, y, 1, 'iron');
      if (oct(x, y, 12.5)) m.box(x, y, 2, x, y, 3, 'steel');
      if (oct(x, y, 9.5)) m.set(x, y, 4, 'silver');
    }
  // glowing ring of lights on the middle step
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++)
      if (oct(x, y, 12.5) && !oct(x, y, 11.5) && (x + y) % 3 === 0) m.set(x, y, 3, 'cyan');
  // gold trim on plinth corners (player colour = "ours")
  for (const [x, y] of [[6, 6], [25, 6], [6, 25], [25, 25]]) m.box(x, y, 2, x, y, 5, 'gold');

  // four pylons holding the crystal
  for (const [x, y] of [[10, 10], [20, 10], [10, 20], [20, 20]]) {
    m.box(x, y, 5, x + 1, y + 1, 12, 'iron');
    m.box(x, y, 13, x + 1, y + 1, 13, 'gold');
    m.box(x, y, 9, x + 1, y + 1, 9, 'cyan');
  }
  // energy rings
  for (const z of [8, 14]) {
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        const d = Math.hypot(x - c, y - c);
        if (d > 5 && d < 6.2) m.set(x, y, z, z === 8 ? 'cyan' : 'tealLight');
      }
  }
  // crystal: bipyramid, cyan with white core
  const mid = 15;
  for (let z = 6; z <= 25; z++) {
    const r = z <= mid ? (z - 6) * 0.55 : (25 - z) * 0.45;
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        const d = Math.abs(x - c) + Math.abs(y - c);
        if (d <= r + 0.5) {
          const facet = (x < c) !== (y < c);
          m.set(x, y, z, d < r - 1.5 ? 'white' : facet ? 'cyan' : 'tealLight');
        }
      }
  }
  return m;
}
