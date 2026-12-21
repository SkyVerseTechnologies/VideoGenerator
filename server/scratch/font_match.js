const fs = require('fs');
const puppeteer = require('puppeteer');

(async () => {
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1000, height: 800 });
  
  const imgPath = 'C:/Users/Admin B/.gemini/antigravity/brain/735c8f55-d79a-480c-8494-47c6915ec83a/.user_uploaded/media_1795665688346_39594a67.png';
  const imgData = fs.readFileSync(imgPath).toString('base64');
  
  // Test common fonts at font-size: 14px, 15px, 16px with line-height matching
  await page.setContent(`
    <html>
      <head>
        <link href="https://fonts.googleapis.com/css2?family=Fira+Code:wght@400;500&family=JetBrains+Mono:wght@400;500&family=Source+Code+Pro:wght@400;500&family=Inconsolata:wght@400;500&display=swap" rel="stylesheet">
        <style>
          body { background: #181818; color: #858585; padding: 20px; display: flex; gap: 15px; }
          .col { display: flex; flex-direction: column; align-items: center; }
          .title { color: #fff; font-size: 11px; margin-bottom: 5px; font-family: sans-serif; }
          .box { line-height: 23.64px; font-size: 14px; text-align: right; width: 35px; }
          .orig { width: 35px; height: 591px; display: block; }
        </style>
      </head>
      <body>
        <div class="col">
          <div class="title">ORIGINAL</div>
          <img class="orig" src="data:image/png;base64,${imgData}" />
        </div>
        <div class="col">
          <div class="title">Consolas 14</div>
          <div class="box" style="font-family: Consolas, monospace; font-size: 14px;">
            1<br>2<br>3<br>4<br>5<br>6<br>7<br>8<br>9<br>10<br>11<br>12<br>13<br>14<br>15<br>16<br>17<br>18<br>19<br>20<br>21<br>22<br>23<br>24<br>25
          </div>
        </div>
        <div class="col">
          <div class="title">Cascadia Mono 14</div>
          <div class="box" style="font-family: 'Cascadia Mono', 'Cascadia Code', monospace; font-size: 14px;">
            1<br>2<br>3<br>4<br>5<br>6<br>7<br>8<br>9<br>10<br>11<br>12<br>13<br>14<br>15<br>16<br>17<br>18<br>19<br>20<br>21<br>22<br>23<br>24<br>25
          </div>
        </div>
        <div class="col">
          <div class="title">Segoe UI 14</div>
          <div class="box" style="font-family: 'Segoe UI', sans-serif; font-size: 14px;">
            1<br>2<br>3<br>4<br>5<br>6<br>7<br>8<br>9<br>10<br>11<br>12<br>13<br>14<br>15<br>16<br>17<br>18<br>19<br>20<br>21<br>22<br>23<br>24<br>25
          </div>
        </div>
        <div class="col">
          <div class="title">Courier New 14</div>
          <div class="box" style="font-family: 'Courier New', monospace; font-size: 14px;">
            1<br>2<br>3<br>4<br>5<br>6<br>7<br>8<br>9<br>10<br>11<br>12<br>13<br>14<br>15<br>16<br>17<br>18<br>19<br>20<br>21<br>22<br>23<br>24<br>25
          </div>
        </div>
        <div class="col">
          <div class="title">Fira Code 14</div>
          <div class="box" style="font-family: 'Fira Code', monospace; font-size: 14px;">
            1<br>2<br>3<br>4<br>5<br>6<br>7<br>8<br>9<br>10<br>11<br>12<br>13<br>14<br>15<br>16<br>17<br>18<br>19<br>20<br>21<br>22<br>23<br>24<br>25
          </div>
        </div>
        <div class="col">
          <div class="title">JetBrains 14</div>
          <div class="box" style="font-family: 'JetBrains Mono', monospace; font-size: 14px;">
            1<br>2<br>3<br>4<br>5<br>6<br>7<br>8<br>9<br>10<br>11<br>12<br>13<br>14<br>15<br>16<br>17<br>18<br>19<br>20<br>21<br>22<br>23<br>24<br>25
          </div>
        </div>
      </body>
    </html>
  `);
  
  await page.screenshot({
    path: 'C:/Users/Admin B/.gemini/antigravity/brain/735c8f55-d79a-480c-8494-47c6915ec83a/font_match_pixel_perfect.png',
    fullPage: true
  });
  console.log('Saved font_match_pixel_perfect.png');
  await browser.close();
})();
