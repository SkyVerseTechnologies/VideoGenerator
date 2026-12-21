const fs = require('fs');
const puppeteer = require('puppeteer');

(async () => {
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1024, height: 576 });
  
  const imgPath = 'C:/Users/Admin B/.gemini/antigravity/brain/735c8f55-d79a-480c-8494-47c6915ec83a/.user_uploaded/media_1795600803199_192e5c22.jpg';
  const imgData = fs.readFileSync(imgPath).toString('base64');
  
  await page.setContent(`
    <body style="margin:0; background:#000;">
      <img id="img" src="data:image/jpeg;base64,${imgData}" style="display:block; width:100%; height:auto;" />
    </body>
  `);
  
  // Crop the top right minimap area
  // Image is 1024 x 549
  const clip = { x: 920, y: 30, width: 90, height: 200 };
  await page.screenshot({
    path: 'C:/Users/Admin B/.gemini/antigravity/brain/735c8f55-d79a-480c-8494-47c6915ec83a/real_vscode_minimap_crop.png',
    clip
  });
  console.log('Saved real_vscode_minimap_crop.png');
  await browser.close();
})();
