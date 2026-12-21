const fs = require('fs');
const puppeteer = require('puppeteer');
const path = require('path');

const userBoard = {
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

(async () => {
  const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox'] });
  const page = await browser.newPage();
  page.on('console', msg => console.log('PAGE LOG:', msg.text()));
  page.on('pageerror', err => console.log('PAGE ERROR:', err.message));
  await page.setViewport({ width: 1280, height: 720 });

  const boardEngineCode = fs.readFileSync('server/templates/board/board-engine.js', 'utf8');

  await page.setContent(`
    <!DOCTYPE html>
    <html>
    <head>
      <style>
        body { background: #ffffff; margin: 0; padding: 20px; font-family: sans-serif; }
        canvas { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 4px; box-shadow: 0 4px 12px rgba(0,0,0,0.06); }
      </style>
    </head>
    <body>
      <h2 style="color:#0f172a;">Rendered User Board Payload with Shaky Hand-Drawn Marker Style</h2>
      <canvas id="board-canvas" width="1200" height="640"></canvas>
      <script>
        ${boardEngineCode}

        console.log('Board engine defined:', typeof window.Board);
        const board = ${JSON.stringify(userBoard)};

        window.Board.load(board, 1200, 640);
        console.log('Board loaded successfully!');

        // Render final completed state
        window.Board.render(100, 100);
        console.log('Rendered frame successfully!');
      </script>
    </body>
    </html>
  `);

  const outDir = 'C:/Users/Admin B/.gemini/antigravity/brain/735c8f55-d79a-480c-8494-47c6915ec83a';
  const outPath = path.join(outDir, 'verified_shaky_rendered_board.png');
  await page.screenshot({ path: outPath, fullPage: true });
  console.log('Saved verified_shaky_rendered_board.png');

  await browser.close();
})();
