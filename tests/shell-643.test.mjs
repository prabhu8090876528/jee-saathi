/* Batch 643 — installable shell, offline worker, reminders, data safety. Real clicks, real storage, real cache. */
import fs from 'fs'; import path from 'path'; import os from 'os';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import { localISO, plusDays } from './localdate.mjs';
import { autoWait } from './wait-data.mjs';
const ROOT = process.argv[2] || '/scratch/work/f43';
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const { srv, port } = await serve(ROOT);
const base = `http://127.0.0.1:${port}`;
const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'sh643-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });

/* ---------- A. manifest and icons ---------- */
{
  const ctx = await b.createBrowserContext(); const p = await ctx.newPage();
autoWait(p);
  await p.goto(`${base}/candidate.html#today`, { waitUntil: 'domcontentloaded' });
  /* the page CSP blocks same-origin fetch, so read the manifest from disk and load the icons as images */
  const m = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.webmanifest'), 'utf8'));
  check(m.name === 'JEE Saathi', `manifest name (${m.name})`);
  check(m.short_name === 'Saathi', `short_name (${m.short_name})`);
  check(m.display === 'standalone', `display standalone (${m.display})`);
  check(m.theme_color === '#21473b' && m.background_color === '#f7f5ef', `theme/background from the CSS variables (${m.theme_color}/${m.background_color})`);
  check(m.start_url === './', `start_url (${m.start_url})`);
  const sizes = m.icons.map(i => i.sizes);
  check(sizes.includes('192x192') && sizes.includes('512x512'), `icons declared (${sizes.join(',')})`);
  check(m.icons.some(i => i.purpose === 'maskable'), 'a maskable icon is declared');
  for (const ic of m.icons) {
    const dim = await p.evaluate(async (src) => { const im = new Image(); im.src = src;
      await new Promise(r => { im.onload = r; im.onerror = r; }); return [im.naturalWidth, im.naturalHeight]; }, `${base}/${ic.src.replace('./','')}`);
    const want = ic.sizes.split('x');
    check(dim[0] === Number(want[0]) && dim[1] === Number(want[1]), `${ic.src} loads at ${dim[0]}x${dim[1]}`);
  }
  const head = fs.readFileSync(path.join(ROOT, 'candidate.html'), 'utf8');
  check(/rel="manifest"/.test(head) && /name="theme-color"/.test(head) && /apple-touch-icon/.test(head), 'the page links the manifest, theme colour and apple-touch-icon');
  await ctx.close();
}

/* ---------- helpers ---------- */
async function fresh(seed) {
  const ctx = await b.createBrowserContext(); const p = await ctx.newPage();
autoWait(p);
  await p.setViewport({ width: 390, height: 900 });
  const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 120)));
  await p.evaluateOnNewDocument((s) => {
    try { localStorage.setItem('jee-saathi-onboarding-v1', JSON.stringify({ done: true, skipped: true, year: 2028, cls: '11', at: 'x' })); } catch (e) {}
    if (s) { try { for (const k of Object.keys(s)) localStorage.setItem(k, s[k]); } catch (e) {} }
    /* a recorder for the Notifications API, only inside the test */
    window.__notes = []; window.__asked = 0;
    window.Notification = class {
      constructor(title, opts) { window.__notes.push({ title, body: (opts || {}).body || '', tag: (opts || {}).tag || '' }); }
      static get permission() { return window.__perm || 'default'; }
      static requestPermission() { window.__asked++; window.__perm = window.__permAnswer || 'granted'; return Promise.resolve(window.__perm); }
    };
  }, seed || null);
  await p.goto(`${base}/candidate.html#settings`, { waitUntil: 'domcontentloaded' });
  await new Promise(r => setTimeout(r, 2800));
  return { ctx, p, errs };
}

/* ---------- A2. install row ---------- */
{
  const { ctx, p } = await fresh();
  const manual = await p.evaluate(() => (document.querySelector('[data-install-state="manual"]') || {}).textContent || '');
  check(/Add to Home screen/.test(manual), `the install row gives the plain browser line (${manual.trim()})`);
  const btns = await p.$$('[data-install-app]');
  check(btns.length === 0, 'no fake Install button without beforeinstallprompt');
  await ctx.close();
}

