const fs = require('fs');
const path = require('path');

const filePath = path.resolve(__dirname, '../templates/screen_share.html');
let content = fs.readFileSync(filePath, 'utf8');

// 1. Remove borders from .code-active-line to match clean flat bar in screenshot
const oldLineHighlight = `    .code-active-line {
      position: absolute;
      left: 0;
      right: 0;
      height: 20px;
      background: rgba(255, 255, 255, 0.035);
      border-top: 1px solid rgba(255, 255, 255, 0.07);
      border-bottom: 1px solid rgba(255, 255, 255, 0.07);
      pointer-events: none;
      z-index: 1;
      display: none;
    }`;

const newLineHighlight = `    .code-active-line {
      position: absolute;
      left: 0;
      right: 0;
      height: 20px;
      background: rgba(255, 255, 255, 0.04);
      pointer-events: none;
      z-index: 1;
      display: none;
    }`;

if (content.includes(oldLineHighlight)) {
  content = content.replace(oldLineHighlight, newLineHighlight);
  console.log('Updated .code-active-line');
}

// 2. Add '○' glyph to terminal prompt
const oldSetTerminal = `function _setTerminal(cmd, output) {
    var el = document.getElementById('term-text');
    if (!el) return;
    var folder = (_slide && (_slide.folderName || _slide.heading)) ? (_slide.folderName || _slide.heading.toLowerCase().replace(/[^a-z0-9_-]/g, '')) : 'workspace';
    var prompt = '<span class="term-prompt">PS D:\\\\Desktop\\\\' + folder + '&gt;</span> ';
    if (cmd === null && output === null) {
      el.innerHTML = prompt;
      return;
    }
    var html = prompt;
    if (cmd) {
      html += String(cmd).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }
    if (output !== null) {
      var escapedOut = String(output).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      html += '\\n<span style="color:#cccccc">' + escapedOut + '</span>\\n' + prompt;
    }
    el.innerHTML = html;
  }`;

const newSetTerminal = `function _setTerminal(cmd, output) {
    var el = document.getElementById('term-text');
    if (!el) return;
    var folder = (_slide && (_slide.folderName || _slide.heading)) ? (_slide.folderName || _slide.heading.toLowerCase().replace(/[^a-z0-9_-]/g, '')) : 'workspace';
    var glyph = '<span class="term-shell-glyph" style="color:#858585;font-size:11px;margin-right:7px;vertical-align:baseline;">&#9675;</span>';
    var prompt = glyph + '<span class="term-prompt">PS D:\\\\Desktop\\\\' + folder + '&gt;</span> ';
    if (cmd === null && output === null) {
      el.innerHTML = prompt;
      return;
    }
    var html = prompt;
    if (cmd) {
      html += String(cmd).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }
    if (output !== null) {
      var escapedOut = String(output).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      html += '\\n<span style="color:#cccccc">' + escapedOut + '</span>\\n' + prompt;
    }
    el.innerHTML = html;
  }`;

if (content.includes(oldSetTerminal)) {
  content = content.replace(oldSetTerminal, newSetTerminal);
  console.log('Updated _setTerminal with circle glyph');
}

fs.writeFileSync(filePath, content, 'utf8');
console.log('Finished updates.');
