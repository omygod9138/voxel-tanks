import type { ColorName } from '../palette.ts';
import { VoxelModel } from '../voxel.ts';

/**
 * Power-up tokens: 12×3×12 standing badges, front face = −y (toward camera).
 * In-game they hover and spin. Icon bitmaps are 8×8, stamped 1 voxel proud.
 */

export type PowerUpId = 'shellPlus' | 'shield' | 'freeze' | 'fortify' | 'emp' | 'repair';

interface Icon {
  rim: ColorName;
  rows: string[];
  key: Record<string, ColorName>;
}

const ICONS: Record<PowerUpId, Icon> = {
  shellPlus: {
    rim: 'gold',
    key: { a: 'goldLight', b: 'gold', c: 'goldDark', w: 'white' },
    rows: [
      '...ww...',
      '..waaw..',
      '..aaab..',
      '..aabb..',
      '..abbc..',
      '..abbc..',
      '.cccccc.',
      '..cccc..',
    ],
  },
  shield: {
    rim: 'cyan',
    key: { a: 'cyan', b: 'tealLight', w: 'white' },
    rows: [
      '.aaaaaa.',
      'aawbbbaa',
      'awbbbbba',
      'abbbbbba',
      'abbbbbba',
      '.abbbba.',
      '..abba..',
      '...aa...',
    ],
  },
  freeze: {
    rim: 'foam',
    key: { a: 'white', b: 'foam' },
    rows: [
      'a..b..a.',
      '.a.b.a..',
      '..aba...',
      'bbbabbb.',
      '..aba...',
      '.a.b.a..',
      'a..b..a.',
      '........',
    ],
  },
  fortify: {
    rim: 'steel',
    key: { a: 'silver', b: 'steel', c: 'iron', r: 'brick' },
    rows: [
      'a.a..a.a',
      'aaa..aaa',
      'abbbbbba',
      'abrrrrba',
      'abrrrrba',
      'abr..rba',
      'abr..rba',
      'cccccccc',
    ],
  },
  emp: {
    rim: 'magenta',
    key: { a: 'magenta', w: 'white' },
    rows: [
      '....aaa.',
      '...aaa..',
      '..aaa...',
      '.awwwww.',
      '...www..',
      '..aaa...',
      '.aa.....',
      'a.......',
    ],
  },
  repair: {
    rim: 'red',
    key: { a: 'red', b: 'redLight', w: 'white' },
    rows: [
      '.aa..aa.',
      'abbaabba',
      'abwbbbba',
      'abbbbbba',
      '.abbbba.',
      '..abba..',
      '...aa...',
      '........',
    ],
  },
};

export const POWER_UP_IDS = Object.keys(ICONS) as PowerUpId[];

export function powerUp(id: PowerUpId): VoxelModel {
  const icon = ICONS[id];
  const m = new VoxelModel(`pu_${id}`, 12, 3, 12);
  // rounded-square badge: dark face, coloured rim
  m.box(0, 1, 0, 11, 2, 11, (x, _y, z) => {
    const corner = (x === 0 || x === 11) && (z === 0 || z === 11);
    if (corner) return null;
    const rim = x === 0 || x === 11 || z === 0 || z === 11;
    return rim ? icon.rim : 'ink';
  });
  m.stamp(icon.rows, icon.key, 2, 0, 2, 'xz', 1);
  return m;
}
