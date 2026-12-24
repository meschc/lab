// Типографика: висячие предлоги и артикли не оставляем в конце строки — склеиваем со следующим словом
// неразрывным пробелом (U+00A0). Тире тоже не остаётся в начале строки.
const SHORT = {
  ru: 'в|во|к|ко|с|со|у|о|об|от|до|из|за|на|по|не|ни|и|а|но|да|или|для|над|под|при|про|без|как|что', // частицы бы/же/ли/то относятся к предыдущему слову — их не склеиваем вперёд
  en: 'a|an|the|of|to|in',
};
const NBSP = '\u00a0';
const BEFORE_DASH = /[ \t]+(?=[—–])/g;

export function typoFor(lang) {
  const short = new RegExp(`(?<![\\p{L}\\p{N}-])(${SHORT[lang]})[ \\t]+(?=\\S)`, 'giu');
  return (s) => (s ? String(s).replace(short, `$1${NBSP}`).replace(BEFORE_DASH, NBSP) : s);
}

// в адресах и поисковых запросах неразрывный пробел превращаем обратно в обычный
export const plain = (s) => String(s).replace(/\u00a0/g, ' ');

// фразы на сайте — со строчной; имена собственные (proper в ui.json) и сокращения в начале фразы не трогаем
export function lowerFor(proper) {
  const names = new RegExp(`^[«“"]?(${proper.join('|')})`);
  return (s) => (!s || names.test(s) || (s.split(/\s/)[0].match(/\p{Lu}/gu) || []).length > 1
    ? s : s.replace(/^([«“"(]?)(\p{Lu})(?!\p{Lu})/u, (m, a, b) => a + b.toLowerCase()));
}
