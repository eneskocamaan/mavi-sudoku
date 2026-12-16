import './style.css';
import { Game } from './state/game';
import type { Difficulty } from './core/generator';
import { box, col, row } from './core/solver';
import * as store from './state/storage';
import { tr } from './i18n/tr';
import { icons } from './ui/icons';

const LEVELS: Difficulty[] = ['easy', 'medium', 'hard'];
const app = document.getElementById('app')!;
let game: Game | null = null;
let paused = false;
let lastPlaced = -1;

/* ---------- Yardımcılar ---------- */
const fmt = (s: number) => {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  const p = (n: number) => String(n).padStart(2, '0');
  return h ? `${h}:${p(m)}:${p(sec)}` : `${p(m)}:${p(sec)}`;
};
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', html = '') => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html) e.innerHTML = html;
  return e;
};
const button = (html: string, cls: string, onClick: () => void, label?: string) => {
  const b = el('button', cls, html);
  if (label) b.setAttribute('aria-label', label);
  b.addEventListener('click', onClick);
  return b;
};
const buzz = (ms = 8) => { try { navigator.vibrate?.(ms); } catch { /* */ } };

/* ---------- Tema ---------- */
function applyTheme(t: 'light' | 'dark') {
  document.documentElement.dataset.theme = t;
  const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg1').trim();
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bg);
}
function setTheme(t: 'light' | 'dark') { store.saveTheme(t); applyTheme(t); }
applyTheme(store.loadTheme());

function themeSwitch() {
  const seg = el('div', 'seg');
  const cur = store.loadTheme();
  const opt = (t: 'light' | 'dark', ic: string, label: string) =>
    seg.append(button(`${ic}${label}`, t === cur ? 'on' : '', () => {
      setTheme(t);
      seg.querySelectorAll('button').forEach((b, k) => b.classList.toggle('on', (k === 0) === (t === 'light')));
    }));
  opt('light', icons.sun, tr.light);
  opt('dark', icons.moon, tr.dark);
  return seg;
}

/* ---------- Kayıt ---------- */
const persist = () => { if (game && !game.won) store.saveGame(game.toSave()); };

/* ---------- Katmanlar: tam ekran (menü) + alt pencere ---------- */
let screenEl: HTMLElement | null = null;
let sheetEl: HTMLElement | null = null;
const blocked = () => !!screenEl || !!sheetEl || paused;

function closeSheet() { sheetEl?.remove(); sheetEl = null; }
function sheet(build: (s: HTMLElement) => void, dismissable = true) {
  closeSheet();
  sheetEl = el('div', 'overlay');
  const s = el('div', 'sheet');
  s.setAttribute('role', 'dialog');
  build(s);
  sheetEl.append(s);
  if (dismissable) sheetEl.addEventListener('click', (e) => { if (e.target === sheetEl) closeSheet(); });
  document.body.append(sheetEl);
}
const sheetHead = (title: string) => {
  const h = el('div', 'head');
  h.append(el('h2', '', title), button(icons.close, 'iconbtn', closeSheet, tr.close));
  return h;
};

/* ---------- Ana menü ---------- */
function showHome() {
  closeSheet();
  screenEl?.remove();
  screenEl = el('div', 'screen');
  const inner = el('div', 'screen-inner');
  const mini = [5, 0, 3, 0, 9, 0, 1, 0, 7]
    .map((d, k) => `<span class="${k === 4 ? 'c' : ''}" style="animation-delay:${(Math.floor(k / 3) + (k % 3)) * 0.18}s">${d || ''}</span>`).join('');
  inner.append(el('div', 'brand', `<div class="mini glass">${mini}</div><h1>${tr.title}</h1>`));

  const ongoing = game && !game.won ? game.toSave() : store.loadGame();
  if (ongoing) {
    inner.append(button(`${tr.continue}<small>${tr[ongoing.difficulty]} · ${fmt(ongoing.elapsed)}</small>`, 'btn sub', () => {
      if (!game || game.won) loadSaved();
      closeHome();
      enterBoard();
    }));
  }

  inner.append(el('div', 'label', tr.newGame));
  const levels = el('div', 'levels');
  LEVELS.forEach((d, k) => {
    const bars = [0, 1, 2].map((j) => `<span class="${j <= k ? 'on' : ''}"></span>`).join('');
    levels.append(button(
      `<span class="bars">${bars}</span><span class="txt"><b>${tr[d]}</b><small>${tr.levelDesc[d]}</small></span>${icons.arrow}`,
      'level glass', () => startNew(d)));
  });
  inner.append(levels);

  const links = el('div', 'menu-row');
  links.append(
    button(`${icons.chart}${tr.stats}`, 'btn ghost small glass', showStats),
    button(`${icons.help}${tr.help}`, 'btn ghost small glass', showHelp),
    button(store.loadTheme() === 'dark' ? icons.sun : icons.moon, 'btn ghost small square glass', () => {
      setTheme(store.loadTheme() === 'dark' ? 'light' : 'dark'); showHome();
    }, tr.theme),
  );
  inner.append(links);
  screenEl.append(inner);
  document.body.append(screenEl);
}
function closeHome() { screenEl?.remove(); screenEl = null; paused = false; render(); }

