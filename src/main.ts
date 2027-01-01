import { createView, GridPoint } from './render/scene';
import { game, saveState, radius, power } from './game/state';
import { sweep, updBots, regen, syncBots } from './game/sim';
import { ui, initUi, buildShop, updateHud } from './ui';

const host = document.getElementById('view') as HTMLDivElement;
const view = createView(host);
const el = view.canvas;

let cursor: GridPoint | null = null;
let down = false;

el.addEventListener('pointerdown', (e: PointerEvent) => {
  if (ui.tutorialOpen) return;
  e.preventDefault();
  down = true;
  cursor = view.pick(e.clientX, e.clientY) ?? cursor;
  el.setPointerCapture(e.pointerId);
});
el.addEventListener('pointermove', (e: PointerEvent) => {
  cursor = view.pick(e.clientX, e.clientY) ?? cursor;
});
const stopSweep = (): void => {
  down = false;
};
el.addEventListener('pointerup', stopSweep);
el.addEventListener('pointercancel', stopSweep);
window.addEventListener('resize', () => view.resize());

let last = performance.now();
let acc = 0;
let saveT = 0;

function loop(now: number): void {
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  const s = game.S;
  if (!ui.tutorialOpen) {
    if (down && cursor) sweep(s, cursor.x, cursor.y, radius(s), power(s));
    updBots(s, dt);
    for (let i = 0; i < 3; i++) regen(s);
    acc += dt;
    if (acc > 0.25) {
      buildShop();
      acc = 0;
    }
    saveT += dt;
    if (saveT > 5) {
      saveState(s);
      saveT = 0;
    }
  }
  updateHud();
  view.draw(s, cursor);
  requestAnimationFrame(loop);
}

syncBots(game.S);
initUi();
buildShop();
requestAnimationFrame(loop);
