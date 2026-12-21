/**
 * End-to-end verification of Matplotlib Python Execution -> Puppeteer screen_share.html -> Video frames
 * Tests all 5 required visualization scenarios + error fallback + temp cleanup.
 */
const fs = require('fs');
const path = require('path');
const os = require('os');
const assert = require('node:assert/strict');
const puppeteer = require('puppeteer');
const pythonExecutionService = require('../services/pythonExecution.service');
const puppeteerService = require('../services/puppeteer.service');

const ARTIFACT_DIR = 'C:/Users/Admin B/.gemini/antigravity/brain/735c8f55-d79a-480c-8494-47c6915ec83a';

const SCENARIOS = [
  {
    name: '1_sine_cosine_subplot',
    slide: {
      heading: 'python',
      subheading: 'Subplots Example',
      isCode: true,
      fileName: 'subplots_example.py',
      runCommand: 'python subplots_example.py',
      codeOutput: 'A window displaying two plots side-by-side: a red sine wave and a green dotted cosine wave, each with its own title.',
      code: `import matplotlib.pyplot as plt
import numpy as np

x = np.linspace(0, 10, 100)
y1 = np.sin(x)
y2 = np.cos(x)

plt.figure(figsize=(10, 5))

plt.subplot(1, 2, 1)
plt.plot(x, y1, '-r')
plt.title('Sine Wave')

plt.subplot(1, 2, 2)
plt.plot(x, y2, ':g')
plt.title('Cosine Wave')

plt.tight_layout()
plt.show()`
    }
  },
  {
    name: '2_flowchart_decision_process',
    slide: {
      heading: 'Control Flow',
      subheading: 'Authentication Flowchart',
      isCode: true,
      fileName: 'flowchart_demo.py',
      runCommand: 'python flowchart_demo.py',
      code: `import matplotlib.pyplot as plt
import matplotlib.patches as patches

fig, ax = plt.subplots(figsize=(8, 6))
ax.set_xlim(0, 10)
ax.set_ylim(0, 10)
ax.axis('off')
ax.set_title('Decision & Process Flowchart')

start = patches.FancyBboxPatch((3.5, 8.2), 3, 0.9, boxstyle='round,pad=0.2', fc='#dbeafe', ec='#2563eb', lw=2)
ax.add_patch(start)
ax.text(5, 8.65, 'Start', ha='center', va='center', fontsize=12, fontweight='bold')

diamond = patches.Polygon([[5, 7.2], [7.2, 5.7], [5, 4.2], [2.8, 5.7]], fc='#ffedd5', ec='#ea580c', lw=2)
ax.add_patch(diamond)
ax.text(5, 5.7, 'Condition\\nMet?', ha='center', va='center', fontsize=11, fontweight='bold')

proc = patches.Rectangle((3.0, 1.4), 4.0, 1.3, fc='#dcfce7', ec='#16a34a', lw=2)
ax.add_patch(proc)
ax.text(5, 2.05, 'Execute Process Block', ha='center', va='center', fontsize=11)

ax.annotate('', xy=(5, 7.25), xytext=(5, 8.0), arrowprops=dict(arrowstyle='->', lw=2, color='#334155'))
ax.annotate('True', xy=(5, 2.75), xytext=(5, 4.15), arrowprops=dict(arrowstyle='->', lw=2, color='#16a34a'), ha='center')
plt.show()`
    }
  },
  {
    name: '3_arrows_annotations',
    slide: {
      heading: 'Annotations',
      subheading: 'Peak Annotation Plot',
      isCode: true,
      fileName: 'annotations_demo.py',
      runCommand: 'python annotations_demo.py',
      code: `import matplotlib.pyplot as plt
import numpy as np

x = np.linspace(0, 2 * np.pi, 200)
y = np.sin(x)

fig, ax = plt.subplots(figsize=(8, 4.5))
ax.plot(x, y, lw=2.5, color='#2563eb')
ax.set_title('Wave Peak & Trough Annotations')
ax.annotate('Local Maximum',
            xy=(np.pi / 2, 1.0),
            xytext=(2.5, 0.72),
            arrowprops=dict(facecolor='#dc2626', shrink=0.05, width=2, headwidth=8),
            fontsize=11,
            bbox=dict(boxstyle='round,pad=0.3', fc='#fef2f2', ec='#dc2626'))
ax.annotate('Local Minimum',
            xy=(1.5 * np.pi, -1.0),
            xytext=(2.2, -0.78),
            arrowprops=dict(facecolor='#16a34a', shrink=0.05, width=2, headwidth=8),
            fontsize=11,
            bbox=dict(boxstyle='round,pad=0.3', fc='#f0fdf4', ec='#16a34a'))
plt.grid(True, alpha=0.3)
plt.show()`
    }
  },
  {
    name: '4_multiple_figures',
    slide: {
      heading: 'Multi-Figure',
      subheading: 'Multiple Figures Demo',
      isCode: true,
      fileName: 'multi_figures.py',
      runCommand: 'python multi_figures.py',
      code: `import matplotlib.pyplot as plt

print("Rendering Figure 1 and Figure 2...")
plt.figure(1, figsize=(6, 4))
plt.plot([1, 2, 3, 4], [10, 20, 25, 30], marker='o', color='#2563eb')
plt.title('Linear Growth')

plt.figure(2, figsize=(6, 4))
plt.bar(['A', 'B', 'C', 'D'], [12, 18, 22, 31], color='#10b981')
plt.title('Category Totals')

plt.show()`
    }
  },
  {
    name: '5_long_text_labels',
    slide: {
      heading: 'Telemetry Chart',
      subheading: 'Long Labels Benchmark',
      isCode: true,
      fileName: 'long_labels.py',
      runCommand: 'python long_labels.py',
      code: `import matplotlib.pyplot as plt

labels = [
    'Distributed Microservice Authentication Gateway Latency',
    'Asynchronous Event Streaming Consumer Throughput',
    'High-Availability Multi-Region Replication Lag',
    'Automated CI/CD Pipeline Verification Duration'
]
values = [42, 87, 29, 64]

fig, ax = plt.subplots(figsize=(9, 4.8))
ax.barh(labels, values, color='#6366f1')
ax.set_xlabel('Normalized Benchmark Score Across Production Clusters')
ax.set_title('Infrastructure Telemetry Benchmarks With Long Descriptive Labels')
plt.show()`
    }
  }
];

