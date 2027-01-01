export const R = 60;
export const N = 256;
export const CS = (2 * R) / N;
export const PAD_R = 7;
export const SELL_R = 8.5;
export const SHUTTLE_R = 2.6;
export const DUST_MAX = 255;
export const DUST_RATE = 100;
export const PRICE = 2;
export const MAX_BOTS = 200;
export const TUTORIAL_KEY = 'ms_tutorial_v2';
export const SAVE_KEY = 'ms3d_v2';

export type UpgradeId = 'radius' | 'power' | 'cap' | 'speed' | 'bots';

export interface Upgrade {
  name: string;
  base: number;
  k: number;
  max?: number;
}

export const UPG: Record<UpgradeId, Upgrade> = {
  radius: { name: 'Радиус щётки', base: 20, k: 1.5, max: 8 },
  power: { name: 'Сила уборки', base: 15, k: 1.4 },
  cap: { name: 'Ёмкость контейнера', base: 25, k: 1.35 },
  speed: { name: 'Скорость героя', base: 30, k: 1.4, max: 10 },
  bots: { name: 'Дрон-уборщик', base: 100, k: 1.25, max: MAX_BOTS },
};
