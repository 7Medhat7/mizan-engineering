/* Views: materials, constants, codes, history, favourites, settings, search. */
(function (root) {
  'use strict';
  var UI = root.EC.ui, app = UI.app, T = root.EC.i18n, STORE = root.EC.store, U = root.EC.units;
  var t = UI.t, loc = UI.loc, esc = UI.esc, $ = UI.$, $$ = UI.$$, on = UI.on;

  function statusBadgeProp(s) {
    var map = { standard: 'badge-green', typical: 'badge-cyan', range: 'badge-amber', exact: 'badge-green', measured: 'badge-cyan' };
    return '<span class="badge ' + (map[s] || 'badge-grey') + '">' + esc(t('status_' + s)) + '</span>';
  }

  /* ============================ materials ============================ */
  function materials(q) {
    var list = app.data.materials.materials;
    var groups = Object.keys(list.reduce(function (a, m) { a[m.group] = 1; return a; }, {}));
    var filter = q.group || 'all';
    var shown = filter === 'all' ? list : list.filter(function (m) { return m.group === filter; });
    var html = UI.pageHead({
      title: t('materials'),
      sub: t('materialsSub'),
      crumbs: [{ label: t('dashboard'), route: '#/dashboard' }, { label: t('materials') }]
    });
    html += '<div class="card" style="margin-bottom:var(--s4)"><div class="chips">' +
      '<button class="chip" data-mg="all" aria-pressed="' + (filter === 'all') + '">' + esc(t('allDisciplines')) + '</button>' +
      groups.map(function (g) { return '<button class="chip" data-mg="' + g + '" aria-pressed="' + (filter === g) + '">' + esc(t('matGroup_' + g)) + '</button>'; }).join('') +
      '</div></div>';
    html += shown.map(function (m) {
      return '<section class="card" style="margin-bottom:var(--s4)" id="m_' + m.id + '">' +
        '<div class="card-head"><div><h3>' + esc(loc(m.name)) + '</h3><div class="sub">' + esc(m.standard) + '</div></div><div class="spacer"></div>' +
        '<span class="badge badge-grey">' + esc(t('matGroup_' + m.group)) + '</span></div>' +
        '<div class="table-wrap"><table class="data"><thead><tr><th>' + esc(t('property')) + '</th><th class="num">' + esc(t('valueCol')) + '</th><th>' + esc(t('unitCol')) + '</th><th>' + esc(t('statusCol')) + '</th><th>' + esc(t('sourceCol')) + '</th></tr></thead><tbody>' +
        m.props.map(function (p) {
          return '<tr><td>' + esc(loc(p.label)) + (p.note ? '<div class="hint">' + esc(loc(p.note)) + '</div>' : '') + '</td>' +
            '<td class="num mono">' + esc(U.fmt(p.v, 6)) + '</td><td>' + esc(p.u ? UI.unitLabel(p.u) : t('dimensionless')) + '</td><td>' + statusBadgeProp(p.status) + '</td>' +
            '<td class="hint" style="min-width:220px"><bdi dir="ltr">' + esc(p.ref || t('noSource')) + '</bdi></td></tr>';
        }).join('') + '</tbody></table></div></section>';
    }).join('');
    app.afterRender = function () {
      $$('[data-mg]').forEach(function (b) { on(b, 'click', function () { location.hash = '#/materials?group=' + b.getAttribute('data-mg'); }); });
      if (q.open) { var el = $('#m_' + q.open); if (el) el.scrollIntoView({ block: 'center' }); }
    };
    return html;
  }

  /* ============================ constants ============================ */
  function constants(q) {
    var term = (q.q || '').toLowerCase();
    var groups = [['constants', t('constants')], ['coefficients', t('constants')]];
    function rows(items) {
      return items.filter(function (c) {
        return !term || (c.name + ' ' + c.sym + ' ' + c.id).toLowerCase().indexOf(term) > -1;
      }).map(function (c) {
        return '<tr><td><div>' + esc(loc(c.name)) + '</div><div class="hint mono">' + esc(c.sym) + '</div>' + (c.note ? '<div class="hint">' + esc(loc(c.note)) + '</div>' : '') + '</td>' +
          '<td class="num mono">' + esc(U.fmt(c.v, 8)) + '</td><td>' + esc(UI.unitLabel(c.u) || t('dimensionless')) + '</td><td>' + statusBadgeProp(c.status) + '</td>' +
          '<td class="hint"><bdi dir="ltr">' + esc(c.ref || c.unc || '') + '</bdi></td></tr>';
      }).join('');
    }
    var html = UI.pageHead({
      title: t('constants'),
      sub: t('constantsSub'),
      crumbs: [{ label: t('dashboard'), route: '#/dashboard' }, { label: t('constants') }],
      actions: '<input class="input" id="kSearch" placeholder="' + esc(t('search')) + '" value="' + esc(q.q || '') + '" style="width:220px">'
    });
    html += '<section class="card"><div class="card-head"><h3>' + esc(t('constants')) + '</h3><div class="spacer"></div><span class="hint">' + esc(app.data.constants.source_main) + '</span></div>' +
      '<div class="table-wrap"><table class="data"><thead><tr><th>' + esc(t('property')) + '</th><th class="num">' + esc(t('valueCol')) + '</th><th>' + esc(t('unitCol')) + '</th><th>' + esc(t('statusCol')) + '</th><th>' + esc(t('source')) + '</th></tr></thead><tbody>' +
      rows(app.data.constants.constants) + '</tbody></table></div></section>' +
      '<section class="card" style="margin-top:var(--s4)"><div class="card-head"><h3>' + esc(t('constants')) + ' — coefficients</h3></div>' +
      '<div class="table-wrap"><table class="data"><thead><tr><th>' + esc(t('property')) + '</th><th class="num">' + esc(t('valueCol')) + '</th><th>' + esc(t('unitCol')) + '</th><th>' + esc(t('statusCol')) + '</th><th>' + esc(t('source')) + '</th></tr></thead><tbody>' +
      rows(app.data.constants.coefficients) + '</tbody></table></div></section>';
    app.afterRender = function () {
      var el = $('#kSearch');
      if (el) on(el, 'keydown', function (e) { if (e.key === 'Enter') location.hash = '#/constants?q=' + encodeURIComponent(el.value); });
    };
    return html;
  }

  /* ============================ codes ============================ */
  function codes() {
    var html = UI.pageHead({
      title: t('codes'),
      sub: t('codesSub'),
      crumbs: [{ label: t('dashboard'), route: '#/dashboard' }, { label: t('codes') }]
    });
    html += '<div class="card" style="margin-bottom:var(--s4)">' + UI.warnBox(t('codesNote'), 'info') + '</div>';
    html += '<div class="grid grid-2">' + app.data.codes.codes.map(function (c) {
      return '<section class="card"><div class="card-head"><div><h3>' + esc(c.label || c.id) + '</h3><div class="sub">' + esc(c.body) + '</div></div><div class="spacer"></div><span class="badge badge-grey">' + esc(app.lang === 'ar' && c.region_ar ? c.region_ar : c.region) + '</span></div>' +
        '<p style="font-size:13px;color:var(--text-2)">' + esc(c.name) + '</p>' +
        '<p style="font-size:13px;margin-top:var(--s2)">' + esc(loc(c.scope)) + '</p>' +
        '<div class="chips" style="margin-top:var(--s3)">' + c.topics.map(function (tp, ti) {
          var label = (app.lang === 'ar' && c.topics_ar && c.topics_ar[ti]) ? c.topics_ar[ti] : tp;
          return '<span class="badge badge-blue">' + esc(label) + '</span>';
        }).join('') + '</div>' +
        (c.equations && c.equations.length ? '<div class="section-title">' + esc(t('linkedEquations')) + '</div><div class="list">' + c.equations.map(function (id) {
          var e = app.data.equations.equations.filter(function (x) { return x.id === id; })[0];
          return e ? '<div class="list-row" data-go="#/equation/' + id + '"><div class="grow"><div class="title truncate">' + esc(loc(e.name)) + '</div></div></div>' : '';
        }).join('') + '</div>' : '') + '</section>';
    }).join('') + '</div>';
    return html;
  }

  /* ============================ history ============================ */
  function history() {
    var items = STORE.get('history');
    var html = UI.pageHead({
      title: t('history'),
      sub: t('historySub'),
      crumbs: [{ label: t('dashboard'), route: '#/dashboard' }, { label: t('history') }],
      actions: items.length ? '<button class="btn btn-sm" id="hClear">' + UI.icon('trash', 15) + esc(t('clearHistory')) + '</button>' : ''
    });
    if (!items.length) {
      return html + UI.emptyState('clock', t('emptyHistory'), t('emptyHistorySub'), '<a class="btn btn-primary" href="#/calculators">' + esc(t('calculators')) + '</a>');
    }
    html += '<div class="card"><div class="table-wrap"><table class="data"><thead><tr><th>' + esc(t('property')) + '</th><th>' + esc(t('result')) + '</th><th>' + esc(t('savedAt')) + '</th><th></th></tr></thead><tbody>' +
      items.map(function (h) {
        return '<tr><td><div class="title">' + esc(loc(h.title)) + '</div><div class="hint">' + esc(h.kind) + '</div></td>' +
          '<td class="mono">' + esc(h.resultText || '') + '</td>' +
          '<td class="hint">' + esc(new Date(h.ts).toLocaleString(app.lang === 'ar' ? 'ar-EG' : 'en-GB')) + '</td>' +
          '<td><div class="chips"><button class="btn btn-sm btn-ghost" data-open="' + esc(h.route || '#/history') + '">' + esc(t('reopen')) + '</button>' +
          '<button class="btn btn-sm btn-ghost" data-del="' + h.id + '" aria-label="' + esc(t('delete')) + '">' + UI.icon('trash', 14) + '</button></div></td></tr>';
      }).join('') + '</tbody></table></div></div>';
    app.afterRender = function () {
      $$('[data-open]').forEach(function (b) { on(b, 'click', function () { location.hash = b.getAttribute('data-open').slice(1); }); });
      $$('[data-del]').forEach(function (b) {
        on(b, 'click', function () { STORE.removeHistory(b.getAttribute('data-del')); UI.render(); });
      });
      on($('#hClear'), 'click', function () {
        UI.confirmDialog(t('confirmClear'), function () { STORE.clearHistory(); UI.render(); UI.toast(t('clearHistory'), 'success'); });
      });
    };
    return html;
  }

  /* ============================ favourites ============================ */
  function favorites() {
    var items = STORE.get('favorites');
    var html = UI.pageHead({
      title: t('favorites'),
      sub: t('favSub'),
      crumbs: [{ label: t('dashboard'), route: '#/dashboard' }, { label: t('favorites') }],
      actions: items.length ? '<button class="btn btn-sm" id="fClear">' + UI.icon('trash', 15) + esc(t('clearFavs')) + '</button>' : ''
    });
    if (!items.length) return html + UI.emptyState('star', t('emptyFav'), t('emptyFavSub'), '<a class="btn btn-primary" href="#/equations">' + esc(t('equations')) + '</a>');
    html += '<div class="grid grid-3">' + items.map(function (f) {
      var route = f.type === 'equation' ? '#/equation/' + f.id : f.type === 'calculator' ? '#/calc/' + f.id : '#/convert';
      return '<article class="eq-card" data-go="' + route + '"><div class="badge badge-grey">' + esc(f.type) + '</div>' +
        '<div class="name">' + esc(loc(f.label)) + '</div>' +
        '<div class="foot"><span class="hint">' + esc(new Date(f.ts).toLocaleDateString(app.lang === 'ar' ? 'ar-EG' : 'en-GB')) + '</span>' +
        '<span style="margin-inline-start:auto;color:var(--amber)">' + UI.icon('star', 16) + '</span></div></article>';
    }).join('') + '</div>';
    app.afterRender = function () {
      $$('[data-go]').forEach(function (el) { on(el, 'click', function () { location.hash = el.getAttribute('data-go').slice(1); }); });
      on($('#fClear'), 'click', function () { UI.confirmDialog(t('confirmClear'), function () { STORE.clearFavs(); UI.render(); }); });
    };
    return html;
  }

  /* ============================ settings ============================ */
  function settings() {
    var codes = app.data.codes.codes;
    var html = UI.pageHead({
      title: t('settings'),
      sub: t('settingsSub'),
      crumbs: [{ label: t('dashboard'), route: '#/dashboard' }, { label: t('settings') }]
    });
    html += '<div class="grid grid-2"><section class="card"><div class="card-head"><h3>' + esc(t('language')) + '</h3></div>' +
      '<div class="chips"><button class="chip" data-lang="en" aria-pressed="' + (app.lang === 'en') + '">English</button>' +
      '<button class="chip" data-lang="ar" aria-pressed="' + (app.lang === 'ar') + '">العربية</button></div>' +
      '<div class="card-head" style="margin-top:var(--s5)"><h3>' + esc(t('theme')) + '</h3></div>' +
      '<div class="chips"><button class="chip" data-theme="dark" aria-pressed="' + (app.theme === 'dark') + '">' + esc(t('dark')) + '</button>' +
      '<button class="chip" data-theme="light" aria-pressed="' + (app.theme === 'light') + '">' + esc(t('light')) + '</button></div>' +
      '<div class="card-head" style="margin-top:var(--s5)"><h3>' + esc(t('notation')) + '</h3></div>' +
      '<div class="chips"><button class="chip" data-not="auto" aria-pressed="' + (app.notation === 'auto') + '">' + esc(t('auto')) + '</button>' +
      '<button class="chip" data-not="scientific" aria-pressed="' + (app.notation === 'scientific') + '">' + esc(t('scientific')) + '</button></div>' +
      '<div class="card-head" style="margin-top:var(--s5)"><h3>' + esc(t('precision')) + '</h3></div>' +
      '<div class="chips">' + [3, 4, 5, 6, 8, 10].map(function (p) {
        return '<button class="chip" data-prec="' + p + '" aria-pressed="' + (app.precision === p) + '">' + p + '</button>';
      }).join('') + '</div></section>' +
      '<section class="card"><div class="card-head"><h3>' + esc(t('defaultCode')) + '</h3></div>' +
      '<select class="select" id="setCode">' + codes.map(function (c) {
        return '<option value="' + c.id + '"' + (STORE.get('defaultCode') === c.id ? ' selected' : '') + '>' + esc((c.label || c.id) + ' — ' + c.body) + '</option>';
      }).join('') + '</select>' +
      '<div class="section-title">' + esc(t('appSection')) + '</div>' +
      '<p class="hint" style="margin-bottom:var(--s2)">' + esc(t('appSub')) + '</p>' +
      '<div id="installSlot2" style="margin-bottom:var(--s3)"></div>' +
      '<p class="hint" id="swStatus"></p>' +
      '<div class="section-title">' + esc(t('dataNote')) + '</div>' +
      '<p class="hint">' + esc(t('dataNote')) + '</p>' +
      '<div class="chips" style="margin-top:var(--s5)">' +
      '<button class="btn btn-sm" id="setExport">' + UI.icon('download', 14) + esc(t('exportData')) + '</button>' +
      '<button class="btn btn-sm" id="setReset">' + UI.icon('trash', 14) + esc(t('resetAll')) + '</button></div>' +
      '</section></div>';
    app.afterRender = function () {
      $$('[data-lang]').forEach(function (b) { on(b, 'click', function () { UI.applyLang(b.getAttribute('data-lang')); }); });
      $$('[data-theme]').forEach(function (b) { on(b, 'click', function () { UI.applyTheme(b.getAttribute('data-theme')); UI.render(); }); });
      $$('[data-not]').forEach(function (b) { on(b, 'click', function () { STORE.set('notation', b.getAttribute('data-not')); app.notation = b.getAttribute('data-not'); UI.render(); }); });
      $$('[data-prec]').forEach(function (b) { on(b, 'click', function () { var p = parseInt(b.getAttribute('data-prec'), 10); STORE.set('precision', p); app.precision = p; UI.render(); }); });
      on($('#setCode'), 'change', function () { STORE.set('defaultCode', this.value); UI.toast('Saved', 'success'); });
      if (UI.renderInstall) UI.renderInstall();
      var swEl = $('#swStatus');
      if (swEl) {
        var online = 'serviceWorker' in navigator && location.protocol !== 'file:';
        swEl.textContent = online
          ? (app.lang === 'ar' ? 'التطبيق مخزّن للعمل بدون إنترنت.' : 'Cached for offline use by the service worker.')
          : (app.lang === 'ar' ? 'النسخة المحلية من الملف: لا يعمل التخزين بدون خادم.' : 'Opened from a local file: offline caching needs the hosted version.');
      }
      on($('#setExport'), 'click', function () {
        var blob = new Blob([JSON.stringify(STORE.state, null, 2)], { type: 'application/json' });
        var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'mizan-data.json'; a.click();
        URL.revokeObjectURL(a.href);
      });
      on($('#setReset'), 'click', function () {
        UI.confirmDialog(t('confirmClear'), function () { STORE.clearHistory(); STORE.clearFavs(); UI.render(); UI.toast(t('resetAll'), 'success'); });
      });
    };
    return html;
  }

  /* ============================ search page ============================ */
  function unitCategory(it) {
    var cats = (app.registry && app.registry.categories) || [];
    var c = cats.filter(function (x) { return x.id === it.catId; })[0];
    return c ? loc(c.name) : (it.sub || '');
  }
  function searchView(q) {
    var term = q.q || '';
    var res = term ? root.EC.search.query(term, 20) : { groups: [], conversion: null, total: 0 };
    var html = UI.pageHead({ title: t('search') + (term ? ': ' + term : ''), sub: (res.total || 0) + ' ' + t('results'), crumbs: [{ label: t('dashboard'), route: '#/dashboard' }, { label: t('search') }] });
    html += '<form class="card search-page" id="searchPageForm" role="search" style="margin-bottom:var(--s4)">' +
      '<input id="pageSearch" type="search" autocomplete="off" value="' + esc(term) + '" placeholder="' + esc(t('searchPlaceholder')) + '" aria-label="' + esc(t('search')) + '">' +
      '<button class="btn btn-primary" type="submit">' + esc(t('search')) + '</button></form>';
    if (res.conversion) {
      var c = app.registry.convert(res.conversion.value, res.conversion.from, res.conversion.to, app.lang);
      html += '<div class="card" style="margin-bottom:var(--s4)"><div class="card-head"><h3>' + esc(t('conversionDetected')) + '</h3></div>' +
        '<div class="result-hero"><div class="result-value">' + U.fmt(c.value, 8) + ' <span class="u">' + esc(res.conversion.to) + '</span></div>' +
        '<div class="hint"><bdi dir="ltr">' + esc(res.conversion.value + ' ' + res.conversion.from + ' = ' + U.fmt(c.value, 8) + ' ' + res.conversion.to) + '</bdi></div></div></div>';
    }
    app.afterRender = function () {
      $$('[data-go]').forEach(function (el) { on(el, 'click', function () { location.hash = el.getAttribute('data-go').slice(1); }); });
      var box = document.getElementById('pageSearch');
      var form = document.getElementById('searchPageForm');
      if (box) {
        var timer = null;
        on(box, 'input', function () {
          clearTimeout(timer);
          timer = setTimeout(function () {
            location.hash = '#/search' + (box.value.trim() ? '?q=' + encodeURIComponent(box.value.trim()) : '');
          }, 220);
        });
        if (form) on(form, 'submit', function (e) {
          e.preventDefault();
          location.hash = '#/search' + (box.value.trim() ? '?q=' + encodeURIComponent(box.value.trim()) : '');
        });
        box.focus();
        box.setSelectionRange(box.value.length, box.value.length);
      }
    };
    if (!term) return html + UI.emptyState('search', t('emptySearch'), t('emptySearchSub'));
    if (!res.groups.length) return html + UI.emptyState('search', t('emptySearch'), t('emptySearchSub'));
    html += res.groups.map(function (g) {
      return '<section class="card" style="margin-bottom:var(--s4)"><div class="card-head"><h3>' + esc(t('kind_' + g.kind)) + '</h3><div class="spacer"></div><span class="hint">' + g.items.length + '</span></div><div class="list">' +
        g.items.map(function (it) {
          return '<div class="list-row" data-go="' + esc(it.route) + '"><div class="grow"><div class="title truncate">' + esc(loc(it.title)) + '</div><div class="meta truncate">' +
            ((it.kind === 'eq' || it.kind === 'param') && it.sub ? '<span class="math">' + UI.math(UI.formulaTex(it.sub), false) + '</span>'
              : it.kind === 'unit' ? esc(unitCategory(it)) : esc(loc(it.sub || ''))) + '</div></div></div>';
        }).join('') + '</div></section>';
    }).join('');
    return html;
  }

  UI.register('materials', materials);
  UI.register('constants', constants);
  UI.register('codes', codes);
  UI.register('history', history);
  UI.register('favorites', favorites);
  UI.register('settings', settings);
  UI.register('search', searchView);
})(typeof window !== 'undefined' ? window : globalThis);
