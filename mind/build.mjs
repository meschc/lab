// Собирает страницы «Мысли» из page.html и таблиц data/: node mind/build.mjs
// Каталог и 124 понятия на двух языках, каждая страница — готовый HTML с текстом, описанием, превью и микроразметкой,
// плюс /sitemap.xml. Руками файлы index.html не правим.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { typoFor, lowerFor, plain } from './js/core/typo.js';
import { buildTerms } from './js/core/terms.js';

const DIR = dirname(fileURLToPath(import.meta.url));
const SITE = 'https://create.kirmesch.ru';
const read = (f) => readFileSync(join(DIR, f), 'utf8');
const json = (f) => JSON.parse(read(f));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const script = (o) => JSON.stringify(o).replace(/</g, '\\u003c');

const js = readdirSync(join(DIR, 'js'), { recursive: true }).map(String).filter((f) => f.endsWith('.js')).sort();
const data = ['terms.json', ...['ru', 'en'].flatMap((l) => ['terms', 'ui', 'whatif'].map((f) => `${l}/${f}.json`))];
// версия в адресах файлов: браузер не смешает новую страницу со старым кэшем
const v = createHash('sha1').update(['style.css', ...js.map((f) => `js/${f}`), ...data.map((f) => `data/${f}`)].map(read).join('\0')).digest('hex').slice(0, 8);
const importmap = JSON.stringify({ imports: Object.fromEntries(js.map((f) => [`/mind/js/${f}`, `/mind/js/${f}?v=${v}`])) });

const schemes = json('data/terms.json');
const LANGS = { ru: json('data/ru/ui.json'), en: json('data/en/ui.json') };
const PERSON = { '@type': 'Person', '@id': 'https://kirmesch.ru/#person', name: 'Кирилл Мещеряков', alternateName: 'Kirill Meshcheriakov', url: 'https://kirmesch.ru/' };
const template = read('page.html');

// описание для поиска: целые предложения, пока помещаются в 160 знаков; иначе — по слову
function summary(text) {
  const parts = text.match(/.+?[.?!…]”?(?=\s|$)/gu) || [text];
  let out = '';
  for (const p of parts) { if ((out + p).length > 160) break; out += p; }
  return out.trim().length >= 60 ? out.trim() : `${text.slice(0, 157).replace(/[\s,;:—–-]+\S*$/u, '')}…`;
}

