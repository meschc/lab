// «Что если…»: человеческая система × нечеловеческий носитель. Слова и вопросы — data/<язык>/whatif.json.
// {слот} — подстановка, {глагол~слот} — глагол, согласованный с родом слота («текст|род»; нужно только русскому).
export function whatIf({ start, systems, carriers, grammar }, typo) {
  function build(sys, car, tpl = 0) {
    const vars = { sys: sys.name, gen: car.gen, poss: car.poss, in: sys.in || grammar?.in[sys.g] };
    const genders = { sys: sys.g };
    for (const [k, v] of Object.entries(car.slots)) [vars[k], genders[k]] = v.split('|');
    return typo((start + sys.questions[tpl % sys.questions.length])
      .replace(/\{([^{}~]+)~(\w+)\}/g, (_, verb, key) => grammar.verbs[verb][grammar.genders.indexOf(genders[key])])
      .replace(/\{(\w+)\}/g, (m, key) => vars[key] ?? m));
  }
  return { SYSTEMS: systems, CARRIERS: carriers, buildQuestion: build };
}
