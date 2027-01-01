const W = 40;
const H = 24;
const CELL = 20;
const MAXDUST = 5;
const PRICE = 2;
const TUTORIAL_KEY = 'ms_tutorial';

type UpgradeId = 'radius' | 'power' | 'cap' | 'bots';

interface Upgrade {
  name: string;
  base: number;
  k: number;
  max?: number;
}

interface Bot {
  x: number;
  y: number;
  tx: number | null;
  ty: number | null;
}

interface State {
  money: number;
  load: number;
  lv: Record<UpgradeId, number>;
  grid: number[];
  bots: Bot[];
  t: number;
}

interface Point {
  x: number;
  y: number;
}

interface TutorialStep {
  title: string;
  text: string;
}

const UPG: Record<UpgradeId, Upgrade> = {
  radius: { name: 'Радиус щётки', base: 20, k: 1.5, max: 8 },
  power: { name: 'Сила уборки', base: 15, k: 1.4 },
  cap: { name: 'Ёмкость контейнера', base: 25, k: 1.35 },
  bots: { name: 'Бот-уборщик', base: 100, k: 1.25 },
};

const STEPS: TutorialStep[] = [
  {
    title: 'Добро пожаловать на Луну',
    text: 'Луна покрыта пылью, а бюджета хватило только на одну щётку. Твоя задача: убрать всё и построить уборочный бизнес.',
  },
  {
    title: '1. Подметай',
    text: 'Води мышью или пальцем по карте с зажатой кнопкой. Чем светлее клетка, тем больше на ней пыли. Пыль попадает в контейнер.',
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

const cv = document.getElementById('c') as HTMLCanvasElement;
const ctx = cv.getContext('2d') as CanvasRenderingContext2D;
const hud = document.getElementById('hud') as HTMLDivElement;
const shopEl = document.getElementById('shop') as HTMLDivElement;
const tutEl = document.getElementById('tutorial') as HTMLDivElement;
const tutTitle = document.getElementById('tut-title') as HTMLHeadingElement;
const tutText = document.getElementById('tut-text') as HTMLParagraphElement;
const tutDots = document.getElementById('tut-dots') as HTMLDivElement;
const tutNext = document.getElementById('tut-next') as HTMLButtonElement;
const tutSkip = document.getElementById('tut-skip') as HTMLButtonElement;
const helpBtn = document.getElementById('help') as HTMLButtonElement;

function fresh(): State {
  return {
    money: 0,
    load: 0,
    lv: { radius: 0, power: 0, cap: 0, bots: 0 },
    grid: Array.from({ length: W * H }, () => MAXDUST),
    bots: [],
    t: Date.now(),
  };
}

function loadState(): State {
  try {
    const raw = localStorage.getItem('ms');
    if (raw) return JSON.parse(raw) as State;
  } catch (e) {
    /* повреждённое сохранение */
  }
  return fresh();
}

let S: State = loadState();

const cap = (): number => 50 + S.lv.cap * 40;
const radius = (): number => 1 + S.lv.radius * 0.7;
const power = (): number => 0.5 + S.lv.power * 0.4;
const cost = (id: UpgradeId): number =>
  Math.floor(UPG[id].base * Math.pow(UPG[id].k, S.lv[id]));

function sweep(cx: number, cy: number, r: number, p: number): void {
  let got = 0;
  const y0 = Math.max(0, Math.floor(cy - r));
  const y1 = Math.min(H - 1, Math.ceil(cy + r));
  const x0 = Math.max(0, Math.floor(cx - r));
  const x1 = Math.min(W - 1, Math.ceil(cx + r));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if ((x - cx) ** 2 + (y - cy) ** 2 > r * r) continue;
      const i = y * W + x;
      const take = Math.min(S.grid[i], p, cap() - S.load - got);
      if (take <= 0) continue;
      S.grid[i] -= take;
      got += take;
    }
  }
  S.load += got;
}

let mouse: Point | null = null;
let down = false;
let tutorialOpen = false;
let tutStep = 0;

function pos(e: PointerEvent): Point {
  const b = cv.getBoundingClientRect();
  return {
    x: ((e.clientX - b.left) * (cv.width / b.width)) / CELL,
    y: ((e.clientY - b.top) * (cv.height / b.height)) / CELL,
  };
}

cv.addEventListener('pointerdown', (e: PointerEvent) => {
  if (tutorialOpen) return;
  e.preventDefault();
  down = true;
  mouse = pos(e);
  cv.setPointerCapture(e.pointerId);
});
cv.addEventListener('pointermove', (e: PointerEvent) => {
  mouse = pos(e);
});
const stopSweep = (): void => {
  down = false;
};
cv.addEventListener('pointerup', stopSweep);
cv.addEventListener('pointercancel', stopSweep);

