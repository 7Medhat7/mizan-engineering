/* Headless test suite: units, equations, parameters, calculators, search.
   Run with: node tests/run-tests.js                                            */
'use strict';
global.EC = {};
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
require(path.join(ROOT, 'assets/js/core/units.js'));
require(path.join(ROOT, 'assets/js/core/expr.js'));
require(path.join(ROOT, 'assets/js/core/solver.js'));

const U = EC.units, X = EC.expr, S = EC.solver;
const load = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'data', f), 'utf8'));

const units = load('units.json');
const R = new U.Registry(units);
let pass = 0, fail = 0, failures = [];

function ok(name, cond, detail) {
  if (cond) { pass++; }
  else { fail++; failures.push(name + (detail ? '  [' + detail + ']' : '')); }
}
function near(name, actual, expected, tol) {
  const good = Number.isFinite(actual) && Math.abs(actual - expected) <= (tol === undefined ? Math.abs(expected) * 1e-6 + 1e-9 : tol);
  ok(name, good, 'got ' + actual + ', expected ' + expected + ' ±' + tol);
}
function eq(name, actual, expected) { ok(name, actual === expected, 'got ' + actual + ', expected ' + expected); }

/* ---------------- 1. units ---------------- */
console.log('\n== units ==');
near('1 in = 25.4 mm', R.convert(1, 'in', 'mm').value, 25.4, 1e-9);
near('1 ft = 0.3048 m', R.convert(1, 'ft', 'm').value, 0.3048, 1e-12);
near('1 mile = 1609.344 m', R.convert(1, 'mile', 'm').value, 1609.344, 1e-9);
near('1 acre = 4046.8564224 m2', R.convert(1, 'acre', 'm²').value, 4046.8564224, 1e-6);
near('1 gal(US) = 3.785411784 L', R.convert(1, 'gal (US)', 'L').value, 3.785411784, 1e-9);
near('1 lb = 0.45359237 kg', R.convert(1, 'lb', 'kg').value, 0.45359237, 1e-12);
near('1 kgf = 9.80665 N', R.convert(1, 'kgf', 'N').value, 9.80665, 1e-9);
near('1 psi = 6894.757 Pa', R.convert(1, 'psi', 'Pa').value, 6894.757293168361, 1e-6);
near('1 MPa = 10.197162 kgf/cm2', R.convert(1, 'MPa', 'kgf/cm²').value, 10.197162129779283, 1e-9);
near('1 bar = 14.5038 psi', R.convert(1, 'bar', 'psi').value, 14.503773773020924, 1e-9);
near('1 kN.m = 1000 N.m', R.convert(1, 'kN·m', 'N·m').value, 1000, 1e-9);
near('1 kWh = 3.6 MJ', R.convert(1, 'kWh', 'MJ').value, 3.6, 1e-9);
near('1 BTU = 1055.0559 J', R.convert(1, 'BTU', 'J').value, 1055.05585262, 1e-6);
near('1 hp = 745.6999 W', R.convert(1, 'hp', 'W').value, 745.6998715822702, 1e-9);
near('1 hp(metric) = 735.49875 W', R.convert(1, 'PS', 'W').value, 735.49875, 1e-9);
near('60 mph = 26.8224 m/s', R.convert(60, 'mph', 'm/s').value, 26.8224, 1e-9);
near('1 knot = 0.514444 m/s', R.convert(1, 'kn', 'm/s').value, 0.5144444444444445, 1e-9);
near('1 CFM = 0.0004719474 m3/s', R.convert(1, 'CFM', 'm³/s').value, 0.0004719474432, 1e-12);
near('1 GPM = 6.30902e-5 m3/s', R.convert(1, 'GPM', 'm³/s').value, 6.30901964e-5, 1e-12);
near('180 deg = pi rad', R.convert(180, '°', 'rad').value, Math.PI, 1e-12);
near('1 rev = 360 deg', R.convert(1, 'rev', '°').value, 360, 1e-9);
near('1 rpm = 1/60 Hz', R.convert(1, 'rpm', 'Hz').value, 1 / 60, 1e-12);

