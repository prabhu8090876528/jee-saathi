/* Batch 586 — one level tag per Library card, no duplicate title+level pairs, one planner */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT = process.argv[2] || '/scratch/work/y';
const { srv, port } = await serve(ROOT);
const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'b586-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const p = await b.newPage(); await p.setViewport({ width: 390, height: 900 });

await p.goto(`http://127.0.0.1:${port}/candidate.html#library`, { waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 2500));
const lib = await p.evaluate(() => {
  const LV = ['Foundation', 'Extension', 'JEE-level'];
  const rows = [...document.querySelectorAll('.pack-card')].map(c => {
    const a = c.querySelector('a[href^="#learn/"]');
    const tags = [...c.querySelectorAll('.tag')].map(t => t.innerText.trim());
    return { id: a ? a.getAttribute('href').replace('#learn/', '') : '?',
      title: c.querySelector('h3').innerText.trim(), lv: tags.filter(t => LV.includes(t)) };
  });
  const seen = {}; rows.forEach(r => { const k = r.title + '|' + r.lv.join(','); (seen[k] = seen[k] || []).push(r.id); });
  return { n: rows.length, withLevel: rows.filter(r => r.lv.length > 0).length,
    exactlyOne: rows.filter(r => r.lv.length === 1).length,
    clashes: Object.entries(seen).filter(([k, v]) => v.length > 1),
    overflow: [...document.querySelectorAll('.pack-card')].some(c => c.scrollWidth > c.clientWidth + 1) };
});
check(lib.exactlyOne === lib.n, `every Library card shows exactly one level tag (${lib.exactlyOne} of ${lib.n})`);
check(lib.clashes.length === 0, `no two cards share a displayed title and a level (${lib.clashes.length} pairs)`);
check(!lib.overflow, 'no card overflows at 390px');

await p.goto(`http://127.0.0.1:${port}/candidate.html#ai-hub`, { waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 4000));
await p.evaluate(() => { const c = document.querySelector('[data-hub-open="Study planner"]'); if (c) c.click(); });
await new Promise(r => setTimeout(r, 900));
const hub = await p.evaluate(() => ({
  dead: /AI is not connected\. No answer is produced/.test(document.querySelector('#content').innerText),
  planners: document.querySelectorAll('[data-h584-tool="planner"]').length,
  modes: document.querySelectorAll('[data-h584-mode]').length,
  badges: document.querySelectorAll('[data-works-no-ai]').length,
  counter: Number((document.querySelector('[data-working-count]') || {}).textContent),
  needs: (document.querySelector('#content').innerText.match(/Needs AI/g) || []).length
}));
check(!hub.dead, 'the Study planner card does not open the dead-end screen');
check(hub.planners === 1, `exactly one planner tool exists (${hub.planners})`);
check(hub.modes === 2, `that planner has its two modes (${hub.modes})`);
check(hub.badges === 12 && hub.counter === 12, `the 12 / 12 badge counter is unchanged (${hub.badges} / ${hub.counter})`);
check(hub.needs === 11, `the 11 "Needs AI" badges are unchanged (${hub.needs})`);
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail ? 1 : 0);
