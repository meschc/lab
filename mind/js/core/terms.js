// Собирает понятия из таблиц: data/terms.json (схемы, общие для всех языков) + data/<язык>/terms.json (тексты).
// Работает и в браузере, и в сборке страниц (build.mjs).
export const buildTerms = (schemes, texts, typo, theories = {}) => schemes.map((s) => {
  const { title, ref, labels } = texts[s.id];
  return {
    ...s,
    params: labels ? { ...s.params, ...labels } : s.params, // подписи внутри схемы — на языке страницы
    title: typo(title), ref: typo(ref), theories: (theories[s.id] || []).map(typo),
  };
});
