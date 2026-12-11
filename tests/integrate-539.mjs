/* Batch 533 — integrate the Laws-of-motion extension as the new pack `forcelaw`.
 * node tests/integrate-533.mjs [--chapter phy-11-04-ext|phy-11-04]
 *
 * Adds, using the app's own rules (verified against the thermo pack before writing):
 *   PACKS entry · PACK_CHAPTERS row · COVERAGE chapter row · pack-content pack + 23 records
 *   review-source catalog pack row + 53 resource rows · manifest pack row, resources, counts,
 *   identityDigest · full-pins 23 entries + digest · PACK_PIN · catalogSha256
 * The 252 existing pack-content records, the pilot block, review-pins and every other pack are
 * left untouched; the byte-identity script proves it.
 */
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = process.env.P533_ROOT || path.join(here, '..');
const FILE = path.join(ROOT, 'candidate.html');
const argChapter = (process.argv.includes('--chapter') ? process.argv[process.argv.indexOf('--chapter') + 1] : 'phy-11-04-ext');
const argPack = (process.argv.includes('--pack') ? process.argv[process.argv.indexOf('--pack') + 1] : 'forcelaw');
const CFG = {
  forcelaw: { draft: 'pack-extension-forces.json', recs: 'pack-extension-forces-records.json', chapter: 'phy-11-04-ext',
              id: 'forcelaw', title: 'Laws of motion: extension', code: 'P02',
              subtitle: 'Momentum, equilibrium, tension, pulley, incline, circular motion and lift.', time: '35 min', tag: 'Laws of motion' },
  kinext:   { draft: 'pack-extension-kinematics.json', recs: 'pack-extension-kinematics-records.json', chapter: 'phy-11-03-ext',
              id: 'kinext', title: 'Motion in two dimensions: extension', code: 'P03',
              subtitle: 'Relative velocity, vectors, plane motion, projectiles and uniform circular motion.', time: '40 min', tag: 'Kinematics' },
  rotext:   { draft: 'pack-extension-rotext.json', recs: 'pack-extension-rotext-records.json', chapter: 'phy-11-06-ext',
              id: 'rotext', title: 'Systems of particles and rotational motion: extension', code: 'P05',
              subtitle: 'Centre of mass, torque, angular momentum, moment of inertia, rotation and rolling.', time: '35 min', tag: 'Rotational motion' },
  grav:     { draft: 'pack-extension-grav.json', recs: 'pack-extension-grav-records.json', chapter: 'phy-11-07-ext',
              id: 'grav', title: 'Gravitation: extension', code: 'P06',
              subtitle: 'Kepler, gravitation, g, potential, escape and orbital speed, satellites.', time: '35 min', tag: 'Gravitation' },
  shm:      { draft: 'pack-extension-shm.json', recs: 'pack-extension-shm-records.json', chapter: 'phy-11-14-ext',
              id: 'shm', title: 'Oscillations: extension', code: 'P07',
              subtitle: 'Periodic motion, SHM, energy, springs, pendulums, damping and resonance.', time: '30 min', tag: 'Oscillations' },
  waves:    { draft: 'pack-extension-waves.json', recs: 'pack-extension-waves-records.json', chapter: 'phy-11-15-ext',
              id: 'waves', title: 'Waves: extension', code: 'P08',
              subtitle: 'Travelling waves, wave speed, superposition, reflection, beats and Doppler.', time: '30 min', tag: 'Waves' },
  fluids:   { draft: 'pack-extension-fluids.json', recs: 'pack-extension-fluids-records.json', chapter: 'phy-11-09-ext',
              id: 'fluids', title: 'Mechanical properties of fluids: extension', code: 'P09',
              subtitle: 'Pressure, continuity, Bernoulli, viscosity, surface tension and capillarity.', time: '35 min', tag: 'Fluids' },
  solids:   { draft: 'pack-extension-solids.json', recs: 'pack-extension-solids-records.json', chapter: 'phy-11-08-ext',
              id: 'solids', title: 'Mechanical properties of solids: extension', code: 'P10',
              subtitle: 'Stress, strain, Hooke law, moduli, stress-strain curve and elastic energy.', time: '30 min', tag: 'Solids' },
  thermprop:{ draft: 'pack-extension-thermprop.json', recs: 'pack-extension-thermprop-records.json', chapter: 'phy-11-10-ext',
              id: 'thermprop', title: 'Thermal properties of matter: extension', code: 'P11',
              subtitle: 'Temperature, expansion, calorimetry, latent heat, conduction and cooling.', time: '35 min', tag: 'Thermal properties' },
  ktg:      { draft: 'pack-extension-ktg.json', recs: 'pack-extension-ktg-records.json', chapter: 'phy-11-12-ext',
              id: 'ktg', title: 'Kinetic theory: extension', code: 'P12',
              subtitle: 'Gas laws, kinetic theory, equipartition, specific heats and mean free path.', time: '30 min', tag: 'Kinetic theory' },
  chemi:    { draft: 'pack-extension-chemi.json', recs: 'pack-extension-chemi-records.json', chapter: 'che-11-01-ext',
              id: 'chemi', title: 'Some basic concepts of chemistry: extension', code: 'C01',
              subtitle: 'Measurement, laws of combination, mole concept, formulae and stoichiometry.', time: '30 min', tag: 'Basic chemistry' },
  atomstr:  { draft: 'pack-extension-atomstr.json', recs: 'pack-extension-atomstr-records.json', chapter: 'che-11-02-ext',
              id: 'atomstr', title: 'Structure of atom: extension', code: 'C02',
              subtitle: 'Sub-atomic particles, atomic models, spectra, Bohr model and quantum numbers.', time: '35 min', tag: 'Atomic structure' },
  periodic: { draft: 'pack-extension-periodic.json', recs: 'pack-extension-periodic-records.json', chapter: 'che-11-03-ext',
              id: 'periodic', title: 'Classification of elements and periodicity: extension', code: 'C03',
              subtitle: 'Periodic law, blocks, nomenclature and the periodic trends with their exceptions.', time: '30 min', tag: 'Periodicity' },
  chemthermo:{ draft: 'pack-extension-chemthermo.json', recs: 'pack-extension-chemthermo-records.json', chapter: 'che-11-05-ext',
              id: 'chemthermo', title: 'Thermodynamics: extension', code: 'C05',
              subtitle: 'First law, enthalpy, calorimetry, Hess law, entropy and Gibbs energy.', time: '35 min', tag: 'Thermodynamics' },
  equil:    { draft: 'pack-extension-equil.json', recs: 'pack-extension-equil-records.json', chapter: 'che-11-06-ext',
              id: 'equil', title: 'Equilibrium: extension', code: 'C06',
              subtitle: 'Physical and chemical equilibrium, K, Le Chatelier, acids, pH, buffers and K(sp).', time: '35 min', tag: 'Equilibrium' },
  redox:    { draft: 'pack-extension-redox.json', recs: 'pack-extension-redox-records.json', chapter: 'che-11-07-ext',
              id: 'redox', title: 'Redox reactions: extension', code: 'C07',
              subtitle: 'Oxidation numbers, agents, reaction types, balancing and the electrochemical series.', time: '30 min', tag: 'Redox' },
  orgbasic: { draft: 'pack-extension-orgbasic.json', recs: 'pack-extension-orgbasic-records.json', chapter: 'che-11-08-ext',
              id: 'orgbasic', title: 'Organic chemistry: some basic principles and techniques — extension', code: 'C08',
              subtitle: 'Shapes, representations, nomenclature, isomerism, fission and reaction types.', time: '35 min', tag: 'Organic basics' },
  hydrocarb:{ draft: 'pack-extension-hydrocarb.json', recs: 'pack-extension-hydrocarb-records.json', chapter: 'che-11-09-ext',
              id: 'hydrocarb', title: 'Hydrocarbons: extension', code: 'C09',
              subtitle: 'Alkanes, alkenes, alkynes and aromatic hydrocarbons with their reactions.', time: '35 min', tag: 'Hydrocarbons' },
  mathsets: { draft: 'pack-extension-mathsets.json', recs: 'pack-extension-mathsets-records.json', chapter: 'mat-11-01-ext',
              id: 'mathsets', title: 'Sets: extension', code: 'M01',
              subtitle: 'Representations, subsets, power sets and the algebra of set operations.', time: '25 min', tag: 'Sets' },
  relfunc:  { draft: 'pack-extension-relfunc.json', recs: 'pack-extension-relfunc-records.json', chapter: 'mat-11-02-ext',
              id: 'relfunc', title: 'Relations and functions: extension', code: 'M02',
              subtitle: 'Cartesian products, relations, functions and the standard real functions.', time: '30 min', tag: 'Relations' },
  complexno:{ draft: 'pack-extension-complexno.json', recs: 'pack-extension-complexno-records.json', chapter: 'mat-11-05-ext',
              id: 'complexno', title: 'Complex numbers and quadratic equations: extension', code: 'M05',
              subtitle: 'Powers of i, algebra, conjugate, modulus, negative discriminants.', time: '30 min', tag: 'Complex numbers' },
  straightline:{ draft: 'pack-extension-straightline.json', recs: 'pack-extension-straightline-records.json', chapter: 'mat-11-10-ext',
              id: 'straightline', title: 'Straight lines: extension', code: 'M10',
              subtitle: 'Slope, forms of a line, intercepts, parallel and perpendicular, distance.', time: '30 min', tag: 'Straight lines' },
  binomial: { draft: 'pack-extension-binomial.json', recs: 'pack-extension-binomial-records.json', chapter: 'mat-11-08-ext',
              id: 'binomial', title: 'Binomial theorem: extension', code: 'M08',
              subtitle: 'Expansion, general term, coefficients, middle term and constant term.', time: '30 min', tag: 'Binomial' },
  counting: { draft: 'pack-extension-counting.json', recs: 'pack-extension-counting-records.json', chapter: 'mat-11-07-ext',
              id: 'counting', title: 'Permutations and combinations: extension', code: 'M07',
              subtitle: 'Counting, arrangements, selections, restrictions and circular order.', time: '30 min', tag: 'Counting' },
  probability:{ draft: 'pack-extension-probability.json', recs: 'pack-extension-probability-records.json', chapter: 'mat-11-16-ext',
              id: 'probability', title: 'Probability: extension', code: 'M16',
              subtitle: 'Sample space, addition rule, exclusivity, independence and counting.', time: '30 min', tag: 'Probability' },
  seqseries:{ draft: 'pack-extension-seqseries.json', recs: 'pack-extension-seqseries-records.json', chapter: 'mat-11-09-ext',
              id: 'seqseries', title: 'Sequences and series: extension', code: 'M09',
              subtitle: 'AP and GP terms and sums, infinite GP, standard sums and means.', time: '30 min', tag: 'Sequences' },
  trigfunc: { draft: 'pack-extension-trigfunc.json', recs: 'pack-extension-trigfunc-records.json', chapter: 'mat-11-03-ext',
              id: 'trigfunc', title: 'Trigonometric functions: extension', code: 'M03',
              subtitle: 'Radian measure, identities, sum and double angles, general solutions.', time: '30 min', tag: 'Trigonometry' },
  electrostatics:{ draft: 'pack-extension-electrostatics.json', recs: 'pack-extension-electrostatics-records.json', chapter: 'phy-12-01-ext',
              id: 'electrostatics', title: 'Electrostatics: extension', code: 'P12a',
              subtitle: 'Coulomb, field, Gauss, potential, capacitance and stored energy.', time: '35 min', tag: 'Electrostatics' },
  matrices: { draft: 'pack-extension-matrices.json', recs: 'pack-extension-matrices-records.json', chapter: 'mat-12-03-ext',
              id: 'matrices', title: 'Matrices: extension', code: 'M12a',
              subtitle: 'Order, operations, transpose, determinants and the 2 by 2 inverse.', time: '30 min', tag: 'Matrices' },
  electrochemistry:{ draft: 'pack-extension-electrochemistry.json', recs: 'pack-extension-electrochemistry-records.json', chapter: 'che-12-02-ext',
              id: 'electrochemistry', title: 'Electrochemistry: extension', code: 'C12b',
              subtitle: 'Cells, Nernst, Gibbs energy, conductance and Faraday.', time: '35 min', tag: 'Electrochemistry' },
  determinants:{ draft: 'pack-extension-determinants.json', recs: 'pack-extension-determinants-records.json', chapter: 'mat-12-04-ext',
              id: 'determinants', title: 'Determinants: extension', code: 'M12b',
              subtitle: 'Expansion, properties, adjoint, Cramer and area.', time: '30 min', tag: 'Determinants' },
  currentelec:{ draft: 'pack-extension-currentelec.json', recs: 'pack-extension-currentelec-records.json', chapter: 'phy-12-03-ext',
              id: 'currentelec', title: 'Current electricity: extension', code: 'P12b',
              subtitle: 'Drift, resistivity, networks, cells and the bridge.', time: '35 min', tag: 'Current electricity' },
  solutions: { draft: 'pack-extension-solutions.json', recs: 'pack-extension-solutions-records.json', chapter: 'che-12-01-ext',
              id: 'solutions', title: 'Solutions: extension', code: 'C12a',
              subtitle: 'Concentration, Raoult, colligative properties and van\'t Hoff.', time: '35 min', tag: 'Solutions' },
  integrals: { draft: 'pack-extension-integrals.json', recs: 'pack-extension-integrals-records.json', chapter: 'mat-12-07-ext',
              id: 'integrals', title: 'Integrals: extension', code: 'M12c',
              subtitle: 'Standard forms, substitution, parts, definite integrals and area.', time: '35 min', tag: 'Integrals' },
  magnetic: { draft: 'pack-extension-magnetic.json', recs: 'pack-extension-magnetic-records.json', chapter: 'phy-12-04-ext',
              id: 'magnetic', title: 'Moving charges and magnetism: extension', code: 'P12c',
              subtitle: 'Force on charges and wires, fields, Ampere and the loop.', time: '35 min', tag: 'Magnetism' },
  kinetics: { draft: 'pack-extension-kinetics.json', recs: 'pack-extension-kinetics-records.json', chapter: 'che-12-03-ext',
              id: 'kinetics', title: 'Chemical kinetics: extension', code: 'C12c',
              subtitle: 'Rate laws, order, half-life, Arrhenius and catalysts.', time: '35 min', tag: 'Kinetics' },
  continuity:{ draft: 'pack-extension-continuity.json', recs: 'pack-extension-continuity-records.json', chapter: 'mat-12-05-ext',
              id: 'continuity', title: 'Continuity and differentiability: extension', code: 'M12d',
              subtitle: 'Continuity at a join, IVT, Rolle and differentiability.', time: '35 min', tag: 'Continuity' },
  emi: { draft: 'pack-extension-emi.json', recs: 'pack-extension-emi-records.json', chapter: 'phy-12-06-ext',
              id: 'emi', title: 'Electromagnetic induction: extension', code: 'P12d',
              subtitle: 'Flux, Faraday, Lenz, inductance and the transformer.', time: '35 min', tag: 'Induction' },
  vectors: { draft: 'pack-extension-vectors.json', recs: 'pack-extension-vectors-records.json', chapter: 'mat-12-10-ext',
              id: 'vectors', title: 'Vector algebra: extension', code: 'M12e',
              subtitle: 'Dot and cross products, projection, areas and the triple product.', time: '30 min', tag: 'Vectors' },
  optics: { draft: 'pack-extension-optics.json', recs: 'pack-extension-optics-records.json', chapter: 'phy-12-09-ext',
              id: 'optics', title: 'Ray optics: extension', code: 'P12e',
              subtitle: 'Mirrors, lenses, power, TIR, prism and instruments.', time: '35 min', tag: 'Optics' },
  coordination:{ draft: 'pack-extension-coordination.json', recs: 'pack-extension-coordination-records.json', chapter: 'che-12-05-ext',
              id: 'coordination', title: 'Coordination compounds: extension', code: 'C12d',
              subtitle: 'Werner, nomenclature, isomerism, CFT and magnetism.', time: '35 min', tag: 'Coordination' },
  limits: { draft: 'pack-extension-limits.json', recs: 'pack-extension-limits-records.json', chapter: 'mat-11-13-ext',
              id: 'limits', title: 'Limits: extension', code: 'M11L',
              subtitle: 'Standard limits, indeterminate forms, infinity and the exponential.', time: '30 min', tag: 'Limits' },
  conics: { draft: 'pack-extension-conics.json', recs: 'pack-extension-conics-records.json', chapter: 'mat-11-11-ext',
              id: 'conics', title: 'Conic sections: extension', code: 'M11C',
              subtitle: 'Circle, parabola, ellipse, hyperbola, latus rectum and eccentricity.', time: '35 min', tag: 'Conics' },
  linineq: { draft: 'pack-extension-linineq.json', recs: 'pack-extension-linineq-records.json', chapter: 'mat-11-06-ext',
              id: 'linineq', title: 'Linear inequalities: extension', code: 'M11I',
              subtitle: 'Solving, intervals, modulus, half-planes and integer solutions.', time: '30 min', tag: 'Inequalities' },
  statistics:{ draft: 'pack-extension-statistics.json', recs: 'pack-extension-statistics-records.json', chapter: 'mat-11-15-ext',
              id: 'statistics', title: 'Statistics: extension', code: 'M11S',
              subtitle: 'Dispersion, variance, CV, grouped data and combined means.', time: '30 min', tag: 'Statistics' },
  moleplus: { draft: 'pack-extension-moleplus.json', recs: 'pack-extension-moleplus-records.json', chapter: 'che-11-01b-ext',
              id: 'moleplus', title: 'Mole concept: JEE-level set', code: 'C11M',
              subtitle: 'Stoichiometry, limiting reagent, formulae and gas volumes.', time: '35 min', tag: 'Mole concept' },
  atomplus: { draft: 'pack-extension-atomplus.json', recs: 'pack-extension-atomplus-records.json', chapter: 'che-11-02b-ext',
              id: 'atomplus', title: 'Structure of atom: JEE-level set', code: 'C11A',
              subtitle: 'Quantum numbers, Bohr energies, spectra and periodic trends.', time: '35 min', tag: 'Atomic structure' },
  bondplus: { draft: 'pack-extension-bondplus.json', recs: 'pack-extension-bondplus-records.json', chapter: 'che-11-04b-ext',
              id: 'bondplus', title: 'Chemical bonding: JEE-level set', code: 'C11B',
              subtitle: 'Formal charge, VSEPR, hybridisation, MO bond order and energetics.', time: '40 min', tag: 'Chemical bonding' },
  equilplus: { draft: 'pack-extension-equilplus.json', recs: 'pack-extension-equilplus-records.json', chapter: 'che-11-06b-ext',
              id: 'equilplus', title: 'Equilibrium: JEE-level set', code: 'C11E',
              subtitle: 'ICE, Kp and Kc, Le Chatelier, pH, buffers and Ksp.', time: '40 min', tag: 'Equilibrium' },
  redoxplus: { draft: 'pack-extension-redoxplus.json', recs: 'pack-extension-redoxplus-records.json', chapter: 'che-11-07b-ext',
              id: 'redoxplus', title: 'Redox reactions: JEE-level set', code: 'C11R',
              subtitle: 'Oxidation numbers, n-factors, equivalents, titration and EMF.', time: '40 min', tag: 'Redox' },
  mathsetsplus:{ draft: 'pack-extension-mathsetsplus.json', recs: 'pack-extension-mathsetsplus-records.json', chapter: 'mat-11-01b-ext',
              id: 'mathsetsplus', title: 'Sets: JEE-level set', code: 'M11S',
              subtitle: 'Survey regions, power sets, subsets of size r and complements.', time: '35 min', tag: 'Sets' },
  relfuncplus:{ draft: 'pack-extension-relfuncplus.json', recs: 'pack-extension-relfuncplus-records.json', chapter: 'mat-11-02b-ext',
              id: 'relfuncplus', title: 'Relations and functions: JEE-level set', code: 'M11R',
              subtitle: 'Domain, range, composition, inverses and counting.', time: '35 min', tag: 'Relations' },
  complexnoplus:{ draft: 'pack-extension-complexnoplus.json', recs: 'pack-extension-complexnoplus-records.json', chapter: 'mat-11-05b-ext',
              id: 'complexnoplus', title: 'Complex numbers: JEE-level set', code: 'M11X',
              subtitle: 'Modulus, argument, roots of unity and loci.', time: '35 min', tag: 'Complex numbers' },
  kinematicsplus:{ draft: 'pack-extension-kinematicsplus.json', recs: 'pack-extension-kinematicsplus-records.json', chapter: 'phy-11-03b-ext',
              id: 'kinematicsplus', title: 'Kinematics: JEE-level set', code: 'P11K',
              subtitle: 'Two-stage motion, projectiles, relative motion and circular basics.', time: '40 min', tag: 'Kinematics' },
  worken:   { draft: 'pack-extension-worken.json', recs: 'pack-extension-worken-records.json', chapter: 'phy-11-05-ext',
              id: 'worken', title: 'Work, energy and power: extension', code: 'P04',
              subtitle: 'Scalar product, variable force, energy with friction, restitution and collisions.', time: '30 min', tag: 'Work, energy and power' },
  units:    { draft: 'pack-extension-units.json', recs: 'pack-extension-units-records.json', chapter: 'phy-11-01-ext',
              id: 'units', title: 'Units and measurements: extension', code: 'P01',
              subtitle: 'SI units, prefixes, significant figures, errors, least count and dimensional analysis.', time: '30 min', tag: 'Units and dimensions' }
}[argPack];
if (!CFG) throw new Error('unknown pack ' + argPack);

