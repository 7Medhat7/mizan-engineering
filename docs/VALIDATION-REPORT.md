# Engineering validation report

Scope: the 38 calculators and the unit/parameter/equation layers behind them, as they stand on
branch `remediation` (commit `36df180`). The question this report answers for each group is:
*is the number the calculator prints the number the stated method defines, and does the app say
which method it used and how far it can be trusted?*

Verification status vocabulary used throughout, and shown in the interface:

- **exact** - algebra or a definition, true by construction (areas, section properties, Ohm's law).
- **cited** - a published closed-form equation, implemented as published, dimensionally checked.
- **empirical** - a fitted relationship with scatter; the fit and its spread are stated.
- **code_dependent** - a value a standard fixes, quoted as a value, never as clause text.
- **approximate** - a first-order estimate, labelled as one.

## Structural

| Calculator | Basis | Status | Check |
| --- | --- | --- | --- |
| `beam_ss`, `beam_cantilever`, `beam_point_offset` | `M = wL^2/8`, `PL/4`, cantilever `wL^2/2`; deflection `5wL^4/384EI` | exact | Closed-form values recomputed in tests |
| `section_rect`, `section_circle`, `section_hollow_rect`, `section_ishape`, `section_tshape` | Parallel-axis theorem | exact | `I`, `Z`, `r` against hand values for each shape |
| `bending_stress`, `shear_stress_rect` | `sigma = M/Z`, `tau = 1.5 V/A` | exact | Boundary values at the neutral axis and extreme fibre |
| `euler_buckling` | `Pcr = pi^2 EI/(K L)^2`, `lambda = KL/r` | cited | `lambda` is reported with the result and a warning says the formula holds for elastic slender members and must be checked against the code limit; no inelastic branch is claimed |

Euler buckling states that it is an elastic-buckling result and that it stops being valid below
the transition slenderness. No code curve is drawn.

## Concrete

| Calculator | Basis | Status | Check |
| --- | --- | --- | --- |
| `rc_beam_flexure` | Singly reinforced lever-arm approximation `As = M/(0.9 fy d)` with `As,min = max(0.26 fctm/fy, 0.0013) b d` (EN 1992-1-1) | approximate + cited | Hand values; the calculator states in its result that the 0.9d lever arm is an approximation and that the section must be verified with the governing code. `rho > 4%` warns that the section is too small |
| `rc_column_axial` | `Pn = 0.85 fc (Ag - As) + fy As`, `Pn,max = 0.80 Pn` (tied column, ACI form) | cited | Hand values; the result states that biaxial bending, slenderness and the strength-reduction factor are not included |
| `footing_pressure` | `P/A +- M/Z` with middle-third limits | exact + cited | Four cases: concentric, uniaxial inside kern, uniaxial outside kern, overturning |

`f'c` and cube strength are linked only through a stated empirical relationship (~0.8, spread
0.75-0.85), never as a universal constant. ACI 318 defines no conversion, and the app says so.

## Geotechnical

`bearing_capacity` carries four methods with their own factors, shape factors per method, and
effective unit weights under a water table. Benchmarks at `phi = 30`, `c = 0`,
`gamma = 18 kN/m3`, `D = 1.5 m`, `B = 2 m`:

| Method | `qu` (kPa) |
| --- | --- |
| Vesic | 900.1 |
| Meyerhof | 778.9 |
| Hansen | 768.1 |
| Terzaghi | 1007.7 |

Terzaghi `Nc = 37.2` and `Nq = 22.5` at `phi = 30` reproduce his published tables. His
`Ngamma` is graphical (19.7 at `phi = 30`); the closed form `1.8 (Nq-1) tan phi` gives 22.3.
The computed value is kept and the difference is stated. It was not tuned to match the chart.

Depth and inclination factors are **not** applied. `D` enters through the surcharge only. This is
a deliberate limit: the instruction was to keep the simplest defensible form and state it rather
than add factors that cannot be tied to one published formulation per method. It is stated in the
calculator and in the audit.

`settlement_elastic`, `earth_pressure`, `consolidation` are labelled by kind: elastic settlement is
approximate (it ignores layering), `earth_pressure` is Rankine with dry cohesionless backfill and
no wall friction, and says so, and consolidation is the Terzaghi one-dimensional form.

## Hydraulics

| Calculator | Basis | Status |
| --- | --- | --- |
| `pipe_flow` | Continuity `Q = V A` | exact |
| `head_loss` | Darcy-Weisbach with Colebrook-White friction factor, solved iteratively | cited |
| `pump_power` | `P = rho g Q H / eta` | exact |
| `open_channel` | Manning `Q = (1/n) A R^(2/3) S^(1/2)` | cited |
| `orifice` | `Q = Cd A sqrt(2 g H)` | cited |

Colebrook-White is solved iteratively rather than replaced by the Swamee-Jain explicit approximation, and a Reynolds number below 4000 raises the transitional-range warning. The residual of the iteration is not printed; only the resulting `f` is reported.

## Construction quantities

Concrete volume, mix quantities, rebar, masonry, plastering, painting, flooring and cost are
arithmetic on stated waste allowances. Waste percentages are inputs with defaults, not hidden
constants. `excavation` uses the prismoidal volume `D/6 (A1 + A2 + 4 Am)`, exact for a uniform
batter, and shows the similar-section value beside it.

## Mechanical and electrical

`torque_power` (`P = T omega`), `heat_conduction` (Fourier, steady one-dimensional),
`ohms_law`, `voltage_drop`, `three_phase` (`P = sqrt(3) V I pf`) are exact for the stated
assumptions. Each states its assumptions in the result panel.

## Units, kinds and temperature

- Every unit carries a quantity kind above its dimension. Torque and energy, frequency and
  activity, pressure and stress, density and unit weight are separated; a cross-kind conversion
  is refused with its own message. A single visible override exists, prints a warning in the
  result, and applies to that one conversion only.
- Temperature: absolute values and differences are distinct. A difference ignores the scale
  offsets (10 degC = 18 degF), an absolute value does not (10 degC = 50 degF).
- `rad` is ambiguous (angle vs absorbed dose) and is resolved by context; the converter exposes
  the ambiguity rather than choosing silently.
- Compound and signed exponents (`Wm^-2K^-1`, `kgm^-3`, `m^0.5`) parse and convert.

## Input validation

Nine calculators reject physically impossible input before computing, with a sentence that names
the field and the limit in the active language: bearing capacity, footing pressure, RC beam
flexure, pump power, pipe flow, three-phase power, Ohm's law, concrete mix, open channel. The
offending field is marked and the previous result is cleared. Details in `AUDIT_BASELINE.md`
section 8.

## Decisions taken, and what is left to the engineer

Taken, with the reasoning above:

1. Quantity kinds refuse dimension-only matches; the override is visible, per-conversion and
   carries a warning.
2. Bearing capacity keeps the simplest defensible form per method and says what it does not
   include.
3. Terzaghi `Ngamma` keeps the computed closed-form value.

Left open, stated in the app rather than resolved by guesswork:

1. Depth and inclination factors for bearing capacity.
2. Whether to add an inelastic buckling branch.
3. Which code edition a user's project follows - the app quotes values with their standard and
   edition and does not choose for them.

## What was not verified

- No result was checked against a live external calculator or a commercial package; every check
  is against hand computation from the published formula, or against a published worked example.
- No site or laboratory data was available, so no calculator was calibrated to real measurements.
- The app is a reference and calculation aid; every result carries the statement that it does not
  replace engineering judgement or a qualified check.
