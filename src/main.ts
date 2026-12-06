import { DT, parseMap, step, type Dir, type InputCommand } from './sim';
import { SceneRenderer } from './render/scene';

const STAGE = [
  '...............',
  '..##..SS..##...',
  '..##......##.~~',
  '......"""......',
  '.SS..####..SS..',
  '.....#.........',
  '~~...#.....""".',
  '.....####......',
  '..##......##...',
  '..##..##..##...',
  '......#..#.....',
  '......#..#.....',
].map((r) => r.padEnd(16, '.'));

const world = parseMap(STAGE);
world.tanks.push({ id: 'p1', pos: { x: 12.5, y: 10.5 }, dir: 'up', speed: 3 });

const KEYS: Record<string, Dir> = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
};
const held: Dir[] = [];
window.addEventListener('keydown', (e) => {
  const d = KEYS[e.code];
  if (d && !held.includes(d)) held.push(d);
});
window.addEventListener('keyup', (e) => {
  const d = KEYS[e.code];
  if (d) held.splice(held.indexOf(d), 1);
});

const view = new SceneRenderer(world);

// Fixed-step loop: sim at 60 Hz, render every frame.
let acc = 0;
let last = performance.now();
function frame(now: number): void {
  acc += Math.min((now - last) / 1000, 0.25);
  last = now;
  while (acc >= DT) {
    const input: InputCommand = { tankId: 'p1', move: held.at(-1) ?? null };
    step(world, [input]);
    acc -= DT;
  }
  view.render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
