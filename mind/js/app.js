// «Мысль»: три ветки — термин, теория, «что если»
import { UI, HOME, TERMS, AREAS, SYSTEMS, CARRIERS, buildQuestion, termById, termPath, pathId, otherLang, typo, lc } from './i18n.js';
import { createVisual, drawVisual } from './engines/index.js';
import { hashStr } from './core/rng.js';
import { FONTS } from './core/draw.js';
import { plain } from './core/typo.js';
import { FEATURES } from './config.js';
import { exportCard } from './card.js';
import { initCatalog } from './catalog.js';

const COLORS = { paper: '#FFFFFF', ink: '#1F1F1F' };

// холст берёт те же семейства, что и CSS
{
  const cs = getComputedStyle(document.documentElement);
  FONTS.display = cs.getPropertyValue('--display').trim() || FONTS.display;
  FONTS.text = cs.getPropertyValue('--text').trim() || FONTS.text;
}
const RECENT_LIMIT = 24;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

const $ = (sel) => document.querySelector(sel);
const rand = (arr) => arr[Math.floor(Math.random() * arr.length)];
const sysById = (id) => SYSTEMS.find((s) => s.id === id);
const carById = (id) => CARRIERS.find((c) => c.id === id);

const AXES = [
  { key: 'sys', label: UI.system, list: SYSTEMS, byId: sysById, name: (s) => s.name },
  { key: 'car', label: UI.carrier, list: CARRIERS, byId: carById, name: (c) => c.label },
];

const state = {
  branch: 'term',
  area: null,
  term: null,
  theory: { term: null, idx: 0 },
  wf: {
    sys: { id: rand(SYSTEMS).id, lock: false },
    car: { id: rand(CARRIERS).id, lock: false },
    tpl: 0,
  },
  recent: [],
  visual: null,
  visualKey: '',
  view: null,
  screen: null, // 'catalog' | 'gen'
};

/* ——— выбор ——— */

function pickTerm() {
  const pool = TERMS.filter((t) => !state.area || t.area === state.area);
  const fresh = pool.filter((t) => !state.recent.includes(t.id) && t.id !== state.term);
  const t = rand(fresh.length ? fresh : pool);
  state.recent = [t.id, ...state.recent].slice(0, RECENT_LIMIT);
  return t.id;
}


function shuffleWhatIf() {
  for (const ax of AXES) {
    const a = state.wf[ax.key];
    if (!a.lock) a.id = rand(ax.list.filter((x) => x.id !== a.id)).id;
  }
  state.wf.tpl = Math.floor(Math.random() * 12);
}

/* ——— что показывать ——— */

function currentView() {
  if (state.branch === 'term') {
    const t = termById(state.term);
    return {
      eyebrow: '', headline: t.title, card: t.title, cardArea: UI.areas[t.area],
      engine: t.engine, params: t.params, seed: hashStr(t.id), ref: t,
    };
  }
  if (state.branch === 'theory') {
    const t = termById(state.theory.term);
    const idx = state.theory.idx % t.theories.length;
    return {
      eyebrow: '', headline: t.theories[idx], card: t.title, cardArea: UI.areas[t.area],
      engine: t.engine, params: t.params, seed: hashStr(t.id), ref: t,
    };
  }
  const sys = sysById(state.wf.sys.id), car = carById(state.wf.car.id);
  const q = buildQuestion(sys, car, state.wf.tpl);
  const axes = `${sys.name} × ${car.label}`;
  return {
    eyebrow: '', headline: q, card: q, cardArea: `${UI.whatif.replace('…', '')} · ${axes}`,
    ref: null, wf: { sys, car },
    engine: 'symbol', params: { mode: 'auto' }, seed: hashStr(`${sys.id}·${car.id}`),
  };
}

/* ——— визуал ——— */

const canvas = $('#stage');
const ctx = canvas.getContext('2d');

const visualKey = (engine, params, seed) => `${engine}|${JSON.stringify(params)}|${seed}`;

function setVisual(engine, params, seed) {
  const key = visualKey(engine, params, seed);
  if (key === state.visualKey) return;
  state.visualKey = key;
  // та же схема, что крутилась в плитке каталога, — продолжаем её, а не начинаем заново
  const shared = state.screen && catalog.visualOf(state.view?.ref?.id);
  if (shared && state.view.engine === engine && state.view.seed === seed) { state.visual = shared; return; }
  state.visual = createVisual(engine, params, seed);
  if (reducedMotion) for (let i = 0; i < 900; i++) state.visual.engine.step(state.visual.state, 1 / 30);
}

function fitCanvas() {
  const r = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  const size = Math.round(r.width * dpr);
  if (canvas.width !== size) { canvas.width = size; canvas.height = size; }
}

