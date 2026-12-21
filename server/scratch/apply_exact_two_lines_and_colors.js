const fs = require('fs');
const path = require('path');

const filePath = path.resolve(__dirname, '../templates/screen_share.html');
let content = fs.readFileSync(filePath, 'utf8');

// 1. Add .vs-split-sash CSS for the two lines separating file place and coding place
const oldSidebarCss = `    /* Primary Sidebar (Explorer) */
    .vscode-sidebar {
      width: 200px;
      background: #181818;
      flex-shrink: 0;
      border-right: 1px solid #2b2b2b;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      box-sizing: border-box;
    }`;

const newSidebarCss = `    /* Primary Sidebar (Explorer - Authentic Gray "File Place") */
    .vscode-sidebar {
      width: 200px;
      background: #1e1e21;
      flex-shrink: 0;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      box-sizing: border-box;
    }
    /* Two-line splitter sash separating file place (gray) and coding place (black) */
    .vs-split-sash {
      width: 4px;
      background: #141416;
      border-left: 1px solid #333337;
      border-right: 1px solid #28282b;
      flex-shrink: 0;
      cursor: col-resize;
    }`;

if (content.includes(oldSidebarCss)) {
  content = content.replace(oldSidebarCss, newSidebarCss);
  console.log('Updated .vscode-sidebar and added .vs-split-sash');
}

// 2. Update File items and timeline colors to gray
const oldFileItemCss = `    .file-item:hover { background: rgba(255,255,255,0.04); }
    .file-item.selected {
      background: #2a2d2e;
      color: #ffffff;
    }
    .file-item-icon {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 15px;
      height: 15px;
      flex-shrink: 0;
    }
    .sidebar-bottom-timeline {
      padding: 6px 14px;
      font-size: 11px;
      font-weight: 600;
      color: #cccccc;
      border-top: 1px solid #2b2b2b;
      display: flex;
      align-items: center;
      gap: 6px;
      cursor: default;
    }`;

const newFileItemCss = `    .file-item:hover { background: rgba(255,255,255,0.04); }
    .file-item.selected {
      background: #2a2a2e;
      color: #ffffff;
    }
    .file-item-icon {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 15px;
      height: 15px;
      flex-shrink: 0;
    }
    .sidebar-bottom-timeline {
      padding: 6px 14px;
      font-size: 11px;
      font-weight: 600;
      color: #cccccc;
      background: #1e1e21;
      border-top: 1px solid #2c2c30;
      display: flex;
      align-items: center;
      gap: 6px;
      cursor: default;
    }`;

if (content.includes(oldFileItemCss)) {
  content = content.replace(oldFileItemCss, newFileItemCss);
  console.log('Updated file item and timeline colors');
}

// 3. Update Tabs Bar (gray background for inactive tab place, black for active tab)
const oldTabsCss = `    /* Tabs Bar */
    .vscode-tabs {
      height: 35px;
      background: #181818;
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 1px solid #252526;
      flex-shrink: 0;
    }
    .vs-tab-group {
      display: flex;
      align-items: center;
      height: 100%;
    }
    .vs-tab {
      min-width: 130px;
      height: 35px;
      display: flex;
      align-items: center;
      padding: 0 12px;
      font-size: 12.5px;
      color: #969696;
      background: #181818;
      border-right: 1px solid #252526;
      gap: 6px;
      cursor: default;
      position: relative;
      box-sizing: border-box;
    }
    .vs-tab.active {
      background: #1f1f1f;
      color: #ffffff;
      border-bottom: 1px solid #1f1f1f;
    }`;

const newTabsCss = `    /* Tabs Bar (Gray background for empty tab bar; Black for active tab) */
    .vscode-tabs {
      height: 35px;
      background: #1e1e21;
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 1px solid #121212;
      flex-shrink: 0;
    }
    .vs-tab-group {
      display: flex;
      align-items: center;
      height: 100%;
    }
    .vs-tab {
      min-width: 130px;
      height: 35px;
      display: flex;
      align-items: center;
      padding: 0 12px;
      font-size: 12.5px;
      color: #969696;
      background: #1e1e21;
      border-right: 1px solid #2b2b2e;
      gap: 6px;
      cursor: default;
      position: relative;
      box-sizing: border-box;
    }
    .vs-tab.active {
      background: #121212;
      color: #ffffff;
      border-bottom: 1px solid #121212;
    }`;

if (content.includes(oldTabsCss)) {
  content = content.replace(oldTabsCss, newTabsCss);
  console.log('Updated Tabs Bar CSS');
}

