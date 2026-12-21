const fs = require('fs');

const imgPath = 'D:/Project/videogenerator/image.png';
const imgBuf = fs.readFileSync(imgPath);
const base64Img = 'data:image/png;base64,' + imgBuf.toString('base64');

const templatePath = 'D:/Project/videogenerator/server/templates/screen_share.html';
let content = fs.readFileSync(templatePath, 'utf8');

// 1. Add CSS for .term-toolbar-img if not present
const cssNeed = `
    .term-toolbar-img {
      height: 24px;
      width: auto;
      display: block;
      object-fit: contain;
      image-rendering: -webkit-optimize-contrast;
    }
`;

if (!content.includes('.term-toolbar-img')) {
  content = content.replace('.terminal-toolbar {', cssNeed + '\n    .terminal-toolbar {');
}

// 2. Locate .terminal-toolbar in HTML
const startMarker = '<div class="terminal-toolbar">';
const startIdx = content.indexOf(startMarker);
if (startIdx === -1) {
  console.error('Could not find .terminal-toolbar');
  process.exit(1);
}

// The toolbar ends right before #terminal-body
const endMarker = '<div id="terminal-body">';
const endIdx = content.indexOf(endMarker, startIdx);
if (endIdx === -1) {
  console.error('Could not find #terminal-body');
  process.exit(1);
}

// Find the last </div> before <div id="terminal-body"> that closes .terminal-toolbar
// Note that .terminal-topbar contains .terminal-toolbar and closes right before #terminal-body.
// So there are two </div> before #terminal-body: one for .terminal-toolbar and one for .terminal-topbar.
const topbarCloseIdx = content.lastIndexOf('</div>', endIdx);
const toolbarCloseIdx = content.lastIndexOf('</div>', topbarCloseIdx - 1);

console.log('Replacing from', startIdx, 'to', toolbarCloseIdx + 6);
console.log('Original content inside toolbar:');
console.log(content.substring(startIdx, toolbarCloseIdx + 6));

const newToolbarHtml = `<div class="terminal-toolbar">
                <img class="term-toolbar-img" src="${base64Img}" alt="Terminal Toolbar" />
              </div>`;

content = content.substring(0, startIdx) + newToolbarHtml + content.substring(toolbarCloseIdx + 6);
fs.writeFileSync(templatePath, content, 'utf8');
console.log('Successfully embedded terminal toolbar image into screen_share.html!');
