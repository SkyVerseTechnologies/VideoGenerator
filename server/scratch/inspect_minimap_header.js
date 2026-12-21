const fs = require('fs');
const html = fs.readFileSync('server/templates/screen_share.html', 'utf8');
const idx = html.indexOf('vscode-minimap');
console.log(html.slice(idx - 600, idx + 400));
