/* Bottom-navigation overlap probe over the Chrome DevTools Protocol.
 *
 *   node tests/nav-cdp.js [base-url] [langs] [themes] [widths]
 *
 * No puppeteer: it launches Chrome with a debugging port and drives it over the
 * protocol, so the same measurement runs on the deployed site and on a local
 * file. For each viewport it scrolls to the very bottom of a route and reports
 * the gap between the top of the fixed bottom navigation and the bottom of the
 * last visible content line. A negative gap means the navigation covers content.
 */
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const BASE = process.argv[2] || 'https://7medhat7.github.io/mizan-engineering/';
const LANGS = (process.argv[3] || 'ar').split(',');
const THEMES = (process.argv[4] || 'dark').split(',');
const WIDTHS = process.argv[5] ? process.argv[5].split(',').map(Number) : null;
const CHROME = '/usr/bin/google-chrome';
const PORT = 9333;

const VIEWPORTS = [
  [320, 568, 'portrait'], [360, 640, 'portrait'], [375, 667, 'portrait'], [390, 844, 'portrait'],
  [412, 915, 'portrait'], [430, 932, 'portrait'], [480, 800, 'portrait'],
  [568, 320, 'landscape'], [667, 375, 'landscape'], [844, 390, 'landscape'],
  [915, 412, 'landscape'], [932, 430, 'landscape'], [800, 480, 'landscape']
];
const ROUTES = [
  ['#/dashboard', 'dashboard'],
  ['#/calc/bearing_capacity', 'bearing'],
  ['#/calc/beam_ss', 'beam'],
  ['#/convert', 'converter'],
  ['#/equations', 'equations'],
  ['#/settings', 'settings']
];

