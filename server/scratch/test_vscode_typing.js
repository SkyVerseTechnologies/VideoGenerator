const puppeteer = require('puppeteer');
const path = require('path');
const os = require('os');
const fs = require('fs');

async function testVSCodeTyping() {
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
    executablePath: chromePath,
    headless: 'new',
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-gpu',
      '--window-size=1280,720',
      '--hide-scrollbars'
    ],
    userDataDir: path.join(os.tmpdir(), 'puppeteer_vscode_' + Date.now())
  });

  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 720 });
    await page.goto(fileUrl, { waitUntil: 'networkidle0' });

    const outDir = 'C:/Users/Admin B/.gemini/antigravity/brain/735c8f55-d79a-480c-8494-47c6915ec83a';

    // Test with comment in input code (exactly what was in user's screenshot)
    await page.evaluate(() => {
      window.loadSlide({
        app: 'vscode',
        isCode: true,
        heading: 'Python Conditionals',
        subheading: 'if statement',
        fileName: 'main.py',
        code: `temperature = 25\n\n# Check if the temperature is greater than 20\nif temperature > 20:\n    print("It's a warm day! Let's get ice cream!")\n\nprint("Program finished.")`,
        codeOutput: `It's a warm day! Let's get ice cream!\nProgram finished.`
      });

      // 1. Render at 50% progress (mid typing - comments must be filtered out)
      window.renderFrame(5.0, 10.0);
    });

    const imgTyping = path.join(outDir, 'vscode_mid_typing_no_comments.png');
    await page.screenshot({ path: imgTyping });
    console.log('Saved mid typing screenshot to:', imgTyping);

    // 2. Render at 85% progress (code finished, terminal executed)
    await page.evaluate(() => {
      window.renderFrame(8.5, 10.0);
    });

    const imgExecuted = path.join(outDir, 'vscode_executed_terminal.png');
    await page.screenshot({ path: imgExecuted });
    console.log('Saved terminal executed screenshot to:', imgExecuted);

  } catch (err) {
    console.error('Test error:', err);
  } finally {
    await browser.close();
  }
}

testVSCodeTyping();
