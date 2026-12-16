import type { Difficulty } from '../core/generator';

const K = { game: 'mavi.game', stats: 'mavi.stats', theme: 'mavi.theme' };

export interface SavedGame {
  puzzle: number[]; solution: number[]; values: number[]; notes: number[];
  difficulty: Difficulty; elapsed: number; mistakes: number; reveal?: boolean;
}
export interface Stats {
  played: number; won: number; streak: number; bestStreak: number;
  best: Partial<Record<Difficulty, number>>;
}

const read = <T>(k: string, d: T): T => {
  try { const s = localStorage.getItem(k); return s ? JSON.parse(s) : d; } catch { return d; }
};
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* dolu/özel mod */ } };

export const loadGame = () => read<SavedGame | null>(K.game, null);
export const saveGame = (g: SavedGame) => write(K.game, g);
export const clearGame = () => { try { localStorage.removeItem(K.game); } catch { /* */ } };
export const loadStats = () => read<Stats>(K.stats, { played: 0, won: 0, streak: 0, bestStreak: 0, best: {} });
export const saveStats = (s: Stats) => write(K.stats, s);
export const loadTheme = (): 'light' | 'dark' => (read<string>(K.theme, 'dark') === 'light' ? 'light' : 'dark');
export const saveTheme = (t: string) => write(K.theme, t);
