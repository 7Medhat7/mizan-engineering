/* Unified search across equations, units, parameters, calculators, materials
   and constants. It also recognises a conversion request ("25 MPa to psi")
   and separates it from an equation or a parameter relationship, because
   those are three different things and the answer differs. */
(function (root) {
  'use strict';
  var U = root.EC.units;
  var ctx = null;

  function init(c) { ctx = c; }

  function norm(s) {
    return String(s || '').toLowerCase()
      .replace(/[’']/g, '')
      .replace(/[²]/g, '2').replace(/[³]/g, '3')
      .replace(/\s+/g, ' ').trim();
  }
  function score(hay, needle) {
    if (!hay) return 0;
    hay = norm(hay);
    if (hay === needle) return 100;
    if (hay.indexOf(needle) === 0) return 80;
    if (hay.indexOf(needle) > -1) return 60;
    var words = needle.split(' ').filter(Boolean);
    if (!words.length) return 0;
    var hits = words.filter(function (w) { return hay.indexOf(w) > -1; }).length;
    return hits === words.length ? 40 : hits ? 15 * hits / words.length : 0;
  }

  /* "25 MPa to psi" | "mpa → psi" | "kN/m2 in kPa" | "25MPa إلى psi" */
  function parseConversion(q) {
    var s = String(q).trim();
    var m = /^(-?[\d.,eE+]+)?\s*([^\s]+(?:\s*\/\s*[^\s]+)?)\s+(?:to|in|into|→|=>|إلى|الى)\s+([^\s]+(?:\s*\/\s*[^\s]+)?)$/i.exec(s);
    if (!m) return null;
    var val = m[1] ? parseFloat(m[1].replace(/,/g, '')) : 1;
    var from = m[2].trim(), to = m[3].trim();
    try {
      var a = ctx.registry.parseExpr(from), b = ctx.registry.parseExpr(to);
      if (U.dimKey(a.dim) !== U.dimKey(b.dim)) return null;
      return { value: isFinite(val) ? val : 1, from: from, to: to };
    } catch (e) { return null; }
  }

  function query(q, limit) {
    limit = limit || 24;
    var needle = norm(q);
    if (!needle) return { conversion: null, groups: [] };
    var out = [];
    var conv = parseConversion(q);

    (ctx.data.equations.equations || []).forEach(function (e) {
      var s = Math.max(
        score(e.id, needle),
        score(e.name, needle),
        score(e.formula, needle),
        score(e.discipline, needle),
        score(e.sub, needle),
        Math.max.apply(null, Object.keys(e.vars).map(function (k) { return score(k, needle); }).concat([0])) * 1.1
      );
      if (s > 0) out.push({ kind: 'eq', id: e.id, title: e.name, sub: e.formula, score: s + 6, route: '#/equation/' + e.id });
    });

    Object.keys(ctx.registry.byId).forEach(function (id) {
      var u = ctx.registry.byId[id];
      var s = Math.max(score(u.symbol, needle) * 1.05, score(u.name.en, needle), score(u.name.ar, needle), score(u.id, needle));
      if (s > 0) out.push({ kind: 'unit', id: u.id, title: u.symbol + ' — ' + u.name.en + ' / ' + u.name.ar, sub: u.category, catId: u.category, score: s, route: '#/convert?from=' + encodeURIComponent(u.id) });
    });

    ctx.paramsIdx.relations.forEach(function (r) {
      var s = Math.max(score(r.id, needle), score(r.label, needle), score(r.from, needle) * 0.9, score(r.to, needle) * 0.9, score(r.code, needle),
        (r.fromParam ? score(r.fromParam.sym, needle) : 0) * 1.2, (r.toParam ? score(r.toParam.sym, needle) : 0) * 1.1);
      if (s > 0) out.push({ kind: 'param', id: r.id, title: r.label, sub: r.formula, score: s + 4, route: '#/params?group=' + r.group + '&from=' + r.from + '&rel=' + r.id });
    });

    (ctx.data.calculators.calculators || []).forEach(function (c) {
      var s = Math.max(score(c.name, needle), score(c.desc, needle), score(c.id, needle), score(c.cat, needle) * 0.7);
      if (s > 0) out.push({ kind: 'calc', id: c.id, title: c.name, sub: c.desc, score: s + 3, route: '#/calc/' + c.id });
    });

    (ctx.data.materials.materials || []).forEach(function (m) {
      var s = Math.max(score(m.name, needle), score(m.id, needle), score(m.standard, needle) * 0.6);
      if (s > 0) out.push({ kind: 'material', id: m.id, title: m.name, sub: m.standard, score: s, route: '#/materials?open=' + m.id });
    });

    (ctx.data.constants.constants || []).concat(ctx.data.constants.coefficients || []).forEach(function (c) {
      var s = Math.max(score(c.name, needle), score(c.sym, needle), score(c.id, needle));
      if (s > 0) out.push({ kind: 'constant', id: c.id, title: c.name, sub: c.sym + ' = ' + c.v + ' ' + c.u, score: s, route: '#/constants?q=' + encodeURIComponent(c.sym) });
    });

    out.sort(function (a, b) { return b.score - a.score; });
    var groups = {};
    out.slice(0, 90).forEach(function (item) {
      (groups[item.kind] = groups[item.kind] || []).push(item);
    });
    var order = ['eq', 'calc', 'param', 'unit', 'material', 'constant'];
    var list = order.filter(function (k) { return groups[k]; }).map(function (k) {
      return { kind: k, items: groups[k].slice(0, limit) };
    });
    return { conversion: conv, groups: list, total: out.length };
  }

  var API = { init: init, query: query, parseConversion: parseConversion, norm: norm };
  root.EC = root.EC || {};
  root.EC.search = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
