/**
 * pythonExecution.service.js
 *
 * Executes generated Python (Matplotlib) code safely in a headless non-GUI
 * environment using the Matplotlib `Agg` backend, replaces `plt.show()` with
 * automatic high-resolution PNG (and optional SVG) exports via `savefig()`,
 * collects figure metadata, and manages temporary execution artifacts.
 */

const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawn, spawnSync } = require('child_process');
const { pathToFileURL } = require('url');
const { v4: uuidv4 } = require('uuid');

const DEFAULT_TIMEOUT_MS = parseInt(process.env.PYTHON_EXEC_TIMEOUT_MS, 10) || 20000;
const DEFAULT_PNG_DPI = parseInt(process.env.MATPLOTLIB_EXPORT_DPI, 10) || 200;

let cachedPythonCmd = null;

/**
 * Resolve an available Python 3 executable on the current host.
 * @returns {string|null}
 */
function resolvePythonExecutable() {
  if (cachedPythonCmd && (cachedPythonCmd === 'python' || cachedPythonCmd === 'python3' || cachedPythonCmd === 'py' || fs.existsSync(cachedPythonCmd))) {
    return cachedPythonCmd;
  }

  const candidates = [];
  if (process.env.PYTHON_EXECUTABLE) {
    candidates.push(process.env.PYTHON_EXECUTABLE);
  }
  if (process.platform === 'win32') {
    candidates.push('python', 'py', 'python3');
  } else {
    candidates.push('python3', 'python');
  }

  for (const cmd of candidates) {
    try {
      const checkArgs = cmd === 'py' ? ['-3', '--version'] : ['--version'];
      const res = spawnSync(cmd, checkArgs, {
        encoding: 'utf8',
        timeout: 4000,
        windowsHide: true
      });
      if (res.status === 0 && /Python\s+3\./i.test(`${res.stdout || ''} ${res.stderr || ''}`)) {
        cachedPythonCmd = cmd;
        return cmd;
      }
    } catch (_) {
      // Try next candidate
    }
  }
  return null;
}

/**
 * Determine whether a code snippet uses Matplotlib or Python plotting libraries.
 * @param {string} code
 * @returns {boolean}
 */
function usesMatplotlib(code) {
  if (!code || typeof code !== 'string') return false;
  return /(?:import\s+matplotlib|from\s+matplotlib\b|import\s+pyplot|import\s+pylab|import\s+seaborn|\bplt\s*\.)/i.test(code);
}

/**
 * Determine whether a slide contains Python code.
 * @param {object} slide
 * @returns {boolean}
 */
function isPythonSlide(slide) {
  if (!slide || typeof slide !== 'object') return false;
  if (typeof slide.pythonCode === 'string' && slide.pythonCode.trim()) return true;
  if (typeof slide.matplotlibCode === 'string' && slide.matplotlibCode.trim()) return true;
  const fileName = typeof slide.fileName === 'string' ? slide.fileName.trim().toLowerCase() : '';
  if (fileName.endsWith('.py')) return true;
  if (typeof slide.code === 'string' && usesMatplotlib(slide.code)) return true;
  return false;
}

/**
 * Clean user/Gemini Python snippet so accidental CLI lines don't cause SyntaxError,
 * and strip any interactive backend overrides (e.g. TkAgg/Qt5Agg) before execution.
 * @param {string} rawCode
 * @returns {string}
 */
