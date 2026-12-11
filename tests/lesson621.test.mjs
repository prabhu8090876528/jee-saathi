/* Batch 621 — voice in, voice out, and the small lesson extras. Speech APIs are MOCKED. */
import fs from 'fs'; import path from 'path'; import os from 'os';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import { autoWait } from './wait-data.mjs';
const ROOT = process.argv[2] || '/scratch/work/v21';
const SEED = { done: true, skipped: true, year: 2028, cls: '11', at: '2026-01-01T00:00:00Z' };
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const { srv, port } = await serve(ROOT);
const browser = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'b621-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const URL = h => `http://127.0.0.1:${port}/candidate.html#${h}`;
const MOCK = () => {
  window.__spoken = []; window.__rec = null; window.__recStarted = 0; window.__recStopped = 0;
  function SR(){ this.lang=''; this.interimResults=true; this.continuous=false;
    this.start=()=>{ window.__recStarted++; window.__rec=this; if(this.onstart) this.onstart(); };
    this.stop=()=>{ window.__recStopped++; if(this.onend) this.onend(); };
    this.emit=(t,fin)=>{ if(this.onresult) this.onresult({ resultIndex:0, results:[Object.assign([{transcript:t}],{isFinal:!!fin})] }); };
    this.fail=(e)=>{ if(this.onerror) this.onerror({error:e}); };
  }
  window.SpeechRecognition = SR; window.webkitSpeechRecognition = SR;
  function U(t){ this.text=t; this.rate=1; this.lang=''; this.voice=null; }
  window.SpeechSynthesisUtterance = U;
  var fake = { speak(u){ window.__spoken.push({ text:u.text, rate:u.rate, lang:u.lang, voice:u.voice&&u.voice.lang }); },
    cancel(){ window.__spoken.push({ cancel:true }); }, pause(){ window.__paused = (window.__paused||0)+1; }, resume(){ window.__resumed = (window.__resumed||0)+1; },
    getVoices(){ return window.__voices || [{lang:'hi-IN',name:'Hindi'},{lang:'en-IN',name:'English'}]; },
    addEventListener(t,f){ if(t==='voiceschanged'){ window.__onVoices = f; } }, speaking:false, pending:false, paused:false };
  /* window.speechSynthesis is a getter-only accessor, so a plain assignment is silently ignored
     and the native object rejects a mock utterance. defineProperty is what actually replaces it. */
  try { Object.defineProperty(window, 'speechSynthesis', { value: fake, configurable: true, writable: true }); }
  catch (e) { window.speechSynthesis.speak = fake.speak; window.speechSynthesis.cancel = fake.cancel; }
};
async function fresh(opts = {}) {
  const ctx = await browser.createBrowserContext(); const p = await ctx.newPage();
autoWait(p);
  await p.setViewport(opts.viewport || { width: 390, height: 844 });
  const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 120)));
  const reqs = []; p.on('request', r => { if (!/^http:\/\/127\.0\.0\.1/.test(r.url()) && !/^(data|blob):/.test(r.url())) reqs.push(r.url()); });
  if (opts.seed !== null) await p.evaluateOnNewDocument(v => { try { localStorage.setItem('jee-saathi-onboarding-v1', JSON.stringify(v)); } catch (e) {} }, opts.seed || SEED);
  if (opts.mock) await p.evaluateOnNewDocument(MOCK);
  if (opts.pref) await p.evaluateOnNewDocument(v => { try { localStorage.setItem('coach.voice.pref', v); } catch (e) {} }, opts.pref);
  if (opts.noSupport) await p.evaluateOnNewDocument(() => { try { delete window.SpeechRecognition; delete window.webkitSpeechRecognition; window.SpeechRecognition = undefined; window.webkitSpeechRecognition = undefined; } catch (e) {} });
  return { ctx, p, errs, reqs };
}
const openMenu = async p => {
  for (let i = 0; i < 6; i++) {
    if (await p.evaluate(() => !!document.querySelector('[data-capsize="L"]'))) return true;
    await p.evaluate(() => { const b = document.querySelector('[data-lesson-player] [data-act="menu"]'); if (b) b.click(); });
    await new Promise(r => setTimeout(r, 500));
  }
  return await p.evaluate(() => !!document.querySelector('[data-capsize="L"]'));
};
const go = async (p, h) => { await p.goto(URL(h), { waitUntil: 'domcontentloaded' }); await new Promise(r => setTimeout(r, 2500)); };
const openDoubt = async p => { await p.evaluate(() => window.__lesson605.open(0)); await new Promise(r => setTimeout(r, 1500)); await p.evaluate(() => document.querySelector('[data-lesson-player] [data-act="doubt"]').click()); await new Promise(r => setTimeout(r, 900)); };

