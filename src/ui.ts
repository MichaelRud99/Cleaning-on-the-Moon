import { UPG, UpgradeId, PRICE, TUTORIAL_KEY } from './game/config';
import { game, fresh, cap, cost } from './game/state';
import { syncBots } from './game/sim';

interface TutorialStep {
  title: string;
  text: string;
}

const STEPS: TutorialStep[] = [
  {
    title: 'Добро пожаловать на Луну',
    text: 'Луна покрыта пылью, а бюджета хватило только на одну щётку. Твоя задача: убрать всё и построить уборочный бизнес.',
  },
  {
    title: '1. Подметай',
    text: 'Води мышью или пальцем по лунной поверхности с зажатой кнопкой. Чем светлее участок, тем больше на нём пыли. Пыль попадает в контейнер.',
  },
  {
    title: '2. Продавай',
    text: 'Когда контейнер заполнится, нажми «Продать груз». За каждую единицу пыли ты получаешь деньги.',
  },
  {
    title: '3. Улучшай',
    text: 'Трать деньги на радиус, силу уборки и ёмкость контейнера. Купи бота: он сам убирает пыль и продаёт её. Кнопка «?» снова откроет эту подсказку.',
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

export const ui = { tutorialOpen: false };
let tutStep = 0;

export function updateHud(): void {
  const s = game.S;
  hud.textContent = `Деньги: ${s.money.toFixed(0)} $ | Контейнер: ${s.load.toFixed(0)}/${cap(s)}`;
}

export function buildShop(): void {
  const s = game.S;
  shopEl.innerHTML = '';
  (Object.keys(UPG) as UpgradeId[]).forEach((id) => {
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

export function initUi(): void {
  byId<HTMLButtonElement>('sell').onclick = () => {
    game.S.money += game.S.load * PRICE;
    game.S.load = 0;
  };
  byId<HTMLButtonElement>('reset').onclick = () => {
    game.S = fresh();
    syncBots(game.S);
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
