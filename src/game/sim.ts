import { N, CS, R, DUST_MAX, DUST_RATE, PRICE, SELL_R, SHUTTLE_R } from './config';
import { State, Bot, cap, cellCenter, radius, heroSpeed } from './state';

export const flags = { dirty: true };

function cellIndex(v: number): number {
  return Math.min(N - 1, Math.max(0, Math.floor((v + R) / CS)));
}

export function sweepAt(
  s: State,
  px: number,
  pz: number,
  r: number,
  rate: number,
  dt: number,
  toLoad: boolean,
): number {
  const i0 = cellIndex(px - r);
  const i1 = cellIndex(px + r);
  const j0 = cellIndex(pz - r);
  const j1 = cellIndex(pz + r);
  const room = toLoad ? cap(s) - s.load : Infinity;
  const amt = rate * dt;
  let got = 0;
  for (let j = j0; j <= j1; j++) {
    const dz = cellCenter(j) - pz;
    for (let i = i0; i <= i1; i++) {
      const dx = cellCenter(i) - px;
      if (dx * dx + dz * dz > r * r) continue;
      const idx = j * N + i;
      const d = s.dust[idx];
      if (d <= 0) continue;
      const take = Math.min(d, amt, (room - got) * DUST_MAX);
      if (take <= 0) continue;
      s.dust[idx] = d - take;
      got += take / DUST_MAX;
      s.remaining -= take;
    }
  }
  if (toLoad) s.load += got;
  if (got > 0) flags.dirty = true;
  return got;
}

export function sweepPoint(s: State): { x: number; z: number } {
  const d = 0.9 + radius(s) * 0.55;
  return { x: s.hero.x + Math.sin(s.hero.ang) * d, z: s.hero.z + Math.cos(s.hero.ang) * d };
}

export function moveHero(s: State, dt: number, mx: number, mz: number): boolean {
  const len = Math.hypot(mx, mz);
  if (len < 0.08) return false;
  const k = len > 1 ? 1 / len : 1;
  const vx = mx * k;
  const vz = mz * k;
  const sp = heroSpeed(s);
  let x = s.hero.x + vx * sp * dt;
  let z = s.hero.z + vz * sp * dt;
  const d = Math.hypot(x, z);
  if (d > R - 1) {
    x = (x / d) * (R - 1);
    z = (z / d) * (R - 1);
  }
  const d2 = Math.hypot(x, z);
  if (d2 < SHUTTLE_R) {
    if (d2 > 0.001) {
      x = (x / d2) * SHUTTLE_R;
      z = (z / d2) * SHUTTLE_R;
    } else {
      z = SHUTTLE_R;
    }
  }
  s.hero.x = x;
  s.hero.z = z;
  const target = Math.atan2(vx, vz);
  let da = target - s.hero.ang;
  da = Math.atan2(Math.sin(da), Math.cos(da));
  s.hero.ang += da * Math.min(1, dt * 12);
  return true;
}

export function trySell(s: State): number {
  if (s.load <= 0) return 0;
  if (Math.hypot(s.hero.x, s.hero.z) > SELL_R) return 0;
  const gain = s.load * PRICE;
  s.money += gain;
  s.load = 0;
  return gain;
}

export function syncBots(s: State): void {
  while (s.bots.length < s.lv.bots) {
    const a = Math.random() * Math.PI * 2;
    const rr = Math.sqrt(Math.random()) * (R - 2);
    s.bots.push({ x: Math.cos(a) * rr, z: Math.sin(a) * rr, tx: null, tz: null });
  }
  s.bots.length = s.lv.bots;
}

function botTarget(s: State, b: Bot): void {
  let best = -1;
  let bx = 0;
  let bz = 0;
  for (let n = 0; n < 30; n++) {
    const a = Math.random() * Math.PI * 2;
    const rr = Math.sqrt(Math.random()) * (R - 1);
    const x = Math.cos(a) * rr;
    const z = Math.sin(a) * rr;
    const d = s.dust[cellIndex(z) * N + cellIndex(x)];
    if (d > best) {
      best = d;
      bx = x;
      bz = z;
    }
  }
  if (best > 0) {
    b.tx = bx;
    b.tz = bz;
  } else {
    b.tx = null;
    b.tz = null;
  }
}

export function updBots(s: State, dt: number): void {
  for (const b of s.bots) {
    if (b.tx === null || b.tz === null) {
      botTarget(s, b);
      continue;
    }
    const dx = b.tx - b.x;
    const dz = b.tz - b.z;
    const d = Math.hypot(dx, dz);
    const sp = 4 * dt;
    if (d <= sp) {
      b.x = b.tx;
      b.z = b.tz;
      const got = sweepAt(s, b.x, b.z, 1.8, DUST_RATE * 4, 0.5, false);
      s.money += got * PRICE;
      b.tx = null;
      b.tz = null;
    } else {
      b.x += (dx / d) * sp;
      b.z += (dz / d) * sp;
    }
  }
}