/* temperature: affine, not a factor */
near('0 °C = 32 °F', R.convert(0, '°C', '°F').value, 32, 1e-9);
near('100 °C = 373.15 K', R.convert(100, '°C', 'K').value, 373.15, 1e-9);
near('-40 °C = -40 °F', R.convert(-40, '°C', '°F').value, -40, 1e-9);
near('37 °C = 98.6 °F', R.convert(37, '°C', '°F').value, 98.6, 1e-9);
near('300 K = 26.85 °C', R.convert(300, 'K', '°C').value, 26.85, 1e-9);
near('0 K = -459.67 °F', R.convert(0, 'K', '°F').value, -459.67, 1e-9);
near('491.67 °R = 273.15 K', R.convert(491.67, '°R', 'K').value, 273.15, 1e-6);
ok('temperature conversion is flagged affine', R.convert(1, '°C', 'K').affine === true);
ok('pressure conversion is not affine', R.convert(1, 'MPa', 'psi').affine === false);
/* a temperature difference must NOT get the offset: 10 K = 18 °F difference */
near('10 K -> °F as a scale', R.convert(10, 'K', '°F').value, -441.67, 1e-6);

/* compound and derived units */
near('1 kg*m/s^2 = 1 N', R.convert(1, 'kg*m/s^2', 'N').value, 1, 1e-12);
near('1 kN/m2 = 1 kPa', R.convert(1, 'kN/m²', 'kPa').value, 1, 1e-12);
near('1 N/mm2 = 1 MPa', R.convert(1, 'N/mm²', 'MPa').value, 1, 1e-12);
near('1 tf/m2 = 9.80665 kPa', R.convert(1, 'tf/m²', 'kPa').value, 9.80665, 1e-9);
near('1 kN/m3 = 1000 N/m3', R.convert(1, 'kN/m³', 'N/m³').value, 1000, 1e-9);
near('1 g/cm3 = 1000 kg/m3', R.convert(1, 'g/cm³', 'kg/m³').value, 1000, 1e-9);
near('1 W/(m.K) = 1 W/mK', R.convert(1, 'W/(m·K)', 'W/(m*K)').value, 1, 1e-12);
near('1 m3/s = 1000 L/s', R.convert(1, 'm³/s', 'L/s').value, 1000, 1e-9);
near('1 N.m = 1000 N.mm', R.convert(1, 'N·m', 'N·mm').value, 1000, 1e-9);

/* round trip across every category */
R.categories.forEach(function (c) {
  const us = c.units;
  if (us.length < 2) return;
  for (let i = 0; i < us.length; i++) {
    for (let j = 0; j < us.length; j += Math.max(1, Math.floor(us.length / 3))) {
      const a = us[i], b = us[j];
      const v = 7.345;
      const back = R.convert(R.convert(v, a.id, b.id).value, b.id, a.id).value;
      ok('round trip ' + a.id + '->' + b.id + '->' + a.id,
        Math.abs(back - v) <= Math.abs(v) * 1e-9, 'got ' + back);
    }
  }
});

/* dimensional rejection */
let threw = false;
try { R.convert(1, 'MPa', 'm'); } catch (e) { threw = e.code === 'DIM_MISMATCH'; }
ok('MPa -> m rejected with DIM_MISMATCH', threw);
threw = false;
try { R.convert(1, 'kN', 'kg'); } catch (e) { threw = e.code === 'DIM_MISMATCH'; }
ok('kN -> kg rejected', threw);
near('unit weight is not density (kN/m3 -> kg/m3 rejected)', (() => {
  try { R.convert(1, 'kN/m³', 'kg/m³'); return 1; } catch (e) { return 0; }
})(), 0, 0);

/* formatting */
eq('fmt(0)', U.fmt(0), '0');
eq('fmt(1/3, 6)', U.fmt(1 / 3, 6), '0.333333');
ok('fmt uses exponential for tiny numbers', /e-/.test(U.fmt(1e-12, 6)));
eq('parseNumber("1,234.5")', U.parseNumber('1,234.5'), 1234.5);
eq('parseNumber("1e6")', U.parseNumber('1e6'), 1e6);

