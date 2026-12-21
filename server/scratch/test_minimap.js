const puppeteer = require('puppeteer');

(async () => {
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage();
  await page.setContent(`
    <html>
      <body style="background:#131314; margin:0; padding:20px;">
        <div id="t1" style="font-size: 2px; line-height: 3px; font-family: monospace; color: #fff;">function runExample() {</div>
        <div id="t2" style="font-size: 10px; line-height: 14px; transform: scale(0.22); transform-origin: top left; font-family: monospace; color: #fff; width: 300px;">function runExample() {</div>
      </body>
    </html>
  `);
  
  const res = await page.evaluate(() => {
    const el1 = document.getElementById('t1');
    const el2 = document.getElementById('t2');
    return {
      t1_computedFontSize: window.getComputedStyle(el1).fontSize,
      t1_rect: el1.getBoundingClientRect(),
      t2_computedFontSize: window.getComputedStyle(el2).fontSize,
      t2_rect: el2.getBoundingClientRect()
    };
  });
  console.log(JSON.stringify(res, null, 2));
  await browser.close();
})();
