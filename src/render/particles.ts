import * as THREE from 'three';
import { VOXEL } from './models';

interface P {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  max: number;
  size: number;
}

/** Voxel debris: one InstancedMesh of small cubes with gravity. */
export class Particles {
  readonly mesh: THREE.InstancedMesh;
  private readonly ps: P[] = [];
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly s = new THREE.Vector3();

  constructor(private readonly max = 800) {
    this.mesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshStandardMaterial({ roughness: 0.8 }),
      max,
    );
    this.mesh.count = 0;
    this.mesh.castShadow = true;
    this.mesh.frustumCulled = false;
  }

  burst(x: number, y: number, z: number, colors: number[], n: number, power: number): void {
    for (let i = 0; i < n; i++) {
      if (this.ps.length >= this.max) this.ps.shift();
      const a = Math.random() * Math.PI * 2;
      const up = 0.5 + Math.random();
      const sp = power * (0.4 + Math.random() * 0.8);
      const max = 0.5 + Math.random() * 0.6;
      this.ps.push({
        pos: new THREE.Vector3(x, y, z),
        vel: new THREE.Vector3(Math.cos(a) * sp, up * power * 1.4, Math.sin(a) * sp),
        life: max, max,
        size: VOXEL * (1 + Math.random() * 1.5),
      });
      const idx = this.ps.length - 1;
      this.mesh.setColorAt(idx, new THREE.Color(colors[i % colors.length]));
    }
  }

  update(dt: number): void {
    // compact live particles; colours must move with them
    const c = new THREE.Color();
    let w = 0;
    for (let r = 0; r < this.ps.length; r++) {
      const p = this.ps[r];
      p.life -= dt;
      if (p.life <= 0) continue;
      p.vel.y -= 9 * dt;
      p.pos.addScaledVector(p.vel, dt);
      if (p.pos.y < p.size / 2) { p.pos.y = p.size / 2; p.vel.multiplyScalar(0.5); p.vel.y *= -0.3; }
      if (w !== r) { this.mesh.getColorAt(r, c); this.mesh.setColorAt(w, c); }
      this.ps[w++] = p;
    }
    this.ps.length = w;
    for (let i = 0; i < w; i++) {
      const p = this.ps[i];
      const k = Math.min(1, p.life / p.max * 2);
      this.s.setScalar(p.size * k);
      this.m.compose(p.pos, this.q, this.s);
      this.mesh.setMatrixAt(i, this.m);
    }
    this.mesh.count = w;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}