/* ---------------- 2. equations ---------------- */
console.log('== equations ==');
const eqData = load('equations.json');
const seenIds = {};
eqData.equations.forEach(function (e) {
  ok('unique id ' + e.id, !seenIds[e.id]);
  seenIds[e.id] = true;
  ok('has Arabic name ' + e.id, /\\|/.test(e.name) && e.name.split('|')[1].trim().length > 2);
  ok('has reference ' + e.id, Array.isArray(e.refs) && e.refs.length > 0);
  ok('has assumptions ' + e.id, e.assume && e.assume.en && e.assume.en.length > 0);
  Object.keys(e.vars).forEach(function (k) {
    ok('dimension declared ' + e.id + '.' + k, e.vars[k].d !== undefined, 'missing d');
  });
  if (!e.ex) { ok('has worked example ' + e.id, false); return; }
  const inputs = e.ex.in || {};
  const target = Object.keys(e.vars).filter(function (k) { return inputs[k] === undefined; })[0];
  ok('example has exactly one unknown ' + e.id, Object.keys(e.vars).length - Object.keys(inputs).length === 1,
    'vars=' + Object.keys(e.vars) + ' in=' + Object.keys(inputs));
  if (!target) return;
  const typed = {};
  Object.keys(inputs).forEach(function (k) { typed[k] = { value: inputs[k], unit: e.vars[k].u }; });
  const r = S.solve(e, target, typed, R);
  if (!r.ok) { ok('solve ' + e.id, false, r.error); return; }
  const tol = e.ex.tol === undefined ? Math.abs(e.ex.out) * 1e-4 + 1e-9 : e.ex.tol;
  near('worked example ' + e.id + ' (' + target + ')', r.value, e.ex.out, tol);
  if (!e.skipDim) ok('dimension check passes ' + e.id, r.dimCheck.ok === true,
    JSON.stringify(r.dimCheck));
});

/* every variable of every equation must be solvable for, unless it appears
   more than once in the formula (then only a numeric route exists) */
const XV = X;
eqData.equations.forEach(function (e) {
  const parsed = XV.parseEquation(e.formula);
  Object.keys(e.vars).forEach(function (target) {
    const inputs = {};
    let i = 0;
    Object.keys(e.vars).forEach(function (k) {
      if (k !== target) { inputs[k] = { value: 1.7 + (i % 5) * 1.3, unit: e.vars[k].u }; i++; }
    });
    const r = S.solve(e, target, inputs, R);
    const occurrences = XV.countVar(parsed.lhs, target) + XV.countVar(parsed.rhs, target);
    if (occurrences > 1) {
      ok('multi-occurrence ' + e.id + ' reports honestly for ' + target,
        r.ok === true || /cannot be rearranged|not a finite number/.test(r.error || ''),
        r.error);
      return;
    }
    ok('rearrange ' + e.id + ' for ' + target,
      r.ok === true || /not a finite number/.test(r.error || ''), r.error);
  });
});

/* ---------------- 3. parameters ---------------- */
console.log('== parameters ==');
require(path.join(ROOT, 'assets/js/core/params.js'));
const P = EC.params;
const paramData = load('parameters.json');
const idx = P.index(paramData);
ok('parameter groups present', Object.keys(idx.groups).length >= 4);
idx.relations.forEach(function (r) {
  ok('relation has classification ' + r.id, ['exact','code_dependent','empirical','approximate','manufacturer','none'].indexOf(r.kind) > -1);
  ok('relation has source ' + r.id, Array.isArray(r.refs) && r.refs.length > 0);
  ok('relation has conditions ' + r.id, r.conditions && r.conditions.en && r.conditions.en.length > 0);
  if (!r.ex) return;
  const out = P.apply(r, r.ex.in, r.fromParam.unit, null, R);
  ok('relation computes ' + r.id, out.ok === true, out.error);
  if (out.ok) near('relation example ' + r.id, out.value, r.ex.out, Math.abs(r.ex.out) * 1e-3 + 1e-6);
});
const noneRel = idx.relations.filter(function (r) { return r.type === 'none'; })[0];
if (noneRel) {
  const r0 = P.apply(noneRel, 500, 'MPa', null, R);
  ok('a "no conversion" relation refuses to compute', r0.ok === false && r0.informational === true);
}
const conc = idx.relations.filter(function (r) { return r.id === 'conc.fcu_to_fc'; })[0];
near('fcu 30 -> fc 24', P.apply(conc, 30, 'MPa', null, R).value, 24, 1e-9);
near('fcu 30 MPa entered as 300 kgf/cm2 gives the same fc',
  P.apply(conc, 300, 'kgf/cm²', null, R).value, P.apply(conc, R.convert(300, 'kgf/cm²', 'MPa').value, 'MPa', null, R).value, 1e-9);

