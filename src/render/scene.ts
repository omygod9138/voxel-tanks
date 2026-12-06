import * as THREE from 'three';
import { Tile, type World } from '../sim';

const TILE_COLORS: Partial<Record<Tile, number>> = {
  [Tile.Brick]: 0xb5562c,
  [Tile.Steel]: 0x9aa4ad,
  [Tile.Water]: 0x2f6fd6,
  [Tile.Foliage]: 0x3f9a3a,
  [Tile.Mud]: 0x6b4f2a,
};

/** Placeholder renderer: coloured boxes until voxel models exist. Reads sim state, never writes it. */
export class SceneRenderer {
  readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly tankMeshes = new Map<string, THREE.Mesh>();

  constructor(private readonly world: World) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(window.devicePixelRatio);
    this.renderer.shadowMap.enabled = true;
    document.body.appendChild(this.renderer.domElement);

    this.scene.background = new THREE.Color(0x15171c);
    this.camera = new THREE.PerspectiveCamera(45, 1, 0.1, 200);
    const cx = world.width / 2;
    const cz = world.height / 2;
    this.camera.position.set(cx, world.height * 1.15, cz + world.height * 0.8);
    this.camera.lookAt(cx, 0, cz);

    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x334455, 1.2));
    const sun = new THREE.DirectionalLight(0xffffff, 1.5);
    sun.position.set(cx - 6, 20, cz - 4);
    sun.castShadow = true;
    this.scene.add(sun);

    this.buildMap();
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  private buildMap(): void {
    const { width, height, tiles } = this.world;
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(width, height),
      new THREE.MeshStandardMaterial({ color: 0x2a2d33 }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(width / 2, 0, height / 2);
    ground.receiveShadow = true;
    this.scene.add(ground);

    const box = new THREE.BoxGeometry(1, 1, 1);
    tiles.forEach((tile, i) => {
      const color = TILE_COLORS[tile];
      if (color === undefined) return;
      const flat = tile === Tile.Water || tile === Tile.Mud;
      const mesh = new THREE.Mesh(box, new THREE.MeshStandardMaterial({ color }));
      mesh.scale.y = flat ? 0.1 : 1;
      mesh.position.set((i % width) + 0.5, mesh.scale.y / 2, Math.floor(i / width) + 0.5);
      mesh.castShadow = !flat;
      mesh.receiveShadow = true;
      this.scene.add(mesh);
    });
  }

  private resize(): void {
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
  }

  render(): void {
    for (const tank of this.world.tanks) {
      let mesh = this.tankMeshes.get(tank.id);
      if (!mesh) {
        mesh = new THREE.Mesh(
          new THREE.BoxGeometry(0.9, 0.6, 0.9),
          new THREE.MeshStandardMaterial({ color: 0xe8c547 }),
        );
        mesh.castShadow = true;
        this.scene.add(mesh);
        this.tankMeshes.set(tank.id, mesh);
      }
      mesh.position.set(tank.pos.x, 0.3, tank.pos.y);
    }
    this.renderer.render(this.scene, this.camera);
  }
}
