const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');

const {
  resolvePythonExecutable,
  usesMatplotlib,
  executeMatplotlibCode,
  processSlidesMatplotlib,
  cleanupExecutionArtifacts
} = require('./pythonExecution.service');

test('resolvePythonExecutable finds Python 3 and usesMatplotlib detects Matplotlib scripts', () => {
  const py = resolvePythonExecutable();
  assert.ok(py, 'Python 3 executable should be available');
  assert.equal(usesMatplotlib('import matplotlib.pyplot as plt\nplt.plot([1,2],[3,4])\nplt.show()'), true);
  assert.equal(usesMatplotlib('print("hello world")'), false);
});

test('1. Sine and cosine subplot example exports PNG & SVG with Agg backend', async () => {
  const code = `
import matplotlib.pyplot as plt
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
plt.show()
`;

  const result = await executeMatplotlibCode(code);
  try {
    assert.equal(result.success, true, result.error || 'Execution should succeed');
    assert.match(result.backend, /agg/i);
    assert.equal(result.images.length, 1);

    const fig = result.images[0];
    assert.ok(fs.existsSync(fig.pngPath), 'PNG output must exist');
    assert.ok(fs.existsSync(fig.svgPath), 'SVG output must exist');
    assert.ok(fig.width > 500 && fig.height > 250, `Expected high-res PNG, got ${fig.width}x${fig.height}`);
    assert.equal(fig.axesCount, 2, 'Subplot figure should report 2 axes');
    assert.match(fig.title, /Sine Wave/i);
    assert.match(fig.title, /Cosine Wave/i);
    assert.ok(fig.pngFileUrl.startsWith('file://'));
  } finally {
    cleanupExecutionArtifacts(result);
    assert.equal(fs.existsSync(result.workDir), false, 'Temp directory must be cleaned up');
  }
});

test('2. Flowchart with decision and process blocks renders shapes and text cleanly', async () => {
  const code = `
import matplotlib.pyplot as plt
import matplotlib.patches as patches

fig, ax = plt.subplots(figsize=(8, 6))
ax.set_xlim(0, 10)
ax.set_ylim(0, 10)
ax.axis('off')
ax.set_title('Login Flowchart')

# Start terminator
start = patches.FancyBboxPatch((3.5, 8.2), 3, 1, boxstyle='round,pad=0.2', fc='#dbeafe', ec='#2563eb', lw=2)
ax.add_patch(start)
ax.text(5, 8.7, 'Start', ha='center', va='center', fontsize=12, fontweight='bold')

# Decision diamond
diamond = patches.Polygon([[5, 7.2], [7, 5.8], [5, 4.4], [3, 5.8]], fc='#ffedd5', ec='#ea580c', lw=2)
ax.add_patch(diamond)
ax.text(5, 5.8, 'Valid\\nUser?', ha='center', va='center', fontsize=11, fontweight='bold')

# Process block
proc = patches.Rectangle((3.2, 1.5), 3.6, 1.3, fc='#dcfce7', ec='#16a34a', lw=2)
ax.add_patch(proc)
ax.text(5, 2.15, 'Open Dashboard', ha='center', va='center', fontsize=11)

ax.annotate('', xy=(5, 7.2), xytext=(5, 8.0), arrowprops=dict(arrowstyle='->', lw=2, color='#334155'))
ax.annotate('Yes', xy=(5, 2.85), xytext=(5, 4.4), arrowprops=dict(arrowstyle='->', lw=2, color='#16a34a'), ha='center')

plt.show()
`;

  const result = await executeMatplotlibCode(code);
  try {
    assert.equal(result.success, true, result.error || 'Flowchart should execute cleanly');
    assert.equal(result.images.length, 1);
    assert.ok(fs.existsSync(result.images[0].pngPath));
    assert.ok(result.images[0].textLabelsCount >= 3);
  } finally {
    cleanupExecutionArtifacts(result);
  }
});

