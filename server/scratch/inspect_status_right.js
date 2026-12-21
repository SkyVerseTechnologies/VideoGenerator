const fs = require('fs');
const content = fs.readFileSync('server/templates/screen_share.html', 'utf8');

const idx = content.lastIndexOf('<div class="status-right">');
const endIdx = content.indexOf('</div>', content.indexOf('</div>', idx + 10) + 10);
console.log(content.substring(idx, idx + 800));
