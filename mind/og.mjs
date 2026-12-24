// Превью ссылок: node mind/og.mjs (нужны playwright и python3 с Pillow). На картинке только сама схема, без надписей.
// og/<id>.png — общая для языков; у схем с подписями внутри есть своя английская — og/en-<id>.png. Ещё og-en.png для каталога.
import { createServer } from 'node:http';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const DIR = dirname(fileURLToPath(import.meta.url));
const json = (f) => JSON.parse(readFileSync(join(DIR, 'data', f), 'utf8'));
const MIME = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.html': 'text/html' };
const srv = createServer((q, r) => {
  const f = q.url.split('?')[0].replace(/^\/mind/, '');
  if (f === '/blank') { r.setHeader('content-type', 'text/html'); r.end('<!doctype html><link rel="stylesheet" href="/mind/style.css"><body>'); return; }
  try { const b = readFileSync(join(DIR, f)); r.setHeader('content-type', MIME[extname(f)] || 'text/plain'); r.end(b); } catch { r.statusCode = 404; r.end(); }
}).listen(0);
const base = `http://localhost:${srv.address().port}`;

const [ru, en] = [json('ru/terms.json'), json('en/terms.json')];
const jobs = json('terms.json').flatMap((s) => [
  { ...s, file: s.id, params: { ...s.params, ...ru[s.id].labels } },
  ...(en[s.id].labels ? [{ ...s, file: `en-${s.id}`, params: { ...s.params, ...en[s.id].labels } }] : []),
]);
const only = process.argv.slice(2);
mkdirSync(join(DIR, 'og'), { recursive: true });
const browser = await chromium.launch();
const list = jobs.filter((j) => !only.length || only.includes(j.id));
const files = [];
await Promise.all([0, 1, 2, 3].map(async (k) => {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.goto(`${base}/blank`);
  for (const job of list.filter((_, i) => i % 4 === k)) {
    const url = await page.evaluate(async ({ id, engine, params }) => {
      const [{ createVisual, drawVisual }, { hashStr }, { FONTS }] = await Promise.all(['engines/index', 'core/rng', 'core/draw'].map((f) => import(`/mind/js/${f}.js`)));
      FONTS.display = FONTS.text = 'Minipax';
      await Promise.all([document.fonts.load('400 40px Minipax', 'Аа0'), document.fonts.load(`400 40px ${FONTS.figure}`, 'Аа0')]);
      const colors = { paper: '#FFFFFF', ink: '#1F1F1F' };
      // схемы растут и начинаются заново: берём самый полный кадр, но не сплошную заливку
      const small = Object.assign(document.createElement('canvas'), { width: 160, height: 160 }), sx = small.getContext('2d', { willReadFrequently: true });
      const ink = (vis) => {
        sx.fillStyle = '#FFFFFF'; sx.fillRect(0, 0, 160, 160);
        drawVisual(sx, vis, 0, 0, 160, colors, { frame: false });
        const px = sx.getImageData(0, 0, 160, 160).data;
        let sum = 0;
        for (let i = 0; i < px.length; i += 4) sum += 255 - px[i];
        return sum / (160 * 160 * 255);
      };
      let vis = createVisual(engine, params, hashStr(id)), best = 0, at = 600;
      const t0 = performance.now();
      for (let i = 1; i <= 1800 && performance.now() - t0 < 2500; i++) {
        vis.engine.step(vis.state, 1 / 30);
        if (i % 30) continue;
        const k = ink(vis);
        if (k < 0.16 && k > best * 1.05) { best = k; at = i; }
      }
      vis = createVisual(engine, params, hashStr(id));
      for (let i = 0; i < at; i++) vis.engine.step(vis.state, 1 / 30);
      const cv = Object.assign(document.createElement('canvas'), { width: 1200, height: 630 }), ctx = cv.getContext('2d');
      ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, 1200, 630);
      drawVisual(ctx, vis, 315, 30, 570, colors, { frame: false });
      return cv.toDataURL('image/png');
    }, job);
    const f = join(DIR, 'og', `${job.file}.png`);
    writeFileSync(f, Buffer.from(url.split(',')[1], 'base64'));
    files.push(f);
  }
}));
if (!only.length) {
  // обложка английского каталога: тот же макет, что у og.png
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.goto(`${base}/blank`);
  const src = `data:image/png;base64,${readFileSync(join(DIR, 'og.png')).toString('base64')}`;
  await page.setContent(`<link rel="stylesheet" href="${base}/mind/style.css"><style>body{width:1200px;height:630px;background:url(${src})}div{position:absolute;inset:0 auto 0 0;width:640px;background:#fff;padding:84px 0 0 80px}b{display:block;font:600 70px/1.2 Minipax}p{margin:32px 0 0;font:400 28px/40px Minipax}</style><div><b>Mind</b><p>one hundred and twenty-four concepts<br>from science and philosophy<br>in living line diagrams</p></div>`);
  await page.evaluate(() => Promise.all([document.fonts.load('600 70px Minipax'), document.fonts.load('400 28px Minipax')]));
  const f = join(DIR, 'og-en.png');
  await page.screenshot({ path: f });
  files.push(f);
}
await browser.close();
srv.close();
execFileSync('python3', ['-c', 'import sys\nfrom PIL import Image\nfor f in sys.argv[1:]: Image.open(f).convert("L").quantize(16).save(f, optimize=True)', ...files]);
console.log(`превью: ${files.length}`);
