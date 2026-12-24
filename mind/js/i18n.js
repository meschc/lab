// Язык страницы, адреса и тексты. Все тексты — в data/<язык>/*.json, в коде их нет.
import { FEATURES } from './config.js';
import { typoFor, lowerFor } from './core/typo.js';
import { buildTerms } from './core/terms.js';
import { whatIf } from './core/whatif.js';

const doc = document.documentElement;
export const LANG = doc.lang === 'en' ? 'en' : 'ru';
const ROOT = new URL('../', import.meta.url);
const load = async (path) => {
  const r = await fetch(new URL(`data/${path}.json?v=${doc.dataset.v}`, ROOT));
  if (!r.ok) throw new Error(`${path}: ${r.status}`);
  return r.json();
};

const [schemes, texts, ui, whatif, theories] = await Promise.all([
  load('terms'), load(`${LANG}/terms`), load(`${LANG}/ui`), load(`${LANG}/whatif`),
  FEATURES.theories ? load(`${LANG}/theories`) : undefined,
]);

export const UI = ui;
export const typo = typoFor(LANG);
export const lc = lowerFor(ui.proper);
export const TERMS = buildTerms(schemes, texts, typo, theories);
export const AREAS = Object.keys(ui.areas);
export const termById = (id) => TERMS.find((t) => t.id === id);
export const { SYSTEMS, CARRIERS, buildQuestion } = whatIf(whatif, typo);

// адреса: каталог — /mind/, понятие — /mind/<id>/, вопрос — /mind/#w/…; английские — то же под /mind/en/
const homeOf = (lang) => ROOT.pathname + (lang === 'en' ? 'en/' : '');
export const HOME = homeOf(LANG);
export const termPath = (id) => `${HOME}${id}/`;
export const pathId = () => (location.pathname.startsWith(HOME) ? location.pathname.slice(HOME.length).split('/')[0] : '');
export const otherLang = (url) => homeOf(LANG === 'en' ? 'ru' : 'en') + url.slice(HOME.length);
