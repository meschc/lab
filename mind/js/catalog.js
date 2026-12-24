// Главный экран-каталог: швейцарская сетка живых схем и теорий
import { UI, TERMS, AREAS, termPath } from './i18n.js';
import { createVisual, drawVisual } from './engines/index.js';
import { hashStr } from './core/rng.js';
import { FEATURES } from './config.js';

// Асимметричный ритм строк: [колонка, ширина] для каждой плитки в строке.
// Пустые колонки между плитками — намеренно: воздух важнее плотности.
// На телефоне — не больше двух колонок. Для анимаций и текстов ритм свой.
const ROWS = {
  d: [ // ПК, 12 колонок: от одной до четырёх плиток в строке
    [[1, 5], [7, 3], [11, 2]],
    [[2, 2], [5, 2], [8, 2], [11, 2]],
    [[4, 6]],
    [[1, 3], [6, 4]],
    [[1, 4], [7, 3], [10, 3]],
    [[2, 2], [5, 3], [10, 2]],
    [[8, 5]],
    [[1, 2], [4, 2], [7, 2], [10, 3]],
    [[2, 4], [8, 4]],
    [[1, 2], [5, 6]],
    [[7, 5]],
    [[1, 3], [5, 2], [8, 2], [11, 2]],
  ],
  t: [ // планшет, 8 колонок
    [[1, 4], [6, 3]],
    [[2, 2], [5, 2], [7, 2]],
    [[3, 5]],
    [[1, 3], [5, 4]],
    [[1, 2], [4, 2], [7, 2]],
    [[2, 4]],
  ],
  m: [ // телефон, 6 колонок, максимум две плитки в строке
    [[1, 4]],
    [[1, 3], [4, 3]],
    [[2, 5]],
    [[1, 2], [4, 3]],
    [[3, 4]],
    [[1, 3], [5, 2]],
  ],
};
const TEXT_ROWS = {
  d: [ // ПК: колонки текста — то одна слева и две справа, то наоборот, то одна
    [[1, 3], [7, 3], [10, 3]],
    [[5, 4]],
    [[1, 3], [4, 3], [10, 3]],
    [[2, 3], [7, 3]],
    [[1, 4], [7, 3], [10, 3]],
    [[8, 4]],
    [[1, 3], [5, 3], [9, 3]],
    [[3, 3], [8, 4]],
    [[1, 3], [10, 3]],
    [[2, 3], [6, 3], [10, 3]],
  ],
  t: [ // планшет
    [[1, 3], [5, 3]],
    [[2, 4]],
    [[1, 4], [6, 3]],
    [[4, 4]],
    [[1, 3], [6, 3]],
    [[2, 5]],
  ],
  m: [ // телефон: чаще одна колонка, изредка две
    [[1, 5]],
    [[2, 5]],
    [[1, 3], [4, 3]],
    [[1, 4]],
    [[3, 4]],
    [[1, 3], [4, 3]],
  ],
};
const HOVER_SPEED = 2.5;

function shuffled(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const STORE_KEY = 'mind.catalog.view';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const num = (i) => String(i + 1).padStart(2, '0');

// для поиска: регистр, «ё», знаки над латиницей, неразрывные пробелы и мягкие переносы не важны
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/’/g, "'").replace(/\u00ad/g, '').replace(/\u00a0/g, ' ');

function readView() {
  try { return localStorage.getItem(STORE_KEY) === 'text' ? 'text' : 'anim'; } catch { return 'anim'; }
}
function saveView(v) {
  try { localStorage.setItem(STORE_KEY, v); } catch { /* приватный режим */ }
}