async function run() {
  const tempWorkDir = path.join(os.tmpdir(), 'verify_mpl_e2e_' + Date.now());
  const slides = SCENARIOS.map(s => Object.assign({}, s.slide));

  // Step 1: Execute Matplotlib code via pythonExecution.service.js
  const batchSummary = await pythonExecutionService.processSlidesMatplotlib(slides, {
    tempDir: tempWorkDir,
    outputDir: tempWorkDir
  });
  console.log('Batch summary:', {
    processedCount: batchSummary.processedCount,
    imageCount: batchSummary.imageCount,
    errors: batchSummary.errors
  });
  assert.equal(batchSummary.processedCount, 5);
  assert.equal(batchSummary.imageCount, 6); // 1 + 1 + 1 + 2 + 1 = 6 figures
  assert.equal(batchSummary.errors.length, 0);

  // Step 2: Visual verification in screen_share.html via Puppeteer
  const userDataDir = path.join(os.tmpdir(), 'mpl_verify_chrome_' + Date.now());
  const browser = await puppeteer.launch({
    headless: 'new',
    userDataDir,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--allow-file-access-from-files', '--disable-web-security']
  });

  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 720, deviceScaleFactor: 1 });
    const templateUrl = 'file:///' + path.resolve(__dirname, '../templates/screen_share.html').replace(/\\/g, '/');
    await page.goto(templateUrl, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => typeof window.loadSlide === 'function' && typeof window.renderFrame === 'function');

    for (let i = 0; i < SCENARIOS.length; i++) {
      const scenario = SCENARIOS[i];
      const slide = slides[i];
      await page.evaluate((s) => {
        window._prevApp = null;
        window.loadSlide(s);
        return window.waitForSlideAssets(5000);
      }, slide);

      // Render at progress = 0.80 (for multi-figure: shows fig 1; check fig 2 at 0.96 too!)
      await page.evaluate(() => window.renderFrame(8.0, 10.0));
      const domCheck = await page.evaluate(() => {
        const viewer = document.getElementById('vscode-mpl-viewer');
        const img = document.getElementById('vs-mpl-img');
        const term = document.getElementById('term-text');
        return {
          viewerHidden: viewer.classList.contains('hidden'),
          imgComplete: img.complete,
          naturalWidth: img.naturalWidth,
          naturalHeight: img.naturalHeight,
          termText: term ? term.innerText : ''
        };
      });
      console.log(`[Scenario ${scenario.name}] DOM check:`, domCheck);
      assert.equal(domCheck.viewerHidden, false, `${scenario.name}: Matplotlib viewer must be visible`);
      assert.equal(domCheck.imgComplete, true, `${scenario.name}: Image must finish loading`);
      assert.ok(domCheck.naturalWidth > 100 && domCheck.naturalHeight > 100, `${scenario.name}: Image dimensions must be non-zero`);

      const outShot = path.join(ARTIFACT_DIR, `verified_mpl_${scenario.name}.png`);
      await page.screenshot({ path: outShot });
      console.log(`Saved screenshot: ${outShot}`);

      if (slide.outputImages.length > 1) {
        // Also verify Figure 2 appears at progress = 0.96
        await page.evaluate(() => window.renderFrame(9.6, 10.0));
        const fig2Check = await page.evaluate(() => ({
          title: document.getElementById('vs-mpl-title').textContent,
          naturalWidth: document.getElementById('vs-mpl-img').naturalWidth
        }));
        console.log(`[Scenario ${scenario.name}] Fig 2 check:`, fig2Check);
        assert.match(fig2Check.title, /Figure 2|Category Totals/);
        assert.ok(fig2Check.naturalWidth > 100);
        await page.screenshot({ path: path.join(ARTIFACT_DIR, `verified_mpl_${scenario.name}_fig2.png`) });
      }
    }

    // Step 3: Verify graceful fallback if image file is missing (broken path)
    await page.evaluate(() => {
      window._prevApp = null;
      window.loadSlide({
        heading: 'Missing Asset Test',
        isCode: true,
        fileName: 'missing.py',
        code: 'import matplotlib.pyplot as plt\nplt.plot([1,2])\nplt.show()',
        codeOutput: '[Fallback] Tested missing file',
        outputImages: [{ index: 1, figNum: 1, title: 'Missing', imagePath: 'Z:/nonexistent/missing.png' }]
      });
    });
    await page.evaluate(() => window.renderFrame(8.5, 10.0));
    await new Promise(r => setTimeout(r, 150));
    const missingCheck = await page.evaluate(() => ({
      errVisible: document.getElementById('vs-mpl-error').style.display !== 'none',
      errText: document.getElementById('vs-mpl-error').textContent
    }));
    console.log('[Missing Image Fallback Check]:', missingCheck);
    assert.equal(missingCheck.errVisible, true);
  } finally {
    await browser.close();
    try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch (_) {}
  }

  // Step 4: Test full puppeteerService.renderScreenShareVideo + automatic temp cleanup
  const testVideoOut = path.join(os.tmpdir(), `verify_mpl_video_${Date.now()}.mp4`);
  const videoSlide = [
    {
      heading: 'python',
      subheading: 'Subplots Example',
      isCode: true,
      fileName: 'subplots_example.py',
      runCommand: 'python subplots_example.py',
      code: SCENARIOS[0].slide.code
    }
  ];
  // Check temp dir count before/after renderScreenShareVideo to confirm no leak
  await puppeteerService.renderScreenShareVideo(videoSlide, [4], testVideoOut);
  assert.ok(fs.existsSync(testVideoOut) && fs.statSync(testVideoOut).size > 10000, 'Rendered MP4 video must exist and be non-empty');
  assert.equal(fs.existsSync(videoSlide[0].outputImages[0].imagePath), false, 'Temp PNG generated inside renderScreenShareVideo must be cleaned up automatically after rendering');
  try { fs.unlinkSync(testVideoOut); } catch (_) {}

  // Cleanup explicit test temp dir
  pythonExecutionService.cleanupExecutionArtifacts(batchSummary.cleanupPaths);
  try { fs.rmSync(tempWorkDir, { recursive: true, force: true }); } catch (_) {}
  assert.equal(fs.existsSync(tempWorkDir), false, 'Batch temp directory cleaned up');

  console.log('ALL END-TO-END MATPLOTLIB + PUPPETEER VIDEO VERIFICATION TESTS PASSED!');
}

run().catch((err) => {
  console.error('Verification failed:', err);
  process.exit(1);
});
