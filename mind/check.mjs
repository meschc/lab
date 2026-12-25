// Проверка «Мысли»: node mind/check.mjs (нужен playwright). Адрес живого сайта: BASE=https://create.kirmesch.ru node mind/check.mjs
// Таблицы полные и совпадают по языкам, страницы свежие, у каждой своё описание, превью, микроразметка и пара на другом языке,
// оба языка работают без ошибок, без скрипта текст остаётся.
import { createServer } from 'node:http';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const DIR = dirname(fileURLToPath(import.meta.url)), REPO = join(DIR, '..');
const bad = [];
const must = (ok, what) => { if (!ok) bad.push(what); };
const json = (f) => JSON.parse(readFileSync(join(DIR, 'data', f), 'utf8'));

/* ——— таблицы ——— */
const schemes = json('terms.json'), ids = schemes.map((s) => s.id);
const T = { ru: json('ru/terms.json'), en: json('en/terms.json') };
for (const l of ['ru', 'en']) {
  must(Object.keys(T[l]).length === ids.length && ids.every((id) => T[l][id]?.title && T[l][id]?.ref), `data/${l}/terms.json: не все понятия`);
}
must(!/[а-яё]/i.test(JSON.stringify([T.en, json('en/whatif.json')])), 'в английских таблицах есть кириллица');
for (const f of ['ui.json', 'whatif.json']) {
  const shape = (o) => (Array.isArray(o) ? o.map(shape) : o && typeof o === 'object' ? Object.fromEntries(Object.keys(o).filter((k) => !['grammar', 'g', 'in', 'proper'].includes(k)).sort().map((k) => [k, shape(o[k])])) : typeof o);
  must(JSON.stringify(shape(json(`ru/${f}`))) === JSON.stringify(shape(json(`en/${f}`))), `${f}: языки разошлись`);
}

