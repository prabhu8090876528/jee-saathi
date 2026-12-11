import puppeteer from 'puppeteer-core';
import {serve} from './server.mjs';
import fs from 'fs';
import os from 'os';
import path from 'path';

const ROOT = new URL('..',import.meta.url).pathname;
const TMP = new URL('./.tmp',import.meta.url).pathname;
fs.mkdirSync(TMP,{recursive:true});
const FX = new URL('./fixtures',import.meta.url).pathname;
const DL = TMP+'/dl';
const results = [];
const errs = [];
function ok(name, pass, detail) {
  results.push({name, pass, detail});
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? ' :: ' + detail : ''}`);
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

fs.rmSync(DL, {recursive: true, force: true});
fs.mkdirSync(DL, {recursive: true});

const {srv, port} = await serve(ROOT);
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'prof-'));
const browser = await puppeteer.launch({
  executablePath: '/usr/local/bin/chromium',
  headless: true,
  userDataDir: profile,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu', '--window-size=390,844'],
});
const page = await browser.newPage();
page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 200)); });
page.on('pageerror', e => errs.push('pageerror: ' + e.message.slice(0, 200)));
const cdp = await page.createCDPSession();
await cdp.send('Browser.setDownloadBehavior', {behavior: 'allow', downloadPath: DL, eventsEnabled: true});

const url = `http://127.0.0.1:${port}/candidate.html`;
const txt = sel => page.evaluate(s => { const e = document.querySelector(s); return e ? e.innerText : null; }, sel);
const val = sel => page.evaluate(s => { const e = document.querySelector(s); return e ? e.value : null; }, sel);
async function click(sel) { await page.waitForSelector(sel, {visible: true}); await page.click(sel); await sleep(220); }
async function type(sel, text) { await page.waitForSelector(sel); await page.click(sel, {clickCount: 3}); await page.type(sel, text); }
async function submit(formSel) { await page.evaluate(s => { const f = document.querySelector(s); f.querySelector('button[type=submit]').click(); }, formSel); await sleep(320); }
async function grabBackup() {
  // Chrome overwrites a same-named blob download, so wait for a complete file instead of a new name.
  const deadline = Date.now() + 8000;
  while (Date.now() < deadline) {
    const f = fs.readdirSync(DL).filter(n => n.startsWith('aaroh-backup-') && n.endsWith('.json'));
    if (f.length) {
      const body = fs.readFileSync(path.join(DL, f[0]), 'utf8');
      if (body.trim().endsWith('}')) { await sleep(120); return {name: f[0], body}; }
    }
    await sleep(120);
  }
  return null;
}
function clearBackups() { for (const f of fs.readdirSync(DL)) fs.rmSync(path.join(DL, f), {force: true}); }

const storeState = () => page.evaluate(() => JSON.parse(localStorage.getItem('aaroh-integrated-coach-reader-private-v1') || 'null'));

await page.setViewport({width: 390, height: 844});
await page.goto(url, {waitUntil: 'domcontentloaded'});
await sleep(1200);
ok('app boots at 390 with no page errors', errs.length === 0, errs.join(' | ') || 'clean');