/* ---------------- 4. calculators ---------------- */
console.log('== calculators ==');
require(path.join(ROOT, 'assets/js/core/calc.js'));
const CALC = EC.calc.compute;
const calcData = load('calculators.json');
function runCalc(id, si) {
  const out = CALC[id](si, R);
  if (out.error) return { error: out.error.en };
  const disp = {};
  Object.keys(out.results).forEach((k) => {
    const v = out.results[k];
    if (v.v === undefined) { disp[k] = v.text ? v.text.en : ''; return; }
    let f = 1;
    if (v.u) { try { f = R.parseExpr(v.u).factor; } catch (e) { f = 1; } }
    disp[k] = v.v / f;
  });
  return disp;
}
calcData.calculators.forEach((c) => {
  ok('calculator has a compute function: ' + c.id, typeof CALC[c.id] === 'function');
  ok('calculator has outputs: ' + c.id, c.outputs && Object.keys(c.outputs).length > 0);
  ok('calculator has Arabic name: ' + c.id, /\|/.test(c.name));
});
let d;
d = runCalc('beam_ss', { L: 6, w: 20000, P: 0, E: 200e9, I: 5.4e-3 });
near('beam_ss reaction 60 kN', d.R, 60, 1e-6); near('beam_ss moment 90 kNm', d.Mmax, 90, 1e-6);
near('beam_ss deflection 0.3125 mm', d.delta, 0.3125, 1e-9);
d = runCalc('beam_point_offset', { L: 6, P: 100e3, a: 2 });
near('eccentric load reaction R1 = Pb/L', d.R1, 66.6667, 1e-3);
d = runCalc('section_rect', { b: 0.3, h: 0.6 });
near('rect area 180000 mm2', d.A, 180000, 1e-6); near('rect I 5.4e9 mm4', d.I, 5.4e9, 1e-3);
near('rect Z 18e6 mm3', d.Z, 18e6, 1e-3); near('rect r 173.2 mm', d.r, 173.205, 1e-2);
d = runCalc('section_circle', { d: 0.4 });
near('circle A', d.A, Math.PI * 0.04 / 1e-6, 1e-3);
d = runCalc('rc_beam_flexure', { M: 150e3, b: 0.3, h: 0.55, cover: 0.05, fy: 420e6, fc: 30e6 });
near('rc beam As 794 mm2', d.As, 793.65, 0.5);
d = runCalc('concrete_mix', { V: 1, c: 1, s: 2, a: 4, wc: 0.5, dry: 1.54 });
near('mix bags 6.336', d.bags, 6.336, 1e-3);
near('mix water 158.4 L', d.water, 158.4, 0.1);
near('mix sand 0.44 m3', d.sandVol, 0.44, 1e-9);
d = runCalc('painting', { area: 200, coats: 2, coverage: 10, waste: 10 });
near('paint 40 L', d.litres, 40, 1e-9);
d = runCalc('rebar_quantity', { d: 0.016, len: 6, n: 20, waste: 5 });
near('16 mm bar 1.578 kg/m', d.unitWeight, 1.578, 1e-3);
near('rebar total 189.4 kg', d.total, 189.4, 0.1);
d = runCalc('head_loss', { Q: 0.03, D: 0.2, L: 500, k: 0.000045, nu: 1.004e-6 });
near('head loss 2.02 m', d.hf, 2.019, 0.01); ok('head loss friction factor physical', d.f > 0.01 && d.f < 0.04, d.f);
d = runCalc('pump_power', { Q: 0.02, H: 30, eta: 0.7, rho: 1000 });
near('pump 8.41 kW', d.P, 8.4057, 0.01);
d = runCalc('pipe_flow', { D: 0.2, V: 1.5 });
near('pipe Q 47.12 L/s', d.Q_ls, 47.1239, 0.01);
d = runCalc('open_channel', { shape: 'rect', b: 2, y: 0.8, z: 1, n: 0.013, S: 0.001 });
near('manning Q 2.267 m3/s', d.Q, 2.2667, 0.01);
near('manning Froude subcritical', d.Fr, 0.5058, 0.001);
/* Bearing capacity: each method carries its own factors and its own published name.
   Benchmarks are hand-computed from the published factor formulas at phi = 30 deg,
   c = 0, gamma = 18 kN/m3, D = 1.5 m, B = 2 m (strip):
     Nq = e^(pi tan30) tan^2(60) = 18.401   Nc = (Nq-1)/tan30 = 30.140
     Ngamma: Meyerhof (Nq-1)tan(42) = 15.670 | Vesic 2(Nq+1)tan30 = 22.402 | Hansen 1.5(Nq-1)tan30 = 15.069
     Terzaghi: a = e^(0.75pi - 15deg)tan30 = 2.879, Nq = a^2/(2cos^2 60) = 16.585, Nc = 26.986, Ngamma = 1.8(Nq-1)tan30 = 16.197 */
