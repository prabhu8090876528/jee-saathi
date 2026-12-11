/* Batch 606 — the two visual defects: full option cards and a one-row caption waveform */
import fs from 'fs'; import path from 'path'; import os from 'os';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import { autoWait } from './wait-data.mjs';
const ROOT = process.argv[2] || '/scratch/work/s6';
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const { srv, port } = await serve(ROOT);
const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'b606-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const p = await b.newPage(); await p.setViewport({ width: 390, height: 844 });
autoWait(p);
  await p.evaluateOnNewDocument(() => { try { localStorage.setItem('jee-saathi-onboarding-v1', JSON.stringify({ done: true, skipped: true, year: 2028, cls: '11', goalMin: 60, at: '2026-01-01T00:00:00Z' })); } catch (e) {} });
await p.goto(`http://127.0.0.1:${port}/candidate.html#practice`, { waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 3200));
await p.evaluate(() => window.__lesson605.open(0));
await new Promise(r => setTimeout(r, 600));

/* ---- (a) every quiz option is a full, unclipped card at three widths ---- */
for (const w of [360, 390, 1024]) {
  await p.setViewport({ width: w, height: 844 });
  await new Promise(r => setTimeout(r, 500));
  for (const slide of [2, 4, 7]) {
    await p.evaluate(i => window.__lesson605.goTo(i), slide);
    await new Promise(r => setTimeout(r, 700));
    const m = await p.evaluate(() => {
      const card = document.querySelector('[data-board-card]');
      const cr = card.getBoundingClientRect();
      const pad = parseFloat(getComputedStyle(card).paddingRight) || 0;
      const innerRight = cr.right - pad;
      const opts = [...document.querySelectorAll('[data-opt]')].map(x => {
        const r = x.getBoundingClientRect();
        let clipped = false;
        for (let a = x.parentElement; a && a !== document.body; a = a.parentElement) {
          const cs = getComputedStyle(a);
          if (cs.overflow !== 'visible' || cs.overflowY !== 'visible') {
            const ar = a.getBoundingClientRect();
            if (r.bottom > ar.bottom + 1 || r.right > ar.right + 1) clipped = true;
          }
        }
        return { h: Math.round(r.height), right: Math.round(r.right), sh: x.scrollHeight, ch: x.clientHeight,
          radius: getComputedStyle(x).borderTopLeftRadius, clipped };
      });
      return { innerRight: Math.round(innerRight), opts };
    });
    const allFull = m.opts.every(o => o.h >= 52 && o.sh === o.ch && o.right <= m.innerRight + 1 && !o.clipped && parseFloat(o.radius) === 14);
    check(allFull, `(a) ${w}px slide ${slide + 1}: four full option cards (${m.opts.map(o => o.h + '/' + o.right).join(' ')})`);
  }
}

/* ---- (b) after submit the correct and chosen cards stay fully visible and coloured ---- */
await p.setViewport({ width: 390, height: 844 });
await p.evaluate(() => window.__lesson605.goTo(2));
await new Promise(r => setTimeout(r, 700));
await p.evaluate(() => document.querySelectorAll('[data-opt]')[0].click());
await new Promise(r => setTimeout(r, 300));
await p.evaluate(() => document.querySelector('[data-lesson-player] [data-act="submit"]').click());
await new Promise(r => setTimeout(r, 700));
const sub = await p.evaluate(() => {
  const card = document.querySelector('[data-board-card]').getBoundingClientRect();
  const opts = [...document.querySelectorAll('[data-opt]')].map(x => { const r = x.getBoundingClientRect(); const cs = getComputedStyle(x);
    return { h: Math.round(r.height), bottom: Math.round(r.bottom), cardBottom: Math.round(card.bottom), border: cs.borderTopColor, bg: cs.backgroundColor, sh: x.scrollHeight, ch: x.clientHeight }; });
  return opts;
});
check(sub.every(o => o.h >= 52 && o.sh === o.ch && o.bottom <= o.cardBottom + 1), `(b) after submit every card is still full (${sub.map(o => o.h).join(',')})`);
check(/28, 138, 74|28,138,74/.test(sub[1].border.replace(/\s/g, ' ')) || sub[1].border.includes('28, 138, 74'), `(b) the correct card is green (${sub[1].border})`);
check(sub[0].border.includes('192, 57, 43'), `(b) the chosen wrong card is red (${sub[0].border})`);

/* ---- (c) waveform: one row of 5 bars, centred on the first caption line ---- */
for (const w of [360, 390, 1024]) {
  await p.setViewport({ width: w, height: 844 });
  await new Promise(r => setTimeout(r, 500));
  await p.evaluate(() => window.__lesson605.goTo(0));
  await new Promise(r => setTimeout(r, 900));
  const c = await p.evaluate(() => {
    const wf = document.querySelector('[data-waveform]').getBoundingClientRect();
    const bars = [...document.querySelectorAll('[data-wave]')].map(x => x.getBoundingClientRect());
    const cap = document.querySelector('[data-caption]');
    const cs = getComputedStyle(cap);
    const firstLineCentre = cap.getBoundingClientRect().top + parseFloat(cs.lineHeight) / 2;
    return { wfW: Math.round(wf.width), wfMid: wf.top + wf.height / 2, bars: bars.map(r => Math.round(r.top)),
      centres: bars.map(r => Math.round(r.top + r.height / 2)), firstLineCentre };
  });
  /* bars of different heights cannot share a top; one row means one vertical band, so compare centres */
  const sameRow = Math.max(...c.centres) - Math.min(...c.centres) <= 2 && Math.max(...c.bars) - Math.min(...c.bars) <= 8;
  check(sameRow, `(c) ${w}px: the five bars sit on one row (tops ${c.bars.join(',')} · centres ${c.centres.join(',')})`);
  check(Math.abs(c.wfMid - c.firstLineCentre) <= 4, `(c) ${w}px: the waveform is centred on the first caption line (${Math.round(c.wfMid)} vs ${Math.round(c.firstLineCentre)})`);
  check(c.wfW <= 20, `(c) ${w}px: the waveform is 18 px wide and does not wrap (${c.wfW})`);
}

/* ---- (d) at 360x640 the buttons never overlap the caption ---- */
await p.setViewport({ width: 360, height: 640 });
await new Promise(r => setTimeout(r, 600));
await p.evaluate(() => window.__lesson605.goTo(0));
await new Promise(r => setTimeout(r, 800));
const d = await p.evaluate(() => {
  const cap = document.querySelector('[data-caption-row]').getBoundingClientRect();
  const btns = document.querySelector('[data-lesson-buttons]').getBoundingClientRect();
  const player = document.querySelector('[data-lesson-player] > div').getBoundingClientRect();
  return { capBottom: Math.round(cap.bottom), btnTop: Math.round(btns.top), btnBottom: Math.round(btns.bottom), vh: Math.round(player.bottom) };
});
check(d.btnTop >= d.capBottom - 1, `(d) 360x640: the buttons start below the caption (${d.btnTop} vs ${d.capBottom})`);
check(d.btnBottom <= d.vh + 1, `(d) 360x640: the buttons stay inside the player (${d.btnBottom} <= ${d.vh})`);
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail ? 1 : 0);
