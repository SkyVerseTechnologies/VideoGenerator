const puppeteer = require('puppeteer');
const fs = require('fs');
const path = require('path');

(async () => {
  const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1400, height: 750 });

  const userImg1 = fs.readFileSync('C:/Users/Admin B/.gemini/antigravity/brain/735c8f55-d79a-480c-8494-47c6915ec83a/.user_uploaded/media_1795675132737_5bed979e.jpg').toString('base64');
  const userImg2 = fs.readFileSync('C:/Users/Admin B/.gemini/antigravity/brain/735c8f55-d79a-480c-8494-47c6915ec83a/.user_uploaded/media_1795675203634_fdd57d1a.png').toString('base64');
  const newAppImg = fs.readFileSync('C:/Users/Admin B/.gemini/antigravity/brain/735c8f55-d79a-480c-8494-47c6915ec83a/verified_shaky_rendered_board.png').toString('base64');

  await page.setContent(`
    <!DOCTYPE html>
    <html>
    <head>
      <style>
        body { background: #0f172a; color: #f8fafc; font-family: -apple-system, sans-serif; padding: 24px; margin: 0; }
        h1 { color: #38bdf8; font-size: 20px; margin-top: 0; }
        .row { display: flex; gap: 16px; }
        .card { flex: 1; background: #1e293b; border-radius: 8px; padding: 12px; border: 1px solid #334155; }
        .title { font-weight: 600; font-size: 13px; margin-bottom: 8px; display: flex; justify-content: space-between; }
        .badge-bad { background: #dc2626; color: #fff; padding: 2px 6px; border-radius: 4px; font-size: 11px; }
        .badge-target { background: #d97706; color: #fff; padding: 2px 6px; border-radius: 4px; font-size: 11px; }
        .badge-fixed { background: #16a34a; color: #fff; padding: 2px 6px; border-radius: 4px; font-size: 11px; }
        img { width: 100%; height: 320px; object-fit: contain; background: #fff; border-radius: 4px; }
      </style>
    </head>
    <body>
      <h1>Flowchart Outlook & Architecture Alignment</h1>
      <div class="row">
        <div class="card">
          <div class="title">
            <span>Before: Cramped 2-Column Grid</span>
            <span class="badge-bad">Old Outlook</span>
          </div>
          <img src="data:image/jpeg;base64,${userImg1}" />
        </div>
        <div class="card">
          <div class="title">
            <span>Target: Balanced Diamond Branch (Image 2)</span>
            <span class="badge-target">User Reference</span>
          </div>
          <img src="data:image/png;base64,${userImg2}" />
        </div>
        <div class="card">
          <div class="title">
            <span>Now: Hand-Drawn Whiteboard Architecture</span>
            <span class="badge-fixed">Updated Application</span>
          </div>
          <img src="data:image/png;base64,${newAppImg}" />
        </div>
      </div>
    </body>
    </html>
  `);

  const outDir = 'C:/Users/Admin B/.gemini/antigravity/brain/735c8f55-d79a-480c-8494-47c6915ec83a';
  const outPath = path.join(outDir, 'flowchart_outlook_comparison.png');
  await page.screenshot({ path: outPath, fullPage: true });
  console.log('Saved flowchart_outlook_comparison.png');

  await browser.close();
})();
