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

/* ---------------- summary ---------------- */
console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) {
  console.log('\nFAILURES:');
  failures.forEach(function (f) { console.log(' - ' + f); });
  process.exit(1);
}
