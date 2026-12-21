const puppeteer = require('puppeteer');
const path = require('path');
const fs = require('fs');

async function testCurrentAltTab() {
  const fileUrl = 'file:///' + path.resolve(__dirname, '../templates/screen_share.html').replace(/\\/g, '/');
  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--enable-features=UseSkiaRenderer']
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 720 });
  await page.goto(fileUrl, { waitUntil: 'networkidle0' });

  // Load a slide that has Alt+Tab or manually trigger showAltTab
  await page.evaluate(() => {
    window.loadSlide({
      app: 'vscode',
      isCode: true,
      heading: 'server.js',
      folderName: 'videogenerator',
      fileName: 'server.js',
      code: 'const videoController = require("./controllers/video.controller");\nconst storageService = require("./services/storage.service");\nconst currentRenderJob = videoController.getCurrentRenderJob();\n\nif (currentRenderJob) {\n    await storageService.saveJob(currentRenderJob.id, {\n        status: "complete"\n    });\n}',
      switchApp: 'paint'
    });

    window.renderFrame(10.0, 10.0);

    // Manually display the alttab overlay with paint active
    const overlay = document.getElementById('alttab-overlay');
    if (overlay) overlay.classList.remove('hidden');

    const cardPaint = document.getElementById('alttab-card-paint');
    if (cardPaint) cardPaint.classList.add('active');
  });

  const outDir = 'C:/Users/Admin B/.gemini/antigravity/brain/735c8f55-d79a-480c-8494-47c6915ec83a';
  await page.screenshot({ path: path.join(outDir, 'verified_alttab_translucent.png') });
  console.log('Saved verified Alt+Tab translucent render');

  const modalEl = await page.$('.alttab-modal');
  if (modalEl) {
    await modalEl.screenshot({ path: path.join(outDir, 'verified_alttab_modal_crop.png') });
    console.log('Saved Alt+Tab modal crop');
  }
  await browser.close();
}

testCurrentAltTab();
