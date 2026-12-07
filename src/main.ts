import { DT, MAX_TIER, parseMap, spawnPlayer, step, PLAYER_ID, type Dir, type SimEvent, type World } from './sim';
import { SceneRenderer } from './render/scene';
import { STAGES } from './stages';

const KEYS: Record<string, Dir> = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
};
const FIRE_KEYS = new Set(['Space', 'KeyJ']);

const held: Dir[] = [];
let firing = false;
let paused = false;

const hud = document.getElementById('hud')!;
const overlay = document.getElementById('overlay')!;

function newWorld(): World {
  const s = STAGES[0];
  const w = parseMap(s.rows, { enemies: s.enemies, lives: s.lives, seed: (Math.random() * 2 ** 31) | 0 });
  spawnPlayer(w);
  return w;
}

let world = newWorld();
const view = await SceneRenderer.create(world);

function restart(): void {
  world = newWorld();
  view.setWorld(world);
  paused = false;
}

window.addEventListener('keydown', (e) => {
  const d = KEYS[e.code];
  if (d && !held.includes(d)) held.push(d);
  if (FIRE_KEYS.has(e.code)) firing = true;
  if (e.code === 'Escape' || e.code === 'KeyP') paused = !paused;
  if (e.code === 'Enter' && world.status !== 'playing') restart();
  if (d || FIRE_KEYS.has(e.code)) e.preventDefault();
});
window.addEventListener('keyup', (e) => {
  const d = KEYS[e.code];
  if (d) held.splice(held.indexOf(d), 1);
  if (FIRE_KEYS.has(e.code)) firing = false;
});
window.addEventListener('blur', () => { held.length = 0; firing = false; });

function updateHud(): void {
  const enemiesOnMap = world.tanks.filter((t) => t.team === 'enemy').length;
  const tier = world.tanks.find((t) => t.id === PLAYER_ID)?.tier ?? 0;
  const gun = '★'.repeat(tier) + '☆'.repeat(MAX_TIER - tier);
  hud.textContent = `${STAGES[0].name}  ·  Lives ${'♥'.repeat(Math.max(world.lives, 0))}  ·  Gun ${gun}  ·  Enemies ${world.enemiesLeft + enemiesOnMap}`;
  let msg = '';
  if (world.status === 'won') msg = 'STAGE CLEAR<small>Enter to play again</small>';
  else if (world.status === 'lost') msg = `${world.coreAlive ? 'OUT OF LIVES' : 'CORE DESTROYED'}<small>Enter to retry</small>`;
  else if (paused) msg = 'PAUSED<small>Esc to resume</small>';
  overlay.innerHTML = msg;
  overlay.hidden = !msg;
}

// Fixed-step loop: sim at 60 Hz, render every frame.
let acc = 0;
let last = performance.now();
function frame(now: number): void {
  const dt = Math.min((now - last) / 1000, 0.25);
  last = now;
  if (!paused) acc += dt;
  const events: SimEvent[] = [];
  while (acc >= DT) {
    step(world, [{ tankId: PLAYER_ID, move: held.at(-1) ?? null, fire: firing }]);
    events.push(...world.events);
    acc -= DT;
  }
  view.handle(events);
  view.render(paused ? 0 : dt);
  updateHud();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
