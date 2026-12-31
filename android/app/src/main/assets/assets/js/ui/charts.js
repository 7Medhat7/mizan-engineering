/* Small hand-rolled SVG charts. No chart library: every value drawn here comes
   straight from the data files or the user's own history. */
(function (root) {
  'use strict';

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }

  function area(points, labels, opts) {
    opts = opts || {};
    var W = 640, H = 210, padL = 34, padR = 8, padT = 12, padB = 24;
    var max = Math.max.apply(null, points.concat([1]));
    var n = points.length;
    var stepX = (W - padL - padR) / Math.max(1, n - 1);
    var y = function (v) { return padT + (H - padT - padB) * (1 - v / (max * 1.15)); };
    var path = '', areaPath = '';
    points.forEach(function (v, i) {
      var x = padL + stepX * i;
      path += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y(v).toFixed(1) + ' ';
    });
    areaPath = path + 'L' + (padL + stepX * (n - 1)).toFixed(1) + ' ' + (H - padB) + ' L' + padL + ' ' + (H - padB) + ' Z';
    var grid = '';
    for (var g = 0; g <= 3; g++) {
      var gy = padT + (H - padT - padB) * g / 3;
      grid += '<line class="grid-line" x1="' + padL + '" y1="' + gy.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + gy.toFixed(1) + '"/>';
      grid += '<text x="' + (padL - 6) + '" y="' + (gy + 3).toFixed(1) + '" text-anchor="end">' + Math.round(max * 1.15 * (1 - g / 3)) + '</text>';
    }
    var xlabels = '';
    labels.forEach(function (l, i) {
      if (n > 8 && i % 2) return;
      xlabels += '<text x="' + (padL + stepX * i).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="middle">' + esc(l) + '</text>';
    });
    var dots = points.map(function (v, i) {
      return '<circle cx="' + (padL + stepX * i).toFixed(1) + '" cy="' + y(v).toFixed(1) + '" r="2.6" fill="#3B82F6"/>';
    }).join('');
    return '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(opts.label || 'activity chart') + '" preserveAspectRatio="none">' +
      '<defs><linearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="#3B82F6" stop-opacity=".45"/><stop offset="100%" stop-color="#3B82F6" stop-opacity="0"/></linearGradient></defs>' +
      grid + '<path d="' + areaPath + '" fill="url(#areaFill)"/>' +
      '<path d="' + path + '" fill="none" stroke="#3B82F6" stroke-width="2" stroke-linejoin="round"/>' +
      dots + xlabels + '</svg>';
  }

  function groupedBars(labels, series, opts) {
    opts = opts || {};
    var W = 640, H = 220, padL = 30, padR = 8, padT = 12, padB = 30;
    var max = 1;
    series.forEach(function (s) { s.values.forEach(function (v) { max = Math.max(max, v); }); });
    var groups = labels.length;
    var gw = (W - padL - padR) / groups;
    var bw = Math.min(16, (gw - 10) / series.length);
    var y = function (v) { return padT + (H - padT - padB) * (1 - v / (max * 1.15)); };
    var bars = '';
    labels.forEach(function (lab, i) {
      var cx = padL + gw * i + gw / 2;
      series.forEach(function (s, j) {
        var v = s.values[i] || 0;
        var x = cx - (series.length * bw) / 2 + j * bw;
        bars += '<rect x="' + x.toFixed(1) + '" y="' + y(v).toFixed(1) + '" width="' + (bw - 2).toFixed(1) + '" height="' + Math.max(0, (H - padB - y(v))).toFixed(1) + '" rx="2.5" fill="' + s.color + '"><title>' + esc(lab) + ': ' + v + '</title></rect>';
      });
      bars += '<text x="' + cx.toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle">' + esc(lab) + '</text>';
    });
    var grid = '';
    for (var g = 0; g <= 3; g++) {
      var gy = padT + (H - padT - padB) * g / 3;
      grid += '<line class="grid-line" x1="' + padL + '" y1="' + gy.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + gy.toFixed(1) + '"/>';
      grid += '<text x="' + (padL - 6) + '" y="' + (gy + 3).toFixed(1) + '" text-anchor="end">' + Math.round(max * 1.15 * (1 - g / 3)) + '</text>';
    }
    return '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(opts.label || 'bar chart') + '">' + grid + bars + '</svg>';
  }

  function stackedBars(labels, series, opts) {
    opts = opts || {};
    var W = 640, H = 220, padL = 30, padR = 8, padT = 12, padB = 30;
    var totals = labels.map(function (_, i) {
      return series.reduce(function (sum, s) { return sum + (s.values[i] || 0); }, 0);
    });
    var max = Math.max.apply(null, totals.concat([1]));
    var gw = (W - padL - padR) / labels.length;
    var bw = Math.min(34, gw - 12);
    var y = function (v) { return padT + (H - padT - padB) * (1 - v / (max * 1.15)); };
    var bars = '';
    labels.forEach(function (lab, i) {
      var cx = padL + gw * i + gw / 2, acc = 0;
      series.forEach(function (s) {
        var v = s.values[i] || 0;
        var y0 = y(acc), y1 = y(acc + v);
        if (v > 0) bars += '<rect x="' + (cx - bw / 2).toFixed(1) + '" y="' + y1.toFixed(1) + '" width="' + bw + '" height="' + Math.max(1, y0 - y1).toFixed(1) + '" rx="2" fill="' + s.color + '"><title>' + esc(lab) + ' — ' + esc(s.label || '') + ': ' + v + '</title></rect>';
        acc += v;
      });
      bars += '<text x="' + cx.toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle">' + esc(lab) + '</text>';
    });
    var grid = '';
    for (var g = 0; g <= 3; g++) {
      var gy = padT + (H - padT - padB) * g / 3;
      grid += '<line class="grid-line" x1="' + padL + '" y1="' + gy.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + gy.toFixed(1) + '"/>';
      grid += '<text x="' + (padL - 6) + '" y="' + (gy + 3).toFixed(1) + '" text-anchor="end">' + Math.round(max * 1.15 * (1 - g / 3)) + '</text>';
    }
    return '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(opts.label || 'stacked bar chart') + '">' + grid + bars + '</svg>';
  }

  function donut(segments, centerValue, centerLabel) {
    var size = 190, r = 70, cx = size / 2, cy = size / 2, thick = 20;
    var total = segments.reduce(function (s, x) { return s + x.value; }, 0) || 1;
    var a0 = -Math.PI / 2, paths = '';
    segments.forEach(function (seg) {
      var frac = seg.value / total;
      if (frac <= 0) return;
      var a1 = a0 + frac * Math.PI * 2;
      var large = frac > 0.5 ? 1 : 0;
      var x0 = cx + r * Math.cos(a0), y0 = cy + r * Math.sin(a0);
      var x1 = cx + r * Math.cos(a1), y1 = cy + r * Math.sin(a1);
      paths += '<path d="M' + x0.toFixed(2) + ' ' + y0.toFixed(2) + ' A' + r + ' ' + r + ' 0 ' + large + ' 1 ' + x1.toFixed(2) + ' ' + y1.toFixed(2) + '" fill="none" stroke="' + seg.color + '" stroke-width="' + thick + '" stroke-linecap="butt"><title>' + esc(seg.label) + ': ' + seg.value + '</title></path>';
      a0 = a1;
    });
    return '<svg class="chart" viewBox="0 0 ' + size + ' ' + size + '" role="img" aria-label="' + esc(centerLabel || 'donut chart') + '" style="max-width:200px;margin:0 auto">' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="var(--surface-2)" stroke-width="' + thick + '"/>' +
      paths +
      '<text class="donut-center" x="' + cx + '" y="' + (cy - 2) + '" text-anchor="middle">' + esc(centerValue) + '</text>' +
      '<text class="donut-label" x="' + cx + '" y="' + (cy + 16) + '" text-anchor="middle">' + esc(centerLabel || '') + '</text></svg>';
  }

  function radar(labels, values, opts) {
    opts = opts || {};
    var size = 230, cx = size / 2, cy = size / 2 + 6, R = 74;
    var n = labels.length, max = Math.max.apply(null, values.concat([1]));
    function pt(i, frac) {
      var a = -Math.PI / 2 + (Math.PI * 2 * i) / n;
      return [cx + R * frac * Math.cos(a), cy + R * frac * Math.sin(a)];
    }
    var rings = '';
    [0.33, 0.66, 1].forEach(function (f) {
      var pts = [];
      for (var i = 0; i < n; i++) pts.push(pt(i, f).map(function (v) { return v.toFixed(1); }).join(','));
      rings += '<polygon points="' + pts.join(' ') + '" fill="none" stroke="var(--grid-line)" stroke-width="1"/>';
    });
    var spokes = '', texts = '';
    for (var i = 0; i < n; i++) {
      var p = pt(i, 1);
      spokes += '<line x1="' + cx + '" y1="' + cy + '" x2="' + p[0].toFixed(1) + '" y2="' + p[1].toFixed(1) + '" stroke="var(--grid-line)"/>';
      var lp = pt(i, 1.24);
      texts += '<text x="' + lp[0].toFixed(1) + '" y="' + (lp[1] + 3).toFixed(1) + '" text-anchor="middle">' + esc(labels[i]) + ' ' + values[i] + '</text>';
    }
    var poly = [];
    for (var k = 0; k < n; k++) poly.push(pt(k, values[k] / max).map(function (v) { return v.toFixed(1); }).join(','));
    return '<svg class="chart" viewBox="0 0 ' + size + ' ' + size + '" role="img" aria-label="' + esc(opts.label || 'radar chart') + '" style="max-width:240px;margin:0 auto">' +
      rings + spokes +
      '<polygon points="' + poly.join(' ') + '" fill="rgba(59,130,246,.22)" stroke="#3B82F6" stroke-width="2"/>' +
      texts + '</svg>';
  }

  function hbars(items, total) {
    var max = Math.max.apply(null, items.map(function (i) { return i.value; }).concat([1]));
    return items.map(function (it) {
      return '<div class="hbar-row"><span class="truncate">' + esc(it.label) + '</span>' +
        '<span class="hbar-track"><span class="hbar-fill" style="width:' + Math.max(3, (it.value / max) * 100).toFixed(1) + '%;background:' + (it.color || 'linear-gradient(90deg,var(--blue),var(--cyan))') + '"></span></span>' +
        '<span class="mono" style="color:var(--text-2)">' + it.value + (total ? ' <span style="opacity:.6">(' + Math.round(it.value / total * 100) + '%)</span>' : '') + '</span></div>';
    }).join('');
  }

  var API = { area: area, groupedBars: groupedBars, stackedBars: stackedBars, donut: donut, radar: radar, hbars: hbars, esc: esc };
  root.EC = root.EC || {};
  root.EC.charts = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