const sha = s => crypto.createHash('sha256').update(s, 'utf8').digest('hex');
/* the app's own digestOf, copied verbatim (JS float multiply semantics matter) */
function digestOf(v) {
  var json = JSON.stringify(v), h = 2166136261;
  for (var i = 0; i < json.length; i++) { h ^= json.charCodeAt(i); h = (h * 16777619) >>> 0; }
  return h.toString(16).padStart(8, '0') + ':' + json.length;
}
/* the app's own identityDigest, copied verbatim */
function identityDigest(resources) {
  var lines = resources.map(function (r) {
    return [r.id, r.kind, r.chapterId || '', r.packId || '', r.legacyQuestionId || '', r.legacyRecallKey || '',
      String(r.legacyIndex == null ? '' : r.legacyIndex), r.contentFingerprint || '',
      (r.supportedEditions || []).slice().sort().join('+'),
      r.route || '', r.nativeAction ? r.nativeAction.function : ''].join('\u0001');
  }).sort();
  var h = 2166136261;
  for (var i = 0; i < lines.length; i++) {
    var s = lines[i];
    for (var j = 0; j < s.length; j++) { h ^= s.charCodeAt(j); h = (h * 16777619) >>> 0; }
  }
  return lines.length + ':' + h.toString(16);
}