function paint() {
  if (!state.visual) return;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = COLORS.paper;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  // на экране без рамки — воздух; рамка остаётся только на карточке PNG
  drawVisual(ctx, state.visual, 0, 0, canvas.width, COLORS, { frame: false });
}

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (state.screen === 'gen') {
    if (state.visual && !reducedMotion) state.visual.engine.step(state.visual.state, dt);
    paint();
  }
  requestAnimationFrame(loop);
}

/* ——— интерфейс ——— */

const ICONS = {
  shuffle: '<svg viewBox="0 0 24 24"><path d="M3 7h3.5c4 0 6 10 10 10H21M3 17h3.5c1.6 0 2.8-1.6 3.9-3.6M13.6 9.6C14.7 8 15.6 7 17 7h4M18 4l3 3-3 3M18 14l3 3-3 3"/></svg>',
  lock: '<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
};

function buildAreas() {
  const box = $('#areas');
  const chips = [{ id: null, label: UI.allAreas }, ...AREAS.map((a) => ({ id: a, label: UI.areas[a] }))];
  box.innerHTML = '';
  for (const c of chips) {
    const b = document.createElement('button');
    b.className = 'chip';
    b.textContent = c.label;
    b.dataset.area = c.id ?? '';
    b.addEventListener('click', () => {
      state.area = c.id;
      if (state.branch === 'theory') state.theory = { term: pickTerm(), idx: 0 };
      else state.term = pickTerm();
      render(true);
    });
    box.append(b);
  }
}

function buildAxes() {
  const box = $('#axes');
  box.innerHTML = '';
  for (const ax of AXES) {
    const row = document.createElement('div');
    row.className = 'axis';
    row.dataset.axis = ax.key;
    const sel = document.createElement('select');
    sel.className = 'axis__select';
    sel.setAttribute('aria-label', ax.label);
    for (const x of ax.list) sel.append(new Option(ax.name(x), x.id));
    sel.addEventListener('change', () => {
      Object.assign(state.wf[ax.key], { id: sel.value, lock: true });
      render(true);
    });
    row.innerHTML = `<span class="axis__label">${ax.label}</span>`;
    row.append(sel);
    const mk = (act, title, icon) => {
      const b = document.createElement('button');
      b.className = 'ico';
      b.dataset.act = act;
      b.title = title;
      b.setAttribute('aria-label', `${title}: ${ax.label.toLowerCase()}`);
      b.innerHTML = icon;
      row.append(b);
      return b;
    };
    mk('shuffle', UI.shuffle, ICONS.shuffle).addEventListener('click', () => {
      const a = state.wf[ax.key];
      a.id = rand(ax.list.filter((x) => x.id !== a.id)).id;
      render(true);
    });
    mk('lock', UI.lock, ICONS.lock).addEventListener('click', () => {
      state.wf[ax.key].lock = !state.wf[ax.key].lock;
      renderAxes();
    });
    box.append(row);
  }
}

function renderAxes() {
  for (const ax of AXES) {
    const a = state.wf[ax.key];
    const row = document.querySelector(`.axis[data-axis="${ax.key}"]`);
    row.querySelector('select').value = a.id;
    row.querySelector('[data-act="lock"]').setAttribute('aria-pressed', String(a.lock));
  }
}

function linkBtn(label, fn) {
  const b = document.createElement('button');
  b.className = 'link';
  b.textContent = typo(label);
  b.addEventListener('click', fn);
  return b;
}

function renderLinks(v) {
  const box = $('#links');
  box.innerHTML = '';
  if (state.branch === 'term') {
    if (FEATURES.theories) box.append(linkBtn(UI.deduce, () => go('theory', () => { state.theory = { term: state.term, idx: 0 }; })));
  } else if (state.branch === 'theory') {
    box.append(linkBtn(UI.toTerm, () => go('term', () => { state.term = v.ref.id; })));
  } else {
    const n = v.wf.sys.questions.length;
    if (n > 1) box.append(linkBtn(UI.rephrase, () => { state.wf.tpl = (state.wf.tpl + 1) % n; render(true); }));
  }
}

const searchLinks = (queries) => queries.map((q) =>
  `<a href="${UI.wiki}${encodeURIComponent(plain(q))}" target="_blank" rel="noopener">${typo(UI.wikiLabel)} ${q}</a>`).join('');

