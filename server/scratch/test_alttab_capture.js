const puppeteer = require('puppeteer');
const path = require('path');
const os = require('os');
const fs = require('fs');

async function testCapture() {
  const htmlPath = path.resolve(__dirname, '../templates/screen_share.html').replace(/\\/g, '/');
  const fileUrl = 'file:///' + htmlPath;

  const chromePaths = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    process.env.CHROME_BIN,
    puppeteer.executablePath()
  ];
  let chromePath = chromePaths.find(p => p && fs.existsSync(p));

  const browser = await puppeteer.launch({
    executablePath: chromePath,
    headless: 'new',
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-gpu',
      '--window-size=1280,720',
      '--hide-scrollbars'
    ],
    userDataDir: path.join(os.tmpdir(), 'puppeteer_alttab_' + Date.now())
  });

  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 720 });
    await page.goto(fileUrl, { waitUntil: 'networkidle0' });

    await page.evaluate(() => {
      // 1. Initial PPT slide
      window.loadSlide({
        app: 'ppt',
        heading: 'Python Introduction',
        subheading: 'Live Class Agenda',
        bullets: ['Setting up environment', 'Basic syntax', 'Control flow']
      });

      // 2. Next slide is paint
      window.loadSlide({
        app: 'paint',
        heading: 'Untitled',
        subheading: 'Drawing Notes'
      });

      // Show Alt+Tab with Paint active
      window._isSwitchingWindow = true;
      window._switchDuration = 1.0;
      window._switchToApp = 'paint';
      window._switchFromApp = 'ppt';
      window.renderFrame(0.5, 1.0);
    });

    const outDir = 'C:/Users/Admin B/.gemini/antigravity/brain/735c8f55-d79a-480c-8494-47c6915ec83a';
    const outFull = path.join(outDir, 'alttab_paint_ppt_screenshot.png');
    await page.screenshot({ path: outFull });
    console.log('Saved full screenshot to:', outFull);

    // Zoomed modal
    const modalEl = await page.$('.alttab-modal');
    if (modalEl) {
      const outModal = path.join(outDir, 'alttab_paint_modal.png');
      await modalEl.screenshot({ path: outModal });
      console.log('Saved modal screenshot to:', outModal);
    }

    // Zoomed Paint card only
    const paintCard = await page.$('#alttab-card-paint');
    if (paintCard) {
      const outCard = path.join(outDir, 'alttab_paint_card.png');
      await paintCard.screenshot({ path: outCard });
      console.log('Saved Paint card screenshot to:', outCard);
    }
  } catch (err) {
    console.error('Capture error:', err);
  } finally {
    await browser.close();
  }
}

testCapture();