test('3. Diagram containing arrows and annotations renders accurately', async () => {
  const code = `
import matplotlib.pyplot as plt
import numpy as np

x = np.linspace(0, 2 * np.pi, 200)
y = np.sin(x)

fig, ax = plt.subplots(figsize=(8, 4.5))
ax.plot(x, y, lw=2.5, color='#2563eb')
ax.set_title('Peak Annotation Diagram')
ax.annotate('Global Maximum (pi/2, 1)',
            xy=(np.pi / 2, 1.0),
            xytext=(2.6, 0.75),
            arrowprops=dict(facecolor='#dc2626', shrink=0.05, width=2, headwidth=8),
            fontsize=11,
            bbox=dict(boxstyle='round,pad=0.3', fc='#fef2f2', ec='#dc2626'))
plt.grid(True, alpha=0.3)
plt.show()
`;

  const result = await executeMatplotlibCode(code);
  try {
    assert.equal(result.success, true, result.error || 'Annotation diagram should succeed');
    assert.equal(result.images.length, 1);
    assert.ok(result.images[0].pngBytes > 5000);
    assert.ok(result.images[0].textLabelsCount >= 1);
  } finally {
    cleanupExecutionArtifacts(result);
  }
});

test('4. Multiple Matplotlib figures in one execution export distinct images', async () => {
  const code = `
import matplotlib.pyplot as plt
import numpy as np

print("Generating two separate figures...")

plt.figure(1, figsize=(6, 4))
plt.plot([1, 2, 3, 4], [10, 20, 25, 30], marker='o', color='#2563eb')
plt.title('Revenue Growth')

plt.figure(2, figsize=(6, 4))
plt.bar(['Q1', 'Q2', 'Q3', 'Q4'], [12, 18, 22, 31], color='#10b981')
plt.title('Quarterly Breakdown')

plt.show()

# Also test sequential figure + second plt.show()
plt.figure(3, figsize=(6, 4))
plt.scatter([1, 2, 3], [5, 8, 13], color='#ef4444')
plt.title('Trend Scatter')
plt.show()
`;

  const result = await executeMatplotlibCode(code);
  try {
    assert.equal(result.success, true, result.error || 'Multi-figure execution should succeed');
    assert.equal(result.images.length, 3, `Expected 3 figures, got ${result.images.length}`);
    assert.equal(result.stdout, 'Generating two separate figures...');
    assert.notEqual(result.images[0].pngPath, result.images[1].pngPath);
    assert.notEqual(result.images[1].pngPath, result.images[2].pngPath);
    for (const img of result.images) {
      assert.ok(fs.existsSync(img.pngPath));
      assert.ok(fs.existsSync(img.svgPath));
    }
  } finally {
    cleanupExecutionArtifacts(result);
  }
});

test('5. Visualization with long text labels exports cleanly without error', async () => {
  const code = `
import matplotlib.pyplot as plt

categories = [
    'Distributed Microservice Authentication Gateway Latency',
    'Asynchronous Event Streaming Partition Consumer Throughput',
    'High-Availability Multi-Region Database Replication Lag',
    'Automated Continuous Integration Pipeline Verification Time'
]
values = [42, 87, 29, 64]

fig, ax = plt.subplots(figsize=(9, 5))
ax.barh(categories, values, color='#6366f1')
ax.set_xlabel('Performance Index (Normalized Score Across Production Clusters)')
ax.set_title('Enterprise Infrastructure Telemetry Benchmarks Across Long Descriptive Metrics')
plt.show()
`;

  const result = await executeMatplotlibCode(code);
  try {
    assert.equal(result.success, true, result.error || 'Long label chart should succeed');
    assert.equal(result.images.length, 1);
    assert.ok(result.images[0].width > 800, 'Tight bbox should expand width for long horizontal labels');
  } finally {
    cleanupExecutionArtifacts(result);
  }
});

test('6. Python syntax/runtime errors and processSlidesMatplotlib fallback work gracefully', async () => {
  const brokenSlides = [
    {
      heading: 'Python Broken Example',
      isCode: true,
      fileName: 'broken.py',
      code: 'import matplotlib.pyplot as plt\nplt.plot([1, 2], [3])\nplt.show()',
      codeOutput: ''
    }
  ];

  const batchTemp = path.join(os.tmpdir(), 'mpl_unit_err_' + Date.now());
  const summary = await processSlidesMatplotlib(brokenSlides, { tempDir: batchTemp });
  try {
    assert.equal(summary.processedCount, 1);
    assert.equal(summary.errors.length, 1);
    assert.ok(brokenSlides[0].matplotlibError, 'Error message recorded on slide');
    assert.equal(brokenSlides[0].outputImages, undefined);
  } finally {
    cleanupExecutionArtifacts(summary.cleanupPaths);
    if (fs.existsSync(batchTemp)) fs.rmSync(batchTemp, { recursive: true, force: true });
  }
});