function startNew(d: Difficulty) {
  const inProgress = game && !game.won && game.values.some((v, i) => v && !game!.isGiven(i));
  if (!inProgress) return begin(d, !!game && !game.won);
  sheet((s) => {
    s.append(el('h2', '', tr.confirmTitle), el('p', '', tr.confirmNew));
    const r = el('div', 'stats');
    r.append(button(tr.no, 'btn ghost', closeSheet), button(tr.yes, 'btn', () => begin(d, true)));
    s.append(r);
  });
}

function begin(d: Difficulty, abandoned: boolean) {
  const stats = store.loadStats();
  if (abandoned) stats.streak = 0;
  stats.played++;
  store.saveStats(stats);
  game = Game.create(d);
  game.selected = game.values.indexOf(0);
  lastPlaced = -1;
  persist(); closeSheet(); closeHome();
  enterBoard();
}

function enterBoard() {
  boardEl.classList.remove('enter'); void boardEl.offsetWidth; boardEl.classList.add('enter');
  setTimeout(() => boardEl.classList.remove('enter'), 1000);
}

function loadSaved() {
  const s = store.loadGame();
  if (!s) return false;
  game = new Game(s);
  game.selected = game.values.indexOf(0);
  return true;
}

/* ---------- Pencereler ---------- */
function showStats() {
  const s = store.loadStats();
  sheet((sh) => {
    sh.append(sheetHead(tr.stats));
    const g = el('div', 'stats');
    const pct = s.played ? Math.round((s.won / s.played) * 100) : 0;
    ([[tr.played, s.played], [tr.won, s.won], [tr.winRate, `%${pct}`], [tr.streak, s.streak], [tr.bestStreak, s.bestStreak]] as [string, string | number][])
      .forEach(([k, v]) => g.append(el('div', 'stat', `<b>${v}</b><small>${k}</small>`)));
    sh.append(g, el('div', 'label', tr.bestTimes));
    const b = el('div', 'stats three');
    LEVELS.forEach((d) => b.append(el('div', 'stat hl', `<b>${s.best[d] != null ? fmt(s.best[d]!) : '–'}</b><small>${tr[d]}</small>`)));
    sh.append(b);
  });
}

function showHelp() {
  sheet((s) => {
    s.append(sheetHead(tr.help));
    s.append(el('ul', 'rules', tr.rules.map((r) => `<li><span>${r}</span></li>`).join('')));
    s.append(button(tr.close, 'btn ghost', closeSheet));
  });
}

function showPause() {
  if (!game || game.won) return;
  paused = true; render();
  sheet((s) => {
    s.append(el('h2', '', tr.paused));
    const g = el('div', 'stats three');
    g.append(
      el('div', 'stat', `<b>${tr[game!.difficulty]}</b><small>${tr.level}</small>`),
      el('div', 'stat', `<b>${fmt(game!.elapsed)}</b><small>${tr.time}</small>`),
      el('div', 'stat', `<b>${game!.instantCheck ? game!.mistakes : '–'}</b><small>${tr.mistakes}</small>`),
    );
    s.append(g, el('div', 'label', tr.theme), themeSwitch());
    s.append(button(`${icons.play}${tr.resume}`, 'btn', resume));
  }, false);
}
function resume() { paused = false; closeSheet(); render(); }

function onWin() {
  const g = game!;
  const stats = store.loadStats();
  stats.won++; stats.streak++; stats.bestStreak = Math.max(stats.bestStreak, stats.streak);
  const prev = stats.best[g.difficulty];
  const record = prev == null || g.elapsed < prev;
  if (record) stats.best[g.difficulty] = g.elapsed;
  store.saveStats(stats);
  store.clearGame();
  buzz(40);
  confetti();
  setTimeout(() => sheet((s) => {
    s.append(el('div', 'win-mark', icons.trophy), el('h2', 'center', tr.winTitle), el('p', 'center', tr.winText));
    const st = el('div', 'stats three');
    st.append(
      el('div', 'stat hl', `<b>${fmt(g.elapsed)}</b><small>${record ? tr.newRecord : tr.time}</small>`),
      el('div', 'stat', `<b>${g.mistakes}</b><small>${tr.mistakes}</small>`),
      el('div', 'stat', `<b>${tr[g.difficulty]}</b><small>${tr.level}</small>`),
    );
    s.append(st, button(`${tr.again} · ${tr[g.difficulty]}`, 'btn', () => begin(g.difficulty, false)));
    s.append(button(tr.home, 'btn ghost', showHome));
  }, false), 1300);
}

