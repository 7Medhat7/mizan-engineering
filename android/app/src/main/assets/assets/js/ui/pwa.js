/* PWA glue: register the service worker (https only) and offer a quiet
   install control. If the browser never fires beforeinstallprompt, the
   control becomes the manual instruction for the device instead of a dead
   button. */
(function (root) {
  'use strict';
  var deferred = null;
  var installed = false;

  function isStandalone() {
    return (root.matchMedia && root.matchMedia('(display-mode: standalone)').matches) ||
      root.navigator.standalone === true;
  }

  function register() {
    if (!('serviceWorker' in root.navigator)) return;
    // file:// cannot host a service worker; only register over http(s)
    if (location.protocol !== 'https:' && location.hostname !== 'localhost' && location.protocol !== 'http:') return;
    root.addEventListener('load', function () {
      root.navigator.serviceWorker.register('sw.js', { scope: './' }).catch(function () { /* ignore */ });
    });
  }

  function instructions() {
    var ua = navigator.userAgent;
    var ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    var ar = root.EC && root.EC.i18n && root.EC.i18n.getLang() === 'ar';
    if (ios) {
      return ar ? 'على الآيفون: زر المشاركة في سفاري ← إضافة إلى الشاشة الرئيسية.'
                : 'On iPhone: Safari share button, then Add to Home Screen.';
    }
    return ar ? 'في كروم: القائمة (⋮) ← تثبيت التطبيق.'
              : 'In Chrome: menu (⋮), then Install app.';
  }

  root.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferred = e;
    root.dispatchEvent(new CustomEvent('mizan:installable'));
  });
  root.addEventListener('appinstalled', function () { installed = true; deferred = null; });

  function install() {
    if (!deferred) return Promise.resolve('unavailable');
    var p = deferred;
    deferred = null;
    p.prompt();
    return p.userChoice.then(function (c) { return c.outcome; });
  }

  root.EC = root.EC || {};
  root.EC.pwa = {
    register: register,
    canInstall: function () { return !!deferred; },
    isStandalone: isStandalone,
    installed: function () { return installed || isStandalone(); },
    install: install,
    instructions: instructions
  };
  register();
})(typeof window !== 'undefined' ? window : globalThis);
