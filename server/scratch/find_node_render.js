const fs = require('fs');

const bEng = fs.readFileSync('server/templates/board/board-engine.js', 'utf8');

let pos = 0;
while ((pos = bEng.indexOf("type === 'node'", pos)) !== -1) {
  console.log('type === node at:', pos);
  console.log(bEng.substring(pos - 40, pos + 400));
  pos += 15;
}
