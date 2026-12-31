/* ============================================================================
 * Engineering parameter engine.
 *
 * A parameter relation is not a unit conversion. Each one is a documented
 * engineering relationship with a classification (exact / code-dependent /
 * empirical / approximate / none) and a source, and the UI must show that
 * classification next to the result.
 * ==========================================================================*/
(function (root) {
  'use strict';
  var U = root.EC.units, X = root.EC.expr;

  function index(data) {
    var groups = {}, params = {}, relations = [];
    (data.groups || []).forEach(function (g) {
      groups[g.id] = g;
      (g.params || []).forEach(function (p) { params[g.id + '.' + p.id] = p; p.group = g.id; });
    });
    (data.relations || []).forEach(function (r) {
      r.fromParam = params[r.group + '.' + r.from] || null;
      r.toParam = params[r.group + '.' + r.to] || null;
      relations.push(r);
    });
    return { groups: groups, params: params, relations: relations, raw: data };
  }

  function relationsFrom(idx, groupId, fromId) {
    return idx.relations.filter(function (r) { return r.group === groupId && r.from === fromId; });
  }
  function relationsTo(idx, groupId, toId) {
    return idx.relations.filter(function (r) { return r.group === groupId && r.to === toId; });
  }

  /**
   * Apply a relation.
   * @param relation record
   * @param value    numeric input in `unit`
   * @param unit     unit the user typed
   * @param extras   {inputId: value} overrides for the relation's extra inputs
   * @param registry unit registry
   */
  function apply(relation, value, unit, extras, registry, lang) {
    var AR = lang === 'ar';
    var fromP = relation.fromParam, toP = relation.toParam;
    var inUnit = unit || (fromP && fromP.unit) || '';
    var baseValue = value;
    if (fromP && inUnit && fromP.unit && inUnit !== fromP.unit) {
      try { baseValue = registry.convert(value, inUnit, fromP.unit).value; }
      catch (e) { return { ok: false, error: 'Cannot read the input unit: ' + e.message }; }
    }

    if (relation.type === 'none') {
      return {
        ok: false, informational: true,
        error: 'There is no general conversion between these two parameters.',
        relation: relation
      };
    }

    if (relation.type === 'lookup') {
      var rows = relation.table || [];
      var hit = rows.filter(function (r) { return Math.abs(r[0] - baseValue) < 1e-9; })[0];
      if (!hit) {
        return {
          ok: false,
          error: 'No class in this table has ' + baseValue + ' ' + (fromP ? fromP.unit : '') +
            '. The table defines discrete classes only.',
          relation: relation
        };
      }
      return {
        ok: true, value: hit[1], unit: toP ? toP.unit : '',
        exactRow: true, relation: relation,
        steps: [{ label: AR ? 'قراءة من الجدول' : 'Table lookup', text: baseValue + ' → ' + hit[1] + ' ' + (toP ? toP.unit : '') }]
      };
    }

    /* formula relation */
    var scope = {};
    scope[relation.from] = baseValue;
    var consts = relation.consts || {};
    Object.keys(consts).forEach(function (k) { scope[k] = consts[k]; });
    (relation.inputs || []).forEach(function (inp) {
      var v = extras && extras[inp.id] !== undefined ? extras[inp.id] : inp.default;
      var num = typeof v === 'number' ? v : U.parseNumber(v);
      if (!isFinite(num)) throw new Error('Input ' + inp.id + ' is not a number');
      scope[inp.id] = num;
    });

    var parsed;
    try { parsed = X.parseEquation(relation.formula); }
    catch (e) { return { ok: false, error: 'Relation formula could not be parsed: ' + e.message }; }

    var result;
    try {
      var sym = X.solveSymbolic(parsed.lhs, parsed.rhs, relation.to);
      result = sym ? X.evalAst(sym.ast, scope) : X.evalAst(parsed.rhs, scope);
    } catch (e) {
      return { ok: false, error: 'Could not evaluate the relation: ' + e.message };
    }
    if (!isFinite(result)) return { ok: false, error: 'The relation produced a non-finite value.' };

    return {
      ok: true,
      value: result,
      unit: toP ? toP.unit : '',
      relation: relation,
      scope: scope,
      steps: [
        { label: AR ? 'العلاقة' : 'Relation', text: relation.formula },
        { label: AR ? 'التعويض' : 'Substitution', text: substitutionText(parsed, scope) },
        { label: AR ? 'الناتج' : 'Result', text: U.fmt(result, 8) + ' ' + (toP ? toP.unit : '') }
      ]
    };
  }

  function substitutionText(parsed, scope) {
    var names = Object.keys(scope);
    var s = X.toText(X.substitute(parsed.rhs, scope));
    return s;
  }

  /* Verdict text for the interface: never hide the classification. */
  function warningFor(relation, lang) {
    var en = {
      exact: 'Exact relationship: a mathematical identity, not an approximation.',
      code_dependent: 'Code-dependent relationship: it is defined by a standard, and another code may give a different value.',
      empirical: 'Empirical relationship: fitted to test data. Real scatter applies.',
      approximate: 'Approximate engineering simplification. Not a code requirement.',
      manufacturer: 'Manufacturer-specific value: valid only for the named product.',
      none: 'No valid general conversion exists.'
    };
    var ar = {
      exact: 'علاقة دقيقة: تطابق رياضي وليست تقريباً.',
      code_dependent: 'علاقة تعتمد على الكود: محددة بمواصفة، وقد يعطي كود آخر قيمة مختلفة.',
      empirical: 'علاقة تجريبية: ملائمة لبيانات اختبار، ويوجد تشتت واقعي.',
      approximate: 'تبسيط هندسي تقريبي، وليس نصاً من كود.',
      manufacturer: 'قيمة خاصة بالمنتج: صالحة للمنتج المذكور فقط.',
      none: 'لا توجد علاقة تحويل عامة صحيحة.'
    };
    return (lang === 'ar' ? ar : en)[relation.kind] || '';
  }

  var API = { index: index, relationsFrom: relationsFrom, relationsTo: relationsTo, apply: apply, warningFor: warningFor };
  root.EC = root.EC || {};
  root.EC.params = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
