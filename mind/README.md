<div align="center">

# Mind · *Мысль*

**A living catalogue of 124 ideas from science and philosophy, drawn as single-line animated diagrams.**

Press *next* and a new concept appears — a Hilbert curve filling a square, a Lorenz attractor tracing its wings, a prisoner's dilemma playing itself out. Nothing is a picture: every diagram is a small simulation running on a `<canvas>`.

[**Open the live site →**](https://create.kirmesch.ru/mind/en/) · [Русская версия](https://create.kirmesch.ru/mind/)

<img src="docs/demo.gif" alt="Short screen recording: the catalogue, a concept page with its reference text, and the 'next' button cycling through concepts" width="720">

</div>

> The site is fully bilingual: English at [`/mind/en/`](https://create.kirmesch.ru/mind/en/), Russian at [`/mind/`](https://create.kirmesch.ru/mind/). The screenshots below are the English version.

---

## What it is

*Mind* (Russian: *Мысль*) is a generator and catalogue for concepts from mathematics, physics, biology, computer science, game theory, psychology and philosophy. Each concept has:

- a **live diagram** — drawn with one thin line, no fills, no colour, simulated in real time;
- a short **reference text** with dates, names and, where it is true and checkable, a real-world use (the Hilbert curve underlies Google's S2 geometry library; cosine transforms sit inside JPEG and MP3; Lagrange point L2 hosts the James Webb telescope);
- **its own page and address** (`/mind/en/hilbert/`), so any concept can be shared and found by search engines.

A second mode, **"what if…"**, assembles open-ended questions from a system and a carrier and pairs each with a procedurally generated symbolic diagram. A **9:16 card exporter** renders the current frame to a 1080×1920 PNG for social media.

It started as a side project and a way to make short educational reels; it grew into a small design-engineering exercise in how much can be said with one line and one text size.

## Screens

<table>
<tr>
<td width="50%"><img src="docs/catalog.png" alt="Catalogue on desktop"><br><sub><b>Catalogue.</b> Concepts in a loose, shuffled grid; every tile is animated. The number fades in on hover.</sub></td>
<td width="50%"><img src="docs/term-desktop.png" alt="A concept page on desktop with the reference text beside the diagram"><br><sub><b>Concept page.</b> Name, reference text and links on the left; the diagram on the right.</sub></td>
</tr>
<tr>
<td><img src="docs/catalog-text.png" alt="Text view of the catalogue"><br><sub><b>Text view.</b> The same catalogue as a typographic index.</sub></td>
<td><img src="docs/what-if.png" alt="'What if' question mode"><br><sub><b>"What if…"</b> Questions built from a system × carrier pair.</sub></td>
</tr>
</table>

<table>
<tr>
<td width="25%"><img src="docs/mobile-catalog.png" alt="Catalogue on mobile"></td>
<td width="25%"><img src="docs/mobile-term.png" alt="Concept page on mobile"></td>
<td width="25%"><img src="docs/mobile-term-2.png" alt="Another concept page on mobile"></td>
<td width="25%"><img src="docs/term-lorenz.png" alt="Lorenz attractor diagram"></td>
</tr>
<tr>
<td align="center"><sub>Mobile catalogue</sub></td>
<td align="center"><sub>Mobile concept</sub></td>
<td align="center"><sub>Game theory on mobile</sub></td>
<td align="center"><sub>Lorenz attractor</sub></td>
</tr>
</table>

A 43-second vertical walkthrough made for reels is in [`docs/reel-9x16.mp4`](docs/reel-9x16.mp4).

## What was built

| Area | Details |
|---|---|
| **8 simulation engines** | `curves` (Hilbert, Peano, Moore, Gosper and dragon curves, Z-order, Ulam spiral, Collatz, Fourier epicycles…), `fractals` (Mandelbrot, Julia, Koch, Sierpiński, Pythagoras tree, Lévy curve, L-systems, Barnsley fern…), `automata` (Game of Life, rules 30 / 90 / 110 / 184, Langton's ant, Ising model, sandpile, Turing machine, Schelling segregation…), `particles` (diffusion, Brownian motion, Maxwell's demon, boids, Galton board, stigmergy…), `waves` (interference, standing waves, Chladni figures, beats, Doppler, moiré…), `chaos` (double pendulum, Lorenz and Rössler attractors, butterfly effect, three-body problem, logistic map…), `graphs` (small world, Königsberg bridges, PageRank, travelling salesman, Braess paradox, payoff matrices…), `symbol` (arches, orbits, spirals, monograms, the Sisyphus stone…). |
| **124 concepts** | 29 mathematics · 27 physics · 15 biology · 13 computer science · 13 game theory · 13 psychology · 14 philosophy. Each has a hand-written reference text in both languages. |
| **Two languages** | Every string lives in JSON tables (`data/ru`, `data/en`), none in code. Typographic rules are per language: no hanging prepositions or articles at line ends, non-breaking space before a dash. |
| **"What if…" generator** | 14 systems × 12 carriers, with grammatical agreement handled per language. |
| **Static pages for search** | A build script turns one template and the JSON tables into 250 ready-made HTML pages (catalogue and 124 concepts, in two languages) plus a sitemap. Each page already contains its text, description, link preview and `DefinedTerm` structured data; JavaScript only brings it to life. |
| **Catalogue** | Rhythmic grid that differs per breakpoint (6 / 8 / 12 columns); lazy simulation — only visible tiles run; one visual shared between a tile and its concept page; [View Transitions](https://developer.mozilla.org/docs/Web/API/View_Transition_API) between screens; title-only search; field filters. |
| **Mobile** | Touch-first layout and a history-aware *back* button that returns to the previous concept. |
| **Card export** | The very same `draw()` renders into a 1080×1920 canvas with proportional line width; there is no separate "export" artwork. |
| **Link previews** | One generated Open Graph image per concept and language, showing only the diagram. |

## How it works

```
mind/
├─ page.html · style.css          one template, no framework, one text size (15 px)
├─ build.mjs · og.mjs · check.mjs  build the pages, render link previews, verify everything
├─ data/                           concepts, texts and UI strings as JSON (ru / en)
├─ <concept-id>/ · en/             generated pages (do not edit by hand)
└─ js/
   ├─ app.js · catalog.js          state, routing, history, search, grid, lazy tile simulation
   ├─ card.js · i18n.js            9:16 PNG exporter · language and text loading
   ├─ core/                        seeded rng, drawing primitives, typography, "what if" grammar
   └─ engines/                     eight engines behind one contract (below)
```

Every engine implements the same three functions, which is what lets one diagram live in a catalogue tile, a full page and a PNG:

```js
export default {
  create(params, rng) { /* → state */ },
  step(state, dt)     { /* advance the simulation */ },
  draw(ctx, state, box, style) { /* render into a unit square */ },
};
```

Drawing happens in a **unit square scaled to any size**, so line weight is a fraction of the diagram (`0.003`) and the card export looks like what is on screen. Randomness is seeded from the concept id, so a concept always starts the same way.

The build and content pipeline (adding a concept, regenerating pages and previews, running checks) is described in [`BUILD.md`](BUILD.md), written in Russian.

## Design principles

- **One line, one colour.** `#1F1F1F` on white. No fills, shadows or gradients — only outlines, dashes and dots.
- **One text size.** Everything is 15 px. Hierarchy comes from weight, underline and position only.
- **Two typefaces.** [Minipax](https://velvetyne.fr/fonts/minipax/) for all interface text; [Geist](https://vercel.com/font) for the tiny labels *inside* diagrams, scaled with the drawing rather than with the page.
- **A grid that breathes.** Large white space, uneven rhythm, numbers and chrome that appear only when needed.

## Run it locally

The pages are pre-built and committed, so no install is needed to view the site:

```bash
git clone https://github.com/meschc/lab.git
cd lab
python3 -m http.server 8000
# open http://localhost:8000/mind/en/
```

After editing anything in `mind/`, regenerate the pages with `node mind/build.mjs` (Node.js 20+, no dependencies). Concept addresses look like `/mind/en/lorenz/`; "what if" questions use `#w/<system>/<carrier>/<n>` on the catalogue page.

## Stack

Vanilla JavaScript (ES modules) · Canvas 2D · CSS Grid · View Transitions API · a dependency-free Node.js build script · hosted on GitHub Pages. About 7,000 lines of JavaScript and no runtime dependencies.

## Roadmap

- A new concept every week, with a matching short reel (graph-theory results in logistics are next).
- One-click video export of the current diagram, not just a still card.
- Interactive concepts: drag a pendulum, pick a seed, pose your own "what if".

## Credits

Built by [Kirill Mescheryakov](https://kirmesch.ru). Fonts: Minipax by [Velvetyne](https://velvetyne.fr/) and Geist by [Vercel](https://vercel.com/font), both under the SIL Open Font License. Reference texts are written from open sources.
