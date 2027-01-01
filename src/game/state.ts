import { W, H, MAXDUST, SAVE_KEY, UPG, UpgradeId } from './config';

export interface Bot {
  x: number;
  y: number;
  tx: number | null;
  ty: number | null;
}

export interface State {
  money: number;
  load: number;
  lv: Record<UpgradeId, number>;
  grid: number[];
  bots: Bot[];
  t: number;
}

export function fresh(): State {
  return {
    money: 0,
    load: 0,
    lv: { radius: 0, power: 0, cap: 0, bots: 0 },
    grid: Array.from({ length: W * H }, () => MAXDUST),
    bots: [],
    t: Date.now(),
  };
}

export function loadState(): State {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const s = JSON.parse(raw) as State;
      if (s.grid && s.grid.length === W * H && s.lv) return s;
    }
  } catch {
    /* повреждённое сохранение */
  }
  return fresh();
}

export function saveState(s: State): void {
  localStorage.setItem(SAVE_KEY, JSON.stringify(s));
}

export const game: { S: State } = { S: loadState() };

export const cap = (s: State): number => 50 + s.lv.cap * 40;
export const radius = (s: State): number => 1 + s.lv.radius * 0.7;
export const power = (s: State): number => 0.5 + s.lv.power * 0.4;
export const cost = (s: State, id: UpgradeId): number =>
  Math.floor(UPG[id].base * Math.pow(UPG[id].k, s.lv[id]));