(document.getElementById('sell') as HTMLButtonElement).onclick = () => {
  S.money += S.load * PRICE;
  S.load = 0;
};
(document.getElementById('reset') as HTMLButtonElement).onclick = () => {
  S = fresh();
  syncBots();
};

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

function showTutorial(): void {
  tutStep = 0;
  tutorialOpen = true;
  down = false;
  renderStep();
  tutEl.classList.remove('hidden');
}

function closeTutorial(): void {
  tutorialOpen = false;
  tutEl.classList.add('hidden');
  localStorage.setItem(TUTORIAL_KEY, '1');
}

tutNext.onclick = () => {
  if (tutStep < STEPS.length - 1) {
    tutStep++;
    renderStep();
  } else {
    closeTutorial();
  }
};
tutSkip.onclick = closeTutorial;
helpBtn.onclick = showTutorial;

function syncBots(): void {
  while (S.bots.length < S.lv.bots) {
    S.bots.push({ x: Math.random() * W, y: Math.random() * H, tx: null, ty: null });
  }
  S.bots.length = S.lv.bots;
}

function botTarget(b: Bot): void {
  let best = -1;
  let bi = -1;
  for (let n = 0; n < 30; n++) {
    const i = (Math.random() * W * H) | 0;
    if (S.grid[i] > best) {
      best = S.grid[i];
      bi = i;
    }
  }
  if (best > 0) {
    b.tx = (bi % W) + 0.5;
    b.ty = ((bi / W) | 0) + 0.5;
  } else {
    b.tx = null;
    b.ty = null;
  }
}

function updBots(dt: number): void {
  for (const b of S.bots) {
    if (b.tx === null || b.ty === null) {
      botTarget(b);
      continue;
    }
    const dx = b.tx - b.x;
    const dy = b.ty - b.y;
    const d = Math.hypot(dx, dy);
    const sp = 4 * dt;
    if (d <= sp) {
      b.x = b.tx;
      b.y = b.ty;
      const before = S.load;
      S.load = 0;
      sweep(b.x, b.y, 1.5, 1);
      S.money += S.load * PRICE;
      S.load = before;
      b.tx = null;
      b.ty = null;
    } else {
      b.x += (dx / d) * sp;
      b.y += (dy / d) * sp;
    }
  }
}

function buildShop(): void {
  shopEl.innerHTML = '';
  (Object.keys(UPG) as UpgradeId[]).forEach((id) => {
    const u = UPG[id];
    const b = document.createElement('button');
    const maxed = u.max !== undefined && S.lv[id] >= u.max;
    b.textContent = `${u.name} (ур. ${S.lv[id]}) — ${maxed ? 'МАКС' : cost(id) + ' $'}`;
    b.disabled = maxed || S.money < cost(id);
    b.onclick = () => {
      if (S.money >= cost(id)) {
        S.money -= cost(id);
        S.lv[id]++;
        syncBots();
      }
    };
    shopEl.appendChild(b);
  });
}

function regen(): void {
  const i = (Math.random() * W * H) | 0;
  if (S.grid[i] < MAXDUST) S.grid[i] += 0.5;
}

function draw(): void {
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const v = S.grid[y * W + x] / MAXDUST;
      const c = (60 + v * 140) | 0;
      ctx.fillStyle = `rgb(${c},${c},${c})`;
      ctx.fillRect(x * CELL, y * CELL, CELL - 1, CELL - 1);
    }
  }
  ctx.fillStyle = '#4af';
  for (const b of S.bots) ctx.fillRect(b.x * CELL - 4, b.y * CELL - 4, 8, 8);
  if (mouse) {
    ctx.strokeStyle = '#fa0';
    ctx.beginPath();
    ctx.arc(mouse.x * CELL, mouse.y * CELL, radius() * CELL, 0, Math.PI * 2);
    ctx.stroke();
  }
  hud.textContent = `Деньги: ${S.money.toFixed(0)} $ | Контейнер: ${S.load.toFixed(0)}/${cap()}`;
}

let last = performance.now();
let acc = 0;
let saveT = 0;

function loop(now: number): void {
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  if (!tutorialOpen) {
    if (down && mouse) sweep(mouse.x, mouse.y, radius(), power());
    updBots(dt);
    for (let i = 0; i < 3; i++) regen();
    acc += dt;
    if (acc > 0.25) {
      buildShop();
      acc = 0;
    }
    saveT += dt;
    if (saveT > 5) {
      localStorage.setItem('ms', JSON.stringify(S));
      saveT = 0;
    }
  }
  draw();
  requestAnimationFrame(loop);
}

syncBots();
buildShop();
if (!localStorage.getItem(TUTORIAL_KEY)) showTutorial();
requestAnimationFrame(loop);
