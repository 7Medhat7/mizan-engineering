/* In-page self test. Open index.html?selftest=1 to run it: it walks every
   route, drives the real controls and prints a JSON report. */
(function (root) {
  'use strict';
  if (!/[?&]selftest=1/.test(location.search)) return;
  function ready(fn) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn);
    else fn();
  }
  ready(function () {
    var UI = root.EC.ui, app = UI.app, out = { checks: [], failures: [] };
    function check(name, cond, detail) {
      out.checks.push(name);
      if (!cond) out.failures.push(name + (detail !== undefined ? ' :: ' + detail : ''));
    }
    function go(hash) { location.hash = hash; UI.render(); }
    function txt(id) { var e = document.getElementById(id); return e ? e.textContent : ''; }

    var routes = [
      ['dashboard', '#/dashboard'], ['convert', '#/convert'], ['params', '#/params'],
      ['equations', '#/equations'], ['equation', '#/equation/civil.struct.ss_beam_udl_moment'],
      ['solver', '#/solve/civil.concrete.ec_ec2'], ['calculators', '#/calculators'],
      ['calc', '#/calc/concrete_mix'], ['materials', '#/materials'], ['constants', '#/constants'],
      ['codes', '#/codes'], ['history', '#/history'], ['favorites', '#/favorites'],
      ['settings', '#/settings'], ['search', '#/search?q=MPa%20to%20psi']
    ];
    function measure(name) {
      var v = document.getElementById('view');
      var overflow = document.documentElement.scrollWidth - document.documentElement.clientWidth;
      check('route renders: ' + name, v && v.innerText.trim().length > 60, v ? v.innerText.length : 0);
      check('no horizontal overflow: ' + name, overflow <= 1, overflow);
      check('no katex error: ' + name, !document.querySelector('.katex-error'));
    }
    routes.forEach(function (r) {
      go(r[1]); measure(r[0]);
      var before = app.lang;
      UI.applyLang(before === 'ar' ? 'en' : 'ar'); measure(r[0] + ' rtl');
      UI.applyLang(before);
    });

    go('#/convert?from=MPa&to=psi&value=25');
    check('converter computes 25 MPa to psi', /3625\.9/.test(txt('cResult')), txt('cResult').slice(0, 60));
    var v = document.getElementById('cVal');
    v.value = '1'; v.dispatchEvent(new Event('input', { bubbles: true }));
    check('converter updates on input', /145\.0/.test(txt('cResult')), txt('cResult').slice(0, 60));
    var toSel = document.getElementById('cTo');
    toSel.value = 'mm'; toSel.dispatchEvent(new Event('change', { bubbles: true }));
    check('incompatible units refused', /do not measure|لا تقيس/.test(txt('cResult')), txt('cResult').slice(0, 90));

    go('#/calc/concrete_mix');
    check('calculator computes mix quantities', /6\.3/.test(txt('kResult')), txt('kResult').slice(0, 90));
    var f = document.getElementById('k_V');
    f.value = '2'; f.dispatchEvent(new Event('input', { bubbles: true }));
    check('calculator recomputes on input', /12\.6/.test(txt('kResult')), txt('kResult').slice(0, 90));

    go('#/params?group=concrete&from=fcu');
    check('parameter converter returns a value', /24/.test(txt('pResult')), txt('pResult').slice(0, 80));
    check('parameter converter shows classification', /Empirical|تجريبية/.test(txt('pResult')));

    go('#/equation/civil.concrete.ec_ec2');
    check('worked example recomputed live', /32\.8/.test(document.getElementById('view').textContent));

    go('#/solve/civil.struct.ss_beam_udl_moment?for=M&v_w=20&v_L=6');
    check('solver route renders', document.getElementById('view').innerText.length > 100);
    check('solver exposes the example button', !!document.getElementById('sExample'));
    check('solver renders one input per known variable', !!document.getElementById('f_w') && !!document.getElementById('f_L'));
    var eng = root.EC.solver.solve(app.data.equations.equations.filter(function (x) { return x.id === 'civil.struct.ss_beam_udl_moment'; })[0],
      'M', { w: { value: 20, unit: 'kN/m' }, L: { value: 6, unit: 'm' } }, app.registry);
    check('solver engine returns 90 kN.m', eng.ok && Math.abs(eng.value - 90) < 1e-9, eng.value);

    root.EC.store.addHistory({ kind: 'calculator', title: 'Self test', route: '#/calc/concrete_mix', resultText: '1 m3', inputs: {}, output: 1 });
    root.EC.store.toggleFav('calculator', 'concrete_mix', 'Concrete mix quantities|كميات مكونات الخلطة');
    go('#/history');
    check('history lists a saved calculation', /Self test/.test(document.getElementById('view').textContent));
    go('#/favorites');
    check('favourites lists a saved item', /Concrete mix/.test(document.getElementById('view').textContent));
    root.EC.store.clearHistory(); root.EC.store.clearFavs();

    check('search detects a unit conversion', (function () { var s = root.EC.search.query('MPa to psi', 5); return !!s.conversion && s.conversion.from === 'MPa'; })());
    check('search finds fc', root.EC.search.query("f'c", 5).total > 0);
    check('search finds Manning', root.EC.search.query('manning', 5).total > 0);
    check('search matches Arabic', root.EC.search.query('خرسانة', 5).total > 0);

    go('#/dashboard');
    UI.applyLang('ar');
    check('RTL applied', document.documentElement.getAttribute('dir') === 'rtl');
    check('Arabic dashboard renders', document.getElementById('view').innerText.length > 100);
    UI.applyLang('en');
    check('LTR restored', document.documentElement.getAttribute('dir') === 'ltr');
    UI.applyTheme('light');
    check('light theme applied', document.documentElement.getAttribute('data-theme') === 'light');
    UI.applyTheme('dark');

    var pre = document.createElement('pre');
    pre.id = 'selftest-result';
    pre.textContent = JSON.stringify({ total: out.checks.length, failures: out.failures }, null, 1);
    document.body.appendChild(pre);
    document.title = out.failures.length ? 'SELFTEST FAIL ' + out.failures.length : 'SELFTEST PASS ' + out.checks.length;
  });
})(typeof window !== 'undefined' ? window : globalThis);