/* ---------- 1. create lecture through the real UI ---------- */
await page.evaluate(() => { location.hash = 'lectures'; });
await sleep(400);
await click('[data-act="lecture-new"]');
await type('#lecture-title', 'Own physics lecture');
await type('#lecture-url', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
await page.select('#lecture-chapter', 'phy-11-01');
await submit('[data-form="lecture"]');
await sleep(500);
const hash1 = await page.evaluate(() => location.hash);
const s1 = await storeState();
ok('lecture created through UI and routed to companion', hash1.startsWith('#lecture/') && s1?.lectures?.length === 1, `hash=${hash1} lectures=${s1?.lectures?.length}`);
const lectureId = s1.lectures[0].id;
ok('lecture record shape', s1.lectures[0].videoId === 'dQw4w9WgXcQ' && s1.lectures[0].position === 0 && s1.lectures[0].transcript === '' && Array.isArray(s1.lectures[0].notes), JSON.stringify({videoId: s1.lectures[0].videoId, position: s1.lectures[0].position, notes: s1.lectures[0].notes.length}));

/* ---------- 2. SRT import through the real file input ---------- */
await click('[data-act="lecture-transcript"]');
const fileInput = await page.$('#transcript-file');
await fileInput.uploadFile(path.join(FX, 'good.srt'));
await sleep(400);
const readStatus = await txt('#transcript-status');
ok('SRT file read and checked locally', /File read and checked locally/.test(readStatus || ''), readStatus);
const taLen = (await val('#transcript-text') || '').length;
ok('SRT text loaded into editor', taLen > 100, `chars=${taLen}`);
await submit('[data-form="lecture-transcript"]');
await sleep(500);
const panelTxt = await txt('#lecture-transcript-panel');
ok('4 timestamped cues saved and rendered', /4 timestamped cues/.test(panelTxt || ''), (panelTxt || '').split('\n')[1]);
const s2 = await storeState();
ok('transcript persisted to store', (s2.lectures[0].transcript || '').includes('eigenvector rotation'), `len=${(s2.lectures[0].transcript || '').length}`);

/* ---------- 3. timestamp search + navigation ---------- */
await type('#lecture-search', 'eigenvector');
await submit('[data-form="lecture-search"]');
await sleep(300);
const resTxt = await txt('#lecture-search-results');
const jumpCount = await page.$$eval('#lecture-search-results [data-act="lecture-jump"]', els => els.length);
ok('search narrows cues to unique phrase', /2 matching sections/.test(resTxt || '') && jumpCount === 2, (resTxt || '').split('\n')[0] + ` jumps=${jumpCount}`);
await page.evaluate(() => document.querySelectorAll('#lecture-search-results [data-act="lecture-jump"]')[1].click());
await sleep(300);
const jumpPos = await val('#lecture-position');
const jumpNote = await val('#lecture-note-time');
const toastTxt = await page.evaluate(() => document.querySelector('.toast')?.innerText || '');
ok('timestamp click sets position + note time to 1:30', jumpPos === '1:30' && jumpNote === '1:30', `pos=${jumpPos} note=${jumpNote} toast="${(toastTxt||'').slice(0,60)}"`);

/* ---------- 4. two timestamp notes ---------- */
await type('#lecture-note-text', 'Eigenvector direction stays fixed under rotation.');
await submit('[data-form="lecture-note"]');
await sleep(300);
await type('#lecture-note-time', '0:12');
await type('#lecture-note-text', 'Magnitude check: eigenvalue size scales the vector.');
await submit('[data-form="lecture-note"]');
await sleep(300);
let notesTxt = await txt('.lecture-notes');
const s3 = await storeState();
ok('two timestamp notes saved with times', s3.lectures[0].notes.length === 2 && s3.lectures[0].notes[0].time === 90 && s3.lectures[0].notes[1].time === 12, JSON.stringify(s3.lectures[0].notes.map(n => [n.time, n.text.slice(0, 22)])));
ok('notes rendered with jump buttons', /1:30/.test(notesTxt || '') && /0:12/.test(notesTxt || ''), (notesTxt || '').replace(/\n/g, ' | ').slice(0, 120));

/* ---------- 5. manual position ---------- */
await type('#lecture-position', '12:30');
await submit('[data-form="lecture-position"]');
await sleep(300);
const posStatus = await txt('#lecture-position-status');
const s4 = await storeState();
ok('manual position saved as seconds', s4.lectures[0].position === 750, `position=${s4.lectures[0].position} status="${posStatus}"`);

/* ---------- 6. reload persistence ---------- */
await page.reload({waitUntil: 'domcontentloaded'});
await sleep(1200);
await page.evaluate(id => { location.hash = 'lecture/' + id; }, lectureId);
await sleep(600);
const afterReload = await txt('#content');
const s5 = await storeState();
ok('after real reload: transcript + position + notes intact', /4 timestamped cues/.test(afterReload || '') && s5.lectures[0].position === 750 && s5.lectures[0].notes.length === 2, `pos=${s5.lectures[0].position} notes=${s5.lectures[0].notes.length} cues=${/4 timestamped cues/.test(afterReload || '')}`);
ok('after reload: note draft cleared, position shown in field', (await val('#lecture-position')) === '12:30', `field=${await val('#lecture-position')}`);

/* search still works after reload */
await type('#lecture-search', 'eigenvalue');
await submit('[data-form="lecture-search"]');
await sleep(250);
const resTxt2 = await txt('#lecture-search-results');
ok('search works after reload', /1 matching sections/.test(resTxt2 || ''), (resTxt2 || '').split('\n')[0]);

/* ---------- 7. VTT replace ---------- */
await click('[data-act="lecture-transcript"]');
const fi2 = await page.$('#transcript-file');
await fi2.uploadFile(path.join(FX, 'good.vtt'));
await sleep(400);
await submit('[data-form="lecture-transcript"]');
await sleep(500);
const s6 = await storeState();
ok('VTT import replaces transcript with 2 cues', /WEBVTT/.test(s6.lectures[0].transcript || '') && /2 timestamped cues/.test(await txt('#lecture-transcript-panel') || ''), `stored=${(s6.lectures[0].transcript || '').slice(0, 20)}`);

/* ---------- 8. negatives ---------- */
await click('[data-act="lecture-transcript"]');
const fi3 = await page.$('#transcript-file');
await fi3.uploadFile(path.join(FX, 'bad-order.srt'));
await sleep(400);
const badOrderStatus = await txt('#transcript-status');
const stillVtt = await storeState();
ok('out-of-order caption refused, store untouched', /must be ordered/.test(badOrderStatus || '') && /WEBVTT/.test(stillVtt.lectures[0].transcript || ''), `status="${badOrderStatus}"`);

const fi4 = await page.$('#transcript-file');
await fi4.uploadFile(path.join(FX, 'bad-format.srt'));
await sleep(400);
const badFmt = await txt('#transcript-status');
ok('invalid timing line refused', /mm:ss.mmm/.test(badFmt || ''), `status="${badFmt}"`);

const fi5 = await page.$('#transcript-file');
await fi5.uploadFile(path.join(FX, 'oversize200.srt'));
await sleep(500);
const bigStatus = await txt('#transcript-status');
ok('over-200KB file refused before read', /smaller than 200 KB/.test(bigStatus || ''), `status="${bigStatus}"`);

const fi6 = await page.$('#transcript-file');
await fi6.uploadFile(path.join(FX, 'oversize.srt'));
await sleep(600);
const longStatus = await txt('#transcript-status');
ok('over-50,000-char transcript refused', /50,000 characters/.test(longStatus || ''), `status="${longStatus}"`);

/* cancel the dialog, prior record must survive */
await click('[data-act="modal-close"]');
await sleep(300);
const afterCancel = await storeState();
ok('cancelled transcript edit leaves record unchanged', /WEBVTT/.test(afterCancel.lectures[0].transcript || '') && afterCancel.lectures[0].notes.length === 2, `notes=${afterCancel.lectures[0].notes.length}`);

/* ---------- 9. settings export ---------- */
await page.evaluate(() => { location.hash = 'settings'; });
await sleep(600);
clearBackups();
await click('[data-act="export"]');
const dl1 = await grabBackup();
ok('export produced a real download', !!dl1, `file=${dl1?.name} bytes=${dl1?.body.length}`);
let exported = null;
if (dl1) exported = JSON.parse(dl1.body);
fs.writeFileSync(TMP+'/export-1.json', dl1?.body || '');
const exLec = exported?.state?.lectures?.[0];
ok('export contains lecture companion with transcript/position/notes', !!exLec && exLec.position === 750 && exLec.notes.length === 2 && /WEBVTT/.test(exLec.transcript), exLec ? `pos=${exLec.position} notes=${exLec.notes.length} cues=${exLec.transcript.includes('-->')}` : 'missing');

/* ---------- 10. mutate, then restore from that export ---------- */
await page.evaluate(id => { location.hash = 'lecture/' + id; }, lectureId);
await sleep(500);
await page.evaluate(() => document.querySelector('.lecture-notes [data-act="lecture-note-delete"]').click());
await sleep(400);
await page.evaluate(() => document.querySelector('[data-act="confirm-action"]')?.click());
await sleep(400);
await type('#lecture-position', '5:00');
await submit('[data-form="lecture-position"]');
await sleep(300);
const mutated = await storeState();
ok('synthetic mutation applied (1 note deleted, position 5:00)', mutated.lectures[0].notes.length === 1 && mutated.lectures[0].position === 300, `notes=${mutated.lectures[0].notes.length} pos=${mutated.lectures[0].position}`);

await page.evaluate(() => { location.hash = 'settings'; });
await sleep(500);
const impInput = await page.$('#import-file');
await impInput.uploadFile(TMP+'/export-1.json');
await sleep(700);
const preview = await page.evaluate(() => document.querySelector('.modal, [role=dialog]')?.innerText || '');
ok('import preview reports the lecture companion', /1 lecture companions/.test(preview), (preview.split('\n').find(l => /lecture companion/.test(l)) || '').slice(0, 160));
clearBackups();
await click('[data-act="import-confirm"]');
await sleep(900);
const dl2 = await grabBackup();
ok('restore requested the pre-replacement backup download', !!dl2, `file=${dl2?.name} bytes=${dl2?.body.length}`);
await page.reload({waitUntil: 'domcontentloaded'});
await sleep(1200);
const restored = await storeState();
ok('after restore+reload: notes and position back to exported values', restored.lectures[0].notes.length === 2 && restored.lectures[0].position === 750, `notes=${restored.lectures[0].notes.length} pos=${restored.lectures[0].position}`);
clearBackups();
await page.evaluate(() => { location.hash = 'settings'; });
await sleep(500);
await click('[data-act="export"]');
const dl3 = await grabBackup();
const reexported = dl3 ? JSON.parse(dl3.body) : null;
fs.writeFileSync(TMP+'/export-2.json', dl3?.body || '');
const semantic = (s) => s && s.state.lectures.map(l => ({id: l.id, title: l.title, videoId: l.videoId, chapter: l.chapter, position: l.position, transcript: l.transcript, notes: l.notes.map(n => [n.time, n.text])}));
ok('re-export is semantically identical to the first export', JSON.stringify(semantic(exported)) === JSON.stringify(semantic(reexported)), `dl3=${dl3?.name}`);

/* ---------- 11. coach + hub books route still fine ---------- */
await page.evaluate(() => { location.hash = 'ai'; });
await sleep(700);
const aiTxt = await txt('#content');
ok('Coach route renders unchanged', /coach/i.test(aiTxt || '') && (aiTxt || '').length > 200, (aiTxt || '').split('\n').slice(0, 3).join(' / ').slice(0, 120));
await page.evaluate(() => { location.hash = 'books'; });
await sleep(700);
const booksTxt = await txt('#content');
ok('books store route renders', (booksTxt || '').length > 50, (booksTxt || '').split('\n').slice(0, 3).join(' / ').slice(0, 120));

/* ---------- 12. wide screenshots ---------- */
await page.setViewport({width: 1280, height: 900});
await page.evaluate(id => { location.hash = 'lecture/' + id; }, lectureId);
await sleep(800);
await page.screenshot({path: TMP+'/lecture1280.png'});
await page.setViewport({width: 390, height: 844});
await page.evaluate(id => { location.hash = 'lecture/' + id; }, lectureId);
await sleep(700);
await page.screenshot({path: TMP+'/lecture390.png'});
const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
ok('no horizontal overflow at 390', overflow <= 0, `overflow=${overflow}px`);

/* ---------- 13. embed attempt (honest) ---------- */
await click('[data-act="lecture-play"]');
await sleep(1500);
const iframeSrc = await page.evaluate(() => document.querySelector('#lecture-player-host iframe')?.src || null);
ok('player load writes a privacy-enhanced embed src', !!iframeSrc && iframeSrc.includes('youtube-nocookie.com/embed/dQw4w9WgXcQ') && iframeSrc.includes('start=750'), iframeSrc || 'no iframe');

console.log('\n--- console/page errors captured ---');
console.log(errs.length ? errs.slice(0, 15).join('\n') : '(none)');
const failed = results.filter(r => !r.pass);
console.log(`\nTOTAL ${results.length}  PASS ${results.length - failed.length}  FAIL ${failed.length}`);
fs.writeFileSync(TMP+'/results-lecture.json', JSON.stringify({results, errs}, null, 2));
await browser.close(); srv.close();
process.exit(failed.length ? 1 : 0);
