const fs = require('fs');
const html = fs.readFileSync('server/templates/screen_share.html', 'utf8');

// Search for terminal prompt and cursor
console.log('=== TERMINAL CURSOR & PROMPT ===');
const termIdx = html.indexOf('terminal-cursor');
if (termIdx !== -1) {
  console.log(html.substring(termIdx - 100, termIdx + 300));
}
const promptIdx = html.indexOf('terminal-prompt');
if (promptIdx !== -1) {
  console.log(html.substring(promptIdx - 100, promptIdx + 300));
}

// Search for minimap
console.log('=== MINIMAP DOM & CSS ===');
const miniIdx = html.indexOf('.vscode-minimap');
if (miniIdx !== -1) {
  console.log(html.substring(miniIdx, miniIdx + 600));
}

// Search for line numbers / gutter
console.log('=== GUTTER / LINE NUMBERS ===');
const lineNumIdx = html.indexOf('line-numbers');
if (lineNumIdx !== -1) {
  console.log(html.substring(lineNumIdx - 100, lineNumIdx + 300));
}
const gutterIdx = html.indexOf('gutter');
if (gutterIdx !== -1) {
  console.log(html.substring(gutterIdx - 100, gutterIdx + 300));
}

// Search for status bar bottom right
console.log('=== STATUS BAR ===');
const statusIdx = html.indexOf('statusbar');
if (statusIdx !== -1) {
  console.log(html.substring(statusIdx - 100, statusIdx + 600));
}