const MEASURE = `(() => {
  const nav = document.querySelector('.bottomnav');
  if (!nav) return { error: 'no bottomnav' };
  const nr = nav.getBoundingClientRect();
  const ns = getComputedStyle(nav);
  const visible = ns.display !== 'none' && nr.height > 0;
  const nodes = document.querySelectorAll('#view *, .app-footer');
  let last = null;
  for (let i = nodes.length - 1; i >= 0; i--) {
    const el = nodes[i];
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || cs.position === 'fixed') continue;
    const r = el.getBoundingClientRect();
    if (r.height < 1 || r.width < 1) continue;
    const own = Array.prototype.some.call(el.childNodes, n => n.nodeType === 3 && n.nodeValue.trim().length > 1);
    if (!own && !el.matches('input, select, button, td, th, .math, .mono')) continue;
    last = el; break;
  }
  const lr = last ? last.getBoundingClientRect() : null;
  const footer = document.querySelector('.app-footer');
  return {
    visible,
    navTop: Math.round(nr.top),
    navHeight: Math.round(nr.height),
    navPadBottom: ns.paddingBottom,
    lastTag: last ? last.tagName.toLowerCase() + (last.className ? '.' + String(last.className).split(' ')[0] : '') : null,
    lastBottom: lr ? Math.round(lr.bottom) : null,
    clearance: lr ? Math.round(nr.top - lr.bottom) : null,
    footerBottom: footer ? Math.round(footer.getBoundingClientRect().bottom) : null,
    viewportH: innerHeight,
    atEnd: Math.abs(document.documentElement.scrollHeight - scrollY - innerHeight) < 2,
    scrollHeight: document.documentElement.scrollHeight
  };
})()`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const userDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nav-cdp-'));
  const chrome = spawn(CHROME, [
    '--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars',
    '--remote-debugging-port=' + PORT, '--user-data-dir=' + userDir, 'about:blank'
  ], { stdio: 'ignore' });

  let version = null;
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch('http://127.0.0.1:' + PORT + '/json/version');
      version = await r.json();
      break;
    } catch (e) { await sleep(250); }
  }
  if (!version) { chrome.kill(); throw new Error('chrome did not start'); }

  const ws = new WebSocket(version.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let id = 0;
  const pending = new Map();
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
    }
  };
  const send = (method, params, sessionId) => new Promise((resolve, reject) => {
    const mid = ++id;
    pending.set(mid, { resolve, reject });
    ws.send(JSON.stringify({ id: mid, method, params: params || {}, sessionId }));
  });

  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  await send('Page.enable', {}, sessionId);
  await send('Runtime.enable', {}, sessionId);

  const results = [];
  for (const [w, h, orient] of VIEWPORTS) {
    if (WIDTHS && !WIDTHS.includes(w)) continue;
    await send('Emulation.setDeviceMetricsOverride', {
      width: w, height: h, deviceScaleFactor: 1, mobile: w < 900,
      screenWidth: w, screenHeight: h
    }, sessionId);
    for (const lang of LANGS) {
      for (const theme of THEMES) {
        for (const [route, name] of ROUTES) {
          const url = BASE + '?lang=' + lang + '&theme=' + theme + route;
          await send('Page.navigate', { url }, sessionId);
          let ok = false;
          for (let i = 0; i < 40; i++) {
            const r = await send('Runtime.evaluate', {
              expression: 'document.readyState === "complete" && !!document.querySelector("#view") && document.querySelector("#view").children.length > 0',
              returnByValue: true
            }, sessionId);
            if (r.result && r.result.value) { ok = true; break; }
            await sleep(150);
          }
          await sleep(200);
          await send('Runtime.evaluate', { expression: 'window.scrollTo(0, document.documentElement.scrollHeight)' }, sessionId);
          await sleep(250);
          const m = await send('Runtime.evaluate', { expression: MEASURE, returnByValue: true }, sessionId);
          const v = (m.result && m.result.value) || { error: 'no value' };
          results.push({ w, h, orient, lang, theme, route: name, phase: 'static', ready: ok, ...v });
        }
        // content that grows after interaction
        const url = BASE + '?lang=' + lang + '&theme=' + theme + '#/calc/bearing_capacity';
        await send('Page.navigate', { url }, sessionId);
        for (let i = 0; i < 40; i++) {
          const r = await send('Runtime.evaluate', {
            expression: '!!document.querySelector("[data-field=\\"B\\"]")', returnByValue: true
          }, sessionId);
          if (r.result && r.result.value) break;
          await sleep(150);
        }
        await send('Runtime.evaluate', {
          expression: `(() => { const el = document.querySelector('[data-field="B"]'); if (!el) return false; el.value = '2.75'; el.dispatchEvent(new Event('input', {bubbles:true})); el.dispatchEvent(new Event('change', {bubbles:true})); return true; })()`,
          returnByValue: true
        }, sessionId);
        await sleep(400);
        await send('Runtime.evaluate', { expression: 'window.scrollTo(0, document.documentElement.scrollHeight)' }, sessionId);
        await sleep(300);
        const m = await send('Runtime.evaluate', { expression: MEASURE, returnByValue: true }, sessionId);
        const v = (m.result && m.result.value) || { error: 'no value' };
        results.push({ w, h, orient, lang, theme, route: 'bearing after input', phase: 'grown', ...v });

        // a taller bar (larger text setting, wrapped label): the page padding must follow
        await send('Runtime.evaluate', {
          expression: `document.documentElement.style.setProperty('--bottomnav-h', '96px')`,
          returnByValue: true
        }, sessionId);
        await sleep(350);
        await send('Runtime.evaluate', { expression: 'window.scrollTo(0, document.documentElement.scrollHeight)' }, sessionId);
        await sleep(250);
        const tb = await send('Runtime.evaluate', { expression: MEASURE, returnByValue: true }, sessionId);
        const tv = (tb.result && tb.result.value) || { error: 'no value' };
        results.push({ w, h, orient, lang, theme, route: 'tall bar 96px', phase: 'tallbar', ...tv });
      }
    }
  }

  ws.close();
  chrome.kill();
  try { fs.rmSync(userDir, { recursive: true, force: true }); } catch (e) {}

  const bad = results.filter((r) => r.error || (r.visible && (r.clearance === null || r.clearance < 0 || r.atEnd === false)));
  const worst = results.filter((r) => typeof r.clearance === 'number').sort((a, b) => a.clearance - b.clearance).slice(0, 10);
  console.log(JSON.stringify({
    base: BASE,
    runs: results.length,
    failures: bad.length,
    worst: worst.map((r) => `${r.w}x${r.h} ${r.orient} ${r.lang}/${r.theme} ${r.route} ${r.phase}: navTop=${r.navTop} navH=${r.navHeight} last=${r.lastTag} bottom=${r.lastBottom} clearance=${r.clearance} atEnd=${r.atEnd}`),
    problems: bad.slice(0, 25).map((r) => `${r.w}x${r.h} ${r.orient} ${r.lang}/${r.theme} ${r.route} ${r.phase}: ${r.error || 'clearance=' + r.clearance + ' atEnd=' + r.atEnd + ' last=' + r.lastTag}`)
  }, null, 2));
  if (process.env.NAV_DUMP) fs.writeFileSync(process.env.NAV_DUMP, JSON.stringify(results, null, 1));
}

main().catch((e) => { console.error(e); process.exit(1); });