function confetti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const colors = ['#5b9dff', '#8fbfff', '#2f6fe0', '#d6e6ff', '#ffffff'];
  for (let i = 0; i < 70; i++) {
    const c = el('div', 'confetti');
    c.style.left = Math.random() * 100 + 'vw';
    c.style.background = colors[i % colors.length];
    c.style.animationDuration = 1.8 + Math.random() * 1.6 + 's';
    c.style.animationDelay = Math.random() * 0.4 + 's';
    document.body.append(c);
    setTimeout(() => c.remove(), 4200);
  }
}

/* ---------- Oyun ekranı ---------- */
let built = false;
let titleEl: HTMLElement, subEl: HTMLElement, boardEl: HTMLElement, padEl: HTMLElement;
let cells: HTMLElement[] = [], padBtns: HTMLButtonElement[] = [];
let eraseBtn: HTMLButtonElement, notesBtn: HTMLButtonElement, toastEl: HTMLElement;

function build() {
  built = true;
  const root = el('div', 'game');

  const bar = el('div', 'bar');
  const title = el('div', 'title');
  titleEl = el('b'); subEl = el('small');
  title.append(titleEl, subEl);
  bar.append(button(icons.back, 'iconbtn', () => { persist(); showHome(); }, tr.home), title,
    button(icons.pause, 'iconbtn', showPause, tr.paused));

  // Tahta: 9 kutu, her kutuda 3x3 hücre. cells[] sudoku sırasıyla (satır*9+sütun) tutulur.
  const wrap = el('div', 'board-wrap');
  boardEl = el('div', 'board');
  const boxes = Array.from({ length: 9 }, () => { const b = el('div', 'box'); boardEl.append(b); return b; });
  cells = Array.from({ length: 81 }, (_, i) => {
    const c = el('div', 'cell');
    c.style.setProperty('--d', `${(row(i) + col(i)) * 22}ms`);
    c.addEventListener('pointerdown', () => {
      if (!game || blocked() || game.won) return;
      game.selected = i; render();
    });
    return c;
  });
  for (let b = 0; b < 9; b++) {
    const r0 = Math.floor(b / 3) * 3, c0 = (b % 3) * 3;
    for (let k = 0; k < 9; k++) boxes[b].append(cells[(r0 + Math.floor(k / 3)) * 9 + c0 + (k % 3)]);
  }
  toastEl = el('div', 'toast');
  toastEl.setAttribute('role', 'status');
  wrap.append(boardEl, toastEl);

  const controls = el('div', 'controls');
  eraseBtn = button(`${icons.erase}${tr.erase}`, 'side glass', () => act(() => game!.erase()), tr.erase) as HTMLButtonElement;
  notesBtn = button(`${icons.pencil}${tr.notes}<small></small>`, 'side glass', toggleNotes, tr.notes) as HTMLButtonElement;
  padEl = el('div', 'pad');
  padBtns = Array.from({ length: 9 }, (_, k) => {
    const b = button(String(k + 1), 'num glass', () => place(k + 1), String(k + 1)) as HTMLButtonElement;
    padEl.append(b);
    return b;
  });
  controls.append(eraseBtn, padEl, notesBtn);

  root.append(bar, wrap, controls);
  app.append(root);
}

function toggleNotes() {
  if (!game || blocked() || game.won) return;
  game.noteMode = !game.noteMode; buzz(); render();
}

function act(fn: () => void) {
  if (!game || blocked() || game.won) return;
  fn();
  afterChange();
}

function place(d: number) {
  act(() => {
    const g = game!;
    const i = g.selected;
    const before = g.values[i];
    const revealBefore = g.reveal;
    g.input(d);
    if (g.values[i] !== before) {
      lastPlaced = i;
      const ok = g.values[i] === g.solution[i];
      buzz(ok || !g.instantCheck ? 8 : 30);
      if (!ok && g.instantCheck) shake(i);
    }
    if (g.reveal && !revealBefore) {
      toast(tr.someWrong);
      buzz(30);
      g.values.forEach((_, j) => { if (g.isWrong(j)) shake(j); });
    }
  });
}

const shake = (j: number) => { const c = cells[j]; c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake'); };

let toastTimer = 0;
function toast(msg: string) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl.classList.remove('show'), 3200);
}

const flash = (j: number, delay: number) => setTimeout(() => {
  cells[j].classList.remove('flash'); void cells[j].offsetWidth; cells[j].classList.add('flash');
}, delay);

