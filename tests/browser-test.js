/* Headless browser pass: renders every screen, collects console errors, runs
   the interactive checks, and writes screenshots for visual review. */
'use strict';
const puppeteer = require('puppeteer-core');
const path = require('path');
const fs = require('fs');

const BASE = 'file://' + path.resolve(__dirname, '..', 'index.html');
const OUT = process.env.SHOT_DIR || '/tmp/shots';
fs.mkdirSync(OUT, { recursive: true });

const ROUTES = [
  ['dashboard', '#/dashboard'], ['convert', '#/convert'], ['params', '#/params'],
  ['equations', '#/equations'], ['equation', '#/equation/civil.struct.ss_beam_udl_moment'],
  ['solver', '#/solve/civil.concrete.ec_ec2'], ['calculators', '#/calculators'],
  ['calc', '#/calc/concrete_mix'], ['materials', '#/materials'], ['constants', '#/constants'],
  ['codes', '#/codes'], ['history', '#/history'], ['favorites', '#/favorites'],
  ['settings', '#/settings'], ['search', '#/search?q=MPa%20to%20psi']
];

(async () => {
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: 'new',
    args: ['--no-sandbox', '--disable-gpu', '--font-render-hinting=none']
  });
  const errors = [];
  const page = await browser.newPage();
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));

  async function shot(name, url, w, h, lang, theme) {
    await page.setViewport({ width: w, height: h, deviceScaleFactor: 1 });
    const sep = url.includes('?') ? '&' : '?';
    await page.goto(BASE + '?lang=' + lang + '&theme=' + theme + sep.replace('?', '#') + '', { waitUntil: 'load' });
    await page.goto(BASE + '?lang=' + lang + '&theme=' + theme + url.replace('#', '&route=') , { waitUntil: 'load' }).catch(() => {});
    await page.evaluate((u) => { location.hash = u; }, url);
    await new Promise(r => setTimeout(r, 260));
    const info = await page.evaluate(() => {
      const v = document.getElementById('view');
      return {
        len: v ? v.innerText.length : 0,
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        dir: document.documentElement.getAttribute('dir'),
        theme: document.documentElement.getAttribute('data-theme')
      };
    });
    await page.screenshot({ path: path.join(OUT, name + '.png'), fullPage: false });
    return info;
  }

  const report = [];
  // 1. every route at 1440, both languages, dark
  for (const [name, hash] of ROUTES) {
    for (const lang of ['en', 'ar']) {
      const info = await shot(name + '-1440-dark-' + lang, hash, 1440, 950, lang, 'dark');
      report.push({ name, lang, w: 1440, ...info });
      if (info.len < 80) errors.push('empty view: ' + name + ' ' + lang);
      if (info.overflow > 1) errors.push('horizontal overflow at 1440: ' + name + ' ' + lang + ' = ' + info.overflow);
    }
  }
  // 2. light theme + responsive widths on the key screens
  for (const [name, hash] of [['dashboard', '#/dashboard'], ['convert', '#/convert'], ['calc', '#/calc/concrete_mix'], ['equations', '#/equations']]) {
    await shot(name + '-1440-light-en', hash, 1440, 950, 'en', 'light');
    for (const w of [1024, 768, 390, 320]) {
      for (const lang of ['en', 'ar']) {
        const info = await shot(name + '-' + w + '-dark-' + lang, hash, w, 900, lang, 'dark');
        if (info.overflow > 1) errors.push('horizontal overflow at ' + w + ': ' + name + ' ' + lang + ' = ' + info.overflow);
      }
    }
  }
  await browser.close();
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify({ errors, report }, null, 1));
  console.log('screenshots:', fs.readdirSync(OUT).filter(f => f.endsWith('.png')).length);
  console.log('errors:', errors.length);
  errors.slice(0, 20).forEach(e => console.log(' -', e));
  process.exit(errors.length ? 1 : 0);
})();
