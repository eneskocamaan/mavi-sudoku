import { generate, type Difficulty } from '../core/generator';
import { box, col, PEERS, row } from '../core/solver';
import type { SavedGame } from './storage';

export class Game {
  puzzle: number[]; solution: number[]; values: number[]; notes: number[];
  difficulty: Difficulty; elapsed = 0; mistakes = 0;
  /** Zor modda: tahta dolup çözüm tutmayınca yanlışlar gösterilir. */
  reveal = false;
  selected = -1; noteMode = false; won = false;

  constructor(s: Pick<SavedGame, 'puzzle' | 'solution' | 'difficulty'> & Partial<SavedGame>) {
    this.puzzle = s.puzzle; this.solution = s.solution; this.difficulty = s.difficulty;
    this.values = s.values ?? s.puzzle.slice();
    this.notes = s.notes ?? new Array(81).fill(0);
    this.elapsed = s.elapsed ?? 0; this.mistakes = s.mistakes ?? 0; this.reveal = s.reveal ?? false;
  }
  static create(d: Difficulty) { return new Game(generate(d)); }

  toSave(): SavedGame {
    return { puzzle: this.puzzle, solution: this.solution, values: this.values, notes: this.notes,
      difficulty: this.difficulty, elapsed: this.elapsed, mistakes: this.mistakes, reveal: this.reveal };
  }

  /** Kolay/Orta: yanlış rakam anında gösterilir. Zor: gösterilmez. */
  get instantCheck() { return this.difficulty !== 'hard'; }
  isGiven(i: number) { return this.puzzle[i] !== 0; }
  isWrong(i: number) { return this.values[i] !== 0 && this.values[i] !== this.solution[i]; }
  /** Ekranda kırmızı gösterilsin mi? */
  showWrong(i: number) { return this.isWrong(i) && (this.instantCheck || this.reveal); }
  isFull() { return this.values.every((v) => v !== 0); }
  /** Tuş takımı için yerleşmiş adet. Zor modda doğruluk sızdırmamak için ham sayı. */
  count(d: number) {
    return this.values.reduce((n, v, i) => n + (v === d && (!this.instantCheck || !this.isWrong(i)) ? 1 : 0), 0);
  }

  /** Seçili hücreye rakam yaz (not modunda not değiştir). */
  input(d: number) {
    const i = this.selected;
    if (i < 0 || this.isGiven(i) || this.won) return;
    if (this.noteMode) {
      if (this.values[i]) return;
      this.notes[i] ^= 1 << (d - 1);
      return;
    }
    if (this.values[i] === d) return;
    this.values[i] = d; this.notes[i] = 0;
    if (d !== this.solution[i]) this.mistakes++;
    for (const p of PEERS[i]) this.notes[p] &= ~(1 << (d - 1));
    this.check();
  }
  erase() {
    const i = this.selected;
    if (i < 0 || this.isGiven(i) || this.won || (!this.values[i] && !this.notes[i])) return;
    this.values[i] = 0; this.notes[i] = 0;
  }

  private check() {
    if (this.values.every((v, i) => v === this.solution[i])) this.won = true;
    else if (this.isFull()) this.reveal = true;
  }

  related(i: number) {
    return (j: number) => row(j) === row(i) || col(j) === col(i) || box(j) === box(i);
  }
}
