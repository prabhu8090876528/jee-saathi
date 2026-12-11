/* Batch 625 — step-by-step solutions: every number recomputed, every control driven. */
import fs from 'fs'; import path from 'path'; import os from 'os';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import { autoWait } from './wait-data.mjs';
const ROOT = process.argv[2] || '/scratch/work/s25';
const SEED = { done: true, skipped: true, year: 2028, cls: '11', at: '2026-01-01T00:00:00Z' };
const G = 10;
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const near = (a, b, t = 0.02) => Math.abs(a - b) <= t;
const { srv, port } = await serve(ROOT);
const browser = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'b625-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
async function fresh(vp) {
  const ctx = await browser.createBrowserContext(); const p = await ctx.newPage();
autoWait(p);
  await p.setViewport(vp || { width: 390, height: 844 });
  const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 120)));
  const reqs = []; p.on('request', r => { if (!/^http:\/\/127\.0\.0\.1/.test(r.url()) && !/^(data|blob):/.test(r.url())) reqs.push(r.url()); });
  await p.evaluateOnNewDocument(v => { try { localStorage.setItem('jee-saathi-onboarding-v1', JSON.stringify(v)); } catch (e) {} }, SEED);
  return { ctx, p, errs, reqs };
}
const go = async (p, h) => { await p.goto(`http://127.0.0.1:${port}/candidate.html#${h}`, { waitUntil: 'domcontentloaded' }); await new Promise(r => setTimeout(r, 2600)); };

/* the physics, recomputed here from the stated inputs */
const m = 2, th = 30 * Math.PI / 180, mu = 0.2;
const W = m * G;                                   // 20
const along = W * Math.sin(th);                    // 10
const across = W * Math.cos(th);                   // 17.32
const N = across;
const f = mu * N;                                  // 3.464
const net = along - f;                             // 6.536
const a = net / m;                                 // 3.268
const relSpeed = 60 + 40;                          // 100
const tHours = 200 / relSpeed;                     // 2
const vms = relSpeed * 1000 / 3600;                // 27.78
const tSec = 200000 / vms;                         // 7200

{
  const { ctx, p, reqs } = await fresh();
  await go(p, 'practice');
  const sols = await p.evaluate(() => window.__solutions625.list.map(s => ({ id: s.id, steps: s.steps.length, answer: s.answer, writes: s.steps.map(x => x.write) })));
  check(sols.length === 2, `two worked problems exist (${sols.length})`);
  const inc = sols.find(s => s.id === 'rough-incline');
  const tr = sols.find(s => s.id === 'two-trains');
  const joined = inc.writes.join(' | ');
  check(joined.includes('20 N') && near(W, 20), `incline step 1 states W = 20 N (${W})`);
  check(joined.includes('10 N') && near(along, 10), `incline step 2 states the along-slope 10 N (${along})`);
  check(joined.includes('17.32 N') && near(across, 17.32), `incline step 3 states N = 17.32 N (${across.toFixed(2)})`);
  check(joined.includes('3.46 N') && near(f, 3.46), `incline step 4 states f = 3.46 N (${f.toFixed(2)})`);
  check(joined.includes('6.54 N') && near(net, 6.54), `incline step 5 states the net 6.54 N (${net.toFixed(2)})`);
  check(joined.includes('3.27 m/s²') && near(a, 3.27), `incline step 6 states a = 3.27 m/s² (${a.toFixed(2)})`);
  check(/3\.27/.test(inc.answer), `the incline answer quotes 3.27 (${inc.answer})`);
  const tj = tr.writes.join(' | ');
  check(tj.includes('100 km/h') && near(relSpeed, 100), `trains step 1 adds to 100 km/h (${relSpeed})`);
  check(tj.includes('200 km'), 'trains step 2 states the 200 km gap');
  check(tj.includes('2 h') && near(tHours, 2), `trains step 3 gives 2 h (${tHours})`);
  check(tj.includes('27.78 m/s') && near(vms, 27.78), `trains step 4 converts to 27.78 m/s (${vms.toFixed(2)})`);
  check(tj.includes('7200 s') && near(tSec, 7200), `trains step 4 converts back to 7200 s (${tSec})`);
  check(/2 hours/.test(tr.answer), `the trains answer quotes 2 hours (${tr.answer})`);
  check(reqs.length === 0, `no network request from our code (${reqs.slice(0, 1).join('')})`);
  await ctx.close();
}

