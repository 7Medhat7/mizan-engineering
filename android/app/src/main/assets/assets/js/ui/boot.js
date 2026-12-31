/* Entry point: hand control to the shell once every module is loaded. */
(function (root) {
  'use strict';
  function boot() {
    if (!root.EC_DATA) {
      document.getElementById('view').innerHTML = '<div class="card">Data bundle missing. Run <code>node build.js</code> to regenerate <code>data/bundle.js</code>.</div>';
      return;
    }
    var q = new URLSearchParams(location.search);
    if (q.get('lang') === 'ar' || q.get('lang') === 'en') root.EC.store.set('lang', q.get('lang'));
    if (q.get('theme') === 'dark' || q.get('theme') === 'light') root.EC.store.set('theme', q.get('theme'));
    root.EC.ui.start();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(typeof window !== 'undefined' ? window : globalThis);
