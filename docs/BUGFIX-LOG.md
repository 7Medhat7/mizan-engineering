# Bug-fix log

Every entry: what was wrong, why it produced a wrong answer or a wrong impression, what
changed, and how the change was checked. Branch `remediation`; baseline tag
`baseline-pre-remediation` on `dfb3509`. Nothing here was pushed.

## 1. Bearing capacity reported the wrong method

- **Cause.** The calculator was labelled Terzaghi but computed the Vesic `Ngamma`
  (`2 (Nq+1) tan phi`) with Terzaghi's `Nc`/`Nq`, so the reported method and the numbers did
  not belong to each other. Shape and groundwater were absent.
- **Fix.** Four methods with their own published factors (Terzaghi, Meyerhof, Vesic, Hansen),
  shape factors per method, effective unit weights above and below a water table, and the
  method named in the result and in the printed steps.
- **Check.** Hand-computed `qu` at `phi = 30`, `c = 0`, `gamma = 18 kN/m3`, `D = 1.5 m`,
  `B = 2 m`: Vesic 900.1, Meyerhof 778.9, Hansen 768.1, Terzaghi 1007.7 kPa, all reproduced by
  the engine. Terzaghi `Nc = 37.2`, `Nq = 22.5` at `phi = 30` reproduce his tables.

## 2. `rad` meant two different things

- **Cause.** One symbol key served both the plane-angle radian and the radiation absorbed dose
  (rad). Whichever definition won decided every conversion silently.
- **Fix.** Quantity kind sits above dimension. Both units are kept, resolution is by context
  (`rad -> deg` = 57.296, `rad -> Gy` = 0.01), and `isAmbiguous()` exposes the collision
  instead of hiding it.
- **Check.** Unit tests for both directions plus the ambiguity flag; the converter refuses a
  conversion it cannot resolve rather than picking one.

## 3. Negative and compound exponents

- **Cause.** The tokeniser had no signed exponent and no implicit multiplication, so `m^-1`,
  `Wm^-2K^-1` and `kgm^-3` either failed or parsed as subtraction.
- **Fix.** Signed, fractional and unicode exponents; implicit multiplication between adjacent
  symbols; ascii and unicode superscripts treated alike.
- **Check.** `Wm^-2K^-1`, `kgm^-3`, `s^-1`, `m^0.5` all parse and convert; round-trip through
  the formatter keeps the value.

## 4. Temperature: absolute value and difference

- **Cause.** Temperature scales carry offsets, and the engine applied them to temperature
  differences as well, so a 10 degC rise became 50 degF instead of 18 degF.
- **Fix.** A `difference` mode that drops the offsets, exposed as a switch that appears only
  for a temperature scale and states in the result which mode it used.
- **Check.** 10 degC difference = 18 degF; 10 degC absolute = 50 degF; both asserted in the
  engine suite.

## 5. Footing pressure under eccentric load

- **Cause.** `P/A +- M/Z` was applied across the whole base, including cases where the
  resultant fell outside the middle third, which would mean tension between soil and concrete.
- **Fix.** Eccentricity per axis, middle-third check, reduced contact length `3 (L/2 - e)` with
  `qmin = 0` outside the kern, overturning refused with its own message, biaxial outside the
  kern flagged as elastic-only. The axis pairing was corrected on the way (`Mx` acts on `B`,
  `My` on `L`).
- **Check.** Hand values for concentric, uniaxial inside the kern, uniaxial outside the kern,
  and a case that overturns.

## 6. Excavation volume of a battered pit

- **Cause.** The pit was treated as a similar-section solid (`A * D` from averaged areas),
  which overstates the volume of a battered excavation.
- **Fix.** Prismoidal volume `D/6 (A1 + A2 + 4 Am)`, exact for a uniform batter. The
  similar-section value is shown beside it so the difference is visible, and the two agree only
  for a vertical-sided pit.
- **Check.** Square and rectangular bases with 0, 1:1 and 1:2 batters against hand volumes.

## 7. Quantity kind above dimension

- **Cause.** Dimension alone cannot tell torque from energy, frequency from activity, pressure
  from stress, or density from unit weight. Conversions between them were accepted.
- **Fix.** A kind layer above dimension. A cross-kind conversion is refused with its own
  message and error code, `compatible()` stops offering the other quantity, and the converter
  offers a single, visible, one-conversion override that prints a warning in the result. It is
  never silent and never a default.
- **Check.** Torque -> energy refused; frequency -> activity refused; override produces exactly
  one conversion with the warning attached, and the next conversion is refused again.

## 8. CSV units, stale results, Reopen

- **Cause.** The CSV wrote displayed values under the internal column, an invalid field left the
  previous result on screen, and Reopen restored the calculator with empty inputs.
- **Fix.** CSV columns are calculator, parameter, displayed value, unit, internal SI value,
  direction and timestamp, with the SI value computed separately from the display value. An
  invalid field clears the result and blocks export. The saved route carries `v_<field>` so
  Reopen restores the calculation and says that inputs were restored.
- **Check.** Parsed CSV assertions on both columns for a mixed-unit calculation; a cleared
  result after invalid input; a Reopen that returns the same numbers.

## 9. Validation messages

- **Cause.** Some calculators computed with physically impossible inputs, and the few messages
  that existed were generic and English-only.
- **Fix.** A central rule table per calculator, checked before `compute`. The offending field is
  marked, the message names the field and the limit in the active language, and the previous
  result is cleared.
- **Check.** Nine calculators covered by engine tests; the browser self test drives the bearing
  calculator with `B = 0` in both languages and asserts the specific sentence, the marked field
  and the cleared result.

## 10. WebView flags, asset drift, deploy token

- **Cause.** The WebView allowed file-URL cross-origin access; the Android assets were a manual
  copy that could drift from the web build; the deploy script took a token as an argument.
- **Fix.** `setAllowFileAccessFromFileURLs(false)`, `setAllowUniversalAccessFromFileURLs(false)`,
  `setSafeBrowsingEnabled(true)`. `sync-android.sh` is the only path from `assets/` into the
  Android project, and a test fails if the two differ. `deploy.sh` reads the token from the
  environment or hidden stdin, uses a one-shot credential helper, never places it in a URL or an
  argument, and refuses a force push.
- **Check.** Byte-equality test over all 58 asset files, a test that fails if a keystore is
  committed, deploy-script assertions (no token argument, no force push), and WebView flag
  assertions. A run without `--force` leaves the remote untouched.
