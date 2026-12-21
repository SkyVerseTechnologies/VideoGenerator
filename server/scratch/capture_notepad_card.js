const puppeteer = require('puppeteer');
const path = require('path');
const os = require('os');

(async () => {
  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-gpu']
  });
  const page = await browser.newPage();
  const htmlPath = path.resolve(__dirname, '../templates/screen_share.html').replace(/\\/g, '/');
  await page.goto('file:///' + htmlPath, { waitUntil: 'networkidle0' });

  await page.evaluate(() => {
    window._isSwitchingWindow = true;
    window._switchDuration = 1.0;
    window._switchToApp = 'ppt';
    window._switchFromApp = 'paint';
    window.renderFrame(0.5, 1.0);
  });

  const card = await page.$('#alttab-card-notepad');
  if (card) {
    const outPath = 'C:/Users/Admin B/.gemini/antigravity/brain/735c8f55-d79a-480c-8494-47c6915ec83a/notepad_card_close_up.png';
    await card.screenshot({ path: outPath });
    console.log('Saved notepad card close-up:', outPath);
  }
  await browser.close();
})();
