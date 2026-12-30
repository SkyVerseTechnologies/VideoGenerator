/**
 * board-engine.js
 *
 * Browser-side Whiteboard Drawing Engine.
 * Combines Rough.js for hand-drawn shapes, Hershey Simplex vector font for
 * handwriting strokes, Indic text fallback with clip-rect reveal, and
 * an auto-layout compiler for nodes, edges, notes, and heading.
 *
 * Exported globally as window.Board.
 */

(function() {
  'use strict';

  // ─── Font & Stroke Utilities ───────────────────────────────────────────────

  function isIndicCode(code) {
    // Devanagari (0900-097F), Bengali (0980-09FF), Gurmukhi (0A00-0A7F),
    // Gujarati (0A80-0AFF), Oriya (0B00-0B7F), Tamil (0B80-0BFF),
    // Telugu (0C00-0C7F), Kannada (0C80-0CFF), Malayalam (0D00-0D7F)
    return (code >= 0x0900 && code <= 0x0D7F);
  }

  function splitIntoScriptRuns(text) {
    if (!text) return [];
    var runs = [];
    var currentText = '';
    var currentIsIndic = null;
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      var isIndic = isIndicCode(ch.charCodeAt(0));
      if (currentIsIndic === null) {
        currentIsIndic = isIndic;
        currentText = ch;
      } else if (isIndic === currentIsIndic) {
        currentText += ch;
      } else {
        runs.push({ text: currentText, isIndic: currentIsIndic });
        currentText = ch;
        currentIsIndic = isIndic;
      }
    }
    if (currentText) {
      runs.push({ text: currentText, isIndic: currentIsIndic });
    }
    return runs;
  }

  /**
   * Convert Latin string to Hershey stroke paths.
   */
  function hersheyTextToStrokes(str, startX, startY, fontSize) {
    var fontData = window.HERSHEY_FONT && window.HERSHEY_FONT.futural;
    var scale = fontSize / 24;
    var curX = startX;
    var strokes = [];

    if (!fontData || !fontData.chars) {
      return { strokes: [], totalWidth: str.length * 12 * scale };
    }

    for (var i = 0; i < str.length; i++) {
      var code = str.charCodeAt(i);
      if (code === 32) {
        curX += 12 * scale;
        continue;
      }
      var ch = fontData.chars[code - 33];
      if (!ch || !ch.d) {
        curX += 12 * scale;
        continue;
      }

      var parts = ch.d.split('M').filter(Boolean);
      for (var p = 0; p < parts.length; p++) {
        var tokens = parts[p].trim().replace(/^L/, '').trim().split(/\s+|L/).filter(Boolean);
        var pts = [];
        for (var k = 0; k < tokens.length; k++) {
          var pair = tokens[k].split(',');
          var px = parseFloat(pair[0]);
          var py = parseFloat(pair[1]);
          if (!isNaN(px) && !isNaN(py)) {
            pts.push({
              x: curX + px * scale,
              y: startY + py * scale
            });
          }
        }
        if (pts.length >= 2) {
          strokes.push(pts);
        }
      }
      curX += (ch.o || 14) * scale;
    }

    return { strokes: strokes, totalWidth: curX - startX };
  }

  // ─── Drawing Primitives & Deterministic PRNG ───────────────────────────────

  var DRAWING_PRESETS = {
    clean: { roughness: 0, bowing: 0, strokeWidthVariation: 0, doubleStroke: false },
    hand_drawn: { roughness: 2.5, bowing: 2.0, strokeWidthVariation: 0.18, doubleStroke: false },
    sketchy: { roughness: 4.0, bowing: 3.5, strokeWidthVariation: 0.30, doubleStroke: true }
  };

  function hashString(str) {
    if (!str) return 12345;
    var hash = 5381;
    var s = String(str);
    for (var i = 0; i < s.length; i++) {
      hash = ((hash << 5) + hash) + s.charCodeAt(i);
      hash = hash & hash;
    }
    return Math.abs(hash) || 12345;
  }

  function createRng(seed) {
    var s = (seed || 12345) >>> 0;
    return function() {
      s = (s + 0x6D2B79F5) | 0;
      var t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function resolveStyle(boardData) {
    var data = boardData || {};
    var styleName = data.drawingStyle || 'hand_drawn';
    var preset = DRAWING_PRESETS[styleName] || DRAWING_PRESETS.hand_drawn;

    var seedVal;
    if (typeof data.seed === 'number' && !isNaN(data.seed)) {
      seedVal = data.seed;
    } else if (typeof data.seed === 'string' && data.seed.trim()) {
      seedVal = hashString(data.seed.trim());
    } else {
      var seedStr = (data.heading || '') + '_' + (data.subheading || '') + '_' + ((data.nodes && data.nodes.length) || 0);
      seedVal = hashString(seedStr);
    }

    return {
      drawingStyle: styleName,
      roughness: typeof data.roughness === 'number' ? data.roughness : preset.roughness,
      bowing: typeof data.bowing === 'number' ? data.bowing : preset.bowing,
      strokeWidthVariation: typeof data.strokeWidthVariation === 'number' ? data.strokeWidthVariation : preset.strokeWidthVariation,
      doubleStroke: typeof data.doubleStroke === 'boolean' ? data.doubleStroke : preset.doubleStroke,
      seed: seedVal,
      useRoughJs: data.useRoughJs === true
    };
  }

  // ─── Hand-Drawn Geometry Engine ─────────────────────────────────────────────

  function sampleCubicBezier(p0, p1, p2, p3, steps) {
    var pts = [];
    for (var i = 0; i <= steps; i++) {
      var t = i / steps;
      var mt = 1 - t;
      var x = mt * mt * mt * p0.x + 3 * mt * mt * t * p1.x + 3 * mt * t * t * p2.x + t * t * t * p3.x;
      var y = mt * mt * mt * p0.y + 3 * mt * mt * t * p1.y + 3 * mt * t * t * p2.y + t * t * t * p3.y;
      pts.push({ x: Number(x.toFixed(2)), y: Number(y.toFixed(2)) });
    }
    return pts;
  }

  function generateHandDrawnLine(x1, y1, x2, y2, opts, rng) {
    if (!opts || opts.roughness === 0) {
      return [{ x: x1, y: y1 }, { x: x2, y: y2 }];
    }

    var dx = x2 - x1;
    var dy = y2 - y1;
    var len = Math.sqrt(dx * dx + dy * dy);
    if (len < 2) return [{ x: x1, y: y1 }, { x: x2, y: y2 }];

    var nx = -dy / len;
    var ny = dx / len;

    var bowing = typeof opts.bowing === 'number' ? opts.bowing : 0.6;
    var roughness = typeof opts.roughness === 'number' ? opts.roughness : 0.8;

    var bow = (rng() - 0.5) * bowing * Math.min(12, len * 0.08);
    var d1 = (rng() - 0.5) * roughness * 4.5;
    var d2 = (rng() - 0.5) * roughness * 4.5;

    var p0 = { x: x1, y: y1 };
    var p1 = { x: x1 + dx * 0.33 + (bow + d1) * nx, y: y1 + dy * 0.33 + (bow + d1) * ny };
    var p2 = { x: x1 + dx * 0.67 + (bow + d2) * nx, y: y1 + dy * 0.67 + (bow + d2) * ny };
    var p3 = { x: x2, y: y2 };

    return sampleCubicBezier(p0, p1, p2, p3, Math.max(10, Math.min(24, Math.floor(len / 8))));
  }

  function generateHandDrawnRect(x, y, w, h, opts, rng) {
    if (!opts || opts.roughness === 0) {
      return [
        { x: x, y: y },
        { x: x + w, y: y },
        { x: x + w, y: y + h },
        { x: x, y: y + h },
        { x: x, y: y }
      ];
    }

    var r = opts.roughness;
    var cornerJitter = function() { return (rng() - 0.5) * r * 4.0; };

    var pTL = { x: x + cornerJitter(), y: y + cornerJitter() };
    var pTR = { x: x + w + cornerJitter(), y: y + cornerJitter() };
    var pBR = { x: x + w + cornerJitter(), y: y + h + cornerJitter() };
    var pBL = { x: x + cornerJitter(), y: y + h + cornerJitter() };

    var top = generateHandDrawnLine(pTL.x, pTL.y, pTR.x, pTR.y, opts, rng);
    var right = generateHandDrawnLine(pTR.x, pTR.y, pBR.x, pBR.y, opts, rng);
    var bottom = generateHandDrawnLine(pBR.x, pBR.y, pBL.x, pBL.y, opts, rng);
    var left = generateHandDrawnLine(pBL.x, pBL.y, pTL.x, pTL.y, opts, rng);

    var res = top.slice();
    for (var i = 1; i < right.length; i++) res.push(right[i]);
    for (var j = 1; j < bottom.length; j++) res.push(bottom[j]);
    for (var k = 1; k < left.length; k++) res.push(left[k]);
    res.push({ x: pTL.x, y: pTL.y }); // Ensure closed cleanly
    return res;
  }

  function generateHandDrawnEllipse(cx, cy, rx, ry, opts, rng) {
    if (!opts || opts.roughness === 0) {
      var cleanPts = [];
      for (var c = 0; c <= 32; c++) {
        var ca = (c / 32) * 2 * Math.PI;
        cleanPts.push({ x: Number((cx + rx * Math.cos(ca)).toFixed(2)), y: Number((cy + ry * Math.sin(ca)).toFixed(2)) });
      }
      return cleanPts;
    }

    var pts = [];
    var count = 36;
    var phase = rng() * Math.PI * 2;
    var r = opts.roughness;

    for (var i = 0; i <= count; i++) {
      var a = (i / count) * 2 * Math.PI;
      var wobble = 1.0 + r * 0.06 * Math.sin(2 * a + phase) + (rng() - 0.5) * r * 0.05;
      var px = cx + rx * wobble * Math.cos(a);
      var py = cy + ry * wobble * Math.sin(a);
      pts.push({ x: Number(px.toFixed(2)), y: Number(py.toFixed(2)) });
    }
    pts[pts.length - 1] = { x: pts[0].x, y: pts[0].y };
    return pts;
  }

  function generateHandDrawnRhombus(x, y, w, h, opts, rng) {
    var midX = x + w / 2;
    var midY = y + h / 2;

    if (!opts || opts.roughness === 0) {
      return [
        { x: midX, y: y },
        { x: x + w, y: midY },
        { x: midX, y: y + h },
        { x: x, y: midY },
        { x: midX, y: y }
      ];
    }

    var r = opts.roughness;
    var j = function() { return (rng() - 0.5) * r * 4.0; };

    var top = { x: midX + j(), y: y + j() };
    var right = { x: x + w + j(), y: midY + j() };
    var bottom = { x: midX + j(), y: y + h + j() };
    var left = { x: x + j(), y: midY + j() };

    var s1 = generateHandDrawnLine(top.x, top.y, right.x, right.y, opts, rng);
    var s2 = generateHandDrawnLine(right.x, right.y, bottom.x, bottom.y, opts, rng);
    var s3 = generateHandDrawnLine(bottom.x, bottom.y, left.x, left.y, opts, rng);
    var s4 = generateHandDrawnLine(left.x, left.y, top.x, top.y, opts, rng);

    var res = s1.slice();
    for (var a = 1; a < s2.length; a++) res.push(s2[a]);
    for (var b = 1; b < s3.length; b++) res.push(s3[b]);
    for (var c = 1; c < s4.length; c++) res.push(s4[c]);
    res.push({ x: top.x, y: top.y });
    return res;
  }

  // ─── Human Whiteboard Shaky Hand-Drawn Segments Engine ─────────────────────

  function generateShakySegments(x1, y1, x2, y2, rng) {
    rng = rng || Math.random;
    var dx = x2 - x1;
    var dy = y2 - y1;
    var dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < 4) return [[Math.round(x1), Math.round(y1), Math.round(x2), Math.round(y2)]];

    var ux = dx / dist;
    var uy = dy / dist;
    var nx = -uy;
    var ny = ux;

    var segments = [];
    var curD = 0;
    var curX = x1;
    var curY = y1;
    var curPerp = (rng() - 0.5) * 1.5;

    while (curD < dist) {
      var step = Math.min(dist - curD, 6 + Math.floor(rng() * 16));
      curD += step;

      curPerp += (rng() - 0.5) * 2.2;
      curPerp = Math.max(-2.5, Math.min(2.5, curPerp));

      var targetX = Math.round(x1 + ux * curD + nx * curPerp);
      var targetY = Math.round(y1 + uy * curD + ny * curPerp);

      if (curD >= dist) {
        targetX = Math.round(x2);
        targetY = Math.round(y2);
      }

      segments.push([Math.round(curX), Math.round(curY), targetX, targetY]);

      // Broken joint: tiny pen lift gap of 0-1px
      var gapX = Math.round((rng() - 0.5) * 1.5);
      var gapY = Math.round((rng() - 0.5) * 1.5);
      curX = targetX + gapX;
      curY = targetY + gapY;
    }

    return segments;
  }

  function generateShakyRectStrokes(x, y, w, h, color, rng) {
    rng = rng || Math.random;
    var cornerJitter = function() { return Math.round((rng() - 0.5) * 3); };
    var overshoot = function() { return Math.round(1 + rng() * 3); };

    var pTL = { x: x + cornerJitter(), y: y + cornerJitter() };
    var pBL = { x: x + cornerJitter(), y: y + h + overshoot() };
    var pBR = { x: x + w + overshoot(), y: y + h + cornerJitter() };
    var pTR = { x: x + w + cornerJitter(), y: y - overshoot() };

    return [
      { label: 'left', color: color, segments: generateShakySegments(pTL.x, pTL.y, pBL.x, pBL.y, rng) },
      { label: 'bottom', color: color, segments: generateShakySegments(pBL.x - 1, pBL.y - 1, pBR.x, pBR.y, rng) },
      { label: 'right', color: color, segments: generateShakySegments(pBR.x, pBR.y, pTR.x, pTR.y, rng) },
      { label: 'top', color: color, segments: generateShakySegments(pTR.x + 1, pTR.y + 1, pTL.x - 2, pTL.y + 2, rng) }
    ];
  }

  function generateShakyRhombusStrokes(x, y, w, h, color, rng) {
    rng = rng || Math.random;
    var cornerJitter = function() { return Math.round((rng() - 0.5) * 3); };
    var overshoot = function() { return Math.round(1 + rng() * 3); };

    var cx = x + w / 2;
    var cy = y + h / 2;

    var pTop = { x: cx + cornerJitter(), y: y - overshoot() };
    var pRight = { x: x + w + overshoot(), y: cy + cornerJitter() };
    var pBottom = { x: cx + cornerJitter(), y: y + h + overshoot() };
    var pLeft = { x: x - overshoot(), y: cy + cornerJitter() };

    return [
      { label: 'top-right', color: color, segments: generateShakySegments(pTop.x, pTop.y, pRight.x, pRight.y, rng) },
      { label: 'right-bottom', color: color, segments: generateShakySegments(pRight.x + 1, pRight.y + 1, pBottom.x, pBottom.y, rng) },
      { label: 'bottom-left', color: color, segments: generateShakySegments(pBottom.x, pBottom.y, pLeft.x, pLeft.y, rng) },
      { label: 'left-top', color: color, segments: generateShakySegments(pLeft.x - 1, pLeft.y - 1, pTop.x + 2, pTop.y + 2, rng) }
    ];
  }

  function generateShakyArrowStrokes(x1, y1, x2, y2, color, rng) {
    rng = rng || Math.random;
    var dx = x2 - x1;
    var dy = y2 - y1;
    var angle = Math.atan2(dy, dx);
    var headLen = 14;

    var barb1X = x2 - headLen * Math.cos(angle - Math.PI / 6);
    var barb1Y = y2 - headLen * Math.sin(angle - Math.PI / 6);
    var barb2X = x2 - headLen * Math.cos(angle + Math.PI / 6);
    var barb2Y = y2 - headLen * Math.sin(angle + Math.PI / 6);

    return [
      { label: 'shaft', color: color, segments: generateShakySegments(x1, y1, x2, y2, rng) },
      { label: 'barb1', color: color, segments: generateShakySegments(x2, y2, barb1X, barb1Y, rng) },
      { label: 'barb2', color: color, segments: generateShakySegments(x2 + 1, y2 - 1, barb2X, barb2Y, rng) }
    ];
  }

  function generateShakyEllipseStrokes(cx, cy, rx, ry, color, rng) {
    rng = rng || Math.random;
    var count = 16;
    var pts = [];
    for (var i = 0; i <= count; i++) {
      var a = (i / count) * 2 * Math.PI;
      var rJitter = 1.0 + (rng() - 0.5) * 0.08;
      pts.push({
        x: Math.round(cx + rx * rJitter * Math.cos(a)),
        y: Math.round(cy + ry * rJitter * Math.sin(a))
      });
    }
    var segments = [];
    for (var j = 0; j < pts.length - 1; j++) {
      var segs = generateShakySegments(pts[j].x, pts[j].y, pts[j + 1].x, pts[j + 1].y, rng);
      segments = segments.concat(segs);
    }
    return [{ label: 'circle', color: color, segments: segments }];
  }

  function generateShakyPillStrokes(x, y, w, h, color, rng) {
    rng = rng || Math.random;
    var r = Math.min(Math.floor(h / 2), Math.floor(w / 4));
    var cornerJitter = function() { return Math.round((rng() - 0.5) * 3); };

    // Top horizontal line: from (x + r) to (x + w - r)
    var topSegs = generateShakySegments(x + r, y + cornerJitter(), x + w - r, y + cornerJitter(), rng);

    // Right semi-circle: angle from -PI/2 to PI/2
    var rightArcPts = [];
    var arcSteps = 10;
    var rightCx = x + w - r;
    var cy = y + h / 2;
    for (var i = 0; i <= arcSteps; i++) {
      var a = -Math.PI / 2 + (i / arcSteps) * Math.PI;
      var jR = r * (1.0 + (rng() - 0.5) * 0.08);
      rightArcPts.push({
        x: Math.round(rightCx + jR * Math.cos(a)),
        y: Math.round(cy + (h / 2) * (1.0 + (rng() - 0.5) * 0.08) * Math.sin(a))
      });
    }
    var rightSegs = [];
    for (var j = 0; j < rightArcPts.length - 1; j++) {
      rightSegs = rightSegs.concat(generateShakySegments(rightArcPts[j].x, rightArcPts[j].y, rightArcPts[j + 1].x, rightArcPts[j + 1].y, rng));
    }

    // Bottom horizontal line: from (x + w - r) to (x + r)
    var botSegs = generateShakySegments(x + w - r, y + h + cornerJitter(), x + r, y + h + cornerJitter(), rng);

    // Left semi-circle: angle from PI/2 to 3*PI/2
    var leftArcPts = [];
    var leftCx = x + r;
    for (var k = 0; k <= arcSteps; k++) {
      var a2 = Math.PI / 2 + (k / arcSteps) * Math.PI;
      leftArcPts.push({
        x: Math.round(leftCx + r * (1.0 + (rng() - 0.5) * 0.08) * Math.cos(a2)),
        y: Math.round(cy + (h / 2) * (1.0 + (rng() - 0.5) * 0.08) * Math.sin(a2))
      });
    }
    var leftSegs = [];
    for (var m = 0; m < leftArcPts.length - 1; m++) {
      leftSegs = leftSegs.concat(generateShakySegments(leftArcPts[m].x, leftArcPts[m].y, leftArcPts[m + 1].x, leftArcPts[m + 1].y, rng));
    }

    return [
      { label: 'top', color: color, segments: topSegs },
      { label: 'right-cap', color: color, segments: rightSegs },
      { label: 'bottom', color: color, segments: botSegs },
      { label: 'left-cap', color: color, segments: leftSegs }
    ];
  }

  function generateShakyOutline(points, color, rng, label) {
    var segments = [];
    for (var i = 0; i < points.length - 1; i++) {
      segments = segments.concat(generateShakySegments(
        points[i].x, points[i].y, points[i + 1].x, points[i + 1].y, rng
      ));
    }
    return [{ label: label || 'outline', color: color, segments: segments }];
  }

  function generateShakyFlowchartShapeStrokes(shape, x, y, w, h, color, rng) {
    rng = rng || Math.random;
    var inset = Math.min(w * 0.2, Math.max(12, h * 0.28));
    var points;

    switch (shape) {
      case 'terminator':
        return generateShakyPillStrokes(x, y, w, h, color, rng);
      case 'ellipse':
        return generateShakyEllipseStrokes(x + w / 2, y + h / 2, w / 2, h / 2, color, rng);
      case 'diamond':
        return generateShakyRhombusStrokes(x, y, w, h, color, rng);
      case 'rect':
        return generateShakyRectStrokes(x, y, w, h, color, rng);
      case 'parallelogram':
        points = [
          { x: x + inset, y: y },
          { x: x + w, y: y },
          { x: x + w - inset, y: y + h },
          { x: x, y: y + h },
          { x: x + inset, y: y }
        ];
        return generateShakyOutline(points, color, rng);
      case 'document':
        points = [
          { x: x, y: y },
          { x: x + w, y: y },
          { x: x + w, y: y + h * 0.78 },
          { x: x + w * 0.75, y: y + h * 0.88 },
          { x: x + w * 0.5, y: y + h * 0.78 },
          { x: x + w * 0.25, y: y + h * 0.88 },
          { x: x, y: y + h * 0.78 },
          { x: x, y: y }
        ];
        return generateShakyOutline(points, color, rng);
      case 'cylinder': {
        var topPoints = [];
        var bottomPoints = [];
        for (var c = 0; c <= 16; c++) {
          var topAngle = (c / 16) * Math.PI * 2;
          topPoints.push({
            x: x + w / 2 + w / 2 * Math.cos(topAngle),
            y: y + h * 0.16 + h * 0.16 * Math.sin(topAngle)
          });
          var bottomAngle = (c / 16) * Math.PI;
          bottomPoints.push({
            x: x + w / 2 + w / 2 * Math.cos(bottomAngle),
            y: y + h * 0.82 + h * 0.16 * Math.sin(bottomAngle)
          });
        }
        return generateShakyOutline([
          { x: x, y: y + h * 0.16 },
          { x: x, y: y + h * 0.82 }
        ], color, rng, 'left-side')
          .concat(generateShakyOutline([
            { x: x + w, y: y + h * 0.16 },
            { x: x + w, y: y + h * 0.82 }
          ], color, rng, 'right-side'))
          .concat(generateShakyOutline(topPoints, color, rng, 'top-ellipse'))
          .concat(generateShakyOutline(bottomPoints, color, rng, 'bottom-curve'));
      }
      case 'hexagon':
        points = [
          { x: x + w * 0.25, y: y },
          { x: x + w * 0.75, y: y },
          { x: x + w, y: y + h / 2 },
          { x: x + w * 0.75, y: y + h },
          { x: x + w * 0.25, y: y + h },
          { x: x, y: y + h / 2 },
          { x: x + w * 0.25, y: y }
        ];
        return generateShakyOutline(points, color, rng);
      case 'predefined_process':
        return generateShakyRectStrokes(x, y, w, h, color, rng)
          .concat(generateShakyOutline([
            { x: x + w * 0.16, y: y },
            { x: x + w * 0.16, y: y + h }
          ], color, rng, 'left-bar'))
          .concat(generateShakyOutline([
            { x: x + w * 0.84, y: y },
            { x: x + w * 0.84, y: y + h }
          ], color, rng, 'right-bar'));
      case 'manual_input':
        points = [
          { x: x, y: y + h * 0.22 },
          { x: x + w, y: y },
          { x: x + w, y: y + h },
          { x: x, y: y + h },
          { x: x, y: y + h * 0.22 }
        ];
        return generateShakyOutline(points, color, rng);
      case 'delay': {
        var radius = Math.min(h / 2, w / 3);
        var arcPoints = [];
        for (var d = 0; d <= 12; d++) {
          var delayAngle = -Math.PI / 2 + (d / 12) * Math.PI;
          arcPoints.push({
            x: x + w - radius + radius * Math.cos(delayAngle),
            y: y + h / 2 + radius * Math.sin(delayAngle)
          });
        }
        return generateShakyOutline([{ x: x, y: y }, { x: x + w - radius, y: y }], color, rng, 'top')
          .concat(generateShakyOutline(arcPoints, color, rng, 'delay-arc'))
          .concat(generateShakyOutline([{ x: x + w - radius, y: y + h }, { x: x, y: y + h }, { x: x, y: y }], color, rng, 'left-bottom'));
      }
      case 'display':
        points = [
          { x: x + w * 0.18, y: y },
          { x: x + w * 0.82, y: y },
          { x: x + w, y: y + h * 0.22 },
          { x: x + w, y: y + h * 0.78 },
          { x: x + w * 0.82, y: y + h },
          { x: x + w * 0.18, y: y + h },
          { x: x, y: y + h * 0.78 },
          { x: x, y: y + h * 0.22 },
          { x: x + w * 0.18, y: y }
        ];
        return generateShakyOutline(points, color, rng);
      default:
        return generateShakyRectStrokes(x, y, w, h, color, rng);
    }
  }

  function generateShakyPolylineArrowStrokes(points, color, rng) {
    rng = rng || Math.random;
    if (!points || points.length < 2) return [];
    var allShaftSegs = [];
    for (var i = 0; i < points.length - 1; i++) {
      var pA = points[i];
      var pB = points[i + 1];
      var segs = generateShakySegments(pA.x, pA.y, pB.x, pB.y, rng);
      allShaftSegs = allShaftSegs.concat(segs);
    }

    var lastA = points[points.length - 2];
    var lastB = points[points.length - 1];
    var dx = lastB.x - lastA.x;
    var dy = lastB.y - lastA.y;
    var angle = Math.atan2(dy, dx);
    var headLen = 14;

    var barb1X = lastB.x - headLen * Math.cos(angle - Math.PI / 6);
    var barb1Y = lastB.y - headLen * Math.sin(angle - Math.PI / 6);
    var barb2X = lastB.x - headLen * Math.cos(angle + Math.PI / 6);
    var barb2Y = lastB.y - headLen * Math.sin(angle + Math.PI / 6);

    return [
      { label: 'shaft', color: color, segments: allShaftSegs },
      { label: 'barb1', color: color, segments: generateShakySegments(lastB.x, lastB.y, barb1X, barb1Y, rng) },
      { label: 'barb2', color: color, segments: generateShakySegments(lastB.x + 1, lastB.y - 1, barb2X, barb2Y, rng) }
    ];
  }

  function generateHandDrawnPath(points, opts, rng) {
    if (!points || points.length < 2) return points || [];
    if (!opts || opts.roughness === 0) return points;

    var res = [];
    for (var i = 0; i < points.length - 1; i++) {
      var seg = generateHandDrawnLine(points[i].x, points[i].y, points[i + 1].x, points[i + 1].y, opts, rng);
      if (i === 0) {
        res = seg.slice();
      } else {
        for (var s = 1; s < seg.length; s++) res.push(seg[s]);
      }
    }
    return res;
  }

  function drawPointPath(ctx, points, t, color, lineWidth, strokeVariation) {
    if (!points || points.length < 2 || t <= 0) return null;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    var total = points.length;
    var drawCount = Math.max(2, Math.floor(t * total));
    var partialT = (t * total) - Math.floor(t * total);
    var baseWidth = lineWidth || 2;
    var variation = typeof strokeVariation === 'number' ? strokeVariation : 0.25;

    // Draw segments with varying stroke width for hand-drawn feel
    var tipX = points[0].x;
    var tipY = points[0].y;

    if (variation > 0 && baseWidth >= 1.5) {
      // Segment-by-segment drawing with width variation
      for (var p = 1; p < drawCount && p < total; p++) {
        var widthFactor = 1.0 + variation * Math.sin(p * 0.7) * 0.5 + variation * Math.cos(p * 1.3) * 0.3;
        ctx.lineWidth = Math.max(0.8, baseWidth * widthFactor);
        ctx.beginPath();
        ctx.moveTo(points[p - 1].x, points[p - 1].y);
        ctx.lineTo(points[p].x, points[p].y);
        ctx.stroke();
        tipX = points[p].x;
        tipY = points[p].y;
      }

      if (drawCount < total && partialT > 0) {
        var pNext = points[drawCount];
        tipX = tipX + (pNext.x - tipX) * partialT;
        tipY = tipY + (pNext.y - tipY) * partialT;
        ctx.lineWidth = baseWidth;
        ctx.beginPath();
        ctx.moveTo(points[Math.min(total - 1, drawCount - 1)].x, points[Math.min(total - 1, drawCount - 1)].y);
        ctx.lineTo(tipX, tipY);
        ctx.stroke();
      }
    } else {
      // Uniform width (clean mode or thin strokes)
      ctx.lineWidth = baseWidth;
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (var q = 1; q < drawCount && q < total; q++) {
        ctx.lineTo(points[q].x, points[q].y);
      }

      tipX = points[Math.min(total - 1, drawCount - 1)].x;
      tipY = points[Math.min(total - 1, drawCount - 1)].y;

      if (drawCount < total && partialT > 0) {
        var pN = points[drawCount];
        tipX = tipX + (pN.x - tipX) * partialT;
        tipY = tipY + (pN.y - tipY) * partialT;
        ctx.lineTo(tipX, tipY);
      }
      ctx.stroke();
    }

    ctx.restore();
    return { x: tipX, y: tipY };
  }

  function drawStrokeList(ctx, strokeList, t, color, lineWidth) {
    if (!strokeList || strokeList.length === 0 || t <= 0) return null;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth || 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    var totalStrokes = strokeList.length;
    var fullCount = Math.floor(t * totalStrokes);
    var partialIndex = fullCount;
    var partialProgress = (t * totalStrokes) - fullCount;
    var lastPt = null;

    for (var i = 0; i < fullCount && i < totalStrokes; i++) {
      var pts = strokeList[i];
      if (pts.length < 2) continue;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (var j = 1; j < pts.length; j++) {
        ctx.lineTo(pts[j].x, pts[j].y);
      }
      ctx.stroke();
      lastPt = pts[pts.length - 1];
    }

    // Draw partial stroke
    if (partialIndex < totalStrokes && partialProgress > 0) {
      var pPts = strokeList[partialIndex];
      if (pPts.length >= 2) {
        var maxLen = Math.max(2, Math.floor(partialProgress * pPts.length));
        ctx.beginPath();
        ctx.moveTo(pPts[0].x, pPts[0].y);
        for (var pj = 1; pj < maxLen; pj++) {
          ctx.lineTo(pPts[pj].x, pPts[pj].y);
        }
        ctx.stroke();
        lastPt = pPts[maxLen - 1];
      }
    }

    ctx.restore();
    return lastPt;
  }

  function drawRoughOps(ctx, ops, t, color, lineWidth) {
    if (!ops || ops.length === 0 || t <= 0) return null;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth || 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    var drawCount = Math.max(1, Math.floor(t * ops.length));
    var lastPt = null;
    ctx.beginPath();
    for (var i = 0; i < drawCount && i < ops.length; i++) {
      var op = ops[i];
      var d = op.data;
      if (op.op === 'move') {
        ctx.moveTo(d[0], d[1]);
        lastPt = { x: d[0], y: d[1] };
      } else if (op.op === 'lineTo') {
        ctx.lineTo(d[0], d[1]);
        lastPt = { x: d[0], y: d[1] };
      } else if (op.op === 'bcurveTo') {
        ctx.bezierCurveTo(d[0], d[1], d[2], d[3], d[4], d[5]);
        lastPt = { x: d[4], y: d[5] };
      } else if (op.op === 'qcurveTo') {
        ctx.quadraticCurveTo(d[0], d[1], d[2], d[3]);
        lastPt = { x: d[2], y: d[3] };
      }
    }
    ctx.stroke();
    ctx.restore();
    return lastPt;
  }

  function drawArrowhead(ctx, x1, y1, x2, y2, size, color) {
    if (size <= 0) return;
    ctx.save();
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    var angle = Math.atan2(y2 - y1, x2 - x1);
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - size * Math.cos(angle - Math.PI / 6),
               y2 - size * Math.sin(angle - Math.PI / 6));
    ctx.lineTo(x2 - size * Math.cos(angle + Math.PI / 6),
               y2 - size * Math.sin(angle + Math.PI / 6));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  /**
   * Draw the reference-style red marker cursor at the active stroke tip.
   */
  function drawPenCursor(ctx, x, y) {
    if (typeof x !== 'number' || typeof y !== 'number' || isNaN(x) || isNaN(y)) return;
    ctx.save();
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y - 12);
    ctx.lineTo(x, y - 16);
    ctx.moveTo(x, y + 12);
    ctx.lineTo(x, y + 16);
    ctx.moveTo(x - 12, y);
    ctx.lineTo(x - 16, y);
    ctx.moveTo(x + 12, y);
    ctx.lineTo(x + 16, y);
    ctx.stroke();

    ctx.fillStyle = '#991b1b';
    ctx.beginPath();
    ctx.arc(x, y, 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawTextEntryFrame(ctx, x, y, w, h) {
    if (w < 12 || h < 12) return;
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.strokeRect(x, y, w, h);
    ctx.setLineDash([]);

    var handleSize = 4;
    var half = handleSize / 2;
    var handles = [
      [x, y], [x + w / 2, y], [x + w, y],
      [x, y + h / 2], [x + w, y + h / 2],
      [x, y + h], [x + w / 2, y + h], [x + w, y + h]
    ];
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#64748b';
    handles.forEach(function(point) {
      ctx.fillRect(point[0] - half, point[1] - half, handleSize, handleSize);
      ctx.strokeRect(point[0] - half, point[1] - half, handleSize, handleSize);
    });
    ctx.restore();
  }

  function drawTextEntryCaret(ctx, x, y, lineHeight) {
    ctx.save();
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y - lineHeight / 2 + 2);
    ctx.lineTo(x, y + lineHeight / 2 - 2);
    ctx.stroke();
    ctx.restore();
  }

  function setActivePaintTool(tool, clicking) {
    if (typeof document === 'undefined') return;
    var tools = ['pencil', 'text', 'eraser'];
    for (var i = 0; i < tools.length; i++) {
      var button = document.getElementById('paint-tool-' + tools[i]);
      if (button) button.classList.toggle('active', tools[i] === tool);
    }
    var textButton = document.getElementById('paint-tool-text');
    if (textButton) textButton.classList.toggle('simulated-press', !!clicking);
  }

  function ensureToolCursor() {
    if (typeof document === 'undefined' || !document.body) return null;
    var cursor = document.getElementById('paint-tool-cursor');
    if (cursor) return cursor;

    cursor = document.createElement('div');
    cursor.id = 'paint-tool-cursor';
    cursor.className = 'paint-tool-cursor hidden';
    cursor.innerHTML = '<span class="paint-tool-cursor-mark vertical top"></span>' +
      '<span class="paint-tool-cursor-mark vertical bottom"></span>' +
      '<span class="paint-tool-cursor-mark horizontal left"></span>' +
      '<span class="paint-tool-cursor-mark horizontal right"></span>' +
      '<span class="paint-tool-cursor-dot"></span>';
    document.body.appendChild(cursor);
    return cursor;
  }

  function updateToolCursor(motion, canvas, showCursor) {
    var cursor = ensureToolCursor();
    if (!cursor) return;
    if (!motion || !canvas || !showCursor) {
      cursor.classList.add('hidden');
      cursor.classList.remove('clicking');
      return;
    }

    var textButton = document.getElementById('paint-tool-text');
    var canvasRect = canvas.getBoundingClientRect();
    var toolRect = textButton ? textButton.getBoundingClientRect() : null;
    if (!toolRect || !toolRect.width || !toolRect.height || !canvasRect.width || !canvasRect.height) {
      cursor.classList.add('hidden');
      cursor.classList.remove('clicking');
      return;
    }

    function toScreenPoint(point) {
      if (point === 'tool') {
        return {
          x: toolRect.left + toolRect.width / 2,
          y: toolRect.top + toolRect.height / 2
        };
      }
      return {
        x: canvasRect.left + point.x * canvasRect.width / canvas.width,
        y: canvasRect.top + point.y * canvasRect.height / canvas.height
      };
    }

    var from = toScreenPoint(motion.from);
    var to = toScreenPoint(motion.to);
    var progress = Math.max(0, Math.min(1, motion.progress));
    cursor.style.left = (from.x + (to.x - from.x) * progress) + 'px';
    cursor.style.top = (from.y + (to.y - from.y) * progress) + 'px';
    cursor.classList.toggle('clicking', !!motion.clicking);
    cursor.classList.remove('hidden');
  }

  // ─── Text Layout & Wrapping Utilities ──────────────────────────────────────

  var FLOWCHART_SHAPES = {
    terminator: true,
    rect: true,
    diamond: true,
    parallelogram: true,
    ellipse: true,
    document: true,
    cylinder: true,
    hexagon: true,
    predefined_process: true,
    manual_input: true,
    delay: true,
    display: true
  };

  function normalizeFlowchartShape(shape) {
    var value = typeof shape === 'string' ? shape.trim().toLowerCase() : '';
    var aliases = {
      circle: 'ellipse',
      decision: 'diamond',
      io: 'parallelogram',
      oval: 'ellipse',
      pill: 'terminator',
      process: 'rect',
      rhombus: 'diamond',
      round: 'terminator',
      start_end: 'terminator',
      subroutine: 'predefined_process'
    };
    value = aliases[value] || value;
    if (FLOWCHART_SHAPES[value]) return value;
    if (value) console.warn('[Board] Unsupported flowchart shape "' + value + '"; using rect.');
    return 'rect';
  }

  function shapeTextWidthRatio(shape) {
    if (shape === 'diamond') return 0.58;
    if (shape === 'terminator' || shape === 'ellipse') return 0.76;
    if (shape === 'parallelogram' || shape === 'hexagon' || shape === 'display') return 0.72;
    if (shape === 'predefined_process' || shape === 'cylinder') return 0.70;
    return 0.82;
  }

  function getFlowchartNodeMetrics(shape, label, maxW, maxH) {
    var minWidths = {
      terminator: 112, rect: 104, diamond: 132, parallelogram: 116,
      ellipse: 108, document: 108, cylinder: 108, hexagon: 108,
      predefined_process: 124, manual_input: 108, delay: 104, display: 108
    };
    var safeMaxW = Math.max(12, maxW);
    var safeMaxH = Math.max(1, maxH);
    var ratio = shapeTextWidthRatio(shape);
    var str = String(label || '').trim();
    var desiredW = Math.max(minWidths[shape] || 104, (str.length * 8.5) / ratio + 32);
    var width = Math.min(safeMaxW, Math.min(300, desiredW));
    var maxChars = Math.max(8, Math.floor((width * ratio - 24) / 8));
    var lines = formatLabelLines(str, maxChars);
    var desiredH = Math.max(44, lines.length * 20 + 20);
    var height = Math.min(safeMaxH, desiredH);
    var fontSize = Math.max(8, Math.min(18, Math.floor((height - 12) / Math.max(1, lines.length * 1.35))));
    return {
      w: Math.max(12, width),
      h: Math.max(1, height),
      lines: lines,
      fontSize: fontSize
    };
  }

  function getFlowchartPolygon(shape, node) {
    var x = node.x;
    var y = node.y;
    var w = node.w;
    var h = node.h;
    if (shape === 'parallelogram') {
      var inset = Math.min(w * 0.2, Math.max(12, h * 0.28));
      return [
        { x: x + inset, y: y }, { x: x + w, y: y },
        { x: x + w - inset, y: y + h }, { x: x, y: y + h }
      ];
    }
    if (shape === 'hexagon') {
      return [
        { x: x + w * 0.25, y: y }, { x: x + w * 0.75, y: y },
        { x: x + w, y: y + h / 2 }, { x: x + w * 0.75, y: y + h },
        { x: x + w * 0.25, y: y + h }, { x: x, y: y + h / 2 }
      ];
    }
    if (shape === 'manual_input') {
      return [
        { x: x, y: y + h * 0.22 }, { x: x + w, y: y },
        { x: x + w, y: y + h }, { x: x, y: y + h }
      ];
    }
    if (shape === 'display') {
      return [
        { x: x + w * 0.18, y: y }, { x: x + w * 0.82, y: y },
        { x: x + w, y: y + h * 0.22 }, { x: x + w, y: y + h * 0.78 },
        { x: x + w * 0.82, y: y + h }, { x: x + w * 0.18, y: y + h },
        { x: x, y: y + h * 0.78 }, { x: x, y: y + h * 0.22 }
      ];
    }
    return null;
  }

  function getFlowchartNodeBoundaryPoint(node, targetX, targetY) {
    var cx = node.x + node.w / 2;
    var cy = node.y + node.h / 2;
    var dx = targetX - cx;
    var dy = targetY - cy;
    if (Math.abs(dx) + Math.abs(dy) < 0.001) return { x: cx, y: cy };

    if (node.shape === 'ellipse' || node.shape === 'terminator' || node.shape === 'cylinder') {
      var ellipseScale = 1 / Math.sqrt(
        (dx * dx) / Math.max(1, (node.w / 2) * (node.w / 2)) +
        (dy * dy) / Math.max(1, (node.h / 2) * (node.h / 2))
      );
      return { x: cx + dx * ellipseScale, y: cy + dy * ellipseScale };
    }
    if (node.shape === 'diamond') {
      var diamondScale = 1 / (
        Math.abs(dx) / Math.max(1, node.w / 2) +
        Math.abs(dy) / Math.max(1, node.h / 2)
      );
      return { x: cx + dx * diamondScale, y: cy + dy * diamondScale };
    }

    var polygon = getFlowchartPolygon(node.shape, node);
    if (polygon) {
      var nearest = Infinity;
      var intersection = null;
      for (var i = 0; i < polygon.length; i++) {
        var a = polygon[i];
        var b = polygon[(i + 1) % polygon.length];
        var ex = b.x - a.x;
        var ey = b.y - a.y;
        var denominator = dx * ey - dy * ex;
        if (Math.abs(denominator) < 0.001) continue;
        var ax = a.x - cx;
        var ay = a.y - cy;
        var distance = (ax * ey - ay * ex) / denominator;
        var edgePosition = (ax * dy - ay * dx) / denominator;
        if (distance >= 0 && distance < nearest && edgePosition >= 0 && edgePosition <= 1) {
          nearest = distance;
          intersection = { x: cx + dx * distance, y: cy + dy * distance };
        }
      }
      if (intersection) return intersection;
    }

    var rectScale = Math.min(
      Math.abs(dx) < 0.001 ? Infinity : (node.w / 2) / Math.abs(dx),
      Math.abs(dy) < 0.001 ? Infinity : (node.h / 2) / Math.abs(dy)
    );
    return { x: cx + dx * rectScale, y: cy + dy * rectScale };
  }

  /**
   * Split a label into clean, balanced lines to fit inside whiteboard shapes.
   * Handles "Concept (Detail)", explicit newlines, and long multi-word phrases.
   */
  function formatLabelLines(label, maxChars) {
    if (!label) return [];
    var str = String(label).trim();
    if (!str) return [];
    var limit = Math.max(8, Number(maxChars) || 22);
    var paragraphs = str.split(/\r?\n/);
    var lines = [];

    paragraphs.forEach(function(paragraph) {
      var words = paragraph.trim().split(/\s+/).filter(Boolean);
      var line = '';
      words.forEach(function(word) {
        while (word.length > limit) {
          if (line) {
            lines.push(line);
            line = '';
          }
          lines.push(word.slice(0, limit));
          word = word.slice(limit);
        }
        if (!word) return;
        if (line && line.length + word.length + 1 > limit) {
          lines.push(line);
          line = word;
        } else {
          line = line ? line + ' ' + word : word;
        }
      });
      if (line) lines.push(line);
    });

    return lines;
  }

  // ─── Canvas Script Parser (Dynamic Drawing Script Execution) ────────────────

  function parseCanvasScript(code, canvasW, canvasH) {
    if (!code || typeof code !== 'string') return [];
    var items = [];
    var curSegs = [];
    var lastX = 0, lastY = 0;

    var mockCtx = {
      strokeStyle: '#ff0000',
      lineWidth: 2,
      fillStyle: '#1e293b',
      font: 'bold 16px "Segoe Print", "Comic Sans MS", cursive',
      beginPath: function() {
        if (curSegs.length > 0) {
          items.push({ type: 'stroke', color: mockCtx.strokeStyle, lineWidth: mockCtx.lineWidth, segments: curSegs.slice() });
          curSegs = [];
        }
      },
      moveTo: function(x, y) { lastX = Number(x) || 0; lastY = Number(y) || 0; },
      lineTo: function(x, y) {
        var nx = Number(x) || 0;
        var ny = Number(y) || 0;
        curSegs.push([Math.round(lastX), Math.round(lastY), Math.round(nx), Math.round(ny)]);
        lastX = nx;
        lastY = ny;
      },
      stroke: function() {
        if (curSegs.length > 0) {
          items.push({ type: 'stroke', color: mockCtx.strokeStyle, lineWidth: mockCtx.lineWidth, segments: curSegs.slice() });
          curSegs = [];
        }
      },
      fillText: function(text, x, y) {
        items.push({ type: 'text', text: String(text), x: Number(x) || 0, y: Number(y) || 0, color: mockCtx.fillStyle, font: mockCtx.font });
      },
      strokeText: function(text, x, y) {
        items.push({ type: 'text', text: String(text), x: Number(x) || 0, y: Number(y) || 0, color: mockCtx.strokeStyle, font: mockCtx.font });
      },
      save: function(){}, restore: function(){}, arc: function(){}, closePath: function(){}
    };

    try {
      var cleanCode = code.replace(/<\/?script[^>]*>/gi, '');
      var fn = new Function('ctx', 'canvas', cleanCode);
      fn(mockCtx, { width: canvasW || 1280, height: canvasH || 720 });
      if (curSegs.length > 0) {
        items.push({ type: 'stroke', color: mockCtx.strokeStyle, lineWidth: mockCtx.lineWidth, segments: curSegs.slice() });
      }
    } catch (e) {
      var regex = /ctx\s*\.\s*(moveTo|lineTo|fillText)\s*\(([^)]+)\)/g;
      var match;
      while ((match = regex.exec(code)) !== null) {
        var op = match[1];
        var rawArgs = match[2].split(',').map(function(s) { return s.trim().replace(/^['"]|['"]$/g, ''); });
        if (op === 'moveTo') {
          lastX = parseFloat(rawArgs[0]) || 0;
          lastY = parseFloat(rawArgs[1]) || 0;
        } else if (op === 'lineTo') {
          var tx = parseFloat(rawArgs[0]) || 0;
          var ty = parseFloat(rawArgs[1]) || 0;
          curSegs.push([Math.round(lastX), Math.round(lastY), Math.round(tx), Math.round(ty)]);
          lastX = tx;
          lastY = ty;
        } else if (op === 'fillText') {
          if (curSegs.length > 0) {
            items.push({ type: 'stroke', color: '#ff0000', lineWidth: 2, segments: curSegs.slice() });
            curSegs = [];
          }
          items.push({ type: 'text', text: rawArgs[0], x: parseFloat(rawArgs[1]) || 0, y: parseFloat(rawArgs[2]) || 0, color: '#1e293b' });
        }
      }
      if (curSegs.length > 0) {
        items.push({ type: 'stroke', color: '#ff0000', lineWidth: 2, segments: curSegs.slice() });
      }
    }
    return items;
  }

  // ─── Layout Engine ────────────────────────────────────────────────────────

  /**
   * Compiles board data (nodes, edges, notes, heading, or direct strokes)
   * into a list of drawable animation items with layout geometry.
   */
  function compileBoardLayout(board, canvasW, canvasH, opts) {
    opts = opts || {};
    var rc = (typeof window !== 'undefined' && typeof window.rough !== 'undefined' &&
      typeof document !== 'undefined') ? window.rough.canvas(document.createElement('canvas')) : null;
    var gen = rc ? rc.generator : null;

    var items = [];
    var heading = board.heading;
    var slideHeading = (opts.slideHeading || '').trim().toLowerCase();

    // 1. Heading (top-left or centered)
    var hasHeading = false;
    var headingY = 36;
    if (heading && typeof heading === 'string') {
      var headingClean = heading.trim();
      var words = headingClean.split(/\s+/);
      if (words.length <= 5 && headingClean.toLowerCase() !== slideHeading) {
        items.push({
          type: 'heading',
          text: headingClean,
          align: 'left',
          x: 40,
          y: headingY,
          fontSize: 26,
          color: '#1e293b'
        });
        hasHeading = true;
      }
    }

    // Subtitle
    var hasSubheading = false;
    var subY = hasHeading ? 66 : 36;
    if (board.subheading && typeof board.subheading === 'string') {
      items.push({
        type: 'subheading',
        text: board.subheading.trim(),
        align: 'left',
        x: 40,
        y: subY,
        fontSize: 18,
        color: '#475569'
      });
      hasSubheading = true;
    }

    // Underline - positioned cleanly BELOW the lowest heading text
    if (board.underline || ((hasHeading || hasSubheading) && board.underline !== false)) {
      var underlineY = (hasHeading && hasSubheading) ? 86 : 56;
      items.push({
        type: 'underline',
        x1: 40,
        x2: Math.min(canvasW - 40, 320),
        y: underlineY,
        color: '#2563eb',
        width: 3
      });
    }

    // Direct canvas drawing code / script (requested by user)
    var drawScript = board.drawScript || board.canvasCode || board.script || opts.drawScript;
    if (drawScript && typeof drawScript === 'string') {
      var scriptItems = parseCanvasScript(drawScript, canvasW, canvasH);
      if (scriptItems.length > 0) {
        for (var si = 0; si < scriptItems.length; si++) {
          items.push(scriptItems[si]);
        }
        return items;
      }
    }

    // Direct strokes fallback
    if (Array.isArray(board.strokes) && board.strokes.length > 0) {
      for (var sIdx = 0; sIdx < board.strokes.length; sIdx++) {
        var s = board.strokes[sIdx];
        items.push(Object.assign({ type: s.type || 'stroke' }, s));
      }
      return items;
    }

    var nodes = Array.isArray(board.nodes) ? board.nodes.map(function(node) {
      var copy = Object.assign({}, node);
      var label = copy.label || '';
      var labelImpliesTerminator = /^(start|begin|end|stop|finish)\b/i.test(String(label).trim());
      copy.shape = normalizeFlowchartShape(copy.shape || (labelImpliesTerminator ? 'terminator' : 'rect'));
      return copy;
    }) : [];
    var edges = Array.isArray(board.edges) ? board.edges : [];
    var notes = Array.isArray(board.notes) ? board.notes : [];

    var topMargin = 50;
    if (hasHeading && hasSubheading) topMargin = 115;
    else if (hasHeading || hasSubheading) topMargin = 85;

    var bottomMargin = notes.length > 0 ? 60 : 35;
    var availableH = Math.max(220, canvasH - topMargin - bottomMargin);
    var availableW = Math.max(320, canvasW - 80);

    var nodeMap = {};
    var layout = (board.layout || 'horizontal').toLowerCase();
    var nodeCount = nodes.length;

    // Multi-step execution flowchart (un-hardcoded, authentic graph topology)
    if (layout === 'flowchart') {
      var markerColor = board.color || '#ff0000';

      // 1. Clean pseudo-nodes (e.g. 'True'/'False' emitted as standalone nodes)
      var pseudoMap = {};
      for (var p = 0; p < nodes.length; p++) {
        var pLbl = (nodes[p].label || '').trim().toLowerCase();
        var pId = String(nodes[p].id || '').trim().toLowerCase();
        var isBranchToken = pLbl === 'true' || pLbl === 'false' || pLbl === 'yes' || pLbl === 'no';
        var isUnlabeledBranchId = !pLbl && (pId === 'true' || pId === 'false' || pId === 'yes' || pId === 'no');
        if (isBranchToken || isUnlabeledBranchId) {
          pseudoMap[String(nodes[p].id)] = pLbl || pId;
        }
      }

      var cleanNodes = [];
      for (var fn = 0; fn < nodes.length; fn++) {
        if (!pseudoMap[String(nodes[fn].id)]) {
          cleanNodes.push(nodes[fn]);
        }
      }

      // 2. Clean and redirect edges, preserving real labels
      var cleanEdges = [];
      for (var ce = 0; ce < edges.length; ce++) {
        var eRaw = edges[ce];
        var fromStr = String(eRaw.from);
        var toStr = String(eRaw.to);
        var edgeLabel = eRaw.label || '';

        if (pseudoMap[fromStr]) {
          edgeLabel = edgeLabel || (pseudoMap[fromStr] === 'true' ? 'True' : 'False');
          for (var pe = 0; pe < edges.length; pe++) {
            if (String(edges[pe].to) === fromStr && !pseudoMap[String(edges[pe].from)]) {
              fromStr = String(edges[pe].from);
              break;
            }
          }
        }
        if (pseudoMap[toStr]) {
          edgeLabel = edgeLabel || (pseudoMap[toStr] === 'true' ? 'True' : 'False');
          for (var pe2 = 0; pe2 < edges.length; pe2++) {
            if (String(edges[pe2].from) === toStr && !pseudoMap[String(edges[pe2].to)]) {
              toStr = String(edges[pe2].to);
              break;
            }
          }
        }

        if (!pseudoMap[fromStr] && !pseudoMap[toStr] && fromStr !== toStr) {
          var isDup = false;
          for (var cd = 0; cd < cleanEdges.length; cd++) {
            if (cleanEdges[cd].from === fromStr && cleanEdges[cd].to === toStr) {
              if (edgeLabel && !cleanEdges[cd].label) cleanEdges[cd].label = edgeLabel;
              isDup = true;
              break;
            }
          }
          if (!isDup) {
            cleanEdges.push({
              from: fromStr,
              to: toStr,
              label: edgeLabel,
              arrow: eRaw.arrow !== false,
              sentenceIndex: eRaw.sentenceIndex
            });
          }
        }
      }

      // If no explicit edges exist, connect sequentially
      if (cleanEdges.length === 0 && cleanNodes.length > 1) {
        for (var eq = 0; eq < cleanNodes.length - 1; eq++) {
          cleanEdges.push({
            from: String(cleanNodes[eq].id),
            to: String(cleanNodes[eq + 1].id),
            arrow: true
          });
        }
      }

      // 3. Dynamic Topological Layer Assignment (DAG Ranking - NO HARDCODING)
      var inDegree = {};
      var adj = {};
      for (var ni = 0; ni < cleanNodes.length; ni++) {
        var idStr = String(cleanNodes[ni].id);
        inDegree[idStr] = 0;
        adj[idStr] = [];
      }
      for (var ei = 0; ei < cleanEdges.length; ei++) {
        var fromS = cleanEdges[ei].from;
        var toS = cleanEdges[ei].to;
        if (adj[fromS]) adj[fromS].push(toS);
        if (inDegree[toS] !== undefined) inDegree[toS]++;
      }

      // Detect cycle back-edges using DFS
      var visited = {};
      var recStack = {};
      var backEdges = {};
      function dfsCycle(u) {
        visited[u] = true;
        recStack[u] = true;
        var neighbors = adj[u] || [];
        for (var nbi = 0; nbi < neighbors.length; nbi++) {
          var v = neighbors[nbi];
          if (!visited[v]) {
            dfsCycle(v);
          } else if (recStack[v]) {
            backEdges[u + '->' + v] = true;
          }
        }
        recStack[u] = false;
      }
      for (var ci = 0; ci < cleanNodes.length; ci++) {
        var rootId = String(cleanNodes[ci].id);
        if (!visited[rootId]) dfsCycle(rootId);
      }

      // Assign ranks via BFS forward traversal
      var ranks = {};
      var queue = [];
      for (var di = 0; di < cleanNodes.length; di++) {
        var dId = String(cleanNodes[di].id);
        var dLbl = (cleanNodes[di].label || '').toLowerCase();
        if (inDegree[dId] === 0 || /start|begin/i.test(dLbl) || dId === 'A' || dId === 'start') {
          ranks[dId] = 0;
          queue.push(dId);
        }
      }
      if (queue.length === 0 && cleanNodes.length > 0) {
        ranks[String(cleanNodes[0].id)] = 0;
        queue.push(String(cleanNodes[0].id));
      }

      while (queue.length > 0) {
        var curr = queue.shift();
        var curRank = ranks[curr] || 0;
        var nbrs = adj[curr] || [];
        for (var n = 0; n < nbrs.length; n++) {
          var nextNode = nbrs[n];
          if (!backEdges[curr + '->' + nextNode]) {
            var nextRank = curRank + 1;
            if (ranks[nextNode] === undefined || nextRank > ranks[nextNode]) {
              ranks[nextNode] = nextRank;
              queue.push(nextNode);
            }
          }
        }
      }

      var maxR = 0;
      for (var rk in ranks) {
        if (ranks[rk] > maxR) maxR = ranks[rk];
      }
      for (var un = 0; un < cleanNodes.length; un++) {
        var uId = String(cleanNodes[un].id);
        if (ranks[uId] === undefined) {
          ranks[uId] = /end|stop|finish/i.test(cleanNodes[un].label || '') ? maxR + 1 : maxR;
        }
      }

      // Group nodes into layers
      var layers = [];
      for (var li = 0; li < cleanNodes.length; li++) {
        var nCand = cleanNodes[li];
        var rVal = ranks[String(nCand.id)] || 0;
        while (layers.length <= rVal) layers.push([]);
        layers[rVal].push(nCand);
      }

      var totalLayers = layers.length;
      var slotH = Math.max(1, Math.min(85, Math.floor(availableH / Math.max(1, totalLayers))));
      var startY = topMargin + 10;
      var cx = canvasW / 2;

      // 4. Position nodes
      for (var lyr = 0; lyr < totalLayers; lyr++) {
        var layerNodes = layers[lyr];
        var countInLayer = layerNodes.length;
        var curY = startY + lyr * slotH;

        for (var col = 0; col < countInLayer; col++) {
          var nd = layerNodes[col];
          var lbl = nd.label || '';
          var colW = availableW / Math.max(1, countInLayer);
          var metrics = getFlowchartNodeMetrics(
            nd.shape,
            lbl,
            Math.max(12, colW - 20),
            Math.max(1, slotH - 10)
          );
          var nW = metrics.w;
          var nH = metrics.h;
          var nX = 40 + col * colW + (colW - nW) / 2;

          var compiledNode = {
            id: String(nd.id),
            label: lbl,
            lines: metrics.lines,
            fontSize: metrics.fontSize,
            shape: nd.shape,
            x: nX,
            y: curY + Math.floor((slotH - nH) / 2),
            w: nW,
            h: nH,
            color: nd.color || markerColor,
            sentenceIndex: nd.sentenceIndex
          };
          nodeMap[compiledNode.id] = compiledNode;
          items.push(Object.assign({ type: 'node' }, compiledNode));
        }
      }

      // 5. Connect edges STRICTLY based on Gemini's actual edges
      for (var ceIdx = 0; ceIdx < cleanEdges.length; ceIdx++) {
        var edgeObj = cleanEdges[ceIdx];
        var fromN = nodeMap[edgeObj.from];
        var toN = nodeMap[edgeObj.to];
        if (!fromN || !toN) continue;

        var rFrom = ranks[edgeObj.from] !== undefined ? ranks[edgeObj.from] : 0;
        var rTo = ranks[edgeObj.to] !== undefined ? ranks[edgeObj.to] : 0;
        var edgeColor = edgeObj.color || markerColor;

        if (rTo <= rFrom || backEdges[edgeObj.from + '->' + edgeObj.to]) {
          // Loopback back-edge: route along the side that matches the from-node position
          var fromCenterX = fromN.x + fromN.w / 2;
          if (fromCenterX < cx) {
            // Loop back along the left track
            var minLeft = Math.min(fromN.x, toN.x);
            for (var rk = Math.min(rTo, rFrom); rk <= Math.max(rTo, rFrom); rk++) {
              var layerNodes = layers[rk] || [];
              for (var lni = 0; lni < layerNodes.length; lni++) {
                var lnObj = nodeMap[layerNodes[lni].id];
                if (lnObj && (lnObj.x + lnObj.w / 2) <= cx) minLeft = Math.min(minLeft, lnObj.x);
              }
            }
            var trackL = minLeft - 35;
            var fromLoopStart = getFlowchartNodeBoundaryPoint(fromN, trackL, fromN.y + fromN.h / 2);
            var toLoopEnd = getFlowchartNodeBoundaryPoint(toN, trackL, toN.y + toN.h / 2);
            items.push({
              type: 'edge', from: edgeObj.from, to: edgeObj.to,
              label: edgeObj.label || '',
              points: [
                fromLoopStart,
                { x: trackL, y: fromN.y + fromN.h / 2 },
                { x: trackL, y: toN.y + toN.h / 2 },
                toLoopEnd
              ],
              arrow: true, color: edgeColor, sentenceIndex: edgeObj.sentenceIndex
            });
          } else {
            // Loop back along the right track
            var maxRight = Math.max(fromN.x + fromN.w, toN.x + toN.w);
            for (var rk2 = Math.min(rTo, rFrom); rk2 <= Math.max(rTo, rFrom); rk2++) {
              var layerNodes2 = layers[rk2] || [];
              for (var lni2 = 0; lni2 < layerNodes2.length; lni2++) {
                var lnObj2 = nodeMap[layerNodes2[lni2].id];
                if (lnObj2 && (lnObj2.x + lnObj2.w / 2) >= cx) maxRight = Math.max(maxRight, lnObj2.x + lnObj2.w);
              }
            }
            var trackR = maxRight + 35;
            var fromLoopStartR = getFlowchartNodeBoundaryPoint(fromN, trackR, fromN.y + fromN.h / 2);
            var toLoopEndR = getFlowchartNodeBoundaryPoint(toN, trackR, toN.y + toN.h / 2);
            items.push({
              type: 'edge', from: edgeObj.from, to: edgeObj.to,
              label: edgeObj.label || '',
              points: [
                fromLoopStartR,
                { x: trackR, y: fromN.y + fromN.h / 2 },
                { x: trackR, y: toN.y + toN.h / 2 },
                toLoopEndR
              ],
              arrow: true, color: edgeColor, sentenceIndex: edgeObj.sentenceIndex
            });
          }
        } else if (rTo > rFrom + 1 && Math.abs(fromN.x - toN.x) < 20) {
          // Bypass skipping levels: route around the left side of all intermediate nodes
          var minLeft = Math.min(fromN.x, toN.x);
          for (var rk = rFrom; rk <= rTo; rk++) {
            var layerNodes = layers[rk] || [];
            for (var lni = 0; lni < layerNodes.length; lni++) {
              var lnObj = nodeMap[layerNodes[lni].id];
              if (lnObj) minLeft = Math.min(minLeft, lnObj.x);
            }
          }
          var trackL = minLeft - 35;
          var fromBypassStart = getFlowchartNodeBoundaryPoint(fromN, trackL, fromN.y + fromN.h / 2);
          var toBypassEnd = getFlowchartNodeBoundaryPoint(toN, trackL, toN.y + toN.h / 2);
          items.push({
            type: 'edge', from: edgeObj.from, to: edgeObj.to,
            label: edgeObj.label || '',
            points: [
              fromBypassStart,
              { x: trackL, y: fromN.y + fromN.h / 2 },
              { x: trackL, y: toN.y + toN.h / 2 },
              toBypassEnd
            ],
            arrow: true, color: edgeColor, sentenceIndex: edgeObj.sentenceIndex
          });
        } else {
          // Direct forward edge
          var fromCenter = { x: fromN.x + fromN.w / 2, y: fromN.y + fromN.h / 2 };
          var toCenter = { x: toN.x + toN.w / 2, y: toN.y + toN.h / 2 };
          var startPoint = getFlowchartNodeBoundaryPoint(fromN, toCenter.x, toCenter.y);
          var endPoint = getFlowchartNodeBoundaryPoint(toN, fromCenter.x, fromCenter.y);

          items.push({
            type: 'edge', from: edgeObj.from, to: edgeObj.to,
            label: edgeObj.label || '',
            x1: startPoint.x, y1: startPoint.y,
            x2: endPoint.x, y2: endPoint.y,
            arrow: true, color: edgeColor, sentenceIndex: edgeObj.sentenceIndex
          });
        }
      }

      return items;
    } else if (nodeCount >= 6 && layout === 'vertical') {
      var half = Math.ceil(nodeCount / 2);
      var colW = Math.floor((availableW - 50) / 2);
      var nW = Math.min(320, colW);
      var nH = Math.min(65, Math.floor((availableH - (half - 1) * 14) / half));

      for (var ni = 0; ni < nodeCount; ni++) {
        var rawN = nodes[ni];
        var col = Math.floor(ni / half);
        var row = ni % half;
        var posX = 40 + col * (colW + 50) + (colW - nW) / 2;
        var posY = topMargin + row * (nH + 14);

        var multiShape = normalizeFlowchartShape(rawN.shape);
        var multiMetrics = getFlowchartNodeMetrics(multiShape, rawN.label || '', nW, nH);
        var nObjMulti = {
          id: String(rawN.id || 'node_' + ni),
          label: rawN.label || '',
          lines: multiMetrics.lines,
          fontSize: multiMetrics.fontSize,
          shape: multiShape,
          x: posX + (nW - multiMetrics.w) / 2,
          y: posY + (nH - multiMetrics.h) / 2,
          w: multiMetrics.w,
          h: multiMetrics.h,
          color: multiShape === 'diamond' ? '#ea580c' : (rawN.color || '#2563eb'),
          fill: rawN.fill || 'rgba(37, 99, 235, 0.05)',
          sentenceIndex: rawN.sentenceIndex
        };
        nodeMap[nObjMulti.id] = nObjMulti;
        items.push(Object.assign({ type: 'node' }, nObjMulti));
      }

      // If no explicit edges were provided for multi-step, connect sequentially
      if (edges.length === 0) {
        for (var ei = 0; ei < nodeCount - 1; ei++) {
          edges.push({
            from: String(nodes[ei].id || 'node_' + ei),
            to: String(nodes[ei + 1].id || 'node_' + (ei + 1)),
            arrow: true
          });
        }
      }
    } else {
      // Standard responsive auto-layout
      var defaultGap = 40;
      if (nodeCount <= 2) defaultGap = 60;
      else if (nodeCount === 3) defaultGap = 45;
      else if (nodeCount === 4) defaultGap = 32;
      else defaultGap = 20;

      var computedNodeW;
      var computedNodeH;

      if (layout === 'horizontal' || layout === 'array') {
        var hGap = (nodeCount <= 2) ? 40 : (nodeCount === 3 ? 30 : (nodeCount === 4 ? 22 : 16));
        var availableRowW = Math.max(300, canvasW - 80);
        var maxWPerNode = Math.floor((availableRowW - (nodeCount - 1) * hGap) / Math.max(1, nodeCount));
        // Keep a comfortable minimum for ordinary rows, but let crowded
        // rows shrink enough to stay inside the canvas without overlap.
        var minNodeW = nodeCount > 8 ? 72 : 105;
        computedNodeW = Math.min(220, Math.max(minNodeW, maxWPerNode));
        computedNodeH = Math.min(125, Math.max(85, Math.floor(availableH * 0.28)));
      } else if (layout === 'vertical' || layout === 'stack') {
        computedNodeW = Math.min(360, Math.max(220, Math.floor(availableW * 0.70)));
        var maxHPerNode = Math.floor((availableH - (nodeCount - 1) * defaultGap) / Math.max(1, nodeCount));
        computedNodeH = Math.min(115, Math.max(75, maxHPerNode));
      } else {
        var cols = nodeCount > 4 ? 3 : 2;
        var cellW = availableW / cols;
        var cellH = Math.min(140, availableH / Math.ceil(nodeCount / cols));
        computedNodeW = Math.min(240, Math.max(150, cellW - 35));
        computedNodeH = Math.min(110, Math.max(80, cellH - 20));
      }

      for (var i = 0; i < nodeCount; i++) {
        var n = nodes[i];
        var hasCustomW = typeof n.w === 'number' && n.w > 0;
        var hasCustomH = typeof n.h === 'number' && n.h > 0;
        var nodeW = hasCustomW ? n.w : computedNodeW;
        var nodeH = hasCustomH ? n.h : computedNodeH;

        if (!hasCustomW && (n.shape === 'ellipse' || n.shape === 'circle')) {
          nodeW = Math.min(Math.floor((availableW - (nodeCount - 1) * defaultGap) / Math.max(1, nodeCount)), Math.round(nodeW * 1.05));
          nodeH = Math.round(nodeH * 1.05);
        }

        var nodeX = n.x;
        var nodeY = n.y;

        if (typeof nodeX !== 'number' || typeof nodeY !== 'number') {
          if (layout === 'horizontal' || layout === 'array') {
            var actualGap = Math.max(14, Math.floor((availableW - nodeCount * nodeW) / Math.max(1, nodeCount - 1)));
            var totalRowW = nodeCount * nodeW + (nodeCount - 1) * actualGap;
            var startX = Math.max(25, (canvasW - totalRowW) / 2);
            if (startX + totalRowW > canvasW - 20) {
              startX = Math.max(20, canvasW - totalRowW - 20);
            }
            nodeX = startX + i * (nodeW + actualGap);
            nodeY = topMargin + (availableH - nodeH) / 2;
          } else if (layout === 'vertical' || layout === 'stack') {
            var actualGapV = Math.max(16, Math.floor((availableH - nodeCount * nodeH) / Math.max(1, nodeCount - 1)));
            var totalColH = nodeCount * nodeH + (nodeCount - 1) * actualGapV;
            var startY = topMargin + Math.max(15, (availableH - totalColH) / 2);
            nodeX = (canvasW - nodeW) / 2;
            nodeY = startY + i * (nodeH + actualGapV);
          } else {
            var gCols = nodeCount > 4 ? 3 : 2;
            var cIdx = i % gCols;
            var rIdx = Math.floor(i / gCols);
            var gCellW = availableW / gCols;
            var gCellH = Math.min(140, availableH / Math.ceil(nodeCount / gCols));
            nodeX = 40 + cIdx * gCellW + (gCellW - nodeW) / 2;
            nodeY = topMargin + rIdx * gCellH + (gCellH - nodeH) / 2;
          }
        }

        var normalizedShape = normalizeFlowchartShape(n.shape);
        var nodeMetrics = getFlowchartNodeMetrics(normalizedShape, n.label || '', nodeW, nodeH);
        var finalNodeW = hasCustomW ? nodeW : nodeMetrics.w;
        var finalNodeH = hasCustomH ? nodeH : nodeMetrics.h;
        var nodeObj = {
          id: String(n.id || 'node_' + i),
          label: n.label || '',
          lines: nodeMetrics.lines,
          fontSize: nodeMetrics.fontSize,
          shape: normalizedShape,
          x: nodeX + (nodeW - finalNodeW) / 2,
          y: nodeY + (nodeH - finalNodeH) / 2,
          w: finalNodeW,
          h: finalNodeH,
          color: normalizedShape === 'diamond' ? '#ea580c' : (n.color || '#2563eb'),
          fill: n.fill || 'rgba(37, 99, 235, 0.05)',
          sentenceIndex: n.sentenceIndex
        };

        nodeMap[nodeObj.id] = nodeObj;
        items.push(Object.assign({ type: 'node' }, nodeObj));
      }
    }

    // Connectors / Edges
    for (var e = 0; e < edges.length; e++) {
      var edge = edges[e];
      var fromNode = nodeMap[String(edge.from)];
      var toNode = nodeMap[String(edge.to)];
      if (!fromNode || !toNode) continue;

      var x1 = fromNode.x + fromNode.w / 2;
      var y1 = fromNode.y + fromNode.h / 2;
      var x2 = toNode.x + toNode.w / 2;
      var y2 = toNode.y + toNode.h / 2;

      var edgeStart = getFlowchartNodeBoundaryPoint(fromNode, x2, y2);
      var edgeEnd = getFlowchartNodeBoundaryPoint(toNode, x1, y1);

      items.push({
        type: 'edge',
        from: edge.from,
        to: edge.to,
        label: edge.label || '',
        x1: edgeStart.x,
        y1: edgeStart.y,
        x2: edgeEnd.x,
        y2: edgeEnd.y,
        arrow: edge.arrow !== false,
        color: edge.color || '#64748b',
        sentenceIndex: edge.sentenceIndex
      });
    }

    // Notes
    for (var m = 0; m < notes.length; m++) {
      var note = notes[m];
      var noteX = typeof note.x === 'number' ? note.x : (canvasW / 2);
      var noteY = typeof note.y === 'number' ? note.y : (canvasH - 35 - m * 28);
      items.push({
        type: 'note',
        text: note.text || '',
        x: noteX,
        y: noteY,
        color: note.color || '#4f46e5',
        fontSize: note.fontSize || 20,
        sentenceIndex: note.sentenceIndex
      });
    }

    return items;
  }

  // ─── Animation Sequence Builder ───────────────────────────────────────────

  function buildAnimationSteps(items, canvasW, canvasH, styleOpts, rng) {
    styleOpts = styleOpts || resolveStyle({});
    rng = rng || createRng(styleOpts.seed);

    var steps = [];
    var shapeCompleteAt = 0.30;
    var toolArrivalAt = 0.43;
    var toolClickEndAt = 0.47;
    var textEntryStartAt = 0.60;

    function getToolCursorMotion(t, startPoint, labelPoint) {
      if (t <= shapeCompleteAt || t >= textEntryStartAt) return null;
      if (t < toolArrivalAt) {
        return {
          from: startPoint,
          to: 'tool',
          progress: (t - shapeCompleteAt) / (toolArrivalAt - shapeCompleteAt)
        };
      }
      if (t < toolClickEndAt) {
        return {
          from: 'tool',
          to: 'tool',
          progress: 1,
          clicking: true
        };
      }
      return {
        from: 'tool',
        to: labelPoint,
        progress: (t - toolClickEndAt) / (textEntryStartAt - toolClickEndAt)
      };
    }

    for (var i = 0; i < items.length; i++) {
      var item = items[i];

      if (item.type === 'heading' || item.type === 'subheading') {
        (function(it) {
          steps.push({
            id: it.type + '_' + i,
            sentenceIndex: it.sentenceIndex,
            draw: function(ctx, t) {
              ctx.save();
              ctx.font = (it.type === 'heading' ? '700 ' : '600 ') + it.fontSize + 'px "Outfit", "Inter", sans-serif';
              ctx.fillStyle = it.color;
              var isLeft = it.align === 'left';
              ctx.textAlign = isLeft ? 'left' : 'center';
              ctx.textBaseline = 'middle';
              var chars = Math.max(1, Math.floor(t * it.text.length));
              var revealed = it.text.substring(0, chars);
              var drawX = isLeft ? it.x : (canvasW / 2);
              ctx.fillText(revealed, drawX, it.y);

              var w = ctx.measureText(revealed).width;
              var tipX = isLeft ? (drawX + w) : (drawX + w / 2);
              ctx.restore();
              return { x: tipX, y: it.y };
            }
          });
        })(item);
      } else if (item.type === 'underline') {
        (function(it) {
          var uOpts = Object.assign({}, styleOpts, {
            bowing: styleOpts.bowing * 0.7,
            roughness: styleOpts.roughness * 0.65
          });
          var pts = generateHandDrawnLine(it.x1, it.y, it.x2, it.y, uOpts, rng);

          steps.push({
            id: 'underline_' + i,
            sentenceIndex: it.sentenceIndex,
            draw: function(ctx, t) {
              return drawPointPath(ctx, pts, t, it.color || '#2563eb', it.width || 3);
            }
          });
        })(item);
      } else if (item.type === 'node') {
        (function(it) {
          var shape = normalizeFlowchartShape(it.shape);
          var linesToDraw = (it.lines && it.lines.length > 0) ? it.lines : [it.label || ''];
          var hasLabel = !!linesToDraw[0];
          var markerColor = it.color || '#ff0000';
          var shapeStrokes = generateShakyFlowchartShapeStrokes(shape, it.x, it.y, it.w, it.h, markerColor, rng);

          var allSegs = [];
          for (var s = 0; s < shapeStrokes.length; s++) {
            allSegs = allSegs.concat(shapeStrokes[s].segments);
          }

          var shapeEnd = allSegs.length > 0 ?
            { x: allSegs[allSegs.length - 1][2], y: allSegs[allSegs.length - 1][3] } :
            { x: it.x + it.w / 2, y: it.y + it.h / 2 };
          var labelPosition = { x: it.x + it.w / 2, y: it.y + it.h / 2 };

          steps.push({
            id: it.id,
            sentenceIndex: it.sentenceIndex,
            durationWeight: hasLabel ? 1.5 : 1,
            activeToolAt: function(t) {
              return hasLabel && t >= toolArrivalAt + (toolClickEndAt - toolArrivalAt) / 2 ? 'text' : 'pencil';
            },
            cursorMotionAt: function(t) {
              return hasLabel ? getToolCursorMotion(t, shapeEnd, labelPosition) : null;
            },
            draw: function(ctx, t) {
              ctx.save();
              var tip = null;

              // Finish the outline before moving the cursor to Paint's Text tool.
              var shapeT = Math.min(1, t / (hasLabel ? shapeCompleteAt : 0.45));
              if (shapeT > 0 && allSegs.length > 0) {
                var visibleCount = Math.max(1, Math.floor(shapeT * allSegs.length));
                ctx.beginPath();
                ctx.strokeStyle = markerColor;
                ctx.lineWidth = 2;
                ctx.lineCap = 'round';
                ctx.lineJoin = 'round';
                for (var si = 0; si < visibleCount; si++) {
                  var seg = allSegs[si];
                  ctx.moveTo(seg[0], seg[1]);
                  ctx.lineTo(seg[2], seg[3]);
                  tip = { x: seg[2], y: seg[3] };
                }
                ctx.stroke();
              }

              // Type only after the cursor has selected the Text tool and returned to the shape.
              if (t > textEntryStartAt && hasLabel) {
                var textT = Math.min(1, (t - textEntryStartAt) / (1 - textEntryStartAt));
                var midX = it.x + it.w / 2;
                var midY = it.y + it.h / 2;
                var fs = it.fontSize || (linesToDraw.length > 1 ? 16 : 18);
                var fontFam = 'Arial, Helvetica, sans-serif';
                ctx.font = '500 ' + fs + 'px ' + fontFam;
                var maxTextWidth = it.w * shapeTextWidthRatio(shape) - 12;
                var longestLine = 0;
                for (var widthIdx = 0; widthIdx < linesToDraw.length; widthIdx++) {
                  longestLine = Math.max(longestLine, ctx.measureText(linesToDraw[widthIdx]).width);
                }
                while (fs > 8 && (longestLine > maxTextWidth || linesToDraw.length * fs * 1.35 > it.h - 8)) {
                  fs--;
                  ctx.font = '500 ' + fs + 'px ' + fontFam;
                  longestLine = 0;
                  for (var shrinkIdx = 0; shrinkIdx < linesToDraw.length; shrinkIdx++) {
                    longestLine = Math.max(longestLine, ctx.measureText(linesToDraw[shrinkIdx]).width);
                  }
                }
                ctx.fillStyle = '#1e293b';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';

                var totalChars = 0;
                for (var cIdx = 0; cIdx < linesToDraw.length; cIdx++) {
                  totalChars += linesToDraw[cIdx].length;
                }
                var charsToReveal = Math.max(1, Math.floor(textT * totalChars));
                var charsRemaining = charsToReveal;

                var lineHeight = Math.round(fs * 1.35);
                var totalBlockH = (linesToDraw.length - 1) * lineHeight;
                var startY = midY - (totalBlockH / 2);
                var visibleLines = [];
                var caretX = midX;
                var caretY = startY;

                for (var lineIdx = 0; lineIdx < linesToDraw.length; lineIdx++) {
                  var lineStr = linesToDraw[lineIdx];
                  var lineY = startY + lineIdx * lineHeight;
                  if (charsRemaining > 0) {
                    var curLineChars = Math.min(lineStr.length, charsRemaining);
                    var sub = lineStr.substring(0, curLineChars);
                    var wPartial = ctx.measureText(sub).width;
                    visibleLines.push(sub);
                    caretX = midX + wPartial / 2;
                    caretY = lineY;
                    charsRemaining -= curLineChars;
                  } else {
                    visibleLines.push('');
                  }
                }

                var boxWidth = Math.max(12, Math.min(Math.max(12, maxTextWidth), longestLine + 14));
                var boxHeight = Math.min(Math.max(12, it.h - 6), linesToDraw.length * lineHeight + 8);
                var boxX = midX - boxWidth / 2;
                var boxY = startY - lineHeight / 2 - 4;
                var showTextBox = textT < 1 && boxHeight >= 12;
                if (showTextBox) drawTextEntryFrame(ctx, boxX, boxY, boxWidth, boxHeight);

                for (var visibleIdx = 0; visibleIdx < visibleLines.length; visibleIdx++) {
                  if (visibleLines[visibleIdx]) {
                    ctx.fillText(visibleLines[visibleIdx], midX, startY + visibleIdx * lineHeight);
                  }
                }
                if (showTextBox) drawTextEntryCaret(ctx, caretX, caretY, lineHeight);
              }

              ctx.restore();
              return hasLabel ? (t > shapeCompleteAt ? null : tip) : (t > 0.45 ? null : tip);
            }
          });
        })(item);
      } else if (item.type === 'edge') {
        (function(it) {
          var arrowColor = it.color || '#ff0000';
          var arrowStrokes;
          if (Array.isArray(it.points) && it.points.length >= 2) {
            arrowStrokes = generateShakyPolylineArrowStrokes(it.points, arrowColor, rng);
          } else {
            arrowStrokes = generateShakyArrowStrokes(it.x1, it.y1, it.x2, it.y2, arrowColor, rng);
          }
          var allSegs = [];
          for (var as = 0; as < arrowStrokes.length; as++) {
            allSegs = allSegs.concat(arrowStrokes[as].segments);
          }

          function getLabelPosition() {
            if (typeof it.labelX === 'number' && typeof it.labelY === 'number') {
              return { x: it.labelX, y: it.labelY };
            }
            if (Array.isArray(it.points) && it.points.length >= 2) {
              var longestSegment = 0;
              var longestLength = -1;
              for (var pointIndex = 0; pointIndex < it.points.length - 1; pointIndex++) {
                var segmentDx = it.points[pointIndex + 1].x - it.points[pointIndex].x;
                var segmentDy = it.points[pointIndex + 1].y - it.points[pointIndex].y;
                var segmentLength = segmentDx * segmentDx + segmentDy * segmentDy;
                if (segmentLength >= longestLength) {
                  longestLength = segmentLength;
                  longestSegment = pointIndex;
                }
              }
              var segmentStart = it.points[longestSegment];
              var segmentEnd = it.points[longestSegment + 1];
              return {
                x: (segmentStart.x + segmentEnd.x) / 2 + 10,
                y: (segmentStart.y + segmentEnd.y) / 2 - 12
              };
            }
            return { x: (it.x1 + it.x2) / 2 + 10, y: (it.y1 + it.y2) / 2 - 10 };
          }

          var arrowEnd = allSegs.length > 0 ?
            { x: allSegs[allSegs.length - 1][2], y: allSegs[allSegs.length - 1][3] } :
            { x: (it.x1 + it.x2) / 2, y: (it.y1 + it.y2) / 2 };
          var branchLabelPosition = it.label ? getLabelPosition() : null;

          steps.push({
            id: 'edge_' + it.from + '_' + it.to,
            sentenceIndex: it.sentenceIndex,
            durationWeight: it.label ? 1.5 : 1,
            activeToolAt: function(t) {
              return it.label && t >= toolArrivalAt + (toolClickEndAt - toolArrivalAt) / 2 ? 'text' : 'pencil';
            },
            cursorMotionAt: function(t) {
              return it.label ? getToolCursorMotion(t, arrowEnd, branchLabelPosition) : null;
            },
            draw: function(ctx, t) {
              ctx.save();
              var tip = null;
              var arrowT = it.label ? Math.min(1, t / shapeCompleteAt) : t;
              if (arrowT > 0 && allSegs.length > 0) {
                var visibleCount = Math.max(1, Math.floor(arrowT * allSegs.length));
                ctx.beginPath();
                ctx.strokeStyle = arrowColor;
                ctx.lineWidth = 2;
                ctx.lineCap = 'round';
                ctx.lineJoin = 'round';
                for (var si = 0; si < visibleCount; si++) {
                  var seg = allSegs[si];
                  ctx.moveTo(seg[0], seg[1]);
                  ctx.lineTo(seg[2], seg[3]);
                  tip = { x: seg[2], y: seg[3] };
                }
                ctx.stroke();
              }

              // Type branch labels with the same standard text-box treatment.
              if (it.label && t > textEntryStartAt) {
                var midX = branchLabelPosition.x;
                var midY = branchLabelPosition.y;
                ctx.font = '500 15px Arial, Helvetica, sans-serif';
                ctx.fillStyle = arrowColor;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                var labelT = Math.min(1, (t - textEntryStartAt) / (1 - textEntryStartAt));
                var labelChars = Math.max(1, Math.floor(labelT * it.label.length));
                var visibleLabel = it.label.substring(0, labelChars);
                var labelWidth = ctx.measureText(it.label).width;
                var entryWidth = labelWidth + 14;
                var entryHeight = 24;
                var entryX = midX - entryWidth / 2;
                var entryY = midY - entryHeight / 2;
                var showLabelBox = labelT < 1;
                if (showLabelBox) drawTextEntryFrame(ctx, entryX, entryY, entryWidth, entryHeight);
                ctx.fillText(visibleLabel, midX, midY);
                if (showLabelBox) {
                  drawTextEntryCaret(ctx, midX + ctx.measureText(visibleLabel).width / 2, midY, 18);
                }
              }

              ctx.restore();
              return it.label ? (t > shapeCompleteAt ? null : tip) : tip;
            }
          });
        })(item);
      } else if (item.type === 'stroke' || Array.isArray(item.segments)) {
        (function(it) {
          var segs = it.segments || [];
          var color = it.color || '#ff0000';
          var lineWidth = it.lineWidth || 2;

          steps.push({
            id: it.id || ('stroke_' + i),
            sentenceIndex: it.sentenceIndex,
            draw: function(ctx, t) {
              if (!segs || segs.length === 0 || t <= 0) return null;
              ctx.save();
              ctx.strokeStyle = color;
              ctx.lineWidth = lineWidth;
              ctx.lineCap = 'round';
              ctx.lineJoin = 'round';

              var visibleCount = Math.max(1, Math.floor(t * segs.length));
              ctx.beginPath();
              var tip = null;
              for (var s = 0; s < visibleCount; s++) {
                var seg = segs[s];
                ctx.moveTo(seg[0], seg[1]);
                ctx.lineTo(seg[2], seg[3]);
                tip = { x: seg[2], y: seg[3] };
              }
              ctx.stroke();
              ctx.restore();
              return tip;
            }
          });
        })(item);
      } else if (item.type === 'note') {
        (function(it) {
          steps.push({
            id: 'note_' + i,
            sentenceIndex: it.sentenceIndex,
            draw: function(ctx, t) {
              ctx.save();
              ctx.font = '500 ' + it.fontSize + 'px "Outfit", "Inter", sans-serif';
              ctx.fillStyle = it.color;
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              var chars = Math.max(1, Math.floor(t * it.text.length));
              var sub = it.text.substring(0, chars);
              ctx.fillText(sub, it.x, it.y);
              var w = ctx.measureText(sub).width;
              ctx.restore();
              return { x: it.x + w / 2, y: it.y };
            }
          });
        })(item);
      } else if (item.type === 'rect') {
        (function(it) {
          var pts = generateHandDrawnRect(it.x, it.y, it.w, it.h, styleOpts, rng);
          steps.push({
            id: it.id || 'rect_' + i,
            sentenceIndex: it.sentenceIndex,
            draw: function(ctx, t) {
              if (it.fill && t >= 0.85) {
                ctx.save();
                ctx.fillStyle = it.fill;
                ctx.beginPath();
                ctx.moveTo(pts[0].x, pts[0].y);
                for (var f = 1; f < pts.length; f++) ctx.lineTo(pts[f].x, pts[f].y);
                ctx.closePath();
                ctx.fill();
                ctx.restore();
              }
              return drawPointPath(ctx, pts, t, it.color || '#2563eb', it.width || 2);
            }
          });
        })(item);
      } else if (item.type === 'text') {
        (function(it) {
          steps.push({
            id: it.id || 'text_' + i,
            sentenceIndex: it.sentenceIndex,
            draw: function(ctx, t) {
              ctx.save();
              var fs = it.fontSize || 24;
              ctx.font = (it.fontWeight || '600') + ' ' + fs + 'px "Outfit", "Inter", sans-serif';
              ctx.fillStyle = it.color || '#0f172a';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              var c = Math.max(1, Math.floor(t * (it.text || '').length));
              var sub = (it.text || '').substring(0, c);
              ctx.fillText(sub, it.x, it.y);
              var w = ctx.measureText(sub).width;
              ctx.restore();
              return { x: it.x + w / 2, y: it.y };
            }
          });
        })(item);
      } else if (item.type === 'arrow' || item.type === 'line') {
        (function(it) {
          var pts = generateHandDrawnLine(it.x1, it.y1, it.x2, it.y2, styleOpts, rng);
          steps.push({
            id: it.id || 'line_' + i,
            sentenceIndex: it.sentenceIndex,
            draw: function(ctx, t) {
              var tip = drawPointPath(ctx, pts, t, it.color || '#2563eb', it.width || 2);
              if (it.type === 'arrow' && t >= 0.88) {
                var pEnd = pts[pts.length - 1];
                var pPrev = pts[Math.max(0, pts.length - 3)];
                drawArrowhead(ctx, pPrev.x, pPrev.y, pEnd.x, pEnd.y, 12, it.color || '#2563eb');
              }
              return tip;
            }
          });
        })(item);
      } else if (item.type === 'ellipse') {
        (function(it) {
          var pts = generateHandDrawnEllipse(it.cx, it.cy, it.rx, it.ry, styleOpts, rng);
          steps.push({
            id: it.id || 'ellipse_' + i,
            sentenceIndex: it.sentenceIndex,
            draw: function(ctx, t) {
              return drawPointPath(ctx, pts, t, it.color || '#94a3b8', it.width || 1.5);
            }
          });
        })(item);
      } else if (item.type === 'path') {
        (function(it) {
          var pts = generateHandDrawnPath(it.points, styleOpts, rng);
          steps.push({
            id: it.id || 'path_' + i,
            sentenceIndex: it.sentenceIndex,
            draw: function(ctx, t) {
              return drawPointPath(ctx, pts, t, it.color || '#ef4444', it.width || 3);
            }
          });
        })(item);
      }
    }

    // Allocate timeline slices (10% to 92% across slide progress)
    var stepCount = steps.length;
    var animStart = 0.10;
    var animEnd = 0.92;
    var animDuration = animEnd - animStart;
    var totalWeight = 0;
    for (var weightIndex = 0; weightIndex < stepCount; weightIndex++) {
      totalWeight += steps[weightIndex].durationWeight || 1;
    }
    var stepStart = animStart;
    for (var s = 0; s < stepCount; s++) {
      var stepWeight = steps[s].durationWeight || 1;
      var sliceSize = animDuration * stepWeight / totalWeight;
      steps[s].startProgress = stepStart;
      steps[s].endProgress = s === stepCount - 1 ? animEnd : stepStart + sliceSize;
      stepStart = steps[s].endProgress;
    }

    return steps;
  }

  // ─── Public Board Engine Interface ────────────────────────────────────────

  var _canvas = null;
  var _ctx = null;
  var _steps = [];
  var _width = 0;
  var _height = 0;
  var _boardData = null;
  var _styleOpts = null;

  var Board = {
    /**
     * Load a board data object into the whiteboard canvas.
     * @param {Object} boardData - Board specification
     * @param {number} width - Canvas width in pixels
     * @param {number} height - Canvas height in pixels
     * @param {Object} [opts] - Additional options (e.g. slideHeading)
     */
    load: function(boardData, width, height, opts) {
      _canvas = document.getElementById('board-canvas');
      if (!_canvas) return;

      _width = width || _canvas.clientWidth || 1280;
      _height = height || _canvas.clientHeight || 720;
      _canvas.width = _width;
      _canvas.height = _height;
      _ctx = _canvas.getContext('2d');

      _boardData = boardData;
      setActivePaintTool('pencil');
      updateToolCursor(null, _canvas, false);
      _styleOpts = resolveStyle(boardData);
      var rng = createRng(_styleOpts.seed);
      var items = compileBoardLayout(boardData, _width, _height, opts);
      _steps = buildAnimationSteps(items, _width, _height, _styleOpts, rng);

      // Initial clear
      _ctx.clearRect(0, 0, _width, _height);
    },

    /**
     * Render the board state for the current progress point.
     * @param {number} elapsedSecs - Elapsed seconds into the slide
     * @param {number} totalDuration - Total slide duration in seconds
     */
    render: function(elapsedSecs, totalDuration) {
      if (!_ctx || !_canvas || _steps.length === 0) {
        updateToolCursor(null, _canvas, false);
        return;
      }

      var progress = totalDuration > 0 ? Math.min(1, Math.max(0, elapsedSecs / totalDuration)) : 1;

      // Transparent background over white
      _ctx.clearRect(0, 0, _width, _height);

      var activeTip = null;
      var activeTool = 'pencil';
      var cursorMotion = null;

      for (var i = 0; i < _steps.length; i++) {
        var step = _steps[i];
        if (progress >= step.endProgress) {
          step.draw(_ctx, 1.0);
        } else if (progress > step.startProgress) {
          var t = (progress - step.startProgress) / (step.endProgress - step.startProgress);
          if (typeof step.activeToolAt === 'function') {
            activeTool = step.activeToolAt(t);
          }
          if (typeof step.cursorMotionAt === 'function') {
            cursorMotion = step.cursorMotionAt(t);
          }
          var tip = step.draw(_ctx, Math.min(1, Math.max(0, t)));
          if (tip && typeof tip.x === 'number') {
            activeTip = tip;
          }
        }
      }

      var showCursor = _boardData && _boardData.showCursor !== false;
      setActivePaintTool(activeTool, cursorMotion && cursorMotion.clicking);
      updateToolCursor(cursorMotion, _canvas, showCursor);

      // Draw the digital pen tip cursor following the active drawing coordinate (fades out when diagram completes)
      if (showCursor && activeTip && progress < 0.88) {
        drawPenCursor(_ctx, activeTip.x, activeTip.y);
      }
    },

    /**
     * Get compiled steps count for testing.
     */
    getStepCount: function() {
      return _steps.length;
    },

    /**
     * Get current style configuration.
     */
    getStyle: function() {
      return _styleOpts;
    },

    // Exposed geometry functions & presets for testing and custom usage
    DRAWING_PRESETS: DRAWING_PRESETS,
    resolveStyle: resolveStyle,
    createRng: createRng,
    hashString: hashString,
    geometry: {
      line: generateHandDrawnLine,
      rect: generateHandDrawnRect,
      ellipse: generateHandDrawnEllipse,
      rhombus: generateHandDrawnRhombus,
      flowchartShape: generateShakyFlowchartShapeStrokes,
      arrow: generateHandDrawnLine,
      path: generateHandDrawnPath,
      drawPointPath: drawPointPath
    }
  };

  if (typeof window !== 'undefined') {
    window.Board = Board;
    window.HandDrawnGeometry = Board.geometry;
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      Board: Board,
      DRAWING_PRESETS: DRAWING_PRESETS,
      resolveStyle: resolveStyle,
      createRng: createRng,
      hashString: hashString,
      generateHandDrawnLine: generateHandDrawnLine,
      generateHandDrawnRect: generateHandDrawnRect,
      generateHandDrawnEllipse: generateHandDrawnEllipse,
      generateHandDrawnRhombus: generateHandDrawnRhombus,
      generateShakyFlowchartShapeStrokes: generateShakyFlowchartShapeStrokes,
      generateHandDrawnPath: generateHandDrawnPath,
      drawPointPath: drawPointPath,
      compileBoardLayout: compileBoardLayout,
      buildAnimationSteps: buildAnimationSteps
    };
  }
})();


