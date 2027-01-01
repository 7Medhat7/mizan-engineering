/* Views: equation library, equation detail, solver, calculators. */
(function (root) {
  'use strict';
  var UI = root.EC.ui, app = UI.app, T = root.EC.i18n, STORE = root.EC.store,
      U = root.EC.units, X = root.EC.expr, S = root.EC.solver;
  var t = UI.t, loc = UI.loc, esc = UI.esc, $ = UI.$, $$ = UI.$$, on = UI.on;

  function eqById(id) { return app.data.equations.equations.filter(function (e) { return e.id === id; })[0]; }
  function calcById(id) { return app.data.calculators.calculators.filter(function (c) { return c.id === id; })[0]; }

  function texOf(eq) {
    try { var p = X.parseEquation(eq.formula); return X.toTex(p.lhs) + ' = ' + X.toTex(p.rhs); }
    catch (err) { return esc(eq.formula); }
  }

  /* ============================ equation library ============================ */
  function equations(q) {
    var list = app.data.equations.equations;
    var disc = q.disc || 'all';
    var status = q.status || 'all';
    var term = (q.q || '').toLowerCase();
    var filtered = list.filter(function (e) {
      if (disc !== 'all' && e.discipline !== disc) return false;
      if (status !== 'all' && e.status !== status) return false;
      if (term && (e.name.toLowerCase() + ' ' + e.id + ' ' + e.formula).indexOf(term) === -1) return false;
      return true;
    });
    var discs = Object.keys(list.reduce(function (a, e) { a[e.discipline] = 1; return a; }, {}));

    var html = UI.pageHead({
      title: t('equations'),
      sub: t('eqSub'),
      crumbs: [{ label: t('dashboard'), route: '#/dashboard' }, { label: t('equations') }]
    });
    html += '<div class="card" style="margin-bottom:var(--s4)"><div class="chips">' +
      '<button class="chip" data-disc="all" aria-pressed="' + (disc === 'all') + '">' + esc(t('allDisciplines')) + '</button>' +
      discs.map(function (d) {
        return '<button class="chip" data-disc="' + d + '" aria-pressed="' + (disc === d) + '">' + esc(UI.discName(d)) + '</button>';
      }).join('') +
      '<span style="width:1px;background:var(--border);margin-inline:6px"></span>' +
      ['all', 'verified', 'cited'].map(function (s) {
        return '<button class="chip" data-status="' + s + '" aria-pressed="' + (status === s) + '">' + esc(s === 'all' ? t('allStatuses') : t('status_' + s)) + '</button>';
      }).join('') +
      '</div></div>';

    html += '<div class="grid grid-3">' + (filtered.length ? filtered.map(function (e) {
      var fav = STORE.isFav('equation', e.id);
      return '<article class="eq-card" data-eq="' + e.id + '">' +
        '<div style="display:flex;gap:6px;align-items:center"><span class="badge badge-grey">' + esc(UI.discName(e.discipline)) + '</span>' + UI.statusBadge(e.status) + '</div>' +
        '<div class="name">' + esc(loc(e.name)) + '</div>' +
        '<div class="formula math">' + UI.math(texOf(e), false) + '</div>' +
        '<div class="foot"><span class="hint">' + esc(UI.symbols(Object.keys(e.vars))) + '</span>' +
        '<span style="margin-inline-start:auto" class="fav-btn" data-fav="' + e.id + '" title="' + esc(t('addFav')) + '">' +
        '<span style="color:' + (fav ? 'var(--amber)' : 'var(--text-3)') + '">' + UI.icon('star', 16) + '</span></span></div></article>';
    }).join('') : UI.emptyState('search', t('emptySearch'), t('emptySearchSub'))) + '</div>';

    app.afterRender = function () {
      $$('[data-disc]').forEach(function (b) { on(b, 'click', function () { location.hash = '#/equations?disc=' + b.getAttribute('data-disc') + '&status=' + status; }); });
      $$('[data-status]').forEach(function (b) { on(b, 'click', function () { location.hash = '#/equations?disc=' + disc + '&status=' + b.getAttribute('data-status'); }); });
      $$('[data-eq]').forEach(function (c) { on(c, 'click', function (ev) { if (ev.target.closest('[data-fav]')) return; location.hash = '#/equation/' + c.getAttribute('data-eq'); }); });
      $$('[data-fav]').forEach(function (b) {
        on(b, 'click', function (ev) {
          ev.stopPropagation();
          var id = b.getAttribute('data-fav'); var e = eqById(id);
          var now = STORE.toggleFav('equation', id, e.name);
          UI.toast(now ? t('addFav') : t('removeFav'), 'success');
          UI.render();
        });
      });
    };
    return html;
  }

  /* ============================ equation detail ============================ */
  function equationDetail(params, seg) {
    var e = eqById(seg[1]);
    if (!e) return UI.emptyState('search', t('notFound'), '');
    var fav = STORE.isFav('equation', e.id);
    var html = UI.pageHead({
      title: loc(e.name),
      crumbs: [{ label: t('equations'), route: '#/equations' }, { label: UI.discName(e.discipline) }],
      actions: '<a class="btn btn-sm btn-primary" href="#/solve/' + e.id + '">' + UI.icon('calculator', 15) + esc(t('openSolver')) + '</a>' +
        '<button class="btn btn-sm" id="dFav">' + UI.icon('star', 15) + esc(fav ? t('removeFav') : t('addFav')) + '</button>'
    });
    html += '<div class="grid split-main"><div>' +
      '<section class="card"><div class="card-head"><h3>' + esc(t('formula')) + '</h3><div class="spacer"></div>' + UI.kindBadge(e.kind) + UI.statusBadge(e.status) + '</div>' +
      '<div class="formula-box math">' + UI.math(texOf(e), true) + '</div>' +
      '<div class="mono" style="margin-top:var(--s3);color:var(--text-3)">' + esc(e.formula) + '</div>' +
      (e.dimNote ? '<div style="margin-top:var(--s3)">' + UI.warnBox(loc(e.dimNote), 'info') + '</div>' : '') +
      '</section>' +
      '<section class="card" style="margin-top:var(--s4)"><div class="card-head"><h3>' + esc(t('variables')) + '</h3></div>' +
      '<div class="table-wrap"><table class="data"><thead><tr><th>' + esc(t('variables')) + '</th><th>' + esc(t('unitOf')) + '</th><th>' + esc(t('classification')) + '</th></tr></thead><tbody>' +
      Object.keys(e.vars).map(function (k) {
        var v = e.vars[k];
        return '<tr><td><span class="mono">' + esc(k) + '</span> — ' + esc(loc(v.n)) + '</td><td>' + esc(UI.unitLabel(v.u) || '—') + '</td><td class="hint">' + esc(v.d || '—') + '</td></tr>';
      }).join('') + '</tbody></table></div></section>' +
      '<section class="card" style="margin-top:var(--s4)"><div class="card-head"><h3>' + esc(t('assumptions')) + '</h3></div><ul style="margin:0;padding-inline-start:18px;font-size:13px;color:var(--text-2)">' +
      (e.assume[app.lang] || e.assume.en).map(function (a) { return '<li>' + esc(a) + '</li>'; }).join('') + '</ul></section>' +
      '</div><div>' +
      '<section class="card"><div class="card-head"><h3>' + esc(t('workedExample')) + '</h3></div>' + exampleBlock(e) + '</section>' +
      '<section class="card" style="margin-top:var(--s4)"><div class="card-head"><h3>' + esc(t('references')) + '</h3></div><ul style="margin:0;padding-inline-start:18px;font-size:12.5px;color:var(--text-2)">' +
      (e.refs || []).map(function (r) { return '<li>' + esc(r) + '</li>'; }).join('') + '</ul></section>' +
      '<section class="card" style="margin-top:var(--s4)"><div class="card-head"><h3>' + esc(t('linkedEquations')) + '</h3></div><div class="list">' +
      related(e).map(function (r) {
        return '<div class="list-row" data-go="#/equation/' + r.id + '"><div class="grow"><div class="title truncate">' + esc(loc(r.name)) + '</div><div class="meta">' + esc(UI.discName(r.discipline)) + '</div></div></div>';
      }).join('') + '</div></section></div></div>';

    app.afterRender = function () {
      on($('#dFav'), 'click', function () { STORE.toggleFav('equation', e.id, e.name); UI.toast(fav ? t('removeFav') : t('addFav'), 'success'); UI.render(); });
      $$('[data-go]').forEach(function (el) { on(el, 'click', function () { location.hash = el.getAttribute('data-go').slice(1); }); });
    };
    return html;
  }

  function exampleBlock(e) {
    if (!e.ex) return '<p class="hint">—</p>';
    var inputs = e.ex.in || {};
    var target = Object.keys(e.vars).filter(function (k) { return inputs[k] === undefined; })[0];
    var typed = {};
    Object.keys(inputs).forEach(function (k) { typed[k] = { value: inputs[k], unit: e.vars[k].u }; });
    var res = target ? S.solve(e, target, typed, app.registry) : null;
    return '<div class="kv"><dt>' + esc(t('inputs')) + '</dt><dd class="mono">' +
      Object.keys(inputs).map(function (k) { return esc(k + ' = ' + inputs[k] + ' ' + (UI.unitLabel(e.vars[k].u) || '')); }).join(', ') + '</dd>' +
      '<dt>' + esc(t('solveFor')) + '</dt><dd class="mono">' + esc(target || '—') + '</dd>' +
      '<dt>' + esc(t('expected')) + '</dt><dd class="mono">' + esc(e.ex.out + ' ' + (UI.unitLabel(e.ex.u) || '')) + '</dd>' +
      '<dt>' + esc(t('result')) + '</dt><dd class="mono" style="color:var(--green-text)">' +
      (res && res.ok ? esc(U.fmt(res.value, 6) + ' ' + (UI.unitLabel(res.unit) || '')) : '—') + '</dd></div>';
  }
  function related(e) {
    return app.data.equations.equations.filter(function (x) {
      return x.id !== e.id && (x.sub === e.sub || x.discipline === e.discipline);
    }).slice(0, 4);
  }

  /* ============================ solver ============================ */
  function solver(params, seg) {
    var e = eqById(seg[1]);
    if (!e) return UI.emptyState('search', t('notFound'), '');
    var keys = Object.keys(e.vars);
    var target = params.for && e.vars[params.for] ? params.for : keys[0];

    var html = UI.pageHead({
      title: t('solveFor') + ': ' + loc(e.name),
      crumbs: [{ label: t('equations'), route: '#/equations' }, { label: loc(e.name), route: '#/equation/' + e.id }, { label: t('openSolver') }],
      actions: '<button class="btn btn-sm" id="sExample">' + esc(t('tryExample')) + '</button>'
    });
    html += '<div class="grid split-even">' +
      '<section class="card"><div class="card-head"><h3>' + esc(t('inputs')) + '</h3></div>' +
      '<div class="formula-box math" style="margin-bottom:var(--s4)">' + UI.math(texOf(e), true) + '</div>' +
      '<div class="field" style="margin-bottom:var(--s3)"><label for="sTarget">' + esc(t('solveFor')) + '</label>' +
      '<select class="select" id="sTarget">' + keys.map(function (k) {
        return '<option value="' + k + '"' + (k === target ? ' selected' : '') + '>' + esc(k + ' — ' + loc(e.vars[k].n)) + '</option>';
      }).join('') + '</select></div>' +
      '<div id="sFields"></div>' +
      '<button class="btn btn-primary" id="sGo" style="margin-top:var(--s4);width:100%">' + esc(t('calculate')) + '</button>' +
      '</section><section class="card" id="sResult"></section></div>';

    app.afterRender = function () {
      var tEl = $('#sTarget'), host = $('#sFields');
      function fields() {
        target = tEl.value;
        host.innerHTML = keys.filter(function (k) { return k !== target; }).map(function (k) {
          var v = e.vars[k];
          return '<div class="field" style="margin-bottom:var(--s3)"><label for="f_' + k + '">' + esc(k + ' — ' + loc(v.n)) + '</label>' +
            '<div class="input-group"><input class="input" id="f_' + k + '" data-var="' + k + '" inputmode="decimal" placeholder="0">' +
            '<select class="select" data-unit="' + k + '">' + unitOptionsFor(v.u) + '</select></div></div>';
        }).join('');
        $('#sResult').innerHTML = UI.emptyState('calculator', t('calculate'), '');
      }
      function run() {
        var inputs = {};
        var bad = null;
        $$('[data-var]').forEach(function (inp) {
          var k = inp.getAttribute('data-var');
          var raw = inp.value.trim();
          if (raw === '') { bad = k; return; }
          var unitEl = $('[data-unit="' + k + '"]');
          inputs[k] = { value: raw, unit: unitEl ? unitEl.value : e.vars[k].u };
        });
        if (bad) {
          $('#sResult').innerHTML = UI.warnBox(t('required') + ': ' + bad, 'danger');
          return;
        }
        var res = S.solve(e, target, inputs, app.registry);
        if (!res.ok) {
          $('#sResult').innerHTML = '<div class="card-head"><h3>' + esc(t('result')) + '</h3></div>' + UI.warnBox(res.error, 'danger');
          return;
        }
        renderSolverResult(res, e, target);
      }
      function renderSolverResult(res, e, target) {
        var warnings = (res.warnings || []).map(function (w) {
          return UI.warnBox(loc(w), w.level === 'warn' ? '' : 'info');
        }).join('');
        var dimRow = res.dimCheck.applicable
          ? (res.dimCheck.ok ? '<span class="badge badge-green">' + esc(t('dimensionsBalanced')) + '</span>'
            : '<span class="badge badge-red">' + esc(res.dimCheck.error || (res.dimCheck.leftLabel + ' ≠ ' + res.dimCheck.rightLabel)) + '</span>')
          : '<span class="badge badge-grey">' + esc(t('dimensionsSkip')) + '</span>';

        $('#sResult').innerHTML = '<div class="card-head"><div><h3>' + esc(t('result')) + '</h3>' +
          '<div class="sub">' + esc(res.method === 'numeric' ? t('numericSolution') : t('algebraicSolution')) + '</div></div>' +
          '<div class="spacer"></div>' + dimRow + '</div>' +
          '<div class="result-hero"><div class="hint">' + esc(target) + '</div>' +
          '<div class="result-value">' + U.fmt(res.value, app.precision) + ' <span class="u">' + esc(UI.unitLabel(res.unit) || '') + '</span></div>' +
          '<div class="chips" style="margin-top:var(--s3)"><button class="btn btn-sm btn-ghost" id="sCopy">' + UI.icon('copy', 14) + esc(t('copy')) + '</button>' +
          '<button class="btn btn-sm btn-ghost" id="sSave">' + UI.icon('plus', 14) + esc(t('saveHistory')) + '</button></div></div>' +
          warnings +
          '<div class="section-title">' + esc(t('formula')) + '</div><div class="formula-box math">' + UI.math(res.steps.formulaTex, true) + '</div>' +
          '<div class="section-title">' + esc(t('rearranged')) + '</div><div class="formula-box math">' + UI.math(res.steps.rearrangedTex, true) + '</div>' +
          (res.steps.substitutionTex ? '<div class="section-title">' + esc(t('substitution')) + '</div><div class="formula-box math">' + UI.math(res.steps.substitutionTex, true) + '</div>' : '') +
          ((res.notes && res.notes.length) ? '<div class="hint" style="margin-top:var(--s2)">' + esc(res.notes.join(' ')) + '</div>' : '') +
          '<div class="section-title">' + esc(t('equivalents')) + '</div><div class="table-wrap"><table class="data"><tbody>' +
          (res.alternatives || []).slice(0, 6).map(function (a) {
            return '<tr><td>' + esc(a.unit) + '</td><td class="num mono">' + U.fmt(a.value, 6) + '</td></tr>';
          }).join('') + '</tbody></table></div>';

        on($('#sCopy'), 'click', function () { UI.copy(U.fmt(res.value, app.precision) + ' ' + (UI.unitLabel(res.unit) || '')); });
        on($('#sSave'), 'click', function () {
          var inputs = {};
          $$('[data-var]').forEach(function (inp) { inputs[inp.getAttribute('data-var')] = inp.value; });
          STORE.addHistory({
            kind: 'equation', title: loc(e.name),
            route: '#/solve/' + e.id + '?for=' + target,
            resultText: U.fmt(res.value, app.precision) + ' ' + (UI.unitLabel(res.unit) || ''),
            inputs: inputs, output: res.value, equation: e.id, target: target
          });
          UI.toast(t('saveHistory'), 'success');
        });
      }
      on(tEl, 'change', fields);
      on($('#sGo'), 'click', function () {
        try { run(); } catch (err) {
          $('#sResult').innerHTML = UI.warnBox('Solver error: ' + err.message, 'danger');
          if (root.console) console.error(err);
        }
      });
      on($('#sExample'), 'click', function () {
        if (!e.ex) return;
        tEl.value = Object.keys(e.vars).filter(function (k) { return e.ex.in[k] === undefined; })[0];
        fields();
        Object.keys(e.ex.in).forEach(function (k) {
          var inp = $('[data-var="' + k + '"]');
          if (inp) inp.value = e.ex.in[k];
        });
        try { run(); } catch (err) {
          $('#sResult').innerHTML = UI.warnBox('Solver error: ' + err.message, 'danger');
          if (root.console) console.error(err);
        }
      });
      fields();
      // values can arrive in the URL so a solved calculation is shareable
      var wanted = Object.keys(e.vars).filter(function (k) { return k !== target; });
      var prefilled = 0;
      wanted.forEach(function (k) {
        var raw = params['v_' + k];
        if (raw === undefined) return;
        var inp = $('[data-var="' + k + '"]');
        if (inp) { inp.value = raw; prefilled++; }
      });
      if (prefilled && prefilled === wanted.length) {
        try { run(); } catch (err) {
          $('#sResult').innerHTML = UI.warnBox('Solver error: ' + err.message, 'danger');
        }
      }
    };
    return html;
  }

  function unitOptionsFor(unitExpr) {
    var dim;
    try { dim = U.dimKey(app.registry.parseExpr(unitExpr || '').dim); } catch (e) { dim = ''; }
    var out = '';
    if (!unitExpr) return '<option value="">—</option>';
    app.registry.categories.forEach(function (c) {
      if (U.dimKey(c.dim) !== dim) return;
      out += '<optgroup label="' + esc(loc(c.name)) + '">' + c.units.map(function (u) {
        return '<option value="' + esc(u.id) + '"' + (u.id === unitExpr ? ' selected' : '') + '>' + esc(u.symbol) + '</option>';
      }).join('') + '</optgroup>';
    });
    return out || '<option value="' + esc(unitExpr) + '">' + esc(unitExpr) + '</option>';
  }

  /* ============================ calculators ============================ */
  function calculators(params) {
    var cats = app.data.calculators.categories;
    var list = app.data.calculators.calculators;
    var cat = params.cat || 'all';
    var html = UI.pageHead({
      title: t('calculators'),
      sub: t('calcSub'),
      crumbs: [{ label: t('dashboard'), route: '#/dashboard' }, { label: t('calculators') }]
    });
    html += '<div class="card" style="margin-bottom:var(--s4)"><div class="chips">' +
      '<button class="chip" data-cat="all" aria-pressed="' + (cat === 'all') + '">' + esc(t('allDisciplines')) + '</button>' +
      cats.map(function (c) {
        return '<button class="chip" data-cat="' + c.id + '" aria-pressed="' + (cat === c.id) + '">' + esc(loc(c.name)) + ' (' + list.filter(function (x) { return x.cat === c.id; }).length + ')</button>';
      }).join('') + '</div></div>';
    var shown = cat === 'all' ? list : list.filter(function (c) { return c.cat === cat; });
    var byCat = {};
    shown.forEach(function (c) { (byCat[c.cat] = byCat[c.cat] || []).push(c); });
    html += Object.keys(byCat).map(function (cid) {
      var cn = cats.filter(function (x) { return x.id === cid; })[0];
      return '<div class="section-title">' + esc(cn ? loc(cn.name) : cid) + '</div><div class="grid grid-3">' +
        byCat[cid].map(function (c) {
          return '<article class="calc-card" data-calc="' + c.id + '"><span class="ico">' + UI.icon(cn && cn.icon || 'calculator', 18) + '</span>' +
            '<span class="name">' + esc(loc(c.name)) + '</span><span class="desc">' + esc(loc(c.desc)) + '</span></article>';
        }).join('') + '</div>';
    }).join('');

    app.afterRender = function () {
      $$('[data-cat]').forEach(function (b) { on(b, 'click', function () { location.hash = '#/calculators?cat=' + b.getAttribute('data-cat'); }); });
      $$('[data-calc]').forEach(function (c) { on(c, 'click', function () { location.hash = '#/calc/' + c.getAttribute('data-calc'); }); });
    };
    return html;
  }

  function fieldHtml(f) {
    if (f.type === 'select') {
      return '<div class="field" style="margin-bottom:var(--s3)"><label for="k_' + f.id + '">' + esc(loc(f.label)) + '</label>' +
        '<select class="select" id="k_' + f.id + '" data-field="' + f.id + '" data-kind="select">' +
        f.options.map(function (o) { return '<option value="' + esc(o.v) + '"' + (o.v === f.default ? ' selected' : '') + '>' + esc(loc(o.label)) + '</option>'; }).join('') +
        '</select></div>';
    }
    return '<div class="field" style="margin-bottom:var(--s3)"><label for="k_' + f.id + '">' + esc(loc(f.label)) + '</label>' +
      '<div class="input-group"><input class="input" id="k_' + f.id + '" data-field="' + f.id + '" inputmode="decimal" value="' + esc(f.default) + '">' +
      (f.unit ? '<span class="badge badge-grey" style="align-self:center;height:32px">' + esc(UI.unitLabel(f.unit) || f.unit) + '</span>' : '') +
      '</div></div>';
  }

  /* ============================ one calculator ============================ */
  function calculatorView(params, seg) {
    var c = calcById(seg[1]);
    if (!c) return UI.emptyState('search', t('notFound'), '');
    var cat = app.data.calculators.categories.filter(function (x) { return x.id === c.cat; })[0];
    var fav = STORE.isFav('calculator', c.id);

    var html = UI.pageHead({
      title: loc(c.name),
      sub: loc(c.desc),
      crumbs: [{ label: t('calculators'), route: '#/calculators' }, { label: cat ? loc(cat.name) : '' }],
      actions: '<button class="btn btn-sm" id="kFav">' + UI.icon('star', 15) + esc(fav ? t('removeFav') : t('addFav')) + '</button>' +
        '<button class="btn btn-sm" id="kPrint">' + UI.icon('print', 15) + esc(t('print')) + '</button>' +
        '<button class="btn btn-sm" id="kCsv">' + UI.icon('download', 15) + esc(t('exportCsv')) + '</button>'
    });
    html += '<div class="grid split-even">' +
      '<section class="card"><div class="card-head"><h3>' + esc(t('inputs')) + '</h3></div><div id="kFields">' +
      c.fields.map(function (f) { return fieldHtml(f); }).join('') +
      '</div><div id="kStrength"></div><div class="chips" style="margin-top:var(--s4)"><button class="btn btn-primary" id="kGo">' + esc(t('calculate')) + '</button>' +
      '<button class="btn btn-ghost" id="kSave">' + UI.icon('plus', 14) + esc(t('saveHistory')) + '</button></div></section>' +
      '<section class="card" id="kResult"></section></div>';

    app.afterRender = function () {
      var lastResult = null, lastInputs = null, lastValid = false;

      /* Concrete strength context: whatever strength the calculator takes, the other
         convention is shown beside it with the relationship named and classified. */
      var P = root.EC.params;
      function renderStrength(g) {
        var host = $('#kStrength');
        if (!host) return;
        var strengthField = c.fields.filter(function (f) { return f.id === 'fc' || f.id === 'fck' || f.id === 'fcu'; })[0];
        if (!strengthField) { host.innerHTML = ''; return; }
        var raw = g.display[strengthField.id];
        if (raw === null || raw === undefined || raw === '' || !isFinite(raw)) { host.innerHTML = ''; return; }
        var isCube = strengthField.id === 'fcu';
        var relId = isCube ? 'conc.fcu_to_fc' : 'conc.fc_to_fcu';
        var rel = (app.data.parameters.relations || app.data.parameters.parameters || []).filter(function (r) { return r.id === relId; })[0];
        if (!rel) { host.innerHTML = ''; return; }
        var out = P.apply(rel, Number(raw), 'MPa', null, app.registry, app.lang);
        if (!out || !out.ok) { host.innerHTML = ''; return; }
        var fromSym = isCube ? 'fcu' : "f'c";
        var toSym = isCube ? "f'c" : 'fcu';
        var codeId = STORE.get('defaultCode') || 'ACI318';
        var codeLabel = (app.data.codes.codes.filter(function (x) { return x.id === codeId; })[0] || {}).label || codeId;
        var cubeBased = /^(ECP203|BS8110|EN206)$/.test(codeId);
        host.innerHTML =
          '<div class="warn-box info" style="margin-top:var(--s3);display:block">' +
            '<div style="display:flex;align-items:center;gap:var(--s2);flex-wrap:wrap">' +
              '<strong style="font-size:12.5px">' + esc(t('strengthContext')) + '</strong>' +
              UI.kindBadge(rel.kind) +
              '<span class="badge badge-grey">' + esc(codeLabel) + '</span>' +
            '</div>' +
            '<div style="margin-top:6px;font-size:12.5px" class="mono">' + esc(fromSym) + ' ' + esc(U.fmt(Number(raw), app.precision)) + ' MPa &nbsp;→&nbsp; ' + esc(toSym) + ' ≈ ' + esc(U.fmt(out.value, app.precision)) + ' MPa</div>' +
            '<div class="hint" style="margin-top:4px">' + esc(loc(rel.label)) + ' — ' + esc(loc(rel.uncertainty || '')) + '</div>' +
            (cubeBased ? '<div class="hint" style="margin-top:2px">' + esc(t('cubePracticeNote')) + '</div>' : '') +
            '<a class="btn btn-sm btn-ghost" style="margin-top:var(--s2)" href="#/params?group=concrete&from=' + (isCube ? 'fcu' : 'fc') + '">' + esc(t('openParamConverter')) + '</a>' +
          '</div>';
      }
      function gather() {
        var si = {}, display = {}, bad = null;
        c.fields.forEach(function (f) {
          var el = $('[data-field="' + f.id + '"]');
          if (!el) return;
          if (f.type === 'select') { si[f.id] = el.value; display[f.id] = el.value; return; }
          var raw = el.value.trim();
          if (raw === '') { si[f.id] = null; display[f.id] = ''; return; }
          var n = U.parseNumber(raw);
          if (!isFinite(n)) { bad = f.id; el.setAttribute('aria-invalid', 'true'); return; }
          el.removeAttribute('aria-invalid');
          display[f.id] = n;
          var factor = 1;
          if (f.unit && f.unit !== '%' && f.unit !== '') {
            try { factor = app.registry.parseExpr(f.unit).factor; } catch (e) { factor = 1; }
          }
          si[f.id] = n * factor;
        });
        return { si: si, display: display, bad: bad };
      }
      function run(save) {
        var g = gather();
        renderStrength(g);
        if (g.bad) {
          lastResult = null; lastValid = false; lastInputs = null;
          var badField = c.fields.filter(function (f) { return f.id === g.bad; })[0];
          $('#kResult').innerHTML = '<div class="card-head"><h3>' + esc(t('outputs')) + '</h3></div>' +
            UI.warnBox(t('invalidField') + ' ' + (badField ? loc(badField.label) : g.bad) + '. ' + t('staleCleared'), 'danger');
          return;
        }
        var invalid = root.EC.calc.validate ? root.EC.calc.validate(c.id, g.si) : null;
        if (invalid) {
          lastResult = null; lastValid = false; lastInputs = null;
          var badEl = $('[data-field="' + invalid.field + '"]');
          if (badEl) badEl.setAttribute('aria-invalid', 'true');
          $('#kResult').innerHTML = '<div class="card-head"><h3>' + esc(t('outputs')) + '</h3></div>' +
            UI.warnBox(loc(invalid), 'danger');
          return;
        }
        var out = root.EC.calc.compute[c.id](g.si, app.registry);
        lastInputs = g.display;
        if (out.error) {
          $('#kResult').innerHTML = '<div class="card-head"><h3>' + esc(t('outputs')) + '</h3></div>' + UI.warnBox(loc(out.error), 'danger');
          return;
        }
        lastResult = out; lastValid = true;
        var rows = Object.keys(out.results).map(function (k) {
          var v = out.results[k];
          var label = c.outputs[k] ? loc(c.outputs[k]) : k;
          if (v.text) return '<tr><td>' + esc(label) + '</td><td class="num">' + esc(loc(v.text)) + '</td></tr>';
          var factor = 1;
          if (v.u && v.u !== '') { try { factor = app.registry.parseExpr(v.u).factor; } catch (e) { factor = 1; } }
          var display = v.v / factor;
          return '<tr><td>' + esc(label) + '</td><td class="num mono">' + U.fmt(display, app.precision) +
            (v.u ? ' <span class="hint">' + esc(UI.unitLabel(v.u) || v.u) + '</span>' : '') + '</td></tr>';
        }).join('');
        $('#kResult').innerHTML = '<div class="card-head"><h3>' + esc(t('outputs')) + '</h3><div class="spacer"></div><span class="badge badge-blue">' + esc(loc(cat ? cat.name : '')) + '</span></div>' +
          '<div class="table-wrap"><table class="data result-table"><tbody>' + rows + '</tbody></table></div>' +
          (out.steps && out.steps.length ? '<div class="section-title">' + esc(t('steps')) + '</div><div class="steps">' +
            out.steps.map(function (s, i) {
              return '<div class="step"><span class="n">' + (i + 1) + '</span><div><div class="txt">' + esc(loc(s)) + '</div></div></div>';
            }).join('') + '</div>' : '') +
          (out.warnings && out.warnings.length ? '<div class="section-title">' + esc(t('notes')) + '</div>' +
            out.warnings.map(function (w) { return UI.warnBox(loc(w), w.level === 'warn' ? '' : 'info'); }).join('') : '');
        if (save) {
          var firstKey = Object.keys(out.results)[0];
          var fv = out.results[firstKey];
          var txt = fv.text ? loc(fv.text) : U.fmt(fv.v, app.precision) + ' ' + (UI.unitLabel(fv.u) || '');
          // the stored route carries the inputs, so Reopen restores the calculation itself
          var qs = Object.keys(lastInputs).filter(function (k) { return lastInputs[k] !== '' && lastInputs[k] !== null; })
            .map(function (k) { return 'v_' + encodeURIComponent(k) + '=' + encodeURIComponent(lastInputs[k]); }).join('&');
          STORE.addHistory({
            kind: 'calculator', title: loc(c.name), route: '#/calc/' + c.id + (qs ? '?' + qs : ''),
            resultText: txt, inputs: lastInputs, output: fv.v
          });
          UI.toast(t('saveHistory'), 'success');
        }
      }
      on($('#kGo'), 'click', function () { run(false); });
      on($('#kSave'), 'click', function () { run(true); });
      on($('#kFav'), 'click', function () { STORE.toggleFav('calculator', c.id, c.name); UI.toast(fav ? t('removeFav') : t('addFav'), 'success'); UI.render(); });
      on($('#kPrint'), 'click', function () { root.print(); });
      on($('#kCsv'), 'click', function () {
        if (!lastResult || !lastValid) { UI.toast(t('calculate') + ' ' + t('required'), 'warn'); return; }
        var stamp = new Date().toISOString();
        var head = [t('csvCalculator'), t('csvParameter'), t('csvValue'), t('csvUnit'), t('csvSi'), t('csvDirection'), t('csvTimestamp')];
        var rows = [[t('disclaimer')], [''], head, [c.id, loc(c.name), '', '', '', '', stamp]];
        c.fields.forEach(function (f) {
          if (f.type === 'select') return;
          var shown = lastInputs[f.id];
          if (shown === undefined || shown === '') return;
          var si = null;
          try { si = f.unit ? shown * app.registry.parseExpr(f.unit).factor : shown; } catch (e) { si = null; }
          rows.push([c.id, loc(f.label), shown, f.unit ? UI.unitLabel(f.unit) : t('dimensionless'), si === null ? '' : si, t('csvInput'), stamp]);
        });
        Object.keys(lastResult.results).forEach(function (k) {
          var v = lastResult.results[k];
          if (v.v === undefined) { rows.push([c.id, c.outputs[k] ? loc(c.outputs[k]) : k, v.text ? loc(v.text) : '', '', '', t('csvOutput'), stamp]); return; }
          rows.push([c.id, c.outputs[k] ? loc(c.outputs[k]) : k, v.v, v.u ? UI.unitLabel(v.u) : t('dimensionless'), v.v, t('csvOutput'), stamp]);
        });
        var csv = rows.map(function (r) { return r.map(function (x) { return '"' + String(x === undefined ? '' : x).replace(/"/g, '""') + '"'; }).join(','); }).join('\n');
        var blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = c.id + '.csv'; a.click();
        URL.revokeObjectURL(a.href);
      });
      // a reopened history entry carries its inputs as v_<field> in the URL
      var prefilled = 0;
      c.fields.forEach(function (f) {
        var raw = params['v_' + f.id];
        if (raw === undefined || raw === '') return;
        var inp = $('[data-field="' + f.id + '"]');
        if (inp) { inp.value = raw; prefilled++; }
      });
      $$('[data-field]').forEach(function (el) { on(el, 'input', function () { if (lastResult) run(false); }); });
      run(false);
      if (prefilled) UI.toast(t('inputsRestored'), 'info');
    };
    return html;
  }

  UI.register('equations', equations);
  UI.register('equation', equationDetail);
  UI.register('solve', solver);
  UI.register('calculators', calculators);
  UI.register('calc', calculatorView);
})(typeof window !== 'undefined' ? window : globalThis);
