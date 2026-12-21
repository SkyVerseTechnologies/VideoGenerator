const fs = require('fs');

const bEng = fs.readFileSync('server/templates/board/board-engine.js', 'utf8');
console.log(bEng.substring(30600, 33000));
