/* Views: dashboard, unit converter, engineering parameter converter. */
(function (root) {
  'use strict';
  var UI = root.EC.ui, app = UI.app, T = root.EC.i18n, STORE = root.EC.store,
      U = root.EC.units, S = root.EC.solver, P = root.EC.params, CH = UI.CH;
  var t = UI.t, loc = UI.loc, esc = UI.esc, $ = UI.$, $$ = UI.$$, on = UI.on;

  function disciplineCounts() {
    var by = {};
    app.data.equations.equations.forEach(function (e) { by[e.discipline] = (by[e.discipline] || 0) + 1; });
    return by;
  }
  function calcCounts() {
    var by = {};
    app.data.calculators.calculators.forEach(function (c) { by[c.cat] = (by[c.cat] || 0) + 1; });
    return by;
  }

  /* ============================ dashboard ============================ */
  function dashboard() {
    var eqs = app.data.equations.equations;
    var calcs = app.data.calculators.calculators;
    var units = Object.keys(app.registry.byId).length;
    var history = STORE.get('history');
    var favs = STORE.get('favorites');
    var disc = disciplineCounts();
    var discList = Object.keys(disc).sort(function (a, b) { return disc[b] - disc[a]; });
    var verif = { verified: 0, cited: 0, unverified: 0 };
    eqs.forEach(function (e) { verif[e.status] = (verif[e.status] || 0) + 1; });

    /* activity: last 14 days of saved calculations */
    var days = [], counts = [];
    var now = new Date();
    for (var d = 13; d >= 0; d--) {
      var day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - d);
      days.push(day.toLocaleDateString(app.lang === 'ar' ? 'ar-EG' : 'en-GB', { day: '2-digit', month: 'short' }));
      counts.push(history.filter(function (h) {
        var hd = new Date(h.ts);
        return hd.getFullYear() === day.getFullYear() && hd.getMonth() === day.getMonth() && hd.getDate() === day.getDate();
      }).length);
    }
    var totalActivity = counts.reduce(function (a, b) { return a + b; }, 0);

    var activityCard = '<section class="card"><div class="card-head"><div><h3>' + esc(t('activityTitle')) + '</h3><div class="sub">' + esc(t('activitySub')) + '</div></div>' +
      '<div class="spacer"></div><span class="badge badge-blue">' + totalActivity + '</span></div>' +
      (totalActivity ? CH.area(counts, days, { label: t('activityTitle') }) :
        UI.emptyState('clock', t('emptyHistory'), t('emptyHistorySub'), '<a class="btn btn-sm" href="#/calculators">' + esc(t('calculators')) + '</a>')) +
      '</section>';

    var coverageCard = '<section class="card"><div class="card-head"><div><h3>' + esc(t('coverageTitle')) + '</h3><div class="sub">' + esc(t('coverageSub')) + '</div></div>' +
      '<div class="spacer"></div><span class="mono" style="color:var(--text-2)">' + eqs.length + ' + ' + calcs.length + '</span></div>' +
      CH.hbars(discList.map(function (k) { return { label: UI.discName(k), value: disc[k] }; }), eqs.length) +
      '</section>';

    var verifyCard = '<section class="card"><div class="card-head"><div><h3>' + esc(t('verifyTitle')) + '</h3><div class="sub">' + esc(t('verifySub')) + '</div></div></div>' +
      CH.donut([
        { label: t('status_verified'), value: verif.verified, color: '#16A34A' },
        { label: t('status_cited'), value: verif.cited, color: '#3B82F6' },
        { label: t('status_unverified'), value: verif.unverified, color: '#F59E0B' }
      ], String(eqs.length), t('kpiEquations')) +
      '<div class="legend" style="justify-content:center;margin-top:var(--s3)">' +
      '<span><i style="background:#16A34A"></i>' + esc(t('status_verified')) + ' ' + verif.verified + '</span>' +
      '<span><i style="background:#3B82F6"></i>' + esc(t('status_cited')) + ' ' + verif.cited + '</span>' +
      (verif.unverified ? '<span><i style="background:#F59E0B"></i>' + esc(t('status_unverified')) + ' ' + verif.unverified + '</span>' : '') +
      '</div></section>';

    var vByDisc = discList.slice(0, 6);
    var radarCard = '<section class="card"><div class="card-head"><div><h3>' + esc(t('verifyByDisc')) + '</h3><div class="sub">' + esc(t('verifyByDiscSub')) + '</div></div></div>' +
      CH.stackedBars(vByDisc.map(function (k) { return UI.discName(k).slice(0, 8); }), [
        { label: t('status_verified'), values: vByDisc.map(function (k) { return eqs.filter(function (e) { return e.discipline === k && e.status === 'verified'; }).length; }), color: '#16A34A' },
        { label: t('status_cited'), values: vByDisc.map(function (k) { return eqs.filter(function (e) { return e.discipline === k && e.status !== 'verified'; }).length; }), color: '#3B82F6' }
      ], { label: t('verifyByDisc') }) +
      '<div class="legend" style="justify-content:center"><span><i style="background:#16A34A"></i>' + esc(t('status_verified')) + '</span><span><i style="background:#3B82F6"></i>' + esc(t('status_cited')) + '</span></div>' +
      '</section>';

    var cc = calcCounts();
    void cc;
    var ccList = Object.keys(cc).sort(function (a, b) { return cc[b] - cc[a]; }).slice(0, 6);
    var catName = function (id) {
      var c = app.data.calculators.categories.filter(function (x) { return x.id === id; })[0];
      return c ? loc(c.name) : id;
    };
    var groupedCard = '<section class="card"><div class="card-head"><div><h3>' + esc(t('calcByCat')) + '</h3><div class="sub">' + esc(t('calcSub')) + '</div></div></div>' +
      CH.groupedBars(ccList.map(function (k) { return catName(k).slice(0, 8); }),
        [{ values: ccList.map(function (k) { return cc[k]; }), color: '#3B82F6' }], { label: t('calculators') }) +
      '<div class="legend" style="justify-content:center"><span><i style="background:#3B82F6"></i>' + esc(t('calculators')) + '</span></div></section>';

    var quick = '<section class="card"><div class="card-head"><div><h3>' + esc(t('quickTitle')) + '</h3><div class="sub">' + esc(t('quickSub')) + '</div></div></div>' +
      '<div class="grid split-half" style="gap:var(--s2)">' +
      '<div class="field"><label for="qVal">' + esc(t('value')) + '</label><input class="input" id="qVal" value="25" inputmode="decimal"></div>' +
      '<div class="field"><label for="qFrom">' + esc(t('from')) + '</label><select class="select" id="qFrom">' + unitOptions('MPa') + '</select></div>' +
      '<div class="field"><label for="qTo">' + esc(t('to')) + '</label><select class="select" id="qTo">' + unitOptions('psi') + '</select></div>' +
      '<div class="field"><label>&nbsp;</label><button class="btn btn-primary" id="qGo">' + esc(t('convertBtn')) + '</button></div></div>' +
      '<div class="result-hero" style="margin-top:var(--s4)"><div class="result-value" id="qOut">—</div><div class="hint" id="qHint"></div></div></section>';

    var recent = history.slice(0, 5);
    var recentCard = '<section class="card"><div class="card-head"><div><h3>' + esc(t('recentTitle')) + '</h3></div><div class="spacer"></div><a class="btn btn-sm btn-ghost" href="#/history">' + esc(t('showAll')) + '</a></div>' +
      (recent.length ? '<div class="list">' + recent.map(function (h) {
        return '<div class="list-row" data-go="' + esc(h.route || '#/history') + '"><div class="grow"><div class="title truncate">' + esc(loc(h.title)) + '</div>' +
          '<div class="meta">' + esc(new Date(h.ts).toLocaleString(app.lang === 'ar' ? 'ar-EG' : 'en-GB')) + '</div></div>' +
          '<span class="mono">' + esc(h.resultText || '') + '</span></div>';
      }).join('') + '</div>' : UI.emptyState('clock', t('emptyHistory'), t('emptyHistorySub'))) + '</section>';

    var popular = ['beam_ss', 'concrete_mix', 'head_loss', 'rebar_quantity', 'section_rect', 'rc_beam_flexure'];
    var popularCard = '<section class="card"><div class="card-head"><div><h3>' + esc(t('popularTitle')) + '</h3></div><div class="spacer"></div><a class="btn btn-sm btn-ghost" href="#/calculators">' + esc(t('showAll')) + '</a></div>' +
      '<div class="list">' + popular.map(function (id) {
        var c = app.data.calculators.calculators.filter(function (x) { return x.id === id; })[0];
        if (!c) return '';
        return '<div class="list-row" data-go="#/calc/' + c.id + '"><span style="color:var(--accent)">' + UI.icon('calculator', 18) + '</span>' +
          '<div class="grow"><div class="title truncate">' + esc(loc(c.name)) + '</div><div class="meta truncate">' + esc(loc(c.desc)) + '</div></div></div>';
      }).join('') + '</div></section>';

    var favCard = '<section class="card"><div class="card-head"><div><h3>' + esc(t('favTitle')) + '</h3></div><div class="spacer"></div><a class="btn btn-sm btn-ghost" href="#/favorites">' + esc(t('showAll')) + '</a></div>' +
      (favs.length ? '<div class="list">' + favs.slice(0, 5).map(function (f) {
        return '<div class="list-row" data-go="' + esc(favRoute(f)) + '"><span style="color:var(--amber)">' + UI.icon('star', 16) + '</span><div class="grow"><div class="title truncate">' + esc(loc(f.label)) + '</div></div></div>';
      }).join('') + '</div>' : UI.emptyState('star', t('emptyFav'), t('emptyFavSub'))) + '</section>';

    var html = UI.pageHead({
      title: t('dashboard'),
      sub: t('dashboardSub'),
      actions: '<a class="btn btn-sm" href="#/convert">' + UI.icon('swap', 15) + esc(t('convert')) + '</a>' +
        '<a class="btn btn-sm" href="#/equations">' + UI.icon('sigma', 15) + esc(t('equations')) + '</a>'
    }) +
      '<div class="kpi-row">' +
      kpi('sigma', t('kpiEquations'), eqs.length, t('inDisc', { n: Object.keys(disc).length })) +
      kpi('calculator', t('kpiCalculators'), calcs.length, t('inCats', { n: Object.keys(cc).length })) +
      kpi('swap', t('kpiUnits'), units, t('inCats', { n: app.data.units.categories.length })) +
      kpi('clock', t('kpiHistory'), history.length, favs.length + ' ' + t('favTitle').toLowerCase()) +
      '</div>' +
      '<div class="dash-grid">' + activityCard + coverageCard + '</div>' +
      '<div class="dash-grid-3">' + verifyCard + radarCard + groupedCard + '</div>' +
      '<div class="dash-grid" style="margin-top:var(--s4)">' + quick + recentCard + '</div>' +
      '<div class="dash-grid" style="margin-top:var(--s4)">' + popularCard + favCard + '</div>';

    UI.app.afterRender = function () {
      $$('[data-go]').forEach(function (el) { on(el, 'click', function () { location.hash = el.getAttribute('data-go').slice(1); }); });
      var v = $('#qVal'), f = $('#qFrom'), to = $('#qTo');
      function upd() {
        try {
          var r = app.registry.convert(U.parseNumber(v.value), f.value, to.value, app.lang);
          $('#qOut').innerHTML = UI.num(r.value) + ' <span class="u">' + esc(UI.unitLabel(to.value)) + '</span>';
          $('#qHint').textContent = '1 ' + UI.unitLabel(f.value) + ' = ' + U.fmt(r.factor, 8) + ' ' + UI.unitLabel(to.value);
        } catch (e) {
          $('#qOut').textContent = '—';
          $('#qHint').textContent = t('incompatible');
        }
      }
      on(v, 'input', upd); on(f, 'change', upd); on(to, 'change', upd);
      on($('#qGo'), 'click', function () { location.hash = '#/convert?from=' + encodeURIComponent(f.value) + '&to=' + encodeURIComponent(to.value) + '&value=' + encodeURIComponent(v.value); });
      upd();
    };
    return html;
  }
  function kpi(ico, label, value, foot) {
    return '<div class="kpi"><div class="kpi-top">' + UI.icon(ico, 15) + '<span>' + esc(label) + '</span></div>' +
      '<div class="kpi-value">' + value + '</div><div class="kpi-foot">' + esc(foot) + '</div></div>';
  }
  function favRoute(f) {
    if (f.type === 'equation') return '#/equation/' + f.id;
    if (f.type === 'calculator') return '#/calc/' + f.id;
    if (f.type === 'conversion') return '#/convert?from=' + encodeURIComponent(f.meta.from) + '&to=' + encodeURIComponent(f.meta.to);
    return '#/dashboard';
  }

  /* ============================ unit converter ============================ */
  function unitOptions(selected, filterDim) {
    var out = '';
    app.registry.categories.forEach(function (c) {
      if (filterDim && U.dimKey(c.dim) !== filterDim) return;
      out += '<optgroup label="' + esc(loc(c.name)) + '">' + c.units.map(function (u) {
        return '<option value="' + esc(u.id) + '"' + (u.id === selected ? ' selected' : '') + '>' +
          esc(u.symbol + ' — ' + loc(u.name)) + '</option>';
      }).join('') + '</optgroup>';
    });
    return out;
  }

  function convert(params) {
    var from = params.from || 'MPa';
    var to = params.to || 'psi';
    var value = params.value !== undefined ? params.value : '25';
    var precision = params.precision || STORE.get('precision');

    var html = UI.pageHead({
      title: t('convert'),
      sub: t('paramsSub').replace(/.*/, '') || '',
      crumbs: [{ label: t('dashboard'), route: '#/dashboard' }, { label: t('convert') }],
      actions: '<button class="btn btn-sm" id="cSwap">' + UI.icon('swap', 15) + esc(t('swap')) + '</button>'
    });
    html = UI.pageHead({
      title: t('convert'),
      crumbs: [{ label: t('dashboard'), route: '#/dashboard' }, { label: t('convert') }],
      actions: '<button class="btn btn-sm" id="cSwap">' + UI.icon('swap', 15) + esc(t('swap')) + '</button>' +
        '<button class="btn btn-sm" id="cSave">' + UI.icon('plus', 15) + esc(t('saveHistory')) + '</button>'
    });
    html += '<div class="grid split-main">' +
      '<section class="card">' +
      '<div class="field" style="margin-bottom:var(--s3)"><label for="cVal">' + esc(t('value')) + '</label>' +
      '<input class="input" id="cVal" inputmode="decimal" value="' + esc(value) + '" aria-describedby="cErr"></div>' +
      '<div class="convert-grid">' +
      '<div class="field"><label for="cFrom">' + esc(t('from')) + '</label><select class="select" id="cFrom">' + unitOptions(from) + '</select></div>' +
      '<button class="swap-btn" id="cSwap2" aria-label="' + esc(t('swap')) + '">' + UI.icon('swap', 18) + '</button>' +
      '<div class="field"><label for="cTo">' + esc(t('to')) + '</label><select class="select" id="cTo">' + unitOptions(to) + '</select></div>' +
      '</div>' +
      '<div class="input-group" style="margin-top:var(--s3);max-width:260px"><span class="label" style="align-self:center">' + esc(t('precision')) + '</span>' +
      '<select class="select" id="cPrec">' + [3, 4, 5, 6, 8, 10].map(function (p) { return '<option' + (p === precision ? ' selected' : '') + '>' + p + '</option>'; }).join('') + '</select></div>' +
      '<label id="cDiffWrap" hidden style="display:flex;gap:8px;align-items:center;margin-top:var(--s3);font-size:12.5px">' +
        '<input type="checkbox" id="cDiff"> <span>' + esc(t('tempDifference')) + '</span></label>' +
      '<div id="cResult"></div>' +
      '</section>' +
      '<section class="card"><div class="card-head"><h3>' + esc(t('equivalents')) + '</h3></div><div id="cEquiv"></div></section>' +
      '</div>';
    html += '<section class="card" style="margin-top:var(--s4)"><div class="card-head"><h3>' + esc(t('steps')) + '</h3></div><div id="cSteps"></div></section>';

    UI.app.afterRender = function () {
      var vEl = $('#cVal'), fEl = $('#cFrom'), tEl = $('#cTo'), pEl = $('#cPrec');
      var last = null;
      var allowCrossKind = false, tempDiff = false;
      function run(push) {
        var raw = vEl.value;
        var v = U.parseNumber(raw);
        if (!isFinite(v)) {
          vEl.setAttribute('aria-invalid', 'true');
          $('#cResult').innerHTML = '<div class="error-text" style="margin-top:var(--s4)">' + esc(t('invalidNumber')) + '</div>';
          $('#cEquiv').innerHTML = ''; $('#cSteps').innerHTML = '';
          return;
        }
        vEl.removeAttribute('aria-invalid');
        var prec = parseInt(pEl.value, 10);
        // the difference switch only exists for a temperature scale with an origin
        var fromUnit = app.registry.get(fEl.value);
        var diffWrap = $('#cDiffWrap');
        if (diffWrap) diffWrap.hidden = !(fromUnit && fromUnit.category === 'temperature');
        var res;
        try {
          res = app.registry.convert(v, fEl.value, tEl.value, app.lang, { allowCrossKind: allowCrossKind, difference: tempDiff });
        } catch (e) {
          if (e.code === 'KIND_MISMATCH') {
            $('#cResult').innerHTML = '<div class="warn-box danger" style="margin-top:var(--s4)">' + UI.icon('alert', 16) + '<div>' +
              esc(t('kindMismatch')) + ' ' + esc(e.message) + '</div></div>' +
              '<button class="btn btn-sm btn-ghost" id="cCrossKind" style="margin-top:var(--s2)">' + esc(t('convertAnyway')) + '</button>';
            $('#cEquiv').innerHTML = ''; $('#cSteps').innerHTML = '';
            on($('#cCrossKind'), 'click', function () { allowCrossKind = true; run(false); });
            return;
          }
          $('#cResult').innerHTML = '<div class="warn-box danger" style="margin-top:var(--s4)">' + UI.icon('alert', 16) + '<div>' + esc(t('incompatible')) + ' ' + esc(e.message) + '</div></div>';
          $('#cEquiv').innerHTML = ''; $('#cSteps').innerHTML = '';
          return;
        }
        last = { v: v, from: fEl.value, to: tEl.value, res: res };
        $('#cResult').innerHTML =
          '<div class="result-hero"><div class="hint"><bdi dir="ltr">' + esc(U.fmt(v, prec)) + ' ' + esc(UI.unitLabel(fEl.value)) + ' =</bdi></div>' +
          '<div class="result-value">' + U.fmt(res.value, prec) + ' <span class="u">' + esc(UI.unitLabel(tEl.value)) + '</span></div>' +
          '<div class="chips" style="margin-top:var(--s3)">' + (res.exact ? '<span class="badge badge-green">' + esc(t('exactConv')) + '</span>' : '<span class="badge badge-amber">' + esc(t('approxConv')) + '</span>') +
          '<span class="badge badge-grey">' + esc(U.dimLabelIn ? U.dimLabelIn(res.dim, app.lang) : res.dimLabel) + '</span>' +
          '<button class="btn btn-sm btn-ghost" id="cCopy">' + UI.icon('copy', 14) + esc(t('copy')) + '</button></div></div>' +
          (res.affine ? '<div class="hint" style="margin-top:var(--s2)">' + esc(t('affineNote')) + '</div>' : '') +
          (res.difference ? '<div class="hint" style="margin-top:var(--s2)">' + esc(t('differenceNote')) + '</div>' : '') +
          (allowCrossKind ? '<div class="warn-box danger" style="margin-top:var(--s2)">' + esc(t('crossKindWarning')) + '</div>' : '');
        on($('#cCopy'), 'click', function () { UI.copy(U.fmt(res.value, prec) + ' ' + UI.unitLabel(tEl.value)); });

        $('#cSteps').innerHTML = res.steps.map(function (s, i) {
          return '<div class="step"><span class="n">' + (i + 1) + '</span><div><div class="lbl">' + esc(s.label) + '</div><div class="txt">' + esc(s.text) + '</div></div></div>';
        }).join('');

        var compat = app.registry.compatible(fEl.value).filter(function (u) { return u.id !== tEl.value && u.id !== fEl.value; }).slice(0, 10);
        $('#cEquiv').innerHTML = '<div class="table-wrap"><table class="data"><thead><tr><th>' + esc(t('unitCol')) + '</th><th class="num">' + esc(t('value')) + '</th></tr></thead><tbody>' +
          compat.map(function (u) {
            var val;
            try { val = app.registry.convert(v, fEl.value, u.id).value; } catch (e) { return ''; }
            return '<tr><td>' + esc(u.symbol + '  ') + '<span class="hint">' + esc(loc(u.name)) + '</span></td><td class="num mono">' + U.fmt(val, prec) + '</td></tr>';
          }).join('') + '</tbody></table></div>';
        if (UI.labelTables) UI.labelTables($('#cEquiv'));

        if (push) {
          STORE.addHistory({
            kind: 'conversion', title: 'Unit conversion: ' + UI.unitLabel(fEl.value) + ' → ' + UI.unitLabel(tEl.value),
            route: '#/convert?from=' + encodeURIComponent(fEl.value) + '&to=' + encodeURIComponent(tEl.value) + '&value=' + encodeURIComponent(v),
            resultText: U.fmt(res.value, prec) + ' ' + UI.unitLabel(tEl.value),
            inputs: { value: v, from: fEl.value, to: tEl.value }, output: res.value
          });
          UI.toast(t('saveHistory'), 'success');
        }
      }
      on(vEl, 'input', function () { run(false); });
      on(fEl, 'change', function () { run(false); });
      on(tEl, 'change', function () { run(false); });
      on(pEl, 'change', function () { STORE.set('precision', parseInt(pEl.value, 10)); app.precision = parseInt(pEl.value, 10); run(false); });
      var diffBox = $('#cDiff');
      if (diffBox) on(diffBox, 'change', function () { tempDiff = this.checked; run(false); });
      function swap() {
        var a = fEl.value, b = tEl.value;
        fEl.value = b; tEl.value = a;
        run(false);
      }
      on($('#cSwap'), 'click', swap); on($('#cSwap2'), 'click', swap);
      on($('#cSave'), 'click', function () { if (last) run(true); });
      run(false);
    };
    return html;
  }

  /* ============================ parameter converter ============================ */
  function paramsView(q) {
    var groups = app.data.parameters.groups;
    var gid = q.group || groups[0].id;
    var g = groups.filter(function (x) { return x.id === gid; })[0] || groups[0];
    var fromId = q.from || g.params[0].id;
    var fromP = g.params.filter(function (p) { return p.id === fromId; })[0] || g.params[0];
    var value = q.value !== undefined ? q.value : '30';

    var html = UI.pageHead({
      title: t('params'),
      sub: t('paramsSub'),
      crumbs: [{ label: t('dashboard'), route: '#/dashboard' }, { label: t('params') }],
      actions: '<a class="btn btn-sm btn-primary" href="#/derived?group=' + esc(gid) + '&from=' + esc(fromId) + '&value=' + encodeURIComponent(value) + '">' + UI.icon('sliders', 15) + esc(t('openDerived')) + '</a>'
    });

    html += '<div class="grid split-wide">' +
      '<section class="card">' +
      '<div class="field" style="margin-bottom:var(--s3)"><label for="pGroup">' + esc(t('category')) + '</label>' +
      '<select class="select" id="pGroup">' + groups.map(function (x) {
        return '<option value="' + x.id + '"' + (x.id === g.id ? ' selected' : '') + '>' + esc(loc(x.name)) + '</option>';
      }).join('') + '</select></div>' +
      '<div class="field" style="margin-bottom:var(--s3)"><label for="pFrom">' + esc(t('pickParam')) + '</label>' +
      '<select class="select" id="pFrom">' + g.params.map(function (p) {
        return '<option value="' + p.id + '"' + (p.id === fromP.id ? ' selected' : '') + '>' + esc(p.sym + ' — ' + loc(p.name)) + '</option>';
      }).join('') + '</select></div>' +
      '<div class="field"><label for="pVal">' + esc(t('value')) + '</label>' +
      '<div class="input-group"><input class="input" id="pVal" inputmode="decimal" value="' + esc(value) + '">' +
      '<select class="select" id="pUnit" aria-label="' + esc(t('unitOf')) + '">' + unitOptions(fromP.unit) + '</select></div></div>' +
      (fromP.note ? '<div class="hint" style="margin-top:var(--s2)">' + esc(loc(fromP.note)) + '</div>' : '') +
      '<div class="section-title">' + esc(t('method')) + '</div><div id="pRels" class="list"></div>' +
      '</section>' +
      '<section class="card" id="pResult"></section></div>';

    UI.app.afterRender = function () {
      var gEl = $('#pGroup'), fEl = $('#pFrom'), vEl = $('#pVal'), uEl = $('#pUnit');
      var selected = q.rel || null;
      function relList() {
        var rels = P.relationsFrom(app.paramsIdx, gEl.value, fEl.value);
        var host = $('#pRels');
        if (!rels.length) {
          host.innerHTML = '<div class="hint">' + esc(t('noConversion')) + '</div>';
          return;
        }
        host.innerHTML = rels.map(function (r) {
          return '<button class="list-row" data-rel="' + r.id + '"' + (r.id === selected ? ' style="border-color:var(--accent)"' : '') + '>' +
            '<div class="grow"><div class="title truncate">' + esc(loc(r.label)) + '</div>' +
            '<div class="meta truncate">' + (r.formula ? '<span class="math">' + UI.math(UI.formulaTex(r.formula), false) + '</span>' : esc(r.code || '')) + '</div></div>' + UI.kindBadge(r.kind) + '</button>';
        }).join('');
        $$('[data-rel]', host).forEach(function (b) {
          on(b, 'click', function () { selected = b.getAttribute('data-rel'); relList(); showResult(); });
        });
      }
      function showResult() {
        var host = $('#pResult');
        var rels = P.relationsFrom(app.paramsIdx, gEl.value, fEl.value);
        if (!selected && rels.length) selected = rels[0].id;
        var rel = rels.filter(function (r) { return r.id === selected; })[0];
        var v = U.parseNumber(vEl.value);
        if (!isFinite(v)) { host.innerHTML = UI.warnBox(t('invalidNumber'), 'danger'); return; }
        if (!rel) { host.innerHTML = '<div class="card-head"><h3>' + esc(t('relation')) + '</h3></div>' + UI.emptyState('sliders', t('noConversion'), ''); return; }

        var out = P.apply(rel, v, uEl.value, null, app.registry, app.lang);
        var head = '<div class="card-head"><div><h3>' + esc(loc(rel.label)) + '</h3><div class="sub">' + esc(rel.code || '') + '</div></div><div class="spacer"></div>' + UI.kindBadge(rel.kind) + '</div>';

        if (!out.ok) {
          host.innerHTML = head + UI.warnBox(out.error, out.informational ? 'info' : 'danger') +
            '<div class="section-title">' + esc(t('conditions')) + '</div><ul>' + (rel.conditions ? rel.conditions[app.lang].map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('') : '') + '</ul>' +
            '<div class="section-title">' + esc(t('references')) + '</div><ul>' + (rel.refs || []).map(function (r) { return '<li class="hint">' + esc(r) + '</li>'; }).join('') + '</ul>';
          return;
        }

        var toP = rel.toParam;
        host.innerHTML = head +
          '<div class="result-hero"><div class="hint">' + esc(UI.unitLabel(rel.fromParam.unit)) + ' → ' + esc(toP ? loc(toP.name) : '') + '</div>' +
          '<div class="result-value">' + U.fmt(out.value, app.precision) + ' <span class="u">' + esc(UI.unitLabel(toP ? toP.unit : '')) + '</span></div></div>' +
          '<div style="margin-top:var(--s3)">' + UI.warnBox(P.warningFor(rel, app.lang), rel.kind === 'exact' ? 'info' : '') + '</div>' +
          (rel.uncertainty ? '<div class="section-title">' + esc(t('uncertainty')) + '</div><p class="hint">' + esc(loc(rel.uncertainty)) + '</p>' : '') +
          '<div class="section-title">' + esc(t('steps')) + '</div><div class="steps">' +
          (out.steps || []).map(function (s, i) {
            return '<div class="step"><span class="n">' + (i + 1) + '</span><div><div class="lbl">' + esc(s.label) + '</div><div class="txt">' + esc(s.text) + '</div></div></div>';
          }).join('') + '</div>' +
          '<div class="section-title">' + esc(t('conditions')) + '</div><ul style="margin:0;padding-inline-start:18px;font-size:13px">' +
          (rel.conditions ? rel.conditions[app.lang].map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('') : '') + '</ul>' +
          '<div class="section-title">' + esc(t('references')) + '</div><ul style="margin:0;padding-inline-start:18px;font-size:12.5px;color:var(--text-2)">' +
          (rel.refs || []).map(function (r) { return '<li>' + esc(r) + '</li>'; }).join('') + '</ul>' +
          '<div class="chips" style="margin-top:var(--s4)"><button class="btn btn-sm" id="pSave">' + UI.icon('plus', 14) + esc(t('saveHistory')) + '</button></div>';

        on($('#pSave'), 'click', function () {
          STORE.addHistory({
            kind: 'parameter', title: loc(rel.label),
            route: '#/params?group=' + rel.group + '&from=' + rel.from + '&rel=' + rel.id + '&value=' + v,
            resultText: U.fmt(out.value, app.precision) + ' ' + (toP ? UI.unitLabel(toP.unit) : ''),
            inputs: { value: v, unit: uEl.value, relation: rel.id }, output: out.value
          });
          UI.toast(t('saveHistory'), 'success');
        });
      }
      on(gEl, 'change', function () {
        location.hash = '#/params?group=' + gEl.value;
      });
      on(fEl, 'change', function () { selected = null; relList(); showResult(); });
      on(vEl, 'input', function () { showResult(); });
      on(uEl, 'change', function () { showResult(); });
      relList();
      showResult();
    };
    return html;
  }

  UI.register('dashboard', dashboard);
  UI.register('convert', convert);

  /* ============================ derived parameters ============================ */
  /* One input value, every parameter that follows from it, with the path and the
     classification of each step. Empirical steps are never chained onto empirical steps. */
  function derivedView(q) {
    var groups = app.data.parameters.groups.filter(function (g) { return g.id !== 'structural'; });
    var gid = q.group || 'concrete';
    var g = groups.filter(function (x) { return x.id === gid; })[0] || groups[0];
    var fromId = q.from || g.params[0].id;
    var fromP = g.params.filter(function (x) { return x.id === fromId; })[0] || g.params[0];
    var value = q.value !== undefined ? q.value : '30';

    var html = UI.pageHead({
      title: t('derivedTitle'),
      sub: t('derivedSub'),
      crumbs: [{ label: t('dashboard'), route: '#/dashboard' }, { label: t('params'), route: '#/params' }, { label: t('derivedTitle') }]
    });

    html += '<div>' +
      '<section class="card" style="margin-bottom:var(--s4)">' +
      '<div class="field" style="margin-bottom:var(--s3)"><label for="dGroup">' + esc(t('materialFamily')) + '</label>' +
      '<select class="select" id="dGroup">' + groups.map(function (x) {
        return '<option value="' + esc(x.id) + '"' + (x.id === g.id ? ' selected' : '') + '>' + esc(loc(x.name)) + '</option>';
      }).join('') + '</select></div>' +
      '<div class="field" style="margin-bottom:var(--s3)"><label for="dFrom">' + esc(t('inputParameter')) + '</label>' +
      '<select class="select" id="dFrom">' + g.params.map(function (x) {
        return '<option value="' + esc(x.id) + '"' + (x.id === fromP.id ? ' selected' : '') + '>' + esc(loc(x.name)) + ' (' + esc(x.symbol || x.id) + ')</option>';
      }).join('') + '</select></div>' +
      '<div class="field" style="margin-bottom:var(--s3)"><label for="dVal">' + esc(t('value')) + '</label>' +
      '<div class="input-group"><input class="input" id="dVal" inputmode="decimal" value="' + esc(value) + '">' +
      '<span class="badge badge-grey" style="align-self:center;height:32px">' + esc(UI.unitLabel(fromP.unit) || '—') + '</span></div></div>' +
      '<p class="hint">' + esc(t('derivedHint')) + '</p>' +
      '</section><section class="card" id="dResult"></section></div>';

    app.afterRender = function () {
      var idx = app.paramsIdx;
      function kindRank(k) { return { exact: 0, code_dependent: 1, approximate: 2, empirical: 3, none: 4 }[k] === undefined ? 5 : { exact: 0, code_dependent: 1, approximate: 2, empirical: 3, none: 4 }[k]; }

      function derive(groupId, startId, startValue) {
        var results = [], blocked = [], seen = {};
        var queue = [{ id: startId, value: startValue, path: [], kinds: [] }];
        seen[startId] = true;
        while (queue.length) {
          var node = queue.shift();
          P.relationsFrom(idx, groupId, node.id).forEach(function (rel) {
            if (!rel.toParam) return;
            var chainHasEmpirical = node.kinds.indexOf('empirical') > -1;
            if (chainHasEmpirical && rel.kind === 'empirical') {
              blocked.push({ rel: rel, node: node });
              return;
            }
            var out = P.apply(rel, node.value, node.fromUnit || null, null, app.registry, app.lang);
            if (!out || !out.ok) return;
            var rec = {
              id: rel.to, param: rel.toParam, value: out.value,
              path: node.path.concat([rel]), kinds: node.kinds.concat([rel.kind]),
              depth: node.path.length + 1, rel: rel
            };
            results.push(rec);
            if (node.path.length === 0 && rel.kind !== 'empirical' && !seen[rel.to]) {
              seen[rel.to] = true;
              queue.push({ id: rel.to, value: out.value, path: rec.path, kinds: rec.kinds, fromUnit: null });
            }
          });
        }
        return { results: results, blocked: blocked };
      }

      function render() {
        var host = $('#dResult');
        var v = U.parseNumber($('#dVal').value);
        if (!isFinite(v)) { host.innerHTML = UI.warnBox(t('invalidNumber'), 'danger'); return; }
        var res = derive(gid, fromP.id, v);
        app.lastDerived = res;
        var byTarget = {};
        res.results.forEach(function (r) { (byTarget[r.id] = byTarget[r.id] || []).push(r); });

        var rows = Object.keys(byTarget).map(function (k) {
          var list = byTarget[k].sort(function (a, b) { return kindRank(a.kinds[a.kinds.length - 1]) - kindRank(b.kinds[b.kinds.length - 1]); });
          var best = list[0];
          var spread = list.length > 1 && Math.abs(list[0].value - list[1].value) > Math.abs(list[0].value) * 0.005;
          return { best: best, conflict: spread, alternatives: list.slice(1) };
        }).sort(function (a, b) { return kindRank(a.best.kinds[a.best.kinds.length - 1]) - kindRank(b.best.kinds[b.best.kinds.length - 1]) || a.best.depth - b.best.depth; });

        host.innerHTML = '<div class="card-head"><div><h3>' + esc(t('derivedTitle')) + '</h3><div class="sub">' + esc(loc(fromP.name)) + ' = ' + esc(U.fmt(v, app.precision)) + ' ' + esc(UI.unitLabel(fromP.unit) || '') + '</div></div></div>' +
          (rows.length ? '<div class="table-wrap"><table class="data wide"><thead><tr><th>' + esc(t('parameter')) + '</th><th class="num">' + esc(t('valueCol')) + '</th><th>' + esc(t('unitCol')) + '</th><th>' + esc(t('relationship')) + '</th><th>' + esc(t('classification')) + '</th><th>' + esc(t('sourceCol')) + '</th></tr></thead><tbody>' +
            rows.map(function (r) {
              var b = r.best;
              return '<tr><td><div class="title">' + esc(loc(b.param.name)) + '</div><div class="hint mono">' + esc(b.param.symbol || b.id) + (b.depth > 1 ? ' · ' + esc(t('derivedFromDerived')) : '') + '</div></td>' +
                '<td class="num mono">' + esc(U.fmt(b.value, app.precision)) + '</td><td>' + esc(UI.unitLabel(b.param.unit) || '—') + '</td>' +
                '<td class="hint">' + esc(b.path.map(function (x) { return loc(x.label); }).join(' → ')) + '</td>' +
                '<td>' + UI.kindBadge(b.kinds[b.kinds.length - 1]) + '</td>' +
                '<td class="hint"><bdi dir="ltr">' + esc((b.rel.refs || [])[0] || '—') + '</bdi>' + (r.conflict ? '<div class="hint" style="color:var(--amber)">' + esc(t('conflictingPaths')) + ': ' + r.alternatives.map(function (a) { return U.fmt(a.value, app.precision) + ' (' + loc(a.rel.label) + ')'; }).join('; ') + '</div>' : '') + '</td></tr>';
            }).join('') + '</tbody></table></div><p class="hint" style="margin-top:var(--s2)">' + esc(t('scrollTable')) + '</p>'
            : UI.emptyState('sliders', t('noDerived'), '')) +
          (res.blocked.length ? '<div class="section-title">' + esc(t('notDerived')) + '</div><ul style="margin:0;padding-inline-start:18px;font-size:12.5px;color:var(--text-2)">' +
            res.blocked.map(function (b) { return '<li>' + esc(loc(b.rel.label)) + ' — ' + esc(t('empiricalChainRefused')) + '</li>'; }).join('') + '</ul>' : '');

        if (UI.labelTables) UI.labelTables(host);
        $$('#dResult a, #dResult [data-go]').forEach(function (el) {
          if (el.getAttribute('data-go')) on(el, 'click', function () { location.hash = el.getAttribute('data-go').slice(1); });
        });
      }

      on($('#dGroup'), 'change', function () { location.hash = '#/derived?group=' + this.value; });
      on($('#dFrom'), 'change', function () { location.hash = '#/derived?group=' + gid + '&from=' + this.value + '&value=' + encodeURIComponent($('#dVal').value); });
      on($('#dVal'), 'input', render);
      render();
    };
    return html;
  }

  UI.register('derived', derivedView);

  UI.register('params', paramsView);
})(typeof window !== 'undefined' ? window : globalThis);
