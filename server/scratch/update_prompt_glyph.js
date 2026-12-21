const fs = require('fs');
const path = require('path');

const filePath = path.resolve(__dirname, '../templates/screen_share.html');
let content = fs.readFileSync(filePath, 'utf8');

const target = `  var prompt = '<span class="term-prompt">PS D:\\\\Desktop\\\\' + folder + '&gt;</span> ';`;
const replacement = `  var glyph = '<span class="term-shell-glyph" style="color:#858585;font-size:11px;margin-right:7px;vertical-align:baseline;">&#9675;</span>';
  var prompt = glyph + '<span class="term-prompt">PS D:\\\\Desktop\\\\' + folder + '&gt;</span> ';`;

if (!content.includes(target)) {
  console.error('Target not found for prompt');
  process.exit(1);
}

content = content.replace(target, replacement);
fs.writeFileSync(filePath, content, 'utf8');
console.log('Successfully updated _setTerminal with circle glyph!');
