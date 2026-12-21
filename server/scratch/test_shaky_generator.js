const fs = require('fs');
const puppeteer = require('puppeteer');
const path = require('path');

function createRng(seed) {
  let s = seed || 12345;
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

(async () => {
  const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 800, height: 600 });

  const rng = createRng(42);
  const strokes = generateShakyRectStrokes(100, 100, 180, 120, '#ff0000', rng);

  await page.setContent(`
    <html><body style="background:#ffffff; margin:20px;">
      <h3>Hand-Drawn Shaky Marker Square Test</h3>
      <canvas id="c" width="700" height="500"></canvas>
      <script>
        const canvas = document.getElementById('c');
        const ctx = canvas.getContext('2d');
        const strokes = ${JSON.stringify(strokes)};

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
      </script>
    </body></html>
  `);

  const outDir = 'C:/Users/Admin B/.gemini/antigravity/brain/735c8f55-d79a-480c-8494-47c6915ec83a';
  await page.screenshot({ path: path.join(outDir, 'test_shaky_square.png') });
  console.log('Saved test_shaky_square.png');
  await browser.close();
})();