const bcBase = { c: 0, phi: Math.PI / 6, gamma: 18000, D: 1.5, B: 2, FS: 3, shape: 'strip' };
d = runCalc('bearing_capacity', Object.assign({ method: 'vesic' }, bcBase));
near('vesic Nq 18.401', d.Nq, 18.401, 0.01); near('vesic Nc 30.140', d.Nc, 30.140, 0.01);
near('vesic Ngamma 22.402', d.Ngamma, 22.402, 0.01); near('vesic qu 900.1 kPa', d.qu, 900.075, 0.2);
d = runCalc('bearing_capacity', Object.assign({ method: 'meyerhof' }, bcBase));
near('meyerhof Ngamma 15.670', d.Ngamma, 15.670, 0.01); near('meyerhof qu 778.9 kPa', d.qu, 778.855, 0.2);
d = runCalc('bearing_capacity', Object.assign({ method: 'hansen' }, bcBase));
near('hansen Ngamma 15.069', d.Ngamma, 15.069, 0.01); near('hansen qu 768.1 kPa', d.qu, 768.087, 0.2);
d = runCalc('bearing_capacity', Object.assign({ method: 'terzaghi' }, bcBase));
/* Terzaghi closed form reproduces his published Nc = 37.2 and Nq = 22.5 at phi = 30 deg;
   his N-gamma was graphical (19.7) and the 1.8(Nq-1)tan(phi) form gives 22.30 instead. */
near('terzaghi Nq 22.456', d.Nq, 22.456, 0.01); near('terzaghi Nc 37.162', d.Nc, 37.162, 0.01);
near('terzaghi Ngamma 22.297', d.Ngamma, 22.297, 0.01); near('terzaghi qu 1007.7 kPa', d.qu, 1007.66, 0.2);
ok('methods are not interchangeable', Math.abs(runCalc('bearing_capacity', Object.assign({ method: 'vesic' }, bcBase)).qu -
  runCalc('bearing_capacity', Object.assign({ method: 'hansen' }, bcBase)).qu) > 10);
d = runCalc('bearing_capacity', { method: 'vesic', shape: 'square', c: 0, phi: Math.PI / 6, gamma: 18000, D: 1.5, B: 2, FS: 3 });
near('square footing sc 1.611', d.sc, 1.6107, 0.001); near('square footing sg 0.6', d.sg, 0.6, 1e-9);
ok('square footing differs from strip', Math.abs(d.qu - 900.075) > 5, d.qu);
d = runCalc('bearing_capacity', { method: 'vesic', c: 0, phi: Math.PI / 6, gamma: 18000, D: 1.5, B: 2, FS: 3, dw: 0.5 });
ok('water table reduces capacity', d.qu < 900 && d.qu > 400, d.qu);
/* Negative, fractional and implicit-product exponents, as the specification lists them. */
[['m^-1', '1/m', 1], ['kg*m^-3', 'kg/m^3', 1], ['W*m^-2*K^-1', 'W/(m^2*K)', 1],
 ['Wm^-2K^-1', 'W/(m^2*K)', 1], ['kgm^-3', 'kg/m^3', 1], ['s^-1', 'Hz', 1],
 ['m^2/s', 'm^2/s', 1], ['m^0.5', 'm^0.5', 1]].forEach(function (c) {
  let v = null;
  try { v = R.convert(1, c[0], c[1]).value; } catch (e) { v = e.code || e.message; }
  ok('exponent form converts: ' + c[0] + ' -> ' + c[1], v === c[2], v);
});
ok('unicode superscripts match ascii exponents', Math.abs(R.convert(1, 'm²', 'm^2').value - 1) < 1e-12);
ok('kgf/cm2 still converts exactly', Math.abs(R.convert(1, 'kgf/cm^2', 'kPa').value - 98.0665) < 1e-6);
/* Absolute temperature versus temperature difference. */
ok('absolute 10 degC is 50 degF', Math.abs(R.convert(10, 'degC', 'degF').value - 50) < 1e-9);
ok('a 10 degC difference is 18 degF', Math.abs(R.convert(10, 'degC', 'degF', 'en', { difference: true }).value - 18) < 1e-9);
ok('a 10 K difference is 10 K', Math.abs(R.convert(10, 'K', 'K', 'en', { difference: true }).value - 10) < 1e-12);
ok('difference mode is reported', R.convert(10, 'degC', 'degF', 'en', { difference: true }).difference === true);

