const fs = require('fs');
const puppeteer = require('puppeteer');

(async () => {
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1200, height: 700 });
  
  const imgPath = 'C:/Users/Admin B/.gemini/antigravity/brain/735c8f55-d79a-480c-8494-47c6915ec83a/.user_uploaded/media_1795665688346_39594a67.png';
  const imgData = fs.readFileSync(imgPath).toString('base64');
  
  await page.setContent(`
    <html>
      <head>
        <link href="https://fonts.googleapis.com/css2?family=Roboto+Mono&family=Inconsolata&family=Ubuntu+Mono&family=Source+Code+Pro&display=swap" rel="stylesheet">
        <style>
          body { background: #1e1e1e; color: #858585; font-size: 14px; padding: 20px; display: flex; gap: 20px; }
          .col { display: flex; flex-direction: column; align-items: center; }
          .title { color: #fff; font-size: 12px; margin-bottom: 10px; font-family: sans-serif; text-align: center; }
          .numbers { line-height: 23.64px; font-size: 14px; }
          .zoom-orig { image-rendering: pixelated; width: 50px; height: auto; }
        </style>
      </head>
      <body>
        <div class="col">
          <div class="title">Original</div>
          <img class="zoom-orig" src="data:image/png;base64,${imgData}" />
        </div>
        <div class="col">
          <div class="title">Courier New</div>
          <div class="numbers" style="font-family: 'Courier New', monospace;">
            1<br>2<br>3<br>4<br>5<br>6<br>7<br>8<br>9<br>10<br>11<br>12<br>13<br>14<br>15<br>16<br>17<br>18<br>19<br>20<br>21<br>22<br>23<br>24<br>25
          </div>
        </div>
        <div class="col">
          <div class="title">Lucida Console</div>
          <div class="numbers" style="font-family: 'Lucida Console', monospace;">
            1<br>2<br>3<br>4<br>5<br>6<br>7<br>8<br>9<br>10<br>11<br>12<br>13<br>14<br>15<br>16<br>17<br>18<br>19<br>20<br>21<br>22<br>23<br>24<br>25
          </div>
        </div>
        <div class="col">
          <div class="title">Inconsolata</div>
          <div class="numbers" style="font-family: 'Inconsolata', monospace;">
            1<br>2<br>3<br>4<br>5<br>6<br>7<br>8<br>9<br>10<br>11<br>12<br>13<br>14<br>15<br>16<br>17<br>18<br>19<br>20<br>21<br>22<br>23<br>24<br>25
          </div>
        </div>
        <div class="col">
          <div class="title">Roboto Mono</div>
          <div class="numbers" style="font-family: 'Roboto Mono', monospace;">
            1<br>2<br>3<br>4<br>5<br>6<br>7<br>8<br>9<br>10<br>11<br>12<br>13<br>14<br>15<br>16<br>17<br>18<br>19<br>20<br>21<br>22<br>23<br>24<br>25
          </div>
        </div>
        <div class="col">
          <div class="title">Ubuntu Mono</div>
          <div class="numbers" style="font-family: 'Ubuntu Mono', monospace;">
            1<br>2<br>3<br>4<br>5<br>6<br>7<br>8<br>9<br>10<br>11<br>12<br>13<br>14<br>15<br>16<br>17<br>18<br>19<br>20<br>21<br>22<br>23<br>24<br>25
          </div>
        </div>
        <div class="col">
          <div class="title">Source Code Pro</div>
          <div class="numbers" style="font-family: 'Source Code Pro', monospace;">
            1<br>2<br>3<br>4<br>5<br>6<br>7<br>8<br>9<br>10<br>11<br>12<br>13<br>14<br>15<br>16<br>17<br>18<br>19<br>20<br>21<br>22<br>23<br>24<br>25
          </div>
        </div>
      </body>
    </html>
  `);
  
  await page.screenshot({
    path: 'C:/Users/Admin B/.gemini/antigravity/brain/735c8f55-d79a-480c-8494-47c6915ec83a/font_comparison_round2.png',
    fullPage: true
  });
  console.log('Saved font_comparison_round2.png');
  await browser.close();
})();
