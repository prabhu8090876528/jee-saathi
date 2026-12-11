/* Batch 532 — build pack-extension-forces-records.json: the 23 drafted questions in the
 * pack-content question-record shape (sourceSHA256, level, conditions, stemHi, optionsHi,
 * clues, solution, tags, difficultyReason, originId).
 * node tests/build-records-532.mjs
 *
 * The shape is copied from the app's own records, and the app's gate fixes two things this file
 * must respect: clues must be EXACTLY two tiers per language, and sourceSHA256 must equal
 * sha256(JSON.stringify(questionArray)). A third "near-answer" tier is drafted separately under
 * "threeTierDraft" because the current gate and quiz screen only show two.
 */
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = process.env.P532_ROOT || path.join(here, '..');
const draft = JSON.parse(fs.readFileSync(path.join(ROOT, 'pack-extension-forces.json'), 'utf8'));

const sha = s => crypto.createHash('sha256').update(s, 'utf8').digest('hex');

/* per-question teaching text, in the order the questions appear in the draft */
const T = [
  /* 1 */ { tag: 'Momentum conservation', level: 'foundation',
    stemHi: 'Ek 4 kg trolley 3 m/s se right ja rahi hai aur 2 kg trolley rest me hai. Takkar ke baad dono chipak jaati hain. Right positive hai. Common velocity kya hogi?',
    c1: 'Total momentum before equals total momentum after.', c1hi: 'Takkar se pehle ka total momentum, takkar ke baad ke total momentum ke barabar hota hai.',
    c2: 'The two trolleys stick, so the mass afterwards is 4 + 2 = 6 kg.', c2hi: 'Dono trolley chipak gayi, to baad me total mass 4 + 2 = 6 kg hai.',
    c3: 'Divide the momentum before by the combined mass.', c3hi: 'Pehle ka momentum combined mass se divide karo.',
    solHi: 'p = 4×3 = 12 kg·m/s right. Chipakne ke baad mass 6 kg, to v = 12/6 = 2 m/s right.' },
  /* 2 */ { tag: 'Momentum conservation', level: 'foundation',
    stemHi: 'Ek 5 kg ki gun se 0.02 kg ki bullet 500 m/s se right nikalti hai. Gun ka recoil speed kya hoga?',
    c1: 'Before firing both are at rest, so total momentum is zero.', c1hi: 'Firing se pehle dono rest me hain, to total momentum zero hai.',
    c2: 'The bullet carries 0.02 × 500 = 10 kg·m/s to the right.', c2hi: 'Bullet 0.02 × 500 = 10 kg·m/s right le jaati hai.',
    c3: 'The gun must carry the same 10 kg·m/s the other way.', c3hi: 'Gun ko wahi 10 kg·m/s ulti taraf le jana hoga.',
    solHi: 'Bullet: 0.02×500 = 10 kg·m/s right. Gun: 5v = −10, to v = −2 m/s, yaani 2 m/s left.' },
  /* 3 */ { tag: 'Momentum conservation', level: 'application',
    stemHi: '3 kg body 4 m/s se right ja rahi hai aur 1 kg body 4 m/s se left. Takkar ke baad dono chipak jaati hain. Right positive hai. Common velocity?',
    c1: 'Give the leftward momentum a minus sign.', c1hi: 'Left wale momentum ko minus sign do.',
    c2: '3×4 = +12 and 1×(−4) = −4, so the total is +8 kg·m/s.', c2hi: '3×4 = +12 aur 1×(−4) = −4, to total +8 kg·m/s hai.',
    c3: 'Total mass after sticking is 4 kg.', c3hi: 'Chipakne ke baad total mass 4 kg hai.',
    solHi: 'p = 3×4 + 1×(−4) = 12 − 4 = 8 kg·m/s. Total mass 4 kg, to v = 8/4 = 2 m/s right.' },
  /* 4 */ { tag: 'Equilibrium', level: 'foundation',
    stemHi: 'Ek point par 6 N east aur 8 N north lag rahe hain. Equilibrium ke liye teesra force kis magnitude ka chahiye?',
    c1: 'The third force must cancel the resultant of the first two.', c1hi: 'Teesra force pehle do ke resultant ko cancel karega.',
    c2: 'The two given forces are perpendicular, so combine them with Pythagoras.', c2hi: 'Dono diye gaye force perpendicular hain, inhe Pythagoras se jodo.',
    c3: '√(36 + 64) = 10 N.', c3hi: '√(36 + 64) = 10 N.',
    solHi: 'Resultant = √(6² + 8²) = 10 N. Equilibrium ke liye iske opposite 10 N chahiye.' },
  /* 5 */ { tag: 'Equilibrium', level: 'application',
    stemHi: 'Ek 24 N ka weight do identical strings par latka hai, har string vertical se 37° par hai (cos 37° = 0.8). Har string me tension kitna hai?',
    c1: 'The two vertical components together carry the weight.', c1hi: 'Dono ke vertical component milkar weight sambhalte hain.',
    c2: 'Each vertical component is T cos 37°, and there are two of them.', c2hi: 'Har vertical component T cos 37° hai, aur aise do hain.',
    c3: '2T × 0.8 = 24, so T = 24/1.6.', c3hi: '2T × 0.8 = 24, to T = 24/1.6.',
    solHi: '2T cos 37° = 24, to 2T×0.8 = 24 aur T = 15 N.' },
  /* 6 */ { tag: 'Equilibrium', level: 'foundation',
    stemHi: 'Ek particle par +x disha me 3 N aur +y disha me 4 N lag rahe hain. Equilibrium ke liye teesre force ka magnitude?',
    c1: 'Combine the two given forces first.', c1hi: 'Pehle dono diye gaye force ko jodo.',
    c2: 'They are at right angles, so use Pythagoras.', c2hi: 'Dono right angle par hain, to Pythagoras lagao.',
    c3: '√(9 + 16) = 5 N.', c3hi: '√(9 + 16) = 5 N.',
    solHi: 'Resultant = √(3² + 4²) = 5 N; balancing force 5 N iske opposite hoga.' },
  /* 7 */ { tag: 'Tension', level: 'application',
    stemHi: 'Ek smooth table par 4 kg aur 6 kg block light string se jude hain. 20 N se 6 kg block ko kheencha jata hai. Tension kitna hai?',
    c1: 'First find the common acceleration of the pair.', c1hi: 'Pehle dono ki common acceleration nikaalo.',
    c2: 'a = 20/(4+6) = 2 m/s².', c2hi: 'a = 20/(4+6) = 2 m/s².',
    c3: 'The 4 kg block is pulled only by the string.', c3hi: '4 kg block ko sirf string kheenchti hai.',
    solHi: 'a = 20/(4+6) = 2 m/s². 4 kg block par sirf string lagti hai, to T = 4×2 = 8 N.' },
  /* 8 */ { tag: 'Tension', level: 'application',
    stemHi: 'Wahi block wahi table, lekin ab 20 N se 4 kg block kheencha jata hai. Tension kitna hoga?',
    c1: 'The acceleration is the same; the trailing body has changed.', c1hi: 'Acceleration wahi hai; trailing body badal gayi hai.',
    c2: 'a is still 2 m/s².', c2hi: 'a abhi bhi 2 m/s² hai.',
    c3: 'Now the 6 kg block is the trailing body.', c3hi: 'Ab 6 kg block trailing body hai.',
    solHi: 'a = 2 m/s². Ab 6 kg block trailing hai, to T = 6×2 = 12 N.' },
  /* 9 */ { tag: 'Pulley', level: 'application',
    stemHi: '6 kg aur 4 kg light frictionless pulley par latke hain. g = 10 m/s² ke saath acceleration kitna hoga?',
    c1: 'Write one equation for each mass and add them.', c1hi: 'Har mass ke liye ek equation likho aur dono jodo.',
    c2: '6×10 − T = 6a and T − 4×10 = 4a.', c2hi: '6×10 − T = 6a aur T − 4×10 = 4a.',
    c3: 'Adding gives 20 = 10a.', c3hi: 'Jodne par 20 = 10a milta hai.',
    solHi: '6×10 − T = 6a aur T − 4×10 = 4a. Jodne par: 20 = 10a, to a = 2 m/s².' },
  /* 10 */ { tag: 'Pulley', level: 'application',
    stemHi: 'Usi pulley par 6 kg aur 4 kg hain (g = 10 m/s²). String me tension kitna hai?',
    c1: 'Use either equation with a = 2 m/s².', c1hi: 'Koi bhi equation lo, a = 2 m/s² rakho.',
    c2: 'From the 4 kg side, T = 4×10 + 4×2.', c2hi: '4 kg wali side se, T = 4×10 + 4×2.',
    c3: 'The 6 kg side must give the same value.', c3hi: '6 kg wali side se bhi wahi value aani chahiye.',
    solHi: 'T = 4×10 + 4×2 = 48 N, aur 6 kg side se bhi: 60 − 6×2 = 48 N.' },
  /* 11 */ { tag: 'Pulley', level: 'application',
    stemHi: '3 kg aur 2 kg light string se light frictionless pulley par latke hain, g = 10 m/s². Tension kitna hai?',
    c1: 'Find a first, then use one mass.', c1hi: 'Pehle a nikaalo, phir ek mass use karo.',
    c2: 'a = (3−2)×10/5 = 2 m/s².', c2hi: 'a = (3−2)×10/5 = 2 m/s².',
    c3: 'From the 2 kg side, T = 2×10 + 2×2.', c3hi: '2 kg wali side se, T = 2×10 + 2×2.',
    solHi: 'a = (3−2)×10/5 = 2 m/s². T = 2×10 + 2×2 = 24 N.' },
  /* 12 */ { tag: 'Incline', level: 'foundation',
    stemHi: '2 kg block smooth 37° incline par hai (sin 37° = 0.6, cos 37° = 0.8), g = 10. Normal force kitna hai?',
    c1: 'The normal force balances the component of weight into the surface.', c1hi: 'Normal force weight ke us component ko balance karta hai jo surface me andar jaata hai.',
    c2: 'That component is mg cos 37°.', c2hi: 'Woh component mg cos 37° hai.',
    c3: '2 × 10 × 0.8.', c3hi: '2 × 10 × 0.8.',
    solHi: 'N = mg cos 37° = 2×10×0.8 = 16 N.' },
  /* 13 */ { tag: 'Incline', level: 'application',
    stemHi: 'Ek block 37° incline par neeche slide kar raha hai, μk = 0.5, g = 10 m/s² (sin 37° = 0.6, cos 37° = 0.8). Slope ke along acceleration?',
    c1: 'Kinetic friction acts up the slope while the block slides down.', c1hi: 'Block neeche slide karta hai, to kinetic friction slope ke upar lagta hai.',
    c2: 'Along the slope: mg sin θ − μk mg cos θ = ma.', c2hi: 'Slope ke along: mg sin θ − μk mg cos θ = ma.',
    c3: 'a = 10(0.6 − 0.5×0.8).', c3hi: 'a = 10(0.6 − 0.5×0.8).',
    solHi: 'a = g(sin 37° − μk cos 37°) = 10(0.6 − 0.5×0.8) = 10×0.2 = 2 m/s².' },
  /* 14 */ { tag: 'Incline', level: 'application',
    stemHi: 'Ek rough incline par block 37° par slide hona shuru karta hai (tan 37° = 0.75). Static friction ka coefficient kitna hai?',
    c1: 'At the angle of repose the friction is at its limiting value.', c1hi: 'Angle of repose par friction apni limiting value par hota hai.',
    c2: 'At the limit mg sin θ = μs mg cos θ.', c2hi: 'Limit par mg sin θ = μs mg cos θ.',
    c3: 'So μs = tan θ.', c3hi: 'To μs = tan θ.',
    solHi: 'Limiting equilibrium par mg sin θ = μs mg cos θ, to μs = tan θ = 0.75.' },
  /* 15 */ { tag: 'Rolling friction', level: 'foundation',
    stemHi: 'Same normal force ke liye kaunsa friction sabse kam hai?',
    c1: 'Think about whether the surfaces slide past each other.', c1hi: 'Socho ki surfaces ek doosre par slide karte hain ya nahi.',
    c2: 'Rolling does not slide the contact; sliding friction does.', c2hi: 'Rolling me contact slide nahi hota; sliding friction me hota hai.',
    c3: 'NCERT 4.9.1: rolling friction is much smaller than sliding friction.', c3hi: 'NCERT 4.9.1: rolling friction sliding friction se bahut kam hota hai.',
    solHi: 'Rolling friction same normal force par sliding friction se bahut kam hota hai, kyunki contact slide nahi karta.' },
  /* 16 */ { tag: 'Rolling friction', level: 'foundation',
    stemHi: 'Same normal force par rolling friction sliding friction se kam kyun hota hai?',
    c1: 'Sliding involves relative motion of the surfaces; rolling does not.', c1hi: 'Sliding me surfaces ka relative motion hota hai; rolling me nahi.',
    c2: 'The energy lost in rolling goes into deformation.', c2hi: 'Rolling me energy deformation me jaati hai.',
    c3: 'NCERT 4.9.1 describes rolling friction this way.', c3hi: 'NCERT 4.9.1 rolling friction ko aise describe karta hai.',
    solHi: 'Rolling me contact point slide nahi karta; energy zyadatar deformation me khota hai, isliye rolling friction bahut kam hai.' },
  /* 17 */ { tag: 'Circular motion', level: 'foundation',
    stemHi: 'Ek 2 kg body 4 m ke circle me constant 6 m/s se ghoom rahi hai. Us par net force kitna hai?',
    c1: 'The net force is the centripetal force, directed to the centre.', c1hi: 'Net force centripetal force hai, centre ki taraf.',
    c2: 'F = m v²/r.', c2hi: 'F = m v²/r.',
    c3: '2 × 36 / 4.', c3hi: '2 × 36 / 4.',
    solHi: 'F = m v²/r = 2×36/4 = 18 N, centre ki taraf.' },
  /* 18 */ { tag: 'Circular motion', level: 'application',
    stemHi: 'Ek car 20 m radius ke level circular road par ghoomti hai, μs = 0.5, g = 10 m/s². Skid na karte hue maximum speed?',
    c1: 'On a level road friction supplies m v²/r.', c1hi: 'Level road par friction m v²/r deta hai.',
    c2: 'm v²/r ≤ μs mg.', c2hi: 'm v²/r ≤ μs mg.',
    c3: 'So v ≤ √(μs r g).', c3hi: 'To v ≤ √(μs r g).',
    solHi: 'm v²/r ≤ μs mg se v ≤ √(0.5×20×10) = √100 = 10 m/s.' },
  /* 19 */ { tag: 'Circular motion', level: 'application',
    stemHi: '120 m ka curve tan θ = 0.75 par banked hai, g = 10 m/s², friction ki zarurat nahi. Design speed kitni hai?',
    c1: 'With no friction the normal force alone supplies the inward force.', c1hi: 'Friction ke bina sirf normal force andar ki force deta hai.',
    c2: 'That gives v = √(r g tan θ).', c2hi: 'Isse v = √(r g tan θ) milta hai.',
    c3: '120 × 10 × 0.75 = 900.', c3hi: '120 × 10 × 0.75 = 900.',
    solHi: 'v = √(r g tan θ) = √(120×10×0.75) = √900 = 30 m/s.' },
  /* 20 */ { tag: 'Circular motion', level: 'application',
    stemHi: '20 m ka curve tan θ = 0.75 par banked hai aur μs = 0.5, g = 10 m/s². Skid na karte hue maximum speed?',
    c1: 'Use the banked-road expression with friction.', c1hi: 'Friction wala banked-road expression use karo.',
    c2: 'v ≤ √( r g (μs + tan θ)/(1 − μs tan θ) ).', c2hi: 'v ≤ √( r g (μs + tan θ)/(1 − μs tan θ) ).',
    c3: 'μs + tan θ = 1.25 and 1 − μs tan θ = 0.625.', c3hi: 'μs + tan θ = 1.25 aur 1 − μs tan θ = 0.625.',
    solHi: 'v ≤ √(r g (μs + tan θ)/(1 − μs tan θ)) = √(20×10×1.25/0.625) = √400 = 20 m/s.' },
  /* 21 */ { tag: 'Lift', level: 'foundation',
    stemHi: 'Ek 50 kg passenger lift me scale par khada hai, lift 2 m/s² se upar accelerate kar rahi hai. g = 10 m/s². Scale kya padhega?',
    c1: 'Upward acceleration means the floor pushes harder than the weight.', c1hi: 'Upar ki acceleration ka matlab floor weight se zyada push karta hai.',
    c2: 'N − mg = ma.', c2hi: 'N − mg = ma.',
    c3: 'N = m(g + a) = 50(10 + 2).', c3hi: 'N = m(g + a) = 50(10 + 2).',
    solHi: 'N − mg = ma, to N = 50(10 + 2) = 600 N.' },
  /* 22 */ { tag: 'Lift', level: 'foundation',
    stemHi: 'Wahi 50 kg passenger, lift 2 m/s² se neeche accelerate kar rahi hai, g = 10 m/s². Scale kya padhega?',
    c1: 'Downward acceleration reduces the push from the floor.', c1hi: 'Neeche ki acceleration floor ke push ko kam karti hai.',
    c2: 'Now N = m(g − a).', c2hi: 'Ab N = m(g − a).',
    c3: '50(10 − 2).', c3hi: '50(10 − 2).',
    solHi: 'N = m(g − a) = 50(10 − 2) = 400 N.' },
  /* 23 */ { tag: 'Lift', level: 'application',
    stemHi: 'Lift ki cable toot jaati hai aur lift free fall karti hai. Air resistance ignore karke, passenger ke neeche scale kya padhega?',
    c1: 'Both the passenger and the lift accelerate at g.', c1hi: 'Passenger aur lift dono g se accelerate karte hain.',
    c2: 'With a = g, N = m(g − g).', c2hi: 'a = g rakhne par N = m(g − g).',
    c3: 'The scale reads zero.', c3hi: 'Scale zero padhega.',
    solHi: 'a = g neeche aur air resistance ignore, to N = m(g − g) = 0 N: apparent weightlessness.' }
];