// 4. Update Editor Area, Gutter, Code Pane, Breadcrumbs, Minimap to PURE BLACK (#121212)
const oldEditorAreaCss = `    /* 3. Editor Area */
    .vscode-editor-area {
      flex: 1;
      display: flex;
      flex-direction: column;
      overflow: hidden;
      min-width: 0;
      background: #1f1f1f;
    }`;

const newEditorAreaCss = `    /* 3. Editor Area (Authentic Deep Black "Code Typing Place") */
    .vscode-editor-area {
      flex: 1;
      display: flex;
      flex-direction: column;
      overflow: hidden;
      min-width: 0;
      background: #121212;
    }`;

if (content.includes(oldEditorAreaCss)) {
  content = content.replace(oldEditorAreaCss, newEditorAreaCss);
  console.log('Updated .vscode-editor-area to #121212');
}

const oldBreadcrumbsCss = `    /* Breadcrumbs */
    .vscode-breadcrumbs {
      height: 22px;
      background: #1f1f1f;
      display: flex;
      align-items: center;
      padding: 0 16px;
      gap: 6px;
      font-size: 11.5px;
      color: #858585;
      flex-shrink: 0;
      user-select: none;
    }`;

const newBreadcrumbsCss = `    /* Breadcrumbs (Deep Black matching code typing place) */
    .vscode-breadcrumbs {
      height: 22px;
      background: #121212;
      display: flex;
      align-items: center;
      padding: 0 16px;
      gap: 6px;
      font-size: 11.5px;
      color: #858585;
      flex-shrink: 0;
      user-select: none;
      border-bottom: 1px solid #1a1a1a;
    }`;

if (content.includes(oldBreadcrumbsCss)) {
  content = content.replace(oldBreadcrumbsCss, newBreadcrumbsCss);
  console.log('Updated .vscode-breadcrumbs to #121212');
}

const oldEditorWrapperCss = `    /* Editor Pane with Minimap */
    .vscode-editor-wrapper {
      flex: 1;
      display: flex;
      overflow: hidden;
      background: #1f1f1f;
      min-height: 0;
      position: relative;
    }
    .vscode-editor {
      flex: 1;
      display: flex;
      overflow: hidden;
      background: #1f1f1f;
      min-width: 0;
    }
    #vscode-gutter {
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
    }
    .gutter-line {
      height: 20px;
      line-height: 20px;
      color: #6e7681;
    }
    .gutter-line.active {
      color: #c6c6c6;
    }
    #vscode-code-pane {
      flex: 1;
      background: #1f1f1f;
      overflow: hidden;
      min-width: 0;
      display: flex;
      position: relative;
    }`;

const newEditorWrapperCss = `    /* Editor Pane with Minimap (Black #121212) */
    .vscode-editor-wrapper {
      flex: 1;
      display: flex;
      overflow: hidden;
      background: #121212;
      min-height: 0;
      position: relative;
    }
    .vscode-editor {
      flex: 1;
      display: flex;
      overflow: hidden;
      background: #121212;
      min-width: 0;
    }
    #vscode-gutter {
      width: 48px;
      min-width: 48px;
      background: #121212;
      color: #6e7681;
      font-family: 'Cascadia Code', 'Fira Code', Consolas, monospace;
      font-size: 13px;
      line-height: 20px;
      padding: 8px 12px 8px 0;
      text-align: right;
      flex-shrink: 0;
      user-select: none;
      border-right: 1px solid rgba(255, 255, 255, 0.08);
    }
    .gutter-line {
      height: 20px;
      line-height: 20px;
      color: #6e7681;
    }
    .gutter-line.active {
      color: #c6c6c6;
    }
    #vscode-code-pane {
      flex: 1;
      background: #121212;
      overflow: hidden;
      min-width: 0;
      display: flex;
      position: relative;
    }`;

if (content.includes(oldEditorWrapperCss)) {
  content = content.replace(oldEditorWrapperCss, newEditorWrapperCss);
  console.log('Updated editor wrapper, editor, gutter, code pane to #121212');
}

// 5. Update Minimap background to #121212
const oldMinimapBgCss = `    .vscode-minimap {
      width: 72px;
      background: #1f1f1f;`;

const newMinimapBgCss = `    .vscode-minimap {
      width: 72px;
      background: #121212;`;

if (content.includes(oldMinimapBgCss)) {
  content = content.replace(oldMinimapBgCss, newMinimapBgCss);
  console.log('Updated minimap background to #121212');
}

