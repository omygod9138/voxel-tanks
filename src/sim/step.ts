import { hasSub, subBlocksTank, tileAt } from './map';
import { BARRIER_COOLDOWN, LOB_SPLASH, REPAIR_EVERY, REPAIR_RANGE, TANK_CLASSES, type TankClass, type TankClassId } from './classes';
import { Tile, type Bullet, type Dir, type InputCommand, type PowerUpKind, type Tank, type Vec2, type World } from './types';

export const TICK_RATE = 60;
export const DT = 1 / TICK_RATE;
/** Tanks occupy slightly less than one tile so they fit through 1-tile gaps. */
export const TANK_HALF = 0.45;
export const PLAYER_SPEED = 3;
export const GRUNT_SPEED = 2;
export const PLAYER_BULLET_SPEED = 9;
export const ENEMY_BULLET_SPEED = 6;
export const FIRE_COOLDOWN = 15; // ticks
export const MAX_ENEMIES_ALIVE = 4;
export const SPAWN_INTERVAL = 150; // ticks
/** Bullets are half a tile wide: they hit two wall sub-blocks side by side. */
const BULLET_HALF = 0.25;
/** Player weapon tiers: 0 base · 1 fast shells · 2 two shells in flight · 3 shells break steel. */
export const MAX_TIER = 3;
export const FAST_BULLET_SPEED = 13.5;
/** Every Nth enemy of a stage is a flashing carrier that drops a power-up when hit. */
export const CARRIER_EVERY = 4;
export const POWERUP_TTL = 20 * TICK_RATE;
/** Distance (tiles, per axis) at which a tank collects a power-up. */
const PICKUP_RANGE = 0.7;
export const PLAYER_ID = 'p1';

export const DIR_VEC: Record<Dir, Vec2> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};
const DIRS: Dir[] = ['up', 'down', 'left', 'right'];

