/* Batch AN: the vertical-circle physics, ported without change. node tests/vertical-circle-physics.test.mjs */
import fs from 'fs'; import path from 'path'; import vm from 'vm';
import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(here, '..');
const src = fs.readFileSync(path.join(ROOT, 'vertical-circle-exercise.js'), 'utf8');
const ctx = { window: { addEventListener: () => {} },
  document: { getElementById: () => null, createElement: () => ({ style: {}, setAttribute() {}, appendChild() {} }), head: { appendChild() {} }, readyState: 'complete', addEventListener: () => {} },
  requestAnimationFrame: () => 0, cancelAnimationFrame: () => {}, performance: { now: () => 0 }, location: { hash: '' }, addEventListener: () => {} };
ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(src, ctx);
const V = ctx.window.VerticalCircleExercise;
const P = V.physics;
const results = [];
const ok = (n, p, d) => { results.push({ name: n, pass: p, detail: d }); console.log(`${p ? 'PASS' : 'FAIL'}  ${n}${d ? ' :: ' + d : ''}`); };
const S = V.SQRT_GL;

/* 1. regimes at the five asked-for speeds */
{
  const cases = [[0.5, 'oscillate'], [1.2, 'oscillate'], [2.0, 'slack'], [2.24, 'complete'], [3.0, 'complete']];
  const got = cases.map(([u]) => P.regimeFor(u * S));
  ok('regime at u = 0.5, 1.2, 2.0, 2.24, 3 × √(gL)', JSON.stringify(got) === JSON.stringify(cases.map(c => c[1])),
     cases.map((c, i) => `${c[0]}→${got[i]}`).join(' '));
  ok('the boundaries are √2 and √5 in √(gL) units', Math.abs(V.X1 - Math.SQRT2) < 1e-12 && Math.abs(V.X2 - Math.sqrt(5)) < 1e-12,
     `${V.X1.toFixed(6)}, ${V.X2.toFixed(6)}`);
  ok('√(gL) = 3.162 m/s for L = 1, g = 10', Math.abs(S - Math.sqrt(10)) < 1e-12, S.toFixed(4));
}

/* 2. Round A: slack angle and speed */
{
  let s = P.initSim(V.CH_A * S); s.phase = 'taut';
  let n = 0;
  while (s.phase !== 'done' && n++ < 20000) { if (s.phase === 'taut') P.stepTaut(s, 1 / 480); else P.stepProjectile(s, 1 / 480); }
  const deg = s.theta * 180 / Math.PI;
  /* analytic: cosθ = (2gL − u²)/(3gL) = −2/3 → 131.81°, v = √(2gL/3) = 2.582 m/s */
  const wantDeg = Math.acos(-2 / 3) * 180 / Math.PI, wantV = Math.sqrt(2 * 10 / 3);
  ok('Round A ends slack', s.result === 'slack', s.result);
  ok('Round A slack angle ≈ 131.8° (within 1°)', Math.abs(deg - wantDeg) < 1, `${deg.toFixed(2)}° vs ${wantDeg.toFixed(2)}°`);
  ok('Round A slack speed ≈ 2.58 m/s (within 0.05)', Math.abs(s.slackV - wantV) < 0.05, `${s.slackV.toFixed(3)} vs ${wantV.toFixed(3)}`);
}

/* 3. Round B: turning point ≈ 74°, tension positive throughout */
{
  let s = P.initSim(V.CH_B * S); s.phase = 'taut';
  let n = 0, minT = Infinity;
  while (s.phase !== 'done' && n++ < 20000) {
    if (s.phase === 'taut') { P.stepTaut(s, 1 / 480); minT = Math.min(minT, s.tNow); } else P.stepProjectile(s, 1 / 480);
  }
  ok('Round B ends as an oscillation', s.result === 'oscillate', s.result);
  ok('Round B turning point ≈ 74° (within 1°)', Math.abs(s.turnDeg - 73.7) < 1, `${s.turnDeg.toFixed(2)}°`);
  ok('Round B tension stays positive throughout', minT > 0, `min T = ${minT.toFixed(3)} N`);
  /* analytic height check: u²/2g = 0.72 L → cosθ = 0.28 */
  const wantDeg = Math.acos(1 - (V.CH_B * V.CH_B * 10) / (2 * 10)) * 180 / Math.PI;
  ok('the turning point matches the energy result cosθ = 1 − u²/2gL', Math.abs(s.turnDeg - wantDeg) < 1, `${s.turnDeg.toFixed(2)} vs ${wantDeg.toFixed(2)}`);
}

