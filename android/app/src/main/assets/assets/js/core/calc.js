/* ============================================================================
 * Engineering calculators.
 *
 * Every compute function receives SI base values (metres, newtons, pascals,
 * kelvin) and returns SI results tagged with a display unit. The UI converts
 * the user's input into SI and converts results back out, so a calculator can
 * mix kN, mm, MPa and GPa without any hidden unit assumptions.
 * ==========================================================================*/
(function (root) {
  'use strict';
  var U = root.EC.units;
  var g0 = 9.80665;

  function r(v, u) { return { v: v, u: u || '' }; }
  function warn(level, en, ar) { return { level: level, en: en, ar: ar }; }

  var C = {};

  /* ---------------- structural ---------------- */
  C.beam_ss = function (i) {
    var R = i.w * i.L / 2 + i.P / 2;
    var M = i.w * Math.pow(i.L, 2) / 8 + i.P * i.L / 4;
    var d = 5 * i.w * Math.pow(i.L, 4) / (384 * i.E * i.I) + i.P * Math.pow(i.L, 3) / (48 * i.E * i.I);
    return {
      results: { R: r(R, 'kN'), Mmax: r(M, 'kN·m'), Vmax: r(R, 'kN'), delta: r(d, 'mm'), ratio: r(d / i.L, '') },
      steps: [
        { en: 'Reaction R = wL/2 + P/2', ar: 'رد الفعل R = wL/2 + P/2' },
        { en: 'Mmax = wL²/8 + PL/4 at midspan', ar: 'أقصى عزم = wL²/8 + PL/4 في الوسط' },
        { en: 'δ = 5wL⁴/384EI + PL³/48EI', ar: 'الترخيم = 5wL⁴/384EI + PL³/48EI' }
      ]
    };
  };

  C.beam_cantilever = function (i) {
    var M = i.w * i.L * i.L / 2 + i.P * i.L;
    var V = i.w * i.L + i.P;
    var d = i.w * Math.pow(i.L, 4) / (8 * i.E * i.I) + i.P * Math.pow(i.L, 3) / (3 * i.E * i.I);
    return {
      results: { Mfix: r(M, 'kN·m'), Vfix: r(V, 'kN'), delta: r(d, 'mm'), ratio: r(d / i.L, '') },
      steps: [
        { en: 'M = wL²/2 + PL at the fixed end', ar: 'العزم عند التثبيت = wL²/2 + PL' },
        { en: 'δ = wL⁴/8EI + PL³/3EI at the free end', ar: 'ترخيم الطرف = wL⁴/8EI + PL³/3EI' }
      ]
    };
  };

  C.beam_point_offset = function (i) {
    var b = i.L - i.a;
    if (i.a <= 0 || b <= 0) return { error: { en: 'The load must sit inside the span.', ar: 'يجب أن يقع الحمل داخل البحر.' } };
    var R1 = i.P * b / i.L, R2 = i.P * i.a / i.L;
    return {
      results: { R1: r(R1, 'kN'), R2: r(R2, 'kN'), Mmax: r(i.P * i.a * b / i.L, 'kN·m'), x: r(i.a, 'm'), b: r(b, 'm') },
      steps: [
        { en: 'R₁ = Pb/L and R₂ = Pa/L', ar: 'R₁ = Pb/L و R₂ = Pa/L' },
        { en: 'Mmax = Pab/L under the load', ar: 'أقصى عزم = Pab/L تحت الحمل' }
      ]
    };
  };

  C.section_rect = function (i) {
    var A = i.b * i.h, I = i.b * Math.pow(i.h, 3) / 12;
    return {
      results: { A: r(A, 'mm^2'), I: r(I, 'mm^4'), Z: r(I / (i.h / 2), 'mm^3'), r: r(Math.sqrt(I / A), 'mm'), perimeter: r(2 * (i.b + i.h), 'mm') },
      steps: [{ en: 'I = bh³/12 about the centroidal axis parallel to b', ar: 'I = bh³/12 حول المحور المار بالمركز الموازي للعرض' }]
    };
  };

  C.section_circle = function (i) {
    var d = i.d, A = Math.PI * d * d / 4, I = Math.PI * Math.pow(d, 4) / 64;
    return {
      results: { A: r(A, 'mm^2'), I: r(I, 'mm^4'), J: r(Math.PI * Math.pow(d, 4) / 32, 'mm^4'), Z: r(I / (d / 2), 'mm^3'), r: r(Math.sqrt(I / A), 'mm') },
      steps: [{ en: 'I = πd⁴/64, J = πd⁴/32', ar: 'I = πd⁴/64 و J = πd⁴/32' }]
    };
  };

  C.section_hollow_rect = function (i) {
    if (i.bi >= i.b || i.hi >= i.h) return { error: { en: 'The inner dimensions must be smaller than the outer ones.', ar: 'يجب أن تكون الأبعاد الداخلية أصغر من الخارجية.' } };
    var A = i.b * i.h - i.bi * i.hi;
    var I = (i.b * Math.pow(i.h, 3) - i.bi * Math.pow(i.hi, 3)) / 12;
    return {
      results: { A: r(A, 'mm^2'), I: r(I, 'mm^4'), Z: r(I / (i.h / 2), 'mm^3'), r: r(Math.sqrt(I / A), 'mm') },
      steps: [{ en: 'I = (bh³ − bᵢhᵢ³)/12', ar: 'I = (bh³ − bᵢhᵢ³)/12' }]
    };
  };

  C.section_ishape = function (i) {
    var h = i.hw + 2 * i.tf;
    var A = 2 * i.bf * i.tf + i.hw * i.tw;
    var I = (i.bf * Math.pow(h, 3) - (i.bf - i.tw) * Math.pow(i.hw, 3)) / 12;
    return {
      results: { A: r(A, 'mm^2'), I: r(I, 'mm^4'), Z: r(I / (h / 2), 'mm^3'), r: r(Math.sqrt(I / A), 'mm'), h: r(h, 'mm') },
      steps: [{ en: 'Overall depth h = hw + 2tf; I by subtraction from the enclosing rectangle', ar: 'العمق الكلي = hw + 2tf؛ وعزم القصور بالطرح من المستطيل المحيط' }]
    };
  };

  C.section_tshape = function (i) {
    var A1 = i.bf * i.tf, A2 = i.hw * i.tw, A = A1 + A2;
    var y1 = i.hw + i.tf / 2, y2 = i.hw / 2;
    var y = (A1 * y1 + A2 * y2) / A;
    var I = (i.bf * Math.pow(i.tf, 3) / 12 + A1 * Math.pow(y1 - y, 2)) +
            (i.tw * Math.pow(i.hw, 3) / 12 + A2 * Math.pow(y2 - y, 2));
    var h = i.hw + i.tf;
    return {
      results: { A: r(A, 'mm^2'), y: r(y, 'mm'), I: r(I, 'mm^4'), Zbottom: r(I / y, 'mm^3'), Ztop: r(I / (h - y), 'mm^3') },
      steps: [{ en: 'Centroid from the bottom, then I by the parallel-axis theorem', ar: 'المركز من الأسفل ثم عزم القصور بنظرية المحاور المتوازية' }]
    };
  };

  C.bending_stress = function (i) {
    var s = i.M / i.Z;
    return {
      results: { sigma: r(s, 'MPa'), util: r(i.fallow ? s / i.fallow : NaN, '') },
      steps: [{ en: 'σ = M / Z', ar: 'σ = M / Z' }],
      warnings: i.fallow && s > i.fallow ? [warn('warn', 'The bending stress exceeds the allowable stress.', 'إجهاد الانحناء يتجاوز الإجهاد المسموح.')] : []
    };
  };

  C.shear_stress_rect = function (i) {
    var A = i.b * i.h;
    return {
      results: { tau_max: r(1.5 * i.V / A, 'MPa'), tau_avg: r(i.V / A, 'MPa') },
      steps: [{ en: 'τmax = 1.5 V/A for a rectangle', ar: 'أقصى قص = 1.5 V/A للمستطيل' }]
    };
  };

  C.euler_buckling = function (i) {
    var Le = i.K * i.L;
    var Pcr = Math.PI * Math.PI * i.E * i.I / (Le * Le);
    var rad = Math.sqrt(i.I / i.A);
    return {
      results: { Pcr: r(Pcr, 'kN'), r: r(rad, 'mm'), lambda: r(Le / rad, '') },
      steps: [{ en: 'Pcr = π²EI/(KL)², λ = KL/r', ar: 'Pcr = π²EI/(KL)² و λ = KL/r' }],
      warnings: [warn('info', 'Euler buckling applies to elastic, slender members. Check the slenderness against the code limit and include imperfections for design.',
        'انبعاج أويلر ينطبق على العناصر النحيفة المرنة. تحقق من النحافة مقابل حد الكود وأدخل العيوب في التصميم.')]
    };
  };

  /* ---------------- concrete ---------------- */
  C.rc_beam_flexure = function (i) {
    var d = i.h - i.cover;
    if (d <= 0) return { error: { en: 'Cover is larger than the depth.', ar: 'الغطاء أكبر من العمق.' } };
    var As = i.M / (i.fy * 0.9 * d);
    var fctm = 0.3 * Math.pow(i.fc * 1e-6, 2 / 3) * 1e6;   // MPa, EN 1992-1-1
    var Asmin = Math.max(0.26 * fctm / i.fy, 0.0013) * i.b * d;
    var rho = As / (i.b * d);
    var warnings = [];
    if (rho > 0.04) warnings.push(warn('warn', 'Reinforcement ratio above 4%: the section is too small for this moment. Increase the depth or the concrete class.',
      'نسبة التسليح تتجاوز 4%: المقطع صغير على هذا العزم. زد العمق أو درجة الخرسانة.'));
    warnings.push(warn('info', 'Singly reinforced approximation with a 0.9d lever arm. Verify the section with the governing code before use in construction.',
      'تقريب لمقطع مفرد التسليح بذراع عزم 0.9d. تحقق من المقطع بالكود الحاكم قبل الاستخدام في التنفيذ.'));
    return {
      results: { d: r(d, 'mm'), As: r(As, 'mm^2'), Asmin: r(Asmin, 'mm^2'), rho: r(rho, ''), governing: r(Math.max(As, Asmin), 'mm^2') },
      steps: [
        { en: 'd = h − cover', ar: 'd = h − الغطاء' },
        { en: 'As = M / (0.9 fy d)', ar: 'As = M / (0.9 fy d)' },
        { en: 'As,min = max(0.26 fctm/fy, 0.0013) b d  (EN 1992-1-1)', ar: 'الحد الأدنى = max(0.26 fctm/fy, 0.0013) b d (يوروكود 2)' }
      ],
      warnings: warnings
    };
  };

  C.rc_column_axial = function (i) {
    var Ag = i.b * i.h;
    var Pn = 0.85 * i.fc * (Ag - i.As) + i.fy * i.As;
    return {
      results: { Ag: r(Ag, 'mm^2'), Pn: r(Pn, 'kN'), Pnmax: r(0.8 * Pn, 'kN'), rho: r(i.As / Ag, '') },
      steps: [
        { en: 'Pn = 0.85 f\'c (Ag − As) + fy As', ar: 'Pn = 0.85 f\'c (Ag − As) + fy As' },
        { en: 'Pn,max = 0.80 Pn for a tied column (ACI)', ar: 'Pn,max = 0.80 Pn لعمود مربوط (ACI)' }
      ],
      warnings: [warn('info', 'Nominal concentric capacity only. Biaxial bending, slenderness and the strength-reduction factor are not included.',
        'مقاومة محورية اسمية فقط. لا يشمل الانحناء في الاتجاهين ولا النحافة ولا معامل تخفيض المقاومة.')]
    };
  };

  C.footing_pressure = function (i) {
    var A = i.B * i.L;
    // ex is the eccentricity along L (caused by My), ey along B (caused by Mx)
    var ex = i.My / i.P, ey = i.Mx / i.P;
    var qavg = i.P / A;
    var warnList = [];
    var qmax, qmin, contact = i.L, note = '';

    var kernX = i.L / 6, kernY = i.B / 6;
    if (Math.abs(ex) <= kernX + 1e-12 && Math.abs(ey) <= kernY + 1e-12) {
      // within the kern: the whole base is in compression and the elastic formula holds
      var qx = 6 * i.Mx / (i.L * i.B * i.B);      // varies across B
      var qy = 6 * i.My / (i.B * i.L * i.L);      // varies across L
      qmax = qavg + qx + qy;
      qmin = qavg - qx - qy;
    } else if (Math.abs(ey) <= 1e-12) {
      // uniaxial eccentricity along L outside the kern: contact length shortens, no tension
      var e = Math.abs(ex);
      contact = 3 * (i.L / 2 - e);
      if (contact <= 0) {
        qmax = Infinity; qmin = 0;
        warnList.push(warn('danger', 'The eccentricity exceeds half the footing length: the footing would overturn. No valid soil pressure exists.',
          'اللامركزية تتجاوز نصف طول الأساس: الأساس سينقلب. ولا يوجد ضغط تربة صالح.'));
      } else {
        qmax = 2 * i.P / (i.B * contact);
        qmin = 0;
        warnList.push(warn('warn', 'The load is outside the middle third: contact is lost over part of the base and the soil takes no tension. The peak pressure is computed on the reduced contact length ' + contact.toFixed(3) + ' m, not on the full length.',
          'الحمل خارج الثلث الأوسط: يُفقد التلامس على جزء من القاعدة ولا تتحمل التربة شدًا. تُحسب ذروة الضغط على طول التلامس المنخفض ' + contact.toFixed(3) + ' م، لا على الطول الكامل.'));
      }
    } else {
      // biaxial outside the kern: no closed-form exact solution in general
      var qx2 = 6 * i.Mx / (i.L * i.B * i.B);
      var qy2 = 6 * i.My / (i.B * i.L * i.L);
      qmax = qavg + qx2 + qy2;
      qmin = qavg - qx2 - qy2;
      contact = i.L;
      warnList.push(warn('warn', 'Biaxial eccentricity outside the middle third: the values shown are the elastic full-contact formula and therefore overstate the compressed area. A reduced-area analysis or a soil-structure model is required for design.',
        'لامركزية في الاتجاهين خارج الثلث الأوسط: القيم المعروضة من صيغة المرونة بكامل القاعدة، وهي تبالغ في مساحة التلامس. يلزم تحليل بمساحة منخفضة أو نموذج تربة-منشأ للتصميم.'));
    }

    if (qmin < -1e-9 && contact === i.L) {
      warnList.push(warn('warn', 'The minimum pressure is negative: part of the footing would lift off the soil.',
        'أدنى ضغط سالب: جزء من الأساس سينفصل عن التربة.'));
    }
    if (i.qall && qmax > i.qall) {
      warnList.push(warn('warn', 'The maximum pressure exceeds the allowable bearing pressure.',
        'أقصى ضغط يتجاوز ضغط التحمل المسموح.'));
    }

    return {
      results: {
        A: r(A, 'm^2'), ex: r(ex, 'm'), ey: r(ey, 'm'), contact: r(contact, 'm'),
        qavg: r(qavg, 'kPa'), qmax: r(qmax, 'kPa'), qmin: r(qmin, 'kPa'),
        util: r(i.qall ? qmax / i.qall : NaN, '')
      },
      steps: [
        { en: 'e = M/P about each axis; the middle third is L/6 and B/6', ar: 'e = M/P حول كل محور؛ والثلث الأوسط هو L/6 و B/6' },
        { en: 'Inside the kern: q = P/A ± 6Mx/(B L²) ± 6My/(L B²)', ar: 'داخل القلب: q = P/A ± 6Mx/(B L²) ± 6My/(L B²)' },
        { en: 'Outside the kern (uniaxial): contact length = 3(L/2 − e), qmax = 2P/(B · contact), qmin = 0', ar: 'خارج القلب (أحادي المحور): طول التلامس = 3(L/2 − e)، و qmax = 2P/(B × طول التلامس)، و qmin = 0' }
      ],
      warnings: warnList
    };
  };

  /* ---------------- construction quantities ---------------- */
  var CEMENT_BULK = 1440;   // kg/m³, loose bulk density of Portland cement (typical)

  C.concrete_volume = function (i) {
    var V = i.L * i.W * i.T;
    return {
      results: { V: r(V, 'm^3'), Vw: r(V * (1 + i.waste / 100), 'm^3'), area: r(i.L * i.W, 'm^2') },
      steps: [{ en: 'V = L × W × T', ar: 'الحجم = الطول × العرض × السماكة' }]
    };
  };

  C.concrete_mix = function (i) {
    var parts = i.c + i.s + i.a;
    if (parts <= 0) return { error: { en: 'The mix parts must be positive.', ar: 'أجزاء الخلطة يجب أن تكون موجبة.' } };
    var dry = i.V * i.dry;
    var cementVol = dry * i.c / parts;
    var cementMass = cementVol * CEMENT_BULK;
    return {
      results: {
        dryVolume: r(dry, 'm^3'), cementVol: r(cementVol, 'm^3'), cementMass: r(cementMass, 'kg'),
        bags: r(cementMass / 50, ''), sandVol: r(dry * i.s / parts, 'm^3'), aggVol: r(dry * i.a / parts, 'm^3'),
        water: r(cementMass * i.wc / 1000, 'L')
      },
      steps: [
        { en: 'Dry volume = wet volume × dry factor', ar: 'الحجم الجاف = الحجم الرطب × معامل الحجم الجاف' },
        { en: 'Each component volume = dry volume × parts / total parts', ar: 'حجم كل مكوّن = الحجم الجاف × أجزاؤه / مجموع الأجزاء' },
        { en: 'Cement mass = volume × 1440 kg/m³; water = cement mass × w/c', ar: 'كتلة الأسمنت = الحجم × 1440 كجم/م³؛ الماء = كتلة الأسمنت × نسبة الماء/الأسمنت' }
      ],
      warnings: [warn('info', 'Nominal volume batching with a dry-volume factor of about 1.54 and a cement bulk density of 1440 kg/m³. A designed mix to EN 206 gives a more reliable result.',
        'خلط حجمي اسمي بمعامل حجم جاف نحو 1.54 وكثافة أسمنت سائبة 1440 كجم/م³. الخلطة المصممة حسب EN 206 أدق.')]
    };
  };

  C.rebar_quantity = function (i) {
    var unit = Math.PI / 4 * i.d * i.d * 7850;   // kg/m
    var total = unit * i.len * i.n;
    return {
      results: { unitWeight: r(unit, 'kg/m'), total: r(total, 'kg'), totalWaste: r(total * (1 + i.waste / 100), 'kg'), totalLength: r(i.len * i.n, 'm') },
      steps: [{ en: 'Weight per metre = (πd²/4) × 7850 kg/m³', ar: 'الوزن لكل متر = (πd²/4) × 7850 كجم/م³' }]
    };
  };

  C.excavation = function (i) {
    var topL = i.L + 2 * i.slope * i.D, topW = i.W + 2 * i.slope * i.D;
    var A1 = i.L * i.W, A2 = topL * topW;
    // The top and bottom rectangles are not similar when L and W differ, so the
    // similar-section formula D/3(A1+A2+sqrt(A1A2)) is not exact here. The prismoidal
    // rule D/6(A1 + A2 + 4Am) is exact for a linear batter, which is what a uniform
    // slope produces, and Am is the section at mid-depth.
    var midL = i.L + i.slope * i.D, midW = i.W + i.slope * i.D;
    var Am = midL * midW;
    var V = i.D / 6 * (A1 + A2 + 4 * Am);
    var similar = i.D / 3 * (A1 + A2 + Math.sqrt(A1 * A2));
    return {
      results: { V: r(V, 'm^3'), topL: r(topL, 'm'), topW: r(topW, 'm'), A_top: r(A2, 'm^2'), A_mid: r(Am, 'm^2'), similar: r(similar, 'm^3') },
      steps: [
        { en: 'Am = (L + sD)(W + sD) at mid-depth', ar: 'Am = (L + sD)(W + sD) عند منتصف العمق' },
        { en: 'Prismoidal volume: V = D/6 (A1 + A2 + 4Am)', ar: 'حجم المنشور: V = D/6 (A1 + A2 + 4Am)' }
      ],
      warnings: [warn('info', 'Prismoidal volume for a level top, flat bottom and a uniform batter on all four sides. It is exact for that shape. The similar-section frustum value is shown beside it for comparison, and differs whenever the base is not square.',
        'حجم المنشور لسطح مستوٍ وقاع مستوٍ وميل منتظم من الجهات الأربع، وهو دقيق لهذا الشكل. وتُعرض قيمة الهرم الناقص للمقارنة، وتختلف كلما كانت القاعدة غير مربعة.')]
    };
  };

  C.masonry = function (i) {
    var moduleArea = (i.bl + i.joint) * (i.bh + i.joint);
    var area = i.L * i.H;
    var blocks = area / moduleArea;
    var wallVol = area * i.t;
    var blockVol = blocks * (i.bl * i.bh * i.t);
    var mortar = Math.max(0, wallVol - blockVol);
    return {
      results: {
        area: r(area, 'm^2'), blocks: r(blocks, ''), blocksWaste: r(blocks * (1 + i.waste / 100), ''),
        mortar: r(mortar, 'm^3')
      },
      steps: [
        { en: 'Blocks = wall area / (block + joint)²', ar: 'عدد البلوكات = مساحة الحائط / (البلوكة + اللحام)²' },
        { en: 'Mortar = wall volume − block volume', ar: 'المونة = حجم الحائط − حجم البلوكات' }
      ]
    };
  };

  C.plastering = function (i) {
    var wet = i.area * i.t;
    var dry = wet * 1.33;
    var total = i.c + i.s;
    var cementVol = dry * i.c / total;
    var cementMass = cementVol * CEMENT_BULK;
    var wasteF = 1 + i.waste / 100;
    return {
      results: {
        wet: r(wet, 'm^3'), dry: r(dry, 'm^3'), cementVol: r(cementVol * wasteF, 'm^3'),
        cementMass: r(cementMass * wasteF, 'kg'), bags: r(cementMass * wasteF / 50, ''), sandVol: r(dry * i.s / total * wasteF, 'm^3')
      },
      steps: [
        { en: 'Wet volume = area × thickness', ar: 'الحجم الرطب = المساحة × السماكة' },
        { en: 'Dry volume = wet volume × 1.33 (mortar bulking allowance)', ar: 'الحجم الجاف = الرطب × 1.33 (بدل انتفاخ المونة)' }
      ],
      warnings: [warn('info', 'The 1.33 dry factor and the wastage allowance are conventional site values, not code requirements.',
        'معامل 1.33 ونسبة الهالك قيم موقعية متعارف عليها وليست نصاً من كود.')]
    };
  };

  C.painting = function (i) {
    var litres = i.area * i.coats / i.coverage / 1000;   // m3
    return {
      results: { litres: r(litres, 'L'), litresWaste: r(litres * (1 + i.waste / 100), 'L') },
      steps: [{ en: 'Litres = area × coats / coverage', ar: 'اللترات = المساحة × عدد الأوجه / التغطية' }],
      warnings: [warn('info', 'Coverage depends on the product and the substrate; read the manufacturer\'s data sheet.',
        'التغطية تعتمد على المنتج والسطح؛ راجع نشرة بيانات المُصنّع.')]
    };
  };

  C.flooring = function (i) {
    var tileArea = i.tl * i.tw;
    var tiles = Math.ceil(i.area / tileArea);
    return {
      results: { tiles: r(tiles, ''), tilesWaste: r(Math.ceil(tiles * (1 + i.waste / 100)), ''), tileArea: r(tileArea, 'm^2') },
      steps: [{ en: 'Tiles = ceiling(area / tile area)', ar: 'عدد البلاطات = تقريب لأعلى (المساحة / مساحة البلاطة)' }]
    };
  };

  C.cost = function (i) {
    var direct = i.qty * i.rate;
    return {
      results: { direct: r(direct, ''), total: r(direct * (1 + i.markup / 100), ''), markupValue: r(direct * i.markup / 100, '') },
      steps: [{ en: 'Direct cost = quantity × rate; total = direct × (1 + markup)', ar: 'التكلفة المباشرة = الكمية × السعر؛ والكلية = المباشرة × (1 + الإضافة)' }]
    };
  };

  /* ---------------- geotechnical ---------------- */
  /* Bearing capacity: four named methods, each with its own factors. The method the
     engineer selects is the method that is reported - never one labelled as another. */
  var BEARING_METHODS = {
    terzaghi: {
      name: { en: 'Terzaghi (1943)', ar: 'تيرزاجي (1943)' },
      note: { en: 'Terzaghi closed-form factors; his original N-gamma was graphical, the 1.8(Nq-1)tan(phi) form is used here.',
              ar: 'معاملات تيرزاجي بالصيغة المغلقة؛ معامله N-gamma الأصلي بياني، وتُستخدم هنا الصيغة 1.8(Nq-1)tan(phi).' }
    },
    meyerhof: {
      name: { en: 'Meyerhof (1963)', ar: 'مايرهوف (1963)' },
      note: { en: 'N-gamma = (Nq-1) tan(1.4 phi).', ar: 'N-gamma = (Nq-1) tan(1.4 phi).' }
    },
    vesic: {
      name: { en: 'Vesic (1973)', ar: 'فيسيتش (1973)' },
      note: { en: 'N-gamma = 2 (Nq + 1) tan(phi).', ar: 'N-gamma = 2 (Nq + 1) tan(phi).' }
    },
    hansen: {
      name: { en: 'Hansen (1970)', ar: 'هانسن (1970)' },
      note: { en: 'N-gamma = 1.5 (Nq - 1) tan(phi).', ar: 'N-gamma = 1.5 (Nq - 1) tan(phi).' }
    }
  };

  function bearingFactors(method, phi) {
    var tanp = Math.tan(phi), sinp = Math.sin(phi);
    var Nq, Nc, Ng;
    if (method === 'terzaghi') {
      var a = Math.exp((0.75 * Math.PI - phi / 2) * tanp);
      Nq = a * a / (2 * Math.pow(Math.cos(Math.PI / 4 + phi / 2), 2));
      Nc = Math.abs(tanp) < 1e-9 ? 5.7 : (Nq - 1) / tanp;
      Ng = Math.abs(tanp) < 1e-9 ? 0 : 1.8 * (Nq - 1) * tanp;
    } else {
      Nq = Math.exp(Math.PI * tanp) * Math.pow(Math.tan(Math.PI / 4 + phi / 2), 2);
      Nc = Math.abs(tanp) < 1e-9 ? 5.7 : (Nq - 1) / tanp;
      if (method === 'meyerhof') Ng = Math.abs(tanp) < 1e-9 ? 0 : (Nq - 1) * Math.tan(1.4 * phi);
      else if (method === 'vesic') Ng = Math.abs(tanp) < 1e-9 ? 0 : 2 * (Nq + 1) * tanp;
      else Ng = Math.abs(tanp) < 1e-9 ? 0 : 1.5 * (Nq - 1) * tanp;
    }
    return { Nq: Nq, Nc: Nc, Ng: Ng, sinp: sinp, tanp: tanp };
  }

  /* Shape factors as published for each method; strip footing returns 1 for all three. */
  function bearingShape(method, phi, ratio) {
    var f = bearingFactors(method, phi);
    if (ratio <= 0) return { sc: 1, sq: 1, sg: 1 };
    if (method === 'terzaghi') return { sc: 1, sq: 1, sg: 1 }; // Terzaghi uses 1.3 / 0.4 form factors instead
    if (method === 'meyerhof') {
      var k = Math.pow(Math.tan(Math.PI / 4 + phi / 2), 2);
      return { sc: 1 + 0.2 * ratio * k, sq: 1 + 0.1 * ratio * k, sg: 1 + 0.1 * ratio * k };
    }
    if (method === 'vesic') {
      return { sc: 1 + (f.Nq / f.Nc) * ratio, sq: 1 + ratio * f.tanp, sg: 1 - 0.4 * ratio };
    }
    return { sc: 1 + (f.Nq / f.Nc) * ratio, sq: 1 + ratio * f.sinp, sg: 1 - 0.4 * ratio };
  }

  /* Per-calculator input validation. Each rule names the field and says, in both
     languages, what is wrong with it - never one generic message for everything. */
  var RULES = {
    bearing_capacity: [
      { f: 'B', test: function (v) { return v > 0; }, en: 'Footing width must be greater than zero.', ar: 'عرض الأساس يجب أن يكون أكبر من صفر.' },
      { f: 'D', test: function (v) { return v >= 0; }, en: 'Embedment depth cannot be negative.', ar: 'عمق التأسيس لا يمكن أن يكون سالبًا.' },
      { f: 'phi', test: function (v) { return v >= 0 && v <= Math.PI / 4; }, en: 'Friction angle must be between 0 and 45 degrees for these factors.', ar: 'زاوية الاحتكاك يجب أن تكون بين 0 و45 درجة لهذه المعاملات.' },
      { f: 'c', test: function (v) { return v >= 0; }, en: 'Cohesion cannot be negative.', ar: 'التماسك لا يمكن أن يكون سالبًا.' },
      { f: 'gamma', test: function (v) { return v > 0; }, en: 'Unit weight must be greater than zero.', ar: 'الوزن النوعي يجب أن يكون أكبر من صفر.' },
      { f: 'FS', test: function (v) { return v > 1; }, en: 'Factor of safety must be greater than 1.', ar: 'معامل الأمان يجب أن يكون أكبر من 1.' }
    ],
    footing_pressure: [
      { f: 'P', test: function (v) { return v > 0; }, en: 'The axial load must be greater than zero; a zero load leaves the pressure undefined.', ar: 'الحمل المحوري يجب أن يكون أكبر من صفر؛ فالحمل الصفري يترك الضغط غير معرّف.' },
      { f: 'B', test: function (v) { return v > 0; }, en: 'Footing width must be greater than zero.', ar: 'عرض الأساس يجب أن يكون أكبر من صفر.' },
      { f: 'L', test: function (v) { return v > 0; }, en: 'Footing length must be greater than zero.', ar: 'طول الأساس يجب أن يكون أكبر من صفر.' }
    ],
    rc_beam_flexure: [
      { f: 'b', test: function (v) { return v > 0; }, en: 'Section width must be greater than zero.', ar: 'عرض المقطع يجب أن يكون أكبر من صفر.' },
      { f: 'h', test: function (v) { return v > 0; }, en: 'Section depth must be greater than zero.', ar: 'عمق المقطع يجب أن يكون أكبر من صفر.' },
      { f: 'cover', test: function (v) { return v >= 0; }, en: 'Cover cannot be negative.', ar: 'الغطاء لا يمكن أن يكون سالبًا.' },
      { f: 'fc', test: function (v) { return v > 0; }, en: 'Concrete strength must be greater than zero.', ar: 'مقاومة الخرسانة يجب أن تكون أكبر من صفر.' },
      { f: 'fy', test: function (v) { return v > 0; }, en: 'Steel yield strength must be greater than zero.', ar: 'إجهاد خضوع الحديد يجب أن يكون أكبر من صفر.' }
    ],
    pump_power: [
      { f: 'eta', test: function (v) { return v > 0 && v <= 1; }, en: 'Efficiency must be above 0 and at most 1.', ar: 'الكفاءة يجب أن تكون أكبر من 0 ولا تتجاوز 1.' },
      { f: 'Q', test: function (v) { return v > 0; }, en: 'Flow must be greater than zero.', ar: 'التصرف يجب أن يكون أكبر من صفر.' }
    ],
    pipe_flow: [
      { f: 'D', test: function (v) { return v > 0; }, en: 'Pipe diameter must be greater than zero.', ar: 'قطر الماسورة يجب أن يكون أكبر من صفر.' }
    ],
    three_phase: [
      { f: 'pf', test: function (v) { return v > 0 && v <= 1; }, en: 'Power factor must be above 0 and at most 1.', ar: 'معامل القدرة يجب أن يكون أكبر من 0 ولا يتجاوز 1.' }
    ],
    ohms_law: [
      { f: 'R', test: function (v) { return v === null || v !== 0; }, en: 'Resistance cannot be zero when it is the known quantity.', ar: 'المقاومة لا يمكن أن تكون صفرًا عندما تكون هي المعلومة.' }
    ],
    concrete_mix: [
      { f: 'V', test: function (v) { return v > 0; }, en: 'Volume must be greater than zero.', ar: 'الحجم يجب أن يكون أكبر من صفر.' },
      { f: 'wc', test: function (v) { return v > 0 && v < 1; }, en: 'Water/cement ratio must be between 0 and 1.', ar: 'نسبة الماء إلى الأسمنت يجب أن تكون بين 0 و1.' }
    ],
    open_channel: [
      { f: 'b', test: function (v) { return v > 0; }, en: 'Channel width must be greater than zero.', ar: 'عرض القناة يجب أن يكون أكبر من صفر.' },
      { f: 'n', test: function (v) { return v > 0; }, en: 'Manning roughness must be greater than zero.', ar: 'خشونة مانينغ يجب أن تكون أكبر من صفر.' }
    ]
  };

  function validate(id, inputs) {
    var list = RULES[id] || [];
    for (var i = 0; i < list.length; i++) {
      var r = list[i];
      var v = inputs[r.f];
      if (v === undefined || v === null || v === '') continue;
      if (typeof v !== 'number' || !isFinite(v)) continue;   // parsing errors are reported earlier
      if (!r.test(v)) return { field: r.f, en: r.en, ar: r.ar };
    }
    return null;
  }

  C.bearing_capacity = function (i) {
    var phi = i.phi, method = i.method || 'vesic';
    var f = bearingFactors(method, phi);
    var shape = i.shape || 'strip';
    var ratio = shape === 'strip' ? 0 : 1;              // B/L = 1 for square and circle
    var sf = bearingShape(method, phi, ratio);
    var gw = 9810;                                       // unit weight of water, N/m3 (the engine works in SI)
    var dw = (i.dw === undefined || i.dw === null || i.dw === '') ? 1e9 : i.dw;

    // effective unit weights with the water table at depth dw
    var gammaAbove = i.gamma, gammaBase = i.gamma;
    if (dw <= 0) { gammaAbove = i.gamma - gw; }
    else if (dw < i.D) { gammaAbove = (i.gamma * dw + (i.gamma - gw) * (i.D - dw)) / i.D; }
    if (dw <= i.D) gammaBase = i.gamma - gw;
    else if (dw < i.D + i.B) gammaBase = (i.gamma - gw) + (dw - i.D) / i.B * gw;
    else gammaBase = i.gamma;

    var q = gammaAbove * i.D;
    var qu;
    if (method === 'terzaghi' && shape !== 'strip') {
      // Terzaghi's original form factors: 1.3 c Nc and 0.4 gamma B N-gamma for square and circle
      qu = 1.3 * i.c * f.Nc + q * f.Nq + 0.4 * gammaBase * i.B * f.Ng;
    } else {
      qu = i.c * f.Nc * sf.sc + q * f.Nq * sf.sq + 0.5 * gammaBase * i.B * f.Ng * sf.sg;
    }

    var mname = BEARING_METHODS[method] || BEARING_METHODS.vesic;
    var warnList = [
      warn('info', 'Method: ' + mname.name.en + '. ' + mname.note.en + ' Factors belong to that method only; do not mix them with another method or with a code-specific partial-factor format.',
        'الطريقة: ' + mname.name.ar + '. ' + mname.note.ar + ' هذه المعاملات خاصة بهذه الطريقة، ولا تُخلط مع طريقة أخرى أو مع صيغة المعاملات الجزئية في الكود.'),
      warn('info', 'Shape factors are applied for square and circular footings; depth and inclination factors are not applied, so D enters only through the surcharge q = gamma D. Groundwater is handled with effective unit weights.',
        'تُطبق معاملات الشكل للأساسات المربعة والدائرية، ولا تُطبق معاملات العمق والميل، لذا يدخل العمق عبر الحمل المسلط q = gamma D فقط. ويُعالج الماء الأرضي بالأوزان النوعية الفعالة.')
    ];
    if (method === 'terzaghi' && shape !== 'strip') {
      warnList.push(warn('info', 'Terzaghi gives shape through the 1.3 and 0.4 form factors rather than s-factors, which is what is applied here.',
        'يعبّر تيرزاجي عن الشكل بمعاملي الشكل 1.3 و0.4 بدل معاملات s، وهو ما يُطبق هنا.'));
    }
    if (phi > Math.PI / 4) {
      warnList.push(warn('warn', 'Friction angle above 45 degrees is outside the range these factors are tabulated for.',
        'زاوية احتكاك أكبر من 45 درجة خارج المدى الذي جُدولت له هذه المعاملات.'));
    }

    return {
      results: {
        Nc: r(f.Nc, ''), Nq: r(f.Nq, ''), Ngamma: r(f.Ng, ''),
        sc: r(sf.sc, ''), sq: r(sf.sq, ''), sg: r(sf.sg, ''),
        qu: r(qu, 'kPa'), qa: r(qu / i.FS, 'kPa')
      },
      steps: [
        { en: 'Method: ' + mname.name.en, ar: 'الطريقة: ' + mname.name.ar },
        { en: 'Nq and Nc per the selected method; N-gamma = ' + (method === 'terzaghi' ? '1.8(Nq-1)tan(phi)' : method === 'meyerhof' ? '(Nq-1)tan(1.4 phi)' : method === 'vesic' ? '2(Nq+1)tan(phi)' : '1.5(Nq-1)tan(phi)'),
          ar: 'Nq و Nc حسب الطريقة المختارة؛ و N-gamma = ' + (method === 'terzaghi' ? '1.8(Nq-1)tan(phi)' : method === 'meyerhof' ? '(Nq-1)tan(1.4 phi)' : method === 'vesic' ? '2(Nq+1)tan(phi)' : '1.5(Nq-1)tan(phi)') },
        { en: 'qu = c Nc sc + q Nq sq + 0.5 gamma B N-gamma s-gamma, q = gamma D', ar: 'qu = c Nc sc + q Nq sq + 0.5 gamma B N-gamma s-gamma، و q = gamma D' },
        { en: 'qa = qu / FS', ar: 'qa = qu / FS' }
      ],
      warnings: warnList
    };
  };

  C.settlement_elastic = function (i) {
    var s = i.q * i.B * (1 - i.nu * i.nu) * i.If / i.Es;
    return {
      results: { s: r(s, 'mm') },
      steps: [{ en: 's = qB(1 − ν²)If / Es', ar: 's = qB(1 − ν²)If / Es' }],
      warnings: [warn('info', 'Elastic half-space solution. It ignores layering, creep and consolidation, which usually dominate in clays.',
        'حل نصف الفراغ المرن. يتجاهل التطبق والزحف والتصلد وهي غالباً الأهم في الطين.')]
    };
  };

  C.earth_pressure = function (i) {
    var s = Math.sin(i.phi);
    var Ka = (1 - s) / (1 + s), Kp = (1 + s) / (1 - s);
    var Psoil = 0.5 * Ka * i.gamma * i.H * i.H;
    var Psur = Ka * i.q * i.H;
    var Pa = Psoil + Psur;
    var y = (Psoil * i.H / 3 + Psur * i.H / 2) / Pa;
    return {
      results: { Ka: r(Ka, ''), Kp: r(Kp, ''), Pa: r(Pa, 'kN/m'), y: r(y, 'm'), Mo: r(Pa * y, 'kN·m/m') },
      steps: [
        { en: 'Ka = (1 − sinφ)/(1 + sinφ)', ar: 'Ka = (1 − sinφ)/(1 + sinφ)' },
        { en: 'Pa = ½KaγH² + Ka q H', ar: 'Pa = ½KaγH² + Ka q H' }
      ],
      warnings: [warn('info', 'Rankine theory: dry cohesionless backfill, no wall friction, no water pressure. Add hydrostatic pressure separately if the water table is above the base.',
        'نظرية رانكين: ردم جاف غير متماسك وبدون احتكاك حائط. أضف ضغط الماء منفصلاً إن كان منسوب المياه أعلى القاعدة.')]
    };
  };

  C.consolidation = function (i) {
    if (i.p0 <= 0) return { error: { en: 'Initial effective stress must be positive.', ar: 'الإجهاد الفعّال الابتدائي يجب أن يكون موجباً.' } };
    var s = i.Cc * i.H / (1 + i.e0) * Math.log10((i.p0 + i.dp) / i.p0);
    return {
      results: { s: r(s, 'mm') },
      steps: [{ en: 's = Cc H/(1+e₀) log₁₀((p₀+Δp)/p₀)', ar: 's = Cc H/(1+e₀) log₁₀((p₀+Δp)/p₀)' }],
      warnings: [warn('info', 'Normally consolidated clay only. Overconsolidated soils need the recompression index below the preconsolidation pressure.',
        'للطين المطبّع طبيعياً فقط. التربة زائدة التطبيع تحتاج مؤشر إعادة الانضغاط تحت ضغط ما قبل التطبيع.')]
    };
  };

  /* ---------------- hydraulics ---------------- */
  C.pipe_flow = function (i) {
    var A = Math.PI * i.D * i.D / 4;
    var Q = A * i.V;
    return {
      results: { A: r(A, 'm^2'), Q: r(Q, 'm^3/s'), Q_ls: r(Q, 'L/s') },
      steps: [{ en: 'Q = A V with A = πD²/4', ar: 'Q = A V مع A = πD²/4' }]
    };
  };

  function colebrook(k, D, Re) {
    if (Re < 1) return null;
    if (Re < 2000) return 64 / Re;               // laminar
    var f = 0.02;
    for (var n = 0; n < 60; n++) {
      var rhs = -2 * Math.log10(k / (3.7 * D) + 2.51 / (Re * Math.sqrt(f)));
      var nf = 1 / (rhs * rhs);
      if (!isFinite(nf)) break;
      if (Math.abs(nf - f) < 1e-12) { f = nf; break; }
      f = nf;
    }
    return f;
  }

  C.head_loss = function (i) {
    var A = Math.PI * i.D * i.D / 4;
    var V = i.Q / A;
    var Re = V * i.D / i.nu;
    var f = colebrook(i.k, i.D, Re);
    if (f === null) return { error: { en: 'Reynolds number is not physical for this input.', ar: 'رقم رينولدز غير منطقي لهذه المدخلات.' } };
    var hf = f * (i.L / i.D) * (V * V / (2 * g0));
    return {
      results: { V: r(V, 'm/s'), Re: r(Re, ''), f: r(f, ''), hf: r(hf, 'm'), gradient: r(hf / i.L, '') },
      steps: [
        { en: 'V = Q/A, Re = VD/ν', ar: 'V = Q/A و Re = VD/ν' },
        { en: 'Colebrook–White solved iteratively for f', ar: 'كولبروك-وايت تُحل تكرارياً لإيجاد f' },
        { en: 'hf = f (L/D) V²/2g', ar: 'hf = f (L/D) V²/2g' }
      ],
      warnings: Re < 4000 ? [warn('warn', 'Reynolds number is in or near the transitional range, where the friction factor is uncertain.',
        'رقم رينولدز في المدى الانتقالي أو قريباً منه حيث معامل الاحتكاك غير مؤكد.')] : []
    };
  };

  C.pump_power = function (i) {
    var Phyd = i.rho * g0 * i.Q * i.H;
    return {
      results: { P: r(Phyd / i.eta, 'kW'), Phyd: r(Phyd, 'kW') },
      steps: [{ en: 'P = ρgQH/η', ar: 'P = ρgQH/η' }]
    };
  };

  C.open_channel = function (i) {
    var A, P, T;
    if (i.shape === 'trap') {
      A = i.y * (i.b + i.z * i.y);
      P = i.b + 2 * i.y * Math.sqrt(1 + i.z * i.z);
      T = i.b + 2 * i.z * i.y;
    } else {
      A = i.b * i.y;
      P = i.b + 2 * i.y;
      T = i.b;
    }
    var Rh = A / P;
    var V = (1 / i.n) * Math.pow(Rh, 2 / 3) * Math.pow(i.S, 0.5);
    var Q = A * V;
    var Fr = V / Math.sqrt(g0 * (A / T));
    var regime = Fr < 1 ? { en: 'Subcritical', ar: 'تحت الحرج' } : Fr > 1 ? { en: 'Supercritical', ar: 'فوق الحرج' } : { en: 'Critical', ar: 'حرج' };
    return {
      results: { A: r(A, 'm^2'), P: r(P, 'm'), R: r(Rh, 'm'), V: r(V, 'm/s'), Q: r(Q, 'm^3/s'), Fr: r(Fr, ''), regime: { text: regime } },
      steps: [
        { en: 'A and P from the section geometry', ar: 'المساحة والمحيط من هندسة المقطع' },
        { en: 'V = (1/n) R^(2/3) S^(1/2)  (SI)', ar: 'V = (1/n) R^(2/3) S^(1/2) (النظام الدولي)' },
        { en: 'Fr = V/√(g A/T)', ar: 'Fr = V/√(g A/T)' }
      ]
    };
  };

  C.orifice = function (i) {
    var A = Math.PI * i.d * i.d / 4;
    var Vi = Math.sqrt(2 * g0 * i.H);
    return {
      results: { A: r(A, 'm^2'), Q: r(i.Cd * A * Vi, 'm^3/s'), V: r(Vi, 'm/s') },
      steps: [{ en: 'Q = Cd A √(2gH)', ar: 'Q = Cd A √(2gH)' }]
    };
  };

  /* ---------------- mechanical ---------------- */
  C.torque_power = function (i) {
    var omega = 2 * Math.PI * i.N;
    return {
      results: { P: r(omega * i.T, 'kW'), omega: r(omega, 'rad/s') },
      steps: [{ en: 'P = ωT with ω = 2πN', ar: 'P = ωT مع ω = 2πN' }]
    };
  };

  C.heat_conduction = function (i) {
    var Rth = i.L / (i.k * i.A);
    var q = i.dT / Rth;
    return {
      results: { q: r(q, 'W'), R: r(Rth, 'K/W'), flux: r(q / i.A, 'W/m^2') },
      steps: [{ en: 'R = L/(kA); q = ΔT/R', ar: 'R = L/(kA) و q = ΔT/R' }]
    };
  };

  /* ---------------- electrical ---------------- */
  C.ohms_law = function (i) {
    var V = i.V, I = i.I, R = i.R;
    var have = [V, I, R].filter(function (x) { return x !== null && x !== undefined && x !== '' && isFinite(x); }).length;
    if (have < 2) return { error: { en: 'Enter two of voltage, current and resistance.', ar: 'أدخل قيمتين من الجهد والتيار والمقاومة.' } };
    if (V === null || V === '' || !isFinite(V)) V = I * R;
    else if (I === null || I === '' || !isFinite(I)) I = V / R;
    else R = V / I;
    return {
      results: { V: r(V, 'V'), I: r(I, 'A'), R: r(R, 'Ω'), P: r(V * I, 'W') },
      steps: [{ en: 'V = IR, P = VI', ar: 'V = IR و P = VI' }]
    };
  };

  C.voltage_drop = function (i) {
    var R = 2 * i.rho * i.L / i.A;
    var Vd = i.I * R;
    var pct = Vd / i.V * 100;
    return {
      results: {
        R: r(R, 'Ω'), Vd: r(Vd, 'V'), pct: r(pct, ''),
        verdict: { text: pct <= 3 ? { en: 'Within a typical 3% design limit', ar: 'داخل حد تصميمي نموذجي 3%' }
          : pct <= 5 ? { en: 'Between 3% and 5%: check the project limit', ar: 'بين 3% و5%: راجع حد المشروع' }
            : { en: 'Above 5%: increase the conductor size', ar: 'أعلى من 5%: زد مقطع الموصل' } }
      },
      steps: [{ en: 'R = 2ρL/A (go and return), Vd = IR, % = Vd/V × 100', ar: 'R = 2ρL/A (ذهاب وعودة) و Vd = IR والنسبة = Vd/V × 100' }],
      warnings: [warn('info', 'The 3–5% band is a common design practice, not a universal rule; the project standard governs.',
        'نطاق 3–5% ممارسة تصميمية شائعة وليس قاعدة عامة؛ المعيار الحاكم هو معيار المشروع.')]
    };
  };

  C.three_phase = function (i) {
    var S = Math.sqrt(3) * i.V * i.I;
    var P = S * i.pf;
    var Q = S * Math.sqrt(Math.max(0, 1 - i.pf * i.pf));
    return {
      results: { S: r(S, 'kVA'), P: r(P, 'kW'), Q: r(Q, 'kvar') },
      steps: [{ en: 'S = √3 V I; P = S cosφ; Q = S sinφ', ar: 'S = √3 V I و P = S cosφ و Q = S sinφ' }]
    };
  };

  /* ---------------- mathematics ---------------- */
  C.quadratic = function (i) {
    if (i.a === 0) return { error: { en: 'a cannot be zero for a quadratic equation.', ar: 'لا يمكن أن تكون a صفراً في معادلة تربيعية.' } };
    var D = i.b * i.b - 4 * i.a * i.c;
    if (D < 0) {
      return {
        results: { D: r(D, ''), x1: { text: { en: 'No real root', ar: 'لا يوجد جذر حقيقي' } }, x2: { text: { en: 'No real root', ar: 'لا يوجد جذر حقيقي' } }, nature: { text: { en: 'Complex conjugate roots', ar: 'جذران مركبان مترافقان' } } },
        steps: [{ en: 'D = b² − 4ac < 0', ar: 'المميز = b² − 4ac < 0' }]
      };
    }
    var sq = Math.sqrt(D);
    return {
      results: {
        D: r(D, ''), x1: r((-i.b + sq) / (2 * i.a), ''), x2: r((-i.b - sq) / (2 * i.a), ''),
        nature: { text: D === 0 ? { en: 'One repeated real root', ar: 'جذر حقيقي مكرر' } : { en: 'Two distinct real roots', ar: 'جذران حقيقيان مختلفان' } }
      },
      steps: [{ en: 'x = (−b ± √(b² − 4ac)) / 2a', ar: 'x = (−b ± √(b² − 4ac)) / 2a' }]
    };
  };

  root.EC = root.EC || {};
  root.EC.calc = { compute: C, colebrook: colebrook, validate: validate, rules: RULES };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.EC.calc;
})(typeof window !== 'undefined' ? window : globalThis);