function sanitizePythonSource(rawCode) {
  if (!rawCode || typeof rawCode !== 'string') return '';
  return rawCode
    .replace(/\r\n/g, '\n')
    .split('\n')
    .filter((line) => !/^\s*(python\d?(\.exe)?|pip\d?|cd|ls|dir)\s+/i.test(line))
    .map((line) => {
      // Neutralize explicit GUI backend calls inside user code so Agg remains active
      if (/^\s*matplotlib\.use\s*\(/i.test(line)) {
        return `# [Headless override] ${line}`;
      }
      return line;
    })
    .join('\n')
    .trim();
}

/**
 * Build the Python wrapper script that configures Matplotlib Agg backend,
 * hooks plt.show() / Figure.show() to capture all figures & subplots as PNG/SVG,
 * and writes structured metadata JSON.
 */
function buildPythonRunnerScript() {
  return `import os
import sys
import json
import time
import struct
import traceback

os.environ['MPLBACKEND'] = 'Agg'

import matplotlib
matplotlib.use('Agg', force=True)

import matplotlib.pyplot as plt
from matplotlib.figure import Figure

RUNNER_CONFIG = json.loads(os.environ.get('VY_MPL_CONFIG', '{}'))
OUTPUT_DIR = RUNNER_CONFIG.get('outputDir', '.')
RUN_ID = RUNNER_CONFIG.get('runId', 'mpl')
EXPORT_SVG = bool(RUNNER_CONFIG.get('exportSvg', True))
PNG_DPI = int(RUNNER_CONFIG.get('dpi', 200))
USER_SCRIPT_PATH = RUNNER_CONFIG.get('userScriptPath', '')
METADATA_PATH = RUNNER_CONFIG.get('metadataPath', '')

# Crisp export defaults to avoid clipping long titles, labels, and annotations
matplotlib.rcParams['figure.dpi'] = 150
matplotlib.rcParams['savefig.dpi'] = PNG_DPI
matplotlib.rcParams['savefig.bbox'] = 'tight'
matplotlib.rcParams['savefig.pad_inches'] = 0.28

exported_figures = []
figure_signatures = {}


def _read_png_dimensions(png_path):
    try:
        with open(png_path, 'rb') as f:
            header = f.read(24)
        if len(header) >= 24 and header[:8] == b'\\x89PNG\\r\\n\\x1a\\n':
            w, h = struct.unpack('>II', header[16:24])
            return int(w), int(h)
    except Exception:
        pass
    return 0, 0


def _compute_figure_signature(fig):
    try:
        axes_info = []
        for ax in fig.axes:
            axes_info.append((
                len(ax.lines),
                len(ax.patches),
                len(ax.texts),
                len(ax.collections),
                len(ax.images),
                ax.get_title() or ''
            ))
        suptitle = fig._suptitle.get_text() if getattr(fig, '_suptitle', None) else ''
        return (len(fig.axes), tuple(axes_info), len(fig.texts), len(fig.patches), suptitle)
    except Exception:
        return (len(fig.axes), time.time())


def _extract_figure_meta(fig):
    title = ''
    try:
        if getattr(fig, '_suptitle', None):
            title = (fig._suptitle.get_text() or '').strip()
        if not title:
            titles = []
            for ax in fig.axes:
                t = (ax.get_title() or '').strip()
                if t:
                    titles.append(t)
            if titles:
                title = ' | '.join(titles[:3])
    except Exception:
        title = ''

    text_count = len(getattr(fig, 'texts', []))
    for ax in getattr(fig, 'axes', []):
        text_count += len(getattr(ax, 'texts', []))

    return {
        'title': title,
        'axesCount': len(getattr(fig, 'axes', [])),
        'textLabelsCount': text_count
    }


def _export_figure(fig, fig_num):
    sig = _compute_figure_signature(fig)
    fig_key = id(fig)
    if figure_signatures.get(fig_key) == sig:
        return

    # Skip completely empty figures with no axes, patches, lines, or text
    has_content = (
        len(getattr(fig, 'axes', [])) > 0 or
        len(getattr(fig, 'patches', [])) > 0 or
        len(getattr(fig, 'lines', [])) > 0 or
        len(getattr(fig, 'texts', [])) > 0 or
        len(getattr(fig, 'artists', [])) > 0
    )
    if not has_content:
        return

    idx = len(exported_figures) + 1
    base_name = f"{RUN_ID}_fig_{idx}"
    png_path = os.path.join(OUTPUT_DIR, f"{base_name}.png")
    svg_path = os.path.join(OUTPUT_DIR, f"{base_name}.svg") if EXPORT_SVG else None

    facecolor = fig.get_facecolor()
    try:
        fig.canvas.draw()
    except Exception:
        pass

    fig.savefig(
        png_path,
        format='png',
        dpi=PNG_DPI,
        bbox_inches='tight',
        pad_inches=0.28,
        facecolor=facecolor if facecolor is not None else 'white'
    )

    if svg_path:
        try:
            fig.savefig(
                svg_path,
                format='svg',
                bbox_inches='tight',
                pad_inches=0.28,
                facecolor=facecolor if facecolor is not None else 'white'
            )
        except Exception:
            svg_path = None

    width, height = _read_png_dimensions(png_path)
    meta = _extract_figure_meta(fig)
    png_size = os.path.getsize(png_path) if os.path.exists(png_path) else 0
    svg_size = os.path.getsize(svg_path) if (svg_path and os.path.exists(svg_path)) else 0

    exported_figures.append({
        'index': idx,
        'figNum': int(fig_num) if fig_num is not None else idx,
        'title': meta['title'],
        'axesCount': meta['axesCount'],
        'textLabelsCount': meta['textLabelsCount'],
        'pngPath': os.path.abspath(png_path),
        'svgPath': os.path.abspath(svg_path) if (svg_path and svg_size > 0) else None,
        'width': width,
        'height': height,
        'pngBytes': png_size,
        'svgBytes': svg_size
    })
    figure_signatures[fig_key] = sig


def _export_all_open_figures():
    for fnum in list(plt.get_fignums()):
        try:
            fig = plt.figure(fnum)
            _export_figure(fig, fnum)
        except Exception:
            traceback.print_exc(file=sys.stderr)


def _patched_show(*args, **kwargs):
    _export_all_open_figures()


def _patched_fig_show(self, *args, **kwargs):
    _export_figure(self, getattr(self, 'number', None))


plt.show = _patched_show
Figure.show = _patched_fig_show
plt.pause = lambda *args, **kwargs: None

# Also patch pylab if user code imports it
try:
    import pylab
    pylab.show = _patched_show
except Exception:
    pass

# Patch plt.close so figures closed right after/before show aren't lost
_orig_close = plt.close
def _patched_close(fig=None):
    try:
        if fig == 'all':
            _export_all_open_figures()
        elif isinstance(fig, Figure):
            _export_figure(fig, getattr(fig, 'number', None))
        elif isinstance(fig, int):
            if fig in plt.get_fignums():
                _export_figure(plt.figure(fig), fig)
        elif fig is None and plt.get_fignums():
            cur = plt.gcf()
            _export_figure(cur, getattr(cur, 'number', None))
    except Exception:
        pass
    return _orig_close(fig)

plt.close = _patched_close

exec_error = None
start_time = time.time()

try:
    with open(USER_SCRIPT_PATH, 'r', encoding='utf-8') as f:
        user_code = f.read()
    exec_globals = {
        '__name__': '__main__',
        '__file__': USER_SCRIPT_PATH
    }
    compiled = compile(user_code, USER_SCRIPT_PATH, 'exec')
    exec(compiled, exec_globals)
except Exception:
    exec_error = traceback.format_exc()
    sys.stderr.write(exec_error)
finally:
    if exec_error is None:
        try:
            _export_all_open_figures()
        except Exception:
            traceback.print_exc(file=sys.stderr)

    duration_ms = int((time.time() - start_time) * 1000)
    result_meta = {
        'success': exec_error is None,
        'error': exec_error,
        'durationMs': duration_ms,
        'backend': matplotlib.get_backend(),
        'figures': exported_figures
    }
    if METADATA_PATH:
        with open(METADATA_PATH, 'w', encoding='utf-8') as mf:
            json.dump(result_meta, mf, indent=2)
`;
}

/**
 * Execute Python Matplotlib code in a headless Agg environment and return
 * generated PNG/SVG image paths and metadata.
 *
 * @param {string} rawCode
 * @param {object} [options]
 * @param {string} [options.tempDir]       Base temp directory (isolated subdir created inside)
 * @param {string} [options.outputDir]     Directory where PNG/SVG files are stored
 * @param {boolean} [options.exportSvg]    Whether to also export SVG files (default: true)
 * @param {number} [options.dpi]           Export PNG DPI (default: 200)
 * @param {number} [options.timeoutMs]     Execution timeout in ms (default: 20000)
 * @param {string} [options.runId]         Unique run identifier prefix
 * @returns {Promise<object>}
 */
async function executeMatplotlibCode(rawCode, options = {}) {
  const code = sanitizePythonSource(rawCode);
  if (!code) {
    return {
      success: false,
      error: 'Empty Python source code.',
      stdout: '',
      stderr: '',
      images: [],
      tempDir: null,
      cleanupPaths: []
    };
  }

  const pythonCmd = resolvePythonExecutable();
  if (!pythonCmd) {
    return {
      success: false,
      error: 'Python 3 executable not found on host.',
      stdout: '',
      stderr: '',
      images: [],
      tempDir: null,
      cleanupPaths: []
    };
  }

  const runId = options.runId || `mpl_${Date.now()}_${uuidv4().slice(0, 8)}`;
  const ownsTempDir = !options.tempDir;
  const workDir = options.tempDir
    ? path.join(options.tempDir, runId)
    : path.join(os.tmpdir(), `mpl_exec_${runId}`);
  const outputDir = options.outputDir || workDir;

  fs.mkdirSync(workDir, { recursive: true });
  fs.mkdirSync(outputDir, { recursive: true });

  const userScriptPath = path.join(workDir, `${runId}_script.py`);
  const runnerScriptPath = path.join(workDir, `${runId}_runner.py`);
  const metadataPath = path.join(workDir, `${runId}_metadata.json`);

  fs.writeFileSync(userScriptPath, code, 'utf8');
  fs.writeFileSync(runnerScriptPath, buildPythonRunnerScript(), 'utf8');

  const exportSvg = options.exportSvg !== false;
  const dpi = options.dpi || DEFAULT_PNG_DPI;
  const timeoutMs = options.timeoutMs || DEFAULT_TIMEOUT_MS;

  const runnerConfig = {
    outputDir,
    runId,
    exportSvg,
    dpi,
    userScriptPath,
    metadataPath
  };

  const spawnArgs = pythonCmd === 'py' ? ['-3', runnerScriptPath] : [runnerScriptPath];
  const env = Object.assign({}, process.env, {
    MPLBACKEND: 'Agg',
    PYTHONIOENCODING: 'utf-8',
    VY_MPL_CONFIG: JSON.stringify(runnerConfig)
  });

  const execOutcome = await new Promise((resolve) => {
    let stdout = '';
    let stderr = '';
    let timedOut = false;
    let settled = false;

    const child = spawn(pythonCmd, spawnArgs, {
      cwd: workDir,
      env,
      windowsHide: true
    });

    const timer = setTimeout(() => {
      timedOut = true;
      try { child.kill('SIGKILL'); } catch (_) {}
    }, timeoutMs);

    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString();
    });
    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });

    child.on('error', (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({ exitCode: -1, stdout, stderr: stderr || err.message, timedOut: false, spawnError: err.message });
    });

    child.on('close', (codeExit) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({ exitCode: codeExit, stdout, stderr, timedOut, spawnError: null });
    });
  });

  // Read structured metadata if produced
  let runnerMeta = null;
  if (fs.existsSync(metadataPath)) {
    try {
      runnerMeta = JSON.parse(fs.readFileSync(metadataPath, 'utf8'));
    } catch (parseErr) {
      console.warn(`[PythonExec] Failed to parse metadata JSON (${metadataPath}): ${parseErr.message}`);
    }
  }

  // Validate generated image files on disk
  const rawFigures = (runnerMeta && Array.isArray(runnerMeta.figures)) ? runnerMeta.figures : [];
  const validImages = [];
  const cleanupPaths = [workDir];

  for (const fig of rawFigures) {
    if (!fig || !fig.pngPath || !fs.existsSync(fig.pngPath)) {
      console.warn(`[PythonExec] Expected PNG file missing: ${fig && fig.pngPath}`);
      continue;
    }
    const pngStat = fs.statSync(fig.pngPath);
    if (pngStat.size === 0) {
      console.warn(`[PythonExec] Generated PNG file is empty: ${fig.pngPath}`);
      continue;
    }

    let validSvgPath = null;
    let svgFileUrl = null;
    if (fig.svgPath && fs.existsSync(fig.svgPath) && fs.statSync(fig.svgPath).size > 0) {
      validSvgPath = fig.svgPath;
      svgFileUrl = pathToFileURL(fig.svgPath).href;
      cleanupPaths.push(fig.svgPath);
    }
    cleanupPaths.push(fig.pngPath);

    validImages.push({
      index: fig.index,
      figNum: fig.figNum,
      title: fig.title || '',
      axesCount: fig.axesCount || 0,
      textLabelsCount: fig.textLabelsCount || 0,
      pngPath: fig.pngPath,
      pngFileUrl: pathToFileURL(fig.pngPath).href,
      svgPath: validSvgPath,
      svgFileUrl,
      width: fig.width || 0,
      height: fig.height || 0,
      pngBytes: pngStat.size,
      svgBytes: fig.svgBytes || 0
    });
  }

  const executionSucceeded = !execOutcome.timedOut &&
    !execOutcome.spawnError &&
    execOutcome.exitCode === 0 &&
    (!runnerMeta || runnerMeta.success !== false);

  let errorMsg = null;
  if (execOutcome.timedOut) {
    errorMsg = `Python execution timed out after ${timeoutMs}ms.`;
  } else if (execOutcome.spawnError) {
    errorMsg = `Failed to launch Python: ${execOutcome.spawnError}`;
  } else if (!executionSucceeded) {
    errorMsg = (runnerMeta && runnerMeta.error) || execOutcome.stderr || `Python exited with code ${execOutcome.exitCode}`;
  }

  return {
    success: executionSucceeded,
    error: errorMsg,
    stdout: (execOutcome.stdout || '').trim(),
    stderr: (execOutcome.stderr || '').trim(),
    backend: (runnerMeta && runnerMeta.backend) || 'Agg',
    durationMs: (runnerMeta && runnerMeta.durationMs) || 0,
    images: validImages,
    workDir,
    ownsTempDir,
    cleanupPaths
  };
}

