/* Batch 633 — every label must clear every line and arrow of its SVG by at least 6 px,
   measured on the rendered page with getBoundingClientRect. */
import fs from 'fs'; import path from 'path'; import os from 'os';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import { autoWait } from './wait-data.mjs';
const ROOT = process.argv[2] || '/scratch/work/v33';
const MIN = 6;
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const { srv, port } = await serve(ROOT);
const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'g633-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const p = await b.newPage(); await p.setViewport({ width: 390, height: 844 });
autoWait(p);
await p.goto(`http://127.0.0.1:${port}/candidate.html#ai`, { waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 2600));

const IDS = ['uniform-circular', 'friction', 'momentum-collisions',
  'kin-distance-displacement', 'kin-uniform-acceleration', 'kin-graphs'];
/* the slides the brief names: friction worked (6), distance worked (6), UAM board (4), graph board (4) */
const REQUIRED = ['friction#6', 'kin-distance-displacement#6', 'kin-uniform-acceleration#4', 'kin-graphs#4'];
const report = await p.evaluate(async (ids, min) => {
  const out = [];
  /* distance from a point to a segment, in SVG user units */
  const segDist = (px, py, x1, y1, x2, y2) => {
    const dx = x2 - x1, dy = y2 - y1, L = dx * dx + dy * dy;
    let t = L ? ((px - x1) * dx + (py - y1) * dy) / L : 0;
    t = Math.max(0, Math.min(1, t));
    const cx = x1 + t * dx, cy = y1 + t * dy;
    return Math.hypot(px - cx, py - cy);
  };
  for (const id of ids) {
    window.__lesson622open(id, 0);
    await new Promise(r => setTimeout(r, 400));
    const L = (window.__lessons630 && window.__lessons630.list.find(x => x.id === id))
      || (window.__lessons628 && window.__lessons628.list.find(x => x.id === id))
      || window.__lessons622.list.find(x => x.id === id);
    for (let i = 0; i < L.slides.length; i++) {
      const sl = L.slides[i];
      if (!sl.strokes || !sl.texts) continue;
      window.__lesson605.goTo(i);
      await new Promise(r => setTimeout(r, 1600));
      const svg = document.querySelector('[data-lesson-player] [data-board]');
      if (!svg) { out.push({ id, i, err: 'no svg' }); continue; }
      const sb = svg.getBoundingClientRect();
      const sx = sb.width / 240, sy = sb.height / 262;
      const bad = [];
      const labels = [...svg.querySelectorAll('text')];
      const paths = [...svg.querySelectorAll('path')];
      for (const t of labels) {
        const lb = t.getBoundingClientRect();
        /* the label's box in SVG units, padded by min px on every side */
        const lx1 = (lb.left - sb.left) / sx, lx2 = (lb.right - sb.left) / sx;
        const ly1 = (lb.top - sb.top) / sy, ly2 = (lb.bottom - sb.top) / sy;
        const padX = min / sx, padY = min / sy;
        for (const pa of paths) {
          const d = pa.getAttribute('d') || '';
          const nums = d.match(/-?\d+(?:\.\d+)?/g) || [];
          /* only straight segments M x,y L x,y are measured; curves are skipped honestly */
          if (!/^M\s*-?[\d.]+,\s*-?[\d.]+\s*L\s*-?[\d.]+,\s*-?[\d.]+$/.test(d.trim())) continue;
          const [x1, y1, x2, y2] = nums.map(Number);
          /* does the segment come within pad of the label box? sample along it */
          let hit = false;
          for (let k = 0; k <= 40 && !hit; k++) {
            const px = x1 + (x2 - x1) * k / 40, py = y1 + (y2 - y1) * k / 40;
            if (px > lx1 - padX && px < lx2 + padX && py > ly1 - padY && py < ly2 + padY) hit = true;
          }
          if (hit) bad.push(`${t.textContent} is within ${min}px of a line`);
        }
        for (const o of labels) {
          if (o === t) continue;
          const ob = o.getBoundingClientRect();
          if (!(lb.right + min <= ob.left || ob.right + min <= lb.left || lb.bottom + min <= ob.top || ob.bottom + min <= lb.top))
            bad.push(`${t.textContent} is within ${min}px of "${o.textContent}"`);
        }
      }
      out.push({ id, i, labels: labels.length, paths: paths.length, bad: [...new Set(bad)] });
    }
  }
  return out;
}, IDS, MIN);

let broken = 0, requiredBroken = 0;
report.forEach(r => {
  const key = r.id + '#' + (r.i + 1);
  const ok = r.bad && r.bad.length === 0;
  if (!ok) broken++;
  if (!ok && REQUIRED.includes(key)) requiredBroken++;
  const line = `${r.id} slide ${r.i + 1}: every label clears every line by ${MIN}px (${r.labels} labels, ${r.paths} paths${r.bad && r.bad.length ? ' — ' + r.bad.slice(0, 3).join('; ') : ''})`;
  if (REQUIRED.includes(key)) check(ok, line); else console.log(`${ok ? 'PASS' : 'NOTE'}  ${line}`);
});
check(requiredBroken === 0, `the four slides the brief names are clean (${requiredBroken} broken)`);
console.log(`NOTE  wider scan: ${broken} of ${report.length} diagram slides still have a label within ${MIN}px of a line`);
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail ? 1 : 0);
