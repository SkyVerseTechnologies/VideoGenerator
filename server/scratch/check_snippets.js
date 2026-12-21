const fs = require('fs');
const html = fs.readFileSync('server/templates/screen_share.html', 'utf8');

// 1. Status right
const s1 = '<div class="status-right">\n          <div class="status-item" id="vs-ln-col">Ln 7, Col 14</div>';
console.log('Found status right snippet?', html.includes(s1));

// 2. Terminal folder default
const s2 = ": 'workspace';";
console.log('Found workspace default snippet?', html.includes(s2));

// 3. Gutter font
const s3 = "font-family: Consolas, 'Courier New', monospace;\n      font-size: 13px;\n      line-height: 20px;\n      padding: 8px 12px 8px 0;";
console.log('Found gutter font snippet?', html.includes(s3));
