// Generates public/models/*.vox + manifest.json from the code-authored models in src/art.
// Run: npm run art   (Node ≥22.18 strips TS types natively)
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { allModels } from '../src/art/index.ts';

const out = join(import.meta.dirname, '..', 'public', 'models');
mkdirSync(out, { recursive: true });

const manifest: Record<string, { name: string; size: [number, number, number]; voxels: number }[]> = {};
for (const [group, models] of Object.entries(allModels())) {
  manifest[group] = [];
  for (const m of models) {
    writeFileSync(join(out, `${m.name}.vox`), m.toVox());
    manifest[group].push({ name: m.name, size: [m.sx, m.sy, m.sz], voxels: m.count() });
    console.log(`${group.padEnd(9)} ${m.name.padEnd(14)} ${m.sx}×${m.sy}×${m.sz}  ${m.count()} voxels`);
  }
}
writeFileSync(join(out, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
