import type { StageOptions } from '../sim';

export interface Stage extends StageOptions {
  name: string;
  /** `#` brick, `S` steel, `~` water, `"` foliage, `m` mud, `C` Core, `P` player spawn, `E` enemy spawn. */
  rows: string[];
}

export const STAGES: Stage[] = [
  {
    name: 'Stage 1',
    enemies: 12,
    lives: 3,
    rows: [
      'E......E.......E',
      '..##..SS..##....',
      '..##......##.~~.',
      '......""".......',
      '.SS..####..SS...',
      '.....#..#...mm..',
      '~~...#..#...""".',
      '.....####.......',
      '..##......##....',
      '..##..##..##....',
      '......#CC#..P...',
      '......#CC#......',
    ],
  },
];
