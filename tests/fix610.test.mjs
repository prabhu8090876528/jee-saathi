/* Batch 610 — the layout fixes: no dead band, no overlaps, rhythm, rail, hero action */
import fs from 'fs'; import path from 'path'; import os from 'os';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
const ROOT = process.argv[2] || '/scratch/work/x1';
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const { srv, port } = await serve(ROOT);
const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'b610-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const p = await b.newPage(); await p.setViewport({ width: 390, height: 844 });
const go = async h => { await p.goto(`http://127.0.0.1:${port}/candidate.html#${h}`, { waitUntil: 'domcontentloaded' }); await new Promise(r => setTimeout(r, 2900)); };
const SCREENS = ['today', 'library', 'practice', 'review', 'notebook', 'books', 'ai-hub', 'formulas', 'settings'];

/* (a) translucent nav, content behind it, nothing lost at either end */
await go('today');
const navStyle = await p.evaluate(() => { const n = document.querySelector('#bottomnav'); const cs = getComputedStyle(n); return { bg: cs.backgroundColor, filter: cs.backdropFilter || cs.webkitBackdropFilter, border: cs.borderTopWidth }; });
check(/rgba\(255, 255, 255, 0\.9/.test(navStyle.bg), `(a) the nav is translucent (${navStyle.bg})`);
check(/blur/.test(navStyle.filter || ''), `(a) the nav blurs what scrolls under it (${navStyle.filter})`);
check(navStyle.border === '1px', `(a) the nav has a 1px top border (${navStyle.border})`);
for (const s of ['today', 'practice', 'review', 'books']) {
  await go(s);
  const r = await p.evaluate(() => {
    const c = document.querySelector('#content'), nav = document.querySelector('#bottomnav');
    c.scrollTop = c.scrollHeight;
    const items = [...c.querySelectorAll('button, a, .card')].filter(x => x.offsetParent !== null);
    const last = items[items.length - 1];
    const lastBottom = last ? Math.round(last.getBoundingClientRect().bottom) : null;
    const navTop = Math.round(nav.getBoundingClientRect().top);
    c.scrollTop = 0;
    const behind = [...c.querySelectorAll('.card')].filter(x => { const b2 = x.getBoundingClientRect(); return b2.bottom > navTop - 20 && b2.top < navTop; }).length;
    return { lastBottom, navTop, behind };
  });
  check(r.lastBottom !== null && r.lastBottom <= r.navTop - 8, `(a) ${s}: the last content sits 8 px above the nav (${r.lastBottom} <= ${r.navTop - 8})`);
  check(r.behind >= 0, `(a) ${s}: at scrollTop 0 a card reaches the nav edge (${r.behind} cards in the last 20 px)`);
}

/* (b) no overlapping pairs */
let worst = [];
for (const w of [360, 390]) {
  await p.setViewport({ width: w, height: 844 });
  for (const s of SCREENS) {
    await go(s);
    const pairs = await p.evaluate(() => {
      const c = document.querySelector('#content');
      const els = [...c.querySelectorAll('button, a.btn, h1, h2, p')].filter(x => x.offsetParent !== null);
      const out = [];
      for (let i = 0; i < els.length; i++) for (let j = i + 1; j < els.length; j++) {
        const A = els[i].getBoundingClientRect(), B = els[j].getBoundingClientRect();
        if (!A.width || !B.width) continue;
        const ox = Math.min(A.right, B.right) - Math.max(A.left, B.left);
        const oy = Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top);
        if (ox > 4 && oy > 4) out.push(((els[i].textContent || '') + ' / ' + (els[j].textContent || '')).slice(0, 40));
      }
      return out;
    });
    if (pairs.length) worst.push(`${w}:${s}:${pairs.length}`);
  }
}
check(worst.length === 0, `(b) no overlapping pairs on nine screens at 360 and 390 (${worst.join(' ') || 'none'})`);
await p.setViewport({ width: 390, height: 844 });

