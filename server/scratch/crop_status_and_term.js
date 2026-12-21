const puppeteer = require('puppeteer');
const path = require('path');
const fs = require('fs');

(async () => {
  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1920, height: 1080 });

  const htmlPath = path.resolve('server/templates/screen_share.html');
  await page.goto('file:///' + htmlPath.replace(/\\/g, '/'), { waitUntil: 'load' });

  await page.evaluate(() => {
    window.loadSlide({
      isCode: true,
      app: 'vscode',
      filename: 'index.html',
      code: 'console.log(\"hello\");',
      terminalOutput: 'python main.py'
    }, null);
    window.renderFrame(10, 10);
  });

  const outDir = 'C:/Users/Admin B/.gemini/antigravity/brain/735c8f55-d79a-480c-8494-47c6915ec83a';

  const statusRightElem = await page.$('.status-right');
  if (statusRightElem) {
    await statusRightElem.screenshot({ path: path.join(outDir, 'captured_status_right_crop.png') });
    console.log('Saved captured_status_right_crop.png');
  }

  // Also crop the terminal prompt and cursor tightly
  const termBody = await page.$('#terminal-body');
  if (termBody) {
    await termBody.screenshot({ path: path.join(outDir, 'captured_term_body_crop.png') });
    console.log('Saved captured_term_body_crop.png');
  }

  await browser.close();
})();
