/* Batch 612 Part 1 — the scroll container must reach the viewport bottom, no band */
import fs from 'fs'; import path from 'path'; import os from 'os';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
const ROOT = process.argv[2] || '/scratch/work/k2';
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const { srv, port } = await serve(ROOT);
const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'b612-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const p = await b.newPage();
const go = async h => { await p.goto(`http://127.0.0.1:${port}/candidate.html#${h}`, { waitUntil: 'domcontentloaded' }); await new Promise(r => setTimeout(r, 2900)); };

for (const [w, h] of [[360, 780], [390, 844]]) {
  await p.setViewport({ width: w, height: h });
  for (const s of ['today', 'practice', 'review', 'books', 'library']) {
    await go(s);
    const m = await p.evaluate(() => {
      const c = document.querySelector('#content'), nav = document.querySelector('#bottomnav');
      const cb = Math.round(c.getBoundingClientRect().bottom);
      const navTop = Math.round(nav.getBoundingClientRect().top);
      const inside = d => {
        const el = document.elementFromPoint(40, navTop - d);
        if (!el) return 'null';
        return (el === c) ? 'container' : (c.contains(el) ? 'content' : el.tagName.toLowerCase());
      };
      const at0 = [inside(10), inside(40), inside(70)];
      c.scrollTop = c.scrollHeight;
      const items = [...c.querySelectorAll('button, a, .card')].filter(x => x.offsetParent !== null);
      const last = items[items.length - 1];
      return { cb, innerH: window.innerHeight, navTop, at0,
        lastBottom: last ? Math.round(last.getBoundingClientRect().bottom) : null,
        bodyPb: getComputedStyle(document.body).paddingBottom };
    });
    check(Math.abs(m.cb - m.innerH) <= 1, `(1) ${w}x${h} ${s}: #content bottom equals the viewport (${m.cb} vs ${m.innerH})`);
    check(m.at0.every(x => x === 'content'), `(2) ${w}x${h} ${s}: content at 10/40/70 px above the nav (${m.at0.join(',')})`);
    check(m.lastBottom !== null && m.lastBottom <= m.navTop - 8, `(3) ${w}x${h} ${s}: last content clears the nav by 8 px (${m.lastBottom} <= ${m.navTop - 8})`);
    check(m.bodyPb === '0px', `(4) ${w}x${h} ${s}: body padding-bottom is 0 (${m.bodyPb})`);
  }
}
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail ? 1 : 0);
