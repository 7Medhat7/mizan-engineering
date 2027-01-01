# Test report

## How to run

```
node tests/run-tests.js                      # engine, units, data integrity, packaging
node build.js                                # rebuilds data/bundle.js from data/*.json
./sync-android.sh                            # copies assets/ into the Android project
google-chrome --headless=new --window-size=390,900 \
  --dump-dom "file://$PWD/index.html?selftest=1&lang=ar&theme=dark"
```

The browser self test walks every route, drives the real controls and prints a JSON report in
`<pre id="selftest-result">`. It is part of the product, not a separate harness.

## Results at commit `36df180`

| Suite | Result |
| --- | --- |
| `node tests/run-tests.js` | 2331 passed, 0 failed |
| Browser self test, 390 px, Arabic, dark | 485 checks, 0 failures |
| Browser self test, 320 px, English, light | 485 checks, 0 failures |
| Browser self test, 768 px, English, light | 485 checks, 0 failures |
| Browser self test, 1440 px, English, light | 389 checks, 0 failures |
| Browser self test, 1024 px, English, dark | 389 checks, 0 failures |

## What the engine suite covers

- Unit engine: dimensional analysis, compound units, affine temperature, difference mode,
  quantity kinds, ambiguity resolution, refusal paths.
- Equation solver: every variable of every equation solved from generated inputs.
- Calculators: every calculator with its declared defaults, plus the benchmarks in
  `AUDIT_BASELINE.md` (bearing capacity per method, footing pressure cases, prismoidal volume,
  CSV columns).
- Data integrity: every equation has status, references and dimensional consistency; every
  material property carries a status; no dangling unit or parameter references.
- Packaging: Android assets byte-identical to the web build (58 files), no keystore in the repo,
  `deploy.sh` free of token arguments and force pushes, WebView security flags present.

## What the browser self test covers

Every route renders; every calculator computes from its defaults; contrast is measured against
the effective background per text node; RTL and LTR both render; the search finds English and
Arabic terms; history save, reopen and delete; JSON export; the unit-conversion paths; field
validation in both languages; and no uncaught JavaScript errors on any route.

## Known gaps

- No automated test asserts against a live site; the deployed page is checked by hand after a
  deploy (and was not deployed from this branch).
- Layout is checked at 320, 390, 768, 1024 and 1440 px. Tablets in landscape and foldables were
  not covered.
- The APK is verified with `apksigner verify` and installed by hand; no instrumentation tests.