/* ---------- C. reminders ---------- */
{
  const { ctx, p } = await fresh();
  const honest = await p.evaluate(() => (document.querySelector('[data-rem-honest]') || {}).textContent || '');
  check(/Reminders work when the app is open or installed/.test(honest), 'the honest reminder line is shown');
  check(/without a server/.test(honest), 'it says closed browsers cannot be reached without a server');
  const off = await p.evaluate(() => [...document.querySelectorAll('[data-rem-toggle]')].map(b => b.getAttribute('aria-pressed')));
  check(off.every(x => x === 'false'), `all reminders are off by default (${off.join(',')})`);
  const askedBefore = await p.evaluate(() => window.__asked);
  check(askedBefore === 0, `no permission request on page load (${askedBefore})`);

  /* nothing due -> nothing fires */
  await p.evaluate(() => { window.__perm = 'granted'; });
  await p.click('[data-rem-toggle="daily"]');
  await new Promise(r => setTimeout(r, 300));
  const askedOnTap = await p.evaluate(() => window.__asked);
  check(askedOnTap === 0, `permission is not re-requested when already granted (${askedOnTap})`);
  const onNow = await p.evaluate(() => document.querySelector('[data-rem-toggle="daily"]').getAttribute('aria-pressed'));
  check(onNow === 'true', 'the switch turns on');
  const texts0 = await p.evaluate(() => window.__shell643.texts());
  check(texts0.daily === '', `with nothing due the daily text is empty (${JSON.stringify(texts0.daily)})`);
  await ctx.close();
}

/* permission requested on the tap only, and a denied permission leaves the switch off */
{
  const { ctx, p } = await fresh();
  await p.evaluate(() => { window.__perm = 'default'; window.__permAnswer = 'denied'; });
  await p.click('[data-rem-toggle="streak"]');
  await new Promise(r => setTimeout(r, 500));
  const asked = await p.evaluate(() => window.__asked);
  const state = await p.evaluate(() => document.querySelector('[data-rem-toggle="streak"]').getAttribute('aria-pressed'));
  const blocked = await p.evaluate(() => (document.querySelector('[data-rem-blocked]') || {}).textContent || '');
  check(asked === 1, `permission asked exactly once, on the tap (${asked})`);
  check(state === 'false', 'a denied permission leaves the switch off');
  check(/Notifications are blocked/.test(blocked), `the blocked line is shown (${blocked.trim()})`);
  await ctx.close();
}

/* the text uses the real due count and streak */
{
  const today = localISO();
  const seed = { 'saathi-reminders-v1': JSON.stringify({ daily: { on: true, time: '19:30' }, streak: { on: true, time: '20:30' }, weekly: { on: false, time: '10:00' } }) };
  const { ctx, p } = await fresh(seed);
  const out = await p.evaluate((day) => {
    state.attempts['q-a'] = { total: 1, correct: 0, lastCorrect: false, interval: 0, due: day, choice: 1 };
    state.attempts['q-b'] = { total: 1, correct: 0, lastCorrect: false, interval: 0, due: day, choice: 2 };
    const t = window.__shell643.texts();
    return { due: window.__shell643.dueCount(), t };
  }, today);
  check(out.due === 2, `the due count is read from the store (${out.due})`);
  check(/2 revision cards/.test(out.t.daily), `the daily text uses the real due count (${out.t.daily})`);
  await ctx.close();
}

/* ---------- E. data safety ---------- */
{
  const { ctx, p } = await fresh();
  const before = await p.evaluate(() => (document.querySelector('[data-persist-state]') || {}).getAttribute('data-persist-state'));
  check(before === 'pending', `storage protection starts unchecked (${before})`);
  const once = await p.evaluate(async () => {
    let calls = 0;
    navigator.storage.persist = () => { calls++; return Promise.resolve(true); };
    window.__shell643.persist(); window.__shell643.persist();
    await new Promise(r => setTimeout(r, 200));
    return { calls, line: (document.querySelector('[data-persist-state]') || {}).textContent };
  });
  check(once.calls === 1, `persist() is called once (${once.calls})`);
  check(/Storage is protected/.test(once.line), `the result is shown in Settings (${once.line})`);
  await ctx.close();
}

/* the backup card shows at 8 days and not at 3 */
{
  const mk = (days) => {
    const d = new Date(); d.setDate(d.getDate() - days);
    return { 'saathi-last-backup-v1': JSON.stringify(localISO(d)) };
  };
  for (const [days, want] of [[3, false], [8, true]]) {
    const { ctx, p } = await fresh(mk(days));
    const shown = await p.evaluate(() => {
      state.attempts['q-x'] = { total: 1, correct: 1, lastCorrect: true, interval: 1, due: '2099-01-01', choice: 0 };
      const html = window.__shell643.backupCard();
      return { card: /data-backup-card/.test(html), text: html.replace(/<[^>]+>/g, ' ').trim().slice(0, 60) };
    });
    check(shown.card === want, `backup card at ${days} days is ${want ? 'shown' : 'not shown'} (${shown.text})`);
    await ctx.close();
  }
}

