import { N, CS, R, PAD_R, DUST_MAX, SAVE_KEY, UPG, UpgradeId } from './config';

export interface Bot {
  x: number;
  z: number;
  tx: number | null;
  tz: number | null;
}

export interface Hero {
  x: number;
  z: number;
  ang: number;
}

export interface State {
  money: number;
  load: number;
  lv: Record<UpgradeId, number>;
  dust: Float32Array;
  remaining: number;
  total: number;
  bots: Bot[];
  hero: Hero;
  introDone: boolean;
}

interface Saved {
  money: number;
  load: number;
  lv: Partial<Record<UpgradeId, number>>;
  hero: Hero;
  introDone: boolean;
  dust: string;
}

export const cellCenter = (i: number): number => -R + (i + 0.5) * CS;

function isDustCell(x: number, z: number): boolean {
  const d = Math.hypot(x, z);
  return d < R - 0.25 && d > PAD_R;
}

function computeTotal(): number {
  let n = 0;
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      if (isDustCell(cellCenter(i), cellCenter(j))) n++;
    }
  }
  return n * DUST_MAX;
}

const TOTAL = computeTotal();

export function fresh(): State {
  const dust = new Float32Array(N * N);
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      if (isDustCell(cellCenter(i), cellCenter(j))) dust[j * N + i] = DUST_MAX;
    }
  }
  return {
    money: 0,
    load: 0,
    lv: { radius: 0, power: 0, cap: 0, speed: 0, bots: 0 },
    dust,
    remaining: TOTAL,
    total: TOTAL,
    bots: [],
    hero: { x: 0, z: 0, ang: 0 },
    introDone: false,
  };
}

function toB64(a: Float32Array): string {
  const u = new Uint8Array(a.length);
  for (let i = 0; i < a.length; i++) u[i] = Math.round(a[i]);
  let bin = '';
  for (let i = 0; i < u.length; i += 0x4000) {
    bin += String.fromCharCode(...u.subarray(i, i + 0x4000));
  }
  return btoa(bin);
}

function fromB64(str: string): Float32Array {
  const bin = atob(str);
  const a = new Float32Array(bin.length);
  for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
  return a;
}

export function loadState(): State {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const v = JSON.parse(raw) as Saved;
      const dust = fromB64(v.dust);
      if (dust.length === N * N && v.lv && v.hero) {
        let rem = 0;
        for (let i = 0; i < dust.length; i++) rem += dust[i];
        const lv: Record<UpgradeId, number> = {
          radius: v.lv.radius ?? 0,
          power: v.lv.power ?? 0,
          cap: v.lv.cap ?? 0,
          speed: v.lv.speed ?? 0,
          bots: v.lv.bots ?? 0,
        };
        return {
          money: v.money,
          load: v.load,
          lv,
          dust,
          remaining: rem,
          total: TOTAL,
          bots: [],
          hero: v.hero,
          introDone: v.introDone,
        };
      }
    }
  } catch {
    /* повреждённое сохранение */
  }
  return fresh();
}

export function saveState(s: State): void {
  const v: Saved = {
    money: s.money,
    load: s.load,
    lv: s.lv,
    hero: s.hero,
    introDone: s.introDone,
    dust: toB64(s.dust),
  };
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(v));
  } catch {
    /* нет места в localStorage */
  }
}

export const game: { S: State } = { S: loadState() };

export const cap = (s: State): number => 40 + s.lv.cap * 30;
export const radius = (s: State): number => 1.2 + s.lv.radius * 0.35;
export const power = (s: State): number => 1 + s.lv.power * 0.35;
export const heroSpeed = (s: State): number => 5.5 + s.lv.speed * 0.6;
export const cost = (s: State, id: UpgradeId): number =>
  Math.floor(UPG[id].base * Math.pow(UPG[id].k, s.lv[id]));
export const progress = (s: State): number =>
  s.total > 0 ? Math.min(1, Math.max(0, 1 - s.remaining / s.total)) : 0;
