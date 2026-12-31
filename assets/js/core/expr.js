/* ============================================================================
 * Expression engine: parsing, numeric evaluation, dimensional evaluation,
 * symbolic rearrangement and LaTeX generation.
 *
 * Formulas are stored as plain text ("M = P * L / 4"). Everything the app
 * does with them — solving for a chosen unknown, checking dimensions,
 * showing steps — runs through this module, so the physics never lives in
 * the UI layer.
 * ==========================================================================*/
(function (root) {
  'use strict';
  var U = root.EC.units;

  /* ---------------- tokeniser ---------------- */
  var FUNCS = {
    sqrt: 1, cbrt: 1, abs: 1, exp: 1, ln: 1, log: 1, log10: 1, lg: 1,
    sin: 1, cos: 1, tan: 1, asin: 1, acos: 1, atan: 1,
    sinh: 1, cosh: 1, tanh: 1, asinh: 1, acosh: 1, atanh: 1,
    min: 2, max: 2, pow: 2, atan2: 2, hypot: 2, round: 1, floor: 1, ceil: 1, sign: 1,
    deg: 1, rad: 1
  };
  // Only pi is treated as a constant. "e" (void ratio) and "tau" (shear
  // stress) are far more common as engineering symbols, so exp(1) is used
  // when Euler's number is needed.
  var CONSTS = { pi: Math.PI, 'π': Math.PI };

  function isIdentStart(c) { return /[A-Za-z_\u0370-\u03ff\u1f00-\u1fff]/.test(c); }
  function isIdentPart(c) { return /[A-Za-z0-9_'\u0370-\u03ff\u1f00-\u1fff\u2032]/.test(c); }

  function tokenise(src) {
    var s = String(src)
      .replace(/[×⋅·]/g, '*')
      .replace(/÷/g, '/')
      .replace(/[−–—]/g, '-')
      .replace(/²/g, '^2').replace(/³/g, '^3')
      .replace(/√/g, 'sqrt')
      .replace(/[“”]/g, '"');
    var i = 0, out = [];
    while (i < s.length) {
      var c = s[i];
      if (/\s/.test(c)) { i++; continue; }
      if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(s[i + 1]))) {
        var num = '';
        while (i < s.length && /[0-9.]/.test(s[i])) { num += s[i]; i++; }
        if (s[i] === 'e' || s[i] === 'E') {
          var save = i;
          var expPart = s[i]; i++;
          if (s[i] === '+' || s[i] === '-') { expPart += s[i]; i++; }
          if (/[0-9]/.test(s[i])) {
            while (i < s.length && /[0-9]/.test(s[i])) { expPart += s[i]; i++; }
            num += expPart;
          } else { i = save; }
        }
        out.push({ t: 'num', v: parseFloat(num) });
        continue;
      }
      if (isIdentStart(c)) {
        var id = '';
        while (i < s.length && isIdentPart(s[i])) { id += s[i]; i++; }
        // "f'c" style primes already captured; allow a trailing prime
        out.push({ t: 'id', v: id });
        continue;
      }
      if ('+-*/^(),='.indexOf(c) > -1) { out.push({ t: c }); i++; continue; }
      if (c === '[' || c === ']') { out.push({ t: c === '[' ? '(' : ')' }); i++; continue; }
      throw new Error('Unexpected character "' + c + '" in formula');
    }
    return out;
  }

  /* ---------------- parser (recursive descent) ---------------- */
  function parse(src) {
    var toks = tokenise(src), pos = 0;

    function peek() { return toks[pos]; }
    function eat(t) { if (toks[pos] && toks[pos].t === t) { pos++; return true; } return false; }

    function parseExpr() { return parseAdd(); }

    function parseAdd() {
      var left = parseMul();
      while (peek() && (peek().t === '+' || peek().t === '-')) {
        var op = toks[pos].t; pos++;
        left = { t: 'bin', op: op, l: left, r: parseMul() };
      }
      return left;
    }
    function startsAtom(tk) {
      return tk && (tk.t === 'num' || tk.t === 'id' || tk.t === '(');
    }
    function parseMul() {
      var left = parseUnary();
      while (true) {
        var tk = peek();
        if (tk && (tk.t === '*' || tk.t === '/')) {
          var op = tk.t; pos++;
          left = { t: 'bin', op: op, l: left, r: parseUnary() };
        } else if (startsAtom(tk) && !(tk.t === 'id' && FUNCS[tk.v] && false)) {
          // implicit multiplication: 2x, 3(x+1), (a)(b)
          left = { t: 'bin', op: '*', l: left, r: parseUnary(), implicit: true };
        } else break;
      }
      return left;
    }
    function parseUnary() {
      var tk = peek();
      if (tk && tk.t === '-') { pos++; return { t: 'un', op: '-', a: parseUnary() }; }
      if (tk && tk.t === '+') { pos++; return parseUnary(); }
      return parsePow();
    }
    function parsePow() {
      var base = parseAtom();
      if (peek() && peek().t === '^') {
        pos++;
        var exp = parseUnary();   // right associative
        return { t: 'bin', op: '^', l: base, r: exp };
      }
      return base;
    }
    function parseAtom() {
      var tk = peek();
      if (!tk) throw new Error('Formula ends unexpectedly');
      if (tk.t === 'num') { pos++; return { t: 'num', v: tk.v }; }
      if (tk.t === '(') {
        pos++;
        var e = parseExpr();
        if (!eat(')')) throw new Error('Missing closing bracket');
        return e;
      }
      if (tk.t === 'id') {
        pos++;
        var name = tk.v;
        if (peek() && peek().t === '(' && (FUNCS[name] !== undefined)) {
          pos++;
          var args = [];
          if (!(peek() && peek().t === ')')) {
            args.push(parseExpr());
            while (eat(',')) args.push(parseExpr());
          }
          if (!eat(')')) throw new Error('Missing ")" after ' + name);
          return { t: 'call', name: name, args: args };
        }
        if (CONSTS[name] !== undefined) return { t: 'num', v: CONSTS[name], constName: name };
        return { t: 'var', name: name };
      }
      throw new Error('Unexpected token "' + tk.t + '" in formula');
    }

    var ast = parseExpr();
    if (pos !== toks.length) throw new Error('Could not parse formula near token ' + (pos + 1));
    return ast;
  }

  function parseEquation(src) {
    var parts = String(src).split('=');
    if (parts.length !== 2) throw new Error('An equation needs exactly one "=" sign');
    return { lhs: parse(parts[0]), rhs: parse(parts[1]) };
  }

  /* ---------------- evaluation ---------------- */
  function evalAst(node, scope) {
    switch (node.t) {
      case 'num': return node.v;
      case 'var': {
        if (scope && Object.prototype.hasOwnProperty.call(scope, node.name)) {
          var v = scope[node.name];
          if (typeof v === 'number') return v;
          throw new Error('Variable ' + node.name + ' has no numeric value');
        }
        throw new Error('Missing value for "' + node.name + '"');
      }
      case 'un': return -evalAst(node.a, scope);
      case 'bin': {
        var l = evalAst(node.l, scope), r = evalAst(node.r, scope);
        switch (node.op) {
          case '+': return l + r;
          case '-': return l - r;
          case '*': return l * r;
          case '/': return l / r;
          case '^': return Math.pow(l, r);
        }
        break;
      }
      case 'call': {
        var a = node.args.map(function (x) { return evalAst(x, scope); });
        return applyFn(node.name, a);
      }
    }
    throw new Error('Cannot evaluate expression');
  }

  function applyFn(name, a) {
    switch (name) {
      case 'sqrt': return Math.sqrt(a[0]);
      case 'cbrt': return Math.cbrt(a[0]);
      case 'abs': return Math.abs(a[0]);
      case 'exp': return Math.exp(a[0]);
      case 'ln': return Math.log(a[0]);
      case 'log': case 'log10': case 'lg': return Math.log10(a[0]);
      case 'sin': return Math.sin(a[0]);
      case 'cos': return Math.cos(a[0]);
      case 'tan': return Math.tan(a[0]);
      case 'asin': return Math.asin(a[0]);
      case 'acos': return Math.acos(a[0]);
      case 'atan': return Math.atan(a[0]);
      case 'atan2': return Math.atan2(a[0], a[1]);
      case 'sinh': return Math.sinh(a[0]);
      case 'cosh': return Math.cosh(a[0]);
      case 'tanh': return Math.tanh(a[0]);
      case 'asinh': return Math.asinh(a[0]);
      case 'acosh': return Math.acosh(a[0]);
      case 'atanh': return Math.atanh(a[0]);
      case 'min': return Math.min(a[0], a[1]);
      case 'max': return Math.max(a[0], a[1]);
      case 'pow': return Math.pow(a[0], a[1]);
      case 'hypot': return Math.hypot(a[0], a[1]);
      case 'round': return Math.round(a[0]);
      case 'floor': return Math.floor(a[0]);
      case 'ceil': return Math.ceil(a[0]);
      case 'sign': return Math.sign(a[0]);
      case 'deg': return a[0] * Math.PI / 180;
      case 'rad': return a[0] * Math.PI / 180;
    }
    throw new Error('Unknown function ' + name);
  }

  /* ---------------- dimensional evaluation ---------------- */
  function DimensionError(message, detail) {
    var e = new Error(message);
    e.code = 'DIM';
    e.detail = detail;
    return e;
  }

  function evalDim(node, dimScope, notes) {
    switch (node.t) {
      case 'num': return {};
      case 'var': {
        var d = dimScope[node.name];
        if (!d) {
          if (notes) notes.missing.push(node.name);
          return {};
        }
        return d;
      }
      case 'un': return evalDim(node.a, dimScope, notes);
      case 'bin': {
        var L = evalDim(node.l, dimScope, notes), R = evalDim(node.r, dimScope, notes);
        if (node.op === '+' || node.op === '-') {
          if (U.dimKey(L) !== U.dimKey(R)) {
            throw DimensionError(
              'Dimensions do not balance: ' + U.dimLabel(L) + ' ' + node.op + ' ' + U.dimLabel(R),
              { left: U.dimKey(L), right: U.dimKey(R), op: node.op });
          }
          return L;
        }
        if (node.op === '*') return U.dimAdd(L, R, 1);
        if (node.op === '/') return U.dimAdd(L, R, -1);
        if (node.op === '^') {
          if (U.dimKey(R) !== '') {
            throw DimensionError('An exponent must be dimensionless', { right: U.dimKey(R) });
          }
          var exp = 0;
          try { exp = evalAst(node.r, {}); } catch (e) { exp = NaN; }
          if (!isFinite(exp)) throw DimensionError('A unit-bearing base needs a numeric exponent', {});
          return U.dimScale(L, exp);
        }
        break;
      }
      case 'call': {
        var name = node.name;
        var args = node.args.map(function (x) { return evalDim(x, dimScope, notes); });
        if (name === 'sqrt') return U.dimScale(args[0], 0.5);
        if (name === 'cbrt') return U.dimScale(args[0], 1 / 3);
        if (name === 'abs' || name === 'min' || name === 'max') {
          for (var i = 1; i < args.length; i++) {
            if (U.dimKey(args[i]) !== U.dimKey(args[0])) {
              throw DimensionError('Arguments of ' + name + '() must share a dimension', {});
            }
          }
          return args[0];
        }
        if (name === 'pow') return U.dimScale(args[0], 1);
        for (var j = 0; j < args.length; j++) {
          if (U.dimKey(args[j]) !== '') {
            throw DimensionError(name + '() needs a dimensionless argument, got ' + U.dimLabel(args[j]), {});
          }
        }
        return {};
      }
    }
    throw new Error('Cannot evaluate dimensions');
  }

  /* ---------------- variables ---------------- */
  function varsOf(node, acc) {
    acc = acc || [];
    switch (node.t) {
      case 'var': if (acc.indexOf(node.name) === -1) acc.push(node.name); break;
      case 'un': varsOf(node.a, acc); break;
      case 'bin': varsOf(node.l, acc); varsOf(node.r, acc); break;
      case 'call': node.args.forEach(function (a) { varsOf(a, acc); }); break;
    }
    return acc;
  }
  function countVar(node, name) {
    switch (node.t) {
      case 'var': return node.name === name ? 1 : 0;
      case 'un': return countVar(node.a, name);
      case 'bin': return countVar(node.l, name) + countVar(node.r, name);
      case 'call': return node.args.reduce(function (s, a) { return s + countVar(a, name); }, 0);
    }
    return 0;
  }

  /* ---------------- symbolic rearrangement ---------------- */
  var INVERSES = {
    sqrt: function (x) { return { t: 'bin', op: '^', l: x, r: { t: 'num', v: 2 } }; },
    cbrt: function (x) { return { t: 'bin', op: '^', l: x, r: { t: 'num', v: 3 } }; },
    exp: function (x) { return { t: 'call', name: 'ln', args: [x] }; },
    ln: function (x) { return { t: 'call', name: 'exp', args: [x] }; },
    log: function (x) { return { t: 'bin', op: '^', l: { t: 'num', v: 10 }, r: x }; },
    log10: function (x) { return { t: 'bin', op: '^', l: { t: 'num', v: 10 }, r: x }; },
    lg: function (x) { return { t: 'bin', op: '^', l: { t: 'num', v: 10 }, r: x }; },
    sin: function (x) { return { t: 'call', name: 'asin', args: [x] }; },
    cos: function (x) { return { t: 'call', name: 'acos', args: [x] }; },
    tan: function (x) { return { t: 'call', name: 'atan', args: [x] }; },
    sinh: function (x) { return { t: 'call', name: 'asinh', args: [x] }; },
    cosh: function (x) { return { t: 'call', name: 'acosh', args: [x] }; },
    tanh: function (x) { return { t: 'call', name: 'atanh', args: [x] }; }
  };
  var INVERT_NOTES = {
    asin: 'domain |x| ≤ 1', acos: 'domain |x| ≤ 1', atanh: 'domain |x| < 1',
    acosh: 'domain x ≥ 1', ln: 'requires the argument > 0', exp: 'always defined'
  };

  /* Rearrangement works by carrying, down the tree, an expression equal to
     the value of the current node ("ctx"). At the target variable the
     carried expression IS the answer, and every step up the tree has already
     removed the target, so the result never mentions it. */
  function isolate(node, target, ctx, notes) {
    if (node.t === 'var' && node.name === target) return ctx;
    if (node.t === 'un') {
      if (countVar(node.a, target) !== 1) return null;
      return isolate(node.a, target, { t: 'un', op: '-', a: ctx }, notes);
    }
    if (node.t === 'bin') {
      var inL = countVar(node.l, target), inR = countVar(node.r, target);
      if (inL === 1 && inR === 0) {
        var vl;
        switch (node.op) {
          case '+': vl = { t: 'bin', op: '-', l: ctx, r: node.r }; break;
          case '-': vl = { t: 'bin', op: '+', l: ctx, r: node.r }; break;
          case '*': vl = { t: 'bin', op: '/', l: ctx, r: node.r }; break;
          case '/': vl = { t: 'bin', op: '*', l: ctx, r: node.r }; break;
          case '^': {
            var expNum = constValue(node.r);
            if (expNum === null) return null;
            if (expNum === 0) return null;
            vl = { t: 'bin', op: '^', l: ctx, r: { t: 'num', v: 1 / expNum } };
            if (Math.abs(expNum % 2) === 0) {
              notes.push('An even power was undone with a root, so only the positive root is returned.');
            }
            break;
          }
          default: return null;
        }
        return isolate(node.l, target, vl, notes);
      }
      if (inR === 1 && inL === 0) {
        var vr;
        switch (node.op) {
          case '+': vr = { t: 'bin', op: '-', l: ctx, r: node.l }; break;
          case '-': vr = { t: 'bin', op: '-', l: node.l, r: ctx }; break;
          case '*': vr = { t: 'bin', op: '/', l: ctx, r: node.l }; break;
          case '/': vr = { t: 'bin', op: '/', l: node.l, r: ctx }; break;
          case '^': {
            var baseNum = constValue(node.l);
            if (baseNum === null || baseNum <= 0) return null;
            vr = { t: 'bin', op: '/', l: { t: 'call', name: 'ln', args: [ctx] }, r: { t: 'num', v: Math.log(baseNum) } };
            notes.push('The unknown was an exponent, so the equation was solved by taking logarithms.');
            break;
          }
          default: return null;
        }
        return isolate(node.r, target, vr, notes);
      }
      return null;
    }
    if (node.t === 'call' && node.args.length === 1 && countVar(node.args[0], target) === 1) {
      var inv = INVERSES[node.name];
      if (!inv) return null;
      if (INVERT_NOTES[node.name]) notes.push('Undoing ' + node.name + ' requires ' + INVERT_NOTES[node.name] + '.');
      return isolate(node.args[0], target, inv(ctx), notes);
    }
    return null;
  }

  function constValue(node) {
    if (node.t === 'num') return node.v;
    if (node.t === 'un' && node.a.t === 'num') return -node.a.v;
    if (node.t === 'bin' && node.l.t === 'num' && node.r.t === 'num') {
      try { return evalAst(node, {}); } catch (e) { return null; }
    }
    return null;
  }

  /* Light constant folding so rearranged formulas read well. */
  function simplify(node) {
    if (!node || typeof node !== 'object') return node;
    if (node.t === 'un') {
      var a = simplify(node.a);
      if (a.t === 'num') return { t: 'num', v: -a.v };
      return { t: 'un', op: '-', a: a };
    }
    if (node.t === 'call') return { t: 'call', name: node.name, args: node.args.map(simplify) };
    if (node.t !== 'bin') return node;
    var l = simplify(node.l), r = simplify(node.r);
    if (l.t === 'num' && r.t === 'num') {
      var v = evalAst({ t: 'bin', op: node.op, l: l, r: r }, {});
      if (isFinite(v)) return { t: 'num', v: v };
    }
    if (node.op === '*') {
      if (l.t === 'num' && l.v === 1) return r;
      if (r.t === 'num' && r.v === 1) return l;
    }
    if (node.op === '+') {
      if (l.t === 'num' && l.v === 0) return r;
      if (r.t === 'num' && r.v === 0) return l;
    }
    if (node.op === '-') {
      if (r.t === 'num' && r.v === 0) return l;
    }
    if (node.op === '/') {
      if (r.t === 'num' && r.v === 1) return l;
    }
    if (node.op === '^') {
      if (r.t === 'num' && r.v === 1) return l;
      // (x^a)^b -> x^(a*b)
      if (l.t === 'bin' && l.op === '^' && l.r.t === 'num' && r.t === 'num') {
        return simplify({ t: 'bin', op: '^', l: l.l, r: { t: 'num', v: l.r.v * r.v } });
      }
    }
    if (node.op === '/') {
      // 1/(a/b) -> b/a ; a/(b/c) -> a*c/b
      if (l.t === 'num' && l.v === 1 && r.t === 'bin' && r.op === '/') {
        return simplify({ t: 'bin', op: '/', l: r.r, r: r.l });
      }
      if (r.t === 'bin' && r.op === '/' ) {
        return simplify({ t: 'bin', op: '/', l: { t: 'bin', op: '*', l: l, r: r.r }, r: r.l });
      }
      // (a/b)*... handled by caller order
    }
    if (node.op === '*') {
      if (l.t === 'bin' && l.op === '/' && l.r.t === 'num' && r.t === 'num') {
        // (a/4)*4 -> a
        if (l.r.v === r.v) return l.l;
      }
      if (r.t === 'bin' && r.op === '/' && r.r.t === 'num' && l.t === 'num') {
        if (r.r.v === l.v) return r.l;
      }
    }
    return { t: 'bin', op: node.op, l: l, r: r };
  }

  /* Solve lhs = rhs for target. Returns {ast, notes} or null. */
  function solveSymbolic(lhs, rhs, target) {
    var total = countVar(lhs, target) + countVar(rhs, target);
    if (total === 0) return null;
    if (total > 1) return null;
    var notes = [];
    var res = countVar(lhs, target) === 1
      ? isolate(lhs, target, rhs, notes)
      : isolate(rhs, target, lhs, notes);
    if (!res) return null;
    return { ast: simplify(res), notes: notes };
  }

  /* Numeric fallback: find a root of lhs - rhs = 0 near a scale guessed from
     the other known values. Used only when algebraic rearrangement is not
     possible (the unknown appears more than once). */
  function solveNumeric(lhs, rhs, target, scope, opts) {
    opts = opts || {};
    var f = function (x) {
      var s = Object.assign({}, scope);
      s[target] = x;
      try { return evalAst(lhs, s) - evalAst(rhs, s); } catch (e) { return NaN; }
    };
    var scale = 1;
    Object.keys(scope).forEach(function (k) {
      var v = Math.abs(scope[k]);
      if (isFinite(v) && v > 0) scale = Math.max(scale, v);
    });
    var candidates = [];
    var ranges = [[1e-6, 1e6], [-1e6, 1e6]];
    for (var r = 0; r < ranges.length && !candidates.length; r++) {
      var lo = ranges[r][0] * (r === 0 ? 1 : scale), hi = ranges[r][1] * (r === 0 ? scale : 1);
      var N = 400, prevX = lo, prevY = f(lo);
      for (var i = 1; i <= N; i++) {
        var x = lo + (hi - lo) * i / N;
        var y = f(x);
        if (isFinite(prevY) && isFinite(y) && prevY === 0) { candidates.push(prevX); break; }
        if (isFinite(prevY) && isFinite(y) && prevY * y < 0) { candidates.push([prevX, x]); break; }
        prevX = x; prevY = y;
      }
    }
    if (!candidates.length) return null;
    var c = candidates[0];
    if (typeof c === 'number') return { value: c, method: 'numeric' };
    var a = c[0], b = c[1], fa = f(a);
    for (var k = 0; k < 200; k++) {
      var m = (a + b) / 2, fm = f(m);
      if (!isFinite(fm)) break;
      if (Math.abs(fm) < 1e-12 || (b - a) < 1e-14 * Math.max(1, Math.abs(m))) { a = m; break; }
      if (fa * fm < 0) { b = m; } else { a = m; fa = fm; }
    }
    var root = (a + b) / 2;
    return { value: root, method: 'numeric' };
  }

  /* ---------------- LaTeX ---------------- */
  var TEX_FN = {
    sqrt: function (a) { return '\\sqrt{' + a[0] + '}'; },
    cbrt: function (a) { return '\\sqrt[3]{' + a[0] + '}'; },
    abs: function (a) { return '\\left|' + a[0] + '\\right|'; },
    exp: function (a) { return 'e^{' + a[0] + '}'; },
    ln: function (a) { return '\\ln\\left(' + a[0] + '\\right)'; },
    log: function (a) { return '\\log_{10}\\left(' + a[0] + '\\right)'; },
    log10: function (a) { return '\\log_{10}\\left(' + a[0] + '\\right)'; },
    lg: function (a) { return '\\log_{10}\\left(' + a[0] + '\\right)'; },
    deg: function (a) { return a[0]; },
    min: function (a) { return '\\min\\left(' + a.join(', ') + '\\right)'; },
    max: function (a) { return '\\max\\left(' + a.join(', ') + '\\right)'; }
  };
  var GREEK = {
    alpha: '\\alpha', beta: '\\beta', gamma: '\\gamma', delta: '\\delta',
    epsilon: '\\epsilon', zeta: '\\zeta', eta: '\\eta', theta: '\\theta',
    iota: '\\iota', kappa: '\\kappa', lambda: '\\lambda', mu: '\\mu', nu: '\\nu',
    xi: '\\xi', pi: '\\pi', rho: '\\rho', sigma: '\\sigma', tau: '\\tau',
    upsilon: '\\upsilon', phi: '\\phi', chi: '\\chi', psi: '\\psi', omega: '\\omega',
    Alpha: '\\mathrm{A}', Beta: '\\mathrm{B}', Gamma: '\\Gamma', Delta: '\\Delta',
    Theta: '\\Theta', Lambda: '\\Lambda', Xi: '\\Xi', Pi: '\\Pi', Sigma: '\\Sigma',
    Upsilon: '\\Upsilon', Phi: '\\Phi', Psi: '\\Psi', Omega: '\\Omega'
  };

  function varTex(name) {
    // f'c -> f'_c ; f_ck -> f_{ck} ; Es -> E_s ; sigma_c -> \sigma_{c}
    var m = /^([A-Za-z\u0370-\u03ff]+)(['\u2032]?)(.*)$/.exec(name);
    if (!m) return escapeTex(name);
    var base = m[1], prime = m[2] ? "'" : '', rest = m[3] || '';
    var out = '';
    if (GREEK[base]) out = GREEK[base];
    else if (base.length === 1) out = base;
    else if (GREEK[base[0]] && base.length > 1) out = GREEK[base[0]] + '_{' + base.slice(1) + '}';
    else out = '\\mathrm{' + base + '}';
    if (prime) out += "'";
    if (rest) {
      rest = rest.replace(/^_/, '');
      if (rest) out += '_{' + escapeTex(rest) + '}';
    }
    return out;
  }
  function escapeTex(s) {
    return String(s).replace(/[\\{}$&#^_%~]/g, function (c) { return '\\' + c; });
  }

  function toTex(node, opts) {
    opts = opts || {};
    switch (node.t) {
      case 'num': {
        var v = node.v;
        if (node.constName === 'pi') return '\\pi';
        if (v < 0) return '-' + toTex({ t: 'num', v: -v }, opts);
        if (v !== 0 && (Math.abs(v) >= 1e5 || Math.abs(v) < 1e-3)) {
          var e = v.toExponential(4).split('e');
          return e[0].replace(/\.?0+$/, '') + '\\times 10^{' + parseInt(e[1], 10) + '}';
        }
        return String(parseFloat(v.toPrecision(12)));
      }
      case 'var': return varTex(node.name);
      case 'hole': return '\\square';
      case 'un': return '-' + wrap(node.a, opts, 'un');
      case 'bin': {
        if (node.op === '/') {
          return '\\frac{' + toTex(node.l, opts) + '}{' + toTex(node.r, opts) + '}';
        }
        if (node.op === '^') {
          return wrap(node.l, opts, 'pow') + '^{' + toTex(node.r, opts) + '}';
        }
        if (node.op === '*') {
          var ls = toTex(node.l, opts), rs = toTex(node.r, opts);
          return wrap(node.l, opts, 'mul') + ' \\cdot ' + wrap(node.r, opts, 'mul');
        }
        return wrap(node.l, opts, node.op) + ' ' + node.op + ' ' + wrap(node.r, opts, node.op);
      }
      case 'call': {
        if (TEX_FN[node.name]) return TEX_FN[node.name](node.args.map(function (a) { return toTex(a, opts); }));
        var fname = node.name === 'asin' ? '\\arcsin' : node.name === 'acos' ? '\\arccos'
          : node.name === 'atan' ? '\\arctan' : '\\' + node.name;
        return fname + '\\left(' + node.args.map(function (a) { return toTex(a, opts); }).join(',\\;') + '\\right)';
      }
    }
    return '?';
  }
  function prec(node) {
    if (node.t === 'bin') return node.op === '+' || node.op === '-' ? 1 : node.op === '*' || node.op === '/' ? 2 : 3;
    if (node.t === 'un') return 2;
    return 4;
  }
  function wrap(node, opts, ctx) {
    var s = toTex(node, opts);
    var p = prec(node);
    var need = false;
    if (ctx === 'un') need = p < 4;
    else if (ctx === 'pow') need = p < 4;
    else if (ctx === 'mul') need = p < 2 || node.t === 'bin' && (node.op === '+' || node.op === '-');
    else if (ctx === '+' || ctx === '-') need = p < 1 || (ctx === '-' && node.t === 'bin' && (node.op === '+' || node.op === '-'));
    return need ? '\\left(' + s + '\\right)' : s;
  }

  function toText(node) {
    switch (node.t) {
      case 'num': return String(node.v);
      case 'var': return node.name;
      case 'hole': return '_';
      case 'un': return '-' + toText(node.a);
      case 'bin': {
        var l = toText(node.l), r = toText(node.r);
        if (node.op === '/' || node.op === '^') {
          return '(' + l + ')' + node.op + '(' + r + ')';
        }
        return l + ' ' + node.op + ' ' + r;
      }
      case 'call': return node.name + '(' + node.args.map(toText).join(', ') + ')';
    }
    return '?';
  }

  /* Substitute numbers into an AST for the "substitution" step. */
  function substitute(node, scope) {
    if (!node || typeof node !== 'object') return node;
    if (node.t === 'var' && Object.prototype.hasOwnProperty.call(scope, node.name)) {
      return { t: 'num', v: scope[node.name] };
    }
    if (node.t === 'un') return { t: 'un', op: '-', a: substitute(node.a, scope) };
    if (node.t === 'bin') return { t: 'bin', op: node.op, l: substitute(node.l, scope), r: substitute(node.r, scope) };
    if (node.t === 'call') return { t: 'call', name: node.name, args: node.args.map(function (a) { return substitute(a, scope); }) };
    return node;
  }

  var API = {
    tokenise: tokenise, parse: parse, parseEquation: parseEquation,
    evalAst: evalAst, evalDim: evalDim, applyFn: applyFn,
    varsOf: varsOf, countVar: countVar, solveSymbolic: solveSymbolic,
    solveNumeric: solveNumeric, simplify: simplify, toTex: toTex, toText: toText,
    substitute: substitute, varTex: varTex, FUNCS: FUNCS
  };
  root.EC = root.EC || {};
  root.EC.expr = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
