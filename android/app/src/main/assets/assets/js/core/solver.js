/* ============================================================================
 * Solver: takes an equation record plus typed inputs and produces a result,
 * the rearranged formula, the substitution, a dimensional verdict and notes.
 * All numeric work happens here; the UI only renders what comes back.
 * ==========================================================================*/
(function (root) {
  'use strict';
  var U = root.EC.units, X = root.EC.expr;

  function dimOf(v) {
    if (!v || !v.d) return {};
    return U.parseDim(v.d);
  }

  /* Two evaluation conventions, chosen per equation:
     - dimensionally consistent equations are evaluated in SI base units, so
       any mix of units (kN·m with mm^4 and GPa) comes out right;
     - empirical equations whose coefficients carry units ("4700·√f'c") are
       evaluated in the declared default units, because that is the only way
       the coefficient is defined.
     Temperature: a variable is treated as a difference unless it is marked
     abs:true, so ΔT in °C converts 1:1 to K instead of picking up 273.15. */
  function unitFactor(expr, registry) {
    if (!expr || !String(expr).trim()) return 1;
    return registry.parseExpr(expr).factor;
  }

  /**
   * @param {object} eq       equation record (formula, vars, status, ...)
   * @param {string} target   symbol to solve for
   * @param {object} inputs   {sym: {value:number, unit:string}}
   * @param {object} registry Unit registry
   */
  function solve(eq, target, inputs, registry) {
    var parsed;
    try {
      parsed = X.parseEquation(eq.formula);
    } catch (e) {
      return { ok: false, error: 'The formula could not be parsed: ' + e.message };
    }

    var vars = eq.vars || {};
    if (!vars[target]) return { ok: false, error: 'Unknown target variable ' + target };

    var scope = {}, used = {}, conversions = [];
    var names = Object.keys(vars);
    for (var i = 0; i < names.length; i++) {
      var name = names[i];
      if (name === target) continue;
      var v = vars[name];
      var inp = inputs[name];
      if (!inp || inp.value === '' || inp.value === null || inp.value === undefined) {
        return { ok: false, error: 'Missing value for ' + name, missing: name };
      }
      var num = typeof inp.value === 'number' ? inp.value : U.parseNumber(inp.value);
      if (!isFinite(num)) return { ok: false, error: 'Value for ' + name + ' is not a number', missing: name };
      var enteredUnit = inp.unit || v.u;
      var value0;
      try {
        if (eq.skipDim) {
          value0 = (enteredUnit === v.u) ? num : registry.convert(num, enteredUnit, v.u).value;
        } else {
          var f = unitFactor(enteredUnit, registry);
          var parsedU = enteredUnit ? registry.parseExpr(enteredUnit) : null;
          value0 = num * f + (v.abs && parsedU && parsedU.isSingle && parsedU.offset ? parsedU.offset : 0);
        }
      } catch (e) {
        return { ok: false, error: 'Unit problem on ' + name + ': ' + e.message };
      }
      scope[name] = value0;
      used[name] = { value: value0, unit: v.u, entered: num, enteredUnit: enteredUnit };
      if (enteredUnit !== v.u) {
        conversions.push({ sym: name, from: num, fromUnit: enteredUnit, to: value0, toUnit: v.u });
      }
    }

    var sym = X.solveSymbolic(parsed.lhs, parsed.rhs, target);
    var method = 'algebraic', warnings = [], notes = [];
    var value, rearrangedTex, rearrangedText;

    if (sym) {
      rearrangedTex = X.toTex(sym.ast);
      rearrangedText = X.toText(sym.ast);
      notes = sym.notes || [];
      try {
        value = X.evalAst(sym.ast, scope);
      } catch (e) {
        return { ok: false, error: 'Could not evaluate the rearranged formula: ' + e.message };
      }
    } else {
      var occurrences = X.countVar(parsed.lhs, target) + X.countVar(parsed.rhs, target);
      if (occurrences === 0) {
        return { ok: false, error: target + ' does not appear in this formula' };
      }
      var num2 = X.solveNumeric(parsed.lhs, parsed.rhs, target, scope);
      if (!num2) {
        return {
          ok: false,
          error: 'This formula cannot be rearranged for ' + target + ' automatically, and no numerical solution was found in the search range.',
          method: 'none'
        };
      }
      method = 'numeric';
      value = num2.value;
      rearrangedTex = X.toTex(parsed.lhs) + ' = ' + X.toTex(parsed.rhs);
      rearrangedText = eq.formula;
      warnings.push({
        level: 'info',
        en: target + ' appears more than once, so the formula was solved numerically rather than rearranged.',
        ar: target + ' يظهر أكثر من مرة، لذلك حُلّت المعادلة عددياً بدل إعادة ترتيبها.'
      });
    }

    if (!isFinite(value)) {
      return { ok: false, error: 'The result is not a finite number. Check the inputs (division by zero or a negative root).' };
    }

    /* dimensional verdict */
    var dimCheck = { applicable: !eq.skipDim, ok: null, note: eq.dimNote || null };
    if (!eq.skipDim) {
      var dimScope = {};
      Object.keys(vars).forEach(function (k) { dimScope[k] = dimOf(vars[k]); });
      try {
        var dl = X.evalDim(parsed.lhs, dimScope, { missing: [] });
        var dr = X.evalDim(parsed.rhs, dimScope, { missing: [] });
        dimCheck.ok = U.dimKey(dl) === U.dimKey(dr);
        dimCheck.left = U.dimKey(dl);
        dimCheck.right = U.dimKey(dr);
        dimCheck.leftLabel = U.dimLabel(dl);
        dimCheck.rightLabel = U.dimLabel(dr);
        if (!dimCheck.ok) {
          warnings.push({
            level: 'warn',
            en: 'The two sides of this formula do not share a dimension (' + dimCheck.leftLabel + ' vs ' + dimCheck.rightLabel + ').',
            ar: 'طرفا المعادلة لا يتفقان في الأبعاد (' + dimCheck.leftLabel + ' مقابل ' + dimCheck.rightLabel + ').'
          });
        }
      } catch (e) {
        dimCheck.ok = false;
        dimCheck.error = e.message;
      }
    }

    /* substitution step */
    var subScope = {};
    Object.keys(used).forEach(function (k) { subScope[k] = round(used[k].value, 8); });
    var substAst = sym ? X.substitute(sym.ast, subScope) : null;

    /* the solver works in SI base units unless the equation is empirical */
    if (!eq.skipDim) {
      var tf = unitFactor(vars[target].u || '', registry);
      var tparsed = vars[target].u ? registry.parseExpr(vars[target].u) : null;
      if (tf) {
        value = value / tf;
        if (vars[target].abs && tparsed && tparsed.isSingle && tparsed.offset) value -= tparsed.offset;
      }
    }

    var result = {
      ok: true,
      target: target,
      value: value,
      unit: vars[target].u,
      method: method,
      notes: notes,
      warnings: warnings,
      inputs: used,
      conversions: conversions,
      dimCheck: dimCheck,
      steps: {
        formulaTex: X.toTex(parsed.lhs) + ' = ' + X.toTex(parsed.rhs),
        rearrangedTex: rearrangedTex,
        rearrangedText: rearrangedText,
        substitutionTex: substAst ? X.toTex(substAst) : null,
        substitutionText: substAst ? X.toText(substAst) : null,
        resultText: U.fmt(value, 8) + (vars[target].u ? ' ' + vars[target].u : '')
      }
    };

    /* equivalent values in compatible units */
    if (vars[target].u && registry) {
      try {
        var compat = registry.compatible(vars[target].u);
        result.alternatives = compat.slice(0, 12).map(function (u) {
          try {
            return { unit: u.symbol, id: u.id, value: registry.convert(value, vars[target].u, u.id).value };
          } catch (e) { return null; }
        }).filter(Boolean);
      } catch (e) { /* unit not in registry: leave alternatives out */ }
    }
    return result;
  }

  function round(n, sig) {
    if (!isFinite(n) || n === 0) return n;
    var d = Math.pow(10, sig - Math.ceil(Math.log10(Math.abs(n))));
    return Math.round(n * d) / d;
  }

  /* Generic solve used by calculators that define their own formulas. */
  function solveFormula(formula, vars, target, inputs, registry) {
    return solve({ formula: formula, vars: vars, status: 'verified', kind: 'exact' }, target, inputs, registry);
  }

  root.EC = root.EC || {};
  root.EC.solver = { solve: solve, solveFormula: solveFormula, dimOf: dimOf, round: round };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.EC.solver;
})(typeof window !== 'undefined' ? window : globalThis);