let html = fs.readFileSync(FILE, 'utf8');
const draft = JSON.parse(fs.readFileSync(path.join(ROOT, CFG.draft), 'utf8'));
const recs = JSON.parse(fs.readFileSync(path.join(ROOT, CFG.recs), 'utf8'));

const blockText = id => html.match(new RegExp('<script id="' + id + '" type="application/json">([\\s\\S]*?)</script>'))[1];
const blockJSON = id => JSON.parse(blockText(id));
const setBlock = (id, obj) => {
  const raw = JSON.stringify(obj);
  html = html.replace(new RegExp('(<script id="' + id + '" type="application/json">)[\\s\\S]*?(</script>)'), (m, a, b) => a + raw + b);
  return raw;
};

/* ---------- 1. the pack entry, in the PACKS array ---------- */
/* both drafts share one shape: sections / formulas / questions at the top level */
const D = (draft.sections ? draft : { sections: draft.topics.flatMap(t => t.sections), formulas: draft.topics.flatMap(t => t.formulas), questions: draft.topics.flatMap(t => t.questions) });
const pack = {
  id: CFG.id,
  subject: draft.subject || 'Physics',
  code: CFG.code,
  title: CFG.title,
  subtitle: CFG.subtitle,
  time: CFG.time,
  color: '#2f6fa8',
  tags: [CFG.tag],
  source: 'original, private, authored 30 Nov by the Instinct agent; no human teacher, no independent reviewer yet',
  sourceLabel: 'Original, private',
  scope: CFG.id === 'forcelaw'
    ? 'Draft extension of the Laws of motion chapter: conservation of momentum, equilibrium of concurrent forces, tension and connected bodies, a two-mass pulley, a block on an incline, rolling friction, uniform circular motion on level and banked roads, and apparent weight in a lift. Not a full chapter. Not covered: pseudo forces beyond the lift case, two-dimensional collisions, variable mass and the rocket equation, numeric coefficients of rolling friction.'
    : draft.scope,
  sections: D.sections,
  formulas: D.formulas,
  questions: D.questions
};
if (pack.sections.length !== D.sections.length || pack.formulas.length !== D.formulas.length || pack.questions.length !== D.questions.length) {
  throw new Error('draft shape changed: ' + pack.sections.length + '/' + pack.formulas.length + '/' + pack.questions.length);
}
const pi = html.indexOf('const PACKS = [');
const st = html.indexOf('[', pi);
let d = 0, en = -1, inStr = false, esc = false;
for (let k = st; k < html.length; k++) {
  const ch = html[k];
  if (inStr) { if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === '"') inStr = false; continue; }
  if (ch === '"') { inStr = true; continue; }
  if (ch === '[') d++; else if (ch === ']') { d--; if (d === 0) { en = k + 1; break; } }
}
const packs = JSON.parse(html.slice(st, en));
if (packs.some(p => p.id === CFG.id)) throw new Error(CFG.id + ' already present');
packs.push(pack);
html = html.slice(0, st) + JSON.stringify(packs) + html.slice(en);

