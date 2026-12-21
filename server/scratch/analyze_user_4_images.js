const puppeteer = require('puppeteer');
const path = require('path');
const fs = require('fs');

(async () => {
  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  const page = await browser.newPage();

  const userImgDir = 'C:/Users/Admin B/.gemini/antigravity/brain/735c8f55-d79a-480c-8494-47c6915ec83a/.user_uploaded';
  const img1 = path.join(userImgDir, 'media_1795635277587_64e978ef.png');
  const img2 = path.join(userImgDir, 'media_1795664942674_74a1751d.png');
  const img3 = path.join(userImgDir, 'media_1795665688346_39594a67.png');
  const img4 = path.join(userImgDir, 'media_1795666499345_3b17b0f0.png');

  console.log('Img1 exists:', fs.existsSync(img1));
  console.log('Img2 exists:', fs.existsSync(img2));
  console.log('Img3 exists:', fs.existsSync(img3));
  console.log('Img4 exists:', fs.existsSync(img4));

  // Let's inspect img4 (status bar) colors
  const b64 = fs.readFileSync(img4).toString('base64');
  const html = `
    <html><body>
    <img id="img4" src="data:image/png;base64,${b64}" />
    <canvas id="c"></canvas>
    </body></html>
  `;
  await page.setContent(html);
  await page.waitForSelector('#img4');

  const result = await page.evaluate(() => {
    const img = document.getElementById('img4');
    const c = document.getElementById('c');
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    const ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0);

    // Sample background color (e.g. top-left)
    const bgData = ctx.getImageData(5, 5, 1, 1).data;

    // Find dominant non-bg text colors
    const colors = {};
    const imgData = ctx.getImageData(0, 0, c.width, c.height).data;
    for (let i = 0; i < imgData.length; i += 4) {
      const r = imgData[i], g = imgData[i+1], b = imgData[i+2], a = imgData[i+3];
      if (a > 100 && (Math.abs(r - bgData[0]) > 20 || Math.abs(g - bgData[1]) > 20 || Math.abs(b - bgData[2]) > 20)) {
        const hex = '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
        colors[hex] = (colors[hex] || 0) + 1;
      }
    }

    const sorted = Object.entries(colors).sort((a,b) => b[1] - a[1]).slice(0, 15);
    return {
      width: img.naturalWidth,
      height: img.naturalHeight,
      bg: `rgb(${bgData[0]}, ${bgData[1]}, ${bgData[2]})`,
      topColors: sorted
    };
  });

  console.log('Status bar img4 analysis:', JSON.stringify(result, null, 2));

  await browser.close();
})();