export function initCatalog({ root, colors, reducedMotion, onOpen, onGo }) {
  const grid = root.querySelector('#grid');
  root.classList.toggle('no-thesis', !FEATURES.theories); // в текстовом виде только названия — отступы меньше
  const filterBox = root.querySelector('#filter');
  const head = root.querySelector('.cat-head');
  const searchEl = root.querySelector('#search');
  const searchBtn = root.querySelector('#searchBtn');
  const searchWord = root.querySelector('#searchWord'); // слово «Мысль» само превращается в поле
  const emptyEl = root.querySelector('#gridEmpty');
  const tiles = [];
  let view = readView();
  let area = null;
  let query = []; // слова из поиска
  let running = false;
  let last = 0;

  /* ——— плитки ——— */

  // термины идут в разнобой — при каждом заходе в новом порядке; номер закреплён за термином (место в базе)
  grid.replaceChildren(); // в файле страницы лежит простой список — для поисковиков и на случай, если скрипт не загрузился
  shuffled(TERMS).forEach((t) => {
    const i = TERMS.indexOf(t);
    const a = document.createElement('a');
    a.className = 'tile';
    a.href = termPath(t.id);
    a.dataset.id = t.id;
    a.innerHTML = `
      <div class="tile__vis"><canvas></canvas></div>
      <div class="tile__body">
        <h2 class="tile__title"><span class="tile__num" aria-hidden="true">${num(i)}</span>${esc(t.title)}</h2>
        ${FEATURES.theories ? `<p class="tile__thesis">${esc(t.theories[0])}</p>` : ''}
      </div>`;
    const canvas = a.querySelector('canvas');
    const tile = { t, hay: norm(t.title), el: a, canvas, ctx: canvas.getContext('2d'), visual: null, visible: false, hover: false, acc: 0, cost: 0, wait: 0 };
    a.addEventListener('mouseenter', () => { tile.hover = true; });
    a.addEventListener('mouseleave', () => { tile.hover = false; });
    a.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault();
      ensureVisual(tile);
      onOpen({ id: t.id, mode: view === 'text' && FEATURES.theories ? 'theory' : 'term', fromEl: view === 'text' ? a.querySelector('.tile__title') : a.querySelector('.tile__vis'), visual: tile.visual });
    });
    tiles.push(tile);
    grid.append(a);
  });

  function layout() {
    const shown = [];
    for (const tile of tiles) {
      const on = (!area || tile.t.area === area) && query.every((w) => tile.hay.includes(w));
      tile.el.hidden = !on;
      if (on) shown.push(tile);
    }
    emptyEl.hidden = shown.length > 0;
    // раскладываем по ритму строк — отдельно для каждой ширины экрана
    for (const [key, rows] of Object.entries(view === 'text' ? TEXT_ROWS : ROWS)) {
      let r = 0, slot = 0;
      shown.forEach((tile, k) => {
        const [col, span] = rows[r % rows.length][slot];
        tile.el.style.setProperty(`--c${key}`, `${col} / span ${span}`);
        tile.el.style.setProperty(`--r${key}`, String(r + 1));
        tile.el.style.setProperty('--i', k);
        if (++slot >= rows[r % rows.length].length) { slot = 0; r++; }
      });
    }
  }

  // плавная перестройка сетки (View Transitions), если браузер умеет
  function morph(apply, animate = true) {
    if (!animate || !document.startViewTransition || reducedMotion) { apply(); return; }
    tiles.forEach((tile) => { if (!tile.el.hidden) tile.el.style.viewTransitionName = `tile-${tile.t.id}`; });
    const vt = document.startViewTransition(apply);
    vt.ready.catch(() => {});
    vt.finished.catch(() => {}).finally(() => tiles.forEach((tile) => { tile.el.style.viewTransitionName = ''; }));
  }

  /* ——— визуал: создаётся лениво, рисуются только видимые плитки ——— */

  function ensureVisual(tile) {
    if (tile.visual) return;
    tile.visual = createVisual(tile.t.engine, tile.t.params, hashStr(tile.t.id));
    // небольшой разгон, чтобы плитка не появлялась пустой
    const t0 = performance.now();
    const steps = reducedMotion ? 600 : 90;
    for (let i = 0; i < steps && performance.now() - t0 < (reducedMotion ? 120 : 18); i++) tile.visual.engine.step(tile.visual.state, 1 / 30);
  }

  function fit(tile) {
    const r = tile.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
    if (tile.canvas.width !== w || tile.canvas.height !== h) { tile.canvas.width = w; tile.canvas.height = h; }
  }

  function paint(tile) {
    const { canvas, ctx } = tile;
    if (!canvas.width || !canvas.height || !tile.visual) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = colors.paper;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const size = Math.min(canvas.width, canvas.height);
    drawVisual(ctx, tile.visual, (canvas.width - size) / 2, (canvas.height - size) / 2, size, colors, { frame: false });
  }

  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const tile = tiles.find((x) => x.el === e.target);
      tile.visible = e.isIntersecting;
      // в текстовом виде схемы не нужны — не создаём их и не тратим ресурсы
      if (tile.visible && view === 'anim') { ensureVisual(tile); fit(tile); paint(tile); }
    }
  }, { rootMargin: '120px 0px' });
  tiles.forEach((tile) => io.observe(tile.el));

  const ro = new ResizeObserver((entries) => {
    for (const e of entries) {
      const tile = tiles.find((x) => x.canvas === e.target);
      if (tile?.visible) { fit(tile); paint(tile); }
    }
  });
  tiles.forEach((tile) => ro.observe(tile.canvas));

  function frame(now) {
    if (!running) return;
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    if (view === 'anim') {
      for (const tile of tiles) {
        if (!tile.visible || !tile.visual || tile.el.hidden) continue;
        if (!reducedMotion) {
          tile.acc += dt * (tile.hover ? HOVER_SPEED : 1);
          // тяжёлые схемы (фракталы, поля) шагают реже, но с тем же временем
          if (--tile.wait <= 0) {
            const t0 = performance.now();
            tile.visual.engine.step(tile.visual.state, Math.min(tile.acc, 0.12));
            tile.acc = 0;
            tile.cost = tile.cost * 0.8 + (performance.now() - t0) * 0.2;
            tile.wait = tile.cost > 2.5 ? Math.ceil(tile.cost / 2.5) : 1;
          }
        }
        paint(tile);
      }
    }
    requestAnimationFrame(frame);
  }

  /* ——— переключатели ——— */

  function setView(v, animate = true) {
    morph(() => {
      view = v;
      saveView(v);
      root.classList.toggle('is-text', v === 'text');
      for (const b of root.querySelectorAll('[data-view]')) {
        const on = b.dataset.view === v;
        b.classList.toggle('is-on', on);
        b.setAttribute('aria-pressed', String(on));
      }
      layout();
      if (v === 'anim') tiles.forEach((tile) => { if (tile.visible) { ensureVisual(tile); fit(tile); paint(tile); } });
    }, animate);
  }

  function buildFilter() {
    const items = [{ id: null, label: UI.allShort, n: TERMS.length }, ...AREAS.map((a) => ({ id: a, label: UI.areas[a], n: TERMS.filter((t) => t.area === a).length }))];
    filterBox.innerHTML = '';
    for (const it of items) {
      const b = document.createElement('button');
      b.className = 'filter__btn';
      b.innerHTML = `${esc(it.label)}<span class="n">${it.n}</span>`;
      b.dataset.area = it.id ?? '';
      b.addEventListener('click', () => setArea(it.id));
      filterBox.append(b);
    }
  }

  function setArea(a, animate = true) {
    morph(() => {
      area = a;
      for (const b of filterBox.children) {
        const on = (b.dataset.area || null) === area;
        b.classList.toggle('is-on', on);
        b.setAttribute('aria-pressed', String(on));
      }
      layout();
    }, animate);
  }

  /* ——— поиск: иконка у «Мысль», поле на месте описания ——— */

  function setQuery(s) {
    const q = norm(s).split(/\s+/).filter(Boolean);
    if (q.join(' ') === query.join(' ')) return;
    query = q;
    layout();
  }

  function openSearch(on) {
    head.classList.toggle('is-search', on);
    searchEl.hidden = !on;
    searchWord.parentElement.hidden = on;
    searchBtn.setAttribute('aria-expanded', String(on));
    if (on) searchEl.focus();
    else { searchEl.value = ''; setQuery(''); }
  }

  searchBtn.addEventListener('pointerdown', (e) => e.preventDefault()); // не терять фокус поля до клика
  searchBtn.addEventListener('click', () => openSearch(searchEl.hidden));
  searchWord.addEventListener('click', () => openSearch(true));
  searchEl.addEventListener('input', () => setQuery(searchEl.value));
  searchEl.addEventListener('keydown', (e) => { if (e.key === 'Escape') { openSearch(false); searchBtn.focus(); } });
  searchEl.addEventListener('blur', () => { if (!searchEl.value.trim()) openSearch(false); });

  for (const b of root.querySelectorAll('[data-view]')) b.addEventListener('click', () => setView(b.dataset.view));
  for (const b of root.querySelectorAll('[data-go]')) b.addEventListener('click', () => onGo(b.dataset.go));

  buildFilter();
  setArea(null, false);
  setView(view, false);

  return {
    getArea: () => area,
    show() {
      root.hidden = false;
      // каскадное появление плиток — только при первом показе
      grid.dataset.ready = '';
      if (!root.dataset.shown) {
        root.dataset.shown = '1';
        root.classList.add('is-intro');
        setTimeout(() => root.classList.remove('is-intro'), 1800);
      }
      if (!running) { running = true; last = 0; requestAnimationFrame(frame); }
    },
    hide() {
      root.hidden = true;
      running = false;
    },
    // элемент, в который «приземляется» переход из генератора
    targetFor(id) {
      const tile = tiles.find((x) => x.t.id === id);
      if (!tile || tile.el.hidden) return null;
      return tile.el.querySelector(view === 'text' ? '.tile__title' : '.tile__vis');
    },
    visualOf(id) {
      return tiles.find((x) => x.t.id === id)?.visual || null;
    },
  };
}
