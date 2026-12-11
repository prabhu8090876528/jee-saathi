/* Batch 518: the integrator must not drift from energy conservation at the app's frame cap.
 * node tests/vertical-circle-numerics.test.mjs */
import fs from 'fs'; import path from 'path'; import vm from 'vm';
import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(here, '..');
const src = fs.readFileSync(path.join(ROOT, 'vertical-circle-exercise.js'), 'utf8');
const ctx = {
  window: { addEventListener() {}, matchMedia: () => ({ matches: false }) },
  document: { getElementById: () => null, createElement: () => ({ style: {}, setAttribute() {}, appendChild() {} }), head: { appendChild() {} }, readyState: 'complete', addEventListener() {}, querySelector: () => null },
  requestAnimationFrame: () => 0, cancelAnimationFrame: () => {}, performance: { now: () => 0 }, location: { hash: '' }, addEventListener: () => {}, console
};
ctx.globalThis = ctx; vm.createContext(ctx); vm.runInContext(src, ctx);
const V = ctx.window.VerticalCircleExercise, P = V.physics;
const S = V.SQRT_GL, G = 10, L = 1, M = 0.5;

const results = [];
const ok = (n, p, d) => { results.push({ name: n, pass: p, detail: d }); console.log(`${p ? 'PASS' : 'FAIL'}  ${n}${d ? ' :: ' + d : ''}`); };

/* energy measured from the bottom of the circle; the launch energy is ½ m u² */
const E = s => 0.5 * M * Math.pow(L * s.omega, 2) + M * G * L * (1 - Math.cos(s.theta));
const vTrue = (u, th) => Math.sqrt(Math.max(0, u * u - 2 * G * L * (1 - Math.cos(th))));

function sweep(dt, jittered) {
  let drift = 0, vErr = 0, tErr = 0, worstU = {}, regimeBad = [];
  let rnd = 12345;
  const nextJitter = () => { rnd = (rnd * 1103515245 + 12345) % 2147483648; return 0.008 + (rnd / 2147483648) * 0.042; };
  for (let i = 0; i <= 42; i++) {
    const uMul = +(0.5 + i * 0.05).toFixed(2);
    const u = uMul * S;
    const s = P.initSim(u); s.phase = 'taut';
    const E0 = 0.5 * M * u * u;
    let n = 0;
    while (s.phase === 'taut' && n++ < 20000) {
      P.stepTaut(s, jittered ? nextJitter() : dt);
      if (s.phase !== 'taut') break;
      const d = Math.abs(E(s) - E0) / E0;
      if (d > drift) { drift = d; worstU.drift = uMul; }
      const vt = vTrue(u, s.theta);
      const ve = Math.abs(Math.abs(L * s.omega) - vt);
      if (ve > vErr) { vErr = ve; worstU.v = uMul; }
      const te = Math.abs(P.tension(Math.abs(L * s.omega), s.theta) - M * (vt * vt / L + G * Math.cos(s.theta)));
      if (te > tErr) { tErr = te; worstU.t = uMul; }
    }
    /* a slack run carries on as a projectile: step it to the end before reading the result */
    let m2 = 0;
    while (s.phase === 'projectile' && m2++ < 40000) P.stepProjectile(s, 1 / 240);
    /* the result must still be the energy regime */
    const want = u * u >= 5 * G * L ? 'complete' : (u * u > 2 * G * L ? 'slack' : 'oscillate');
    if (s.result !== want) regimeBad.push(`${uMul}: ${s.result} vs ${want}`);
  }
  return { drift, vErr, tErr, worstU, regimeBad };
}