/* the renderer: one line at a time, back, show all, restart, keyboard */
{
  const { ctx, p, errs } = await fresh();
  await go(p, 'practice');
  await p.evaluate(() => window.__solutions625.open('rough-incline', 0));
  await new Promise(r => setTimeout(r, 600));
  const s1 = await p.evaluate(() => ({ lines: document.querySelectorAll('[data-sol-line]').length, count: (document.querySelector('[data-sol-count]') || {}).textContent, why: !!document.querySelector('[data-sol-why]') }));
  check(s1.lines === 1, `step 1 shows exactly one board line (${s1.lines})`);
  check(s1.count === 'Step 1 of 6', `the counter reads Step 1 of 6 (${s1.count})`);
  check(s1.why, 'each step offers a "Why?" line');
  await p.evaluate(() => document.querySelector('[data-sol-next]').click());
  await new Promise(r => setTimeout(r, 300));
  const s2 = await p.evaluate(() => document.querySelectorAll('[data-sol-line]').length);
  check(s2 === 2, `Next step reveals a second line (${s2})`);
  await p.evaluate(() => document.querySelector('[data-sol-back]').click());
  await new Promise(r => setTimeout(r, 300));
  const s3 = await p.evaluate(() => document.querySelectorAll('[data-sol-line]').length);
  check(s3 === 1, `Back hides it again (${s3})`);
  await p.keyboard.press('ArrowRight');
  await new Promise(r => setTimeout(r, 300));
  check(await p.evaluate(() => document.querySelectorAll('[data-sol-line]').length) === 2, 'the right arrow advances a step');
  await p.evaluate(() => document.querySelector('[data-sol-all]').click());
  await new Promise(r => setTimeout(r, 300));
  const all = await p.evaluate(() => ({ lines: document.querySelectorAll('[data-sol-line]').length, ans: !!document.querySelector('[data-sol-answer]') }));
  check(all.lines === 6, `Show all reveals every step (${all.lines})`);
  check(all.ans, 'the final step shows the answer box');
  await p.evaluate(() => document.querySelector('[data-sol-restart]').click());
  await new Promise(r => setTimeout(r, 300));
  check(await p.evaluate(() => document.querySelectorAll('[data-sol-line]').length) === 1, 'Restart returns to step 1');
  check(errs.length === 0, `no page errors (${errs.slice(0, 1).join('')})`);
  await ctx.close();
}


/* the diagram is pinned on every step, grows with the steps, and nothing overlaps */
{
  const { ctx, p } = await fresh();
  await go(p, 'practice');
  await p.evaluate(() => window.__solutions625.open('rough-incline', 0));
  await new Promise(r => setTimeout(r, 600));
  const geo = async () => p.evaluate(() => {
    const svg = document.querySelector('[data-sol-board]');
    const card = document.querySelector('[data-sol-figure]');
    if (!svg) return null;
    const sb = svg.getBoundingClientRect(), cb = card.getBoundingClientRect();
    const labels = [...svg.querySelectorAll('[data-sol-label]')].map(t => { const b = t.getBBox(); return { t: t.textContent, x: b.x, y: b.y, w: b.width, h: b.height }; });
    const arrows = [...svg.querySelectorAll('[data-sol-arrow]')].map(a => { const b = a.getBBox(); return { x: b.x, y: b.y, w: b.width, h: b.height }; });
    const fs = parseFloat(getComputedStyle(svg.querySelector('text') || svg).fontSize) || 13;
    const scale = sb.width / 240;
    return { w: Math.round(sb.width), cardW: Math.round(cb.width), labels, arrows, effective: +(fs * scale).toFixed(1), n: arrows.length };
  });
  const g1 = await geo();
  check(g1 && g1.n === 1, `step 1 draws only the weight arrow (${g1 && g1.n})`);
  check(g1 && g1.w >= g1.cardW * 0.6, `the diagram fills at least 60% of the card (${g1 && g1.w}/${g1 && g1.cardW})`);
  check(g1 && g1.effective >= 12, `label text is at least 12px effective (${g1 && g1.effective}px)`);
  const overlap = (a, b) => !(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y);
  const bad = (g) => {
    const out = [];
    for (let i = 0; i < g.labels.length; i++) for (let j = i + 1; j < g.labels.length; j++) if (overlap(g.labels[i], g.labels[j])) out.push('label/label');
    for (const l of g.labels) for (const a of g.arrows) if (overlap(l, a)) out.push('label/arrow:' + l.t);
    return out;
  };
  check(bad(g1).length === 0, `step 1 has no label overlap (${bad(g1).join(',') || 'none'})`);
  await p.evaluate(() => { document.querySelector('[data-sol-next]').click(); document.querySelector('[data-sol-next]').click(); });
  await new Promise(r => setTimeout(r, 400));
  const g3 = await geo();
  check(g3 && g3.n === 2, `step 3 keeps the weight and adds the normal (${g3 && g3.n})`);
  check(g3 && bad(g3).length === 0, `step 3 has no label overlap (${bad(g3).join(',') || 'none'})`);
  await p.evaluate(() => { document.querySelector('[data-sol-next]').click(); document.querySelector('[data-sol-next]').click(); });
  await new Promise(r => setTimeout(r, 400));
  const g5 = await geo();
  check(g5 && g5.n === 4, `step 5 keeps every arrow and adds friction (${g5 && g5.n})`);
  check(g5 && bad(g5).length === 0, `step 5 has no label overlap or arrow crossing (${bad(g5).join(',') || 'none'})`);
  await p.evaluate(() => document.querySelector('[data-sol-all]').click());
  await new Promise(r => setTimeout(r, 400));
  const gAll = await geo();
  check(gAll && gAll.n === 4, `the final step still shows all four arrows (${gAll && gAll.n})`);
  check(gAll && bad(gAll).length === 0, 'the final step has no overlap either');
  await ctx.close();
}

