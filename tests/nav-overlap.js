/* Bottom-navigation overlap probe.
 *
 *   node tests/nav-overlap.js                      # the deployed site
 *   node tests/nav-overlap.js file:///path/index.html
 *
 * For every viewport, language, theme and route: scroll to the very bottom and
 * measure the gap between the top of the fixed bottom navigation and the bottom
 * of the last visible content line. A negative gap means the navigation covers
 * content. It also re-measures after an interaction that grows the page.
 */
const puppeteer = require('puppeteer-core');

const BASE = process.argv[2] || 'https://7medhat7.github.io/mizan-engineering/';
const CHROME = '/usr/bin/google-chrome';

const PORTRAIT = [[320, 568], [360, 640], [375, 667], [390, 844], [412, 915], [430, 932], [480, 800]];
const LANDSCAPE = [[568, 320], [667, 375], [844, 390], [915, 412], [932, 430], [800, 480]];
const LANGS = (process.argv[3] || 'ar,en').split(',');
const THEMES = (process.argv[4] || 'dark,light').split(',');
const ONLY = process.argv[5] ? process.argv[5].split(',').map(Number) : null;
const ROUTES = [
  ['#/dashboard', 'dashboard'],
  ['#/calc/bearing_capacity', 'bearing (long steps)'],
  ['#/calc/beam_ss', 'beam'],
  ['#/calc/concrete_mix', 'concrete mix'],
  ['#/convert', 'converter'],
  ['#/equations', 'equations (long list)'],
  ['#/materials', 'materials'],
  ['#/codes', 'codes'],
  ['#/settings', 'settings']
];

function measure() {
  const nav = document.querySelector('.bottomnav');
  if (!nav) return { error: 'no bottomnav' };
  const navRect = nav.getBoundingClientRect();
  const navStyle = getComputedStyle(nav);
  const visible = navStyle.display !== 'none' && navRect.height > 0;
  const footer = document.querySelector('.app-footer');
  const view = document.getElementById('view');
  // the deepest last element that actually paints text, inside the scrolling document
  let last = null;
  const nodes = document.querySelectorAll('#view *, .app-footer');
  for (let i = nodes.length - 1; i >= 0; i--) {
    const el = nodes[i];
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || cs.position === 'fixed') continue;
    const r = el.getBoundingClientRect();
    if (r.height < 1 || r.width < 1) continue;
    const ownText = Array.prototype.some.call(el.childNodes, (n) => n.nodeType === 3 && n.nodeValue.trim().length > 1);
    if (!ownText && !(el.matches('input, select, button, td, th, .math'))) continue;
    last = el;
    break;
  }
  const lastRect = last ? last.getBoundingClientRect() : null;
  const docBottom = document.documentElement.scrollHeight - window.scrollY;
  return {
    visible,
    navTop: Math.round(navRect.top),
    navHeight: Math.round(navRect.height),
    navBottomPadding: navStyle.paddingBottom,
    lastTag: last ? last.tagName.toLowerCase() + (last.className ? '.' + String(last.className).split(' ')[0] : '') : null,
    lastBottom: lastRect ? Math.round(lastRect.bottom) : null,
    clearance: lastRect ? Math.round(navRect.top - lastRect.bottom) : null,
    footerBottom: footer ? Math.round(footer.getBoundingClientRect().bottom) : null,
    viewportH: window.innerHeight,
    scrolledToEnd: Math.abs(docBottom - window.innerHeight) < 2,
    scrollY: Math.round(window.scrollY),
    scrollHeight: document.documentElement.scrollHeight
  };
}

(async () => {
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: 'new',
    args: ['--no-sandbox', '--disable-gpu', '--hide-scrollbars']
  });
  const results = [];
  const combos = [];
  for (const [w, h] of PORTRAIT) combos.push([w, h, 'portrait']);
  for (const [w, h] of LANDSCAPE) combos.push([w, h, 'landscape']);

  for (const [w, h, orient] of combos) {
    if (ONLY && !ONLY.includes(w)) continue;
    for (const lang of LANGS) {
      for (const theme of THEMES) {
        const page = await browser.newPage();
        await page.setViewport({ width: w, height: h, deviceScaleFactor: 1, isMobile: w < 900, hasTouch: w < 900 });
        for (const [route, name] of ROUTES) {
          const url = BASE + '?lang=' + lang + '&theme=' + theme + route;
          try {
            await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
            await page.waitForFunction('document.querySelector("#view") && document.querySelector("#view").children.length > 0', { timeout: 15000 });
            await new Promise((r) => setTimeout(r, 250));
            await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
            await new Promise((r) => setTimeout(r, 250));
            const m = await page.evaluate(measure);
            results.push({ w, h, orient, lang, theme, route: name, phase: 'static', ...m });
          } catch (e) {
            results.push({ w, h, orient, lang, theme, route: name, phase: 'static', error: String(e.message).slice(0, 90) });
          }
        }
        // growing content: type into a calculator so a result and its steps appear
        try {
          const page2 = page;
          await page2.goto(BASE + '?lang=' + lang + '&theme=' + theme + '#/calc/bearing_capacity', { waitUntil: 'domcontentloaded' });
          await page2.waitForFunction('document.querySelector("[data-field=\\"B\\"]")', { timeout: 15000 });
          await page2.evaluate(() => {
            const el = document.querySelector('[data-field="B"]');
            el.value = '2.75';
            el.dispatchEvent(new Event('input', { bubbles: true }));
            el.dispatchEvent(new Event('change', { bubbles: true }));
          });
          await new Promise((r) => setTimeout(r, 400));
          await page2.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
          await new Promise((r) => setTimeout(r, 300));
          const m = await page2.evaluate(measure);
          results.push({ w, h, orient, lang, theme, route: 'bearing after input', phase: 'grown', ...m });
        } catch (e) {
          results.push({ w, h, orient, lang, theme, route: 'bearing after input', phase: 'grown', error: String(e.message).slice(0, 90) });
        }
        await page.close();
      }
    }
  }
  await browser.close();

  const bad = results.filter((r) => r.error || (r.visible && (r.clearance === null || r.clearance < 0 || !r.scrolledToEnd)));
  const worst = results.filter((r) => typeof r.clearance === 'number').sort((a, b) => a.clearance - b.clearance).slice(0, 8);
  console.log(JSON.stringify({
    base: BASE,
    runs: results.length,
    failures: bad.length,
    worstClearances: worst.map((r) => `${r.w}x${r.h} ${r.orient} ${r.lang}/${r.theme} ${r.route} ${r.phase}: navTop=${r.navTop} navH=${r.navHeight} last=${r.lastTag} bottom=${r.lastBottom} clearance=${r.clearance} atEnd=${r.scrolledToEnd}`),
    problems: bad.slice(0, 20).map((r) => `${r.w}x${r.h} ${r.orient} ${r.lang}/${r.theme} ${r.route} ${r.phase}: ${r.error || 'clearance=' + r.clearance + ' atEnd=' + r.scrolledToEnd + ' last=' + r.lastTag}`)
  }, null, 2));
})();
