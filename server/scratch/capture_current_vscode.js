const puppeteer = require('puppeteer');
const path = require('path');
const fs = require('fs');

(async () => {
  const winPossiblePaths = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    path.join(process.env.LOCALAPPDATA || '', 'Google', 'Chrome', 'Application', 'chrome.exe'),
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
  ];
  let exePath = null;
  for (const p of winPossiblePaths) {
    if (p && fs.existsSync(p)) {
      exePath = p;
      break;
    }
  }

  const browser = await puppeteer.launch({
    headless: 'new',
    executablePath: exePath || undefined,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-web-security',
      '--allow-file-access-from-files',
      '--disable-dev-shm-usage',
      '--disable-gpu'
    ]
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1920, height: 1080 });

  const htmlPath = path.resolve('server/templates/screen_share.html');
  await page.goto('file:///' + htmlPath.replace(/\\/g, '/'), { waitUntil: 'load' });

  // Activate VS Code mode with setSlide and renderFrame
  await page.evaluate(() => {
    const sampleCode = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>Document</title>
</head>
<body>
    <h1>Hello World</h1>
    <p>This is a paragraph</p>
    <div class="container">
        <span>Item 1</span>
        <span>Item 2</span>
    </div>
</body>
</html>`;

    window.loadSlide({
      isCode: true,
      app: 'vscode',
      filename: 'index.html',
      code: sampleCode,
      terminalOutput: 'python app.py'
    }, null);

    window.renderFrame(10, 10);
  });

  await new Promise(r => setTimeout(r, 1000));

  const outDir = 'C:/Users/Admin B/.gemini/antigravity/brain/735c8f55-d79a-480c-8494-47c6915ec83a';

  // 1. Terminal area
  const termElem = await page.$('.vscode-terminal-panel');
  if (termElem) {
    await termElem.screenshot({ path: path.join(outDir, 'captured_vscode_terminal.png') });
    console.log('Captured captured_vscode_terminal.png');
  }

  // 2. Minimap & top-right editor header
  const minimapElem = await page.$('.vscode-minimap');
  if (minimapElem) {
    await minimapElem.screenshot({ path: path.join(outDir, 'captured_vscode_minimap.png') });
    console.log('Captured captured_vscode_minimap.png');
  }

  // 3. Gutter line numbers
  const gutterElem = await page.$('#vscode-gutter');
  if (gutterElem) {
    await gutterElem.screenshot({ path: path.join(outDir, 'captured_vscode_gutter.png') });
    console.log('Captured captured_vscode_gutter.png');
  }

  // 4. Status bar
  const statusElem = await page.$('.vscode-statusbar');
  if (statusElem) {
    await statusElem.screenshot({ path: path.join(outDir, 'captured_vscode_statusbar.png') });
    console.log('Captured captured_vscode_statusbar.png');
  }

  // Full screenshot
  await page.screenshot({ path: path.join(outDir, 'captured_vscode_full.png') });
  console.log('Captured captured_vscode_full.png');

  await browser.close();
})();
