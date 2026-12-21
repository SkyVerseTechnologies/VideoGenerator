const fs = require('fs');
const path = require('path');

const filePath = path.resolve(__dirname, '../templates/screen_share.html');
let content = fs.readFileSync(filePath, 'utf8');

// 1. Update Gutter with subtle vertical line & Add Indent Guide CSS
const oldGutterCss = `    #vscode-gutter {
      width: 48px;
      min-width: 48px;
      background: #1f1f1f;
      color: #6e7681;
      font-family: 'Cascadia Code', 'Fira Code', Consolas, monospace;
      font-size: 13px;
      line-height: 20px;
      padding: 8px 12px 8px 0;
      text-align: right;
      flex-shrink: 0;
      user-select: none;
    }`;

const newGutterCss = `    #vscode-gutter {
      width: 48px;
      min-width: 48px;
      background: #1f1f1f;
      color: #6e7681;
      font-family: 'Cascadia Code', 'Fira Code', Consolas, monospace;
      font-size: 13px;
      line-height: 20px;
      padding: 8px 12px 8px 0;
      text-align: right;
      flex-shrink: 0;
      user-select: none;
      border-right: 1px solid rgba(255, 255, 255, 0.07);
    }`;

if (content.includes(oldGutterCss)) {
  content = content.replace(oldGutterCss, newGutterCss);
  console.log('Updated #vscode-gutter with border-right line');
}

// 2. Replace .vscode-scrollbar with .vscode-minimap in CSS
const oldScrollbarCss = `    /* Vertical Scrollbar (Matching exact VS Code screenshot) */
    .vscode-scrollbar {
      width: 14px;
      background: transparent;
      position: relative;
      flex-shrink: 0;
    }
    .vscode-scrollbar-thumb {
      position: absolute;
      top: 8px;
      right: 2px;
      width: 10px;
      height: 55px;
      background: rgba(121, 121, 121, 0.4);
      border-radius: 5px;
    }`;

const newMinimapCss = `    /* Minimap on Right Side (Matching exact VS Code screenshot with miniature code) */
    .vscode-minimap {
      width: 72px;
      background: #1f1f1f;
      position: relative;
      overflow: hidden;
      flex-shrink: 0;
      padding: 8px 0 8px 4px;
      box-sizing: border-box;
      user-select: none;
      display: flex;
      flex-direction: column;
    }
    .minimap-slider {
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      pointer-events: none;
    }
    .minimap-slider-thumb {
      position: absolute;
      right: 2px;
      bottom: 8px;
      width: 12px;
      height: 48px;
      background: rgba(121, 121, 121, 0.45);
      border-radius: 6px;
    }
    .minimap-content {
      display: flex;
      flex-direction: column;
      gap: 2.2px;
      width: 100%;
    }
    .minimap-line {
      height: 2px;
      border-radius: 1px;
      opacity: 0.8;
    }
    .minimap-line.empty {
      background: transparent !important;
    }`;

if (content.includes(oldScrollbarCss)) {
  content = content.replace(oldScrollbarCss, newMinimapCss);
  console.log('Updated Minimap CSS');
}

// 3. Update Breadcrumbs HTML to have 2 items: filename > scope
const oldBreadcrumbHtml = `        <!-- Breadcrumbs Bar -->
        <div class="vscode-breadcrumbs" style="justify-content:space-between;">
          <div style="display:flex;align-items:center;gap:6px;">
            <span class="bc-item" id="vs-breadcrumb-icon">
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none"><path d="M5.5 3.5L1.5 8l4 4.5M10.5 3.5L14.5 8l-4 4.5" stroke="#e44d26" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>
            </span>
            <span class="bc-item" id="vs-breadcrumb-filename">index.html</span>
          </div>
          <div class="vs-editor-mode-btn" title="Editor Layout">
            <span>Text Editor</span>
            <svg width="8" height="6" viewBox="0 0 8 6" fill="currentColor"><path d="M1 1.5l3 3 3-3z"/></svg>
          </div>
        </div>`;

const newBreadcrumbHtml = `        <!-- Breadcrumbs Bar (Matching exact 2 lines/levels in screenshot) -->
        <div class="vscode-breadcrumbs" style="justify-content:space-between;">
          <div style="display:flex;align-items:center;gap:6px;">
            <span class="bc-item" id="vs-breadcrumb-icon">
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none"><path d="M5.5 3.5L1.5 8l4 4.5M10.5 3.5L14.5 8l-4 4.5" stroke="#e44d26" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>
            </span>
            <span class="bc-item" id="vs-breadcrumb-filename">index.html</span>
            <span class="bc-sep">&gt;</span>
            <span class="bc-item" id="vs-breadcrumb-scope" style="display:flex;align-items:center;gap:4px;">
              <svg width="12" height="12" viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="4.5" stroke="#38bdf8" stroke-width="1.4"/></svg>
              <span>html</span>
            </span>
          </div>
          <div class="vs-editor-mode-btn" title="Editor Layout">
            <span>Text Editor</span>
            <svg width="8" height="6" viewBox="0 0 8 6" fill="currentColor"><path d="M1 1.5l3 3 3-3z"/></svg>
          </div>
        </div>`;

if (content.includes(oldBreadcrumbHtml)) {
  content = content.replace(oldBreadcrumbHtml, newBreadcrumbHtml);
  console.log('Updated Breadcrumb HTML with 2 levels');
}

// 4. Update Editor Wrapper HTML with Minimap
const oldScrollbarHtml = `          <!-- Vertical Scrollbar matching exact screenshot -->
          <div class="vscode-scrollbar">
            <div class="vscode-scrollbar-thumb"></div>
          </div>`;

