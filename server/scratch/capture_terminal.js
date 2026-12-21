const puppeteer = require('puppeteer');
const path = require('path');
const os = require('os');
const fs = require('fs');

async function run() {
  const htmlPath = path.resolve(__dirname, '../templates/screen_share.html').replace(/\\/g, '/');
  const fileUrl = 'file:///' + htmlPath;

  const chromePaths = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    puppeteer.executablePath()
  ];
  let chromePath = chromePaths.find(p => p && fs.existsSync(p));

  const browser = await puppeteer.launch({
    headless: 'new',
    executablePath: chromePath,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-gpu', '--window-size=1280,720', '--hide-scrollbars'],
    userDataDir: path.join(os.tmpdir(), 'puppeteer_term_' + Date.now() + '_' + Math.random().toString(36).substring(2))
  });

  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 720 });
    await page.goto(fileUrl, { waitUntil: 'networkidle0' });

    const outDir = 'C:/Users/Admin B/.gemini/antigravity/brain/735c8f55-d79a-480c-8494-47c6915ec83a';

    await page.evaluate(() => {
      window.loadSlide({
        app: 'vscode',
        isCode: true,
        heading: 'human_style_diagram',
        folderName: 'human_style-diagram',
        titleFolder: 'human_style_diagram',
        fileName: 'index.html',
        code: '<html lang="en">\n<body>\n  <script>\n    ctx.moveTo(90, 53);\n    ctx.lineTo(70, 53);\n\n    ctx.moveTo(70, 54);\n    ctx.lineTo(46, 54);\n\n    ctx.stroke();\n  </script>\n</body>\n</html>',
        codeOutput: ''
      });
      window.renderFrame(10.0, 10.0);
    });

    const termEl = await page.$('.vscode-terminal-panel');
    if (termEl) {
      await termEl.screenshot({ path: path.join(outDir, 'rendered_terminal_zoom.png') });
    }

    await page.screenshot({ path: path.join(outDir, 'vscode_html_minimap_and_lines.png') });
    console.log('Screenshots saved successfully');
  } finally {
    await browser.close();
  }
}
run();