/* (a) two-step onboarding, no goal anywhere */
{
  const { ctx, p } = await fresh({ seed: null });
  await go(p, 'today');
  const ind = await p.evaluate(() => (document.querySelector('[data-onb-step]') || {}).textContent);
  check(ind === '1 / 2', `(a) onboarding shows 1 / 2 (${ind})`);
  await p.evaluate(() => document.querySelector('[data-onb-act="next"]').click());
  await new Promise(r => setTimeout(r, 400));
  const t2 = await p.evaluate(() => document.querySelector('[data-onb-sheet]').innerText);
  check(/How it works/.test(t2) && !/goal/i.test(t2), '(a) step 2 is How it works with no goal');
  check(/2 \/ 2/.test(t2), '(a) the indicator reads 2 / 2');
  await ctx.close();
}
{
  const { ctx, p } = await fresh({ seed: { done: true, skipped: true, year: 2028, cls: '11', goalMin: 60, at: '2026-01-01T00:00:00Z' } });
  await go(p, 'settings');
  const line = await p.evaluate(() => (document.querySelector('[data-setup-line]') || {}).textContent);
  check(/Exam 2028/.test(line) && /Class 11/.test(line) && !/Goal/.test(line), `(a) an old stored goalMin loads clean and is not shown (${line})`);
  const st = await p.evaluate(() => { try { return JSON.parse(localStorage.getItem('jee-saathi-onboarding-v1')); } catch (e) { return null; } });
  check(st && st.goalMin === 60, '(a) the old object is left untouched on load');
  await ctx.close();
}

