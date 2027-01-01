export const W = 48;
export const H = 32;
export const MAXDUST = 5;
export const PRICE = 2;
export const TUTORIAL_KEY = 'ms_tutorial';
export const SAVE_KEY = 'ms3d';
export const MAX_BOTS = 200;

export type UpgradeId = 'radius' | 'power' | 'cap' | 'bots';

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
  bots: { name: 'Бот-уборщик', base: 100, k: 1.25, max: MAX_BOTS },
};
