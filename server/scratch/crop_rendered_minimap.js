const fs = require('fs');
const puppeteer = require('puppeteer');

(async () => {
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 720 });
  
  const imgPath = 'C:/Users/Admin B/.gemini/antigravity/brain/735c8f55-d79a-480c-8494-47c6915ec83a/vscode_html_minimap_and_lines.png';
  const imgData = fs.readFileSync(imgPath).toString('base64');
  
  await page.setContent(`
    <body style="margin:0; background:#000;">
      <img src="data:image/png;base64,${imgData}" style="display:block; width:1280px; height:720px;" />
    </body>
  `);
  
  // Crop minimap area: top right of editor
  const clip = { x: 1180, y: 35, width: 95, height: 200 };
  await page.screenshot({
    path: 'C:/Users/Admin B/.gemini/antigravity/brain/735c8f55-d79a-480c-8494-47c6915ec83a/rendered_minimap_crop.png',
    clip
  });
  console.log('Saved rendered_minimap_crop.png');
  await browser.close();
})();