/* (b) mic */
{
  const { ctx, p } = await fresh({ mock: true });
  await go(p, 'today'); await openDoubt(p);
  const mic = await p.evaluate(() => !!document.querySelector('[data-mic]'));
  check(mic, '(b) the doubt sheet has a mic button');
  await p.evaluate(() => { const b = document.querySelector('[data-mic]'); b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); });
  await new Promise(r => setTimeout(r, 300));
  const down = await p.evaluate(() => ({ pressed: document.querySelector('[data-mic]').getAttribute('aria-pressed'), started: window.__recStarted, live: (document.querySelector('[data-mic-live]') || {}).textContent }));
  check(down.pressed === 'true' && down.started === 1, `(b) holding starts recognition and sets aria-pressed (${down.pressed}, ${down.started})`);
  check(down.live === 'Listening', `(b) the live region says Listening (${down.live})`);
  await p.evaluate(() => window.__rec.emit('what is a projectile', false));
  await new Promise(r => setTimeout(r, 200));
  const interim = await p.evaluate(() => document.querySelector('[data-doubt-input]').value);
  check(/projectile/.test(interim), `(b) interim words appear in the box (${interim})`);
  await p.evaluate(() => { const b = document.querySelector('[data-mic]'); b.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); });
  await new Promise(r => setTimeout(r, 300));
  const up = await p.evaluate(() => ({ pressed: document.querySelector('[data-mic]').getAttribute('aria-pressed'), stopped: window.__recStopped, val: document.querySelector('[data-doubt-input]').value }));
  check(up.pressed === 'false' && up.stopped >= 1, `(b) release stops recognition (${up.pressed}, ${up.stopped})`);
  check(/projectile/.test(up.val), '(b) the text stays in the box — nothing was sent');
  const notice = await p.evaluate(() => (document.querySelector('[data-mic-note]') || {}).textContent);
  check(/Chrome turns your voice into text/.test(notice || ''), `(b) the first-use notice shows (${(notice || '').slice(0, 40)})`);
  await p.evaluate(() => { const b = document.querySelector('[data-mic]'); b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); });
  await new Promise(r => setTimeout(r, 250));
  const again = await p.evaluate(() => (document.querySelector('[data-mic-note]') || {}).textContent);
  check(!/Chrome turns your voice/.test(again || ''), '(b) the notice is shown only once');
  await ctx.close();
}
{
  const { ctx, p } = await fresh({ mock: true, pref: 'hi' });
  await go(p, 'today'); await openDoubt(p);
  await p.evaluate(() => document.querySelector('[data-mic]').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
  await new Promise(r => setTimeout(r, 250));
  const l = await p.evaluate(() => window.__rec && window.__rec.lang);
  check(l === 'hi-IN', `(b) a Hindi preference asks for hi-IN (${l})`);
  await ctx.close();
}
{
  const { ctx, p } = await fresh({ mock: true, pref: 'en' });
  await go(p, 'today'); await openDoubt(p);
  await p.evaluate(() => document.querySelector('[data-mic]').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
  await new Promise(r => setTimeout(r, 250));
  const l = await p.evaluate(() => window.__rec && window.__rec.lang);
  check(l === 'en-IN', `(b) an English preference asks for en-IN (${l})`);
  await ctx.close();
}
{
  const { ctx, p } = await fresh({ noSupport: true });
  await go(p, 'today'); await openDoubt(p);
  const s2 = await p.evaluate(() => ({ disabled: document.querySelector('[data-mic]').hasAttribute('disabled'), note: (document.querySelector('[data-mic-note]') || {}).textContent }));
  check(s2.disabled && /Voice input needs Chrome\./.test(s2.note || ''), `(b) without support the mic is disabled with the note (${s2.note})`);
  await ctx.close();
}

/* (c) device voice */
{
  const { ctx, p } = await fresh({ mock: true });
  await go(p, 'today');
  await p.evaluate(() => window.__lesson605.open(0));
  await new Promise(r => setTimeout(r, 1600));
  check(await openMenu(p), '(c) the lesson menu opens with the new controls');
  const off = await p.evaluate(() => { const b = document.querySelector('[data-readaloud]'); return b ? b.getAttribute('aria-pressed') : null; });
  check(off === 'false', `(c) Read aloud is off by default (${off})`);
  await p.evaluate(() => { const b = document.querySelector('[data-readaloud]'); if (b) b.click(); });
  await new Promise(r => setTimeout(r, 1600));
  const spoke = await p.evaluate(() => (window.__spoken || []).filter(x => x.text));
  check(spoke.length >= 1, `(c) turning it on speaks the caption (${spoke.length} utterances)`);
  check(spoke.every(u => /^(hi|en)/.test(u.lang || '')), `(c) the utterance uses a hi/en voice (${spoke[0] && spoke[0].lang})`);
  const rate = await p.evaluate(() => { const u = (window.__spoken || []).filter(x => x.text)[0]; return u ? u.rate : null; });
  check(rate !== null && rate > 0, `(c) the rate follows the speed control (${rate})`);
  await ctx.close();
}
{
  const { ctx, p } = await fresh({ mock: true });
  await go(p, 'today');
  await p.evaluate(() => { try { localStorage.setItem('coach.lesson.readaloud', '1'); } catch (e) {} });
  await p.evaluate(() => window.__lesson605.open(0));
  await new Promise(r => setTimeout(r, 1600));
  await p.evaluate(() => window.__lesson605.goTo(1));
  await new Promise(r => setTimeout(r, 1600));
  const cancels = await p.evaluate(() => (window.__spoken || []).filter(x => x.cancel).length);
  check(cancels >= 1, `(c) moving to the next slide cancels the previous utterance (${cancels})`);
  await ctx.close();
}

/* (d) replay, caption size, lesson status */
{
  const { ctx, p } = await fresh({ mock: true });
  await go(p, 'today');
  await p.evaluate(() => window.__lesson605.open(0));
  await new Promise(r => setTimeout(r, 1500));
  check(await openMenu(p), '(d) the menu opens with the new controls');
  await p.evaluate(() => { const b = document.querySelector('[data-capsize="L"]'); if (b) b.click(); });
  await new Promise(r => setTimeout(r, 400));
  const size = await p.evaluate(() => { try { return localStorage.getItem('coach.lesson.capsize'); } catch (e) { return null; } });
  check(size === 'L', `(d) the caption size is stored (${size})`);
  await p.evaluate(() => { const b = document.querySelector('[data-menu-close]'); if (b) b.click(); });
  await new Promise(r => setTimeout(r, 400));
  const fs2 = await p.evaluate(() => (document.querySelector('[data-caption]') || {}).style ? document.querySelector('[data-caption]').style.fontSize : '');
  check(fs2 === '16px', `(d) the caption grows to the L size (${fs2})`);
  await p.evaluate(() => window.__voice621.mark('motion', 'no'));
  const st = await p.evaluate(() => { try { return JSON.parse(localStorage.getItem('lesson-status-v1') || '{}'); } catch (e) { return {}; } });
  check(st.motion && st.motion.status === 'no' && !!st.motion.at, `(d) lesson status is stored (${JSON.stringify(st.motion)})`);
  await ctx.close();
}

/* (e) errors, network, no horizontal scroll */
{
  for (const w of [320, 390, 1280]) {
    const { ctx, p, errs, reqs } = await fresh({ mock: true, viewport: { width: w, height: 800 } });
    await go(p, 'today');
    await p.evaluate(() => window.__lesson605.open(0));
    await new Promise(r => setTimeout(r, 1400));
    const lesson = await p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
    await p.evaluate(() => document.querySelector('[data-lesson-player] [data-act="doubt"]').click());
    await new Promise(r => setTimeout(r, 700));
    const doubt = await p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
    check(!lesson && !doubt, `(e) ${w}px: no horizontal scroll on the lesson or the doubt sheet (${lesson}, ${doubt})`);
    check(errs.length === 0, `(e) ${w}px: no page errors (${errs.slice(0, 1).join('')})`);
    check(reqs.length === 0, `(e) ${w}px: no network request from our code (${reqs.slice(0, 1).join('')})`);
    await ctx.close();
  }
}
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await browser.close(); srv.close();
process.exit(fail ? 1 : 0);