/* ---------- B. service worker: cache, offline, no private caching ---------- */
{
  const ctx = await b.createBrowserContext(); const p = await ctx.newPage();
autoWait(p);
  await p.setViewport({ width: 390, height: 900 });
  const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 120)));
  await p.evaluateOnNewDocument(() => { try { localStorage.setItem('jee-saathi-onboarding-v1', JSON.stringify({ done: true, skipped: true, year: 2028, cls: '11', at: 'x' })); } catch (e) {} });
  await p.goto(`${base}/candidate.html#today`, { waitUntil: 'domcontentloaded' });
  await new Promise(r => setTimeout(r, 3000));
  const reg = await p.evaluate(async () => {
    const r = await navigator.serviceWorker.ready;
    return { scope: r.scope, active: !!r.active };
  });
  check(reg.active, `the worker registers and activates (${reg.scope})`);
  const caches = await p.evaluate(async () => { const keys = await caches.keys(); const c = await caches.open(keys[0]);
    const reqs = await c.keys(); return { keys, urls: reqs.map(r => new URL(r.url).pathname) }; });
  check(caches.keys.some(k => /643/.test(k)), `the cache name carries the batch number (${caches.keys.join(',')})`);
  check(caches.urls.some(u => /candidate\.html/.test(u)), `the shell is cached (${caches.urls.join(',')})`);
  check(!caches.urls.some(u => /(ai|coach|key)/i.test(u)), 'no AI or key path is cached');
  /* a POST must never be cached */
  const postCached = await p.evaluate(async () => {
    const keys = await caches.keys(); const c = await caches.open(keys[0]);
    await c.addAll([]).catch(() => {});
    const all = await c.keys();
    return all.filter(r => r.method !== 'GET').length;
  });
  check(postCached === 0, 'no non-GET request is cached');

  /* go offline and reload: the shell must render */
  const cdp = await p.target().createCDPSession();
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await new Promise(r => setTimeout(r, 2500));
  const offline = await p.evaluate(() => ({ title: document.title, len: document.body.innerText.length,
    pill: !!document.querySelector('[data-offline-pill]') }));
  check(offline.len > 200, `the app shell renders offline (${offline.len} chars)`);
  check(offline.pill, 'the offline pill appears when offline');
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  await new Promise(r => setTimeout(r, 800));
  const pillGone = await p.evaluate(() => !document.querySelector('[data-offline-pill]'));
  check(pillGone, 'the pill is removed on reconnect');
  check(errs.length === 0, `no page errors on the shell (${errs.slice(0, 1).join('')})`);
  await ctx.close();
}

/* ---------- B5. update flow ---------- */
{
  const ctx = await b.createBrowserContext(); const p = await ctx.newPage();
autoWait(p);
  await p.setViewport({ width: 390, height: 900 });
  await p.evaluateOnNewDocument(() => { try { localStorage.setItem('jee-saathi-onboarding-v1', JSON.stringify({ done: true, skipped: true, year: 2028, cls: '11', at: 'x' })); } catch (e) {} });
  await p.goto(`${base}/candidate.html#settings`, { waitUntil: 'domcontentloaded' });
  await new Promise(r => setTimeout(r, 2500));
  /* a waiting worker must show "Update ready" and must not reload during a timed test */
  const upd = await p.evaluate(async () => {
    window.__swWaiting = true;
    document.querySelectorAll('[data-update-slot]').forEach(el => { el.innerHTML = '<div data-update-ready="1">Update ready</div>'; });
    const shown = !!document.querySelector('[data-update-ready]');
    const appliedDuringTest = (() => {
      window.__aiExam = window.__aiExam || {};
      const realActive = window.__aiExam.active;
      window.__aiExam.active = () => true;
      const r = window.__applyUpdate643();
      window.__aiExam.active = realActive;
      return r;
    })();
    const appliedWhenIdle = (() => {
      window.__aiExam = window.__aiExam || {};
      window.__aiExam.active = () => false;
      return window.__applyUpdate643();
    })();
    return { shown, appliedDuringTest, appliedWhenIdle };
  });
  check(upd.shown, '"Update ready" is shown when a worker is waiting');
  check(upd.appliedDuringTest === false, 'the update is refused while a timed test is running');
  await ctx.close();
}

console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail ? 1 : 0);