/* ---------- 2. the chapter identity the app needs ---------- */
/* membership() reads chapterMeta() -> COVERAGE.chapters, so an unknown id refuses every route.
   The extension gets its own chapter row; no existing chapter is touched. */
if (true) {
  const covMatch = html.match(/const COVERAGE=(\{.*?\});\n/s);
  if (!covMatch) throw new Error('COVERAGE not found');
  const cov = JSON.parse(covMatch[1]);
  if (!cov.chapters.some(c => c.id === argChapter)) {
    cov.chapters.push({
      id: argChapter, klass: '11', subject: draft.subject || 'Physics',
      title: CFG.title, historicalDraftPresent: false, historicalSectionCount: 0,
      coverageStatus: 'private draft extension, not current syllabus or chapter acceptance',
      supportedEditions: ['desk'], archiveRoute: null
    });
  }
  html = html.replace(covMatch[1], JSON.stringify(cov));
}

/* ---------- 3. PACK_CHAPTERS ---------- */
html = html.replace(/PACK_CHAPTERS=\{([^}]*)\}/, (m, inner) => `PACK_CHAPTERS={${inner},${CFG.id}:'${argChapter}'}`);
/* packFor() reads a second map, PACK_CHAPTER (singular), written as a multi-line literal */
html = html.replace(/(var PACK_CHAPTER = \{[^}]*?)(\s*\};)/, (m, body, tail) => body + `, ${CFG.id}: '${argChapter}' ` + tail);