function page(lang, terms, term) {
  const ui = LANGS[lang], typo = typoFor(lang), lc = lowerFor(ui.proper);
  const tail = term ? `${term.id}/` : '';
  const url = (l) => `${SITE}${LANGS[l].home}${tail}`;
  const setId = `${SITE}${ui.home}#set`;
  const description = term ? summary(plain(term.ref)) : ui.description;
  const title = term ? `${plain(term.title)} - ${ui.name}` : ui.title;
  const ownImage = term?.id && existsSync(join(DIR, `og/${lang}-${term.id}.png`)) ? `og/${lang}-${term.id}.png` : `og/${term?.id}.png`;
  const image = `${SITE}/mind/${term ? ownImage : lang === 'en' ? 'og-en.png' : 'og.png'}`;
  const set = { '@type': 'DefinedTermSet', '@id': setId, name: ui.name, url: `${SITE}${ui.home}`, inLanguage: lang };
  const ld = { '@context': 'https://schema.org', '@graph': term ? [
    { '@type': 'WebPage', '@id': url(lang), url: url(lang), name: title, description, inLanguage: lang, author: PERSON, primaryImageOfPage: image, mainEntity: { '@id': `${url(lang)}#term` } },
    { '@type': 'DefinedTerm', '@id': `${url(lang)}#term`, name: plain(term.title), description: plain(term.ref), url: url(lang), image, inDefinedTermSet: set },
    { '@type': 'BreadcrumbList', itemListElement: [[ui.name, `${SITE}${ui.home}`], [plain(term.title), url(lang)]].map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })) },
  ] : [
    { '@type': 'CollectionPage', '@id': url(lang), url: url(lang), name: ui.title, description, inLanguage: lang, author: PERSON, primaryImageOfPage: image, mainEntity: { '@id': setId } },
    { ...set, description, hasDefinedTerm: terms.map((t) => ({ '@type': 'DefinedTerm', name: plain(t.title), url: `${SITE}${ui.home}${t.id}/` })) },
  ] };
  const preload = [
    ...['terms', `${lang}/terms`, `${lang}/ui`, `${lang}/whatif`].map((f) => `<link rel="preload" href="/mind/data/${f}.json?v=${v}" as="fetch" crossorigin>`),
    ...js.map((f) => `<link rel="modulepreload" href="/mind/js/${f}?v=${v}">`),
  ].join('\n');
  const text = {
    v, title, description, url: url(lang), urlRu: url('ru'), urlEn: url('en'), image,
    ogType: term ? 'article' : 'website', ogTitle: term ? plain(term.title) : ui.name, imageAlt: term ? `${ui.visual}: ${plain(term.title)}` : ui.ogAlt,
    otherHome: LANGS[ui.switchLang].home, otherUrl: `${LANGS[ui.switchLang].home}${tail}`,
    headline: term?.title ?? '', ref: term ? lc(term.ref) : '', num: term ? String(terms.indexOf(term) + 1).padStart(2, '0') : '',
  };
  const raw = {
    ld: script(ld), importmap, preload, catTag: term ? 'p' : 'h1', revealClass: term ? ' reveal--term' : '',
    catalogHidden: term ? ' hidden' : '', genHidden: term ? '' : ' hidden',
    log: ui.log.map((x) => `<li>${esc(typo(x))}</li>`).join(''),
    list: term ? '' : `\n${terms.map((t) => `    <a class="tile" href="${ui.home}${t.id}/"><h2 class="tile__title">${esc(t.title)}</h2></a>`).join('\n')}\n  `,
  };
  return template.replace(/\{\{([\w.]+)\}\}/g, (m, k) => {
    if (k in raw) return raw[k];
    const s = k.startsWith('ui.') ? typo(ui[k.slice(3)]) : text[k];
    if (typeof s !== 'string') throw new Error(`нет строки ${m}`);
    return esc(k.startsWith('ui.') && /Url$|home$/.test(k) ? plain(s) : s);
  });
}

const pages = [];
for (const lang of ['ru', 'en']) {
  const home = lang === 'en' ? 'en/' : '';
  mkdirSync(join(DIR, home), { recursive: true });
  const terms = buildTerms(schemes, json(`data/${lang}/terms.json`), typoFor(lang));
  // страницы понятий, которых больше нет в таблице
  for (const d of readdirSync(join(DIR, home || '.'), { withFileTypes: true })) {
    if (d.isDirectory() && existsSync(join(DIR, home, d.name, 'index.html')) && d.name !== 'en' && !terms.some((t) => t.id === d.name)) rmSync(join(DIR, home, d.name), { recursive: true });
  }
  for (const term of [null, ...terms]) {
    const dir = join(DIR, home, term?.id ?? '');
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'index.html'), page(lang, terms, term));
    pages.push(term?.id ?? '');
  }
}

const tails = [...new Set(pages)];
const loc = (l, t) => `${SITE}${LANGS[l].home}${t ? `${t}/` : ''}`;
const alt = (t) => ['ru', 'en'].map((l) => `<xhtml:link rel="alternate" hreflang="${l}" href="${loc(l, t)}"/>`).join('');
writeFileSync(join(DIR, '../sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
<url><loc>${SITE}/cover</loc></url>
${tails.flatMap((t) => ['ru', 'en'].map((l) => `<url><loc>${loc(l, t)}</loc>${alt(t)}</url>`)).join('\n')}
</urlset>
`);
console.log(`страниц: ${pages.length}, версия ${v}`);
