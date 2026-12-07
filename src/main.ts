import {
  BARRIER_COOLDOWN, CLASS_ORDER, DT, MAX_TIER, parseMap, PLAYER_ID, spawnPlayer, step, TANK_CLASSES,
  type Dir, type SimEvent, type TankClassId, type World,
} from './sim';
import { SceneRenderer } from './render/scene';
import { STAGES } from './stages';

const KEYS: Record<string, Dir> = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
};
const FIRE_KEYS = new Set(['Space', 'KeyJ']);
const ALT_KEYS = new Set(['KeyK', 'ShiftLeft', 'ShiftRight']);

const held: Dir[] = [];
let firing = false;
let alt = false;
let paused = false;

const hud = document.getElementById('hud')!;
const overlay = document.getElementById('overlay')!;
const picker = document.getElementById('picker')!;

/** Pre-stage choice. All-Rounder is the default class. */
let stageIdx = 0;
let cls: TankClassId = 'vanguard';
let picking = true;

function newWorld(): World {
  const s = STAGES[stageIdx];
  const w = parseMap(s.rows, { enemies: s.enemies, lives: s.lives, seed: (Math.random() * 2 ** 31) | 0, playerClass: cls });
  spawnPlayer(w);
  return w;
}

let world = newWorld();
const view = await SceneRenderer.create(world);

function preview(): void {
  world = newWorld();
  view.setWorld(world);
}

function start(): void {
  picking = false;
  paused = false;
  preview();
  renderPicker();
}

function openPicker(): void {
  picking = true;
  preview();
  renderPicker();
}

const bar = (v: number, max: number) => '▮'.repeat(Math.round((v / max) * 5)).padEnd(5, '▯');

function renderPicker(): void {
  picker.hidden = !picking;
  if (!picking) return;
  const stage = STAGES[stageIdx];
  const best = TANK_CLASSES[stage.best];
  picker.innerHTML = `
    <h1>Choose map and tank</h1>
    <div class="cols">
      <div class="col"><h2>Map <small>↑ ↓</small></h2>${STAGES.map((s, i) => `
        <button data-stage="${i}" class="${i === stageIdx ? 'on' : ''}">${s.name}<small>best: ${TANK_CLASSES[s.best].name}</small></button>`).join('')}
      </div>
      <div class="col"><h2>Tank <small>← →</small></h2>${CLASS_ORDER.map((id) => {
        const c = TANK_CLASSES[id];
        return `<button data-cls="${id}" class="${id === cls ? 'on' : ''} ${id === stage.best ? 'best' : ''}">${c.name}${id === 'vanguard' ? ' <small>default</small>' : ''}<small>${c.role}</small></button>`;
      }).join('')}
      </div>
      <div class="col info">
        <h2>${TANK_CLASSES[cls].name}</h2>
        <p>${TANK_CLASSES[cls].blurb}</p>
        <table>
          <tr><td>Speed</td><td>${bar(TANK_CLASSES[cls].speed, 4.5)}</td></tr>
          <tr><td>Armour</td><td>${bar(TANK_CLASSES[cls].hp, 4)}</td></tr>
          <tr><td>Range</td><td>${TANK_CLASSES[cls].lobRange ? 'lob ' + TANK_CLASSES[cls].lobRange : bar(TANK_CLASSES[cls].range, 16)}</td></tr>
          <tr><td>Reload</td><td>${bar(15 / TANK_CLASSES[cls].cooldown, 1)}</td></tr>
        </table>
        <h2>${stage.name}</h2>
        <p>${stage.hint}</p>
        <p class="best">Best with: ${best.name}</p>
        <button class="go" data-go>Start · Enter</button>
      </div>
    </div>`;
}

picker.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest('button');
  if (!b) return;
  if (b.dataset.stage) { stageIdx = Number(b.dataset.stage); preview(); }
  if (b.dataset.cls) { cls = b.dataset.cls as TankClassId; preview(); }
  if ('go' in b.dataset) start();
  else renderPicker();
});