function renderReveal(v) {
  $('#reveal').classList.toggle('reveal--term', !!v.ref); // название термина уже стоит заголовком
  if (v.ref) {
    $('#revealTitle').textContent = v.ref.title;
    $('#revealText').textContent = lc(v.ref.ref);
    $('#revealMore').innerHTML = searchLinks([v.ref.title]) +
      `<a href="${UI.web}${encodeURIComponent(plain(v.ref.title))}" target="_blank" rel="noopener">${typo(UI.webLabel)}</a>`;
  } else {
    $('#revealTitle').textContent = UI.noAnswer;
    $('#revealText').textContent = typo(UI.noAnswerText);
    $('#revealMore').innerHTML = searchLinks([v.wf.car.label, v.wf.sys.name]);
  }
}

// глубина входа в генератор: «назад» ведёт к прошлому термину, «Мысль» — сразу в каталог
const depth = () => history.state?.depth || 0;

function writeUrl(push = false) {
  let url;
  if (state.branch === 'term') url = termPath(state.term);
  else if (state.branch === 'theory') url = `${HOME}#th/${state.theory.term}/${state.theory.idx}`;
  else {
    const { sys, car, tpl } = state.wf;
    url = `${HOME}#w/${sys.id}/${car.id}/${tpl}`;
  }
  if (push) history.pushState({ gen: true, depth: depth() + 1 }, '', url);
  else history.replaceState(history.state, '', url);
  $('#langLink').href = otherLang(url);
}

function readUrl() {
  const [kind, a, b, c, d] = location.hash.slice(1).split('/');
  if (!kind && termById(pathId())) { state.branch = 'term'; state.term = pathId(); return true; }
  if (kind === 't' && termById(a)) { state.branch = 'term'; state.term = a; return true; }
  if (kind === 'th' && termById(a) && !FEATURES.theories) { state.branch = 'term'; state.term = a; return true; }
  if (kind === 'th' && termById(a)) { state.branch = 'theory'; state.theory = { term: a, idx: +b || 0 }; return true; }
  if (kind === 'w' && sysById(a) && carById(b)) {
    state.wf.sys.id = a;
    state.wf.car.id = b;
    // по ссылке оси фиксируются; при шаге назад внутри генератора замки остаются как были
    if (state.screen !== 'gen') state.wf.sys.lock = state.wf.car.lock = true;
    // старые ссылки с линзой: #w/sys/car/lens/tpl
    state.wf.tpl = +(d ?? c) || 0;
    state.branch = 'whatif';
    return true;
  }
  return false;
}

function render(push = false) {
  for (const b of document.querySelectorAll('.seg__btn[data-branch]')) {
    const on = b.dataset.branch === state.branch;
    b.classList.toggle('is-on', on);
    b.setAttribute('aria-pressed', String(on));
  }
  $('#areas').hidden = state.branch === 'whatif';
  $('#axes').hidden = state.branch !== 'whatif';
  for (const c of document.querySelectorAll('.chip')) {
    const on = (c.dataset.area || null) === state.area;
    c.classList.toggle('is-on', on);
    c.setAttribute('aria-pressed', String(on));
  }
  if (state.branch === 'whatif') renderAxes();

  const v = currentView();
  state.view = v;
  document.title = `${plain(v.ref ? v.ref.title : UI.whatif)} - ${UI.name}`;
  $('#eyebrow').textContent = v.eyebrow;
  const h = $('#headline');
  h.textContent = v.headline;
  $('#termNum').textContent = state.branch === 'term' && v.ref ? String(TERMS.indexOf(v.ref) + 1).padStart(2, '0') : '';
  canvas.setAttribute('aria-label', `${UI.visual}: ${v.ref ? v.ref.title : v.headline}`);
  setVisual(v.engine, v.params, v.seed);
  renderLinks(v);
  renderReveal(v);
  writeUrl(push);
}

/* ——— экраны: каталог ⇄ генератор ——— */

const genEl = $('#gen');
const stageEl = $('.stage');
let catalogScroll = 0;

// View Transitions: элемент from «перетекает» в to (to — функция: цель известна только после update);
// без поддержки браузером — просто переключаем
function swap(update, from, to) {
  if (!document.startViewTransition || reducedMotion || !state.screen) { update(); return; }
  if (from) from.style.viewTransitionName = 'vis';
  let target = null;
  const vt = document.startViewTransition(() => {
    if (from) from.style.viewTransitionName = '';
    update();
    target = to?.() || null;
    if (target) target.style.viewTransitionName = 'vis';
  });
  vt.ready.catch(() => {}); // прерванный переход — не ошибка: просто начался следующий
  vt.finished.catch(() => {}).finally(() => { if (target) target.style.viewTransitionName = ''; });
}

function enterGen(from = null) {
  if (state.screen === 'catalog') catalogScroll = window.scrollY;
  swap(() => {
    catalog.hide();
    genEl.hidden = false;
    state.screen = 'gen';
    fitCanvas();
    render();
    paint();
    window.scrollTo(0, 0);
  }, from, from ? () => stageEl : null);
}

