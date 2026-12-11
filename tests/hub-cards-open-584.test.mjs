import { open, tally } from './hub-a-common.mjs';
const ROOT = process.argv[2] || '/scratch/work/w';
const t = tally(); const { p, done } = await open(ROOT);
for (const [id, tool] of [['Flashcards', 'flash'], ['Notes/Summaries', 'notes'], ['Mindmaps', 'mind'], ['Tracker360', 'track'], ['GapFinder', 'gap']]) {
  await p.goto(p.url().replace(/#.*$/, '#ai-hub'), { waitUntil: 'domcontentloaded' });
  await new Promise(r => setTimeout(r, 2600));
  await p.evaluate(id => { const c = document.querySelector('[data-hub-open="' + id + '"]'); if (c) c.click(); }, id);
  await new Promise(r => setTimeout(r, 600));
  const state = await p.evaluate(() => ({ dead: /AI is not connected\. No answer is produced/.test(document.querySelector('#content').innerText),
    tool: !!document.querySelector('[data-h583-tool],[data-h584-tool]') }));
  t.check(!state.dead, `the ${id} card does not open the dead-end screen`);
}
const code = t.end(); await done(); process.exit(code);
