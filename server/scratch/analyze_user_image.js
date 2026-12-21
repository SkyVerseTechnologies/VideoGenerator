const puppeteer = require('puppeteer');
const path = require('path');
const fs = require('fs');

async function inspect() {
  const chromePaths = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    puppeteer.executablePath()
  ];
  let chromePath = chromePaths.find(p => p && fs.existsSync(p));

  const browser = await puppeteer.launch({
    headless: 'new',
    executablePath: chromePath,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const page = await browser.newPage();
  const imgPath = 'C:/Users/Admin B/.gemini/antigravity/brain/735c8f55-d79a-480c-8494-47c6915ec83a/.user_uploaded/media_1795602721778_144ca054.png';
  const outDir = 'C:/Users/Admin B/.gemini/antigravity/brain/735c8f55-d79a-480c-8494-47c6915ec83a';

  await page.goto('file:///' + imgPath.replace(/\\/g, '/'));
  
  // Set viewport to image size
  const dims = await page.evaluate(() => {
    const img = document.querySelector('img');
    return { width: img.naturalWidth, height: img.naturalHeight };
  });
  console.log('Image dimensions:', dims);
  await page.setViewport(dims);

  // Crop 1: Middle Left circle (lines 63-65 and Output terminal corner)
  // Look at where circle 1 is: ~x: 100 to 250, y: 550 to 750 (scaled to dims)
  // Let's crop full left boundary from explorer to editor
  const scaleX = dims.width / 1024; // estimate
  console.log('dims.width:', dims.width, 'dims.height:', dims.height);

  // Let's sample colors directly using canvas
  const colorReport = await page.evaluate(() => {
    const img = document.querySelector('img');
    const c = document.createElement('canvas');
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    const ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0);

    function sample(x, y) {
      const p = ctx.getImageData(Math.round(x), Math.round(y), 1, 1).data;
      return {
        r: p[0], g: p[1], b: p[2],
        hex: '#' + [p[0], p[1], p[2]].map(v => v.toString(16).padStart(2, '0')).join('')
      };
    }

    // sample grid
    return {
      activityBar: sample(20, 200),
      explorerSidebar: sample(80, 200),
      editorTabActive: sample(200, 60),
      editorTabInactive: sample(350, 60),
      editorBodyCode: sample(350, 300),
      editorGutter: sample(175, 300),
      terminalBar: sample(500, c.height * 0.72),
      terminalBody: sample(500, c.height * 0.85),
      statusbar: sample(300, c.height - 10),
      timelineBg: sample(80, c.height * 0.92)
    };
  });

  console.log('Color Report:\n', JSON.stringify(colorReport, null, 2));

  // Now let's crop the 3 circled areas:
  // Circle 1: Junction between code gutter and terminal top-left
  // Circle 2: Terminal topbar center & right
  // Circle 3: Bottom-left corner (Activity bar bottom, Timeline, status bar left)

  // 1. Circle 1: code gutter & terminal top-left corner
  await page.screenshot({
    path: path.join(outDir, 'crop_user_circle1_gutter_terminal.png'),
    clip: {
      x: Math.round(dims.width * 0.08),
      y: Math.round(dims.height * 0.60),
      width: Math.round(dims.width * 0.25),
      height: Math.round(dims.height * 0.22)
    }
  });

  // 2. Circle 2: Terminal top bar
  await page.screenshot({
    path: path.join(outDir, 'crop_user_circle2_terminal_topbar.png'),
    clip: {
      x: Math.round(dims.width * 0.35),
      y: Math.round(dims.height * 0.68),
      width: Math.round(dims.width * 0.60),
      height: Math.round(dims.height * 0.12)
    }
  });

  // 3. Circle 3: Bottom left corner
  await page.screenshot({
    path: path.join(outDir, 'crop_user_circle3_bottom_left.png'),
    clip: {
      x: 0,
      y: Math.round(dims.height * 0.85),
      width: Math.round(dims.width * 0.25),
      height: Math.round(dims.height * 0.15)
    }
  });

  console.log('Crops generated!');
  await browser.close();
}

inspect();
