const fs = require('fs');
const html = fs.readFileSync('server/templates/screen_share.html', 'utf8');

const idx = html.indexOf('vscode-tabs');
console.log(html.slice(idx - 100, idx + 800));
