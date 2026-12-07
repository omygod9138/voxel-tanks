import { describe, expect, it } from 'vitest';
import { VOXLoader } from 'three/examples/jsm/loaders/VOXLoader.js';
import { allModels, colorIndex, PALETTE, VoxelModel } from '../src/art/index.ts';

describe('voxel art', () => {
  it('palette has 32 colours', () => {
    expect(Object.keys(PALETTE)).toHaveLength(32);
  });

  it('round-trips through three.js VOXLoader', () => {
    const m = new VoxelModel('t', 3, 4, 5).set(1, 2, 3, 'gold').set(0, 0, 0, 'cyan');
    const vox = m.toVox();
    const { chunks } = new VOXLoader().parse(vox.buffer as ArrayBuffer);
    expect(chunks).toHaveLength(1);
    expect(chunks[0].size).toEqual({ x: 3, y: 4, z: 5 });
    const voxels = Array.from(chunks[0].data);
    expect(voxels).toEqual([0, 0, 0, colorIndex('cyan'), 1, 2, 3, colorIndex('gold')]);
    // palette entry for gold decodes back to the same RGB (loader reads little-endian ABGR)
    const hex = chunks[0].palette[colorIndex('gold')];
    const rgb = ((hex & 0xff) << 16) | (((hex >> 8) & 0xff) << 8) | ((hex >> 16) & 0xff);
    expect(rgb).toBe(PALETTE.gold);
  });

  it('models respect the tile scale (16 voxels per tile)', () => {
    const { tanks, classes, tiles, base, powerups } = allModels();
    expect(classes).toHaveLength(16);
    for (const t of [...tanks, ...classes].filter((m) => m.name !== 'shell')) {
      expect([t.sx, t.sy]).toEqual([16, 16]);
      // body stays inside the 14×14 footprint (1-voxel margin), except barrels/blades at the front
      for (let z = 0; z < t.sz; z++)
        for (let y = 0; y < 15; y++) {
          expect(t.get(0, y, z), `${t.name} x=0`).toBe(0);
          expect(t.get(15, y, z), `${t.name} x=15`).toBe(0);
        }
    }
    for (const t of tiles) expect(t.sx === 16 || t.sx === 8).toBe(true);
    expect([base[0].sx, base[0].sy]).toEqual([32, 32]);
    expect(powerups).toHaveLength(6);
    for (const m of Object.values(allModels()).flat()) expect(m.count()).toBeGreaterThan(0);
  });
});