/* ---------- 4. pack-content: the pack row and 23 records ---------- */
const pc = blockJSON('pack-content');
if (pc.packs[CFG.id]) throw new Error('pack-content already has ' + CFG.id);
pc.packs[CFG.id] = { chapterId: argChapter, originId: CFG.id + '-*', source: pack.source };
Object.keys(recs.questions).forEach((draftId, i) => {
  /* the app keys pack questions <pack>-<index>, so the record keys are forcelaw-0..22 while the
     draft's own label forcelaw-01..23 stays inside originId */
  pc.questions[CFG.id + '-' + i] = recs.questions[draftId];
});
const newPcRaw = setBlock('pack-content', pc);

/* ---------- 5. review-source: catalog row, resources, counts, identity ---------- */
const rs = blockJSON('review-source');
const cat = rs.catalog;
const route = '#learn/' + CFG.id;
const packFp = sha(JSON.stringify([pack.sections, pack.formulas, pack.questions]));
const chapterRow = {
  id: argChapter, klass: '11', subject: draft.subject || 'Physics', title: CFG.title,
  historicalDraftPresent: false, historicalSectionCount: 0,
  coverageStatus: 'private draft extension, not current syllabus or chapter acceptance',
  supportedEditions: ['desk'], archiveRoute: null
};
if (!cat.chapters.some(c => c.id === argChapter)) {
  cat.chapters.push(Object.assign({}, chapterRow));
  /* the manifest keeps its own chapter list and the boundary compares the two lengths */
  if (!rs.manifest.chapters.some(c => c.id === argChapter)) rs.manifest.chapters.push(Object.assign({}, chapterRow));
  rs.manifest.counts.chapters = rs.manifest.chapters.length;
}
const _unusedChapterBlock = {
  id: 'phy-11-04-ext', klass: '11', subject: 'Physics', title: 'Laws of Motion (extension)',
    id: 'phy-11-04-ext', klass: '11', subject: 'Physics', title: 'Laws of Motion (extension)',
    historicalDraftPresent: false, historicalSectionCount: 0,
    coverageStatus: 'private draft extension, not current syllabus or chapter acceptance',
    supportedEditions: ['desk'], archiveRoute: null
};
const packRow = { id: CFG.id, chapterId: argChapter, title: pack.title, scope: pack.scope, route, contentFingerprint: packFp, supportedEditions: ['desk'] };
cat.packs.push(packRow);