window.addEventListener('keydown', (e) => {
  if (picking) {
    if (e.code === 'ArrowUp' || e.code === 'KeyW') { stageIdx = (stageIdx + STAGES.length - 1) % STAGES.length; preview(); }
    if (e.code === 'ArrowDown' || e.code === 'KeyS') { stageIdx = (stageIdx + 1) % STAGES.length; preview(); }
    const ci = CLASS_ORDER.indexOf(cls);
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') { cls = CLASS_ORDER[(ci + CLASS_ORDER.length - 1) % CLASS_ORDER.length]; preview(); }
    if (e.code === 'ArrowRight' || e.code === 'KeyD') { cls = CLASS_ORDER[(ci + 1) % CLASS_ORDER.length]; preview(); }
    if (e.code === 'Enter') { start(); e.preventDefault(); return; }
    renderPicker();
    e.preventDefault();
    return;
  }
  const d = KEYS[e.code];
  if (d && !held.includes(d)) held.push(d);
  if (FIRE_KEYS.has(e.code)) firing = true;
  if (ALT_KEYS.has(e.code)) alt = true;
  if (e.code === 'Escape' || e.code === 'KeyP') paused = !paused;
  if (e.code === 'Enter' && world.status !== 'playing') openPicker();
  if (d || FIRE_KEYS.has(e.code) || ALT_KEYS.has(e.code)) e.preventDefault();
});
window.addEventListener('keyup', (e) => {
  const d = KEYS[e.code];
  if (d && held.includes(d)) held.splice(held.indexOf(d), 1);
  if (FIRE_KEYS.has(e.code)) firing = false;
  if (ALT_KEYS.has(e.code)) alt = false;
});
window.addEventListener('blur', () => { held.length = 0; firing = false; alt = false; });

function updateHud(): void {
  const enemiesOnMap = world.tanks.filter((t) => t.team === 'enemy').length;
  const me = world.tanks.find((t) => t.id === PLAYER_ID);
  const tier = me?.tier ?? 0;
  const gun = '★'.repeat(tier) + '☆'.repeat(MAX_TIER - tier);
  const c = TANK_CLASSES[world.playerClass];
  const armour = me && c.hp > 1 ? `  ·  Armour ${'■'.repeat(me.hp)}${'□'.repeat(c.hp - me.hp)}` : '';
  const ability = me && c.engineer ? `  ·  Barrier ${me.abilityCd ? Math.ceil((me.abilityCd / BARRIER_COOLDOWN) * 100) + '%' : 'ready (K)'}` : '';
  hud.textContent = `${STAGES[stageIdx].name}  ·  ${c.name}  ·  Lives ${'♥'.repeat(Math.max(world.lives, 0))}${armour}  ·  Gun ${gun}${ability}  ·  Enemies ${world.enemiesLeft + enemiesOnMap}`;
  let msg = '';
  if (picking) msg = '';
  else if (world.status === 'won') msg = 'STAGE CLEAR<small>Enter to choose the next map and tank</small>';
  else if (world.status === 'lost') msg = `${world.coreAlive ? 'OUT OF LIVES' : 'CORE DESTROYED'}<small>Enter to choose map and tank</small>`;
  else if (paused) msg = 'PAUSED<small>Esc to resume</small>';
  overlay.innerHTML = msg;
  overlay.hidden = !msg;
}

// Fixed-step loop: sim at 60 Hz, render every frame. The map behind the picker is a frozen preview.
let acc = 0;
let last = performance.now();
function frame(now: number): void {
  const dt = Math.min((now - last) / 1000, 0.25);
  last = now;
  if (!paused && !picking) acc += dt;
  const events: SimEvent[] = [];
  while (acc >= DT) {
    step(world, [{ tankId: PLAYER_ID, move: held.at(-1) ?? null, fire: firing, alt }]);
    events.push(...world.events);
    acc -= DT;
  }
  view.handle(events);
  view.render(paused || picking ? 0 : dt);
  updateHud();
  requestAnimationFrame(frame);
}
renderPicker();
requestAnimationFrame(frame);
document.body.dataset.ready = '1';
