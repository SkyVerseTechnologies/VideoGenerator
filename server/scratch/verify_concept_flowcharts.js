const puppeteer = require('puppeteer');
const fs = require('fs');

async function testAllConceptFlowcharts() {
  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 720 });

  const boardEngineCode = fs.readFileSync('server/templates/board/board-engine.js', 'utf8');

  // Test 1: While Loop (User uploaded Image 3!)
  const whileLoopBoard = {
    heading: 'While Loop Logic',
    layout: 'flowchart',
    color: '#ff0000',
    nodes: [
      { id: 'start', label: 'Start', shape: 'pill' },
      { id: 'cond', label: 'While Condition', shape: 'rhombus' },
      { id: 'cmd', label: 'Command', shape: 'rect' },
      { id: 'end', label: 'End', shape: 'pill' }
    ],
    edges: [
      { from: 'start', to: 'cond', arrow: true },
      { from: 'cond', to: 'cmd', label: 'True', arrow: true },
      { from: 'cmd', to: 'cond', arrow: true },
      { from: 'cond', to: 'end', label: 'False', arrow: true }
    ]
  };

  // Test 2: If-Else Decision (Image 2)
  const ifElseBoard = {
    heading: 'If-Else Condition',
    layout: 'flowchart',
    color: '#ff0000',
    nodes: [
      { id: 'start', label: 'Start', shape: 'pill' },
      { id: 'cond', label: 'Condition?', shape: 'rhombus' },
      { id: 'left', label: 'Execute Code Block', shape: 'rect' },
      { id: 'right', label: 'Skip Code Block', shape: 'rect' },
      { id: 'end', label: 'End', shape: 'pill' }
    ],
    edges: [
      { from: 'start', to: 'cond', arrow: true },
      { from: 'cond', to: 'left', label: 'True', arrow: true },
      { from: 'cond', to: 'right', label: 'False', arrow: true },
      { from: 'left', to: 'end', arrow: true },
      { from: 'right', to: 'end', arrow: true }
    ]
  };

  // Test 3: Sequential Execution Flow
  const seqBoard = {
    heading: 'Sequential Algorithm',
    layout: 'flowchart',
    color: '#ff0000',
    nodes: [
      { id: 'start', label: 'Start', shape: 'pill' },
      { id: 's1', label: 'Read Input Data', shape: 'rect' },
      { id: 's2', label: 'Process / Compute Result', shape: 'rect' },
      { id: 's3', label: 'Display Output', shape: 'rect' },
      { id: 'end', label: 'End', shape: 'pill' }
    ],
    edges: [
      { from: 'start', to: 's1', arrow: true },
      { from: 's1', to: 's2', arrow: true },
      { from: 's2', to: 's3', arrow: true },
      { from: 's3', to: 'end', arrow: true }
    ]
  };

  const htmlContent = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <style>
        body { margin: 0; padding: 0; background: #ffffff; display: flex; align-items: center; justify-content: center; width: 1280px; height: 720px; overflow: hidden; }
        canvas { width: 1280px; height: 720px; }
      </style>
    </head>
    <body>
      <canvas id="board-canvas" width="1280" height="720"></canvas>
      <script>
        ${boardEngineCode}
      </script>
    </body>
    </html>
  `;

  await page.setContent(htmlContent);

  // 1. While Loop
  await page.evaluate((b) => {
    window.Board.load(b, 1280, 720);
    window.Board.render(10, 10);
  }, whileLoopBoard);
  const p1 = 'C:/Users/Admin B/.gemini/antigravity/brain/735c8f55-d79a-480c-8494-47c6915ec83a/verified_while_loop_flowchart.png';
  await page.screenshot({ path: p1 });

  // 2. If-Else
  await page.evaluate((b) => {
    window.Board.load(b, 1280, 720);
    window.Board.render(10, 10);
  }, ifElseBoard);
  const p2 = 'C:/Users/Admin B/.gemini/antigravity/brain/735c8f55-d79a-480c-8494-47c6915ec83a/verified_ifelse_flowchart.png';
  await page.screenshot({ path: p2 });

  // 3. Sequential
  await page.evaluate((b) => {
    window.Board.load(b, 1280, 720);
    window.Board.render(10, 10);
  }, seqBoard);
  const p3 = 'C:/Users/Admin B/.gemini/antigravity/brain/735c8f55-d79a-480c-8494-47c6915ec83a/verified_sequential_flowchart.png';
  await page.screenshot({ path: p3 });

  console.log('All 3 concept flowcharts generated successfully!');
  await browser.close();
}

testAllConceptFlowcharts().catch(err => {
  console.error('Error:', err);
  process.exit(1);
});
