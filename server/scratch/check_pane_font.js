const fs = require('fs');
const html = fs.readFileSync('server/templates/screen_share.html', 'utf8');

const idx = html.indexOf('#vscode-code-pane pre');
console.log(html.slice(idx, idx + 300));