function afterChange() {
  const g = game!;
  const i = lastPlaced;
  const filled = (j: number) => (g.instantCheck ? g.values[j] === g.solution[j] : g.values[j] !== 0);
  if (i >= 0 && filled(i) && !g.won) {
    const units = [(j: number) => row(j) === row(i), (j: number) => col(j) === col(i), (j: number) => box(j) === box(i)];
    const delays = new Map<number, number>();
    for (const inUnit of units) {
      const idx = [...Array(81).keys()].filter(inUnit);
      if (idx.every(filled)) {
        idx.forEach((j) => {
          const dist = Math.abs(row(j) - row(i)) + Math.abs(col(j) - col(i));
          delays.set(j, Math.min(delays.get(j) ?? 99, dist));
        });
      }
    }
    delays.forEach((dist, j) => flash(j, dist * 45));
  }
  if (g.won) {
    g.selected = -1;
    cells.forEach((_, j) => flash(j, (row(j) + col(j)) * 55));
  }
  render();
  if (g.won) onWin(); else persist();
}

function renderSub() {
  if (!game) return;
  subEl.textContent = game.instantCheck
    ? `${fmt(game.elapsed)}  ·  ${game.mistakes} ${tr.mistakes.toLowerCase()}`
    : fmt(game.elapsed);
}

function render() {
  if (!built) build();
  const g = game;
  if (!g) return;
  titleEl.textContent = tr[g.difficulty];
  renderSub();
  boardEl.classList.toggle('hide', paused);
  const sel = g.selected, selVal = sel >= 0 ? g.values[sel] : 0;
  const rel = sel >= 0 ? g.related(sel) : () => false;
  cells.forEach((c, i) => {
    const v = g.values[i];
    let cls = 'cell';
    if (g.isGiven(i)) cls += ' given';
    if (i === sel) cls += ' sel';
    else if (selVal && v === selVal) cls += ' same';
    else if (rel(i)) cls += ' rel';
    if (g.showWrong(i)) cls += ' wrong';
    if (i === lastPlaced) cls += ' pop';
    for (const keep of ['flash', 'shake']) if (c.classList.contains(keep)) cls += ' ' + keep;
    c.className = cls;
    if (v) c.innerHTML = `<span class="v">${v}</span>`;
    else if (g.notes[i]) {
      let h = '<div class="nts">';
      for (let d = 1; d <= 9; d++) {
        const on = g.notes[i] & (1 << (d - 1));
        h += `<span class="${on && d === selVal ? 'hl' : ''}">${on ? d : ''}</span>`;
      }
      c.innerHTML = h + '</div>';
    } else c.innerHTML = '';
  });
  lastPlaced = -1;
  padBtns.forEach((b, k) => {
    b.classList.toggle('done', g.count(k + 1) >= 9);
    b.classList.toggle('match', selVal === k + 1 && !g.showWrong(sel));
  });
  padEl.classList.toggle('notes', g.noteMode);
  notesBtn.classList.toggle('on', g.noteMode);
  notesBtn.querySelector('small')!.textContent = g.noteMode ? tr.on : tr.off;
  eraseBtn.disabled = sel < 0 || g.isGiven(sel);
}

/* ---------- Klavye (bilgisayar) ---------- */
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (sheetEl && !paused) return closeSheet();
    if (paused) return resume();
  }
  if (!game || blocked() || game.won) return;
  const k = e.key;
  if (/^[1-9]$/.test(k)) return place(+k);
  if (k === 'Backspace' || k === 'Delete' || k === '0') return act(() => game!.erase());
  if (k === 'n' || k === 'N') return toggleNotes();
  const dir: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
  if (k in dir) {
    e.preventDefault();
    const s = game.selected < 0 ? 40 : game.selected;
    const r = (row(s) + dir[k][0] + 9) % 9, c = (col(s) + dir[k][1] + 9) % 9;
    game.selected = r * 9 + c;
    render();
  }
});

/* ---------- Zamanlayıcı ---------- */
setInterval(() => {
  if (!game || blocked() || game.won || document.hidden) return;
  game.elapsed++;
  renderSub();
  if (game.elapsed % 5 === 0) persist();
}, 1000);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { persist(); if (game && !game.won && !screenEl && !sheetEl) showPause(); }
});

/* ---------- Kaydırma / yakınlaştırma kilidi (iOS) ---------- */
// Menü veya pencere içeriği ekrana sığmıyorsa yalnızca orada kaydırmaya izin ver.
document.addEventListener('touchmove', (e) => {
  const scroller = (e.target as Element).closest?.('.screen, .sheet') as HTMLElement | null;
  if (!scroller || scroller.scrollHeight <= scroller.clientHeight) e.preventDefault();
}, { passive: false });
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault());

/* ---------- Başlangıç ---------- */
loadSaved();
build();
render();
showHome();

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

// Geliştirme sırasında test için: tarayıcı konsolundan oyuna erişim (yayın sürümüne girmez).
if (import.meta.env.DEV) (window as unknown as { __game: () => Game | null }).__game = () => game;
