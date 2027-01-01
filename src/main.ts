import { createView } from './render/scene';
import { game, saveState, fresh, radius, power, cap } from './game/state';
import { sweepAt, sweepPoint, moveHero, updBots, trySell, syncBots, flags } from './game/sim';
import { DUST_RATE, SHUTTLE_R } from './game/config';
import { initInput, pollInput, input } from './input';
import { ui, initUi, buildShop, updateHud, toast } from './ui';

const INTRO_TIME = 2.6;

const host = document.getElementById('view') as HTMLDivElement;
const view = createView(host);
initInput(view.canvas);
window.addEventListener('resize', () => view.resize());

let introT = game.S.introDone ? INTRO_TIME : 0;
let last = performance.now();
let saveT = 0;
let fullT = 0;

function onReset(): void {
  game.S = fresh();
  syncBots(game.S);
  introT = 0;
  flags.dirty = true;
  view.snapCamera(game.S);
}

function loop(now: number): void {
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  const s = game.S;
  let moving = false;
  let sweeping = false;

  if (!ui.tutorialOpen) {
    pollInput();
    if (!s.introDone) {
      introT += dt;
      const k = Math.min(introT / INTRO_TIME, 1);
      s.hero.ang = 0;
      s.hero.z = k * (SHUTTLE_R + 1.6);
      moving = true;
      if (k >= 1) s.introDone = true;
    } else {
      moving = moveHero(s, dt, input.mx, input.mz);
      if (input.sweep) {
        sweeping = true;
        const p = sweepPoint(s);
        sweepAt(s, p.x, p.z, radius(s), DUST_RATE * power(s), dt, true);
        if (s.load >= cap(s) - 0.01 && fullT <= 0) {
          toast('Контейнер полон: вернись к шаттлу');
          fullT = 5;
        }
      }
    }
    fullT -= dt;
    const gain = trySell(s);
    if (gain > 0) toast(`Сдано: +${gain.toFixed(0)} $`);
    updBots(s, dt);
    buildShop();
    saveT += dt;
    if (saveT > 10) {
      saveState(s);
      saveT = 0;
    }
  }

  updateHud(dt);
  view.draw(s, dt, { sweeping, moving, showRing: s.introDone && !ui.tutorialOpen });
  requestAnimationFrame(loop);
}

syncBots(game.S);
initUi(onReset);
buildShop(true);
view.snapCamera(game.S);
requestAnimationFrame(loop);
