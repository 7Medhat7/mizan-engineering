/* Application shell: context, router, navigation, shared components. */
(function (root) {
  'use strict';
  var U = root.EC.units, X = root.EC.expr, S = root.EC.solver,
      P = root.EC.params, CALC = root.EC.calc, T = root.EC.i18n,
      STORE = root.EC.store, SEARCH = root.EC.search, CH = root.EC.charts;

  var app = {
    data: null, registry: null, paramsIdx: null, routes: {},
    lang: 'en', theme: 'dark', precision: 6, notation: 'auto'
  };
  root.EC.app = app;

  /* ---------- tiny DOM helpers ---------- */
  function esc(s) {
    return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function $(sel, r) { return (r || document).querySelector(sel); }
  function $$(sel, r) { return Array.prototype.slice.call((r || document).querySelectorAll(sel)); }
  function on(el, ev, fn) { if (el) el.addEventListener(ev, fn); }
  function t(k, v) { return T.t(k, v); }
  function loc(v) { return T.loc(v); }

  /* ---------- icons ---------- */
  var ICONS = {
    grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
    swap: 'M7 7h11l-3-3M17 17H6l3 3',
    sliders: 'M4 7h10M18 7h2M4 17h4M12 17h8M14 4v6M8 14v6',
    sigma: 'M17 5H7l5 7-5 7h10',
    calculator: 'M6 3h12v18H6zM9 7h6M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01',
    cube: 'M12 3 3 8v8l9 5 9-5V8zM3 8l9 5 9-5M12 13v8',
    layers: 'M12 3 3 8l9 5 9-5zM3 13l9 5 9-5',
    wave: 'M2 12c2-4 4-4 6 0s4 4 6 0 4-4 6 0',
    gear: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2V21a2 2 0 1 1-4 0v-.1A1.7 1.7 0 0 0 7 19.4l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3 13.7H3a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 4.6 7l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 10 3V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0 1.2 2.9H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
    bolt: 'M13 2 4 14h6l-1 8 9-12h-6z',
    rebar: 'M6 21V6a3 3 0 0 1 6 0v12a3 3 0 0 0 6 0V3',
    bricks: 'M3 6h18v4H3zM3 14h18v4H3zM9 6v4M15 14v4',
    frame: 'M4 4h16v16H4zM4 10h16M10 4v16',
    book: 'M4 5a2 2 0 0 1 2-2h12v18H6a2 2 0 0 1-2-2zM8 7h8M8 11h8',
    star: 'm12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9z',
    clock: 'M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z',
    code: 'M9 18l-6-6 6-6M15 6l6 6-6 6',
    gear2: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1',
    search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-3.5-3.5',
    arrow: 'M5 12h14M13 6l6 6-6 6',
    check: 'M20 6 9 17l-5-5',
    alert: 'M12 9v4M12 17h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z',
    info: 'M12 16v-4M12 8h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z',
    trash: 'M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6',
    copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
    print: 'M6 9V3h12v6M6 18H4v-7h16v7h-2M8 14h8v7H8z',
    download: 'M12 3v12M7 11l5 5 5-5M4 21h16',
    plus: 'M12 5v14M5 12h14',
    x: 'M18 6 6 18M6 6l12 12'
  };
  function icon(name, size) {
    var p = ICONS[name] || ICONS.grid;
    return '<svg viewBox="0 0 24 24" width="' + (size || 18) + '" height="' + (size || 18) + '" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + p + '"/></svg>';
  }

  /* ---------- formatting ---------- */
  function num(v, sig) {
    if (v === null || v === undefined || !isFinite(v)) return '—';
    sig = sig || app.precision;
    if (app.notation === 'scientific') return U.fmtSci(v, sig);
    return U.fmt(v, sig);
  }
  var SUP = { '0': '\u2070', '1': '\u00b9', '2': '\u00b2', '3': '\u00b3', '4': '\u2074', '5': '\u2075',
              '6': '\u2076', '7': '\u2077', '8': '\u2078', '9': '\u2079', '-': '\u207b' };
  /* m^3 -> m³, s^-1 -> s⁻¹: the exponent notation units are stored in. */
  function prettyUnit(str) {
    if (!str) return '';
    return String(str).replace(/\^(-?\d+)/g, function (m, d) {
      return d.split('').map(function (ch) { return SUP[ch] || ch; }).join('');
    }).replace(/\*/g, '\u00b7');
  }
  function unitLabel(expr) {
    if (!expr) return '';
    try {
      var p = app.registry.parseExpr(expr);
      if (p.isSingle) return prettyUnit(p.single.symbol);
    } catch (e) { /* keep raw */ }
    return prettyUnit(expr);
  }

  var GREEK = { rho: '\u03c1', gamma_w: '\u03b3w', gamma: '\u03b3', phi: '\u03c6', sigma: '\u03c3', tau: '\u03c4',
                theta: '\u03b8', delta: '\u03b4', eps: '\u03b5', alpha: '\u03b1', eta: '\u03b7', mu: '\u03bc',
                beta: '\u03b2', lambda: '\u03bb', omega: '\u03c9', rho_d: '\u03c1d', rho_air: '\u03c1air',
                dT: '\u0394T', dL: '\u0394L', Ngamma: 'N\u03b3' };
  /* Symbol identifiers spelled out in the data (rho, gamma_w) rendered as real glyphs. */
  function symbols(list) {
    return list.map(function (k) { return GREEK[k] || k; }).join(', ');
  }

  /* Plain formula text ('M = w * L^2 / 8') to TeX, for typesetting anywhere. */
  function formulaTex(f) {
    try {
      var p = root.EC.expr.parseEquation(String(f));
      return root.EC.expr.toTex(p.lhs) + ' = ' + root.EC.expr.toTex(p.rhs);
    } catch (e) { return ''; }
  }

  /* ---------- KaTeX ---------- */
  function math(tex, display) {
    if (!root.katex) return '<span class="mono">' + esc(tex) + '</span>';
    try {
      return root.katex.renderToString(tex, { throwOnError: false, displayMode: !!display, output: 'html' });
    } catch (e) {
      return '<span class="mono">' + esc(tex) + '</span>';
    }
  }

  /* ---------- toasts, modal ---------- */
  function toast(msg, kind) {
    var host = $('#toasts');
    if (!host) return;
    var el = document.createElement('div');
    el.className = 'toast ' + (kind || '');
    el.innerHTML = icon(kind === 'error' ? 'alert' : kind === 'warn' ? 'alert' : 'check', 16) + '<span>' + esc(msg) + '</span>';
    host.appendChild(el);
    setTimeout(function () { el.remove(); }, 2600);
  }
  function modal(html) {
    var rootEl = $('#modalRoot');
    rootEl.innerHTML = '<div class="modal" role="dialog" aria-modal="true">' + html + '</div>';
    rootEl.hidden = false;
    var close = function () { rootEl.hidden = true; rootEl.innerHTML = ''; };
    rootEl.onclick = function (e) { if (e.target === rootEl) close(); };
    return { close: close, el: rootEl.firstChild };
  }
  function confirmDialog(message, onYes) {
    var m = modal('<h3>' + esc(message) + '</h3><div class="modal-actions">' +
      '<button class="btn btn-ghost" data-act="no">' + esc(t('cancel')) + '</button>' +
      '<button class="btn btn-primary" data-act="yes">' + esc(t('yes')) + '</button></div>');
    on(m.el.querySelector('[data-act="no"]'), 'click', m.close);
    on(m.el.querySelector('[data-act="yes"]'), 'click', function () { m.close(); onYes(); });
  }
  function copy(text) {
    var done = function () { toast(t('copied'), 'success'); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallback(); });
    } else fallback();
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); done(); } catch (e) { /* ignore */ }
      ta.remove();
    }
  }

  /* ---------- badges ---------- */
  function statusBadge(status) {
    var map = { verified: 'badge-green', cited: 'badge-cyan', unverified: 'badge-amber' };
    return '<span class="badge ' + (map[status] || 'badge-grey') + '">' + esc(t('status_' + status)) + '</span>';
  }
  function kindBadge(kind) {
    var map = {
      exact: 'badge-green', code_dependent: 'badge-blue', empirical: 'badge-amber',
      approximate: 'badge-amber', definition: 'badge-grey', manufacturer: 'badge-cyan', none: 'badge-red'
    };
    return '<span class="badge ' + (map[kind] || 'badge-grey') + '">' + esc(t('kind_' + kind)) + '</span>';
  }
  function discName(id) {
    var d = (app.data.disciplines.disciplines || []).filter(function (x) { return x.id === id; })[0];
    return d ? loc(d.name) : id;
  }

  /* ---------- layout ---------- */
  var NAV = [
    { group: 'nav_overview', items: [
      { id: 'dashboard', icon: 'grid', label: 'dashboard', route: '#/dashboard' }
    ] },
    { group: 'nav_tools', items: [
      { id: 'convert', icon: 'swap', label: 'convert', route: '#/convert' },
      { id: 'params', icon: 'sliders', label: 'params', route: '#/params' },
      { id: 'calculators', icon: 'calculator', label: 'calculators', route: '#/calculators' }
    ] },
    { group: 'nav_library', items: [
      { id: 'equations', icon: 'sigma', label: 'equations', route: '#/equations' },
      { id: 'materials', icon: 'cube', label: 'materials', route: '#/materials' },
      { id: 'constants', icon: 'code', label: 'constants', route: '#/constants' },
      { id: 'codes', icon: 'book', label: 'codes', route: '#/codes' }
    ] },
    { group: 'nav_yours', items: [
      { id: 'favorites', icon: 'star', label: 'favorites', route: '#/favorites' },
      { id: 'history', icon: 'clock', label: 'history', route: '#/history' },
      { id: 'settings', icon: 'gear2', label: 'settings', route: '#/settings' }
    ] }
  ];

  function renderNav() {
    var nav = $('#nav');
    if (!nav) return;
    nav.innerHTML = NAV.map(function (g) {
      return '<div class="nav-group">' + esc(t(g.group)) + '</div>' + g.items.map(function (it) {
        return '<button class="nav-item" data-route="' + it.route + '" data-nav="' + it.id + '">' +
          icon(it.icon) + '<span>' + esc(t(it.label)) + '</span></button>';
      }).join('');
    }).join('');
    $$('.nav-item', nav).forEach(function (b) {
      on(b, 'click', function () { closeDrawer(); location.hash = b.getAttribute('data-route').slice(1); });
    });
    var bottom = $('#bottomnav');
    if (bottom) {
      bottom.innerHTML = [
        { id: 'dashboard', icon: 'grid', label: 'dashboard', route: '#/dashboard' },
        { id: 'convert', icon: 'swap', label: 'convert', route: '#/convert' },
        { id: 'equations', icon: 'sigma', label: 'equations', route: '#/equations' },
        { id: 'calculators', icon: 'calculator', label: 'calculators', route: '#/calculators' },
        { id: 'settings', icon: 'gear2', label: 'settings', route: '#/settings' }
      ].map(function (it) {
        var short = t('navShort_' + it.id);
        return '<button data-route="' + it.route + '" data-nav="' + it.id + '">' + icon(it.icon, 20) + '<span>' + esc(short && short.indexOf('navShort_') !== 0 ? short : t(it.label)) + '</span></button>';
      }).join('');
      $$('button', bottom).forEach(function (b) {
        on(b, 'click', function () { location.hash = b.getAttribute('data-route').slice(1); });
      });
      watchBottomNav();
    }
  }

  /* The page must never end underneath the fixed bottom bar. Its height is not a
     constant: a wrapped label, a larger text setting or a phone's safe-area inset
     all change it, so the bar is measured and its real height published as
     --bottomnav-measured for the footer's padding to use. */
  function syncBottomNavHeight() {
    var bar = $('#bottomnav');
    var root = document.documentElement;
    if (!bar) { root.style.removeProperty('--bottomnav-measured'); return 0; }
    var shown = getComputedStyle(bar).display !== 'none';
    var h = shown ? Math.ceil(bar.getBoundingClientRect().height) : 0;
    if (shown && h > 0) root.style.setProperty('--bottomnav-measured', h + 'px');
    else root.style.removeProperty('--bottomnav-measured');
    return h;
  }

  function watchBottomNav() {
    syncBottomNavHeight();
    var bar = $('#bottomnav');
    if (bar && root.ResizeObserver) {
      if (root.__navObserver) root.__navObserver.disconnect();
      root.__navObserver = new ResizeObserver(function () { syncBottomNavHeight(); });
      root.__navObserver.observe(bar);
    }
    if (!root.__navWired) {
      root.__navWired = true;
      root.addEventListener('resize', syncBottomNavHeight);
      root.addEventListener('orientationchange', function () { setTimeout(syncBottomNavHeight, 120); });
    }
  }

  function setActive(id) {
    $$('[data-nav]').forEach(function (el) {
      if (el.getAttribute('data-nav') === id) el.setAttribute('aria-current', 'page');
      else el.removeAttribute('aria-current');
    });
  }

  function closeDrawer() {
    var sb = $('#sidebar'); if (sb) sb.classList.remove('open');
    var sc = $('#scrim'); if (sc) sc.hidden = true;
    var mb = $('#menuBtn'); if (mb) mb.setAttribute('aria-expanded', 'false');
  }

  /* ---------- page scaffolding ---------- */
  function pageHead(opts) {
    return '<div class="page-head"><div>' +
      (opts.crumbs ? '<nav class="breadcrumbs">' + opts.crumbs.map(function (c, i) {
        return (i ? '<span class="sep">/</span>' : '') + (c.route ? '<a href="' + c.route + '">' + esc(c.label) + '</a>' : '<span>' + esc(c.label) + '</span>');
      }).join('') + '</nav>' : '') +
      '<h1>' + esc(opts.title) + '</h1>' + (opts.sub ? '<p>' + esc(opts.sub) + '</p>' : '') +
      '</div>' + (opts.actions ? '<div class="spacer"></div><div class="chips">' + opts.actions + '</div>' : '') + '</div>';
  }
  function emptyState(iconName, title, sub, action) {
    return '<div class="empty">' + icon(iconName, 30) + '<strong>' + esc(title) + '</strong>' +
      (sub ? '<p>' + esc(sub) + '</p>' : '') + (action || '') + '</div>';
  }
  function warnBox(text, level) {
    var ico = level === 'danger' ? 'alert' : level === 'info' ? 'info' : 'alert';
    return '<div class="warn-box ' + (level || '') + '">' + icon(ico, 16) + '<div>' + esc(text) + '</div></div>';
  }

  /* ---------- router ---------- */
  function register(path, fn) { app.routes[path] = fn; }
  function parseHash() {
    var h = location.hash.replace(/^#\/?/, '');
    var qi = h.indexOf('?');
    var path = qi > -1 ? h.slice(0, qi) : h;
    var qs = qi > -1 ? h.slice(qi + 1) : '';
    var params = {};
    qs.split('&').filter(Boolean).forEach(function (kv) {
      var i = kv.indexOf('=');
      params[decodeURIComponent(i > -1 ? kv.slice(0, i) : kv)] = i > -1 ? decodeURIComponent(kv.slice(i + 1)) : '';
    });
    return { path: path || 'dashboard', params: params };
  }
  function go(hash) { location.hash = hash.replace(/^#/, ''); }

  function render() {
    var r = parseHash();
    var view = $('#view');
    var seg = r.path.split('/');
    var base = seg[0];
    var fn = app.routes[r.path] || app.routes[base];
    setActive(base === 'equation' ? 'equations' : base === 'calc' ? 'calculators' : base);
    try {
      view.innerHTML = fn ? fn(r.params, seg) : notFound();
    } catch (e) {
      view.innerHTML = warnBox('Something went wrong rendering this page: ' + e.message, 'danger');
      if (root.console) console.error(e);
    }
    if (location.hash.indexOf('?') === -1) view.scrollIntoView({ block: 'start' });
    root.scrollTo(0, 0);
    labelTables(view);
    watchBottomNav();
    if (app.afterRender) { app.afterRender(); app.afterRender = null; }
  }

  /* Give every data cell the name of its column so the table can stack on a phone
     instead of clipping its last columns. */
  function labelTables(host) {
    $$('table.data', host).forEach(function (tb) {
      var heads = $$('thead th', tb).map(function (th) { return th.textContent.trim(); });
      if (!heads.length) return;
      tb.classList.add('stack');
      $$('tbody tr', tb).forEach(function (tr) {
        Array.prototype.forEach.call(tr.children, function (td, i) {
          if (heads[i]) td.setAttribute('data-label', heads[i]);
        });
      });
    });
  }
  function notFound() {
    return pageHead({ title: t('notFound') }) + emptyState('search', t('notFound'), '', '<a class="btn btn-primary" href="#/dashboard">' + esc(t('backHome')) + '</a>');
  }

  /* ---------- theme + language ---------- */
  function applyTheme(theme) {
    app.theme = theme;
    document.documentElement.setAttribute('data-theme', theme);
    STORE.set('theme', theme);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#0B1120' : '#F5F7FA');
  }
  function applyLang(lang) {
    document.title = lang === 'ar' ? 'ميزان — حاسبة هندسية وعلمية شاملة' : 'Mizan — Universal Engineering & Scientific Calculator';
    app.lang = lang;
    T.setLang(lang);
    document.documentElement.setAttribute('lang', lang);
    document.documentElement.setAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
    STORE.set('lang', lang);
    $$('[data-i18n]').forEach(function (el) { el.textContent = t(el.getAttribute('data-i18n')); });
    $$('[data-i18n-placeholder]').forEach(function (el) { el.setAttribute('placeholder', t(el.getAttribute('data-i18n-placeholder'))); });
    renderNav();
    render();
    renderInstall();
  }

  function start() {
    app.data = root.EC_DATA;
    app.registry = new U.Registry(app.data.units);
    app.paramsIdx = P.index(app.data.parameters);
    SEARCH.init({ data: app.data, registry: app.registry, paramsIdx: app.paramsIdx });
    app.precision = STORE.get('precision');
    app.notation = STORE.get('notation');
    applyTheme(STORE.get('theme'));
    app.lang = STORE.get('lang');
    T.setLang(app.lang);
    document.documentElement.setAttribute('lang', app.lang);
    document.documentElement.setAttribute('dir', app.lang === 'ar' ? 'rtl' : 'ltr');
    $$('[data-i18n]').forEach(function (el) { el.textContent = t(el.getAttribute('data-i18n')); });
    $$('[data-i18n-placeholder]').forEach(function (el) { el.setAttribute('placeholder', t(el.getAttribute('data-i18n-placeholder'))); });
    document.title = app.lang === 'ar' ? 'ميزان — حاسبة هندسية وعلمية شاملة' : 'Mizan — Universal Engineering & Scientific Calculator';
    renderNav();

    on($('#themeBtn'), 'click', function () { applyTheme(app.theme === 'dark' ? 'light' : 'dark'); });
    var smb = $('#searchMobileBtn');
    if (smb) on(smb, 'click', function () { location.hash = '#/search'; });
    on($('#langBtn'), 'click', function () { applyLang(app.lang === 'ar' ? 'en' : 'ar'); });
    on($('#menuBtn'), 'click', function () {
      var sb = $('#sidebar'); var open = !sb.classList.contains('open');
      sb.classList.toggle('open', open);
      $('#scrim').hidden = !open;
      this.setAttribute('aria-expanded', String(open));
    });
    on($('#scrim'), 'click', closeDrawer);

    wireSearch();
    if (root.EC.pwa) root.EC.pwa.register();
    renderInstall();
    root.addEventListener('hashchange', render);
    if (!location.hash) location.hash = '#/dashboard';
    render();
  }

  /* ---------- global search ---------- */
  function wireSearch() {
    var input = $('#globalSearch'), pop = $('#searchPop');
    if (!input) return;
    var activeIdx = -1, items = [];

    function hide() { pop.hidden = true; pop.innerHTML = ''; activeIdx = -1; }
    function show(q) {
      var res = SEARCH.query(q, 5);
      var html = '';
      if (res.conversion) {
        var c = app.registry.convert(res.conversion.value, res.conversion.from, res.conversion.to, app.lang);
        html += '<div class="sp-head">' + esc(t('conversionDetected')) + '</div>' +
          '<div class="sp-item" data-go="#/convert?from=' + encodeURIComponent(res.conversion.from) + '&to=' + encodeURIComponent(res.conversion.to) + '&value=' + res.conversion.value + '">' +
          icon('swap', 16) + '<span>' + esc(res.conversion.value + ' ' + res.conversion.from + ' = ' + num(c.value) + ' ' + res.conversion.to) + '</span><span class="kind">' + esc(t('kind_unit')) + '</span></div>';
      }
      items = [];
      res.groups.forEach(function (g) {
        html += '<div class="sp-head">' + esc(t('kind_' + g.kind)) + '</div>';
        g.items.forEach(function (it) {
          items.push(it);
          html += '<div class="sp-item" data-go="' + esc(it.route) + '"><span>' + icon(g.kind === 'eq' ? 'sigma' : g.kind === 'calc' ? 'calculator' : g.kind === 'unit' ? 'swap' : g.kind === 'param' ? 'sliders' : g.kind === 'material' ? 'cube' : 'code', 16) + '</span>' +
            '<span class="truncate">' + esc(loc(it.title)) + '</span><span class="kind">' + esc(t('kind_' + g.kind)) + '</span></div>';
        });
      });
      if (!html) html = '<div class="sp-head">' + esc(t('emptySearch')) + '</div><div class="sp-item"><span class="truncate">' + esc(t('emptySearchSub')) + '</span></div>';
      pop.innerHTML = html;
      pop.hidden = false;
      $$('.sp-item[data-go]', pop).forEach(function (el) {
        on(el, 'click', function () { hide(); input.blur(); location.hash = el.getAttribute('data-go').slice(1); });
      });
    }
    on(input, 'input', function () { if (input.value.trim().length >= 2) show(input.value.trim()); else hide(); });
    on(input, 'focus', function () { if (input.value.trim().length >= 2) show(input.value.trim()); });
    on(input, 'keydown', function (e) {
      var opts = $$('.sp-item[data-go]', pop);
      if (e.key === 'Escape') { hide(); input.blur(); }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        activeIdx = Math.max(0, Math.min(opts.length - 1, activeIdx + (e.key === 'ArrowDown' ? 1 : -1)));
        opts.forEach(function (o, i) { o.classList.toggle('active', i === activeIdx); });
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        if (activeIdx > -1 && opts[activeIdx]) { location.hash = opts[activeIdx].getAttribute('data-go').slice(1); hide(); }
        else if (input.value.trim()) { location.hash = '#/search?q=' + encodeURIComponent(input.value.trim()); hide(); }
      }
    });
    on($('#searchForm'), 'submit', function (e) {
      e.preventDefault();
      if (input.value.trim()) { location.hash = '#/search?q=' + encodeURIComponent(input.value.trim()); hide(); }
    });
    document.addEventListener('click', function (e) {
      if (!pop.hidden && !pop.contains(e.target) && e.target !== input) hide();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === '/' && document.activeElement !== input && !/input|textarea|select/i.test(document.activeElement.tagName)) {
        e.preventDefault(); input.focus();
      }
    });
  }

  /* ---------- install affordance ---------- */
  function installHTML() {
    var pwa = root.EC.pwa;
    if (!pwa || pwa.installed()) return '';
    if (pwa.canInstall()) {
      return '<button class="install-btn" data-install="1">' + icon('download', 15) +
        '<span>' + esc(app.lang === 'ar' ? 'ثبّت التطبيق' : 'Install app') + '</span></button>';
    }
    return '<div class="install-hint">' + esc(app.lang === 'ar' ? 'التثبيت: ' + pwa.instructions() : 'Install: ' + pwa.instructions()) + '</div>';
  }
  function renderInstall() {
    var slot = $('#installSlot');
    if (slot) {
      slot.innerHTML = installHTML();
      var b = $('[data-install]', slot);
      if (b) on(b, 'click', function () {
        root.EC.pwa.install().then(function (outcome) {
          if (outcome === 'accepted') toast(app.lang === 'ar' ? 'تم التثبيت' : 'Installed', 'success');
          renderInstall();
        });
      });
    }
    var slot2 = $('#installSlot2');
    if (slot2) {
      slot2.innerHTML = installHTML();
      var b2 = $('[data-install]', slot2);
      if (b2) on(b2, 'click', function () { root.EC.pwa.install().then(renderInstall); });
    }
  }
  root.addEventListener('mizan:installable', renderInstall);

  var API = {
    app: app, start: start, renderInstall: renderInstall, installHTML: installHTML, register: register, go: go, render: render,
    esc: esc, $: $, $$: $$, on: on, t: t, loc: loc, icon: icon, math: math,
    num: num, unitLabel: unitLabel, prettyUnit: prettyUnit, formulaTex: formulaTex, symbols: symbols, labelTables: labelTables, toast: toast, modal: modal, confirmDialog: confirmDialog,
    copy: copy, statusBadge: statusBadge, kindBadge: kindBadge, discName: discName,
    pageHead: pageHead, emptyState: emptyState, warnBox: warnBox,
    applyTheme: applyTheme, applyLang: applyLang, CH: CH
  };
  root.EC.ui = API;
})(typeof window !== 'undefined' ? window : globalThis);
