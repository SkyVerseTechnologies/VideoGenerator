const fs = require('fs');
const html = fs.readFileSync('server/templates/screen_share.html', 'utf8');

const idx = html.indexOf('<div class="vscode-tabs"');
console.log(html.slice(idx + 500, idx + 1200));
