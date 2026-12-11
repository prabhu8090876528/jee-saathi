/* Batch 644 — the same suites must pass in every timezone and at any hour.
   Each run sets the browser timezone and fakes the clock, then drives the real pages. */
import fs from 'fs'; import path from 'path'; import os from 'os';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import { autoWait } from './wait-data.mjs';
const ROOT = process.argv[2] || '/scratch/work/g44';
const CASES = [
  { tz: 'Asia/Kolkata', hour: 0, minute: 30 },
  { tz: 'Asia/Kolkata', hour: 2, minute: 0 },
  { tz: 'Asia/Kolkata', hour: 5, minute: 0 },
  { tz: 'Asia/Kolkata', hour: 23, minute: 50 },
  { tz: 'America/Los_Angeles', hour: 17, minute: 0 },
  { tz: 'America/Los_Angeles', hour: 23, minute: 30 }
];
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const { srv, port } = await serve(ROOT);
const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'tz644-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });

for (const c of CASES) {
  const ctx = await b.createBrowserContext(); const p = await ctx.newPage();
autoWait(p);
  await p.emulateTimezone(c.tz);
  await p.setViewport({ width: 390, height: 900 });
  const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 100)));
  /* fake the wall clock to the case's local time, on the same calendar day */
  await p.evaluateOnNewDocument((h, m) => {
    const Real = Date;
    const base = new Real();
    const fixed = new Real(base.getFullYear(), base.getMonth(), base.getDate(), h, m, 0, 0).getTime();
    const offset = fixed - Real.now();
    function Fake(...a) { if (a.length === 0) return new Real(Real.now() + offset); return new Real(...a); }
    Fake.now = () => Real.now() + offset;
    Fake.prototype = Real.prototype;
    Fake.parse = Real.parse; Fake.UTC = Real.UTC;
    window.Date = Fake;
    try { localStorage.setItem('jee-saathi-onboarding-v1', JSON.stringify({ done: true, skipped: true, year: 2028, cls: '11', at: 'x' })); } catch (e) {}
  }, c.hour, c.minute);
  await p.goto(`http://127.0.0.1:${port}/candidate.html#today`, { waitUntil: 'domcontentloaded' });
  await new Promise(r => setTimeout(r, 2600));

  const out = await p.evaluate(() => {
    /* an attempt made "now" must land on today's local day, as the app's own today() sees it */
    const t = (typeof today === 'function') ? today() : null;
    state.attempts['tz-q'] = { total: 1, correct: 0, lastCorrect: false, interval: 0, due: t, choice: 1 };
    const s = window.__weekly635.summary();
    const last = s.days[s.days.length - 1];
    return { today: t, lastDay: last, total: s.total, wrong: s.wrong, due: window.__shell643.dueCount(),
      localISO: (typeof localISO === 'function') ? localISO() : null };
  });
  const okDay = out.today === out.lastDay && out.lastDay === out.localISO;
  check(okDay, `${c.tz} ${String(c.hour).padStart(2,'0')}:${String(c.minute).padStart(2,'0')} — today(), localISO() and the weekly card agree (${out.today} / ${out.localISO} / ${out.lastDay})`);
  check(out.total === 1 && out.wrong === 1, `${c.tz} ${c.hour}:${c.minute} — the attempt is visible in the weekly card (${out.total} attempts, ${out.wrong} wrong)`);
  check(out.due >= 1, `${c.tz} ${c.hour}:${c.minute} — the reminder due count sees it (${out.due})`);
  check(errs.length === 0, `${c.tz} ${c.hour}:${c.minute} — no page errors`);
  await ctx.close();
}
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail ? 1 : 0);