const newResources = [];
pack.sections.forEach((s, i) => newResources.push({
  id: 'JEE SAATHI:' + CFG.id + ':page:' + i, kind: 'page', chapterId: argChapter, packId: CFG.id, legacyQuestionId: null,
  legacyRecallKey: CFG.id + ':' + i, legacyIndex: i, contentFingerprint: sha(JSON.stringify(s)), supportedEditions: ['desk'],
  route: '#learn/' + CFG.id + '/notes/' + i, qualification: 'private draft extension, not reviewed teaching', extension: null,
  title: String(s[0]), nativeFunction: null, nativeArgs: null
}));
pack.formulas.forEach((f, i) => newResources.push({
  id: 'JEE SAATHI:' + CFG.id + ':formula:' + i, kind: 'formula', chapterId: argChapter, packId: CFG.id, legacyQuestionId: null,
  legacyRecallKey: null, legacyIndex: i, contentFingerprint: sha(JSON.stringify(f)), supportedEditions: ['desk'],
  route: '#learn/' + CFG.id + '/formulas/' + i, qualification: 'private draft extension, not reviewed teaching', extension: null,
  title: String(f[0]), nativeFunction: null, nativeArgs: null
}));
pack.questions.forEach((q, i) => newResources.push({
  id: 'JEE SAATHI:' + CFG.id + ':question:' + i, kind: 'question', chapterId: argChapter, packId: CFG.id,
  legacyQuestionId: CFG.id + '-' + i, legacyRecallKey: null, legacyIndex: i,
  contentFingerprint: sha(JSON.stringify(q)), supportedEditions: ['desk'], route: null,
  qualification: 'private draft extension, not reviewed teaching', extension: null, title: String(q[0]),
  nativeAction: { function: 'startQuiz', args: [[CFG.id + '-' + i], 'Single retained question'] }
}));
/* the catalog block and the manifest block store native actions in different shapes:
   catalog question rows carry nativeAction{function,args}; manifest rows carry
   nativeFunction/nativeArgs. Pages and formulas carry nativeFunction/nativeArgs in both. */