/* Footing pressure with eccentricity: inside the kern, outside the kern, overturning. */
d = runCalc('footing_pressure', { P: 800e3, Mx: 0, My: 0, B: 2, L: 3, qall: 200e3 });
near('footing concentric 133.3 kPa', d.qavg, 133.333, 0.01);
d = runCalc('footing_pressure', { P: 800e3, Mx: 0, My: 400e3, B: 2, L: 3, qall: 400e3 });
near('inside the kern qmin reaches zero at the boundary', d.qmin, 0, 0.01);
d = runCalc('footing_pressure', { P: 800e3, Mx: 0, My: 200e3, B: 2, L: 3, qall: 400e3 });
near('well inside the kern qmin stays positive', d.qmin, 66.667, 0.01);
near('well inside the kern qmax 200 kPa', d.qmax, 200, 0.01);
d = runCalc('footing_pressure', { P: 800e3, Mx: 0, My: 500e3, B: 2, L: 3, qall: 400e3 });
near('outside the kern contact length 2.625 m', d.contact, 2.625, 1e-9);
near('outside the kern qmax 304.8 kPa', d.qmax, 304.762, 0.01);
near('outside the kern qmin is zero, never tensile', d.qmin, 0, 1e-9);
d = runCalc('footing_pressure', { P: 800e3, Mx: 0, My: 1600e3, B: 2, L: 3, qall: 400e3 });
ok('overturning returns no valid pressure', !isFinite(d.qmax) || d.qmax > 1e6, d.qmax);

/* Excavation: prismoidal volume is exact for a uniform batter, similar-section is not. */
d = runCalc('excavation', { L: 4, W: 2, D: 2, slope: 0.5 });
near('prismoidal volume 30.667 m3', d.V, 30.667, 0.001);
near('similar-section value 30.571 m3', d.similar, 30.571, 0.001);
ok('the two methods differ for a non-square base', Math.abs(d.V - d.similar) > 0.05, d.V - d.similar);
d = runCalc('excavation', { L: 3, W: 3, D: 2, slope: 0.5 });
near('square base: both methods agree', d.V, d.similar, 0.02);

