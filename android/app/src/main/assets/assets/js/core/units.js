/* ============================================================================
 * Universal unit engine — dimensional analysis, not per-pair factors.
 * Every unit is expressed as (dimension vector, factor to SI base, offset).
 * Compound expressions ("kN/m²", "kg·m/s²") are parsed into the same form,
 * so any two compatible expressions convert against each other.
 * ==========================================================================*/
(function (root) {
  'use strict';

  var DIM_ORDER = ['L', 'M', 'T', 'I', 'Th', 'N', 'J', 'D'];

  /* ---------- dimension vectors ---------- */
  function parseDim(str) {
    var d = {};
    if (!str) return d;
    String(str).trim().split(/\s+/).forEach(function (tok) {
      if (!tok) return;
      var m = /^([A-Za-z]+)(-?\d+(?:\.\d+)?)?$/.exec(tok);
      if (!m) throw new Error('Bad dimension token: ' + tok);
      d[m[1]] = (d[m[1]] || 0) + (m[2] === undefined ? 1 : parseFloat(m[2]));
    });
    return d;
  }
  function dimAdd(a, b, sign) {
    var out = {}, k;
    for (k in a) out[k] = a[k];
    for (k in b) out[k] = (out[k] || 0) + sign * b[k];
    for (k in out) if (Math.abs(out[k]) < 1e-12) delete out[k];
    return out;
  }
  function dimScale(a, n) {
    var out = {};
    for (var k in a) if (Math.abs(a[k] * n) > 1e-12) out[k] = a[k] * n;
    return out;
  }
  function dimKey(d) {
    return DIM_ORDER.filter(function (k) { return d[k]; })
      .map(function (k) { return k + '^' + d[k]; }).join(' ');
  }
  function dimIsEmpty(d) { return Object.keys(d).length === 0; }

  /* Human-readable dimension, for error messages and the UI. */
  var DIM_LABEL = {
    'L^1': 'length', 'L^2': 'area', 'L^3': 'volume',
    'M^1': 'mass', 'T^1': 'time', 'I^1': 'current', 'Th^1': 'temperature',
    'N^1': 'amount of substance', 'J^1': 'luminous intensity', 'D^1': 'data',
    'L^1 T^-1': 'velocity', 'L^1 T^-2': 'acceleration',
    'L^1 M^1 T^-2': 'force', 'L^-1 M^1 T^-2': 'pressure / stress',
    'L^2 M^1 T^-2': 'moment / energy / torque', 'L^2 M^1 T^-3': 'power',
    'L^-3 M^1': 'density', 'L^-2 M^1 T^-2': 'unit weight',
    'L^3 T^-1': 'volumetric flow', 'T^-1': 'frequency',
    'L^2 M^1 T^-3 I^-1': 'voltage', 'L^2 M^1 T^-3 I^-2': 'electrical resistance',
    'I^1 T^1': 'electric charge', 'L^-2 M^-1 T^4 I^2': 'capacitance',
    'L^2 M^1 T^-2 I^-2': 'inductance', 'L^-1 M^1 T^-1': 'dynamic viscosity',
    'L^2 T^-1': 'kinematic viscosity', 'L^1 M^1 T^-3 Th^-1': 'thermal conductivity',
    'M^1 T^-3 Th^-1': 'heat transfer coefficient', 'L^2 T^-2 Th^-1': 'specific heat capacity',
    'Th^-1': 'thermal expansion coefficient', 'M^1 T^-2': 'line load',
    'M^1 L^-1': 'mass per unit length', 'M^1 T^-3 Th^-4': 'Stefan–Boltzmann',
    'L^2 M^1 T^-2 Th^-1 N^-1': 'molar gas constant', 'M^1 T^-2': 'stiffness',
    'L^2 M^1 T^-3 I^-1': 'voltage', 'L^-1 M^1': 'mass per unit area'
  };
  var DIM_LABEL_AR = {
    'L^1': 'الطول', 'L^2': 'المساحة', 'L^3': 'الحجم',
    'M^1': 'الكتلة', 'T^1': 'الزمن', 'I^1': 'التيار الكهربائي', 'Th^1': 'درجة الحرارة',
    'N^1': 'كمية المادة', 'J^1': 'شدة الإضاءة', 'D^1': 'البيانات',
    'L^1 T^-1': 'السرعة', 'L^1 T^-2': 'التسارع',
    'L^1 M^1 T^-2': 'القوة', 'L^-1 M^1 T^-2': 'الضغط والإجهاد',
    'L^2 M^1 T^-2': 'العزم والطاقة', 'L^2 M^1 T^-3': 'القدرة',
    'L^-3 M^1': 'الكثافة', 'L^-2 M^1 T^-2': 'الوزن النوعي',
    'L^3 T^-1': 'التصرف الحجمي', 'T^-1': 'التردد',
    'L^2 M^1 T^-3 I^-1': 'الجهد الكهربائي', 'L^2 M^1 T^-3 I^-2': 'المقاومة الكهربائية',
    'I^1 T^1': 'الشحنة الكهربائية', 'L^-2 M^-1 T^4 I^2': 'السعة الكهربائية',
    'L^2 M^1 T^-2 I^-2': 'الحث الكهربائي', 'L^-1 M^1 T^-1': 'اللزوجة الديناميكية',
    'L^2 T^-1': 'اللزوجة الحركية', 'L^1 M^1 T^-3 Th^-1': 'التوصيل الحراري',
    'M^1 T^-3 Th^-1': 'معامل انتقال الحرارة', 'L^2 T^-2 Th^-1': 'الحرارة النوعية',
    'Th^-1': 'معامل التمدد الحراري', 'M^1 T^-2': 'حمل خطي',
    'M^1 L^-1': 'كتلة لوحدة الطول', 'M^1 T^-3 Th^-4': 'ثابت ستيفان-بولتزمان',
    'L^2 M^1 T^-2 Th^-1 N^-1': 'ثابت الغازات العام', 'L^-1 M^1': 'كتلة لوحدة المساحة'
  };
  function dimLabel(d) {
    if (dimIsEmpty(d)) return 'dimensionless';
    var k = dimKey(d);
    return DIM_LABEL[k] || k.replace(/\^/g, '^');
  }
  /* d is either a dimension object or an already-computed key such as 'L^-1 M^1 T^-2'. */
  function dimLabelIn(d, lang) {
    if (d && typeof d === 'object') {
      if (dimIsEmpty(d)) return lang === 'ar' ? 'بلا أبعاد' : 'dimensionless';
      d = dimKey(d);
    }
    var k = String(d || '');
    if (lang === 'ar') return DIM_LABEL_AR[k] || DIM_LABEL[k] || k;
    return DIM_LABEL[k] || k;
  }

  /* ---------- registry ---------- */
  function Registry(data) {
    this.categories = [];
    this.byId = {};
    this.symbols = [];          // longest-first symbol list for tokenising
    this.custom = {};
    if (data) this.load(data);
  }

  Registry.prototype.load = function (data) {
    var self = this;
    (data.categories || []).forEach(function (cat) {
      var c = {
        id: cat.id,
        name: cat.name,
        dim: parseDim(cat.dim),
        base: cat.base,
        units: []
      };
      cat.units.forEach(function (u) {
        var unit = {
          id: u[0], symbol: u[1],
          name: { en: u[2], ar: u[3] },
          factor: u[4],
          exact: !!u[5],
          offset: u.length > 6 ? u[6] : null,
          dim: c.dim,
          dimKey: dimKey(c.dim),
          category: cat.id,
          kind: c.kind || cat.id
        };
        if (self.byId[unit.id]) throw new Error('Duplicate unit id: ' + unit.id);
        self.byId[unit.id] = unit;
        c.units.push(unit);
      });
      self.categories.push(c);
    });
    this.rebuildSymbols();
    return this;
  };

  var OPCHARS = /[\/\*\u00b7\u22c5\u00d7^()\s]/;
  Registry.prototype.rebuildSymbols = function () {
    var list = [], seen = {}, composite = {};
    var push = function (s, unit) {
      // dedupe by symbol *and* quantity kind: "rad" names two different quantities
      var key = s + '|' + (unit.kind || '');
      if (!s || seen[key]) return;
      seen[key] = true;
      if (OPCHARS.test(s)) {
        // A unit whose own symbol contains operators ("kN·m", "m/s²") can only
        // be recognised when it is the entire expression; otherwise "kg*m/s^2"
        // would be swallowed by the velocity unit "m/s".
        composite[normaliseExpr(s)] = unit;
        return;
      }
      list.push({ s: s, unit: unit });
    };
    for (var id in this.byId) {
      var u = this.byId[id];
      push(u.symbol, u);
      push(u.id, u);
    }
    list.sort(function (a, b) { return b.s.length - a.s.length; });
    this.symbols = list;
    // A symbol shared by units of different kinds is ambiguous ("rad" = radian or
    // radiation absorbed dose). Keep the alternatives so a lookup can be resolved by
    // context instead of silently taking whichever unit was loaded first.
    this.ambiguous = {};
    var amb = this.ambiguous, bySym = {};
    list.forEach(function (e) {
      (bySym[e.s] = bySym[e.s] || []);
      if (bySym[e.s].indexOf(e.unit) === -1) bySym[e.s].push(e.unit);
    });
    Object.keys(bySym).forEach(function (sym) {
      var kinds = {};
      bySym[sym].forEach(function (u) { kinds[u.kind] = true; });
      if (Object.keys(kinds).length > 1) amb[sym] = bySym[sym];
    });
    this.compositeSymbols = composite;
  };

  Registry.prototype.addCustomUnit = function (def) {
    // def: {id, symbol, name, factor, dim, category}
    var unit = {
      id: def.id, symbol: def.symbol || def.id,
      name: { en: def.name || def.id, ar: def.name || def.id },
      factor: def.factor, exact: !!def.exact, offset: null,
      dim: parseDim(def.dim), dimKey: dimKey(parseDim(def.dim)),
      category: def.category || 'custom', custom: true, kind: def.kind || def.category || 'custom'
    };
    if (this.byId[unit.id]) throw new Error('Unit id already exists: ' + unit.id);
    this.byId[unit.id] = unit;
    this.custom[unit.id] = unit;
    var cat = this.categories.filter(function (c) { return c.id === unit.category; })[0];
    if (!cat) {
      cat = { id: 'custom', name: { en: 'Custom units', ar: 'وحدات مخصصة' }, dim: unit.dim, base: null, units: [] };
      this.categories.push(cat);
    }
    cat.units.push(unit);
    this.rebuildSymbols();
    return unit;
  };

  Registry.prototype.get = function (id) {
    return this.byId[id] || null;
  };
  /* sym -> unit. With a context ({kind} or {unit}) an ambiguous symbol resolves to the
     alternative of that kind; without one it returns the first and the caller is told. */
  Registry.prototype.unitBySymbol = function (sym, context) {
    var hits = this.symbols.filter(function (x) { return x.s === sym; }).map(function (x) { return x.unit; });
    if (!hits.length) return null;
    if (hits.length === 1) return hits[0];
    var kind = context && (context.kind || (context.unit && context.unit.kind));
    if (kind) {
      var match = hits.filter(function (u) { return u.kind === kind; })[0];
      if (match) return match;
    }
    return hits[0];
  };
  Registry.prototype.isAmbiguous = function (sym) { return !!(this.ambiguous && this.ambiguous[sym]); };

  /* ---------- compound expression parsing ---------- */
  var SUP = { '²': '^2', '³': '^3', '⁻': '-', '¹': '^1', '⁰': '^0', '⁴': '^4', '⁵': '^5' };

  function normaliseExpr(str) {
    return String(str)
      .replace(/[²³¹⁰⁴⁵⁶⁷⁸⁹]/g, function (c) { return SUP[c] || c; })
      .replace(/[⋅·×*]/g, '*')
      .replace(/÷/g, '/')
      .replace(/\s+/g, '')
      .replace(/\^⁻/g, '^-')
      .replace(/\^−/g, '^-')
      .replace(/−/g, '-');
  }

  /* Tokeniser: greedily matches the longest known unit symbol, so "kN/m²"
     splits as kN / m ^2 and "kgf/cm²" as kgf / cm ^2. */
  Registry.prototype.tokenise = function (expr) {
    var s = normaliseExpr(expr), i = 0, out = [];
    var whole = this.compositeSymbols && this.compositeSymbols[s];
    if (whole) return [{ t: 'unit', unit: whole, raw: expr }];
    var symbols = this.symbols;
    outer:
    while (i < s.length) {
      var ch = s[i];
      if (/[0-9.]/.test(ch)) {
        var num = '';
        while (i < s.length && /[0-9.eE+-]/.test(s[i])) {
          // stop at + or - unless it follows an exponent marker
          if ((s[i] === '+' || s[i] === '-') && !/[eE]/.test(s[i - 1])) break;
          num += s[i]; i++;
        }
        out.push({ t: 'num', v: parseFloat(num) });
        continue;
      }
      if (ch === '(' || ch === ')' || ch === '*' || ch === '/' || ch === '^') {
        out.push({ t: ch }); i++;
        // an exponent may be signed and fractional: m^-1, s^-2, W m^-2 K^-1, m^0.5
        if (ch === '^') {
          var exp = /^[-+]?\d+(?:\.\d+)?/.exec(s.slice(i));
          if (exp) { out.push({ t: 'num', v: parseFloat(exp[0]) }); i += exp[0].length; }
        }
        continue;
      }
      for (var k = 0; k < symbols.length; k++) {
        var sym = symbols[k].s;
        if (s.substr(i, sym.length) === sym) {
          out.push({ t: 'unit', unit: symbols[k].unit, raw: sym });
          i += sym.length;
          continue outer;
        }
      }
      throw new Error('Unknown unit "' + s.slice(i, i + 12) + '" in expression "' + expr + '"');
    }
    return out;
  };

  /* Recursive-descent evaluation of a unit expression.
     Returns {dim, factor, offset|null, single:unit|null, tokens}. */
  Registry.prototype.parseExpr = function (expr) {
    var tokens = this.tokenise(expr);
    if (!tokens.length) throw new Error('Empty unit expression');
    var pos = 0, self = this;

    function peek() { return tokens[pos]; }
    function eat(t) { if (tokens[pos] && tokens[pos].t === t) { pos++; return true; } return false; }

    function atom() {
      var tk = peek();
      if (!tk) throw new Error('Unexpected end of unit expression');
      if (tk.t === 'num') { pos++; return { dim: {}, factor: tk.v, offset: null, count: 0, single: null }; }
      if (tk.t === 'unit') {
        pos++;
        return { dim: tk.unit.dim, factor: tk.unit.factor, offset: tk.unit.offset, count: 1, single: tk.unit };
      }
      if (tk.t === '(') {
        pos++;
        var inner = expr1();
        if (!eat(')')) throw new Error('Missing ")" in unit expression');
        inner.count += 2;
        return inner;
      }
      throw new Error('Unexpected token in unit expression: ' + tk.t);
    }

    function power() {
      var base = atom();
      if (eat('^')) {
        var tk = peek();
        var sign = 1;
        if (tk && tk.t === 'num' && tk.v === '-' ) { /* not produced by tokeniser */ }
        var n = 1;
        if (tk && tk.t === 'num') { n = tk.v; pos++; }
        else throw new Error('Exponent must be a number');
        base.dim = dimScale(base.dim, n);
        base.factor = Math.pow(base.factor, n);
        base.offset = null;
        base.count += 1;
        base.single = null;
      }
      return base;
    }

    function term() {
      var left = power();
      while (true) {
        var tk = peek();
        if (!tk) break;
        // implicit multiplication: Wm^-2K^-1, kgm^-3, N m
        if (tk.t === 'unit' || tk.t === '(') {
          var implied = power();
          left = {
            dim: dimAdd(left.dim, implied.dim, 1),
            factor: left.factor * implied.factor,
            offset: null, count: left.count + implied.count, single: null
          };
          continue;
        }
        if (tk.t === '*') {
          pos++;
          var right = power();
          left = {
            dim: dimAdd(left.dim, right.dim, 1),
            factor: left.factor * right.factor,
            offset: null, count: left.count + right.count, single: null
          };
        } else if (tk.t === '/') {
          pos++;
          var den = power();
          left = {
            dim: dimAdd(left.dim, den.dim, -1),
            factor: left.factor / den.factor,
            offset: null, count: left.count + den.count, single: null
          };
        } else break;
      }
      return left;
    }
    function expr1() { return term(); }

    var res = expr1();
    if (pos !== tokens.length) throw new Error('Could not parse unit expression "' + expr + '"');
    res.expr = expr;
    res.isSingle = res.count === 1 && !!res.single;
    return res;
  };

  /* ---------- conversion ---------- */
  function isAffine(a, b) {
    return a.isSingle && b.isSingle && a.offset !== null && b.offset !== null &&
      dimKey(a.dim) === 'Th^1';
  }

  Registry.prototype.convert = function (value, fromExpr, toExpr, lang, opts) {
    var v = typeof value === 'number' ? value : parseFloat(String(value).replace(/,/g, ''));
    if (!isFinite(v)) throw new Error(lang === 'ar' ? 'القيمة ليست رقمًا' : 'Value is not a number');
    var a = this.parseExpr(fromExpr);
    var b = this.parseExpr(toExpr);
    // same symbol, different quantity: resolve each side against the other before judging
    if (a.single && b.single && this.isAmbiguous(a.single.symbol)) {
      var alt = (this.ambiguous[a.single.symbol] || []).filter(function (u) { return u.kind === b.single.kind; })[0];
      if (alt) a = this.parseExpr(alt.id);
    }
    if (a.single && b.single && this.isAmbiguous(b.single.symbol)) {
      var alt2 = (this.ambiguous[b.single.symbol] || []).filter(function (u) { return u.kind === a.single.kind; })[0];
      if (alt2) b = this.parseExpr(alt2.id);
    }
    if (dimKey(a.dim) !== dimKey(b.dim)) {
      var err = new Error(lang === 'ar'
        ? 'أبعاد غير متوافقة: ' + dimLabelIn(a.dim, 'ar') + ' لا يمكن تحويلها إلى ' + dimLabelIn(b.dim, 'ar')
        : 'Incompatible dimensions: ' + dimLabel(a.dim) + ' cannot be converted to ' + dimLabel(b.dim));
      err.code = 'DIM_MISMATCH';
      err.fromDim = dimKey(a.dim); err.toDim = dimKey(b.dim);
      throw err;
    }
    var allowCrossKind = !!(opts && opts.allowCrossKind);
    if (a.single && b.single && a.single.kind !== b.single.kind && !allowCrossKind) {
      var errK = new Error(lang === 'ar'
        ? 'أبعاد متطابقة وكمية فيزيائية مختلفة: ' + dimLabelIn(a.dim, 'ar') + ' ليس نفس ' + dimLabelIn(b.dim, 'ar') + ' (' + a.single.kind + ' مقابل ' + b.single.kind + ')'
        : 'Same dimensions, different physical quantity: ' + a.single.kind + ' is not ' + b.single.kind);
      errK.code = 'KIND_MISMATCH';
      errK.fromKind = a.single.kind; errK.toKind = b.single.kind;
      throw errK;
    }
    // A temperature difference has no origin, so the offsets must not be applied to it:
    // 10 degC of difference is 18 degF of difference, not 50.
    var difference = !!(opts && opts.difference);
    var affine = isAffine(a, b) && !difference;
    var out;
    if (affine) {
      var si = v * a.factor + a.offset;
      out = (si - b.offset) / b.factor;
    } else {
      out = v * a.factor / b.factor;
    }
    return {
      value: out,
      from: fromExpr, to: toExpr,
      factor: a.factor / b.factor,
      affine: affine,
      difference: difference,
      dim: dimKey(a.dim),
      dimLabel: dimLabel(a.dim),
      exact: !!(a.isSingle && b.isSingle && a.single.exact && b.single.exact && !a.single.custom && !b.single.custom),
      steps: this.explain(v, a, b, out, affine, lang)
    };
  };

  Registry.prototype.explain = function (v, a, b, out, affine, lang) {
    var AR = lang === 'ar';
    var steps = [];
    if (affine) {
      steps.push({
        label: 'To SI base (K)',
        text: v + ' × ' + fmt(a.factor, 10) + ' + ' + a.offset + ' = ' + fmt(v * a.factor + a.offset, 10) + ' K'
      });
      steps.push({
        label: 'From SI base to ' + b.expr,
        text: '(' + fmt(v * a.factor + a.offset, 10) + ' − ' + b.offset + ') / ' + fmt(b.factor, 10) + ' = ' + fmt(out, 10)
      });
    } else {
      steps.push({
        label: AR ? 'التحويل إلى وحدات النظام الدولي' : 'Scale to SI base',
        text: v + ' × ' + fmt(a.factor, 12) + ' = ' + fmt(v * a.factor, 12) + '  [' + dimLabelIn(a.dim, lang) + (AR ? ' بوحدات النظام الدولي الأساسية' : ' in SI base units') + ']'
      });
      steps.push({
        label: AR ? 'التحويل إلى الوحدة المطلوبة' : 'Scale to target unit',
        text: fmt(v * a.factor, 12) + ' / ' + fmt(b.factor, 12) + ' = ' + fmt(out, 12)
      });
    }
    steps.push({
      label: AR ? 'معامل التحويل' : 'Conversion factor',
      text: '1 ' + a.expr + ' = ' + fmt(1 * a.factor / b.factor, 12) + ' ' + b.expr
    });
    return steps;
  };

  /* All units compatible with a given expression (same dimension), useful for
     the "equivalent values" table and for the swap control. */
  Registry.prototype.compatible = function (expr, opts) {
    var p = this.parseExpr(expr);
    var key = dimKey(p.dim);
    var kind = p.single ? p.single.kind : null;
    var crossKind = !!(opts && opts.crossKind);
    var out = [];
    this.categories.forEach(function (c) {
      if (dimKey(c.dim) !== key) return;
      if (!crossKind && kind && (c.kind || c.id) !== kind) return;
      out = out.concat(c.units);
    });
    // also include any unit whose dimension matches but sits in another category
    for (var id in this.byId) {
      var u = this.byId[id];
      if (u.dimKey !== key) continue;
      if (!crossKind && kind && u.kind !== kind) continue;
      if (out.indexOf(u) === -1) out.push(u);
    }
    return out;
  };

  Registry.prototype.unitsOfCategory = function (catId) {
    var c = this.categories.filter(function (x) { return x.id === catId; })[0];
    return c ? c.units : [];
  };
  Registry.prototype.categoryOfDim = function (dimKeyStr) {
    return this.categories.filter(function (c) { return dimKey(c.dim) === dimKeyStr; })[0] || null;
  };

  /* ---------- number formatting ---------- */
  function fmt(n, sig) {
    if (n === null || n === undefined || !isFinite(n)) return String(n);
    sig = sig || 6;
    if (n === 0) return '0';
    var abs = Math.abs(n);
    if (abs >= 1e12 || abs < 1e-9) {
      return trimExp(n.toExponential(Math.max(0, sig - 1)));
    }
    var digits = Math.max(0, sig - Math.floor(Math.log10(abs)) - 1);
    var s = n.toFixed(Math.min(20, digits));
    if (s.indexOf('.') > -1) s = s.replace(/0+$/, '').replace(/\.$/, '');
    return s;
  }
  function trimExp(s) {
    return s.replace(/\.?0+e/, 'e').replace(/e\+?(-?)0*(\d)/, 'e$1$2');
  }
  function fmtSci(n, sig) {
    if (!isFinite(n) || n === 0) return String(n);
    return trimExp(n.toExponential((sig || 6) - 1));
  }

  /* Parse a user-typed number, allowing 1e6, 1.5E-3, thousands separators,
     and simple fractions like 1/3. */
  function parseNumber(input) {
    if (typeof input === 'number') return input;
    var s = String(input).trim().replace(/\s/g, '').replace(/,/g, '');
    if (!s) return NaN;
    if (/^[-+]?\d+(\.\d+)?\/[-+]?\d+(\.\d+)?$/.test(s)) {
      var p = s.split('/');
      return parseFloat(p[0]) / parseFloat(p[1]);
    }
    return parseFloat(s);
  }

  var API = {
    Registry: Registry,
    parseDim: parseDim, dimAdd: dimAdd, dimScale: dimScale, dimKey: dimKey,
    dimLabel: dimLabel, dimLabelIn: dimLabelIn, dimIsEmpty: dimIsEmpty,
    fmt: fmt, fmtSci: fmtSci, parseNumber: parseNumber, normaliseExpr: normaliseExpr
  };

  root.EC = root.EC || {};
  root.EC.units = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
