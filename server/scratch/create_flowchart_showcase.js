const puppeteer = require('puppeteer');
const fs = require('fs');

async function createShowcase() {
  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1920, height: 1080 });

  const b64While = fs.readFileSync('C:/Users/Admin B/.gemini/antigravity/brain/735c8f55-d79a-480c-8494-47c6915ec83a/verified_while_loop_flowchart.png').toString('base64');
  const b64IfElse = fs.readFileSync('C:/Users/Admin B/.gemini/antigravity/brain/735c8f55-d79a-480c-8494-47c6915ec83a/verified_ifelse_flowchart.png').toString('base64');
  const b64Seq = fs.readFileSync('C:/Users/Admin B/.gemini/antigravity/brain/735c8f55-d79a-480c-8494-47c6915ec83a/verified_sequential_flowchart.png').toString('base64');

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <style>
        body {
          margin: 0; padding: 24px;
          background: #0f172a;
          color: #f8fafc;
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
          box-sizing: border-box;
        }
        h1 { margin: 0 0 6px 0; font-size: 26px; font-weight: 700; color: #38bdf8; }
        p { margin: 0 0 18px 0; font-size: 15px; color: #94a3b8; }
        .grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 20px;
        }
        .card {
          background: #1e293b;
          border-radius: 12px;
          overflow: hidden;
          border: 1px solid #334155;
          display: flex;
          flex-direction: column;
        }
        .card-header {
          padding: 12px 16px;
          font-weight: 600;
          font-size: 15px;
          background: #0f172a;
          border-bottom: 1px solid #334155;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }
        .badge {
          font-size: 11px;
          padding: 3px 8px;
          border-radius: 6px;
          background: #2563eb;
          color: #fff;
          font-weight: 600;
        }
        .card-body {
          padding: 8px;
          background: #ffffff;
          display: flex;
          justify-content: center;
          align-items: center;
          height: 820px;
        }
        img {
          max-width: 100%;
          max-height: 100%;
          object-fit: contain;
        }
      </style>
    </head>
    <body>
      <h1>Concept-Specific Flowcharts: Authentic Workflows in Human Hand-Drawn Marker Style</h1>
      <p>Each programming concept now receives its exact graph topology (Loops loop back, Branching splits & rejoins, Sequential flows linearly), rendered with 100% human-drawn marker whiteboard physics.</p>
      
      <div class="grid">
        <div class="card">
          <div class="card-header">
            <span>1. While Loop Flowchart</span>
            <span class="badge" style="background: #dc2626;">Loopback + Bypass</span>
          </div>
          <div class="card-body">
            <img src="data:image/png;base64,${b64While}" />
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <span>2. If-Else Decision Flowchart</span>
            <span class="badge" style="background: #2563eb;">2-Way Branch & Rejoin</span>
          </div>
          <div class="card-body">
            <img src="data:image/png;base64,${b64IfElse}" />
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <span>3. Sequential Steps Flowchart</span>
            <span class="badge" style="background: #16a34a;">Linear Execution</span>
          </div>
          <div class="card-body">
            <img src="data:image/png;base64,${b64Seq}" />
          </div>
        </div>
      </div>
    </body>
    </html>
  `;

  await page.setContent(html);
  const outPath = 'C:/Users/Admin B/.gemini/antigravity/brain/735c8f55-d79a-480c-8494-47c6915ec83a/concept_flowchart_showcase.png';
  await page.screenshot({ path: outPath, fullPage: true });
  console.log('Showcase saved to:', outPath);

  await browser.close();
}

createShowcase().catch(e => { console.error(e); process.exit(1); });
