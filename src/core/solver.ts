/** Saf sudoku mantığı. Board = 81 uzunluğunda dizi, 0 = boş. */
export type Board = number[];

export const row = (i: number) => (i / 9) | 0;
export const col = (i: number) => i % 9;
export const box = (i: number) => ((row(i) / 3) | 0) * 3 + ((col(i) / 3) | 0);

export const PEERS: number[][] = Array.from({ length: 81 }, (_, i) => {
  const s = new Set<number>();
  for (let j = 0; j < 81; j++) {
    if (j !== i && (row(j) === row(i) || col(j) === col(i) || box(j) === box(i))) s.add(j);
  }
  return [...s];
});

/** Her hücre için aday bit maskesi (bit d-1 = d aday). Çelişki varsa null. */
function initMasks(b: Board) {
  const rows = new Array(9).fill(0), cols = new Array(9).fill(0), boxes = new Array(9).fill(0);
  for (let i = 0; i < 81; i++) {
    const v = b[i];
    if (!v) continue;
    const m = 1 << (v - 1);
    if (rows[row(i)] & m || cols[col(i)] & m || boxes[box(i)] & m) return null;
    rows[row(i)] |= m; cols[col(i)] |= m; boxes[box(i)] |= m;
  }
  return { rows, cols, boxes };
}

const popcount = (n: number) => { let c = 0; while (n) { n &= n - 1; c++; } return c; };

/** Çözüm sayısını (en fazla limit) sayar; ilk çözümü döner. */
export function solve(b: Board, limit = 2, rng?: () => number): { count: number; solution: Board | null } {
  const g = b.slice();
  const m = initMasks(g);
  if (!m) return { count: 0, solution: null };
  const { rows, cols, boxes } = m;
  let count = 0;
  let solution: Board | null = null;

  const rec = (): void => {
    let best = -1, bestMask = 0, bestN = 10;
    for (let i = 0; i < 81; i++) {
      if (g[i]) continue;
      const mask = ~(rows[row(i)] | cols[col(i)] | boxes[box(i)]) & 0x1ff;
      const n = popcount(mask);
      if (n < bestN) { best = i; bestMask = mask; bestN = n; if (n <= 1) break; }
    }
    if (best === -1) { count++; if (!solution) solution = g.slice(); return; }
    if (bestN === 0) return;
    const digits: number[] = [];
    for (let d = 1; d <= 9; d++) if (bestMask & (1 << (d - 1))) digits.push(d);
    if (rng) shuffle(digits, rng);
    const r = row(best), c = col(best), bx = box(best);
    for (const d of digits) {
      const bit = 1 << (d - 1);
      g[best] = d; rows[r] |= bit; cols[c] |= bit; boxes[bx] |= bit;
      rec();
      g[best] = 0; rows[r] &= ~bit; cols[c] &= ~bit; boxes[bx] &= ~bit;
      if (count >= limit) return;
    }
  };
  rec();
  return { count, solution };
}

export function shuffle<T>(a: T[], rng: () => number): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function candidates(b: Board, i: number): number[] {
  if (b[i]) return [];
  const used = new Set(PEERS[i].map((p) => b[p]));
  const out: number[] = [];
  for (let d = 1; d <= 9; d++) if (!used.has(d)) out.push(d);
  return out;
}

export interface Step {
  cell: number;
  digit: number;
  kind: 'naked' | 'hidden';
  unit?: 'row' | 'col' | 'box';
}

const UNITS: { type: 'row' | 'col' | 'box'; cells: number[] }[] = [];
for (let u = 0; u < 9; u++) {
  UNITS.push({ type: 'row', cells: Array.from({ length: 9 }, (_, k) => u * 9 + k) });
  UNITS.push({ type: 'col', cells: Array.from({ length: 9 }, (_, k) => k * 9 + u) });
  const r0 = ((u / 3) | 0) * 3, c0 = (u % 3) * 3;
  UNITS.push({ type: 'box', cells: Array.from({ length: 9 }, (_, k) => (r0 + ((k / 3) | 0)) * 9 + c0 + (k % 3)) });
}

/** Sıradaki mantıklı hamle: önce tek aday, sonra gizli tek. */
export function nextLogicalStep(b: Board, allowHidden = true): Step | null {
  for (let i = 0; i < 81; i++) {
    if (b[i]) continue;
    const c = candidates(b, i);
    if (c.length === 1) return { cell: i, digit: c[0], kind: 'naked' };
  }
  if (!allowHidden) return null;
  for (const u of UNITS) {
    for (let d = 1; d <= 9; d++) {
      if (u.cells.some((i) => b[i] === d)) continue;
      const spots = u.cells.filter((i) => !b[i] && candidates(b, i).includes(d));
      if (spots.length === 1) return { cell: spots[0], digit: d, kind: 'hidden', unit: u.type };
    }
  }
  return null;
}

/** 0 = sadece tek aday, 1 = gizli tek de gerekir, 2 = daha ileri teknik/tahmin */
export function logicalGrade(b: Board): 0 | 1 | 2 {
  const g = b.slice();
  let grade: 0 | 1 | 2 = 0;
  for (;;) {
    if (g.every((v) => v)) return grade;
    let s = nextLogicalStep(g, false);
    if (!s) { s = nextLogicalStep(g, true); if (s) grade = Math.max(grade, 1) as 0 | 1 | 2; }
    if (!s) return 2;
    g[s.cell] = s.digit;
  }
}
