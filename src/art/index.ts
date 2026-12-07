import { bruiser, grunt, playerTank, sapper, scout, shell, TIERS } from './models/tanks.ts';
import { brickBlock, floor, foliage, mud, steelBlock, water } from './models/tiles.ts';
import { CLASS_IDS, classTank } from './models/classes.ts';
import { core } from './models/core.ts';
import { POWER_UP_IDS, powerUp } from './models/powerups.ts';
import type { VoxelModel } from './voxel.ts';

export type AssetGroup = 'tanks' | 'classes' | 'tiles' | 'base' | 'powerups';

/** Every model in the game, grouped for the gallery. File = public/models/<name>.vox */
export function allModels(): Record<AssetGroup, VoxelModel[]> {
  return {
    tanks: [
      ...TIERS.map((t) => playerTank('p1', t)), ...TIERS.map((t) => playerTank('p2', t)), grunt(), scout(), bruiser(), sapper(), shell()],
    classes: [...CLASS_IDS.map((id) => classTank(id, 'p1')), ...CLASS_IDS.map((id) => classTank(id, 'p2'))],
    tiles: [brickBlock(), steelBlock(), water(0), water(1), foliage(), mud(), floor()],
    base: [core()],
    powerups: POWER_UP_IDS.map(powerUp),
  };
}

export { PALETTE, colorIndex, type ColorName } from './palette.ts';
export { VoxelModel } from './voxel.ts';
