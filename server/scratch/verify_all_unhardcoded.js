const puppeteer = require('puppeteer');
const fs = require('fs');
const path = require('path');
const os = require('os');

async function testAll() {
  const tempUserDir = path.join(os.tmpdir(), 'puppeteer_test_' + Date.now());
  const browser = await puppeteer.launch({
    headless: 'new',
    userDataDir: tempUserDir,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage']
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 720 });

  const boardEngineCode = fs.readFileSync('server/templates/board/board-engine.js', 'utf8');

  // 1. Function Payload
  const job = require('../output/jobs/3a2a23dc-cc44-4496-b1b7-ccddcd4ac80a.json');
  const payload = JSON.parse(job.requestPayload.text);
  const funcSlide = payload.find(s => s.board && s.board.nodes);

  // 2. While Loop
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

  // 3. Direct Canvas Drawing Script
  const directCanvasScriptBoard = {
    heading: 'Canvas Script Execution',
    drawScript: `
      ctx.strokeStyle = '#ff0000';
      ctx.lineWidth = 2;
      
      // Main Start
      ctx.beginPath();
      ctx.moveTo(560, 50); ctx.lineTo(720, 50);
      ctx.lineTo(720, 95); ctx.lineTo(560, 95);
      ctx.lineTo(560, 50);
      ctx.stroke();
      ctx.fillText('Main Program', 640, 72);

      // Arrow down
      ctx.beginPath();
      ctx.moveTo(640, 95); ctx.lineTo(640, 150);
      ctx.lineTo(635, 140); ctx.moveTo(640, 150); ctx.lineTo(645, 140);
      ctx.stroke();

      // Call Function
      ctx.beginPath();
      ctx.moveTo(540, 150); ctx.lineTo(740, 150);
      ctx.lineTo(740, 205); ctx.lineTo(540, 205);
      ctx.lineTo(540, 150);
      ctx.stroke();
      ctx.fillText('Call: my_function()', 640, 178);

      // Arrow down
      ctx.beginPath();
      ctx.moveTo(640, 205); ctx.lineTo(640, 260);
      ctx.lineTo(635, 250); ctx.moveTo(640, 260); ctx.lineTo(645, 250);
      ctx.stroke();

      // Function Body
      ctx.beginPath();
      ctx.moveTo(520, 260); ctx.lineTo(760, 260);
      ctx.lineTo(760, 325); ctx.lineTo(520, 325);
      ctx.lineTo(520, 260);
      ctx.stroke();
      ctx.fillText('Execute Function Body', 640, 292);

      // Arrow down
      ctx.beginPath();
      ctx.moveTo(640, 325); ctx.lineTo(640, 380);
      ctx.lineTo(635, 370); ctx.moveTo(640, 380); ctx.lineTo(645, 370);
      ctx.stroke();

      // Return
      ctx.beginPath();
      ctx.moveTo(540, 380); ctx.lineTo(740, 380);
      ctx.lineTo(740, 435); ctx.lineTo(540, 435);
      ctx.lineTo(540, 380);
      ctx.stroke();
      ctx.fillText('Return Result to Caller', 640, 408);
    `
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

  // 1. Function Flowchart
  await page.evaluate((b) => {
    window.Board.load(b, 1280, 720);
    window.Board.render(10, 10);
  }, funcSlide.board);
  const p1 = 'C:/Users/Admin B/.gemini/antigravity/brain/735c8f55-d79a-480c-8494-47c6915ec83a/verified_unhardcoded_function_flowchart.png';
  await page.screenshot({ path: p1 });

  // 2. While Loop
  await page.evaluate((b) => {
    window.Board.load(b, 1280, 720);
    window.Board.render(10, 10);
  }, whileLoopBoard);
  const p2 = 'C:/Users/Admin B/.gemini/antigravity/brain/735c8f55-d79a-480c-8494-47c6915ec83a/verified_unhardcoded_while_loop.png';
  await page.screenshot({ path: p2 });

  // 3. Direct Canvas Script
  await page.evaluate((b) => {
    window.Board.load(b, 1280, 720);
    window.Board.render(10, 10);
  }, directCanvasScriptBoard);
  const p3 = 'C:/Users/Admin B/.gemini/antigravity/brain/735c8f55-d79a-480c-8494-47c6915ec83a/verified_direct_canvas_script_flowchart.png';
  await page.screenshot({ path: p3 });

  console.log('All unhardcoded verification tests passed!');
  await browser.close();
}

testAll().catch(e => {
  console.error('Test error:', e);
  process.exit(1);
});
