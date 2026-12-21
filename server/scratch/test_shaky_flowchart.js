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

(async () => {
  const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1000, height: 750 });

  const rng = createRng(101);

  // Render the user's flowchart:
  // Node A: Start at (350, 40, 160, 50)
  // Node B: Condition? at (330, 150, 200, 70) [rhombus]
  // Node C: Execute Code Block at (140, 300, 200, 60)
  // Node D: Skip Code Block at (540, 300, 200, 60)
  // Node E: End at (350, 450, 160, 50)
  const allStrokes = [];

  // Shapes
  allStrokes.push(...generateShakyRectStrokes(360, 40, 140, 50, '#ff0000', rng));
  allStrokes.push(...generateShakyRhombusStrokes(340, 150, 180, 80, '#ff0000', rng));
  allStrokes.push(...generateShakyRectStrokes(130, 290, 210, 60, '#ff0000', rng));
  allStrokes.push(...generateShakyRectStrokes(530, 290, 200, 60, '#ff0000', rng));
  allStrokes.push(...generateShakyRectStrokes(360, 440, 140, 50, '#ff0000', rng));

  // Arrows
  allStrokes.push(...generateShakyArrowStrokes(430, 95, 430, 145, '#ff0000', rng)); // A -> B
  allStrokes.push(...generateShakyArrowStrokes(340, 190, 240, 285, '#ff0000', rng)); // B -> C (True)
  allStrokes.push(...generateShakyArrowStrokes(520, 190, 620, 285, '#ff0000', rng)); // B -> D (False)
  allStrokes.push(...generateShakyArrowStrokes(240, 355, 360, 450, '#ff0000', rng)); // C -> E
  allStrokes.push(...generateShakyArrowStrokes(620, 355, 500, 450, '#ff0000', rng)); // D -> E

  const labels = [
    { text: 'Start', x: 430, y: 68 },
    { text: 'Condition?', x: 430, y: 193 },
    { text: 'Execute Code Block', x: 235, y: 323 },
    { text: 'Skip Code Block', x: 630, y: 323 },
    { text: 'End', x: 430, y: 468 },
    { text: 'True', x: 275, y: 225 },
    { text: 'False', x: 585, y: 225 }
  ];

  await page.setContent(`
    <html><body style="background:#ffffff; margin:20px; font-family:'Segoe Print', 'Comic Sans MS', cursive, sans-serif;">
      <h2 style="color:#1e293b; margin-left:30px;">Python Control Flow (Hand-Drawn Whiteboard Teacher Style)</h2>
      <canvas id="c" width="900" height="560"></canvas>
      <script>
        const canvas = document.getElementById('c');
        const ctx = canvas.getContext('2d');
        const strokes = ${JSON.stringify(allStrokes)};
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

        // Draw labels with marker font
        ctx.font = 'bold 16px "Segoe Print", "Comic Sans MS", cursive, sans-serif';
        ctx.fillStyle = '#1e293b';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        labels.forEach(lbl => {
          ctx.fillText(lbl.text, lbl.x, lbl.y);
        });
      </script>
    </body></html>
  `);

  const outDir = 'C:/Users/Admin B/.gemini/antigravity/brain/735c8f55-d79a-480c-8494-47c6915ec83a';
  await page.screenshot({ path: path.join(outDir, 'test_shaky_flowchart.png') });
  console.log('Saved test_shaky_flowchart.png');
  await browser.close();
})();