const newMinimapHtml = `          <!-- Minimap showing small size code matching screenshot -->
          <div class="vscode-minimap" id="vscode-minimap">
            <div class="minimap-slider" id="minimap-slider">
              <div class="minimap-slider-thumb"></div>
            </div>
            <div class="minimap-content" id="minimap-content"></div>
          </div>`;

if (content.includes(oldScrollbarHtml)) {
  content = content.replace(oldScrollbarHtml, newMinimapHtml);
  console.log('Updated Minimap HTML');
}

// 5. Update _updateMinimap in JS
const oldUpdateMinimap = `function _updateMinimap(code) {
    var minimap = document.getElementById('minimap-content');
    if (!minimap) return;
    var lines = code.split('\\n');
    var html = '';
    for (var i = 0; i < Math.min(lines.length, 30); i++) {
      var line = lines[i];
      var trimmed = line.trim();
      if (!trimmed) {
        html += '<div class="minimap-line empty" style="height:3px;"></div>';
        continue;
      }
      var indent = (line.search(/\\S|$/) || 0) * 2;
      var len = Math.max(10, Math.min(50, trimmed.length * 1.4));
      var color = '#569cd6';
      if (trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('#') || trimmed.startsWith('&lt;!--')) color = '#6a9955';
      else if (trimmed.includes('{') || trimmed.includes('}')) color = '#d7ba7d';
      else if (trimmed.includes(':')) color = '#9cdcfe';
      else if (trimmed.startsWith('<') || trimmed.endsWith('>')) color = '#569cd6';
      else if (trimmed.includes('"') || trimmed.includes("'")) color = '#ce9178';
      html += '<div class="minimap-line" style="margin-left:' + indent + 'px; width:' + len + 'px; background:' + color + ';"></div>';
    }
    minimap.innerHTML = html;
  }`;

const newUpdateMinimap = `function _updateMinimap(code) {
    var minimap = document.getElementById('minimap-content');
    if (!minimap) return;
    var lines = (code || '').split('\\n');
    var html = '';
    var displayCount = Math.min(lines.length, 45);
    for (var i = 0; i < displayCount; i++) {
      var line = lines[i];
      var trimmed = line.trim();
      if (!trimmed) {
        html += '<div class="minimap-line empty" style="height:2px;"></div>';
        continue;
      }
      var leadingSpaces = line.search(/\\S|$/) || 0;
      var indent = Math.min(leadingSpaces * 2.2, 28);
      var len = Math.max(8, Math.min(48, trimmed.length * 1.3));
      var color = '#9cdcfe';
      if (trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('#')) {
        color = '#6a9955';
      } else if (trimmed.startsWith('<') || trimmed.endsWith('>') || trimmed.startsWith('</')) {
        color = '#569cd6';
      } else if (/^(def|class|function|var|let|const|if|elif|else|return|import|from)\\b/.test(trimmed)) {
        color = '#c586c0';
      } else if (trimmed.includes('(') || trimmed.includes(')')) {
        color = '#dcdcaa';
      } else if (trimmed.includes('"') || trimmed.includes("'")) {
        color = '#ce9178';
      }
      html += '<div class="minimap-line" style="margin-left:' + indent + 'px; width:' + len + 'px; background:' + color + ';"></div>';
    }
    minimap.innerHTML = html;
  }`;

if (content.includes(oldUpdateMinimap)) {
  content = content.replace(oldUpdateMinimap, newUpdateMinimap);
  console.log('Updated _updateMinimap function');
}

// 6. Update loadSlide breadcrumb logic for 2 levels
const oldBreadcrumbScopeLogic = `    var breadcrumbScopeEl = document.getElementById('vs-breadcrumb-scope');
    if (breadcrumbScopeEl) {
      if (fileName.endsWith('.py')) breadcrumbScopeEl.textContent = '...';
      else if (fileName.endsWith('.js') || fileName.endsWith('.ts')) breadcrumbScopeEl.textContent = '...';
      else if (fileName.endsWith('.html')) breadcrumbScopeEl.textContent = 'html > head > style';
      else breadcrumbScopeEl.textContent = '...';
    }`;

const newBreadcrumbScopeLogic = `    var breadcrumbScopeEl = document.getElementById('vs-breadcrumb-scope');
    if (breadcrumbScopeEl) {
      if (fileName.endsWith('.py')) {
        breadcrumbScopeEl.innerHTML = '<svg width="12" height="12" viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="4.5" stroke="#38bdf8" stroke-width="1.4"/></svg> <span>main</span>';
      } else if (fileName.endsWith('.js') || fileName.endsWith('.ts')) {
        breadcrumbScopeEl.innerHTML = '<svg width="12" height="12" viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="4.5" stroke="#f7df1e" stroke-width="1.4"/></svg> <span>app</span>';
      } else if (fileName.endsWith('.html')) {
        breadcrumbScopeEl.innerHTML = '<svg width="12" height="12" viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="4.5" stroke="#38bdf8" stroke-width="1.4"/></svg> <span>html</span>';
      } else {
        breadcrumbScopeEl.innerHTML = '<svg width="12" height="12" viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="4.5" stroke="#38bdf8" stroke-width="1.4"/></svg> <span>code</span>';
      }
    }`;

if (content.includes(oldBreadcrumbScopeLogic)) {
  content = content.replace(oldBreadcrumbScopeLogic, newBreadcrumbScopeLogic);
  console.log('Updated loadSlide breadcrumb scope logic');
}

fs.writeFileSync(filePath, content, 'utf8');
console.log('All changes written to screen_share.html successfully!');
