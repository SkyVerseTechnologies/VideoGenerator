const puppeteer = require('puppeteer');
const path = require('path');
const fs = require('fs');

async function inspectAltTab() {
  const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox'] });
  const page = await browser.newPage();
  const imgPath = 'C:/Users/Admin B/.gemini/antigravity/brain/735c8f55-d79a-480c-8494-47c6915ec83a/.user_uploaded/media_1795632538803_eed113bb.jpg';
  const outDir = 'C:/Users/Admin B/.gemini/antigravity/brain/735c8f55-d79a-480c-8494-47c6915ec83a';

  await page.goto('file:///' + imgPath.replace(/\\/g, '/'));
  const dims = await page.evaluate(() => {
    const img = document.querySelector('img');
    return { width: img.naturalWidth, height: img.naturalHeight };
  });
  console.log('Image dimensions:', dims);
  await page.setViewport(dims);

  const analysis = await page.evaluate((d) => {
    const img = document.querySelector('img');
    const c = document.createElement('canvas');
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    const ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0);

    function sample(x, y) {
      const p = ctx.getImageData(Math.round(x), Math.round(y), 1, 1).data;
      return {
        r: p[0], g: p[1], b: p[2],
        hex: '#' + [p[0], p[1], p[2]].map(v => v.toString(16).padStart(2, '0')).join('')
      };
    }

    return {
      modalTopLeftCorner: sample(d.width * 0.1, d.height * 0.40),
      modalTopEdgeCenter: sample(d.width * 0.5, d.height * 0.40),
      modalBetweenCards: sample(d.width * 0.525, d.height * 0.55),
      modalBottomEdge: sample(d.width * 0.5, d.height * 0.76),
      behindModalCode: sample(d.width * 0.5, d.height * 0.20),
      activeCardBorder: sample(d.width * 0.61, d.height * 0.45)
    };
  }, dims);

  console.log('Analysis:\n', JSON.stringify(analysis, null, 2));

  // Crop the Alt+Tab modal
  await page.screenshot({
    path: path.join(outDir, 'crop_user_alttab_modal.png'),
    clip: {
      x: Math.round(dims.width * 0.05),
      y: Math.round(dims.height * 0.35),
      width: Math.round(dims.width * 0.90),
      height: Math.round(dims.height * 0.43)
    }
  });

  await browser.close();
}

inspectAltTab();
