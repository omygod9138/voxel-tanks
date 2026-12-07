import * as THREE from 'three';
import { Tile, type Dir, type SimEvent, type Tank, type World } from '../sim';
import { PALETTE } from '../art/palette';
import { loadModels, VOXEL, type ModelSet } from './models';
import { Particles } from './particles';

const DIR_ROT: Record<Dir, number> = { up: 0, down: Math.PI, left: Math.PI / 2, right: -Math.PI / 2 };
const P = PALETTE;
const PLAYER_TIER_MODELS = ['player', 'player_t1', 'player_t2', 'player_t3'] as const;

/** All-Rounder keeps the weapon-tier models; other classes show their own model (tier is on the HUD). */
function tankModel(t: Tank): keyof ModelSet {
  if (t.kind !== 'player') return 'grunt';
  if (t.cls === 'vanguard') return PLAYER_TIER_MODELS[Math.min(t.tier, 3)];
  return `cls_${t.cls}` as keyof ModelSet;
}

/** Voxel renderer. Reads sim state, never writes it. */
export class SceneRenderer {
  readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly particles = new Particles();
  private mapGroup = new THREE.Group();
  private readonly subMeshes = new Map<number, THREE.Mesh>();
  private readonly waterFrames: [THREE.Group, THREE.Group] = [new THREE.Group(), new THREE.Group()];
  private readonly tankMeshes = new Map<string, THREE.Object3D>();
  private readonly bulletMeshes = new Map<number, THREE.Object3D>();
  private readonly powerUpMeshes = new Map<number, THREE.Object3D>();
  private readonly foliageMeshes = new Map<number, THREE.Object3D>();
  private time = 0;
  private world!: World;

  private constructor(private readonly models: ModelSet, container: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(window.devicePixelRatio);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    container.appendChild(this.renderer.domElement);

    this.scene.background = new THREE.Color(0x15171c);
    this.camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
    this.scene.add(this.particles.mesh);
    window.addEventListener('resize', () => this.resize());
  }

  static async create(world: World, container: HTMLElement = document.body): Promise<SceneRenderer> {
    const r = new SceneRenderer((await loadModels()) as ModelSet, container);
    r.setWorld(world);
    return r;
  }

  /** (Re)build everything for a new world, e.g. on stage start / restart. */
  setWorld(world: World): void {
    this.world = world;
    this.scene.remove(this.mapGroup);
    this.mapGroup = new THREE.Group();
    this.scene.add(this.mapGroup);
    this.subMeshes.clear();
    this.tankMeshes.clear();
    this.bulletMeshes.clear();
    this.powerUpMeshes.clear();
    this.foliageMeshes.clear();
    this.waterFrames[0] = new THREE.Group();
    this.waterFrames[1] = new THREE.Group();
    this.mapGroup.add(...this.waterFrames);
    this.buildLights();
    this.buildMap();
    this.resize();
  }

  private buildLights(): void {
    const { width: w, height: h } = this.world;
    this.mapGroup.add(new THREE.HemisphereLight(0xffffff, 0x404858, 1.5));
    const sun = new THREE.DirectionalLight(0xfff2dd, 2.2);
    sun.position.set(w / 2 - 6, 14, h / 2 + 6);
    sun.target.position.set(w / 2, 0, h / 2);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const s = sun.shadow.camera;
    s.left = s.bottom = -Math.max(w, h) * 0.75;
    s.right = s.top = Math.max(w, h) * 0.75;
    s.far = 60;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.02;
    this.mapGroup.add(sun, sun.target);
  }

  private place(name: keyof ModelSet, x: number, z: number, y = 0, parent: THREE.Object3D = this.mapGroup): THREE.Mesh {
    const m = this.models[name].clone();
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }

  private placeSub(si: number, tile: Tile): void {
    const W = this.world.width * 2;
    const sx = si % W, sy = Math.floor(si / W);
    const m = this.place(tile === Tile.Brick ? 'brick' : 'steel', sx / 2 + 0.25, sy / 2 + 0.25, VOXEL);
    m.userData.brick = tile === Tile.Brick;
    this.subMeshes.set(si, m);
  }

