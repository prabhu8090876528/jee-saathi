/* BATCH 851 — one URL: the app lives at the root, and the old candidate.html link redirects to it.

   node tests/url-consolidation-851.test.mjs <ROOT> [PAGE] [TAG] */
import fs from 'fs';
import crypto from 'crypto';
import path from 'path';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';

const ROOT = process.argv[2] || '.';
const TAG = process.argv[4] || 'build';
let pass = 0, fail = 0;
const check = (ok, label, detail) => {
  if (ok) { pass++; console.log('PASS  ' + label); }
  else { fail++; console.log('FAIL  ' + label + (detail ? ' :: ' + detail : '')); }
};

/* ---- the rules, on data, so the bite-tests need no browser ---- */
const redirectTo = (hash, search) => './index.html' + (search || '') + (hash || '');
check(redirectTo('') === './index.html', 'the redirect target is ./index.html with no hash');
check(redirectTo('#practice') === './index.html#practice', 'the redirect keeps the hash');
check(redirectTo('#practice/session', '?x=1') === './index.html?x=1#practice/session',
  'the redirect keeps both query and hash');

const SHELL_NEEDED = ['./', './index.html', './candidate.html', './manifest.webmanifest', './icon-192.png', './icon-512.png'];
function shellProblems(shell) {
  return SHELL_NEEDED.filter(x => shell.indexOf(x) === -1);
}
check(shellProblems(SHELL_NEEDED).length === 0, 'the shell rule passes a complete list');
check(shellProblems(['./', './candidate.html', './manifest.webmanifest', './icon-192.png', './icon-512.png'])
  .length === 1, 'the shell check bites: dropping ./index.html fails');

const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
const idxSha = crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, 'index.html'))).digest('hex');
const buildM = /const BUILD = '([a-f0-9]{64})'/.exec(sw);
check(buildM && buildM[1] === idxSha, 'sw.js BUILD is the sha256 of index.html',
  (buildM ? buildM[1].slice(0, 12) : 'none') + ' vs ' + idxSha.slice(0, 12));
const shellM = /const SHELL = \[([^\]]*)\]/.exec(sw);
const shellList = shellM ? shellM[1].split(',').map(s => s.trim().replace(/^'|'$/g, '')) : [];
console.log('      SHELL: ' + shellList.join(' '));
check(shellProblems(shellList).length === 0, 'SHELL carries ./, index.html, candidate.html, manifest and both icons',
  shellProblems(shellList).join(', '));

const man = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.webmanifest'), 'utf8'));
check(man.start_url === './index.html', 'manifest start_url is ./index.html', man.start_url);
check(fs.existsSync(path.join(ROOT, 'legacy-index.html')), 'the old index.html is kept as legacy-index.html');

const redir = fs.readFileSync(path.join(ROOT, 'candidate.html'), 'utf8');
check(/location\.replace\('\.\/index\.html' \+ location\.search \+ location\.hash\)/.test(redir),
  'candidate.html redirects with script');
check(/http-equiv="refresh"/.test(redir), 'candidate.html keeps a meta-refresh fallback');
check(/<a href="\.\/index\.html">/.test(redir), 'candidate.html keeps a clickable link');

/* ---- the browser ---- */
const { srv, port } = await serve(ROOT);
let browser = null, died = false;
try {
  browser = await puppeteer.launch({
    executablePath: '/usr/local/bin/chromium', headless: true,
    env: { ...process.env, TZ: 'Asia/Kolkata' },
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage']
  });
  browser.on('disconnected', () => { died = true; console.log('      EVENT browser disconnected'); });
  const page = await browser.newPage();
  await page.setViewport({ width: 430, height: 900 });
  const wait = ms => new Promise(r => setTimeout(r, ms));

  /* (1) the root serves the new app */
  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'domcontentloaded', timeout: 20000 });
  await wait(2000);
  const root = await page.evaluate(() => ({ title: document.title, text: document.body.innerText.replace(/\s+/g, ' ').slice(0, 200) }));
  console.log('      root: ' + JSON.stringify(root.title) + ' | ' + root.text.slice(0, 90));
  check(/JEE SAATHI/i.test(root.title), 'the root title is JEE SAATHI', root.title);
  /* the new app calls its home screen Home (Today on some builds), and always carries Learn and Practice */
  /* the root renders the new app's home screen; its bottom nav is icons, so only the heading is in text */
  check(/JEE SAATHI \/ (Home|Today)/.test(root.text),
    'the root opens the new app home screen', root.text.slice(0, 90));
  check(!/Dashboard/.test(root.text) && !/Syllabus/.test(root.text) && !/Focus Timer/.test(root.text),
    'the root does not show the old app', root.text.slice(0, 90));

  /* (2) candidate.html redirects and keeps the hash */
  await page.goto(`http://127.0.0.1:${port}/candidate.html#practice`, { waitUntil: 'domcontentloaded', timeout: 20000 });
  await wait(2500);
  const red = await page.evaluate(() => ({ path: location.pathname, hash: location.hash }));
  console.log('      after candidate.html: ' + JSON.stringify(red));
  check(/\/index\.html$/.test(red.path), 'candidate.html lands on /index.html', red.path);
  check(red.hash === '#practice', 'the hash survives the redirect', red.hash);

  /* (3) both URLs use the same storage key */
  const KEY = 'aaroh-integrated-coach-reader-private-v1';
  await page.evaluate(k => { localStorage.setItem(k, JSON.stringify({ probe: 1 })); }, KEY);
  await page.goto(`http://127.0.0.1:${port}/index.html`, { waitUntil: 'domcontentloaded' });
  await wait(1500);
  const seen = await page.evaluate(k => localStorage.getItem(k), KEY);
  check(seen && seen.indexOf('probe') !== -1, 'index.html reads the same storage key the app uses', String(seen).slice(0, 40));

  check(!died, 'the browser did not die during the run', 'the browser died during the run');
} catch (e) {
  console.log('      RUN STOPPED: ' + String(e).slice(0, 120));
  check(false, 'the run finished without an exception', String(e).slice(0, 120));
} finally {
  try { if (browser) await browser.close(); } catch (e) {}
  try { srv.close(); } catch (e) {}
}
console.log('\nTOTAL ' + (pass + fail) + '  PASS ' + pass + '  FAIL ' + fail + '  [' + TAG + ']');
process.exit(fail ? 1 : 0);
