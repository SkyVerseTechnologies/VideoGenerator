const fs = require('fs');
const puppeteer = require('puppeteer');
const path = require('path');

function createRng(seed) {
  let s = seed || 98765;
  return function() {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

function generateShakySegments(x1, y1, x2, y2, rng) {
  rng = rng || Math.random;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.sqrt(dx * dx + dy * dy);
  if (dist < 4) return [[Math.round(x1), Math.round(y1), Math.round(x2), Math.round(y2)]];

  const ux = dx / dist;
  const uy = dy / dist;
  const nx = -uy;
  const ny = ux;

  const segments = [];
  let curD = 0;
  let curX = x1;
  let curY = y1;
  let curPerp = (rng() - 0.5) * 1.5;

  while (curD < dist) {
    const step = Math.min(dist - curD, 6 + Math.floor(rng() * 16));
    curD += step;

    curPerp += (rng() - 0.5) * 2.2;
    curPerp = Math.max(-2.5, Math.min(2.5, curPerp));

    let targetX = Math.round(x1 + ux * curD + nx * curPerp);
    let targetY = Math.round(y1 + uy * curD + ny * curPerp);

    if (curD >= dist) {
      targetX = Math.round(x2);
      targetY = Math.round(y2);
    }

    segments.push([Math.round(curX), Math.round(curY), targetX, targetY]);

    const gapX = Math.round((rng() - 0.5) * 1.5);
    const gapY = Math.round((rng() - 0.5) * 1.5);
    curX = targetX + gapX;
    curY = targetY + gapY;
  }

  return segments;
}

function generateShakyRectStrokes(x, y, w, h, color, rng) {
  rng = rng || Math.random;
  const cornerJitter = () => Math.round((rng() - 0.5) * 3);
  const overshoot = () => Math.round(1 + rng() * 3);

  const pTL = { x: x + cornerJitter(), y: y + cornerJitter() };
  const pBL = { x: x + cornerJitter(), y: y + h + overshoot() };
  const pBR = { x: x + w + overshoot(), y: y + h + cornerJitter() };
  const pTR = { x: x + w + cornerJitter(), y: y - overshoot() };

  return [
    { label: 'left', color, segments: generateShakySegments(pTL.x, pTL.y, pBL.x, pBL.y, rng) },
    { label: 'bottom', color, segments: generateShakySegments(pBL.x - 1, pBL.y - 1, pBR.x, pBR.y, rng) },
    { label: 'right', color, segments: generateShakySegments(pBR.x, pBR.y, pTR.x, pTR.y, rng) },
    { label: 'top', color, segments: generateShakySegments(pTR.x + 1, pTR.y + 1, pTL.x - 2, pTL.y + 2, rng) }
  ];
}

function generateShakyRhombusStrokes(x, y, w, h, color, rng) {
  rng = rng || Math.random;
  const cornerJitter = () => Math.round((rng() - 0.5) * 3);
  const overshoot = () => Math.round(1 + rng() * 3);

  const cx = x + w / 2;
  const cy = y + h / 2;

  const pTop = { x: cx + cornerJitter(), y: y - overshoot() };
  const pRight = { x: x + w + overshoot(), y: cy + cornerJitter() };
  const pBottom = { x: cx + cornerJitter(), y: y + h + overshoot() };
  const pLeft = { x: x - overshoot(), y: cy + cornerJitter() };

  return [
    { label: 'top-right', color, segments: generateShakySegments(pTop.x, pTop.y, pRight.x, pRight.y, rng) },
    { label: 'right-bottom', color, segments: generateShakySegments(pRight.x + 1, pRight.y + 1, pBottom.x, pBottom.y, rng) },
    { label: 'bottom-left', color, segments: generateShakySegments(pBottom.x, pBottom.y, pLeft.x, pLeft.y, rng) },
    { label: 'left-top', color, segments: generateShakySegments(pLeft.x - 1, pLeft.y - 1, pTop.x + 2, pTop.y + 2, rng) }
  ];
}

function generateShakyArrowStrokes(x1, y1, x2, y2, color, rng) {
  rng = rng || Math.random;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const angle = Math.atan2(dy, dx);
  const headLen = 14;

  const barb1X = x2 - headLen * Math.cos(angle - Math.PI / 6);
  const barb1Y = y2 - headLen * Math.sin(angle - Math.PI / 6);
  const barb2X = x2 - headLen * Math.cos(angle + Math.PI / 6);
  const barb2Y = y2 - headLen * Math.sin(angle + Math.PI / 6);

  return [
    { label: 'shaft', color, segments: generateShakySegments(x1, y1, x2, y2, rng) },
    { label: 'barb1', color, segments: generateShakySegments(x2, y2, barb1X, barb1Y, rng) },
    { label: 'barb2', color, segments: generateShakySegments(x2 + 1, y2 - 1, barb2X, barb2Y, rng) }
  ];
}

/**
 * Intelligent Flowchart Layout (DAG Layered Architecture matching user Image 2)
 */
function layoutFlowchart(board, canvasW, canvasH) {
  const rawNodes = board.nodes || [];
  const rawEdges = board.edges || [];

  // Filter out standalone "True" / "False" label nodes if they only exist as labels
  const pseudoIds = new Set();
  rawNodes.forEach(n => {
    const l = (n.label || '').trim().toLowerCase();
    const id = (n.id || '').trim().toLowerCase();
    if (l === 'true' || l === 'false' || id === 'true' || id === 'false') {
      pseudoIds.add(String(n.id));
    }
  });

  const validNodes = rawNodes.filter(n => !pseudoIds.has(String(n.id)));
  const validEdges = [];

  rawEdges.forEach(e => {
    // If edge connects from or to a pseudo-node, adjust
    if (pseudoIds.has(String(e.from))) return; // ignore helper edge
    if (pseudoIds.has(String(e.to))) return;
    validEdges.push(Object.assign({}, e));
  });

  // Check if we have a Decision Diamond (rhombus) with two branches (True / False)
  const conditionNode = validNodes.find(n => n.shape === 'rhombus' || /condition|\?|if/i.test(n.label || ''));
  const startNode = validNodes.find(n => /start|begin/i.test(n.label || '') || n.id === 'A') || validNodes[0];
  const endNode = validNodes.find(n => /end|stop|finish/i.test(n.label || '') || n.id === 'E') || validNodes[validNodes.length - 1];

  const branchNodes = validNodes.filter(n => n !== startNode && n !== conditionNode && n !== endNode);

  const cx = canvasW / 2;
  const items = [];
  const nodePositions = {};

  const markerColor = '#ff0000'; // Pure hand-drawn red marker

  if (conditionNode && branchNodes.length >= 2) {
    // Classic Diamond Branch Architecture (Exact layout of user Image 2!)
    const topY = 40;
    const conditionY = 145;
    const branchY = 285;
    const endY = 435;

    // 1. Start Node (top center)
    const startW = 150, startH = 46;
    nodePositions[startNode.id] = {
      x: cx - startW / 2, y: topY, w: startW, h: startH,
      label: startNode.label || 'Start', shape: 'rect', color: markerColor
    };

    // 2. Condition Diamond (middle center)
    const condW = 180, condH = 75;
    nodePositions[conditionNode.id] = {
      x: cx - condW / 2, y: conditionY, w: condW, h: condH,
      label: conditionNode.label || 'Condition?', shape: 'rhombus', color: markerColor
    };

    // 3. Branch Nodes (left & right)
    const leftNode = branchNodes[0];
    const rightNode = branchNodes[1];

    const branchW = 200, branchH = 55;
    const branchOffsetX = 205; // distance from center

    nodePositions[leftNode.id] = {
      x: cx - branchOffsetX - branchW / 2, y: branchY, w: branchW, h: branchH,
      label: leftNode.label || 'Execute Code Block', shape: 'rect', color: markerColor
    };

    nodePositions[rightNode.id] = {
      x: cx + branchOffsetX - branchW / 2, y: branchY, w: branchW, h: branchH,
      label: rightNode.label || 'Skip Code Block', shape: 'rect', color: markerColor
    };

    // 4. End Node (bottom center)
    const endW = 150, endH = 46;
    nodePositions[endNode.id] = {
      x: cx - endW / 2, y: endY, w: endW, h: endH,
      label: endNode.label || 'End', shape: 'rect', color: markerColor
    };

    // Edges
    const edgesToDraw = [
      // Start -> Condition
      {
        x1: cx, y1: topY + startH,
        x2: cx, y2: conditionY - 4,
        arrow: true, color: markerColor
      },
      // Condition -> Left (True)
      {
        x1: cx - condW / 2, y1: conditionY + condH / 2,
        x2: cx - branchOffsetX + branchW * 0.2, y2: branchY - 4,
        arrow: true, label: 'True', labelX: cx - branchOffsetX * 0.65, labelY: conditionY + condH * 0.9,
        color: markerColor
      },
      // Condition -> Right (False)
      {
        x1: cx + condW / 2, y1: conditionY + condH / 2,
        x2: cx + branchOffsetX - branchW * 0.2, y2: branchY - 4,
        arrow: true, label: 'False', labelX: cx + branchOffsetX * 0.65, labelY: conditionY + condH * 0.9,
        color: markerColor
      },
      // Left -> End
      {
        x1: cx - branchOffsetX + branchW * 0.2, y1: branchY + branchH,
        x2: cx - endW * 0.35, y2: endY - 4,
        arrow: true, color: markerColor
      },
      // Right -> End
      {
        x1: cx + branchOffsetX - branchW * 0.2, y1: branchY + branchH,
        x2: cx + endW * 0.35, y2: endY - 4,
        arrow: true, color: markerColor
      }
    ];

    return { nodePositions, edgesToDraw };
  }

  return null;
}

(async () => {
  const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1000, height: 600 });

  const rawUserBoard = {
    heading: "python",
    layout: "flowchart",
    nodes: [
      { id: "A", label: "Start", shape: "rect", color: "#2563eb" },
      { id: "B", label: "Condition?", shape: "rhombus", color: "#ea580c" },
      { id: "C", label: "Execute Code Block", shape: "rect", color: "#2563eb" },
      { id: "True", label: "True", shape: "rect", color: "#2563eb" },
      { id: "D", label: "Skip Code Block", shape: "rect", color: "#2563eb" },
      { id: "False", label: "False", shape: "rect", color: "#2563eb" },
      { id: "E", label: "End", shape: "rect", color: "#2563eb" }
    ],
    edges: [
      { from: "A", to: "B", arrow: true, color: "#64748b" },
      { from: "True", to: "C", arrow: true, color: "#64748b" },
      { from: "B", to: "C", label: "True", arrow: true, color: "#64748b" },
      { from: "False", to: "D", arrow: true, color: "#64748b" },
      { from: "B", to: "D", label: "False", arrow: true, color: "#64748b" },
      { from: "C", to: "E", arrow: true, color: "#64748b" },
      { from: "D", to: "E", arrow: true, color: "#64748b" }
    ]
  };

  const layoutResult = layoutFlowchart(rawUserBoard, 1000, 580);
  const rng = createRng(42);

  const strokes = [];
  const labels = [];

  // Generate strokes for all nodes
  Object.values(layoutResult.nodePositions).forEach(n => {
    if (n.shape === 'rhombus') {
      strokes.push(...generateShakyRhombusStrokes(n.x, n.y, n.w, n.h, n.color, rng));
    } else {
      strokes.push(...generateShakyRectStrokes(n.x, n.y, n.w, n.h, n.color, rng));
    }
    labels.push({ text: n.label, x: n.x + n.w / 2, y: n.y + n.h / 2, color: '#1e293b' });
  });

  // Generate strokes for edges
  layoutResult.edgesToDraw.forEach(e => {
    strokes.push(...generateShakyArrowStrokes(e.x1, e.y1, e.x2, e.y2, e.color, rng));
    if (e.label) {
      labels.push({ text: e.label, x: e.labelX, y: e.labelY, color: '#1e293b' });
    }
  });

  await page.setContent(`
    <html><body style="background:#ffffff; margin:0; display:flex; justify-content:center; align-items:center; height:100vh;">
      <canvas id="c" width="960" height="560"></canvas>
      <script>
        const canvas = document.getElementById('c');
        const ctx = canvas.getContext('2d');
        const strokes = ${JSON.stringify(strokes)};
        const labels = ${JSON.stringify(labels)};

        ctx.strokeStyle = '#ff0000';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        strokes.forEach(stroke => {
          ctx.beginPath();
          stroke.segments.forEach(seg => {
            ctx.moveTo(seg[0], seg[1]);
            ctx.lineTo(seg[2], seg[3]);
          });
          ctx.stroke();
        });

        // Handwritten marker font matching image 2
        ctx.font = 'bold 16px "Segoe Print", "Comic Sans MS", cursive, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        labels.forEach(lbl => {
          ctx.fillStyle = lbl.color || '#1e293b';
          ctx.fillText(lbl.text, lbl.x, lbl.y);
        });
      </script>
    </body></html>
  `);

  const outDir = 'C:/Users/Admin B/.gemini/antigravity/brain/735c8f55-d79a-480c-8494-47c6915ec83a';
  const outPath = path.join(outDir, 'perfect_flowchart_outlook_render.png');
  await page.screenshot({ path: outPath, fullPage: true });
  console.log('Saved perfect_flowchart_outlook_render.png');

  await browser.close();
})();
