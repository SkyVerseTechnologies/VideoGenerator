const fs = require('fs');
const path = require('path');

const filePath = path.resolve(__dirname, '../templates/screen_share.html');
let content = fs.readFileSync(filePath, 'utf8');

// 1. CSS: Titlebar Center
const targetCss1 = `    .vs-title-center {
      position: absolute;
      left: 50%;
      transform: translateX(-50%);
      display: flex;
      align-items: center;
      gap: 8px;
      background: #1e1e1e;
      border: 1px solid #3c3c3c;
      border-radius: 6px;
      padding: 3px 12px;
      width: min(340px, 32vw);
      height: 24px;
      box-sizing: border-box;
    }
    .vs-title-search-icon {
      color: #858585;
      display: flex;
      align-items: center;
      flex-shrink: 0;
    }
    .vscode-title-text {
      font-size: 11.5px;
      color: #cccccc;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      flex: 1;
      text-align: center;
      font-weight: 400;
    }`;

const replaceCss1 = `    .vs-title-center-wrap {
      position: absolute;
      left: 50%;
      transform: translateX(-50%);
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .vs-title-center {
      display: flex;
      align-items: center;
      gap: 8px;
      background: #1e1e1e;
      border: 1px solid #3c3c3c;
      border-radius: 6px;
      padding: 3px 10px;
      width: min(340px, 32vw);
      height: 24px;
      box-sizing: border-box;
    }
    .vscode-title-text {
      font-size: 11.5px;
      color: #cccccc;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      flex: 1;
      text-align: left;
      font-weight: 400;
    }
    .vs-copilot-title-btn {
      display: flex;
      align-items: center;
      gap: 3px;
      color: #858585;
      cursor: default;
      padding: 2px 4px;
      border-radius: 4px;
    }
    .vs-copilot-title-btn:hover { color: #ffffff; background: rgba(255,255,255,0.08); }
    .vs-theme-title-btn {
      display: flex;
      align-items: center;
      justify-content: center;
      color: #858585;
      cursor: default;
      width: 22px;
      height: 22px;
      border-radius: 4px;
    }
    .vs-theme-title-btn:hover { color: #ffffff; background: rgba(255,255,255,0.08); }`;

// 2. CSS: Minimap -> Scrollbar
const targetCss2 = `    /* Minimap (Right Side) */
    .vscode-minimap {
      width: 68px;
      background: #1f1f1f;
      border-left: 1px solid rgba(255,255,255,0.03);
      position: relative;
      overflow: hidden;
      flex-shrink: 0;
      padding: 8px 4px;
      box-sizing: border-box;
    }
    .minimap-slider {
      position: absolute;
      top: 6px;
      left: 0;
      right: 0;
      height: 85px;
      background: rgba(255, 255, 255, 0.05);
      border-left: 1px solid rgba(255, 255, 255, 0.15);
      pointer-events: none;
    }
    .minimap-content {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .minimap-line {
      height: 2px;
      border-radius: 1px;
      opacity: 0.7;
    }`;

