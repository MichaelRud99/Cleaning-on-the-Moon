import { UPG, UpgradeId, TUTORIAL_KEY } from './game/config';
import { game, cap, cost, progress } from './game/state';
import { syncBots } from './game/sim';

interface TutorialStep {
  title: string;
  text: string;
}

const STEPS: TutorialStep[] = [
  {
    title: 'Добро пожаловать на Луну',
    text: 'Ты прилунился на шаттле. Вся поверхность вокруг покрыта слоем пыли в 0,5 см, а бюджета хватило только на одну щётку. Твоя задача: очистить всю витрину Луны.',
  },
  {
    title: '1. Ходи',
    text: 'Управляй героем клавишами WASD или стрелками. На планшете используй джойстик в левом нижнем углу.',
  },
  {
    title: '2. Подметай',
    text: 'Удерживай пробел, левую кнопку мыши или кнопку «Подмести» справа. Щётка убирает пыль перед героем, а очищенная поверхность темнеет.',
  },
  {
    title: '3. Сдавай груз',
    text: 'Когда контейнер полон, вернись на жёлтую площадку вокруг шаттла. Пыль продаётся автоматически, а деньги можно потратить на улучшения и дронов-уборщиков. Кнопка «?» снова откроет эту подсказку.',
  },
];

function byId<T extends HTMLElement>(id: string): T {
  return document.getElementById(id) as T;
}

const hud = byId<HTMLDivElement>('hud');
const shopEl = byId<HTMLDivElement>('shop');
const tutEl = byId<HTMLDivElement>('tutorial');
const tutTitle = byId<HTMLHeadingElement>('tut-title');
const tutText = byId<HTMLParagraphElement>('tut-text');
const tutDots = byId<HTMLDivElement>('tut-dots');
const tutNext = byId<HTMLButtonElement>('tut-next');
const tutSkip = byId<HTMLButtonElement>('tut-skip');

export const ui = { tutorialOpen: false, toastText: '', toastT: 0 };
let tutStep = 0;
let shopSig = '';

export function toast(text: string): void {
  ui.toastText = text;
  ui.toastT = 2.5;
}

export function updateHud(dt: number): void {
  if (ui.toastT > 0) ui.toastT -= dt;
  const s = game.S;
  let t = `Деньги: ${s.money.toFixed(0)} $ | Контейнер: ${s.load.toFixed(0)}/${cap(s)} | Очищено: ${(progress(s) * 100).toFixed(1)}%`;
  if (ui.toastT > 0) t += ` | ${ui.toastText}`;
  hud.textContent = t;
}

export function buildShop(force = false): void {
  const s = game.S;
  const ids = Object.keys(UPG) as UpgradeId[];
  const sig = ids.map((id) => `${s.lv[id]}:${s.money >= cost(s, id) ? 1 : 0}`).join('|');
  if (!force && sig === shopSig) return;
  shopSig = sig;
  shopEl.innerHTML = '';
  ids.forEach((id) => {
    const u = UPG[id];
    const b = document.createElement('button');
    const maxed = u.max !== undefined && s.lv[id] >= u.max;
    b.textContent = `${u.name} (ур. ${s.lv[id]}) — ${maxed ? 'МАКС' : cost(s, id) + ' $'}`;
    b.disabled = maxed || s.money < cost(s, id);
    b.onclick = () => {
      const cur = game.S;
      if (cur.money >= cost(cur, id)) {
        cur.money -= cost(cur, id);
        cur.lv[id]++;
        syncBots(cur);
        buildShop(true);
      }
    };
    shopEl.appendChild(b);
  });
}

function renderStep(): void {
  const step = STEPS[tutStep];
  tutTitle.textContent = step.title;
  tutText.textContent = step.text;
  tutNext.textContent = tutStep === STEPS.length - 1 ? 'Играть' : 'Далее';
  tutDots.innerHTML = '';
  STEPS.forEach((_, i) => {
    const dot = document.createElement('span');
    if (i === tutStep) dot.className = 'active';
    tutDots.appendChild(dot);
  });
}

export function showTutorial(): void {
  tutStep = 0;
  ui.tutorialOpen = true;
  renderStep();
  tutEl.classList.remove('hidden');
}

function closeTutorial(): void {
  ui.tutorialOpen = false;
  tutEl.classList.add('hidden');
  localStorage.setItem(TUTORIAL_KEY, '1');
}

export function initUi(onReset: () => void): void {
  byId<HTMLButtonElement>('reset').onclick = () => {
    onReset();
    buildShop(true);
  };
  byId<HTMLButtonElement>('help').onclick = showTutorial;
  tutNext.onclick = () => {
    if (tutStep < STEPS.length - 1) {
      tutStep++;
      renderStep();
    } else {
      closeTutorial();
    }
  };
  tutSkip.onclick = closeTutorial;
  if (!localStorage.getItem(TUTORIAL_KEY)) showTutorial();
}
