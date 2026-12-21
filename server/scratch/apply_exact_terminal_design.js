const fs = require('fs');
const path = require('path');

const filePath = path.resolve(__dirname, '../templates/screen_share.html');
let content = fs.readFileSync(filePath, 'utf8');

// 1. Update CSS for Terminal Panel, Topbar, Tabs, Border-radius
const oldTermCssStart = content.indexOf('/* 4. Terminal Panel (Gray header #1e1e21, Black active tab & body #121212) */');
const oldTermCssEnd = content.indexOf('.terminal-toolbar {');

if (oldTermCssStart === -1 || oldTermCssEnd === -1) {
  console.error('Could not find terminal CSS block');
  process.exit(1);
}

const newTermCss = `/* 4. Terminal Panel (Matching exact rounded border-radius & tab design in user screenshot) */
    .vscode-terminal-panel {
      height: 175px;
      background: #121212;
      border-top: 1px solid rgba(255, 255, 255, 0.08);
      border-top-left-radius: 8px;
      border-top-right-radius: 8px;
      display: flex;
      flex-direction: column;
      flex-shrink: 0;
      overflow: hidden;
      position: relative;
    }
    .terminal-topbar {
      height: 34px;
      background: #1e1e21;
      border-bottom: 1px solid #141416;
      border-top-left-radius: 8px;
      border-top-right-radius: 8px;
      display: flex;
      align-items: center;
      padding: 0 10px;
      gap: 2px;
      flex-shrink: 0;
      position: relative;
    }
    .terminal-tab {
      font-size: 11px;
      color: #9d9d9d;
      cursor: default;
      padding: 5px 12px;
      display: flex;
      align-items: center;
      gap: 5px;
      font-weight: 400;
      border-radius: 4px;
      transition: background 0.1s ease, color 0.1s ease;
      position: relative;
    }
    .terminal-tab:hover {
      color: #cccccc;
      background: rgba(255, 255, 255, 0.04);
    }
    .terminal-tab.active {
      background: #121212;
      color: #ffffff;
      font-weight: 500;
      border-top-left-radius: 5px;
      border-top-right-radius: 5px;
      border-bottom-left-radius: 0;
      border-bottom-right-radius: 0;
      border: 1px solid rgba(255, 255, 255, 0.08);
      border-bottom: 1px solid #121212;
      margin-bottom: -1px;
      z-index: 2;
    }
    .terminal-tab-sep {
      width: 1px;
      height: 12px;
      background: rgba(255, 255, 255, 0.07);
      margin: 0 2px;
    }
    `;

content = content.substring(0, oldTermCssStart) + newTermCss + content.substring(oldTermCssEnd);

// 2. Update Terminal Topbar HTML
const panelDomStart = content.indexOf('<div class="vscode-terminal-panel">');
const panelDomEnd = content.indexOf('<div id="terminal-body">');

if (panelDomStart === -1 || panelDomEnd === -1) {
  console.error('Could not find terminal DOM block');
  process.exit(1);
}

const newPanelDom = `<div class="vscode-terminal-panel">
            <div class="terminal-topbar">
              <div class="terminal-tab">Output</div>
              <div class="terminal-tab-sep"></div>
              <div class="terminal-tab">Debug Console</div>
              <div class="terminal-tab-sep"></div>
              <div class="terminal-tab active">Terminal</div>
              <div class="terminal-tab-sep"></div>
              <div class="terminal-tab">Ports</div>
              <div class="terminal-tab-sep"></div>
              <div class="terminal-tab">Problems</div>
              <div class="terminal-toolbar">
                <div class="term-instance-pill">
                  <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="2" y="2.5" width="12" height="11" rx="2"/><path d="M5 6l2.5 2-2.5 2M9 11h2.5"/></svg>
                  <span>powershell</span>
                  <svg width="7" height="5" viewBox="0 0 8 6" fill="currentColor"><path d="M1 1.5l3 3 3-3z"/></svg>
                </div>
                <div class="term-tool-btn" title="New Terminal" style="display:flex;align-items:center;gap:2px;width:auto;padding:0 4px;">
                  <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 2v12M2 8h12"/></svg>
                  <svg width="7" height="5" viewBox="0 0 8 6" fill="currentColor"><path d="M1 1.5l3 3 3-3z"/></svg>
                </div>
                <div class="term-tool-btn" title="Split Terminal">
                  <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4"><rect x="2" y="2" width="12" height="12" rx="1.5"/><path d="M8 2v12"/></svg>
                </div>
                <div class="term-tool-btn" title="Kill Terminal">
                  <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3 4h10M6 4V2h4v2M5 4v9h6V4"/></svg>
                </div>
                <div class="term-tool-btn" title="More Actions...">
                  <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2"><circle cx="4" cy="8" r="1"/><circle cx="8" cy="8" r="1"/><circle cx="12" cy="8" r="1"/></svg>
                </div>
                <div style="width:1px;height:14px;background:rgba(255,255,255,0.1);margin:0 4px;"></div>
                <div class="term-tool-btn" title="Toggle Size">
                  <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3 6V3h3M10 3h3v3M3 10v3h3M13 10v3h-3"/></svg>
                </div>
                <div class="term-tool-btn" title="Close Panel">
                  <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 3l10 10M13 3L3 13"/></svg>
                </div>
              </div>
            </div>
            `;

content = content.substring(0, panelDomStart) + newPanelDom + content.substring(panelDomEnd);

fs.writeFileSync(filePath, content, 'utf8');
console.log('Successfully updated terminal design with border radius and exact tab design!');