/** mulberry32 on world.rng → [0,1). Deterministic per seed. */
export function random(world: World): number {
  let t = (world.rng = (world.rng + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function overlaps(a: Vec2, b: Vec2): boolean {
  return Math.abs(a.x - b.x) < TANK_HALF * 2 && Math.abs(a.y - b.y) < TANK_HALF * 2;
}

/** Class stats of a tank (enemies count as All-Rounders for terrain rules). */
export function classOf(tank: Tank): TankClass {
  return TANK_CLASSES[tank.team === 'player' ? tank.cls : 'vanguard'];
}

function footprint(pos: Vec2): [number, number, number, number] {
  return [
    Math.floor((pos.x - TANK_HALF) * 2), Math.floor((pos.x + TANK_HALF - 1e-6) * 2),
    Math.floor((pos.y - TANK_HALF) * 2), Math.floor((pos.y + TANK_HALF - 1e-6) * 2),
  ];
}

function hitsWall(world: World, pos: Vec2, amphibious = false): boolean {
  const [minX, maxX, minY, maxY] = footprint(pos);
  for (let y = minY; y <= maxY; y++)
    for (let x = minX; x <= maxX; x++) if (subBlocksTank(world, x, y, amphibious)) return true;
  return false;
}

function blocked(world: World, tank: Tank, next: Vec2): boolean {
  if (hitsWall(world, next, !!classOf(tank).amphibious)) return true;
  return world.tanks.some((o) => o !== tank && overlaps(next, o.pos) && !overlaps(tank.pos, o.pos));
}

const snap = (v: number) => Math.round(v * 2) / 2;

/** Move one tick. Turning snaps the cross axis to the half-tile grid. Returns false if it could not move at all. */
function moveTank(world: World, tank: Tank, dir: Dir): boolean {
  const cls = classOf(tank);
  if (tank.turnLock > 0) return false;
  if (cls.turnDelay && dir !== tank.dir) {
    // slow traverse: turning costs a pause before the tank can drive again
    tank.dir = dir;
    tank.turnLock = cls.turnDelay;
    return false;
  }
  const vertical = dir === 'up' || dir === 'down';
  if (vertical !== (tank.dir === 'up' || tank.dir === 'down')) {
    const snapped = vertical ? { x: snap(tank.pos.x), y: tank.pos.y } : { x: tank.pos.x, y: snap(tank.pos.y) };
    if (!blocked(world, tank, snapped)) tank.pos = snapped;
  }
  tank.dir = dir;
  const onMud = tileAt(world, Math.floor(tank.pos.x), Math.floor(tank.pos.y)) === Tile.Mud;
  const dist = tank.speed * DT * (onMud && !cls.mudProof ? 0.5 : 1);
  const v = DIR_VEC[dir];
  if (cls.rams) ram(world, { x: tank.pos.x + v.x * dist, y: tank.pos.y + v.y * dist });
  // try the full step, then shorter ones, so tanks end up flush against walls
  for (let f = 1; f > 0.05; f /= 2) {
    const next = { x: tank.pos.x + v.x * dist * f, y: tank.pos.y + v.y * dist * f };
    if (!blocked(world, tank, next)) {
      tank.pos = next;
      return true;
    }
  }
  return false;
}

/** Juggernaut: crush brick sub-blocks and foliage in the way. */
function ram(world: World, next: Vec2): void {
  const [minX, maxX, minY, maxY] = footprint(next);
  for (let sy = minY; sy <= maxY; sy++)
    for (let sx = minX; sx <= maxX; sx++) {
      const tx = Math.floor(sx / 2), ty = Math.floor(sy / 2);
      const tile = tileAt(world, tx, ty);
      if (tile === Tile.Brick && hasSub(world, sx, sy)) {
        world.sub[sy * world.width * 2 + sx] = 0;
        clearEmptyWall(world, tx, ty);
        world.events.push({ type: 'wallHit', pos: { x: (sx + 0.5) / 2, y: (sy + 0.5) / 2 }, tile });
      } else if (tile === Tile.Foliage) {
        world.tiles[ty * world.width + tx] = Tile.Empty;
        world.events.push({ type: 'wallHit', pos: { x: tx + 0.5, y: ty + 0.5 }, tile });
      }
    }
}

export function makeTank(world: World, id: string, team: Tank['team'], pos: Vec2, dir: Dir, cls: TankClassId = 'vanguard'): Tank {
  const player = team === 'player';
  const c = TANK_CLASSES[cls];
  return {
    id, team, kind: player ? 'player' : 'grunt',
    pos: { ...pos }, dir,
    speed: player ? c.speed : GRUNT_SPEED,
    hp: player ? c.hp : 1, cooldown: 0, tier: 0, carrier: false,
    cls, turnLock: 0, abilityCd: 0,
    thinkIn: player ? 0 : 30 + Math.floor(random(world) * 60),
  };
}

/** Put the player tank on its spawn point. */
export function spawnPlayer(world: World): Tank {
  const t = makeTank(world, PLAYER_ID, 'player', world.playerSpawn, 'up', world.playerClass);
  world.tanks.push(t);
  world.events.push({ type: 'spawn', pos: { ...t.pos }, tankId: t.id });
  return t;
}

/** Shells a tank may have in flight at once. */
export function maxShells(tank: Tank): number {
  return tank.tier >= 2 ? 2 : 1;
}

function shellSpeed(tank: Tank): number {
  if (tank.team !== 'player') return ENEMY_BULLET_SPEED;
  return classOf(tank).shellSpeed * (tank.tier >= 1 ? FAST_BULLET_SPEED / PLAYER_BULLET_SPEED : 1);
}

function fire(world: World, tank: Tank): void {
  if (tank.cooldown > 0) return;
  if (world.bullets.filter((b) => b.ownerId === tank.id).length >= maxShells(tank)) return;
  const v = DIR_VEC[tank.dir];
  world.bullets.push({
    id: world.nextId++,
    ownerId: tank.id,
    team: tank.team,
    pos: { x: tank.pos.x + v.x * 0.5, y: tank.pos.y + v.y * 0.5 },
    dir: tank.dir,
    speed: shellSpeed(tank),
    tier: tank.tier,
    ...(tank.team === 'player' ? playerShell(tank) : {}),
  });
  tank.cooldown = tank.team === 'player' ? classOf(tank).cooldown : FIRE_COOLDOWN;
}

function playerShell(tank: Tank): Partial<Bullet> {
  const c = classOf(tank);
  const shell: Partial<Bullet> = { left: c.range, breaksSteel: tank.tier >= (c.steelAtTier ?? MAX_TIER) };
  if (c.wideShells) shell.wide = true;
  if (c.duelist) shell.duelist = true;
  if (c.lobRange) shell.lob = { left: c.lobRange - 0.5, total: c.lobRange - 0.5 };
  return shell;
}

/** Engineer: drop a full brick block on the tile in front, if it is open. */
function dropBarrier(world: World, tank: Tank): void {
  if (!classOf(tank).engineer || tank.abilityCd > 0) return;
  const v = DIR_VEC[tank.dir];
  const tx = Math.floor(tank.pos.x + v.x), ty = Math.floor(tank.pos.y + v.y);
  if (tx < 0 || ty < 0 || tx >= world.width || ty >= world.height) return;
  if (world.tiles[ty * world.width + tx] !== Tile.Empty) return;
  const centre = { x: tx + 0.5, y: ty + 0.5 };
  if (world.tanks.some((t) => Math.abs(t.pos.x - centre.x) < 0.5 + TANK_HALF && Math.abs(t.pos.y - centre.y) < 0.5 + TANK_HALF)) return;
  world.tiles[ty * world.width + tx] = Tile.Brick;
  for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) world.sub[(ty * 2 + dy) * world.width * 2 + tx * 2 + dx] = 1;
  world.events.push({ type: 'build', pos: centre });
  tank.abilityCd = BARRIER_COOLDOWN;
}

/** Engineer near the Core: rebuild one missing sub-block of the Core's walls every REPAIR_EVERY ticks. */
function repairBase(world: World): void {
  const eng = world.tanks.find((t) => t.team === 'player' && classOf(t).engineer);
  const core = eng && coreCentre(world);
  if (!eng || !core || Math.abs(eng.pos.x - core.x) > REPAIR_RANGE || Math.abs(eng.pos.y - core.y) > REPAIR_RANGE) return;
  if (world.repairIn > 0) { world.repairIn--; return; }
  const W = world.width * 2;
  for (const i of world.baseWalls) {
    const tile = world.tiles[i];
    if (tile !== Tile.Brick && tile !== Tile.Empty) continue;
    const tx = i % world.width, ty = Math.floor(i / world.width);
    for (let dy = 0; dy < 2; dy++)
      for (let dx = 0; dx < 2; dx++) {
        const sx = tx * 2 + dx, sy = ty * 2 + dy;
        if (world.sub[sy * W + sx]) continue;
        const c = { x: (sx + 0.5) / 2, y: (sy + 0.5) / 2 };
        if (world.tanks.some((t) => Math.abs(t.pos.x - c.x) < TANK_HALF + 0.25 && Math.abs(t.pos.y - c.y) < TANK_HALF + 0.25)) continue;
        world.tiles[i] = Tile.Brick;
        world.sub[sy * W + sx] = 1;
        world.events.push({ type: 'build', pos: c });
        world.repairIn = REPAIR_EVERY;
        return;
      }
  }
}

function spawnEnemies(world: World): void {
  if (world.spawnIn > 0) world.spawnIn--;
  const alive = world.tanks.filter((t) => t.team === 'enemy').length;
  if (world.enemiesLeft <= 0 || alive >= MAX_ENEMIES_ALIVE || world.spawnIn > 0 || !world.enemySpawns.length) return;
  const n = world.enemySpawns.length;
  for (let i = 0; i < n; i++) {
    const pos = world.enemySpawns[(world.enemiesLeft + i) % n];
    if (world.tanks.some((t) => overlaps(t.pos, pos))) continue;
    const t = makeTank(world, `e${world.nextId++}`, 'enemy', pos, 'down');
    world.enemiesSpawned++;
    t.carrier = world.enemiesSpawned % CARRIER_EVERY === 0;
    world.tanks.push(t);
    world.events.push({ type: 'spawn', pos: { ...pos }, tankId: t.id });
    world.enemiesLeft--;
    world.spawnIn = SPAWN_INTERVAL;
    return;
  }
}

/** Grunt: wanders with a pull toward the Core, turns when blocked, fires at random. */
function thinkGrunt(world: World, tank: Tank): void {
  if (tank.thinkIn <= 0) {
    const r = random(world);
    const core = coreCentre(world);
    if (core && r < 0.45) {
      const dx = core.x - tank.pos.x, dy = core.y - tank.pos.y;
      tank.dir = Math.abs(dx) > Math.abs(dy) && random(world) < 0.5 ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
    } else {
      tank.dir = DIRS[Math.floor(random(world) * 4)];
    }
    tank.thinkIn = 40 + Math.floor(random(world) * 100);
  }
  tank.thinkIn--;
  if (!moveTank(world, tank, tank.dir)) tank.thinkIn = Math.min(tank.thinkIn, 6);
  if (random(world) < 0.025) fire(world, tank);
}

function coreCentre(world: World): Vec2 | null {
  let sx = 0, sy = 0, n = 0;
  world.tiles.forEach((t, i) => {
    if (t !== Tile.Core) return;
    sx += (i % world.width) + 0.5;
    sy += Math.floor(i / world.width) + 0.5;
    n++;
  });
  return n ? { x: sx / n, y: sy / n } : null;
}

function clearEmptyWall(world: World, tx: number, ty: number): void {
  for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) if (hasSub(world, tx * 2 + dx, ty * 2 + dy)) return;
  world.tiles[ty * world.width + tx] = Tile.Empty;
}

function destroyCore(world: World): void {
  if (world.status !== 'playing') return;
  world.status = 'lost';
  world.coreAlive = false;
  const c = coreCentre(world);
  if (c) world.events.push({ type: 'explode', pos: c, big: true });
}

/** Drop a power-up on a random open tile (replaces any power-up already on the map). */
export function dropPowerUp(world: World, kind: PowerUpKind = 'shellPlus'): void {
  const open = (i: number) => world.tiles[i] === Tile.Empty || world.tiles[i] === Tile.Foliage || world.tiles[i] === Tile.Mud;
  const candidates = world.tiles.map((_, i) => i).filter(open);
  if (!candidates.length) return;
  const i = candidates[Math.floor(random(world) * candidates.length)];
  const pos = { x: (i % world.width) + 0.5, y: Math.floor(i / world.width) + 0.5 };
  world.powerUps = [{ id: world.nextId++, kind, pos, ttl: POWERUP_TTL }];
  world.events.push({ type: 'powerUp', pos: { ...pos }, kind });
}

function applyPowerUp(tank: Tank, kind: PowerUpKind): void {
  if (kind === 'shellPlus') tank.tier = Math.min(MAX_TIER, tank.tier + 1);
}

function updatePowerUps(world: World): void {
  for (const p of [...world.powerUps]) {
    const taker = world.tanks.find(
      (t) => t.team === 'player' && Math.abs(t.pos.x - p.pos.x) < PICKUP_RANGE && Math.abs(t.pos.y - p.pos.y) < PICKUP_RANGE,
    );
    if (taker) {
      applyPowerUp(taker, p.kind);
      world.events.push({ type: 'pickup', pos: { ...p.pos }, kind: p.kind, tankId: taker.id, tier: taker.tier });
    }
    if (taker || --p.ttl <= 0) world.powerUps.splice(world.powerUps.indexOf(p), 1);
  }
}

/** Remove one wall sub-block if the shell can break it. */
function breakSub(world: World, sx: number, sy: number, steel: boolean): void {
  const tx = Math.floor(sx / 2), ty = Math.floor(sy / 2);
  const tile = tileAt(world, tx, ty);
  if (!hasSub(world, sx, sy) || !(tile === Tile.Brick || (tile === Tile.Steel && steel))) return;
  world.sub[sy * world.width * 2 + sx] = 0;
  clearEmptyWall(world, tx, ty);
}

/** Returns true if the bullet hit something solid (walls / Core / map edge). */
function bulletHitsWall(world: World, b: Bullet): boolean {
  const { x, y } = b.pos;
  if (x < 0 || y < 0 || x >= world.width || y >= world.height) {
    world.events.push({ type: 'wallHit', pos: { ...b.pos }, tile: Tile.Steel });
    return true;
  }
  const vertical = b.dir === 'up' || b.dir === 'down';
  const half = b.wide ? 1 : BULLET_HALF;
  const cells: [number, number][] = [];
  if (vertical) for (let sx = Math.floor((x - half) * 2); sx <= Math.floor((x + half - 1e-6) * 2); sx++) cells.push([sx, Math.floor(y * 2)]);
  else for (let sy = Math.floor((y - half) * 2); sy <= Math.floor((y + half - 1e-6) * 2); sy++) cells.push([Math.floor(x * 2), sy]);
  let hit = false;
  let hitTile = Tile.Empty;
  const heavy = (b.tier ?? 0) >= MAX_TIER;
  const steel = b.breaksSteel ?? heavy;
  for (const [sx, sy] of cells) {
    const tx = Math.floor(sx / 2), ty = Math.floor(sy / 2);
    const tile = tileAt(world, tx, ty);
    if (tile === Tile.Foliage && heavy) {
      // heavy shells shred foliage and fly on
      world.tiles[ty * world.width + tx] = Tile.Empty;
      world.events.push({ type: 'wallHit', pos: { x: tx + 0.5, y: ty + 0.5 }, tile });
    } else if (tile === Tile.Core) {
      destroyCore(world);
      hit = true;
      hitTile = tile;
    } else if ((tile === Tile.Brick || tile === Tile.Steel) && hasSub(world, sx, sy)) {
      hit = true;
      hitTile = tile;
    }
  }
  if (hit) {
    // a wide (Siege) shell blasts 2 sub-rows deep across its whole width
    const v = DIR_VEC[b.dir];
    const depth = b.wide ? 2 : 1;
    for (const [sx, sy] of cells) for (let d = 0; d < depth; d++) breakSub(world, sx + v.x * d, sy + v.y * d, steel);
    world.events.push({ type: 'wallHit', pos: { ...b.pos }, tile: hitTile });
  }
  return hit;
}

/** Artillery shell lands: splash enemy tanks and crack brick around the burst. */
function burst(world: World, b: Bullet): void {
  const p = b.pos;
  world.events.push({ type: 'explode', pos: { ...p }, big: true });
  for (let sy = Math.floor((p.y - 0.5) * 2); sy <= Math.floor((p.y + 0.5 - 1e-6) * 2); sy++)
    for (let sx = Math.floor((p.x - 0.5) * 2); sx <= Math.floor((p.x + 0.5 - 1e-6) * 2); sx++)
      if (sx >= 0 && sy >= 0 && sx < world.width * 2 && sy < world.height * 2) breakSub(world, sx, sy, !!b.breaksSteel);
  for (const t of [...world.tanks]) {
    if (t.team === b.team || Math.abs(t.pos.x - p.x) > LOB_SPLASH || Math.abs(t.pos.y - p.y) > LOB_SPLASH) continue;
    damage(world, t);
  }
}

function damage(world: World, target: Tank): void {
  if (target.carrier) {
    target.carrier = false;
    dropPowerUp(world);
  }
  target.hp--;
  if (target.hp <= 0) killTank(world, target);
  else world.events.push({ type: 'explode', pos: { ...target.pos }, big: false });
}

/** Scout in foliage: enemy shells pass through. */
function hidden(world: World, t: Tank): boolean {
  return t.team === 'player' && !!classOf(t).stealth && tileAt(world, Math.floor(t.pos.x), Math.floor(t.pos.y)) === Tile.Foliage;
}

function killTank(world: World, tank: Tank): void {
  world.tanks.splice(world.tanks.indexOf(tank), 1);
  world.events.push({ type: 'explode', pos: { ...tank.pos }, big: true });
  if (tank.team === 'player') {
    world.lives--;
    if (world.lives > 0) spawnPlayer(world);
    else world.status = 'lost';
  }
}

function updateBullets(world: World): void {
  const dead = new Set<Bullet>();
  for (const b of world.bullets) {
    const v = DIR_VEC[b.dir];
    const d = b.speed * DT;
    b.pos = { x: b.pos.x + v.x * d, y: b.pos.y + v.y * d };
    if (b.lob) {
      // arcs over walls and tanks; bursts at the end of its flight or at the map edge
      b.lob.left -= d;
      const off = b.pos.x < 0 || b.pos.y < 0 || b.pos.x >= world.width || b.pos.y >= world.height;
      if (off) b.pos = { x: Math.min(Math.max(b.pos.x, 0.25), world.width - 0.25), y: Math.min(Math.max(b.pos.y, 0.25), world.height - 0.25) };
      if (b.lob.left <= 0 || off) { dead.add(b); burst(world, b); }
      continue;
    }
    if (bulletHitsWall(world, b)) { dead.add(b); continue; }
    const target = world.tanks.find(
      (t) => t.team !== b.team && Math.abs(t.pos.x - b.pos.x) < TANK_HALF && Math.abs(t.pos.y - b.pos.y) < TANK_HALF && !hidden(world, t),
    );
    if (target) {
      dead.add(b);
      damage(world, target);
      continue;
    }
    if (b.left !== undefined && (b.left -= d) <= 0) {
      dead.add(b);
      world.events.push({ type: 'fizzle', pos: { ...b.pos } });
    }
  }
  // opposing shells cancel each other out
  for (const a of world.bullets)
    for (const b of world.bullets)
      if (a.team === 'player' && b.team === 'enemy' && !a.lob && !dead.has(a) && !dead.has(b) &&
          Math.abs(a.pos.x - b.pos.x) < 0.3 && Math.abs(a.pos.y - b.pos.y) < 0.3) {
        if (!a.duelist) dead.add(a);
        dead.add(b);
        world.events.push({ type: 'explode', pos: { ...a.pos }, big: false });
      }
  if (dead.size) world.bullets = world.bullets.filter((b) => !dead.has(b));
}

/** Advance the world by exactly one fixed tick. Pure apart from mutating `world`. */
export function step(world: World, inputs: InputCommand[]): World {
  world.events = [];
  world.tick++;
  if (world.status !== 'playing') return world;

  spawnEnemies(world);
  for (const cmd of inputs) {
    const tank = world.tanks.find((t) => t.id === cmd.tankId);
    if (!tank) continue;
    if (cmd.move) moveTank(world, tank, cmd.move);
    if (cmd.fire) fire(world, tank);
    if (cmd.alt) dropBarrier(world, tank);
  }
  repairBase(world);
  for (const t of [...world.tanks]) if (t.team === 'enemy') thinkGrunt(world, t);
  updateBullets(world);
  updatePowerUps(world);
  for (const t of world.tanks) {
    if (t.cooldown > 0) t.cooldown--;
    if (t.turnLock > 0) t.turnLock--;
    if (t.abilityCd > 0) t.abilityCd--;
  }

  if (world.status === 'playing' && world.enemySpawns.length > 0 && world.enemiesLeft <= 0 && !world.tanks.some((t) => t.team === 'enemy')) {
    world.status = 'won';
  }
  return world;
}