/* 4. the tension formula and the slack condition */
{
  ok('T = m(v²/L + g cosθ) at the bottom', Math.abs(P.tension(0, 0) - 0.5 * 10) < 1e-12, P.tension(0, 0).toFixed(2));
  ok('T = 0 when v²/L = g|cosθ| above the horizontal',
     Math.abs(P.tension(Math.sqrt(10 * (2 / 3)), Math.acos(-2 / 3))) < 1e-9, P.tension(Math.sqrt(10 * 2 / 3), Math.acos(-2 / 3)).toExponential(2));
  const idle = P.initSim(2 * S);
  ok('the idle cause caption is the authored Hinglish string', P.causeFor(idle).head === 'Start: bottom' && /Neeche T sabse zyada/.test(P.causeFor(idle).body), P.causeFor(idle).head);
}

/* 5. the misconception strings only appear on a wrong prediction */
{
  ok('no misconception when the prediction is right', P.misconception('slack', 'slack', 2 * S) === null, '');
  const m = P.misconception('complete', 'slack', 2 * S);
  ok('a wrong prediction gives the authored Hinglish explanation', /^Galatfehmi:/.test(m) && /u² = 4\.0gL/.test(m), m.slice(0, 60));
}


/* 6. Batch AP: the teaching text must match the regime and the phase */
{
  const st = (u, theta, omega) => { const s = P.initSim(u * S); s.phase = 'taut'; s.theta = theta; s.omega = omega; s.px = Math.sin(theta); s.py = -Math.cos(theta); s.vNow = Math.abs(omega); s.tNow = P.tension(Math.abs(omega), theta); return s; };
  const head = (u, theta, omega) => P.causeFor(st(u, theta, omega)).head;
  ok('ascending below the horizontal says the speed is falling', head(2, 0.5, 1) === 'Why speed is falling', head(2, 0.5, 1));
  ok('ascending above the horizontal in the slack regime says T heads to 0', head(2, 2.0, 1) === 'Why T is heading to 0', head(2, 2.0, 1));
  ok('ascending above the horizontal in the complete regime does NOT claim T heads to 0',
     head(3, 2.0, 1) === 'Why T is falling but stays above 0' && !/heading to 0/.test(head(3, 2.0, 1)), head(3, 2.0, 1));
  ok('at exactly u² = 5gL the ascending text says T reaches 0 only at the top',
     head(Math.sqrt(5), 2.0, 1) === 'Why T reaches 0 only at the top', head(Math.sqrt(5), 2.0, 1));
  ok('at exactly u² = 2gL the ascending text says T falls toward 0 at the horizontal',
     head(Math.SQRT2, 2.0, 1) === 'Why T is falling toward 0', head(Math.SQRT2, 2.0, 1));
  ok('descending says the speed is rising', head(2, 2.0, -1) === 'Why speed is rising', head(2, 2.0, -1));

  const done = (u) => { let s = P.initSim(u * S); s.phase = 'taut'; let n = 0; while (s.phase !== 'done' && n++ < 40000) { if (s.phase === 'taut') P.stepTaut(s, 1 / 960); else P.stepProjectile(s, 1 / 960); } return s; };
  const aboveEdge = done(3), atEdge = done(Math.sqrt(5));
  ok('a run well above √5gL completes and says T stayed above 0',
     aboveEdge.result === 'complete' && /T har jagah 0 se upar/.test(P.causeFor(aboveEdge).body), P.causeFor(aboveEdge).body.slice(0, 40));
  ok('a run at exactly √5gL completes and says T touched 0 only at the top',
     atEdge.result === 'complete' && /theek 5gL/.test(P.causeFor(atEdge).body) && /ek pal ke liye 0/.test(P.causeFor(atEdge).body), P.causeFor(atEdge).body.slice(0, 40));
  const belowOsc = done(1.2), atOsc = done(Math.SQRT2);
  ok('a run below √2gL swings back with T above 0 throughout', belowOsc.result === 'oscillate' && /0 se upar/.test(P.causeFor(belowOsc).body), P.causeFor(belowOsc).body.slice(0, 40));
  ok('a run at exactly √2gL swings back and says T touched 0 at the horizontal',
     atOsc.result === 'oscillate' && Math.abs(atOsc.turnDeg - 90) < 0.5 && /theek 2gL/.test(P.causeFor(atOsc).body), P.causeFor(atOsc).body.slice(0, 40));

  const src = fs.readFileSync(path.join(ROOT, 'vertical-circle-exercise.js'), 'utf8');
  ok('no teaching string still claims T is never 0 or always positive',
     !/kabhi 0 nahi (hua|hota)/.test(src) && !/hamesha positive/.test(src) && !/T ≥ 0 rehta hai/.test(src), 'scanned');
  const mEdge = P.misconception('oscillate', 'complete', Math.sqrt(5) * S);
  const mHigh = P.misconception('oscillate', 'complete', 3 * S);
  ok('the "oscillate but complete" misconception states the 5gL boundary exactly',
     /theek 5gL/.test(mEdge) && /ek pal ke liye 0/.test(mEdge) && /0 se upar/.test(mHigh), mEdge.slice(0, 50));
  const mOsc = P.misconception('slack', 'oscillate', Math.SQRT2 * S);
  ok('the "slack but oscillate" misconception states the 2gL boundary exactly',
     /theek 2gL/.test(mOsc) && /ek pal ke liye 0/.test(mOsc), mOsc.slice(0, 50));
}

