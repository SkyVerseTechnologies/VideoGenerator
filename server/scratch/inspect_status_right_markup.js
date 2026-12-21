const fs = require('fs');
const html = fs.readFileSync('server/templates/screen_share.html', 'utf8');

const idx = html.indexOf('class="status-right"');
console.log(html.slice(idx - 100, idx + 800));