/* (1) regime + (2) energy drift at the frame cap + (3) displayed speed and tension errors */
{
  const r = sweep(0.05, false);
  ok('every slider value still ends in the energy regime (0.50–2.60 step 0.05, dt = 0.05)', r.regimeBad.length === 0, r.regimeBad.slice(0, 3).join(' | ') || '43 values');
  ok('max relative energy drift in the taut phase <= 0.5% at dt = 0.05', r.drift <= 0.005, `${(r.drift * 100).toFixed(4)}% (worst u = ${r.worstU.drift})`);
  ok('displayed speed error <= 0.02 m/s at dt = 0.05', r.vErr <= 0.02, `${r.vErr.toExponential(2)} m/s (worst u = ${r.worstU.v})`);
  ok('displayed tension error <= 0.05 N at dt = 0.05', r.tErr <= 0.05, `${r.tErr.toExponential(2)} N (worst u = ${r.worstU.t})`);
}
for (const [name, dt, jit] of [['1/30', 1 / 30, false], ['1/60', 1 / 60, false], ['jittered 0.008–0.05', 0, true]]) {
  const r = sweep(dt, jit);
  ok(`dt = ${name}: regime, drift <= 0.5%, speed <= 0.02 m/s, tension <= 0.05 N`,
     r.regimeBad.length === 0 && r.drift <= 0.005 && r.vErr <= 0.02 && r.tErr <= 0.05,
     `drift ${(r.drift * 100).toFixed(4)}%, v ${r.vErr.toExponential(2)}, T ${r.tErr.toExponential(2)}`);
}

/* (4) turning angle at u = 1.0√(gL) is 60°, and the bottom speed after a completed lap equals u */
{
  const s = P.initSim(1.0 * S); s.phase = 'taut'; let n = 0;
  while (s.phase === 'taut' && n++ < 20000) P.stepTaut(s, 0.05);
  ok('u = 1.0√(gL): the turning angle is 60° within 0.5°', s.result === 'oscillate' && Math.abs(s.turnDeg - 60) <= 0.5, `${s.turnDeg.toFixed(3)}°`);

  const u = 3.0 * S;
  const c = P.initSim(u); c.phase = 'taut'; let m = 0;
  while (c.phase === 'taut' && m++ < 20000) P.stepTaut(c, 0.05);
  const vBottom = Math.abs(L * c.omega);
  ok('a completed lap at u = 3.0√(gL) ends with the bottom speed equal to u within 0.5%',
     c.result === 'complete' && Math.abs(vBottom - u) / u <= 0.005, `${vBottom.toFixed(4)} vs ${u.toFixed(4)} m/s (${(Math.abs(vBottom - u) / u * 100).toFixed(3)}%)`);
}

/* (5) performance: a full run at dt = 0.05 under 5 ms of CPU */
{
  const time = (uMul) => {
    const t0 = process.hrtime.bigint();
    const s = P.initSim(uMul * S); s.phase = 'taut'; let n = 0;
    while (s.phase === 'taut' && n++ < 20000) P.stepTaut(s, 0.05);
    return Number(process.hrtime.bigint() - t0) / 1e6;
  };
  const times = [2.0, 3.0, 1.2].map(time);
  ok('a full run at dt = 0.05 costs under 5 ms of CPU', Math.max(...times) < 5, times.map(t => t.toFixed(2) + ' ms').join(', '));
}

/* the API and the untouched pieces */
{
  ok('initSim is unchanged in shape', typeof P.initSim === 'function' && Object.keys(P.initSim(3)).sort().join(',') === 'omega,phase,px,py,tNow,tProj,theta,trail,u,vNow,vx,vy', Object.keys(P.initSim(3)).length + ' fields');
  ok('stepProjectile, regimeFor and causeFor are still exported', typeof P.stepProjectile === 'function' && typeof P.regimeFor === 'function' && typeof P.causeFor === 'function', '');
  const d = P.initSim(2 * S); d.phase = 'taut'; P.stepTaut(d, 0.05);
  ok('stepTaut still updates theta, omega, px, py, vNow and tNow', typeof d.theta === 'number' && typeof d.omega === 'number' && Math.abs(d.px) < 1.01 && Math.abs(d.py) < 1.01 && typeof d.vNow === 'number' && typeof d.tNow === 'number', '');
  ok('a zero or negative dt is ignored', (() => { const z = P.initSim(2 * S); z.phase = 'taut'; const th = z.theta; P.stepTaut(z, 0); P.stepTaut(z, -1); return z.theta === th && z.phase === 'taut'; })(), '');
}

const fails = results.filter(r => !r.pass);
console.log(`\nTOTAL ${results.length}  PASS ${results.length - fails.length}  FAIL ${fails.length}`);
process.exit(fails.length ? 1 : 0);
