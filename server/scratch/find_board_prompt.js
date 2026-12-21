const fs = require('fs');
const c = fs.readFileSync('server/services/teachingEngine.service.js', 'utf8');

// Find the board output format instructions
const boardIdx = c.indexOf('"board"');
let all = [];
let i = 0;
while ((i = c.indexOf('"board"', i)) !== -1) {
  all.push({pos: i, ctx: c.slice(i, i + 200).replace(/\n/g, ' ')});
  i += 6;
}
console.log(all.length, 'occurrences of "board"');
all.forEach(a => console.log(a.pos, a.ctx));

// Also find where the output format specifies board structure
const oIdx = c.indexOf('"board": {');
if (oIdx > -1) {
  console.log('\n=== "board": { at', oIdx, '===');
  console.log(c.slice(oIdx - 200, oIdx + 400));
}
