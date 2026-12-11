import { autoWait } from './wait-data.mjs';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
export async function open(ROOT, hash = '#ai-hub') {
  const { srv, port } = await serve(ROOT);
  const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
    userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'ha-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const p = await b.newPage(); autoWait(p); await p.setViewport({ width: 390, height: 900 });
  /* batch 621b: the first-run onboarding sheet would cover the Hub, so pre-set its key.
     This is a fixture fix, not an app change. */
  await p.evaluateOnNewDocument(() => { try { localStorage.setItem('jee-saathi-onboarding-v1', JSON.stringify({ done: true, skipped: true, year: 2028, cls: '11', at: '2026-01-01T00:00:00Z' })); } catch (e) {} });
  const go = async (h = hash) => { await p.goto(`http://127.0.0.1:${port}/candidate.html${h}`, { waitUntil: 'domcontentloaded' }); await new Promise(r => setTimeout(r, 2600)); };
  await go();
  return { b, p, srv, go, done: async () => { await b.close(); srv.close(); } };
}
export const tally = () => { let pass = 0, fail = 0; return {
  check(ok, label) { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; },
  end() { console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`); return fail ? 1 : 0; } }; };