/**
 * Clean up temporary directories/files produced during Python execution.
 * @param {string[]|object} targetOrPaths
 */
function cleanupExecutionArtifacts(targetOrPaths) {
  const pathsToDelete = Array.isArray(targetOrPaths)
    ? targetOrPaths
    : (targetOrPaths && Array.isArray(targetOrPaths.cleanupPaths) ? targetOrPaths.cleanupPaths : []);

  for (const target of pathsToDelete) {
    if (!target) continue;
    try {
      if (fs.existsSync(target)) {
        fs.rmSync(target, { recursive: true, force: true });
      }
    } catch (err) {
      console.warn(`[PythonExec] Cleanup warning for "${target}": ${err.message}`);
    }
  }
}

/**
 * Process an array of slides, executing any Matplotlib Python code slides
 * and attaching generated PNG/SVG output metadata onto each matching slide.
 *
 * @param {Array} slides
 * @param {object} [options]
 * @returns {Promise<{ processedCount: number, imageCount: number, cleanupPaths: string[], errors: Array }>}
 */
async function processSlidesMatplotlib(slides, options = {}) {
  const summary = {
    processedCount: 0,
    imageCount: 0,
    cleanupPaths: [],
    errors: []
  };

  if (!Array.isArray(slides) || slides.length === 0) return summary;

  const baseTempDir = options.tempDir || path.join(os.tmpdir(), `mpl_batch_${Date.now()}_${uuidv4().slice(0, 6)}`);
  const outputDir = options.outputDir || baseTempDir;
  if (!options.tempDir) summary.cleanupPaths.push(baseTempDir);

  for (let i = 0; i < slides.length; i++) {
    const slide = slides[i];
    if (!slide || typeof slide !== 'object' || slide.isSilencePause) continue;

    // Skip if valid outputImages already exist on disk
    if (Array.isArray(slide.outputImages) && slide.outputImages.length > 0) {
      const existingValid = slide.outputImages.filter(
        (img) => img && img.imagePath && fs.existsSync(img.imagePath) && fs.statSync(img.imagePath).size > 0
      );
      if (existingValid.length > 0) continue;
    }

    const pythonSource = (typeof slide.pythonCode === 'string' && slide.pythonCode.trim())
      ? slide.pythonCode
      : ((typeof slide.matplotlibCode === 'string' && slide.matplotlibCode.trim())
        ? slide.matplotlibCode
        : (typeof slide.code === 'string' ? slide.code : ''));

    if (!pythonSource || (!usesMatplotlib(pythonSource) && !slide.pythonCode && !slide.matplotlibCode)) {
      continue;
    }

    summary.processedCount++;
    const runId = `${options.jobId ? options.jobId.slice(0, 8) + '_' : ''}slide_${i + 1}_${uuidv4().slice(0, 6)}`;
    console.log(`[PythonExec] Executing Matplotlib code for slide ${i + 1} ("${slide.heading || 'Untitled'}")...`);

    try {
      const result = await executeMatplotlibCode(pythonSource, {
        tempDir: baseTempDir,
        outputDir,
        runId,
        exportSvg: options.exportSvg !== false,
        dpi: options.dpi || DEFAULT_PNG_DPI,
        timeoutMs: options.timeoutMs || DEFAULT_TIMEOUT_MS
      });

      if (result.cleanupPaths) {
        summary.cleanupPaths.push(...result.cleanupPaths);
      }

      if (result.images.length > 0) {
        summary.imageCount += result.images.length;
        slide.outputImages = result.images.map((img, idx) => ({
          index: idx + 1,
          figNum: img.figNum,
          title: img.title,
          imagePath: img.pngPath,
          imageUrl: img.pngFileUrl,
          svgPath: img.svgPath,
          svgUrl: img.svgFileUrl,
          width: img.width,
          height: img.height,
          axesCount: img.axesCount,
          textLabelsCount: img.textLabelsCount
        }));

        // Sync authentic stdout or clean figure summary into terminal output
        if (slide.isCode || slide.app === 'vscode') {
          if (result.stdout) {
            slide.codeOutput = result.stdout;
          } else {
            slide.codeOutput = result.images
              .map((img, idx) => `[Matplotlib] Displayed Figure ${img.figNum || idx + 1}${img.title ? ': ' + img.title : ''}`)
              .join('\n');
          }
        } else if (!slide.imagePath && !slide.board) {
          // Non-code Matplotlib diagram slide -> attach primary image for PPT canvas
          slide.imagePath = result.images[0].pngPath;
          slide.imageUrl = result.images[0].pngFileUrl;
          if (!slide.realWorldVisual) slide.realWorldVisual = { enabled: false };
        }

        console.log(`[PythonExec] Slide ${i + 1}: exported ${result.images.length} figure(s) via ${result.backend} in ${result.durationMs}ms.`);
      } else if (!result.success) {
        console.warn(`[PythonExec] Slide ${i + 1} Python execution error: ${result.error}`);
        summary.errors.push({ slideIndex: i, error: result.error });
        slide.matplotlibError = result.error;
        if ((slide.isCode || slide.app === 'vscode') && !slide.codeOutput && result.stderr) {
          slide.codeOutput = result.stderr.split('\n').slice(-4).join('\n');
        }
      } else {
        console.warn(`[PythonExec] Slide ${i + 1}: Python succeeded but generated 0 figures.`);
      }
    } catch (err) {
      console.warn(`[PythonExec] Unexpected error processing slide ${i + 1}: ${err.message}`);
      summary.errors.push({ slideIndex: i, error: err.message });
    }
  }

  return summary;
}

module.exports = {
  resolvePythonExecutable,
  usesMatplotlib,
  isPythonSlide,
  sanitizePythonSource,
  executeMatplotlibCode,
  processSlidesMatplotlib,
  cleanupExecutionArtifacts
};
