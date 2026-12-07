import * as THREE from 'three';
import { VOXLoader, buildMesh } from 'three/examples/jsm/loaders/VOXLoader.js';
import { PALETTE } from './art/palette';

/** Model gallery: one WebGL canvas, scissored into a viewport per cell (avoids context limits). */

type Manifest = Record<string, { name: string; size: [number, number, number]; voxels: number }[]>;

const VOXEL = 1 / 16; // world units per voxel (1 tile = 16 voxels)
const base = `${import.meta.env.BASE_URL}models/`;
const loader = new VOXLoader();

async function loadModel(name: string): Promise<THREE.Mesh> {
  const buf = await (await fetch(`${base}${name}.vox`)).arrayBuffer();
  const chunk = loader.parse(buf).chunks[0];
  const mesh = buildMesh(chunk);
  mesh.geometry.translate(0, chunk.size.z / 2, 0); // sit on y = 0
  mesh.scale.setScalar(VOXEL);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  (mesh.material as THREE.MeshStandardMaterial).roughness = 0.85;
  return mesh;
}

function lights(scene: THREE.Scene, shadowSize: number): void {
  scene.add(new THREE.HemisphereLight(0xffffff, 0x404858, 1.6));
  const sun = new THREE.DirectionalLight(0xfff2dd, 2.2);
  sun.position.set(-4, 10, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const s = sun.shadow.camera;
  s.left = s.bottom = -shadowSize;
  s.right = s.top = shadowSize;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.01;
  scene.add(sun);
}

interface View {
  el: HTMLElement;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  spin?: THREE.Object3D;
}

const views: View[] = [];

function turntable(el: HTMLElement, mesh: THREE.Mesh, size: [number, number, number], baseAngle: number): View {
  const scene = new THREE.Scene();
  lights(scene, 2);
  const pivot = new THREE.Group();
  pivot.add(mesh);
  pivot.userData.base = baseAngle;
  scene.add(pivot);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(2, 48), new THREE.ShadowMaterial({ opacity: 0.35 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  const r = (Math.max(size[0], size[1], size[2]) * VOXEL) / 2;
  const camera = new THREE.PerspectiveCamera(30, 1, 0.01, 50);
  camera.position.set(0, r * 2.4 + 0.3, r * 3.4 + 0.4);
  camera.lookAt(0, (size[2] * VOXEL) / 3, 0);
  return { el, scene, camera, spin: pivot };
}

async function diorama(el: HTMLElement): Promise<View> {
  const scene = new THREE.Scene();
  lights(scene, 6);
  const W = 9, H = 6;
  const names = ['floor', 'brick', 'steel', 'water_0', 'foliage', 'mud', 'core', 'player', 'player2',
    'grunt', 'scout', 'bruiser', 'sapper', 'shell', 'pu_shield', 'pu_emp'];
  const m = Object.fromEntries(await Promise.all(names.map(async (n) => [n, await loadModel(n)] as const)));
  const put = (name: string, x: number, z: number, rotY = 0, y = 0) => {
    const o = m[name].clone();
    o.position.set(x - W / 2, y, z - H / 2);
    o.rotation.y = rotY;
    scene.add(o);
    return o;
  };
  // map legend: # brick, S steel, ~ water, " foliage, m mud, C core
  const rows = [
    '#..S...~~',
    '#.."".m~~',
    '...""mm..',
    '.SS......',
    '...#CC#..',
    '...#CC#..',
  ];
  rows.forEach((row, z) => [...row].forEach((ch, x) => {
    const cx = x + 0.5, cz = z + 0.5;
    if (ch === '~') put('water_0', cx, cz);
    else if (ch === 'm') put('mud', cx, cz);
    else put('floor', cx, cz);
    if (ch === '#' || ch === 'S') {
      const block = ch === '#' ? 'brick' : 'steel';
      for (const [dx, dz] of [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]]) put(block, cx + dx, cz + dz, 0, VOXEL);
    }
    if (ch === '"') put('foliage', cx, cz, 0, VOXEL);
  }));
  put('core', 5, 5, 0, VOXEL);
  put('player', 7.5, 4.5, 0, VOXEL);
  put('player2', 2.5, 4.0, Math.PI / 2, VOXEL);
  put('grunt', 1.5, 1.5, Math.PI, VOXEL);
  put('scout', 5.5, 0.6, -Math.PI / 2, VOXEL);
  put('bruiser', 8.4, 3.0, Math.PI, VOXEL);
  put('sapper', 2.5, 0.6, Math.PI, VOXEL);
  put('shell', 7.5, 3.2, 0, 0.35);
  put('pu_shield', 4.5, 3.3, 0, 0.25);
  put('pu_emp', 6.6, 1.6, 0, 0.25);
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  camera.position.set(0, 7.2, 5.4);
  camera.lookAt(0, 0, 0.2);
  return { el, scene, camera };
}

/** Player classes side by side, in profile and from the game camera. */
async function lineup(el: HTMLElement): Promise<View> {
  const scene = new THREE.Scene();
  lights(scene, 6);
  const ids = ['vanguard', 'dart', 'bulwark', 'lance', 'breacher', 'skiff', 'howler', 'wrench'];
  const meshes = await Promise.all(ids.map((id) => loadModel(`cls_${id}`)));
  meshes.forEach((mesh, i) => {
    const side = mesh.clone();
    side.position.set((i - 3.5) * 1.15, 0, -0.7);
    side.rotation.y = -Math.PI / 2;
    const top = mesh.clone();
    top.position.set((i - 3.5) * 1.15, 0, 0.7);
    top.rotation.y = Math.PI;
    scene.add(side, top);
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(12, 4), new THREE.ShadowMaterial({ opacity: 0.35 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  camera.position.set(0, 3.9, 4.3);
  camera.lookAt(0, 0, 0.1);
  return { el, scene, camera };
}

async function main(): Promise<void> {
  const canvas = document.getElementById('c') as HTMLCanvasElement;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(window.devicePixelRatio);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setScissorTest(true);

  const pal = document.getElementById('palette')!;
  for (const [name, hex] of Object.entries(PALETTE)) {
    const i = document.createElement('i');
    i.style.background = `#${hex.toString(16).padStart(6, '0')}`;
    i.title = name;
    pal.appendChild(i);
  }

  const manifest: Manifest = await (await fetch(`${base}manifest.json`)).json();
  const groups = document.getElementById('groups')!;
  for (const [group, items] of Object.entries(manifest)) {
    const h = document.createElement('h2');
    h.textContent = group;
    const grid = document.createElement('div');
    grid.className = 'grid';
    groups.append(h, grid);
    for (const item of items) {
      const cell = document.createElement('div');
      cell.className = 'cell';
      cell.innerHTML = `<span>${item.name}</span><small>${item.size.join('×')}</small>`;
      grid.appendChild(cell);
      // tanks: show the front three-quarter; everything else faces the camera
      views.push(turntable(cell, await loadModel(item.name), item.size, group === 'tanks' || group === 'classes' ? Math.PI - 0.6 : -0.4));
    }
  }
  const lu = document.querySelector('[data-lineup]') as HTMLElement | null;
  if (lu) views.unshift(await lineup(lu));
  views.unshift(await diorama(document.querySelector('[data-diorama]') as HTMLElement));

  const timer = new THREE.Timer();
  function frame(now?: number): void {
    timer.update(now);
    const t = timer.getElapsed();
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (canvas.width !== Math.floor(w * renderer.getPixelRatio()) || canvas.height !== Math.floor(h * renderer.getPixelRatio()))
      renderer.setSize(w, h, false);
    renderer.setScissor(0, 0, w, h);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    for (const v of views) {
      const r = v.el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > h || r.right < 0 || r.left > w) continue;
      const y = h - r.bottom;
      renderer.setViewport(r.left, y, r.width, r.height);
      renderer.setScissor(r.left, y, r.width, r.height);
      renderer.setClearColor(0x1f2229, 1);
      renderer.clear();
      v.camera.aspect = r.width / r.height;
      v.camera.updateProjectionMatrix();
      if (v.spin) v.spin.rotation.y = v.spin.userData.base + Math.sin(t * 0.6) * 0.5;
      renderer.render(v.scene, v.camera);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  document.body.dataset.ready = '1';
}

main();