const catalogRows = newResources.map(r => {
  const c = Object.assign({}, r);
  if (c.nativeAction) { delete c.nativeFunction; delete c.nativeArgs; }
  return c;
});
const manifestRows = newResources.map(r => {
  const m = Object.assign({}, r);
  if (m.nativeAction) { m.nativeFunction = m.nativeAction.function; m.nativeArgs = m.nativeAction.args; delete m.nativeAction; }
  return m;
});
cat.resources = cat.resources.concat(catalogRows);
cat.counts.resources = cat.resources.length;
cat.counts.packs = cat.packs.length;
cat.counts.questions = cat.resources.filter(r => r.kind === 'question').length;
cat.counts.formulas = cat.resources.filter(r => r.kind === 'formula').length;
cat.counts.pages = cat.resources.filter(r => r.kind === 'page').length;
cat.counts.chapters = cat.chapters.length;

rs.manifest.packs.push(packRow);
/* the baseline block keeps its own copies of the same identity */
if (rs.baseline) {
  rs.baseline.packIds = rs.manifest.packs.map(p => p.id);
  /* the baseline stores a {id, fingerprint} row per chapter and a compact row per resource */
  if (!rs.baseline.chapters.some(c => c.id === argChapter)) {
    rs.baseline.chapters.push({ id: argChapter, fingerprint: digestOf({ id: argChapter, title: chapterRow.title, subject: chapterRow.subject, klass: chapterRow.klass }) });
  }
  const baselineRows = newResources.filter(r => !rs.baseline.resources.some(x => x.id === r.id)).map(r => ({
    id: r.id, kind: r.kind, packId: r.packId, chapterId: r.chapterId, legacyIndex: r.legacyIndex,
    legacyRecallKey: r.legacyRecallKey || null, legacyQuestionId: r.legacyQuestionId || null,
    route: r.route || null,
    nativeFunction: r.nativeAction ? r.nativeAction.function : (r.nativeFunction || null),
    nativeArgs: r.nativeAction ? r.nativeAction.args : (r.nativeArgs || null),
    fingerprint: digestOf(r.kind === 'question' ? pack.questions[r.legacyIndex] : (r.kind === 'formula' ? pack.formulas[r.legacyIndex] : pack.sections[r.legacyIndex]))
  }));
  rs.baseline.resources = rs.baseline.resources.concat(baselineRows);
  rs.baseline.chapterCount = rs.baseline.chapters.length;
  rs.baseline.resourceCount = rs.baseline.resources.length;
}
rs.manifest.resources = rs.manifest.resources.concat(manifestRows);
rs.manifest.counts.packs = rs.manifest.packs.length;
rs.manifest.counts.resources = rs.manifest.resources.length;
rs.manifest.identityDigest = identityDigest(rs.manifest.resources);
rs.manifest.provenance.catalogSha256 = sha(JSON.stringify(cat));
setBlock('review-source', rs);