const all = [];
draft.topics.forEach(t => t.questions.forEach(q => all.push({ topic: t.id, q })));
if (all.length !== T.length) throw new Error('text table has ' + T.length + ' entries for ' + all.length + ' questions');

const questions = {};
const threeTier = {};
all.forEach((x, i) => {
  const id = 'forcelaw-' + String(i + 1).padStart(2, '0');
  const t = T[i];
  const q = x.q;
  questions[id] = {
    sourceSHA256: sha(JSON.stringify(q)),
    level: t.level,
    conditions: { en: [q[0]], hi: [t.stemHi] },
    stemHi: t.stemHi,
    optionsHi: q[1].slice(),
    clues: { en: [t.c1, t.c2], hi: [t.c1hi, t.c2hi] },
    solution: { en: q[4], hi: t.solHi },
    tags: [t.tag],
    difficultyReason: 'Original text-defined question. Not exam-calibrated.',
    originId: id
  };
  threeTier[id] = { en: [t.c1, t.c2, t.c3], hi: [t.c1hi, t.c2hi, t.c3hi] };
});

const out = {
  schemaVersion: 2,
  status: 'DRAFT — records for review only. Not loaded by the app; no pack, pin or screen uses this file.',
  packId: 'forcelaw',
  chapterId: 'phy-11-04-ext',
  source: 'original, private, authored 30 Nov by the Instinct agent for this draft; no human teacher, no independent reviewer yet',
  shapeNote: 'Same record shape as candidate.html pack-content: sourceSHA256, level, conditions{en,hi}, stemHi, optionsHi, clues{en,hi}, solution{en,hi}, tags, difficultyReason, originId.',
  cluesNote: 'The app gate requires exactly TWO clue tiers per language (clues[l].length !== 2 is refused), so clues carries two. A third near-answer tier is drafted in threeTierDraft for review and cannot be stored until the gate and the quiz screen change.',
  sourceShaNote: 'sourceSHA256 = sha256(JSON.stringify(questionArray)), the rule the app checks (c.sourceSHA256 !== sha(JSON.stringify(q))). Computed from the drafted [stem, options, key, hint, solution] array; it changes if any word of that array changes.',
  questions,
  threeTierDraft: threeTier
};