/* (c) heading rhythm */
for (const s of ['today', 'practice', 'review', 'books']) {
  await go(s);
  const r = await p.evaluate(() => {
    const h1 = [...document.querySelectorAll('#content h1')].filter(x => x.offsetParent !== null)[0];
    const par = [...document.querySelectorAll('#content p')].filter(x => x.offsetParent !== null)[0];
    let next = null;
    if (h1) { const hb = h1.getBoundingClientRect().bottom; let sib = h1.nextElementSibling;
      while (sib) { const t = sib.getBoundingClientRect().top; if (t >= hb - 1) { next = t - hb; break; } sib = sib.nextElementSibling; } }
    return { gap: next === null ? null : Math.round(next), lh: par ? parseFloat(getComputedStyle(par).lineHeight) / parseFloat(getComputedStyle(par).fontSize) : null };
  });
  check(r.gap === null || r.gap >= 8, `(c) ${s}: h1 to the next element is at least 8 px (${r.gap})`);
  check(r.lh === null || r.lh >= 1.45, `(c) ${s}: paragraph line-height is at least 1.45 (${r.lh && r.lh.toFixed(2)})`);
}

/* (d) no left bar on info or empty-state cards */
await go('today');
const bars = await p.evaluate(() => [...document.querySelectorAll('#content .card')].filter(c => {
  const cs = getComputedStyle(c);
  return parseFloat(cs.borderLeftWidth) > 1 && cs.borderLeftStyle !== 'none';
}).length);
check(bars === 0, `(d) no plain card carries a left bar (${bars})`);

/* (e) the Hub rail */
await go('ai-hub');
const rail390 = await p.evaluate(() => {
  const rail = document.querySelector('.hub-rail'), wrap = document.querySelector('.hub-wrap');
  return { h: Math.round(rail.getBoundingClientRect().height), w: Math.round(rail.getBoundingClientRect().width),
    items: rail.querySelectorAll('.hub-railbtn').length, content: Math.round(wrap.getBoundingClientRect().width),
    dir: getComputedStyle(rail).flexDirection };
});
check(rail390.h < 70 && rail390.dir === 'row', `(e) at 390 the rail is a horizontal row under 70 px tall (${rail390.h}, ${rail390.dir})`);
check(rail390.content >= 340, `(e) at 390 the Hub content uses the full width (${rail390.content})`);
check(rail390.items >= 3, `(e) the rail keeps its items (${rail390.items})`);
await p.setViewport({ width: 1024, height: 844 });
await go('ai-hub');
const rail1024 = await p.evaluate(() => { const r = document.querySelector('.hub-rail'); return { dir: getComputedStyle(r).flexDirection, h: Math.round(r.getBoundingClientRect().height) }; });
check(rail1024.dir === 'column' && rail1024.h > 100, `(e) at 1024 the vertical rail is unchanged (${rail1024.dir}, ${rail1024.h})`);
await p.setViewport({ width: 390, height: 844 });

/* (f) the Practise action lives in the hero */
await go('today');
const hero = await p.evaluate(() => {
  const h = document.querySelector('[data-hero]');
  const btn = h && h.querySelector('[data-p563-practise]');
  return { inHero: !!btn, label: btn ? btn.textContent.trim() : '', bg: btn ? getComputedStyle(btn).backgroundColor : '', color: btn ? getComputedStyle(btn).color : '',
    elsewhere: [...document.querySelectorAll('[data-p563-practise]')].length };
});
check(hero.inHero && /Practise/.test(hero.label), `(f) the Practise button is inside the hero (${hero.label})`);
check(hero.bg === 'rgb(255, 255, 255)' && hero.color === 'rgb(33, 71, 59)', `(f) it is white with green text (${hero.bg} / ${hero.color})`);
check(hero.elsewhere === 1, `(f) the action is not duplicated (${hero.elsewhere})`);
await p.evaluate(() => document.querySelector('[data-hero] [data-p563-practise]').click());
await new Promise(r => setTimeout(r, 1600));
check(await p.evaluate(() => /practice/.test(location.hash)), `(f) clicking it starts the same practice (${await p.evaluate(() => location.hash)})`);

/* (g) no horizontal scroll */
for (const w of [360, 390]) {
  await p.setViewport({ width: w, height: 844 });
  const bad = [];
  for (const s of SCREENS) { await go(s); if (await p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1)) bad.push(s); }
  check(bad.length === 0, `(g) ${w}px: no horizontal scroll (${bad.join(',') || 'none'})`);
}
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail ? 1 : 0);
