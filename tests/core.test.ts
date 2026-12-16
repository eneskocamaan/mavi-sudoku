import { describe, it, expect } from 'vitest';
import { generate } from '../src/core/generator';
import { solve, logicalGrade } from '../src/core/solver';

describe('generator', () => {
  for (const d of ['easy', 'medium', 'hard'] as const) {
    it(`${d}: tek çözümlü ve çözümle uyumlu`, () => {
      for (let n = 0; n < 5; n++) {
        const { puzzle, solution } = generate(d);
        const r = solve(puzzle, 2);
        expect(r.count).toBe(1);
        expect(r.solution).toEqual(solution);
        puzzle.forEach((v, i) => { if (v) expect(v).toBe(solution[i]); });
      }
    });
  }
  it('easy sadece tek adayla çözülür', () => {
    expect(logicalGrade(generate('easy').puzzle)).toBe(0);
  });
  it('hard daha az ipucu içerir', () => {
    const c = (b: number[]) => b.filter(Boolean).length;
    expect(c(generate('hard').puzzle)).toBeLessThan(c(generate('easy').puzzle));
  });
});
