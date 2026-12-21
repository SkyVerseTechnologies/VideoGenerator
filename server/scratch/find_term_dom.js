const fs = require('fs');
const html = fs.readFileSync('server/templates/screen_share.html', 'utf8');
const idx = html.indexOf('terminal-body');
const idx2 = html.indexOf('terminal-body', idx + 15);
console.log('Second terminal-body occurrence (in DOM):');
console.log(html.slice(idx2 - 50, idx2 + 400));
