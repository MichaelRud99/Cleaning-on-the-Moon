import { W, H, MAXDUST, PRICE } from './config';
import { State, Bot, cap } from './state';

export function sweep(s: State, cx: number, cy: number, r: number, p: number): void {
  let got = 0;
  const y0 = Math.max(0, Math.floor(cy - r));
  const y1 = Math.min(H - 1, Math.ceil(cy + r));
  const x0 = Math.max(0, Math.floor(cx - r));
  const x1 = Math.min(W - 1, Math.ceil(cx + r));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 > r * r) continue;
      const i = y * W + x;
      const take = Math.min(s.grid[i], p, cap(s) - s.load - got);
      if (take <= 0) continue;
      s.grid[i] -= take;
      got += take;
    }
  }
  s.load += got;
}

export function syncBots(s: State): void {
  while (s.bots.length < s.lv.bots) {
    s.bots.push({ x: Math.random() * W, y: Math.random() * H, tx: null, ty: null });
  }
  s.bots.length = s.lv.bots;
}

function botTarget(s: State, b: Bot): void {
  let best = -1;
  let bi = -1;
  for (let n = 0; n < 30; n++) {
    const i = (Math.random() * W * H) | 0;
    if (s.grid[i] > best) {
      best = s.grid[i];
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

export function updBots(s: State, dt: number): void {
  for (const b of s.bots) {
    if (b.tx === null || b.ty === null) {
      botTarget(s, b);
      continue;
    }
    const dx = b.tx - b.x;
    const dy = b.ty - b.y;
    const d = Math.hypot(dx, dy);
    const sp = 4 * dt;
    if (d <= sp) {
      b.x = b.tx;
      b.y = b.ty;
      const before = s.load;
      s.load = 0;
      sweep(s, b.x, b.y, 1.5, 1);
      s.money += s.load * PRICE;
      s.load = before;
      b.tx = null;
      b.ty = null;
    } else {
      b.x += (dx / d) * sp;
      b.y += (dy / d) * sp;
    }
  }
}

export function regen(s: State): void {
  const i = (Math.random() * W * H) | 0;
  if (s.grid[i] < MAXDUST) s.grid[i] += 0.5;
}