/* ——— собранные страницы ——— */
const file = (l, id) => join(DIR, l === 'en' ? 'en' : '', id, 'index.html');
const all = ['ru', 'en'].flatMap((l) => ['', ...ids].map((id) => [l, id]));
const html = new Map(all.map(([l, id]) => [`${l}/${id}`, readFileSync(file(l, id), 'utf8')]));
execFileSync('node', [join(DIR, 'build.mjs')]);
for (const [l, id] of all) must(html.get(`${l}/${id}`) === readFileSync(file(l, id), 'utf8'), `${l}/${id}: страница устарела, запусти node mind/build.mjs`);
const get = (h, re) => h.match(re)?.[1] ?? '';
const seen = { title: new Map(), description: new Map() };
const url = (l, id) => `https://create.kirmesch.ru/mind/${l === 'en' ? 'en/' : ''}${id ? `${id}/` : ''}`;
const sitemap = readFileSync(join(REPO, 'sitemap.xml'), 'utf8');
for (const [l, id] of all) {
  const h = html.get(`${l}/${id}`), at = `${l}/${id}`;
  must(!h.includes('{{'), `${at}: незаполненное место`);
  const title = get(h, /<title>(.*?)<\/title>/), d = get(h, /name="description" content="(.*?)"/);
  for (const [k, s] of [['title', title], ['description', d]]) { must(s && !seen[k].has(`${l}${s}`), `${at}: ${k} повторяется или пуст`); seen[k].set(`${l}${s}`, at); }
  must(d.length >= 50 && d.replace(/&\w+;/g, '"').length <= 175, `${at}: описание ${d.length} знаков`);
  must(get(h, /rel="canonical" href="(.*?)"/) === url(l, id), `${at}: canonical`);
  must(h.includes(`hreflang="ru" href="${url('ru', id)}"`) && h.includes(`hreflang="en" href="${url('en', id)}"`), `${at}: hreflang`);
  must(existsSync(join(REPO, get(h, /og:image" content="https:\/\/[^/]+\/(.*?)"/))), `${at}: нет превью`);
  must(sitemap.includes(`<loc>${url(l, id)}</loc>`), `${at}: нет в sitemap.xml`);
  const ld = JSON.parse(get(h, /ld\+json">(.*?)<\/script>/));
  must(id ? ld['@graph'].some((x) => x['@type'] === 'DefinedTerm' && x.description.length > 60) : ld['@graph'][1].hasDefinedTerm.length === ids.length, `${at}: микроразметка`);
}

/* ——— в браузере ——— */
const MIME = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const srv = createServer((q, r) => {
  let f = join(REPO, decodeURIComponent(q.url.split('?')[0]));
  if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html');
  if (!existsSync(f)) { r.statusCode = 404; r.end(); return; }
  r.setHeader('content-type', MIME[extname(f)] || 'text/plain'); r.end(readFileSync(f));
}).listen(0);
const BASE = process.env.BASE || `http://localhost:${srv.address().port}`;
const browser = await chromium.launch({ env: { ...process.env, LC_ALL: 'C.UTF-8' } }) /* иначе имя файла карточки кириллицей теряется */;
const open = async (path, opt = {}) => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...opt });
  ctx.setDefaultTimeout(8000);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => bad.push(`${path}: ${e.message}`));
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !(opt.javaScriptEnabled === false && /preloaded/.test(m.text()))) bad.push(`${path}: ${m.text()}`); });
  page.on('response', (r) => { if (r.status() >= 400) bad.push(`${path}: ${r.status()} ${r.url()}`); });
  await page.goto(BASE + path);
  return page;
};
const ready = (p) => p.waitForFunction(() => document.querySelector('#grid').dataset.ready === '' || !document.querySelector('#gen').hidden && document.querySelector('#areas').children.length);
const jobs = [];
for (const l of ['ru', 'en']) {
  const home = l === 'en' ? '/mind/en/' : '/mind/', other = l === 'en' ? '/mind/' : '/mind/en/';
  for (const w of [1440, 390]) {
    // все понятия подряд: текст и заголовок свои, вбок ничего не вылезает
    jobs.push(async () => {
      const p = await open(home, { viewport: { width: w, height: 844 } }); await ready(p);
      const rows = await p.evaluate(async ([home, ids]) => {
        const out = [];
        for (const id of ids) {
          history.replaceState(null, '', `${home}${id}/`); dispatchEvent(new PopStateEvent('popstate'));
          do await new Promise((r) => requestAnimationFrame(r)); while (!document.querySelector('#langLink').getAttribute('href').endsWith(`/${id}/`)); // первый переход из каталога — с анимацией
          out.push([id, document.querySelector('#headline').textContent, document.querySelector('#revealText').textContent.length, document.documentElement.scrollWidth > innerWidth, document.querySelector('#langLink').getAttribute('href')]);
        }
        return out;
      }, [home, ids]);
      for (const [id, t, n, wide, lang] of rows) must(t.replace(/\u00a0/g, ' ') === T[l][id].title && n === T[l][id].ref.length && !wide && lang === `${other}${id}/`, `${home}${id}/ на ${w}: ${t}, ${n} знаков, вбок ${wide}, язык ${lang}`);
    });
  }
  jobs.push(async () => {
    const p = await open(home); await ready(p);
    must(await p.locator('.tile').count() === ids.length, `${home}: плиток не ${ids.length}`);
    await p.click('#searchBtn'); await p.fill('#search', l === 'en' ? 'sierpinski' : 'ковер');
    must(await p.locator('.tile:visible').count() === (l === 'en' ? 2 : 1), `${home}: поиск`);
    await p.locator('.tile:visible').first().click();
    await p.waitForURL(/(sierpinski|carpet)\/$/); await p.waitForTimeout(900);
    const first = p.url();
    await p.click('#nextBtn'); must(p.url() !== first, `${home}: «ещё» не меняет адрес`);
    await p.click('#backBtn'); await p.waitForURL(first);
    await p.click('#homeLink'); await p.waitForURL(`**${home}`); await p.waitForTimeout(900);
    await p.click('[data-go="whatif"]'); await p.waitForURL(/#w\//);
    await p.click('#langLink'); await p.waitForURL(`**${other}#w/**`); await ready(p);
    must(/[а-яё]/i.test(await p.textContent('#headline')) === (l === 'en'), `${home}: язык вопроса после переключения`);
  });
  jobs.push(async () => {
    const p = await open(`${home}#t/galton`); await p.waitForURL(`**${home}galton/`); // старые ссылки
    const [d] = await Promise.all([p.waitForEvent('download'), p.click('#cardBtn')]);
    must(/\.png$/.test(d.suggestedFilename()), `${home}: карточка ${d.suggestedFilename()}`);
    // все вопросы: ни одной неподставленной скобки
    const q = await p.evaluate(async () => { const { SYSTEMS, CARRIERS, buildQuestion } = await import('/mind/js/i18n.js'); return SYSTEMS.flatMap((s) => CARRIERS.flatMap((c) => s.questions.map((_, i) => buildQuestion(s, c, i)))); });
    must(q.length === 516 && q.every((x) => !/[{}|]|undefined/.test(x) && x.endsWith('?')), `${home}: вопросы «что если», ${q.length}`);
  });
  jobs.push(async () => {
    const p = await open(`${home}galton/`, { javaScriptEnabled: false });
    must((await p.innerText('body')).includes(l === 'en' ? 'Francis Galton' : 'Гальтон'), `${home}galton/: без скрипта нет текста`);
    await p.goto(BASE + home);
    must(await p.locator('.tile:visible').count() === ids.length, `${home}: без скрипта нет списка`);
  });
}
await Promise.all(jobs.map((j) => j().catch((e) => bad.push(e.message.split('\n')[0]))));
await browser.close(); srv.close();
if (bad.length) { console.error([...new Set(bad)].slice(0, 40).join('\n')); process.exit(1); }
console.log(`проверка пройдена: ${all.length} страниц, 2 языка`);
