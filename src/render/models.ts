import * as THREE from 'three';
import { VOXLoader, buildMesh } from 'three/examples/jsm/loaders/VOXLoader.js';

/** World units per voxel: 16 voxels = 1 tile. */
export const VOXEL = 1 / 16;

export type ModelName =
  | 'player' | 'player_t1' | 'player_t2' | 'player_t3' | 'player2' | 'grunt' | 'scout' | 'bruiser' | 'sapper' | 'shell'
  | 'cls_dart' | 'cls_bulwark' | 'cls_lance' | 'cls_breacher' | 'cls_skiff' | 'cls_howler' | 'cls_wrench'
  | 'brick' | 'steel' | 'water_0' | 'water_1' | 'foliage' | 'mud' | 'floor' | 'core' | 'pu_shellPlus';

export const GAME_MODELS: ModelName[] = [
  'player', 'player_t1', 'player_t2', 'player_t3',
  'cls_dart', 'cls_bulwark', 'cls_lance', 'cls_breacher', 'cls_skiff', 'cls_howler', 'cls_wrench', 'grunt', 'shell', 'pu_shellPlus', 'brick', 'steel', 'water_0', 'water_1', 'foliage', 'mud', 'floor', 'core',
];

export type ModelSet = Record<ModelName, THREE.Mesh>;

/** Load .vox models from public/models. Each mesh sits on y = 0, centred on x/z, scaled to tile units. */
export async function loadModels(names: ModelName[] = GAME_MODELS): Promise<Partial<ModelSet>> {
  const loader = new VOXLoader();
  const base = `${import.meta.env.BASE_URL}models/`;
  const entries = await Promise.all(
    names.map(async (name) => {
      const res = await fetch(`${base}${name}.vox`);
      if (!res.ok) throw new Error(`model ${name}: HTTP ${res.status}`);
      const chunk = loader.parse(await res.arrayBuffer()).chunks[0];
      const mesh = buildMesh(chunk);
      mesh.geometry.translate(0, chunk.size.z / 2, 0);
      mesh.geometry.scale(VOXEL, VOXEL, VOXEL);
      (mesh.material as THREE.MeshStandardMaterial).roughness = 0.85;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      return [name, mesh] as const;
    }),
  );
  return Object.fromEntries(entries);
}
