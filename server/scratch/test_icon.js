const puppeteer = require('puppeteer');
const fs = require('fs');

(async () => {
  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-gpu']
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 350, height: 180 });

  const svgIcon = `
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
      <defs>
        <linearGradient id="paintPaletteGrad" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#38BDF8"/>
          <stop offset="50%" stop-color="#0284C7"/>
          <stop offset="100%" stop-color="#0369A1"/>
        </linearGradient>
        <linearGradient id="paintHandleGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#D97706"/>
          <stop offset="100%" stop-color="#92400E"/>
        </linearGradient>
        <linearGradient id="paintFerruleGrad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#CBD5E1"/>
          <stop offset="50%" stop-color="#FFFFFF"/>
          <stop offset="100%" stop-color="#94A3B8"/>
        </linearGradient>
      </defs>
      <!-- Palette with thumb hole cut out -->
      <path d="M12 2.5C6.75 2.5 2.5 6.75 2.5 12c0 5.25 4.25 9.5 9.5 9.5 1.2 0 2.2-.9 2.2-2.1 0-.6-.2-1.1-.6-1.5-.4-.4-.6-1-.6-1.5 0-1.2 1-2.2 2.2-2.2H17c3.7 0 6.7-3 6.7-6.7 0-4.1-5.1-7.5-11.7-7.5z" 
            fill="url(#paintPaletteGrad)"/>
      <!-- Paint drops -->
      <circle cx="7" cy="8.5" r="1.6" fill="#FACC15"/>
      <circle cx="11.5" cy="6" r="1.6" fill="#22C55E"/>
      <circle cx="6" cy="13.5" r="1.6" fill="#EF4444"/>
      <!-- Paintbrush handle -->
      <rect x="18" y="11.5" width="2.2" height="9.5" rx="1.1" fill="url(#paintHandleGrad)"/>
      <!-- Ferrule -->
      <rect x="17.6" y="8" width="3" height="3.8" rx="0.8" fill="url(#paintFerruleGrad)"/>
      <!-- Bristles -->
      <path d="M17.6 8.2c0-1.8 1.5-3.5 1.5-3.5s1.5 1.7 1.5 3.5z" fill="#FEF08A"/>
    </svg>
  `;

  await page.setContent(`
    <!DOCTYPE html>
    <html>
    <head>
      <style>
        body { margin: 0; background: #ffffff; display: flex; align-items: center; justify-content: center; height: 100vh; gap: 30px; font-family: 'Segoe UI', sans-serif; }
        .card-header { display: flex; align-items: center; gap: 10px; font-size: 13px; font-weight: 500; color: #111827; }
        .zoomed { transform: scale(3.5); transform-origin: center; }
      </style>
    </head>
    <body>
      <div class="card-header">
        ${svgIcon}
        <span>Untitled - Paint</span>
      </div>
      <div class="zoomed">
        ${svgIcon}
      </div>
    </body>
    </html>
  `);

  const outPath = 'C:/Users/Admin B/.gemini/antigravity/brain/735c8f55-d79a-480c-8494-47c6915ec83a/test_paint_icon.png';
  await page.screenshot({ path: outPath });
  console.log('Saved test icon to:', outPath);
  await browser.close();
})();
