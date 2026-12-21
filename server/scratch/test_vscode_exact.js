const puppeteer = require('puppeteer');
const path = require('path');
const os = require('os');
const fs = require('fs');

async function testVSCodeMinimapAndLines() {
  const htmlPath = path.resolve(__dirname, '../templates/screen_share.html').replace(/\\/g, '/');
  const fileUrl = 'file:///' + htmlPath;

  const chromePaths = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    process.env.CHROME_BIN,
    puppeteer.executablePath()
  ];
  let chromePath = chromePaths.find(p => p && fs.existsSync(p));

  const browser = await puppeteer.launch({
    headless: 'new',
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-gpu',
      '--window-size=1280,720',
      '--hide-scrollbars'
    ],
    userDataDir: path.join(os.tmpdir(), 'puppeteer_vscode_minimap_' + Date.now())
  });

  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 720 });
    await page.goto(fileUrl, { waitUntil: 'networkidle0' });

    const outDir = 'C:/Users/Admin B/.gemini/antigravity/brain/735c8f55-d79a-480c-8494-47c6915ec83a';

    // 1. HTML slide with code matching user's new screenshot
    await page.evaluate(() => {
      window.loadSlide({
        app: 'vscode',
        isCode: true,
        heading: 'human_style_diagram',
        folderName: 'human_style-diagram',
        titleFolder: 'human_style_diagram',
        fileName: 'index.html',
        code: `<html lang="en">\n<body>\n  <script>\n    ctx.moveTo(90, 53);\n    ctx.lineTo(70, 53);\n\n    ctx.moveTo(70, 54);\n    ctx.lineTo(46, 54);\n\n    ctx.stroke();\n  </script>\n</body>\n</html>`,
        codeOutput: ``
      });

      window.renderFrame(10.0, 10.0);
    });

    const imgHtmlMinimap = path.join(outDir, 'vscode_html_minimap_and_lines.png');
    await page.screenshot({ path: imgHtmlMinimap });
    console.log('Saved HTML with minimap screenshot to:', imgHtmlMinimap);

    const termEl = await page.$('.vscode-terminal-panel');
    if (termEl) {
      const imgTermZoom = path.join(outDir, 'rendered_terminal_zoom.png');
      await termEl.screenshot({ path: imgTermZoom });
      console.log('Saved terminal zoom screenshot to:', imgTermZoom);
    }

    // Zoom crop 1: Bottom left corner (activity bar, timeline, status bar remote button & items)
    await page.screenshot({
      path: path.join(outDir, 'verified_bottom_left_corner.png'),
      clip: { x: 0, y: 560, width: 300, height: 160 }
    });

    // Zoom crop 2: Code editor bottom with border-radius meeting terminal topbar
    await page.screenshot({
      path: path.join(outDir, 'verified_code_border_radius_terminal.png'),
      clip: { x: 230, y: 440, width: 350, height: 160 }
    });

    // 2. Python slide with minimap and execution
    await page.evaluate(() => {
      window.loadSlide({
        app: 'vscode',
        isCode: true,
        heading: 'Python Conditionals',
        folderName: 'python',
        titleFolder: 'python',
        fileName: 'main.py',
        code: `temperature = 25\n\nif temperature > 20:\n    print("It's a warm day! Let's get ice cream!")\n\nprint("Program finished.")`,
        codeOutput: `It's a warm day! Let's get ice cream!\nProgram finished.`
      });

      window.renderFrame(8.5, 10.0);
    });

    const imgPyMinimap = path.join(outDir, 'vscode_py_minimap_and_lines.png');
    await page.screenshot({ path: imgPyMinimap });
    console.log('Saved Python with minimap screenshot to:', imgPyMinimap);

  } catch (err) {
    console.error('Test error:', err);
  } finally {
    await browser.close();
  }
}

testVSCodeMinimapAndLines();
