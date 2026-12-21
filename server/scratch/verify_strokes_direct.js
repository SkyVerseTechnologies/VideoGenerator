const fs = require('fs');
const puppeteer = require('puppeteer');
const path = require('path');

const userStrokesBoard = {
  heading: "Python",
  strokes: [
    {
      label: "left side",
      color: "#ff0000",
      lineWidth: 2,
      sentenceIndex: 0,
      segments: [
        [50, 50, 48, 55], [49, 55, 51, 60], [51, 60, 50, 65], [50, 65, 50, 75],
        [50, 75, 51, 85], [51, 85, 51, 95], [51, 95, 49, 105], [49, 105, 50, 125],
        [49, 125, 49, 128], [48, 128, 48, 131], [47, 131, 47, 135], [46, 135, 46, 150]
      ]
    },
    {
      label: "bottom side",
      color: "#ff0000",
      lineWidth: 2,
      sentenceIndex: 0,
      segments: [
        [46, 150, 100, 150], [100, 151, 125, 151], [125, 152, 150, 152]
      ]
    },
    {
      label: "right side",
      color: "#ff0000",
      lineWidth: 2,
      sentenceIndex: 0,
      segments: [
        [151, 152, 151, 150], [152, 150, 152, 145], [153, 145, 153, 140],
        [154, 140, 154, 135], [155, 135, 155, 130], [156, 130, 156, 100],
        [157, 100, 157, 70], [158, 70, 158, 64], [159, 64, 159, 57], [160, 57, 160, 55]
      ]
    },
    {
      label: "top side",
      color: "#ff0000",
      lineWidth: 2,
      sentenceIndex: 0,
      segments: [
        [160, 53, 155, 52], [155, 53, 155, 52], [155, 51, 150, 51], [150, 50, 140, 50],
        [140, 49, 135, 49], [135, 48, 130, 48], [130, 47, 110, 48], [110, 49, 100, 50],
        [100, 51, 95, 51], [95, 52, 90, 52], [90, 53, 70, 53], [70, 54, 46, 54]
      ]
    }
  ]
};

(async () => {
  const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 600, height: 400 });

  const boardEngineCode = fs.readFileSync('server/templates/board/board-engine.js', 'utf8');

  await page.setContent(`
    <!DOCTYPE html>
    <html>
    <head><style>body { background: #fff; margin: 10px; }</style></head>
    <body>
      <canvas id="board-canvas" width="500" height="300"></canvas>
      <script>
        ${boardEngineCode}
        const board = ${JSON.stringify(userStrokesBoard)};
        window.Board.load(board, 500, 300);
        window.Board.render(10, 10);
      </script>
    </body>
    </html>
  `);

  const outDir = 'C:/Users/Admin B/.gemini/antigravity/brain/735c8f55-d79a-480c-8494-47c6915ec83a';
  const outPath = path.join(outDir, 'verified_direct_user_script_strokes.png');
  await page.screenshot({ path: outPath, fullPage: true });
  console.log('Saved verified_direct_user_script_strokes.png');

  await browser.close();
})();
