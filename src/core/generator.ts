import { Board, solve, shuffle, logicalGrade } from './solver';

export type Difficulty = 'easy' | 'medium' | 'hard';

/** Hedef ipucu aralığı ve gereken mantıksal seviye. */
const SPEC: Record<Difficulty, { clues: [number, number]; grade: (g: number) => boolean }> = {
  easy: { clues: [38, 44], grade: (g) => g === 0 },
  medium: { clues: [32, 37], grade: (g) => g <= 1 },
  hard: { clues: [25, 31], grade: () => true },
};

export interface Puzzle { puzzle: Board; solution: Board; difficulty: Difficulty }

export function generate(difficulty: Difficulty, rng: () => number = Math.random): Puzzle {
  const spec = SPEC[difficulty];
  let fallback: Puzzle | null = null;
  for (let attempt = 0; attempt < 60; attempt++) {
    const solution = solve(new Array(81).fill(0), 1, rng).solution!;
    const target = spec.clues[0] + Math.floor(rng() * (spec.clues[1] - spec.clues[0] + 1));
    const puzzle = solution.slice();
    let clues = 81;
    for (const i of shuffle(Array.from({ length: 81 }, (_, k) => k), rng)) {
      if (clues <= target) break;
      const v = puzzle[i];
      puzzle[i] = 0;
      if (solve(puzzle, 2).count !== 1) puzzle[i] = v; else clues--;
    }
    const p = { puzzle, solution, difficulty };
    if (clues <= spec.clues[1]) {
      fallback = p;
      const g = logicalGrade(puzzle);
      const ok = difficulty === 'hard' ? g === 2 : difficulty === 'medium' ? g === 1 : g === 0;
      if (ok) return p;
    }
  }
  return fallback ?? generate(difficulty, rng);
}
