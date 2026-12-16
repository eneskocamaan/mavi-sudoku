import { describe, it, expect } from 'vitest';
import { Game } from '../src/state/game';

const fillAll = (g: Game, wrongAt = -1) => {
  g.values.forEach((v, i) => {
    if (v) return;
    g.selected = i;
    g.input(i === wrongAt ? (g.solution[i] % 9) + 1 : g.solution[i]);
  });
};

describe('hata gösterimi', () => {
  it('kolay: yanlış rakam anında gösterilir', () => {
    const g = Game.create('easy');
    const i = g.values.indexOf(0);
    g.selected = i; g.input((g.solution[i] % 9) + 1);
    expect(g.showWrong(i)).toBe(true);
  });
  it('zor: tahta dolana kadar gizli, dolunca gösterilir', () => {
    const g = Game.create('hard');
    const i = g.values.indexOf(0);
    g.selected = i; g.input((g.solution[i] % 9) + 1);
    expect(g.showWrong(i)).toBe(false);
    fillAll(g, i);
    expect(g.won).toBe(false);
    expect(g.reveal).toBe(true);
    expect(g.showWrong(i)).toBe(true);
    g.selected = i; g.input(g.solution[i]);
    expect(g.won).toBe(true);
  });
  it('zor: tuş takımı sayısı doğruluk sızdırmaz', () => {
    const g = Game.create('hard');
    const i = g.values.indexOf(0);
    const wrong = (g.solution[i] % 9) + 1;
    const before = g.count(wrong);
    g.selected = i; g.input(wrong);
    expect(g.count(wrong)).toBe(before + 1);
  });
});
