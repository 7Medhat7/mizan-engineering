# MIZAN Engineering - remediation baseline

Branch `remediation`, started from `main` at 6952e08. Tag `baseline-pre-remediation`
marks the untouched state (dfb3509, the Android asset sync) so every change below can be
diffed against it and reverted without losing the shipped product.

## 1. What the project contains

| Area | Files | Count |
| --- | --- | --- |
| Web shell | `index.html`, `assets/css/app.css`, `assets/js/ui/*` | 8 modules |
| Engine | `assets/js/core/{units,expr,solver,params,calc,i18n,store,search}.js` | 8 modules |
| Data | `data/*.json` + generated `data/bundle.js` | units 214, equations 84, parameter relations 20, calculators 38, materials 18 (82 properties), constants 25 + 17 coefficients, design codes 12 |
| Vendor | `vendor/katex/` (MIT, licence shipped) | 23 files |
| Android | `android/` WebView project + a hand-synced copy of the web assets | 100 tracked files |
| Tests | `tests/run-tests.js` (engine), `assets/js/ui/selftest.js` (browser) | see below |
| Deploy | `deploy.sh`, GitHub Pages from `main` | - |

Baseline test state at the tag: engine **2268 passed, 0 failed**; browser selftest
**472 checks** at 390/320/768 and **376** at 1440/1024, 0 failures, both languages and themes.

## 2. Defect register

Ordered by "produces a wrong number" first, as instructed. Status is updated as work lands.

| # | Defect | Impact | Status |
| --- | --- | --- | --- |
| 1 | Bearing capacity labelled Terzaghi while computing Vesic factors (`Ngamma = 2(Nq+1)tan(phi)`); one method only, no shape or groundwater terms | Wrong method reported to the engineer | **Fixed** on `remediation`: four named methods (Terzaghi, Meyerhof, Vesic, Hansen) with their own factors, shape factors per method, effective unit weights for a water table, method named in the result and in the steps |
| 2 | `rad` used for both radian and radiation absorbed dose | Wrong unit resolved from a shared key | **Fixed**: every unit carries a quantity kind, the symbol table keeps both alternatives, resolution is by context (rad->deg 57.296, rad->Gy 0.01), `isAmbiguous()` exposes it |
| 3 | Negative and compound exponents (`m^-1`, `Wm^-2K^-1`, `kgm^-3`) | Parsing/display gaps | **Fixed**: signed and fractional exponents plus implicit multiplication in the tokeniser and parser; `Wm^-2K^-1`, `kgm^-3`, `s^-1`, `m^0.5` all convert; unicode superscripts match ascii |
| 4 | Absolute temperature vs temperature difference | Offsets can be applied to a difference | **Fixed**: `difference` mode drops the offsets (10 degC difference = 18 degF, absolute = 50 degF), exposed as a switch that appears only for a temperature scale and states what it did |
| 5 | Footing pressure with eccentric loading | Contact loss / tensile soil pressure not handled | **Fixed**: eccentricity per axis, middle-third check, reduced contact length 3(L/2-e) with qmin = 0 outside the kern, overturning refused, biaxial outside the kern flagged as elastic-only; axis pairing corrected (Mx with B, My with L) |
| 6 | Excavation volume treats the frustum as similar-section | Volume error | **Fixed**: prismoidal volume D/6(A1+A2+4Am), exact for a uniform batter; the similar-section value is shown beside it and the two agree only for a square base |
| 7 | Quantity kind layer above dimensions (torque/energy, frequency/activity, pressure/stress, density/unit weight) | Dimensionally valid but semantically wrong conversions accepted | **Fixed**: kind is a layer above dimension; cross-kind conversion is refused with its own message and error code, `compatible()` no longer offers the other quantity, and the converter has a visible one-conversion override that carries a warning |
| 8 | CSV export unit mismatch, stale results after invalid input, Reopen restores an empty screen | Wrong exported numbers, misleading state | **Fixed**: CSV carries calculator, parameter, displayed value, unit, internal SI value, direction and timestamp; an invalid field clears the result and blocks export; the saved route carries the inputs so Reopen restores the calculation |
| 9 | Validation: per-field, bilingual, specific errors | Generic or missing errors | Queued |
| 10 | WebView flags, one source of truth for Android assets, token-free deployment | Security / drift | Queued |

## 3. Standing rules applied in this branch

- Never change a formula to make a test pass; a failing benchmark is reported, not tuned.
- Never invent a reference or a source clause.
- Never suppress a failure, and never replace a non-finite result with a number.
- Never claim a verification that was not run.
- Engineering decisions that need the owner's judgement are listed for escalation, not guessed.

## 4. Bearing capacity change, in detail

`C.bearing_capacity` now takes `method` (`terzaghi` | `meyerhof` | `vesic` | `hansen`) and
`shape` (`strip` | `square`), plus an optional water-table depth `dw`.

Factors, each as published for its own method:

- Meyerhof / Vesic / Hansen: `Nq = e^(pi tan phi) tan^2(45 + phi/2)`, `Nc = (Nq - 1) cot phi` (5.7 at `phi = 0`).
  `Ngamma`: Meyerhof `(Nq-1) tan(1.4 phi)`, Vesic `2(Nq+1) tan phi`, Hansen `1.5 (Nq-1) tan phi`.
- Terzaghi: `a = e^((0.75 pi - phi/2) tan phi)`, `Nq = a^2 / (2 cos^2(45 + phi/2))`,
  `Nc = (Nq-1) cot phi`, `Ngamma = 1.8 (Nq-1) tan phi`. At `phi = 30` this reproduces his
  published `Nc = 37.2` and `Nq = 22.5`; his `Ngamma` was graphical (19.7) and the 1.8 form
  gives 22.3, which the calculator states.
- Shape: Meyerhof `s_c = 1 + 0.2 (B/L) tan^2(45+phi/2)`, `s_q = s_gamma = 1 + 0.1 (B/L) tan^2(...)`;
  Vesic `s_c = 1 + (Nq/Nc)(B/L)`, `s_q = 1 + (B/L) tan phi`, `s_gamma = 1 - 0.4 (B/L)`;
  Hansen the same with `sin phi`; Terzaghi uses his 1.3 / 0.4 form factors for square and circular.
- Groundwater: surcharge and the `0.5 gamma B` term use effective unit weights with linear
  interpolation when the table sits inside the footing influence depth.

Not applied, and stated in the calculator: depth factors and inclination factors. `D` enters
through the surcharge only. That is the next increment for this calculator.

Benchmarks added (hand-computed, `phi = 30`, `c = 0`, `gamma = 18 kN/m3`, `D = 1.5 m`, `B = 2 m`):
Vesic `qu = 900.1 kPa`, Meyerhof `778.9`, Hansen `768.1`, Terzaghi `1007.7`; square footing
`sc = 1.611`, `s_gamma = 0.6`; water at 0.5 m reduces `qu` to about 500 kPa.