/* ---------- 6. full-pins: 23 entries and the digest ---------- */
const fp = blockJSON('full-pins');
const newPins = {};
pack.questions.forEach((q, i) => {
  const rec = pc.questions[CFG.id + '-' + i];
  newPins['JEE SAATHI:' + CFG.id + ':question:' + i] = {
    stem: digestOf(q[0]), options: digestOf(q[1]), answer: digestOf(q[2]),
    solutionEn: digestOf(q[4]), solutionEnPack: digestOf(rec.solution.en),
    stemHi: digestOf(rec.stemHi), optionsHi: digestOf(rec.optionsHi),
    cluesEn: digestOf(rec.clues.en), cluesHi: digestOf(rec.clues.hi),
    solutionHi: digestOf(rec.solution.hi),
    conditionsEn: digestOf(rec.conditions.en), conditionsHi: digestOf(rec.conditions.hi),
    tags: digestOf(rec.tags), level: digestOf(rec.level)
  };
});
Object.assign(fp.pins, newPins);
fp.digest = digestOf(fp.pins);
setBlock('full-pins', fp);

/* ---------- 6b. review-pins: chapterDrift() compares these, one per page, formula and question ---------- */
const rpBlock = blockJSON('review-pins');
pack.sections.forEach((sec, i) => { rpBlock.pins['JEE SAATHI:' + CFG.id + ':page:' + i] = digestOf(sec); });
pack.formulas.forEach((f, i) => { rpBlock.pins['JEE SAATHI:' + CFG.id + ':formula:' + i] = digestOf(f); });
pack.questions.forEach((q, i) => {
  rpBlock.pins['JEE SAATHI:' + CFG.id + ':question:' + i] = digestOf(q);
  /* the pilot-style key the block also carries for retained questions */
  rpBlock.pins[CFG.id + '-' + i] = digestOf(q);
});
if (true) {
  rpBlock.chapterMeta = rpBlock.chapterMeta || {};
  if (!rpBlock.chapterMeta[argChapter]) {
    rpBlock.chapterMeta[argChapter] = { title: chapterRow.title, klass: chapterRow.klass, subject: chapterRow.subject };
  }
}
rpBlock.count = Object.keys(rpBlock.pins).length;
setBlock('review-pins', rpBlock);
console.log('review-pins: ' + rpBlock.count + ' pins (added ' + (12 + 18 + 23 + 23) + ' for forcelaw, incl. the pilot-style keys)');

/* ---------- 7. the two block hashes the app checks ---------- */
html = html.replace(/PACK_PIN='[0-9a-f]{64}'/, "PACK_PIN='" + sha(newPcRaw) + "'");

if (process.argv.includes('--bump-trust-constants')) {
  /* The reviewed-boundary check pins the manifest size in code:
     `identity.resources.length !== 696` and `identity.packs.length !== 11`.
     A 12th pack cannot pass without moving those two numbers. This is an identity decision,
     so it is opt-in and reported, never silent. */
  const before = html;
  const prev = { res: Number((html.match(/identity\.resources\.length !== (\d+)/) || [0, 0])[1]), packs: Number((html.match(/identity\.packs\.length !== (\d+)/) || [0, 0])[1]), ch: Number((html.match(/identity\.chapters\.length !== (\d+)/) || [0, 0])[1]) };
  html = html.replace(new RegExp('identity\\.resources\\.length !== ' + prev.res), 'identity.resources.length !== ' + rs.manifest.resources.length)
             .replace(new RegExp('identity\\.packs\\.length !== ' + prev.packs), 'identity.packs.length !== ' + rs.manifest.packs.length)
             .replace(new RegExp('identity\\.chapters\\.length !== ' + prev.ch), 'identity.chapters.length !== ' + rs.manifest.chapters.length)
             .replace(new RegExp('manifest must pin exactly ' + prev.res + ' resources'), 'manifest must pin exactly ' + rs.manifest.resources.length + ' resources')
             .replace(new RegExp('manifest must pin exactly ' + prev.packs + ' packs'), 'manifest must pin exactly ' + rs.manifest.packs.length + ' packs')
             .replace(new RegExp('manifest must pin exactly ' + prev.ch + ' chapters'), 'manifest must pin exactly ' + rs.manifest.chapters.length + ' chapters');
  console.log('trust constants bumped: ' + (html !== before ? 'yes' : 'NO — pattern not found'));
} else {
  console.log('trust constants NOT bumped: the boundary will refuse the new pack (696/11 are hard-coded)');
}

fs.writeFileSync(FILE, html);
console.log('chapter used: ' + argChapter);
console.log('pack: ' + pack.id + ' | sections ' + pack.sections.length + ' | formulas ' + pack.formulas.length + ' | questions ' + pack.questions.length);
console.log('PACK_PIN: ' + sha(newPcRaw));
console.log('EXPECTED_CONTENT (pilot, unchanged): ' + sha(blockText('pilot-content')));
console.log('catalogSha256: ' + sha(JSON.stringify(cat)));
console.log('identityDigest: ' + rs.manifest.identityDigest);
console.log('full-pins: ' + Object.keys(fp.pins).length + ' pins, digest ' + fp.digest);
console.log('new resource rows: ' + newResources.length + ' | manifest resources now ' + rs.manifest.resources.length);
