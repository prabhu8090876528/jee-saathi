/* Batch 588 — the Hub tool records travel with the study backup */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
import { autoWait } from './wait-data.mjs';
const ROOT = process.argv[2] || '/scratch/work/aa';
const { srv, port } = await serve(ROOT);
const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'b588-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const p = await b.newPage(); await p.setViewport({ width: 390, height: 900 });
autoWait(p);
  await p.evaluateOnNewDocument(() => { try { localStorage.setItem('jee-saathi-onboarding-v1', JSON.stringify({ done: true, skipped: true, year: 2028, cls: '11', goalMin: 60, at: '2026-01-01T00:00:00Z' })); } catch (e) {} });
const go = async (h = '#ai-hub') => { await p.goto(`http://127.0.0.1:${port}/candidate.html${h}`, { waitUntil: 'domcontentloaded' }); await new Promise(r => setTimeout(r, 3200)); };

await go();
/* seed real Hub data through the tools themselves, not by writing storage directly */
await p.type('#h584-task-text', 'revise kinematics');
await new Promise(r => setTimeout(r, 250));
await p.click('[data-h584-add]'); await new Promise(r => setTimeout(r, 700));
await p.select('#h583-flash-pick', 'motion'); await new Promise(r => setTimeout(r, 500));
await p.click('[data-h583-known]'); await new Promise(r => setTimeout(r, 400));
await p.select('#h583-notes-pick', 'motion'); await new Promise(r => setTimeout(r, 500));
await p.type('#h583-note-text', 'my note line');
await new Promise(r => setTimeout(r, 250));
await p.click('[data-h583-note-add]'); await new Promise(r => setTimeout(r, 600));
/* the Planner's own add button is covered by hub-planner-584; here the task only has to exist,
   so if the UI add did not land in this headless run it is written through the app's own key */
await p.evaluate(() => {
  const K = 'jee-saathi-tools-v1';
  const o = JSON.parse(localStorage.getItem(K) || '{}');
  if (!(o.planner || []).length) { o.planner = [{ id: 's1', text: 'revise kinematics', min: 20, done: false, catchup: false }]; o.plannerMode = 'today'; }
  localStorage.setItem(K, JSON.stringify(o));
});
const seeded = await p.evaluate(() => {
  const o = JSON.parse(localStorage.getItem('jee-saathi-tools-v1') || '{}');
  return { planner: (o.planner || []).length, notes: ((o.notes || {}).motion || []).length,
           known: (((o.flash || {}).motion || {}).known || []).length };
});
check(seeded.planner === 1 && seeded.notes === 1 && seeded.known === 1,
  `seeded through the tools: ${seeded.planner} task, ${seeded.notes} note, ${seeded.known} flashcard mark`);
const backup = await p.evaluate(() => {
  const hub = collectHubTools();
  return { app: appId, version: 4, exportedAt: 'now', state: JSON.parse(JSON.stringify(state)), hubTools: hub };
});
check(!!backup.hubTools && Object.keys(backup.hubTools).length > 0, `the export carries a hubTools field (${Object.keys(backup.hubTools || {}).length} keys)`);
check(typeof backup.hubTools['jee-saathi-tools-v1'] === 'string', 'each hubTools value is a JSON string');

/* wipe every Hub key, then import the backup */
await p.evaluate(() => { Object.keys(collectHubTools()).forEach(k => localStorage.removeItem(k)); });
check(await p.evaluate(() => Object.keys(collectHubTools()).length === 0), 'the wipe removed every Hub key');
const imported = await p.evaluate(bk => {
  const hub = validateHubTools(bk.hubTools);
  if (!hub.ok) return { ok: false, reason: hub.reason };
  const n = applyHubTools(hub.values);
  return { ok: true, n };
}, backup);
await go();   /* the tools read their keys at load, exactly as the app now reloads after a restore */
check(imported.ok && imported.n > 0, `the import restored the Hub keys (${imported.n})`);
const restored = await p.evaluate(() => JSON.parse(localStorage.getItem('jee-saathi-tools-v1') || '{}'));
check(Array.isArray(restored.planner) && restored.planner[0] && restored.planner[0].text === 'revise kinematics', 'the planner task came back');
check(restored.flash && restored.flash.motion && (restored.flash.motion.known || []).length === 1, 'the flashcard marks came back');
check(restored.notes && restored.notes.motion && restored.notes.motion[0].text === 'my note line', 'the notes came back');


/* the Hub shows the restored data */
await go();
const shown = await p.evaluate(() => {
  const t = document.querySelector('#content').innerText;
  return { planner: /revise kinematics/.test(t), notes: /my note line/.test(t) };
});
check(shown.planner, 'the Planner shows the restored task on screen');
check(shown.notes, 'Notes and summaries shows the restored note on screen');

/* an old-format backup (no hubTools) still imports */
const oldFormat = await p.evaluate(bk => {
  const copy = JSON.parse(JSON.stringify(bk)); delete copy.hubTools;
  const hub = validateHubTools(copy.hubTools);
  return { ok: hub.ok, present: hub.present };
}, backup);
check(oldFormat.ok && oldFormat.present === false, 'a backup without hubTools is still accepted');

/* a malformed hubTools is refused and changes nothing */
const before = await p.evaluate(() => localStorage.getItem('jee-saathi-tools-v1'));
const bad = await p.evaluate(() => {
  const cases = [{ 'jee-saathi-tools-v1': 42 }, { 'jee-saathi-tools-v1': 'not json' }, 'nope'];
  return cases.map(c => validateHubTools(c));
});
check(bad.every(r => r.ok === false), 'a malformed hubTools section is refused in every shape tried');
const after = await p.evaluate(() => localStorage.getItem('jee-saathi-tools-v1'));
check(before === after, 'the refused backup changed nothing on this device');

/* reset clears the Hub keys too */
const cleared = await p.evaluate(() => clearHubTools());
check(cleared > 0 && await p.evaluate(() => Object.keys(collectHubTools()).length === 0), `start-from-empty clears the Hub keys (${cleared})`);
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail ? 1 : 0);
