const fs = require('fs');

const imgPath = 'D:/Project/videogenerator/image copy.png';
const imgBuf = fs.readFileSync(imgPath);
const base64Img = 'data:image/png;base64,' + imgBuf.toString('base64');
console.log('Base64 length:', base64Img.length);

const templatePath = 'D:/Project/videogenerator/server/templates/screen_share.html';
let content = fs.readFileSync(templatePath, 'utf8');

// 1. Add CSS for .status-right-img
const cssNeed = `
    .status-right-img {
      height: 19px;
      width: auto;
      display: block;
      object-fit: contain;
      image-rendering: -webkit-optimize-contrast;
      margin-left: 6px;
    }
`;

if (!content.includes('.status-right-img')) {
  content = content.replace('.status-right {', cssNeed + '\n    .status-right {');
}

// 2. Find .status-right in HTML
const startMarker = '<div class="status-right">';
const startIdx = content.lastIndexOf(startMarker);
const endMarker = '</div>\n      </div>\n\n    </div>\n  </div>';
const statusbarEndIdx = content.indexOf('</div>\n      </div>', startIdx);

console.log('Found status-right at', startIdx);
console.log(content.substring(startIdx, statusbarEndIdx + 20));

// We want to keep #vs-ln-col, and replace all subsequent status-items with the real image!
const lnColEndIdx = content.indexOf('</div>', content.indexOf('id="vs-ln-col"', startIdx)) + 6;

const newStatusRight = `<div class="status-right">
          <div class="status-item" id="vs-ln-col">Ln 7, Col 14</div>
          <img class="status-right-img" src="${base64Img}" alt="Status Bar Items" />
        </div>`;

content = content.substring(0, startIdx) + newStatusRight + content.substring(statusbarEndIdx + 6);
fs.writeFileSync(templatePath, content, 'utf8');
console.log('Successfully updated status-right with real image!');
