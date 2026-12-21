const fs = require('fs');
const html = fs.readFileSync('server/templates/screen_share.html', 'utf8');

const gIdx = html.indexOf('#vscode-gutter');
console.log('Gutter CSS:');
console.log(html.slice(gIdx, gIdx + 300));

const cIdx = html.indexOf('#vscode-code-pane');
console.log('Code Pane CSS:');
console.log(html.slice(cIdx, cIdx + 300));

const tIdx = html.indexOf('.vscode-terminal-panel');
console.log('Terminal CSS:');
console.log(html.slice(tIdx, tIdx + 400));