const replaceCss2 = `    /* Vertical Scrollbar (Matching exact VS Code screenshot) */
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

// 3. CSS: Statusbar Remote
const targetCss3 = `    .status-remote-btn {
      height: 100%;
      background: #007acc;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 0 10px;
      cursor: default;
    }`;

const replaceCss3 = `    .status-remote-btn {
      height: 100%;
      background: transparent;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 0 8px;
      cursor: default;
      color: #858585;
    }
    .status-remote-btn:hover { background: rgba(255,255,255,0.08); color: #ffffff; }`;

// 4. DOM: Titlebar Center & Right
const targetDom1 = `      <!-- Command Center Search Bar -->
      <div class="vs-title-center">
        <span class="vs-title-search-icon">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
        </span>
        <span class="vscode-title-text" id="vs-title-label">human_style diagram</span>
      </div>

      <!-- Titlebar Right Controls -->
      <div class="vs-title-right">
        <!-- Copilot Sparkles -->
        <div class="vs-layout-btn" title="Copilot">
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3">
            <path d="M9 2a3 3 0 0 1 3 3v2a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V5a3 3 0 0 1 3-3h2z"/><path d="M4 14l2-2"/>
          </svg>
        </div>
        <!-- Layout Split -->
        <div class="vs-layout-btn" title="Customize Layout">
          <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3"><circle cx="8" cy="8" r="6"/><path d="M8 2v12" fill="currentColor"/></svg>
        </div>
        <!-- Sidebar Toggle (Active) -->
        <div class="vs-layout-btn" title="Toggle Primary Side Bar">
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3"><rect x="2" y="2" width="12" height="12" rx="1.5"/><path d="M6 2v12" stroke-width="1.3"/><rect x="2.5" y="2.5" width="3" height="11" fill="currentColor" opacity="0.6"/></svg>
        </div>
        <!-- Panel Toggle -->
        <div class="vs-layout-btn" title="Toggle Panel">
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3"><rect x="2" y="2" width="12" height="12" rx="1.5"/><path d="M2 10h12"/></svg>
        </div>
        <!-- Secondary Side Bar Toggle -->
        <div class="vs-layout-btn" title="Toggle Secondary Side Bar">
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3"><rect x="2" y="2" width="12" height="12" rx="1.5"/><path d="M10 2v12"/></svg>
        </div>`;

const replaceDom1 = `      <!-- Command Center Search Bar & Quick Actions -->
      <div class="vs-title-center-wrap">
        <div class="vs-title-center">
          <span class="vscode-title-text" id="vs-title-label">human_style_diagram</span>
        </div>
        <div class="vs-copilot-title-btn" title="GitHub Copilot">
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3">
            <path d="M9 2a3 3 0 0 1 3 3v2a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V5a3 3 0 0 1 3-3h2z"/><path d="M4 14l2-2"/>
          </svg>
          <svg width="7" height="5" viewBox="0 0 8 6" fill="currentColor"><path d="M1 1.5l3 3 3-3z"/></svg>
        </div>
        <div class="vs-theme-title-btn" title="Toggle Theme">
          <svg width="13" height="13" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" stroke="#858585" stroke-width="1.3" fill="none"/><path d="M8 2 A6 6 0 0 1 8 14 Z" fill="#858585"/></svg>
        </div>
      </div>

      <!-- Titlebar Right Controls -->
      <div class="vs-title-right">
        <!-- Sidebar Toggle -->
        <div class="vs-layout-btn" title="Toggle Primary Side Bar">
          <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3"><rect x="2" y="2" width="12" height="12" rx="1.5"/><path d="M6 2v12" stroke-width="1.3"/><rect x="2.5" y="2.5" width="3" height="11" fill="currentColor" opacity="0.6"/></svg>
        </div>
        <!-- Panel Toggle -->
        <div class="vs-layout-btn" title="Toggle Panel">
          <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3"><rect x="2" y="2" width="12" height="12" rx="1.5"/><path d="M2 10h12"/><rect x="2.5" y="10.5" width="11" height="3" fill="currentColor" opacity="0.6"/></svg>
        </div>
        <!-- Secondary Side Bar Toggle -->
        <div class="vs-layout-btn" title="Toggle Secondary Side Bar">
          <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3"><rect x="2" y="2" width="12" height="12" rx="1.5"/><path d="M10 2v12"/></svg>
        </div>
        <!-- Layout Split -->
        <div class="vs-layout-btn" title="Customize Layout">
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3"><rect x="2" y="2" width="12" height="12" rx="1.5"/><path d="M8 2v12"/></svg>
        </div>`;

// 5. DOM: Activity Bar Avatar
const targetDom2 = `        <div class="act-group">
          <!-- Normal Standard Accounts Icon (No Profile circle) -->
          <div class="act-icon" title="Accounts">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
              <circle cx="12" cy="7" r="4"/>
            </svg>
          </div>
          <!-- Settings -->
          <div class="act-icon" title="Manage">`;

const replaceDom2 = `        <div class="act-group">
          <!-- User Profile Avatar matching exact screenshot -->
          <div class="act-avatar" title="Accounts">
            <svg width="22" height="22" viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="11" fill="#f0f0f0"/>
              <rect x="1" y="8" width="22" height="5" fill="#75c5f0"/>
              <circle cx="12" cy="10.5" r="1.5" fill="#f59e0b"/>
            </svg>
          </div>
          <!-- Settings -->
          <div class="act-icon" title="Manage">`;

// 6. DOM: Tabs & Breadcrumbs
const targetDom3 = `          <!-- Tab Actions Matching Screenshot -->
          <div class="vs-tab-actions">
            <div class="vs-action-btn" title="Split Editor Right">
              <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3"><rect x="2" y="2" width="12" height="12" rx="1.5"/><path d="M8 2v12"/></svg>
            </div>
            <div class="vs-action-btn" title="More Actions...">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/></svg>
            </div>
            <div class="vs-editor-mode-btn" title="Editor Layout">
              <span>Text Editor</span>
              <svg width="8" height="6" viewBox="0 0 8 6" fill="currentColor"><path d="M1 1.5l3 3 3-3z"/></svg>
            </div>
          </div>
        </div>

        <!-- Breadcrumbs Bar -->
        <div class="vscode-breadcrumbs">
          <span class="bc-item" id="vs-breadcrumb-icon">
            <svg width="13" height="13" viewBox="0 0 16 16" fill="none"><path d="M5.5 3.5L1.5 8l4 4.5M10.5 3.5L14.5 8l-4 4.5" stroke="#e44d26" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </span>
          <span class="bc-item" id="vs-breadcrumb-filename">index.html</span>
          <span class="bc-sep">&gt;</span>
          <span class="bc-item" id="vs-breadcrumb-scope">html &gt; head &gt; style</span>
        </div>`;

const replaceDom3 = `          <!-- Tab Actions Matching Screenshot -->
          <div class="vs-tab-actions">
            <div class="vs-action-btn" title="Open Preview">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
            </div>
            <div class="vs-action-btn" title="Split Editor Right">
              <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3"><rect x="2" y="2" width="12" height="12" rx="1.5"/><path d="M8 2v12"/></svg>
            </div>
            <div class="vs-action-btn" title="More Actions...">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/></svg>
            </div>
          </div>
        </div>

        <!-- Breadcrumbs Bar -->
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

// 7. DOM: Minimap -> Scrollbar
const targetDom4 = `          <!-- Minimap on the right matching screenshot -->
          <div class="vscode-minimap" id="vscode-minimap">
            <div class="minimap-slider" id="minimap-slider"></div>
            <div class="minimap-content" id="minimap-content"></div>
          </div>`;

const replaceDom4 = `          <!-- Vertical Scrollbar matching exact screenshot -->
          <div class="vscode-scrollbar">
            <div class="vscode-scrollbar-thumb"></div>
          </div>`;

// Execute replacements
function doReplace(name, target, replacement) {
  if (!content.includes(target)) {
    console.error('Target not found for:', name);
    return false;
  }
  content = content.replace(target, replacement);
  console.log('Replaced:', name);
  return true;
}

let ok = true;
ok = doReplace('CSS Titlebar Center', targetCss1, replaceCss1) && ok;
ok = doReplace('CSS Minimap to Scrollbar', targetCss2, replaceCss2) && ok;
ok = doReplace('CSS Statusbar Remote', targetCss3, replaceCss3) && ok;
ok = doReplace('DOM Titlebar', targetDom1, replaceDom1) && ok;
ok = doReplace('DOM Activity Avatar', targetDom2, replaceDom2) && ok;
ok = doReplace('DOM Tabs and Breadcrumbs', targetDom3, replaceDom3) && ok;
ok = doReplace('DOM Minimap to Scrollbar', targetDom4, replaceDom4) && ok;

if (ok) {
  fs.writeFileSync(filePath, content, 'utf8');
  console.log('ALL REPLACEMENTS APPLIED SUCCESSFULLY!');
} else {
  console.error('FAILED TO APPLY ALL REPLACEMENTS');
  process.exit(1);
}
