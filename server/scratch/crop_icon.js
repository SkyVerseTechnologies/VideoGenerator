const puppeteer = require('puppeteer');

(async () => {
  const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox'] });
  const page = await browser.newPage();
  const imgPath = 'C:/Users/Admin B/.gemini/antigravity/brain/735c8f55-d79a-480c-8494-47c6915ec83a/.user_uploaded/media_1795590354849_057279c1.jpg';
  
  await page.setContent(`
    <canvas id="c" width="717" height="307"></canvas>
    <script>
      const img = new Image();
      img.onload = () => {
        const ctx = document.getElementById('c').getContext('2d');
        ctx.drawImage(img, 0, 0);
        // Find blue pixels on right half (x > 350, y < 150)
        const id = ctx.getImageData(350, 40, 200, 100);
        let minX = 999, maxX = 0, minY = 999, maxY = 0;
        for (let y = 0; y < 100; y++) {
          for (let x = 0; x < 200; x++) {
            const idx = (y * 200 + x) * 4;
            const r = id.data[idx], g = id.data[idx+1], b = id.data[idx+2];
            // Blue icon: b > 150 && b > r + 40 && b > g + 20
            if (b > 130 && b > r + 30) {
              if (x < minX) minX = x;
              if (x > maxX) maxX = x;
              if (y < minY) minY = y;
              if (y > maxY) maxY = y;
            }
          }
        }
        window._crop = { x: 350 + minX, y: 40 + minY, w: maxX - minX, h: maxY - minY };
      };
      img.src = "file:///${imgPath}";
    </script>
  `);

  await page.waitForFunction(() => window._crop !== undefined);
  const crop = await page.evaluate(() => window._crop);
  console.log('Detected icon crop:', crop);

  // Take screenshot zoomed 4x
  const zoomHtml = `
    <body style="margin:0; background:#f0f0f0; display:flex; align-items:center; justify-content:center; height:100vh;">
      <div style="width:${crop.w * 8}px; height:${crop.h * 8}px; overflow:hidden; border:1px solid #ccc;">
        <img src="file:///${imgPath}" style="margin-left:-${crop.x * 8}px; margin-top:-${crop.y * 8}px; width:${717 * 8}px; height:${307 * 8}px; image-rendering:pixelated;" />
      </div>
    </body>
  `;
  await page.setContent(zoomHtml);
  const outPath = 'C:/Users/Admin B/.gemini/antigravity/brain/735c8f55-d79a-480c-8494-47c6915ec83a/notepad_icon_zoom.png';
  await page.screenshot({ path: outPath });
  console.log('Saved zoom to:', outPath);

  await browser.close();
})();