function enterCatalog() {
  const id = state.branch === 'term' ? state.term : state.branch === 'theory' ? state.theory.term : null;
  swap(() => {
    genEl.hidden = true;
    catalog.show();
    document.title = UI.title;
    state.screen = 'catalog';
    window.scrollTo(0, catalogScroll);
  }, state.screen === 'gen' ? stageEl : null, () => {
    const to = id && catalog.targetFor(id);
    if (to) {
      const r = to.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) to.scrollIntoView({ block: 'center' });
    }
    return to;
  });
}

function route() {
  if (readUrl()) {
    if (state.screen !== 'gen') enterGen();
    else render();
  } else if (state.screen !== 'catalog') enterCatalog();
}

function openGen(push) {
  history.pushState({ gen: true, depth: 1 }, '', push);
}

function go(branch, mutate) {
  state.branch = branch;
  mutate?.();
  render();
  window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
}

function next() {
  if (state.branch === 'term') state.term = pickTerm();
  else if (state.branch === 'theory') {
    const id = pickTerm();
    state.theory = { term: id, idx: Math.floor(Math.random() * termById(id).theories.length) };
  } else shuffleWhatIf();
  render(true);
}

function toCatalog() {
  history.pushState(null, '', HOME);
  route();
}

function back() {
  if (depth()) history.back();
  else toCatalog();
}

function toast(msg) {
  const t = Object.assign(document.createElement('div'), { className: 'toast', textContent: msg });
  document.body.append(t);
  setTimeout(() => t.remove(), 2200);
}

/* ——— старт ——— */

// старые ссылки несли параметры (?font=…), которые больше ничего не значат
if (location.search) history.replaceState(history.state, '', location.pathname + location.hash);

const catalog = initCatalog({
  root: $('#catalog'),
  colors: COLORS,
  reducedMotion,
  onOpen({ id, mode, fromEl }) {
    state.area = catalog.getArea(); // «ещё» остаётся в области, выбранной в каталоге
    if (mode === 'theory') { state.branch = 'theory'; state.theory = { term: id, idx: 0 }; }
    else { state.branch = 'term'; state.term = id; }
    state.view = { ref: termById(id), engine: termById(id).engine, seed: hashStr(id) };
    openGen(mode === 'theory' ? `${HOME}#th/${id}/0` : termPath(id));
    enterGen(fromEl);
  },
  onGo(branch) {
    state.area = catalog.getArea();
    state.branch = branch;
    if (branch === 'term') state.term = pickTerm();
    else if (branch === 'theory') { const id = pickTerm(); state.theory = { term: id, idx: 0 }; }
    else shuffleWhatIf();
    openGen('#go');
    enterGen();
  },
});

if (!FEATURES.theories) document.querySelectorAll('[data-go="theory"], [data-branch="theory"]').forEach((e) => e.remove());
buildAreas();
buildAxes();
state.term = pickTerm();
state.theory = { term: state.term, idx: 0 };

document.querySelectorAll('.seg__btn[data-branch]').forEach((b) => b.addEventListener('click', () => {
  if (b.dataset.branch === state.branch) return;
  go(b.dataset.branch, () => {
    // ветки связаны: открытая теория продолжает текущий термин
    if (b.dataset.branch === 'theory' && state.term) state.theory = { term: state.term, idx: 0 };
  });
}));
$('#nextBtn').addEventListener('click', next);
$('#backBtn').addEventListener('click', back);
$('#cardBtn').addEventListener('click', async () => {
  const btn = $('#cardBtn');
  btn.disabled = true;
  try {
    const v = state.view;
    const res = await exportCard({ title: v.card, area: v.cardArea, visual: state.visual, colors: COLORS, name: UI.cardFile });
    if (res === 'downloaded') toast(UI.cardSaved);
  } catch (e) {
    console.error(e);
    toast(UI.cardFailed);
  } finally {
    btn.disabled = false;
  }
});
document.addEventListener('keydown', (e) => {
  if (state.screen !== 'gen' || e.metaKey || e.ctrlKey) return;
  if (e.target !== document.body) return;
  if (e.code === 'Space') { e.preventDefault(); next(); }
});
window.addEventListener('popstate', route);
$('#homeLink').addEventListener('click', (e) => {
  e.preventDefault();
  if (depth()) history.go(-depth());
  else toCatalog();
});

new ResizeObserver(() => { fitCanvas(); paint(); }).observe(canvas);
route();
requestAnimationFrame(loop);
document.fonts?.ready.then(() => state.screen === 'gen' && paint());
// Geist нужен только холсту — грузим явно и перерисовываем
document.fonts?.load(`400 40px ${FONTS.figure}`, 'Аа0').then(() => state.screen === 'gen' && paint()).catch(() => {});