// 6. Update Terminal Panel (Gray header #1e1e21, Black active tab & body #121212)
const oldTerminalPanelCss = `    /* 4. Terminal Panel (Bottom) */
    .vscode-terminal-panel {
      height: 170px;
      background: #181818;
      border-top: 1px solid #2b2b2b;
      display: flex;
      flex-direction: column;
      flex-shrink: 0;
    }
    .terminal-topbar {
      height: 32px;
      background: #181818;
      display: flex;
      align-items: center;
      padding: 0 14px;
      gap: 16px;
      flex-shrink: 0;
    }
    .terminal-tab {
      font-size: 11px;
      color: #858585;
      cursor: default;
      padding: 6px 0;
      display: flex;
      align-items: center;
      gap: 5px;
      font-weight: 400;
    }
    .terminal-tab.active {
      color: #ffffff;
      border-bottom: 1px solid #ffffff;
      font-weight: 500;
    }`;

const newTerminalPanelCss = `    /* 4. Terminal Panel (Gray header #1e1e21, Black active tab & body #121212) */
    .vscode-terminal-panel {
      height: 170px;
      background: #121212;
      border-top: 1px solid #2b2b2e;
      display: flex;
      flex-direction: column;
      flex-shrink: 0;
    }
    .terminal-topbar {
      height: 32px;
      background: #1e1e21;
      border-bottom: 1px solid #141416;
      display: flex;
      align-items: center;
      padding: 0 14px;
      gap: 14px;
      flex-shrink: 0;
    }
    .terminal-tab {
      font-size: 11px;
      color: #888888;
      cursor: default;
      padding: 5px 10px;
      display: flex;
      align-items: center;
      gap: 5px;
      font-weight: 400;
      border-radius: 3px 3px 0 0;
    }
    .terminal-tab.active {
      background: #121212;
      color: #ffffff;
      border-bottom: 2px solid #ffffff;
      font-weight: 500;
    }`;

if (content.includes(oldTerminalPanelCss)) {
  content = content.replace(oldTerminalPanelCss, newTerminalPanelCss);
  console.log('Updated Terminal panel CSS');
}

const oldTermBodyBg = `    #terminal-body {
      flex: 1;
      padding: 10px 16px;
      font-family: 'Cascadia Code', 'Fira Code', 'Consolas', monospace;
      font-size: 12.5px;
      color: #cccccc;
      white-space: pre-wrap;
      line-height: 1.5;
      overflow: hidden;
      background: #181818;
      text-align: left;
    }`;

const newTermBodyBg = `    #terminal-body {
      flex: 1;
      padding: 10px 16px;
      font-family: 'Cascadia Code', 'Fira Code', 'Consolas', monospace;
      font-size: 12.5px;
      color: #cccccc;
      white-space: pre-wrap;
      line-height: 1.5;
      overflow: hidden;
      background: #121212;
      text-align: left;
    }`;

if (content.includes(oldTermBodyBg)) {
  content = content.replace(oldTermBodyBg, newTermBodyBg);
  console.log('Updated #terminal-body background to #121212');
}

// 7. Insert .vs-split-sash in the HTML right between .vscode-sidebar and .vscode-editor-area
const oldSplitDom = `        <!-- Bottom Timeline Section -->
        <div class="sidebar-bottom-timeline">
          <svg width="9" height="9" viewBox="0 0 24 24" fill="currentColor"><path d="m9 6 6 6-6 6"/></svg>
          <span>Timeline</span>
        </div>
      </div>

      <!-- 3. Editor Area -->
      <div class="vscode-editor-area">`;

const newSplitDom = `        <!-- Bottom Timeline Section -->
        <div class="sidebar-bottom-timeline">
          <svg width="9" height="9" viewBox="0 0 24 24" fill="currentColor"><path d="m9 6 6 6-6 6"/></svg>
          <span>Timeline</span>
        </div>
      </div>

      <!-- Two lines separating file place (gray) and coding place (black) -->
      <div class="vs-split-sash"></div>

      <!-- 3. Editor Area -->
      <div class="vscode-editor-area">`;

if (content.includes(oldSplitDom)) {
  content = content.replace(oldSplitDom, newSplitDom);
  console.log('Inserted .vs-split-sash in DOM');
}

fs.writeFileSync(filePath, content, 'utf8');
console.log('Successfully applied two lines and exact black/gray colors to screen_share.html!');
