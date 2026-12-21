const fs = require('fs');
const html = fs.readFileSync('server/templates/screen_share.html', 'utf8');

const matches = [];
let idx = 0;
while ((idx = html.indexOf('font-family', idx)) !== -1) {
  const line = html.slice(Math.max(0, idx - 40), Math.min(html.length, idx + 100));
  if (line.includes('vscode') || line.includes('gutter') || line.includes('code-pane') || line.includes('terminal-body')) {
    matches.push(line.replace(/\n/g, ' '));
  }
  idx += 11;
}
console.log('Editor font-family declarations:', matches);
