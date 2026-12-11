import { open, tally } from './hub-a-common.mjs';
const ROOT = process.argv[2] || '/scratch/work/w';
const t = tally(); const { p, done } = await open(ROOT);
const o = await p.evaluate(() => {
  const t = document.querySelector('#content').innerText;
  const cards = [...document.querySelectorAll('[data-hub-open]')];
  const badge = id => { const c = cards.find(x => x.getAttribute('data-hub-open') === id); return c ? c.innerText : ''; };
  return { needs: (t.match(/Needs AI/g) || []).length, retained: (t.match(/Retained task/g) || []).length,
    voice: badge('VoiceTutor'), visual: badge('VisualExplanations'), sim: badge('Simulations'), lecture: badge('LectureCompanion'),
    flash: badge('Flashcards'), gap: badge('GapFinder') };
});
t.check(o.retained === 0, 'no card still says "Retained task"');
t.check(/Needs AI/.test(o.voice), 'Voice tutor carries "Needs AI"');
t.check(/Needs AI/.test(o.visual), 'Visual explanations carries "Needs AI"');
t.check(/Needs AI/.test(o.sim), 'Simulations carries "Needs AI"');
t.check(/Needs AI/.test(o.lecture), 'Lecture companion carries "Needs AI"');
t.check(/Works without AI/.test(o.flash), 'Flashcards is labelled as working without AI');
t.check(/Works without AI/.test(o.gap), 'Gap finder is labelled as working without AI');
t.check(o.needs >= 5, `the AI-dependent cards show the badge (${o.needs} occurrences)`);
const code = t.end(); await done(); process.exit(code);
