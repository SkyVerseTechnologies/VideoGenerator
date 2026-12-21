const fs = require('fs');
const path = require('path');

const filePath = path.resolve(__dirname, '../templates/screen_share.html');
let content = fs.readFileSync(filePath, 'utf8');

const target = `    var titleFolder = slide.titleFolder || (slide.heading + ' - ' + (slide.subheading || 'Code'));`;
const replacement = `    var titleFolder = slide.titleFolder || (slide.folderName ? slide.folderName.replace(/-/g, '_') : (slide.heading ? slide.heading.toLowerCase().replace(/[^a-z0-9_-]/g, '_') : 'human_style_diagram'));`;

if (!content.includes(target)) {
  console.error('Target not found for titleFolder');
  process.exit(1);
}

content = content.replace(target, replacement);
fs.writeFileSync(filePath, content, 'utf8');
console.log('Successfully updated titleFolder logic!');