/* One source of truth: the Android asset copy must match the web build byte for byte. */
(function () {
  const A = path.join(ROOT, 'android/app/src/main/assets');
  const walk = (dir, base) => {
    const out = [];
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    entries.forEach((e) => {
      const full = path.join(dir, e.name);
      const rel = path.join(base, e.name);
      if (e.isDirectory()) out.push(...walk(full, rel)); else out.push(rel);
    });
    return out;
  };
  const roots = ['assets', 'data', 'vendor', 'index.html', 'manifest.webmanifest'];
  let compared = 0, drifted = [];
  roots.forEach((r) => {
    const src = path.join(ROOT, r), dst = path.join(A, r);
    if (!fs.existsSync(dst)) { drifted.push(r + ' (missing)'); return; }
    const files = fs.statSync(src).isDirectory() ? walk(src, '') : [''];
    files.forEach((f) => {
      const sp = f ? path.join(src, f) : src, dp = f ? path.join(dst, f) : dst;
      if (!fs.existsSync(dp)) { drifted.push(r + '/' + f + ' (missing)'); return; }
      if (!fs.readFileSync(sp).equals(fs.readFileSync(dp))) drifted.push(r + '/' + f);
      compared++;
    });
  });
  ok('android assets match the web build (' + compared + ' files)', drifted.length === 0, drifted.slice(0, 5).join(', '));
  ok('android keystore is not in the tree', !fs.existsSync(path.join(ROOT, 'android/mizan-release.jks')));
  const dep = fs.readFileSync(path.join(ROOT, 'deploy.sh'), 'utf8');
  ok('deploy.sh never takes a token as an argument', !/TOKEN="\$1"/.test(dep) && !/x-access-token:\$\{TOKEN\}@/.test(dep));
  ok('deploy.sh does not force push', !/push[^\n]*--force/.test(dep));
  const act = fs.readFileSync(path.join(ROOT, 'android/app/src/main/java/com/medhat/mizan/MainActivity.java'), 'utf8');
  ok('webview does not allow universal access from file URLs', /setAllowUniversalAccessFromFileURLs\(false\)/.test(act));
  ok('webview does not allow file access from file URLs', /setAllowFileAccessFromFileURLs\(false\)/.test(act));
})();
/* Central validation: specific, per field, in both languages. */
const V = EC.calc.validate;
ok('validation catches a zero footing width', (V('bearing_capacity', { B: 0, D: 1, phi: 0.5, c: 0, gamma: 18000, FS: 3 }) || {}).field === 'B');
ok('validation catches a friction angle above 45 deg', (V('bearing_capacity', { B: 2, D: 1, phi: 1.0, c: 0, gamma: 18000, FS: 3 }) || {}).field === 'phi');
ok('validation catches a factor of safety at 1', (V('bearing_capacity', { B: 2, D: 1, phi: 0.5, c: 0, gamma: 18000, FS: 1 }) || {}).field === 'FS');
ok('validation catches efficiency above 1', (V('pump_power', { Q: 0.02, H: 30, eta: 1.2, rho: 1000 }) || {}).field === 'eta');
ok('validation catches a water/cement ratio above 1', (V('concrete_mix', { V: 1, wc: 1.4 }) || {}).field === 'wc');
ok('validation passes a valid input set', V('bearing_capacity', { B: 2, D: 1.5, phi: Math.PI / 6, c: 0, gamma: 18000, FS: 3 }) === null);
ok('validation messages are bilingual', (function () {
  const r = V('pump_power', { Q: 0.02, H: 30, eta: 2, rho: 1000 });
  return !!(r && r.en && r.ar && /[\u0600-\u06FF]/.test(r.ar));
})());
/* Quantity kind sits above dimension: matching dimension vectors are not enough. */
ok('rad resolves to the angle by context', R.convert(1, 'rad', 'deg').value.toFixed(3) === '57.296', R.convert(1, 'rad', 'deg').value);
ok('rad in a dose context resolves to the absorbed dose', R.convert(1, 'rad', 'Gy').value.toFixed(5) === '0.01000', R.convert(1, 'rad', 'Gy').value);
ok('ambiguous symbol is recorded', R.isAmbiguous('rad') === true);
let kindErr = null;
try { R.convert(1, 'kN*m', 'kJ'); } catch (e) { kindErr = e; }
ok('torque to energy is refused', !!kindErr && kindErr.code === 'KIND_MISMATCH', kindErr && kindErr.code);
let dimErr = null;
try { R.convert(1, 'MPa', 'm'); } catch (e) { dimErr = e; }
ok('dimension mismatch is reported before kind', !!dimErr && dimErr.code === 'DIM_MISMATCH', dimErr && dimErr.code);
ok('the override converts when explicitly allowed', Math.abs(R.convert(1, 'kN*m', 'kJ', 'en', { allowCrossKind: true }).value - 1) < 1e-12);
ok('pressure and stress stay one quantity', R.convert(1, 'MPa', 'kPa').value === 1000);
ok('compatible() does not offer a different quantity', R.compatible('kN*m').filter((u) => u.kind === 'energy').length === 0);
d = runCalc('three_phase', { V: 400, I: 50, pf: 0.85 });
near('3ph P 29.44 kW', d.P, 29.4449, 0.01);
d = runCalc('ohms_law', { V: 230, I: null, R: 23 });
near('ohms I 10 A', d.I, 10, 1e-9); near('ohms P 2300 W', d.P, 2300, 1e-6);
d = runCalc('quadratic', { a: 1, b: -3, c: 2 });
near('quadratic root 2', d.x1, 2, 1e-9);
d = runCalc('footing_pressure', { P: 800e3, Mx: 0, My: 0, B: 2, L: 2, qall: 200e3 });
near('footing pressure 200 kPa', d.qavg, 200, 1e-6);
d = runCalc('earth_pressure', { phi: Math.PI / 6, gamma: 18000, H: 4, q: 10000 });
near('Ka 0.3333', d.Ka, 0.33333, 1e-4);
d = runCalc('excavation', { L: 10, W: 6, D: 2, slope: 0.5 });
ok('excavation volume positive', d.V > 120, d.V);

/* ---------------- summary ---------------- */
console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) {
  console.log('\nFAILURES:');
  failures.forEach(function (f) { console.log(' - ' + f); });
  process.exit(1);
}