  private buildMap(): void {
    const { width, height, tiles } = this.world;
    // border frame under the map
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.5, 0.25, height + 0.5),
      new THREE.MeshStandardMaterial({ color: P.ink }),
    );
    frame.position.set(width / 2, -0.13, height / 2);
    frame.receiveShadow = true;
    this.mapGroup.add(frame);

    let coreX = 0, coreZ = 0, coreN = 0;
    tiles.forEach((tile, i) => {
      const tx = i % width, ty = Math.floor(i / width);
      const cx = tx + 0.5, cz = ty + 0.5;
      if (tile === Tile.Water) {
        this.place('water_0', cx, cz, 0, this.waterFrames[0]);
        this.place('water_1', cx, cz, 0, this.waterFrames[1]);
        return;
      }
      this.place(tile === Tile.Mud ? 'mud' : 'floor', cx, cz);
      if (tile === Tile.Foliage) this.foliageMeshes.set(i, this.place('foliage', cx, cz, VOXEL));
      if (tile === Tile.Core) { coreX += cx; coreZ += cz; coreN++; }
      if (tile === Tile.Brick || tile === Tile.Steel) {
        for (let dy = 0; dy < 2; dy++)
          for (let dx = 0; dx < 2; dx++) {
            const si = (ty * 2 + dy) * width * 2 + tx * 2 + dx;
            if (this.world.sub[si]) this.placeSub(si, tile);
          }
      }
    });
    if (coreN) this.place('core', coreX / coreN, coreZ / coreN, VOXEL).name = 'core';
  }

  private resize(): void {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    // back the camera off along its 55° view line until all map corners (and wall tops) are on screen
    const { width, height } = this.world;
    const tilt = THREE.MathUtils.degToRad(55);
    const target = new THREE.Vector3(width / 2, 0, height / 2 + 0.3);
    const corners = [0, width].flatMap((x) => [0, height].flatMap((z) => [0, 0.8].map((y) => new THREE.Vector3(x, y, z))));
    const v = new THREE.Vector3();
    for (let dist = 8; dist < 80; dist += 0.25) {
      this.camera.position.set(target.x, Math.sin(tilt) * dist, target.z + Math.cos(tilt) * dist);
      this.camera.lookAt(target);
      this.camera.updateProjectionMatrix();
      this.camera.updateMatrixWorld();
      if (corners.every((c) => { v.copy(c).project(this.camera); return Math.abs(v.x) < 0.96 && Math.abs(v.y) < 0.9; })) break;
    }
    this.camera.updateProjectionMatrix();
  }

  /** Feed sim events from the ticks since the last frame (explosions, debris). */
  handle(events: SimEvent[]): void {
    for (const e of events) {
      if (e.type === 'explode') {
        const n = e.big ? 60 : 12;
        this.particles.burst(e.pos.x, 0.4, e.pos.y, [P.orange, P.goldLight, P.red, P.ink, P.white], n, e.big ? 3 : 1.5);
      } else if (e.type === 'wallHit') {
        const brick = e.tile === Tile.Brick;
        this.particles.burst(e.pos.x, 0.45, e.pos.y, brick ? [P.brick, P.brickDark, P.mortar] : [P.silver, P.goldLight],
          brick ? 18 : 6, brick ? 1.6 : 1);
      } else if (e.type === 'pickup') {
        this.particles.burst(e.pos.x, 0.4, e.pos.y, [P.gold, P.goldLight, P.white], 40, 2);
      } else if (e.type === 'powerUp') {
        this.particles.burst(e.pos.x, 0.3, e.pos.y, [P.goldLight, P.white], 16, 1);
      } else if (e.type === 'build') {
        this.particles.burst(e.pos.x, 0.2, e.pos.y, [P.mortar, P.brickLight, P.cyan], 14, 1);
      } else if (e.type === 'fizzle') {
        this.particles.burst(e.pos.x, 0.35, e.pos.y, [P.silver, P.iron], 5, 0.6);
      } else if (e.type === 'spawn') {
        this.particles.burst(e.pos.x, 0.1, e.pos.y, [P.cyan, P.white], 20, 1.2);
      }
    }
  }

  render(dt: number): void {
    this.time += dt;
    const w = this.world;

    // water animation
    const f = Math.floor(this.time * 2.5) % 2;
    this.waterFrames[0].visible = f === 0;
    this.waterFrames[1].visible = f === 1;

    // destroyed wall sub-blocks
    for (const [si, mesh] of this.subMeshes) {
      if (w.sub[si]) continue;
      this.mapGroup.remove(mesh);
      this.subMeshes.delete(si);
    }
    // rebuilt walls and Engineer barriers
    const W2 = w.width * 2;
    for (let si = 0; si < w.sub.length; si++) {
      if (!w.sub[si] || this.subMeshes.has(si)) continue;
      const tile = w.tiles[Math.floor(Math.floor(si / W2) / 2) * w.width + Math.floor((si % W2) / 2)];
      if (tile === Tile.Brick || tile === Tile.Steel) this.placeSub(si, tile);
    }

    // foliage shredded by heavy shells
    for (const [i, mesh] of this.foliageMeshes) {
      if (w.tiles[i] === Tile.Foliage) continue;
      this.mapGroup.remove(mesh);
      this.foliageMeshes.delete(i);
    }

    // tanks (player model follows weapon tier; carriers flash red)
    const seen = new Set<string>();
    const flashOn = Math.floor(this.time * 6) % 2 === 0;
    for (const t of w.tanks) {
      seen.add(t.id);
      const model = tankModel(t);
      let m = this.tankMeshes.get(t.id);
      if (m && m.userData.model !== model) { this.mapGroup.remove(m); m = undefined; }
      if (!m) {
        const mesh = this.place(model, 0, 0, VOXEL);
        mesh.userData.model = model;
        if (t.carrier) mesh.material = (mesh.material as THREE.MeshStandardMaterial).clone();
        m = mesh;
        this.tankMeshes.set(t.id, m);
      }
      const mat = (m as THREE.Mesh).material as THREE.MeshStandardMaterial;
      if (mat !== this.models[model].material) mat.emissive.setHex(t.carrier && flashOn ? 0xb01818 : 0x000000);
      m.position.set(t.pos.x, VOXEL, t.pos.y);
      m.rotation.y = DIR_ROT[t.dir];
    }
    for (const [id, m] of this.tankMeshes) if (!seen.has(id)) { this.mapGroup.remove(m); this.tankMeshes.delete(id); }

    // bullets
    const live = new Set<number>();
    for (const b of w.bullets) {
      live.add(b.id);
      let m = this.bulletMeshes.get(b.id);
      if (!m) {
        m = this.place('shell', 0, 0, 0);
        m.scale.setScalar(1.5);
        this.bulletMeshes.set(b.id, m);
      }
      // artillery shells arc high over walls
      const arc = b.lob ? Math.sin(Math.PI * (1 - b.lob.left / b.lob.total)) * 1.6 : 0;
      m.position.set(b.pos.x, 0.35 + arc, b.pos.y);
      m.rotation.y = DIR_ROT[b.dir];
    }
    for (const [id, m] of this.bulletMeshes) if (!live.has(id)) { this.mapGroup.remove(m); this.bulletMeshes.delete(id); }

    // power-ups: hover, spin, blink in their last 3 s
    const pus = new Set<number>();
    for (const p of w.powerUps) {
      pus.add(p.id);
      let m = this.powerUpMeshes.get(p.id);
      if (!m) {
        m = this.place('pu_shellPlus', 0, 0, 0);
        m.scale.setScalar(1.3);
        this.powerUpMeshes.set(p.id, m);
      }
      m.position.set(p.pos.x, 0.35 + Math.sin(this.time * 3) * 0.06, p.pos.y);
      m.rotation.y = this.time * 1.8;
      m.visible = p.ttl > 180 || Math.floor(this.time * 8) % 2 === 0;
    }
    for (const [id, m] of this.powerUpMeshes) if (!pus.has(id)) { this.mapGroup.remove(m); this.powerUpMeshes.delete(id); }

    // Core: hide when destroyed
    const core = this.mapGroup.getObjectByName('core');
    if (core) core.visible = w.coreAlive;

    this.particles.update(dt);
    this.renderer.render(this.scene, this.camera);
  }
}
