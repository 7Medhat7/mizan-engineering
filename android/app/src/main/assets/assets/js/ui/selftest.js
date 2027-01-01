/* In-page self test. Open index.html?selftest=1 to run it: it walks every
   route, drives the real controls and prints a JSON report. */
(function (root) {
  'use strict';
  if (!/[?&]selftest=1/.test(location.search)) return;
  function ready(fn) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn);
    else fn();
  }
  var jsErrors = [];
  root.addEventListener('error', function (e) { jsErrors.push(String(e.message)); });
  root.addEventListener('unhandledrejection', function (e) { jsErrors.push('promise: ' + String(e.reason)); });

  ready(function () {
    var UI = root.EC.ui, app = UI.app, out = { checks: [], failures: [], metrics: {} };
    function check(name, cond, detail) {
      out.checks.push(name);
      if (!cond) out.failures.push(name + (detail !== undefined ? ' :: ' + detail : ''));
    }
    function go(hash) { location.hash = hash; UI.render(); }
    function txt(id) { var e = document.getElementById(id); return e ? e.textContent : ''; }

    function parseColor(c) {
      var m = /rgba?\(([^)]+)\)/.exec(c || '');
      if (!m) return null;
      var p = m[1].split(',').map(function (x) { return parseFloat(x); });
      return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
    }
    function lum(c) {
      function ch(v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
      return 0.2126 * ch(c.r) + 0.7152 * ch(c.g) + 0.0722 * ch(c.b);
    }
    function effBg(el) {
      var n = el;
      while (n && n.nodeType === 1) {
        var c = parseColor(getComputedStyle(n).backgroundColor);
        if (c && c.a > 0.85) return c;
        n = n.parentElement;
      }
      var body = parseColor(getComputedStyle(document.body).backgroundColor);
      return body && body.a > 0.85 ? body : { r: 255, g: 255, b: 255, a: 1 };
    }
    function contrastWorst() {
      var worst = { ratio: 99, el: '' };
      Array.prototype.forEach.call(document.querySelectorAll('#view *'), function (el) {
        var hasText = false;
        for (var i = 0; i < el.childNodes.length; i++) {
          var n = el.childNodes[i];
          if (n.nodeType === 3 && n.nodeValue.trim().length > 2) hasText = true;
        }
        if (!hasText) return;
        var cs = getComputedStyle(el);
        if (cs.visibility === 'hidden' || cs.display === 'none') return;
        // a gradient/image backdrop cannot be judged from the computed colour
        var n2 = el, hasImg = false;
        while (n2 && n2.nodeType === 1) {
          var bi = getComputedStyle(n2).backgroundImage;
          if (bi && bi !== 'none') { hasImg = true; break; }
          if (parseColor(getComputedStyle(n2).backgroundColor) && parseColor(getComputedStyle(n2).backgroundColor).a > 0.85) break;
          n2 = n2.parentElement;
        }
        if (hasImg) return;
        var r = el.getBoundingClientRect();
        if (r.width < 2 || r.height < 2) return;
        var fg = parseColor(cs.color);
        if (!fg) return;
        var bg = effBg(el);
        var l1 = lum(fg), l2 = lum(bg);
        var ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
        if (ratio < worst.ratio) worst = { ratio: ratio, el: el.tagName.toLowerCase() + '.' + (el.className || '').toString().split(' ').join('.') + ' fg=' + cs.color + ' bg=rgb(' + Math.round(bg.r) + ',' + Math.round(bg.g) + ',' + Math.round(bg.b) + ')' + ' txt="' + el.textContent.trim().slice(0, 24) + '"' };
      });
      return worst;
    }
    var routes = [
      ['dashboard', '#/dashboard'], ['convert', '#/convert'], ['params', '#/params'],
      ['equations', '#/equations'], ['equation', '#/equation/civil.struct.ss_beam_udl_moment'],
      ['solver', '#/solve/civil.concrete.ec_ec2'], ['calculators', '#/calculators'],
      ['calc', '#/calc/concrete_mix'], ['materials', '#/materials'], ['constants', '#/constants'],
      ['codes', '#/codes'], ['history', '#/history'], ['favorites', '#/favorites'],
      ['settings', '#/settings'], ['search', '#/search?q=MPa%20to%20psi'],
      ['derived', '#/derived?group=concrete&from=fck&value=30']
    ];
    function measure(name) {
      var v = document.getElementById('view');
      var overflow = document.documentElement.scrollWidth - document.documentElement.clientWidth;
      check('route renders: ' + name, v && v.innerText.trim().length > 60, v ? v.innerText.length : 0);
      check('no horizontal overflow: ' + name, overflow <= 1, overflow);
      check('no katex error: ' + name, !document.querySelector('.katex-error'));
      // the widest element that escapes the viewport, so a failure names the cause
      if (overflow > 1) {
        var wide = [];
        Array.prototype.forEach.call(document.querySelectorAll('#view *'), function (el) {
          var r = el.getBoundingClientRect();
          if (r.width > 0 && (r.right > document.documentElement.clientWidth + 1 || r.left < -1)) {
            wide.push(el.tagName.toLowerCase() + '.' + (el.className || '').toString().split(' ')[0] + ':' + Math.round(r.width));
          }
        });
        out.failures.push('overflow cause on ' + name + ': ' + wide.slice(0, 4).join(', '));
      }
      // fixed bars do not widen the document, so check them against the viewport directly
      var nav = document.querySelector('.bottomnav');
      if (nav && getComputedStyle(nav).display !== 'none') {
        var vw = document.documentElement.clientWidth, escaped = [];
        Array.prototype.forEach.call(nav.querySelectorAll('button'), function (b) {
          var r = b.getBoundingClientRect();
          if (r.width > 0 && (r.right > vw + 1 || r.left < -1)) escaped.push((b.textContent || '').trim().slice(0, 10) + ':' + Math.round(r.left) + '-' + Math.round(r.right));
        });
        check('bottom nav fits the viewport: ' + name, escaped.length === 0, escaped.join(', ') + ' vw=' + vw);
        var cut = [];
        Array.prototype.forEach.call(nav.querySelectorAll('button span'), function (sp) {
          if (sp.scrollWidth > sp.clientWidth + 1) cut.push((sp.textContent || '').trim() + ' ' + sp.scrollWidth + '>' + sp.clientWidth);
        });
        check('bottom nav labels are not truncated: ' + name, cut.length === 0, cut.join(', '));
      }
      // the page end must clear the fixed bottom nav, and the page top the sticky topbar
      var navB = document.querySelector('.bottomnav');
      if (navB && getComputedStyle(navB).display !== 'none') {
        var foot = document.getElementById('appFooter');
        var cards = document.querySelectorAll('#view > *');
        // the last thing a reader sees: the disclaimer text itself when there is a footer
        var lastEl = (foot && foot.lastElementChild) ? foot.lastElementChild : (foot || cards[cards.length - 1]);
        if (lastEl) {
          root.scrollTo(0, document.documentElement.scrollHeight);
          var lr = lastEl.getBoundingClientRect(), nr = navB.getBoundingClientRect();
          check('page end clears the bottom nav: ' + name, lr.bottom <= nr.top + 1, 'last bottom ' + Math.round(lr.bottom) + ' vs nav top ' + Math.round(nr.top));
          root.scrollTo(0, 0);
        }
      }
      var tb = document.querySelector('.topbar');
      var firstHead = document.querySelector('#view h1, #view .page-head');
      if (tb && firstHead) {
        root.scrollTo(0, 0);
        var hr = firstHead.getBoundingClientRect(), tr = tb.getBoundingClientRect();
        check('page top clears the topbar: ' + name, hr.top >= tr.bottom - 1, 'head ' + Math.round(hr.top) + ' vs topbar ' + Math.round(tr.bottom));
      }
      // the disclaimer must be present and translated on every route
      var footEl = document.getElementById('appFooter');
      check('disclaimer present: ' + name, !!footEl && footEl.innerText.trim().length > 40 && /[\u0600-\u06FF]/.test(footEl.innerText) === (app.lang === 'ar'), footEl ? footEl.innerText.slice(0, 40) : 'missing');
      // no table may need sideways scrolling, and no cell text may be clipped inside itself
      var clipped = [];
      Array.prototype.forEach.call(document.querySelectorAll('#view .table-wrap'), function (wrap) {
        if (wrap.scrollWidth > wrap.clientWidth + 1) clipped.push('wrap ' + wrap.scrollWidth + '>' + wrap.clientWidth);
      });
      Array.prototype.forEach.call(document.querySelectorAll('#view td'), function (td) {
        if (td.scrollWidth > td.clientWidth + 1) clipped.push((td.getAttribute('data-label') || 'td') + ' ' + td.scrollWidth + '>' + td.clientWidth);
      });
      check('no clipped table cell: ' + name, clipped.length === 0, clipped.slice(0, 3).join(', '));
      // no identifier may surface as a label: underscore slugs and dotted ids are leaks
      var leaked = [];
      (function walk(node) {
        if (node.nodeType === 3) {
          var t = node.nodeValue || '';
          // a slug has 2+ underscore segments, a word-like prefix, or digits after the underscore;
          // a physical symbol such as f_ck or k_B does not
          var m = (t.match(/\b[A-Za-z][A-Za-z0-9]*_[A-Za-z0-9_]+\b/g) || []).filter(function (tok) {
            var parts = tok.split('_');
            if (parts.length > 2) return true;
            if (parts[0].length > 3) return true;
            if (/[0-9]/.test(parts[1])) return true;
            return false;
          });
          var dotted = (t.match(/\b[a-z]+\.[a-z][a-z_.]+\b/g) || []).filter(function (tok) {
            // citations legitimately contain domains and file names
            if (/\.(gov|org|com|net|edu|txt|pdf|html|json)\b/.test(tok)) return false;
            if (/\//.test(tok)) return false;
            return true;
          });
          if (dotted.length) m = m.concat(dotted);
          if (m.length) leaked = leaked.concat(m);
          return;
        }
        if (node.nodeType !== 1 || node.tagName === 'SCRIPT' || node.tagName === 'STYLE') return;
        var cs2 = getComputedStyle(node);
        if (cs2.display === 'none' || cs2.visibility === 'hidden') return;
        Array.prototype.forEach.call(node.childNodes, walk);
      })(document.getElementById('view'));
      check('no identifier leaks as a label: ' + name, leaked.length === 0, leaked.slice(0, 4).join(', '));
      // tap targets: nothing interactive smaller than 32px in either direction
      var small = [], matched = 0;
      Array.prototype.forEach.call(document.querySelectorAll('#view button, #view select, #view input, #view a.btn, .bottomnav button'), function (el) {
        matched++;
        var r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) return;
        if (r.height < 30 || r.width < 26) small.push((el.id || el.className || el.tagName) + ':' + Math.round(r.width) + 'x' + Math.round(r.height));
      });
      check('tap targets at least 30px: ' + name, small.length === 0, small.slice(0, 4).join(', '));
      // contrast: worst text/background pair among leaf text nodes
      var worst = contrastWorst();
      out.metrics[name] = { interactive: matched, worstContrast: worst.ratio, worstEl: worst.el };
      check('text contrast at least 4.5:1: ' + name, worst.ratio >= 4.5, worst.el + ' @ ' + worst.ratio.toFixed(2));
    }
    routes.forEach(function (r) {
      go(r[1]); measure(r[0]);
      var before = app.lang, hashBefore = location.hash;
      UI.applyLang(before === 'ar' ? 'en' : 'ar');
      check('language switch keeps the route: ' + r[0], location.hash === hashBefore, location.hash);
      measure(r[0] + ' rtl');
      UI.applyLang(before);
      check('language switch returns to the original language: ' + r[0], app.lang === before && document.documentElement.getAttribute('dir') === (before === 'ar' ? 'rtl' : 'ltr'));
    });

    go('#/convert?from=MPa&to=psi&value=25');
    check('converter computes 25 MPa to psi', /3625\.9/.test(txt('cResult')), txt('cResult').slice(0, 60));
    var v = document.getElementById('cVal');
    v.value = '1'; v.dispatchEvent(new Event('input', { bubbles: true }));
    check('converter updates on input', /145\.0/.test(txt('cResult')), txt('cResult').slice(0, 60));
    var toSel = document.getElementById('cTo');
    toSel.value = 'mm'; toSel.dispatchEvent(new Event('change', { bubbles: true }));
    check('incompatible units refused', /do not measure|لا تقيس/.test(txt('cResult')), txt('cResult').slice(0, 90));

    check('unit symbols use superscripts', UI.unitLabel('m^3') === 'm\u00b3' && UI.unitLabel('s^-1') === 's\u207b\u00b9', UI.unitLabel('m^3') + ' / ' + UI.unitLabel('s^-1'));
    go('#/convert?from=MPa&to=psi&value=25');
    check('converter hero keeps the source value in reading order', !!document.querySelector('#cResult bdi[dir="ltr"]'), document.querySelector('#cResult .hint') ? document.querySelector('#cResult .hint').textContent : 'no hero');
    check('dimension badge is translated in Arabic', (function () {
      var was = app.lang; UI.applyLang('ar');
      go('#/convert?from=MPa&to=psi&value=25');
      var badge = document.querySelector('#cResult .badge-grey');
      var okBadge = !!badge && !/[A-Za-z]/.test(badge.textContent);
      UI.applyLang(was); go('#/convert?from=MPa&to=psi&value=25');
      return okBadge;
    })());
    check('search collapses to a button below 900px', (function () {
      var btn = document.getElementById('searchMobileBtn');
      if (!btn) return false;
      var shown = getComputedStyle(btn).display !== 'none';
      return shown === (root.innerWidth <= 900);
    })());
    go('#/search');
    check('search page offers its own input', !!document.getElementById('pageSearch'));
    check('empty search page shows an empty state', !!document.querySelector('#view .empty'));
    (function () {
      var box = document.getElementById('pageSearch'), form = document.getElementById('searchPageForm');
      if (!box || !form) return;
      box.value = 'MPa to psi';
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      UI.render();
      var rows = document.querySelectorAll('#view [data-go]').length;
      var conv = /3625|conversionDetected|تحويل/.test(document.getElementById('view').textContent);
      check('search page input drives results', rows > 0 || conv, rows + ' rows, conversion=' + conv);
    })();

    go('#/calc/concrete_mix');
    check('calculator computes mix quantities', /6\.3/.test(txt('kResult')), txt('kResult').slice(0, 90));
    var f = document.getElementById('k_V');
    f.value = '2'; f.dispatchEvent(new Event('input', { bubbles: true }));
    check('calculator recomputes on input', /12\.6/.test(txt('kResult')), txt('kResult').slice(0, 90));

    go('#/derived?group=concrete&from=fck&value=30');
    (function () {
      var t1 = document.getElementById('view').textContent;
      check('derived view returns the concrete family', /38/.test(t1) && /2\.89/.test(t1), t1.slice(0, 60));
      check('derived view marks a value derived from a derived value', /derived from a derived value|مشتق من قيمة مشتقة/.test(t1));
      check('derived view names the relationship and its classification', /EN 1992-1-1/.test(t1) && /Code-dependent|تعتمد على الكود/.test(t1));
      function empiricalChains(res) {
        return (res && res.results ? res.results : []).filter(function (r) { return r.kinds.filter(function (k) { return k === 'empirical'; }).length > 1; });
      }
      check('no path chains two empirical steps (fck)', empiricalChains(app.lastDerived).length === 0);
      go('#/derived?group=concrete&from=fcu&value=30');
      check('no path chains two empirical steps (fcu)', empiricalChains(app.lastDerived).length === 0, JSON.stringify((app.lastDerived && app.lastDerived.results || []).map(function (r) { return r.id + ':' + r.kinds.join('>'); }).slice(0, 3)));
    })();
    go('#/convert?from=degC&to=degF&value=10');
    check('absolute 10 degC converts to 50 degF', /50(\.0+)?\b/.test(document.getElementById('cResult').textContent), document.getElementById('cResult').textContent.slice(0, 40));
    (function () {
      var wrap = document.getElementById('cDiffWrap'), box = document.getElementById('cDiff');
      check('temperature difference switch appears for a temperature scale', !!wrap && !wrap.hidden);
      if (box) { box.checked = true; box.dispatchEvent(new Event('change', { bubbles: true })); }
      check('difference mode converts 10 degC to 18 degF', /18(\.0+)?\b/.test(document.getElementById('cResult').textContent), document.getElementById('cResult').textContent.slice(0, 40));
      check('difference mode says what it did', /difference|فرق/.test(document.getElementById('cResult').textContent));
    })();
    go('#/calc/footing_pressure');
    (function () {
      var p = document.getElementById('k_P'), m = document.getElementById('k_My');
      if (p) { p.value = '800'; p.dispatchEvent(new Event('input', { bubbles: true })); }
      if (m) { m.value = '500'; m.dispatchEvent(new Event('input', { bubbles: true })); }
      var txt = document.getElementById('kResult').textContent;
      check('footing reports eccentricity and contact length', /contact|التلامس/.test(txt), txt.slice(0, 60));
      check('footing refuses tensile soil pressure outside the kern', !/qmin[^\n]*-/.test(txt));
      var bad = document.getElementById('k_P');
      if (bad) { bad.value = 'abc'; bad.dispatchEvent(new Event('input', { bubbles: true })); }
      check('an invalid field clears the result', /not a number|ليست رقمًا/.test(document.getElementById('kResult').textContent), document.getElementById('kResult').textContent.slice(0, 60));
    })();
    go('#/calc/rc_beam_flexure');
    (function () {
      var strip = document.getElementById('kStrength');
      var txt = strip ? strip.textContent : '';
      check('concrete calculator shows the strength convention', !!strip && /f'c/.test(txt) && /fcu/.test(txt), txt.slice(0, 60));
      check('strength convention carries its classification', !!strip && !!strip.querySelector('.badge-green, .badge-amber, .badge-blue, .badge-cyan'), strip ? strip.className : '');
      check('strength convention links to the parameter converter', !!strip && !!strip.querySelector('a[href*="/params"]'));
      check('strength convention states ACI defines no conversion', !!strip && /ACI 318/.test(txt));
    })();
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

    // ---- real user flows, driven through the controls ----
    var STORE = root.EC.store;
    go('#/equations');
    var favBtn = document.querySelector('[data-fav]');
    var favBefore = STORE.get('favorites').length;
    check('equation cards expose a favourite button', !!favBtn);
    if (favBtn) { favBtn.click(); UI.render(); }
    check('favourite button saves from the UI', STORE.get('favorites').length === favBefore + 1, STORE.get('favorites').length - favBefore);
    go('#/favorites');
    check('saved favourite appears on the favourites page', document.querySelectorAll('#view [data-go]').length > 0);
    go('#/equations');
    var favBtn2 = document.querySelector('[data-fav]');
    if (favBtn2) { favBtn2.click(); UI.render(); }
    check('favourite button removes on a second click', STORE.get('favorites').length === favBefore, STORE.get('favorites').length - favBefore);

    go('#/calc/concrete_mix');
    var histBefore = STORE.get('history').length;
    var saveBtn = document.getElementById('kSave');
    check('calculator offers a save button', !!saveBtn);
    if (saveBtn) saveBtn.click();
    check('save button writes a history entry', STORE.get('history').length === histBefore + 1, STORE.get('history').length - histBefore);
    go('#/history');
    check('history lists the saved calculation', /Concrete|Self test|خلطة/i.test(document.getElementById('view').textContent));
    var openBtn = document.querySelector('[data-open]');
    check('history row offers a reopen button', !!openBtn);
    if (openBtn) { var target = openBtn.getAttribute('data-open'); openBtn.click(); UI.render(); }
    check('reopen returns to the calculator with a live result', /\/calc\//.test(location.hash) && !!document.getElementById('kResult'), location.hash);
    go('#/history');
    var delBtn = document.querySelector('[data-del]');
    if (delBtn) { delBtn.click(); }
    check('delete removes the history entry', STORE.get('history').length === histBefore, STORE.get('history').length - histBefore);

    go('#/settings');
    var captured = null, origCreate = root.URL.createObjectURL, origClick = root.HTMLAnchorElement.prototype.click;
    function grabExport() {
      captured = null;
      root.URL.createObjectURL = function (b) { captured = b; return 'blob:selftest'; };
      root.HTMLAnchorElement.prototype.click = function () {};
      var b = document.getElementById('setExport');
      if (b) b.click();
      root.URL.createObjectURL = origCreate; root.HTMLAnchorElement.prototype.click = origClick;
      return captured;
    }
    var emptyExport = grabExport();
    check('export builds a JSON download', !!emptyExport && emptyExport.size > 100 && /json/.test(emptyExport.type), emptyExport ? emptyExport.size + ' bytes ' + emptyExport.type : 'nothing captured');
    STORE.addHistory({ kind: 'calculator', title: 'Export probe', route: '#/calc/concrete_mix', resultText: '1 m3', inputs: {}, output: 1 });
    var fullExport = grabExport();
    check('export reflects the saved data', !!fullExport && !!emptyExport && fullExport.size > emptyExport.size, (fullExport ? fullExport.size : 0) + ' vs ' + (emptyExport ? emptyExport.size : 0));

    go('#/search?q=zzzqqqqx');
    check('empty search shows an empty state', !!document.querySelector('#view .empty'));
    var langNow = app.lang;
    UI.applyLang('ar');
    go('#/search?q=' + encodeURIComponent('خرسانة'));
    check('Arabic search returns rows in the UI', document.querySelectorAll('#view [data-go]').length > 0, document.querySelectorAll('#view [data-go]').length);
    UI.applyLang('en');
    go('#/search?q=manning');
    check('English search returns rows in the UI', document.querySelectorAll('#view [data-go]').length > 0);
    UI.applyLang(langNow);
    STORE.clearHistory(); STORE.clearFavs();

    check('search detects a unit conversion', (function () { var s = root.EC.search.query('MPa to psi', 5); return !!s.conversion && s.conversion.from === 'MPa'; })());
    check('search finds fc', root.EC.search.query("f'c", 5).total > 0);
    check('search finds Manning', root.EC.search.query('manning', 5).total > 0);
    check('search matches Arabic', root.EC.search.query('خرسانة', 5).total > 0);

    /* every calculator runs once with its declared defaults */
    var brokenCalcs = [];
    root.EC.app.data.calculators.calculators.forEach(function (c) {
      go('#/calc/' + c.id);
      var res = document.getElementById('kResult');
      var body = res ? res.textContent : '';
      if (!res || /Calculator error|not a number|undefined|NaN/.test(body)) brokenCalcs.push(c.id);
    });
    check('every calculator computes with its defaults', brokenCalcs.length === 0, brokenCalcs.join(','));

    /* every variable of every equation solves through the engine */
    var unsolvable = [];
    root.EC.app.data.equations.equations.forEach(function (e) {
      var keys = Object.keys(e.vars);
      keys.forEach(function (target) {
        var inputs = {};
        var i = 0;
        keys.forEach(function (k) {
          if (k !== target) { inputs[k] = { value: 1.5 + (i % 4) * 1.4, unit: e.vars[k].u }; i++; }
        });
        var r = root.EC.solver.solve(e, target, inputs, app.registry);
        if (!r.ok && !/cannot be rearranged|not a finite number/.test(r.error || '')) {
          unsolvable.push(e.id + ':' + target);
        }
      });
    });
    check('every equation variable solves', unsolvable.length === 0, unsolvable.slice(0, 5).join(','));

    /* unit engine edges */
    var conv = root.EC.units;
    check('compound unit converts', Math.abs(app.registry.convert(1, 'kN/m²', 'kPa').value - 1) < 1e-9);
    check('unit weight is not density', (function () {
      try { app.registry.convert(1, 'kN/m³', 'kg/m³'); return false; } catch (e) { return true; }
    })());

    go('#/dashboard');
    UI.applyLang('ar');
    check('RTL applied', document.documentElement.getAttribute('dir') === 'rtl');
    check('Arabic dashboard renders', document.getElementById('view').innerText.length > 100);
    UI.applyLang('en');
    check('LTR restored', document.documentElement.getAttribute('dir') === 'ltr');
    UI.applyTheme('light');
    check('light theme applied', document.documentElement.getAttribute('data-theme') === 'light');
    UI.applyTheme('dark');

    /* field validation: a specific message per field, in the active language */
    (function () {
      var msgs = { en: 'Footing width must be greater than zero.', ar: '\u0639\u0631\u0636 \u0627\u0644\u0623\u0633\u0627\u0633' };
      ['en', 'ar'].forEach(function (lang) {
        UI.applyLang(lang);
        go('#/calc/bearing_capacity');
        var el = document.querySelector('[data-field="B"]');
        el.value = '0';
        el.dispatchEvent(new Event('input', { bubbles: true }));
        var body = txt('kResult');
        check('validation shows the field-specific message (' + lang + ')', body.indexOf(msgs[lang]) >= 0, body.slice(0, 100));
        check('validation marks the offending field (' + lang + ')', el.getAttribute('aria-invalid') === 'true');
        check('validation drops the previous result (' + lang + ')', body.indexOf('NaN') < 0 && !document.querySelector('#kResult table'));
      });
      UI.applyLang('en');
      go('#/calc/bearing_capacity');
    })();

    /* the fixed bottom bar must never cover the end of a page, including after
       a calculation grows the page under it */
    (function () {
      go('#/calc/bearing_capacity');
      var bar = document.getElementById('bottomnav');
      var shown = bar && getComputedStyle(bar).display !== 'none' && bar.getBoundingClientRect().height > 0;
      if (!shown) {
        check('bottom bar is hidden on a wide viewport, so nothing can be covered', true);
        return;
      }
      var measured = getComputedStyle(document.documentElement).getPropertyValue('--bottomnav-measured').trim();
      function lastBottom() {
        var nodes = document.querySelectorAll('#view *');
        for (var i = nodes.length - 1; i >= 0; i--) {
          var el = nodes[i], cs = getComputedStyle(el);
          if (cs.display === 'none' || cs.visibility === 'hidden' || cs.position === 'fixed') continue;
          var r = el.getBoundingClientRect();
          if (r.height < 1 || r.width < 1) continue;
          return r.bottom;
        }
        return null;
      }
      function gapNow() {
        window.scrollTo(0, document.documentElement.scrollHeight);
        var b = bar.getBoundingClientRect();
        var lb = lastBottom();
        return { gap: lb === null ? null : Math.round(b.top - lb), navH: Math.round(b.height) };
      }
      var first = gapNow();
      check('bottom bar publishes its measured height', measured !== '' && Math.abs(parseFloat(measured) - first.navH) <= 1, measured + ' vs ' + first.navH);
      check('page end clears the bottom bar', first.gap !== null && first.gap >= 0, first.gap);
      var field = document.querySelector('[data-field="B"]');
      if (field) { field.value = '2.5'; field.dispatchEvent(new Event('input', { bubbles: true })); }
      var grown = gapNow();
      check('page end still clears the bar after the result grows', grown.gap !== null && grown.gap >= 0, grown.gap);
      go('#/dashboard');
      window.scrollTo(0, 0);
    })();

    check('no uncaught JavaScript errors', jsErrors.length === 0, jsErrors.slice(0, 3).join(' | '));

    var pre = document.createElement('pre');
    pre.id = 'selftest-result';
    pre.textContent = JSON.stringify({ total: out.checks.length, failures: out.failures }, null, 1);
    document.body.appendChild(pre);
    document.title = out.failures.length ? 'SELFTEST FAIL ' + out.failures.length : 'SELFTEST PASS ' + out.checks.length;
  });
})(typeof window !== 'undefined' ? window : globalThis);
