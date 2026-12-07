import { colorIndex, COLOR_NAMES, PALETTE, type ColorName } from './palette.ts';

/**
 * Tiny voxel canvas used to author models in code.
 * Axes follow MagicaVoxel: x = right, y = forward (front of a tank = high y), z = up.
 * Scale: 16 voxels = 1 map tile.
 */
export class VoxelModel {
  readonly data: Uint8Array;
  readonly name: string;
  readonly sx: number;
  readonly sy: number;
  readonly sz: number;

  constructor(name: string, sx: number, sy: number, sz: number) {
    this.name = name;
    this.sx = sx;
    this.sy = sy;
    this.sz = sz;
    if (sx > 256 || sy > 256 || sz > 256) throw new Error('VOX models are limited to 256³');
    this.data = new Uint8Array(sx * sy * sz);
  }

  private idx(x: number, y: number, z: number): number {
    return x + y * this.sx + z * this.sx * this.sy;
  }

  inside(x: number, y: number, z: number): boolean {
    return x >= 0 && y >= 0 && z >= 0 && x < this.sx && y < this.sy && z < this.sz;
  }

  get(x: number, y: number, z: number): number {
    return this.inside(x, y, z) ? this.data[this.idx(x, y, z)] : 0;
  }

  /** Set one voxel (silently ignores out of bounds). `null` clears. */
  set(x: number, y: number, z: number, c: ColorName | null): this {
    if (this.inside(x, y, z)) this.data[this.idx(x, y, z)] = c ? colorIndex(c) : 0;
    return this;
  }

  /** Fill an inclusive box. `c` may be a function to vary colour per voxel. */
  box(
    x0: number, y0: number, z0: number,
    x1: number, y1: number, z1: number,
    c: ColorName | null | ((x: number, y: number, z: number) => ColorName | null),
  ): this {
    for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z++)
      for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++)
        for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++)
          this.set(x, y, z, typeof c === 'function' ? c(x, y, z) : c);
    return this;
  }

  /** Recolour only voxels that already exist. */
  paint(
    x0: number, y0: number, z0: number,
    x1: number, y1: number, z1: number,
    c: ColorName | ((x: number, y: number, z: number) => ColorName),
  ): this {
    return this.box(x0, y0, z0, x1, y1, z1, (x, y, z) => {
      if (!this.get(x, y, z)) return this.getName(x, y, z);
      return typeof c === 'function' ? c(x, y, z) : c;
    });
  }

  getName(x: number, y: number, z: number): ColorName | null {
    const i = this.get(x, y, z);
    return i ? COLOR_NAMES[i - 1] : null;
  }

  /** Copy the left half (x < sx/2) onto the right half, mirrored. */
  mirrorX(): this {
    const half = Math.floor(this.sx / 2);
    for (let z = 0; z < this.sz; z++)
      for (let y = 0; y < this.sy; y++)
        for (let x = 0; x < half; x++) this.data[this.idx(this.sx - 1 - x, y, z)] = this.data[this.idx(x, y, z)];
    return this;
  }

  /**
   * Stamp a 2D bitmap. Rows are top→bottom. Each char maps to a colour via `key`;
   * '.' or ' ' = skip. `plane` chooses orientation:
   * - 'xz': standing, facing −y (front view); row 0 is the top (z high).
   * - 'xy': lying flat; row 0 is the back (y high).
   */
  stamp(
    rows: string[], key: Record<string, ColorName | null>,
    ox: number, oy: number, oz: number,
    plane: 'xz' | 'xy', depth = 1,
  ): this {
    rows.forEach((row, r) => {
      [...row].forEach((ch, col) => {
        if (ch === '.' || ch === ' ') return;
        const c = key[ch];
        if (c === undefined) throw new Error(`stamp: no colour for '${ch}' in ${this.name}`);
        for (let d = 0; d < depth; d++) {
          if (plane === 'xz') this.set(ox + col, oy + d, oz + rows.length - 1 - r, c);
          else this.set(ox + col, oy + rows.length - 1 - r, oz + d, c);
        }
      });
    });
    return this;
  }

  count(): number {
    let n = 0;
    for (const v of this.data) if (v) n++;
    return n;
  }

  /** Serialise to MagicaVoxel .vox (version 150: SIZE, XYZI, RGBA). */
  toVox(): Uint8Array {
    const n = this.count();
    const sizeChunk = 12 + 12;
    const xyziChunk = 12 + 4 + n * 4;
    const rgbaChunk = 12 + 1024;
    const children = sizeChunk + xyziChunk + rgbaChunk;
    const buf = new ArrayBuffer(8 + 12 + children);
    const dv = new DataView(buf);
    let o = 0;
    const id = (s: string) => { for (let i = 0; i < 4; i++) dv.setUint8(o++, s.charCodeAt(i)); };
    const u32 = (v: number) => { dv.setUint32(o, v, true); o += 4; };

    id('VOX '); u32(150);
    id('MAIN'); u32(0); u32(children);
    id('SIZE'); u32(12); u32(0); u32(this.sx); u32(this.sy); u32(this.sz);
    id('XYZI'); u32(4 + n * 4); u32(0); u32(n);
    for (let z = 0; z < this.sz; z++)
      for (let y = 0; y < this.sy; y++)
        for (let x = 0; x < this.sx; x++) {
          const c = this.data[this.idx(x, y, z)];
          if (!c) continue;
          dv.setUint8(o++, x); dv.setUint8(o++, y); dv.setUint8(o++, z); dv.setUint8(o++, c);
        }
    id('RGBA'); u32(1024); u32(0);
    const colors = Object.values(PALETTE);
    for (let i = 0; i < 256; i++) {
      const hex = colors[i] ?? 0x000000;
      dv.setUint8(o++, (hex >> 16) & 0xff);
      dv.setUint8(o++, (hex >> 8) & 0xff);
      dv.setUint8(o++, hex & 0xff);
      dv.setUint8(o++, 255);
    }
    return new Uint8Array(buf);
  }
}

/** Deterministic hash → [0,1) for per-voxel variation. */
export function hash3(x: number, y: number, z: number, seed = 0): number {
  let h = (x * 374761393 + y * 668265263 + z * 2147483647 + seed * 144665) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