/* 7. the two boundary runs, measured */
{
  const run = (uMul) => { let s = P.initSim(uMul * S); s.phase = 'taut'; let n = 0, minT = Infinity, at = null; while (s.phase !== 'done' && n++ < 40000) { if (s.phase === 'taut') { P.stepTaut(s, 1 / 960); if (s.tNow < minT) { minT = s.tNow; at = s.theta * 180 / Math.PI; } } else P.stepProjectile(s, 1 / 960); } return { s, minT, at }; };
  const a = run(Math.sqrt(5)), b = run(Math.SQRT2);
  ok('u = √(5gL) completes and T touches 0 only at the top (180°)',
     a.s.result === 'complete' && a.minT <= 1e-3 && Math.abs(a.at - 180) < 0.5, `minT=${a.minT.toExponential(2)} at ${a.at.toFixed(1)}°`);
  ok('u = √(2gL) swings back from the horizontal (90°) with T = 0 only there',
     b.s.result === 'oscillate' && Math.abs(b.s.turnDeg - 90) < 0.5 && Math.abs(b.minT) <= 1e-3 && Math.abs(b.at - 90) < 0.5, `turn=${b.s.turnDeg.toFixed(1)}° minT=${b.minT.toExponential(2)} at ${b.at.toFixed(1)}°`);
}


/* 8. Batch AQ: the phase must come from the angle, not from omega */
{
  const drive = (uMul) => {
    let s = P.initSim(uMul * S); s.phase = 'taut';
    const out = { up: [], down: [], top: [], early: [], n: 0 };
    while (s.phase === 'taut' && out.n++ < 40000) {
      P.stepTaut(s, 1 / 720);
      const deg = ((s.theta * 180 / Math.PI) % 360 + 360) % 360;
      const c = P.causeFor(s);
      if (deg > 5 && deg < 85) out.early.push(c);
      else if (deg > 185 && deg < 355) out.down.push(c);
      else if (deg > 95 && deg < 175) out.up.push(c);
      else if (Math.abs(deg - 180) < 0.9) out.top.push(c);
    }
    return out;
  };
  for (const [uMul, tag] of [[2.6, '2.6'], [3.0, '3'], [Math.sqrt(5), '√5']]) {
    const r = drive(uMul);
    const badDown = r.down.filter(c => /falling/i.test(c.head) || !/badh rahi/i.test(c.body));
    ok(`u = ${tag}√(gL): coming down (θ in π–2π) never says falling and does say the speed is rising`,
       r.down.length > 10 && badDown.length === 0, `${r.down.length} samples, ${badDown.length} wrong${badDown[0] ? ' e.g. ' + badDown[0].head : ''}`);
    const badUp = r.up.filter(c => /rising/i.test(c.head));
    ok(`u = ${tag}√(gL): going up (θ in 0–π) never says rising`, r.up.length > 5 && badUp.length === 0, `${r.up.length} samples, ${badUp.length} wrong`);
    ok(`u = ${tag}√(gL): below the horizontal on the way up the speed is falling`,
       r.early.length > 3 && r.early.every(c => c.head === 'Why speed is falling'), `${r.early.length} samples, ${r.early.filter(c => c.head !== 'Why speed is falling').length} wrong`);
    ok(`u = ${tag}√(gL): at the top the caption is a top wording, not falling or rising`,
       r.top.length > 0 && r.top.every(c => /top/i.test(c.head) && !/falling|rising/i.test(c.head)), r.top[0] ? r.top[0].head : 'no sample');
  }
  /* an oscillation never passes π, so its taut phase stays ascending */
  let o = P.initSim(1.2 * S); o.phase = 'taut'; let n = 0, sawDescendingTaut = false;
  while (o.phase === 'taut' && n++ < 40000) { P.stepTaut(o, 1 / 720); if (o.phase === 'taut' && (o.omega || 0) < 0) sawDescendingTaut = true; }
  ok('an oscillating run ends at its turning point, so it has no descending taut phase', !sawDescendingTaut, `turn ${o.turnDeg ? o.turnDeg.toFixed(1) : '?'}°`);
}

const fails = results.filter(r => !r.pass);
console.log(`\nTOTAL ${results.length}  PASS ${results.length - fails.length}  FAIL ${fails.length}`);
process.exit(fails.length ? 1 : 0);