fs.writeFileSync(path.join(ROOT, 'pack-extension-forces-records.json'), JSON.stringify(out, null, 1));
console.log('records written: ' + Object.keys(questions).length);
console.log('levels used: ' + JSON.stringify([...new Set(Object.values(questions).map(r => r.level))]));
console.log('clue tiers per record: ' + [...new Set(Object.values(questions).map(r => r.clues.en.length))].join(','));
console.log('solution languages: ' + [...new Set(Object.values(questions).map(r => Object.keys(r.solution).join('+')))]);

/* the app's own record check, applied to each drafted record */
const LEVELS = ['foundation', 'application', 'within-topic connections', 'optional within-topic stretch'];
let bad = 0;
Object.entries(questions).forEach(([id, c]) => {
  const q = all[Number(id.slice(-2)) - 1].q;
  if (c.sourceSHA256 !== sha(JSON.stringify(q))) { console.log('BAD sha ' + id); bad++; }
  if (!LEVELS.includes(c.level)) { console.log('BAD level ' + id); bad++; }
  if (typeof c.stemHi !== 'string' || !c.stemHi) { console.log('BAD stemHi ' + id); bad++; }
  if (!Array.isArray(c.optionsHi) || c.optionsHi.length !== q[1].length) { console.log('BAD optionsHi ' + id); bad++; }
  for (const l of ['en', 'hi']) {
    if (!Array.isArray(c.conditions[l]) || !c.conditions[l].length) { console.log('BAD conditions ' + l + ' ' + id); bad++; }
    if (!Array.isArray(c.clues[l]) || c.clues[l].length !== 2) { console.log('BAD clues ' + l + ' ' + id); bad++; }
    if (typeof c.solution[l] !== 'string' || !c.solution[l]) { console.log('BAD solution ' + l + ' ' + id); bad++; }
  }
});
console.log('records failing the app gate checks: ' + bad);
