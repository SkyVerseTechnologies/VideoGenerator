const puppeteer = require('puppeteer');
const fs = require('fs');

(async () => {
  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-gpu']
  });
  const page = await browser.newPage();
  const imgPath = 'C:/Users/Admin B/.gemini/antigravity/brain/735c8f55-d79a-480c-8494-47c6915ec83a/.user_uploaded/media_1795591909355_b93f57e0.png';
  const b64 = fs.readFileSync(imgPath).toString('base64');
  
  await page.setContent(`
    <!DOCTYPE html>
    <html><head><style>body{margin:0;padding:0;background:#000;}</style></head>
    <body><img id="img" src="data:image/png;base64,${b64}" style="display:block;" /></body></html>
  `);

  await page.waitForSelector('#img');
  const dims = await page.evaluate(() => {
    const el = document.getElementById('img');
    return { w: el.naturalWidth, h: el.naturalHeight };
  });
  console.log('Image dims:', dims);

  await page.setViewport({ width: dims.w, height: dims.h });

  const outCrop = 'C:/Users/Admin B/.gemini/antigravity/brain/735c8f55-d79a-480c-8494-47c6915ec83a/paint_top_crop.png';
  await page.screenshot({
    path: outCrop,
    clip: { x: 0, y: 0, width: 850, height: 230 }
  });
  console.log('Saved top crop to:', outCrop);

  // Crop specifically around the Paint icon in the titlebar (x: 0 to 40, y: 0 to 30)
  const outIcon = 'C:/Users/Admin B/.gemini/antigravity/brain/735c8f55-d79a-480c-8494-47c6915ec83a/paint_icon_zoom.png';
  await page.screenshot({
    path: outIcon,
    clip: { x: 0, y: 0, width: 40, height: 32 }
  });
  console.log('Saved icon crop to:', outIcon);

  await browser.close();
})();
