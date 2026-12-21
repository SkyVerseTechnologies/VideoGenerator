const puppeteer = require('puppeteer');
const path = require('path');

async function testBlur() {
  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--enable-features=UseSkiaRenderer']
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 800, height: 600 });
  await page.setContent(`
    <html>
    <body style="margin:0; background: #121212; color: #fff; font-family: sans-serif;">
      <div style="padding: 40px; font-size: 24px; line-height: 1.6;">
        <p>Line 1: const videoController = require('./controllers/video.controller');</p>
        <p>Line 2: const storageService = require('./services/storage.service');</p>
        <p>Line 3: const currentRenderJob = videoController.getCurrentRenderJob();</p>
        <p>Line 4: if (currentRenderJob) {</p>
        <p>Line 5: await storageService.saveJob(currentRenderJob.id);</p>
        <p>Line 6: console.log('Job saved successfully');</p>
      </div>

      <div style="position: fixed; top: 100px; left: 100px; width: 600px; height: 350px;
                  background: rgba(140, 140, 145, 0.45);
                  backdrop-filter: blur(25px);
                  -webkit-backdrop-filter: blur(25px);
                  border: 1px solid rgba(255, 255, 255, 0.3);
                  border-radius: 16px;
                  box-shadow: 0 20px 50px rgba(0,0,0,0.5);
                  display: flex; align-items: center; justify-content: center; font-size: 28px;">
        ALT TAB GLASS MODAL
      </div>
    </body>
    </html>
  `);
  await page.screenshot({ path: 'C:/Users/Admin B/.gemini/antigravity/brain/735c8f55-d79a-480c-8494-47c6915ec83a/test_blur_result.png' });
  await browser.close();
  console.log('Saved test blur result');
}
testBlur();
