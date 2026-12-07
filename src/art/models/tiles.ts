import type { ColorName } from '../palette.ts';
import { hash3, VoxelModel } from '../voxel.ts';

/**
 * Map tiles. A tile is 16×16 voxels. Walls (brick, steel) are authored as one
 * 8×8 sub-block because each sub-block is destroyed separately (2×2 per tile).
 */

export const WALL_HEIGHT = 12;

/** Brick sub-block: staggered courses, mortar joints, colour noise. */
export function brickBlock(): VoxelModel {
  const m = new VoxelModel('brick', 8, 8, WALL_HEIGHT);
  m.box(0, 0, 0, 7, 7, WALL_HEIGHT - 1, (x, y, z) => {
    const course = Math.floor(z / 3);
    if (z % 3 === 2 && z !== WALL_HEIGHT - 1) return 'mortar';
    const along = x + y + (course % 2 ? 2 : 0);
    if (along % 4 === 3) return 'mortar';
    const brickId = Math.floor(along / 4);
    const r = hash3(brickId, course, x === 0 || x === 7 ? 1 : 0, 7);
    return r < 0.2 ? 'brickDark' : r > 0.85 ? 'brickLight' : 'brick';
  });
  // top: bricks laid flat
  m.box(0, 0, WALL_HEIGHT - 1, 7, 7, WALL_HEIGHT - 1, (x, y) => {
    if (y % 4 === 3) return 'mortar';
    const r = hash3(Math.floor(x / 4) + (Math.floor(y / 4) % 2), Math.floor(y / 4), 9);
    return r < 0.3 ? 'brickDark' : r > 0.8 ? 'brickLight' : 'brick';
  });
  // chipped corner for character
  m.set(7, 7, WALL_HEIGHT - 1, null);
  return m;
}

/** Steel sub-block: bevelled plate with rivets and a cross seam. */
export function steelBlock(): VoxelModel {
  const m = new VoxelModel('steel', 8, 8, WALL_HEIGHT);
  const top = WALL_HEIGHT - 1;
  m.box(0, 0, 0, 7, 7, top, (x, y, z) => {
    const edge = x === 0 || x === 7 || y === 0 || y === 7;
    if (z === 0) return 'iron';
    if (z === top) return edge ? 'silver' : 'steel';
    if (edge && (z === 4 || z === 8)) return 'iron'; // horizontal seams
    return 'steel';
  });
  // bevel: drop the very top edge ring one shade and corner voxels
  for (const [x, y] of [[0, 0], [7, 0], [0, 7], [7, 7]]) m.set(x, y, top, null);
  // rivets on top
  for (const [x, y] of [[2, 2], [5, 2], [2, 5], [5, 5]]) m.set(x, y, top, 'white');
  m.box(3, 3, top, 4, 4, top, 'iron');
  // rivets on faces
  for (const z of [2, 6, 10]) {
    for (const s of [1, 6]) {
      m.set(s, 0, z, 'silver'); m.set(s, 7, z, 'silver');
      m.set(0, s, z, 'silver'); m.set(7, s, z, 'silver');
    }
  }
  return m;
}

/** Water: 2-voxel deep flat tile, two frames for a ripple animation. */
export function water(frame: 0 | 1): VoxelModel {
  const m = new VoxelModel(`water_${frame}`, 16, 16, 2);
  m.box(0, 0, 0, 15, 15, 0, 'waterDeep');
  m.box(0, 0, 1, 15, 15, 1, (x, y) => {
    const wave = (x + 2 * y + frame * 3) % 8;
    if (wave === 0 && hash3(x, y, frame, 3) > 0.25) return 'foam';
    if (wave === 1 || wave === 7) return 'water';
    return hash3(x, y, 1, frame) > 0.92 ? 'foam' : 'water';
  });
  // a couple of darker holes so the surface isn't flat
  for (let i = 0; i < 6; i++) {
    const x = Math.floor(hash3(i, frame, 1, 11) * 16);
    const y = Math.floor(hash3(i, frame, 2, 11) * 16);
    m.set(x, y, 1, null);
  }
  return m;
}

/** Foliage: lumpy bush mass that hides tanks (fills tile up to ~14 high). */
export function foliage(): VoxelModel {
  const m = new VoxelModel('foliage', 16, 16, 14);
  const blobs: [number, number, number, number][] = [
    [4, 4, 5, 5], [11, 4, 6, 5], [4, 11, 6, 5.5], [11, 11, 5, 5],
    [8, 8, 8, 5.5], [8, 2, 4, 4], [2, 8, 4, 4], [14, 9, 4, 4], [8, 14, 4, 4],
  ];
  for (let z = 0; z < 14; z++)
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++) {
        let inside = false;
        for (const [bx, by, bz, r] of blobs) {
          const d = (x + 0.5 - bx) ** 2 + (y + 0.5 - by) ** 2 + ((z + 0.5 - bz) * 1.1) ** 2;
          if (d < r * r) { inside = true; break; }
        }
        if (!inside) continue;
        const n = hash3(x, y, z, 5);
        if (n < 0.06) continue; // gaps so it reads as leaves
        const shade: ColorName = z > 9 && n > 0.45 ? 'leafLight' : n < 0.3 || z < 3 ? 'leafDark' : 'leaf';
        m.set(x, y, z, shade);
      }
  // a few flowers
  for (const [x, y] of [[5, 11], [12, 5], [9, 9]]) {
    for (let z = 13; z >= 0; z--) if (m.get(x, y, z)) { m.set(x, y, z, 'goldLight'); break; }
  }
  return m;
}

/** Mud: low, lumpy, with tread ruts — tanks slow down here. */
export function mud(): VoxelModel {
  const m = new VoxelModel('mud', 16, 16, 3);
  m.box(0, 0, 0, 15, 15, 0, (x, y) => (hash3(x, y, 0, 2) > 0.7 ? 'mudDark' : 'mud'));
  m.box(0, 0, 1, 15, 15, 1, (x, y) => {
    if (x === 4 || x === 5 || x === 10 || x === 11) return null; // ruts
    const n = hash3(x, y, 1, 4);
    return n > 0.35 ? (n > 0.85 ? 'mudDark' : 'mud') : null;
  });
  for (let i = 0; i < 5; i++) {
    const x = Math.floor(hash3(i, 0, 0, 21) * 14) + 1;
    const y = Math.floor(hash3(i, 1, 0, 21) * 14) + 1;
    if (x >= 4 && x <= 5) continue;
    if (x >= 10 && x <= 11) continue;
    m.set(x, y, 2, 'mud');
  }
  // puddle
  m.box(12, 2, 1, 14, 4, 1, 'slate');
  m.set(13, 3, 1, 'iron');
  return m;
}

/** Plain floor tile (empty ground). */
export function floor(): VoxelModel {
  const m = new VoxelModel('floor', 16, 16, 1);
  m.box(0, 0, 0, 15, 15, 0, (x, y) => {
    if (x === 0 || y === 0) return 'ink';
    return hash3(x, y, 0, 8) > 0.96 ? 'iron' : 'slate';
  });
  return m;
}
