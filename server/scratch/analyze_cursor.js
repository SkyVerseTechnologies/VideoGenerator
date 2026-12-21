const fs = require('fs');
const puppeteer = require('puppeteer');

(async () => {
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage();
  const imgPath = 'C:/Users/Admin B/.gemini/antigravity/brain/735c8f55-d79a-480c-8494-47c6915ec83a/.user_uploaded/media_1795635277587_64e978ef.png';
  const imgData = fs.readFileSync(imgPath).toString('base64');
  
  await page.setContent(`
    <img id="img" src="data:image/png;base64,${imgData}" />
    <canvas id="cv"></canvas>
  `);
  
  const result = await page.evaluate(() => {
    const img = document.getElementById('img');
    const cv = document.getElementById('cv');
    cv.width = img.naturalWidth;
    cv.height = img.naturalHeight;
    const ctx = cv.getContext('2d');
    ctx.drawImage(img, 0, 0);
    
    const imgData = ctx.getImageData(0, 0, cv.width, cv.height);
    const data = imgData.data;
    
    // Scan all pixels with x > 320
    let colStats = [];
    for (let x = 320; x < cv.width; x++) {
      for (let y = 0; y < cv.height; y++) {
        const idx = (y * cv.width + x) * 4;
        const r = data[idx], g = data[idx+1], b = data[idx+2];
        if (r > 150 && g > 150 && b > 150) {
          colStats.push({ x, y, r, g, b, hex: '#' + [r,g,b].map(v => v.toString(16).padStart(2, '0')).join('') });
        }
      }
    }
    
    const minX = Math.min(...colStats.map(p => p.x));
    const maxX = Math.max(...colStats.map(p => p.x));
    const minY = Math.min(...colStats.map(p => p.y));
    const maxY = Math.max(...colStats.map(p => p.y));
    
    const centerP = colStats.find(p => p.x === Math.floor((minX+maxX)/2) && p.y === Math.floor((minY+maxY)/2));
    
    return {
      box: { minX, maxX, minY, maxY, width: maxX - minX + 1, height: maxY - minY + 1 },
      centerColor: centerP,
      totalPixels: colStats.length, samplePixels: colStats.filter(p => p.x >= 335).slice(0, 5)
    };
  });
  
  console.log(JSON.stringify(result, null, 2));
  await browser.close();
})();
