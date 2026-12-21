const fs = require('fs');
const path = require('path');

const imgPath = 'D:/Project/videogenerator/Screenshot 2026-11-26 002059.png';
const imgBuffer = fs.readFileSync(imgPath);
const base64Img = 'data:image/png;base64,' + imgBuffer.toString('base64');
console.log('Base64 length:', base64Img.length);

const templatePath = 'D:/Project/videogenerator/server/templates/screen_share.html';
let content = fs.readFileSync(templatePath, 'utf8');

// 1. Add CSS for .act-strip-wrap and .act-icons-img if not present
const cssNeed = `
    .act-strip-wrap {
      width: 48px;
      display: flex;
      flex-direction: column;
      align-items: center;
      padding-top: 4px;
    }
    .act-icons-img {
      width: 40px;
      height: auto;
      max-height: calc(100vh - 120px);
      display: block;
      object-fit: contain;
      object-position: top;
      image-rendering: -webkit-optimize-contrast;
    }
`;

if (!content.includes('.act-icons-img')) {
  content = content.replace('.vscode-activitybar {', cssNeed + '\n    .vscode-activitybar {');
  console.log('CSS injected.');
}

// 2. Locate the top .act-group inside .vscode-activitybar
const startMarker = '<div class="vscode-activitybar">';
const endMarker = '<!-- User Profile Avatar matching exact screenshot -->';

const startIndex = content.lastIndexOf(startMarker);
if (startIndex === -1) {
  console.error('Could not find .vscode-activitybar HTML');
  process.exit(1);
}

const bottomIconsIndex = content.indexOf(endMarker, startIndex);
if (bottomIconsIndex === -1) {
  console.error('Could not find <!-- User Profile Avatar matching exact screenshot -->');
  process.exit(1);
}

// Find the <div class="act-group"> right before the bottom icons
const actGroupBeforeBottom = content.lastIndexOf('<div class="act-group">', bottomIconsIndex);

const newTopPart = `<div class="vscode-activitybar">
        <div class="act-strip-wrap">
          <img class="act-icons-img" src="${base64Img}" alt="Activity Bar" />
        </div>
        `;

content = content.substring(0, startIndex) + newTopPart + content.substring(actGroupBeforeBottom);

fs.writeFileSync(templatePath, content, 'utf8');
console.log('Successfully updated screen_share.html with real activity bar icons!');
