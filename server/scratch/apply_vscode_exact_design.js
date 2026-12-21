const fs = require('fs');
const path = require('path');

const filePath = path.resolve(__dirname, '../templates/screen_share.html');
let content = fs.readFileSync(filePath, 'utf8');

// Replace terminal toolbar and statusbar in one go
const termStart = content.indexOf('<div class="terminal-toolbar">');
const statusEnd = content.indexOf('<!-- WHITEBOARD WINDOW (AUTHENTIC WINDOWS 11 MS PAINT UI) -->');

if (termStart === -1 || statusEnd === -1) {
  throw new Error('Could not find terminal or statusbar indices');
}

const newTerminalAndStatusHtml = `<div class="terminal-toolbar">
                <div class="term-instance-pill">
                  <svg width="10" height="10" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="2" y="3" width="12" height="10" rx="1.5"/><path d="M5 6l2 2-2 2M8 10h3"/></svg>
                  <span>powershell</span>
                  <svg width="8" height="6" viewBox="0 0 8 6" fill="currentColor"><path d="M1 1.5l3 3 3-3z"/></svg>
                </div>
                <div class="term-tool-btn" title="New Terminal" style="display:flex;align-items:center;gap:2px;width:auto;padding:0 4px;">
                  <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 2v12M2 8h12"/></svg>
                  <svg width="7" height="5" viewBox="0 0 8 6" fill="currentColor"><path d="M1 1.5l3 3 3-3z"/></svg>
                </div>
                <div class="term-tool-btn" title="Split Terminal">
                  <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3"><rect x="2" y="2" width="12" height="12" rx="1.5"/><path d="M8 2v12"/></svg>
                </div>
                <div class="term-tool-btn" title="Kill Terminal">
                  <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3 4h10M6 4V2h4v2M5 4v9h6V4"/></svg>
                </div>
                <div class="term-tool-btn" title="More Actions...">
                  <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2"><circle cx="4" cy="8" r="1"/><circle cx="8" cy="8" r="1"/><circle cx="12" cy="8" r="1"/></svg>
                </div>
                <div class="term-tool-btn" title="Toggle Size">
                  <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3 6V3h3M10 3h3v3M3 10v3h3M13 10v3h-3"/></svg>
                </div>
                <div class="term-tool-btn" title="Close Panel">
                  <svg width="10" height="10" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 3l10 10M13 3L3 13"/></svg>
                </div>
              </div>
            </div>
            <div id="terminal-body"><span id="term-text"></span><span id="terminal-cursor">&#9612;</span></div>
          </div>

          <!-- 5. Status Bar -->
          <div class="vscode-statusbar">
            <div class="status-left">
              <!-- Remote Button (Subtle Dark Inline matching exact screenshot) -->
              <div class="status-remote-btn" title="Open a Remote Window">
                <svg width="14" height="11" viewBox="0 0 16 12" fill="none">
                  <path d="M4 2L1 6l3 4M12 2l3 4-3 4M6 10l4-8" stroke="#858585" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
              </div>
              <!-- Errors & Warnings -->
              <div class="status-item">
                <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3"><circle cx="8" cy="8" r="6"/><path d="M5.5 5.5l5 5M10.5 5.5l-5 5"/></svg>
                <span>0</span>
                <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" style="margin-left:4px;"><path d="M8 2l6 11H2z"/><path d="M8 6v4M8 12v.5"/></svg>
                <span>0</span>
              </div>
            </div>
            <div class="status-right">
              <div class="status-item" id="vs-ln-col">Ln 2, Col 1</div>
              <div class="status-item">Spaces: 4</div>
              <div class="status-item">UTF-8</div>
              <div class="status-item">CRLF</div>
              <div class="status-item" id="vs-status-lang">{ } HTML</div>
              <div class="status-item" title="Live Share">
                <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3">
                  <path d="M5 7a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zm6 1a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm-6 2c-2.33 0-7 1.17-7 3.5V15h14v-1.5c0-2.33-4.67-3.5-7-3.5zm6 1c-.29 0-.62.02-.97.06 1.16.84 1.97 1.97 1.97 3.44V15h5v-1.5c0-2.33-4.67-3.5-7-3.5z"/>
                </svg>
              </div>
              <div class="status-item" title="Live Server">
                <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3"><circle cx="8" cy="8" r="2"/><path d="M4.5 4.5a5 5 0 0 0 0 7M11.5 4.5a5 5 0 0 1 0 7"/></svg>
                <span>Go Live</span>
              </div>
              <div class="status-item" title="Notifications">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>

    `;

content = content.substring(0, termStart) + newTerminalAndStatusHtml + content.substring(statusEnd);

// Prompt shell integration glyph in _setTerminal
const oldSetTerminalPrompt = `  function _setTerminal(cmd, output) {
    var el = document.getElementById('term-text');
    if (!el) return;
    var folder = (_slide && (_slide.folderName || _slide.heading)) ? (_slide.folderName || _slide.heading.toLowerCase().replace(/[^a-z0-9_-]/g, '')) : 'workspace';
    var prompt = '<span class="term-prompt">PS D:\\\\Desktop\\\\' + folder + '&gt;</span> ';`;

const newSetTerminalPrompt = `  function _setTerminal(cmd, output) {
    var el = document.getElementById('term-text');
    if (!el) return;
    var folder = (_slide && (_slide.folderName || _slide.heading)) ? (_slide.folderName || _slide.heading.toLowerCase().replace(/[^a-z0-9_-]/g, '')) : 'workspace';
    var glyph = '<span style="color:#858585;font-size:10px;margin-right:6px;">&#9675;</span>';
    var prompt = glyph + '<span class="term-prompt">PS D:\\\\Desktop\\\\' + folder + '&gt;</span> ';`;

if (content.includes(oldSetTerminalPrompt)) {
  content = content.replace(oldSetTerminalPrompt, newSetTerminalPrompt);
  console.log('Replaced _setTerminal prompt');
}

// Write back
fs.writeFileSync(filePath, content, 'utf8');
console.log('Successfully updated terminal and statusbar in screen_share.html!');