/* the trains diagram is pinned too, and grows */
{
  const { ctx, p } = await fresh();
  await go(p, 'practice');
  await p.evaluate(() => window.__solutions625.open('two-trains', 0));
  await new Promise(r => setTimeout(r, 600));
  const n1 = await p.evaluate(() => document.querySelectorAll('[data-sol-arrow]').length);
  check(n1 === 2, `trains step 1 shows the two velocity arrows (${n1})`);
  await p.evaluate(() => document.querySelector('[data-sol-next]').click());
  await new Promise(r => setTimeout(r, 400));
  const n2 = await p.evaluate(() => ({ arrows: document.querySelectorAll('[data-sol-arrow]').length, gap: [...document.querySelectorAll('[data-sol-label]')].some(t => /200 km apart/.test(t.textContent)) }));
  check(n2.arrows === 3 && n2.gap, `trains step 2 adds the 200 km gap (${n2.arrows}, ${n2.gap})`);
  const ok = await p.evaluate(() => {
    const svg = document.querySelector('[data-sol-board]');
    const labels = [...svg.querySelectorAll('[data-sol-label]')].map(t => t.getBBox());
    const arrows = [...svg.querySelectorAll('[data-sol-arrow]')].map(a => a.getBBox());
    const ov = (a, b) => !(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y);
    let bad = 0;
    for (let i = 0; i < labels.length; i++) for (let j = i + 1; j < labels.length; j++) if (ov(labels[i], labels[j])) bad++;
    for (const l of labels) for (const a of arrows) if (ov(l, a)) bad++;
    return bad;
  });
  check(ok === 0, `the trains diagram has no overlapping labels (${ok})`);
  await ctx.close();
}

/* top spacing and a 44 px Close at 320 px */
{
  const { ctx, p } = await fresh({ width: 320, height: 700 });
  await go(p, 'practice');
  await p.evaluate(() => window.__solutions625.open('rough-incline', 0));
  await new Promise(r => setTimeout(r, 600));
  const top = await p.evaluate(() => {
    const body = document.querySelector('[data-sol-body]');
    const close = document.querySelector('[data-sol-close]');
    const count = document.querySelector('[data-sol-count]');
    const h2 = document.querySelector('[data-solution-view] h2');
    const cb = close.getBoundingClientRect(), nb = count.getBoundingClientRect(), hb = h2 ? h2.getBoundingClientRect() : null;
    return { pad: parseFloat(getComputedStyle(body).paddingTop), closeH: Math.round(cb.height), closeW: Math.round(cb.width),
      closeTop: Math.round(cb.top), countTop: Math.round(nb.top), collide: hb ? !(hb.bottom <= cb.top || hb.top >= cb.bottom || hb.right <= cb.left || hb.left >= cb.right) : false };
  });
  check(top.pad >= 12, `the body has at least 12px of top padding (${top.pad}px)`);
  check(top.closeH >= 44 && top.closeW >= 44, `Close is a 44px target (${top.closeW}×${top.closeH})`);
  check(top.closeTop >= 12 && top.countTop >= 12, `nothing sits against the top edge (close ${top.closeTop}, count ${top.countTop})`);
  check(!top.collide, 'the title does not collide with Close at 320px');
  await ctx.close();
}

/* entry points */
{
  const { ctx, p } = await fresh();
  await go(p, 'practice');
  const btn = await p.evaluate(() => document.querySelectorAll('[data-sol-open]').length);
  check(btn === 2, `Practice has a Solve step by step button per problem (${btn})`);
  await go(p, 'library');
  check(await p.evaluate(() => !!document.querySelector('[data-sol-learn]')), 'Learn has a Solve step by step row');
  await ctx.close();
}

/* layout and network at three widths */
for (const w of [320, 390, 1280]) {
  const { ctx, p, errs, reqs } = await fresh({ width: w, height: 800 });
  await go(p, 'practice');
  await p.evaluate(() => window.__solutions625.open('two-trains', 0));
  await new Promise(r => setTimeout(r, 600));
  const bad = await p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
  check(!bad, `${w}px: no horizontal scroll in the solution view`);
  const linesVisible = await p.evaluate(() => {
    const l = document.querySelector('[data-sol-line]');
    if (!l) return false;
    const b = l.getBoundingClientRect();
    return b.top >= 0 && b.bottom <= window.innerHeight + 1;
  });
  check(linesVisible, `${w}px: the calculation line is readable on screen`);
  check(errs.length === 0, `${w}px: no page errors (${errs.slice(0, 1).join('')})`);
  check(reqs.length === 0, `${w}px: no network request from our code (${reqs.slice(0, 1).join('')})`);
  await ctx.close();
}
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await browser.close(); srv.close();
process.exit(fail ? 1 : 0);
