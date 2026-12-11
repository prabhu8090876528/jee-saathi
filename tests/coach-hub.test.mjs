/* Batch Q contract tests. Pure JS: node tests/coach-hub.test.mjs */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';
const here = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const P = require(path.join(here, '..', 'coach-provider-prep.js'));
const H = require(path.join(here, '..', 'hub-tools-prep.js'));
const S = require(path.join(here, '..', 'screen-context-prep.js'));
const results = [];
const ok = (n, p, d) => { results.push({ name: n, pass: p, detail: d }); console.log(`${p ? 'PASS' : 'FAIL'}  ${n}${d ? ' :: ' + d : ''}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ---------------- 1. provider contract ---------------- */
{
  const p = P.createMockProvider({ scenario: 'success', delay: 10 });
  ok('a fresh mock provider reports "not connected"', p.status() === 'not connected', p.status());
  const blocked = await p.send('What is displacement?');
  ok('nothing is sent while the provider is not connected', blocked.ok === false && blocked.code === 'not-connected' && blocked.sent === false && blocked.simulated === true,
     blocked.code + ' / sent=' + blocked.sent);
  ok('the not-connected refusal carries no text', blocked.text === '', '');
}
{
  const p = P.createMockProvider({ scenario: 'success', delay: 10 });
  p.connect();
  const r = await p.send('What is displacement?');
  ok('a connected mock replies and every reply is flagged simulated',
     r.ok === true && r.simulated === true && /^\[simulated\]/.test(r.text), r.text.slice(0, 60));
  ok('the reply is clearly labelled as canned, not a model answer', /canned reply/i.test(r.text), '');
  const q = p.quota();
  ok('quota counters are labelled simulated, never a real limit', q.simulated === true && /simulated/i.test(q.label), q.used + '/' + q.limit);
  ok('the chat history keeps the student turn and the reply', p.history().length === 2 && p.history()[0].role === 'student' && p.history()[1].role === 'coach', '');
}
{
  const p = P.createMockProvider({ scenario: 'slow', delay: 300 });
  p.connect();
  let shown = '';
  const flight = p.send('Explain average velocity', { onChunk: (c, all) => { shown = all; } });
  await sleep(80);
  const stopped = p.stop();
  const out = await flight;
  ok('stop cancels the reply and keeps what was already shown',
     stopped.stopped === true && out.code === 'stopped' && out.partial === true && out.kept.length > 0 && out.kept === shown,
     'kept ' + JSON.stringify(out.kept.slice(0, 40)));
  ok('a stopped reply is still flagged simulated', out.simulated === true, '');
}
{
  const p = P.createMockProvider({ scenario: 'success', delay: 5 });
  p.connect();
  await p.send('Retry me please');
  const before = p.history().filter(h => h.role === 'student').length;
  const r = await p.retry();
  const after = p.history().filter(h => h.role === 'student').length;
  ok('retry re-sends the same question', r.ok === true && after === before + 1 && p.history().filter(h => h.role === 'student').slice(-1)[0].text === 'Retry me please',
     'student turns ' + before + ' → ' + after);
  ok('retry is counted and the counter is simulated', p.counters().retries === 1 && p.counters().simulated === true, '');
}
{
  const p = P.createMockProvider({ scenario: 'limit', delay: 5, quota: 1 });
  p.connect();
  const first = await p.send('first question');
  const second = await p.send('second question');
  ok('the free-limit reply is a plain notice', second.ok === false && second.code === 'limit' && second.notice !== false && /free limit/i.test(second.reason), second.reason.slice(0, 60));
  ok('the free-limit reply does NOT switch model', second.modelSwitched === false, '');
  ok('the free-limit reply does NOT fall back to a paid route', second.paidFallback === false && !/paid model|upgrade|subscribe/i.test(second.text), '');
  ok('the free-limit reply does NOT retry silently', second.silentRetry === false && p.counters().retries === 0, '');
  ok('the free-limit reply is flagged simulated', second.simulated === true && /\[simulated\]/.test(second.text), '');
}
{
  const p = P.createMockProvider({ scenario: 'error', delay: 5 });
  p.connect();
  const r = await p.send('anything');
  ok('an error is shown honestly with its reason', r.ok === false && r.code === 'error' && /error/i.test(r.reason) && r.simulated === true, r.reason);
}
{
  const p = P.createMockProvider({ scenario: 'timeout', delay: 5 });
  p.connect();
  const r = await p.send('anything');
  ok('a timeout is reported as a timeout', r.ok === false && r.code === 'timeout' && /timed out/i.test(r.reason), r.reason);
}
{
  const p = P.createMockProvider({ scenario: 'success', delay: 5 });
  p.connect();
  await p.send('history before switch');
  const h1 = p.history().length;
  const sw = p.switchModel('quiz');
  ok('a manual model switch keeps the chat history', sw.ok === true && sw.switched === true && p.history().length === h1 && sw.historyKept === h1,
     'history ' + h1 + ' kept');
  ok('the model list is grouped by task with All-round first and every entry free',
     p.models()[0].group === 'All-round' && p.models().every(m => m.tier === 'free' && m.simulated === true), p.models().map(m => m.group).join(', '));
  ok('an unknown model is refused', p.switchModel('paid-pro').ok === false, '');
}

/* ---------------- 2. hub registry ---------------- */
{
  const list = H.list();
  const counts = H.counts();
  ok('every tool states available or pending', list.every(t => t.status === 'available' || t.status === 'pending'), JSON.stringify(counts));
  ok('the memes tool is not present at all', !list.some(t => /meme/i.test(t.id + t.title)), '');
  ok('the quarantined lecture Catchup prototype is not wired', list.filter(t => t.status === 'available').every(t => t.id !== 'quiz-from-lecture'), '');
  const pending = list.filter(t => t.status === 'pending');
  ok('a pending tool cannot be started', pending.length > 0 && pending.every(t => H.start(t.id).ok === false && H.start(t.id).code === 'pending'), pending.map(t => t.id).join(', '));
  const available = list.filter(t => t.status === 'available');
  ok('an available tool reaches a real local route', available.every(t => H.start(t.id).ok === true && /^#/.test(H.start(t.id).route)), available.map(t => t.route).join(' '));
  ok('every available tool has a route and every pending tool has a reason',
     available.every(t => !!t.route) && pending.every(t => !!t.note), '');
  ok('no tool is called "checked" or "verified"', list.every(t => !/checked|verified/i.test(t.title + ' ' + t.note)), '');
}

/* ---------------- 3. screen context ---------------- */
{
  let hash = '#learn/motion/notes/2';
  let crop = null;
  const reader = S.createContextReader({
    getHash: () => hash,
    getCrop: () => crop,
    getOpenItem: () => ({ kind: 'section', title: 'Motion · page 3', text: 'Average velocity divides displacement by the time interval.', at: 'now' })
  });
  const ctx = reader.read();
  ok('the context describes only the open item', ctx.ok === true && ctx.includes.length === 1 && /open section only/.test(ctx.includes[0]), ctx.includes.join(', '));
  ok('the context is real local content, not flagged simulated', ctx.simulated === false && ctx.local === true && reader.preview(ctx).simulated === false, 'simulated=' + ctx.simulated);
  ok('the preview shows what would be included before anything is sent', reader.preview(ctx).lines.some(l => /What would be included/.test(l)), '');
  ok('a stale context is refused with "The screen changed"', (hash = '#practice', reader.checkStale(ctx).code === 'stale' && /The screen changed/.test(reader.checkStale(ctx).reason)), reader.checkStale(ctx).reason.slice(0, 40));
  hash = '#learn/motion/notes/2';
  ok('a fresh context passes the staleness check', reader.checkStale(ctx).ok === true, '');
  crop = { text: 'F = ma, where F is the net force', at: 'now' };
  const cropCtx = reader.read();
  ok('a cropped region becomes the context when the student crops', cropCtx.kind === 'crop' && /cropped region only/.test(cropCtx.includes[0]), cropCtx.kind);
  crop = null;
  const emptyReader = S.createContextReader({ getHash: () => '#today', getOpenItem: () => null, getCrop: () => null });
  const empty = emptyReader.read();
  ok('an empty selection returns an honest error', empty.ok === false && /Nothing is selected/.test(empty.reason), empty.reason.slice(0, 50));
  ok('an empty context cannot be previewed or sent', emptyReader.preview(empty).ok === false && emptyReader.checkStale(empty).ok === false, '');
  const noteCtx = S.createContextReader({ getHash: () => '#notebook', getOpenItem: () => ({ kind: 'note', title: 'My note', text: 'only this note' }) }).read();
  ok('the notebook is included only when a note is the open item', noteCtx.kind === 'note' && noteCtx.text === 'only this note', '');
  const otherCtx = S.createContextReader({ getHash: () => '#practice', getOpenItem: () => ({ kind: 'question', title: 'Q1', text: 'a question stem' }) }).read();
  ok('no context carries notebook or record data unless that item is selected',
     !/note|record/i.test(JSON.stringify(otherCtx.includes)) && !/notebook/i.test(otherCtx.route), otherCtx.route);
}

/* ---------------- 3b. stop/retry races and no network ---------------- */
{
  const p = P.createMockProvider({ scenario: 'slow', delay: 300, quota: 99 });
  p.connect();
  let oldChunks = 0, newChunks = 0;
  const first = p.send('old question', { onChunk: () => { oldChunks++; } });
  await sleep(60);
  const second = p.send('new question', { onChunk: () => { newChunks++; } });
  const firstOut = await first, secondOut = await second;
  ok('(a) a superseded reply never appends text after a new request starts',
     firstOut.code === 'superseded' && oldChunks <= 1 && newChunks > 0, 'old chunks ' + oldChunks + ', new chunks ' + newChunks);
  ok('(a2) the superseded reply reports that nothing from it was shown', firstOut.text === '' && firstOut.superseded === true, firstOut.reason);
  ok('(c) two quick sends do not interleave: the later reply is the one shown', secondOut.ok === true && /new question/.test(secondOut.text), secondOut.text.slice(0, 40));
}
{
  const p = P.createMockProvider({ scenario: 'slow', delay: 260, quota: 99 });
  p.connect();
  const flight = p.send('first', {});
  await sleep(70);
  p.stop();
  const stopped = await flight;
  const kept = stopped.kept;
  const fresh = await p.send('second', {});
  ok('(b) stop then a new send keeps the old partial separate from the new reply',
     stopped.code === 'stopped' && stopped.partial === true && kept.length > 0 &&
     fresh.ok === true && fresh.partial === false && fresh.text !== kept &&
     p.history().filter(h => h.role === 'coach').length === 2,
     'kept ' + kept.length + ' chars; new reply ' + (fresh.text ? 'complete' : 'empty'));
}
{
  const p = P.createMockProvider({ scenario: 'error', delay: 5, quota: 99 });
  p.connect();
  const err = await p.send('retry this');
  const before = p.counters().retries;
  await p.retry();
  ok('(d) retry after an error re-sends the same question exactly once, with no silent retry',
     err.code === 'error' && p.counters().retries === before + 1 && p.history().filter(h => h.role === 'student').slice(-1)[0].text === 'retry this',
     'retries ' + before + ' → ' + p.counters().retries);
}
{
  const p = P.createMockProvider({ scenario: 'slow', delay: 300, quota: 99 });
  p.connect();
  const flight = p.send('question under a switch', {});
  await sleep(50);
  const histBefore = p.history().length;
  const sw = p.switchModel('quiz');
  const out = await flight;
  ok('(e) switching model while a reply runs does not change that reply and keeps history',
     sw.ok === true && out.ok === true && p.history().length === histBefore + 1 && p.currentModel() === 'quiz',
     'history ' + histBefore + ' → ' + p.history().length);
}
{
  const saved = { fetch: globalThis.fetch, xhr: globalThis.XMLHttpRequest, ws: globalThis.WebSocket };
  let touched = [];
  globalThis.fetch = () => { touched.push('fetch'); throw Error('network blocked in test'); };
  globalThis.XMLHttpRequest = function () { touched.push('xhr'); throw Error('network blocked in test'); };
  globalThis.WebSocket = function () { touched.push('ws'); throw Error('network blocked in test'); };
  try { Object.defineProperty(globalThis.navigator, 'sendBeacon', { value: () => { touched.push('beacon'); throw Error('blocked'); }, configurable: true }); } catch (e) {}
  const p = P.createMockProvider({ scenario: 'success', delay: 5, quota: 99 });
  p.connect();
  const r = await p.send('does this touch the network?');
  ok('(f) the module never touches fetch, XMLHttpRequest, WebSocket or sendBeacon',
     touched.length === 0 && r.ok === true, touched.join(',') || 'none touched');
  globalThis.fetch = saved.fetch; globalThis.XMLHttpRequest = saved.xhr; globalThis.WebSocket = saved.ws;
}
{
  const p = P.createMockProvider({ scenario: 'success', delay: 5, quota: 2 });
  p.connect();
  await p.send('one'); await p.send('two'); const third = await p.send('three');
  ok('the counter stops at its limit in the success scenario too', third.code === 'limit' && p.quota().used === 2 && p.quota().simulated === true,
     third.code + ' at ' + p.quota().used + '/' + p.quota().limit);
}

/* ---------------- 4. isolation ---------------- */
{
  const app = path.join(here, '..');
  const shipped = fs.readdirSync(app).filter(f => !/^coach-provider-prep|^hub-tools-prep|^screen-context-prep|^coach-hub-prep|^tests$|^shots$|^HASHES|^REPORT|^delta-/.test(f));
  const wired = shipped.filter(f => { try { return /coach-provider-prep|hub-tools-prep|screen-context-prep/.test(fs.readFileSync(path.join(app, f), 'utf8')); } catch (e) { return false; } });
  ok('no shipped file references the new prototype modules', wired.length === 0, wired.slice(0, 3).join(', ') || 'none');
}

const fails = results.filter(r => !r.pass);
console.log(`\nTOTAL ${results.length}  PASS ${results.length - fails.length}  FAIL ${fails.length}`);
fs.writeFileSync(path.join(here, 'results-coach-hub.json'), JSON.stringify({ results }, null, 2));
process.exit(fails.length ? 1 : 0);
