const fs = require('fs');

const boardPath = 'server/services/board.service.js';
let content = fs.readFileSync(boardPath, 'utf8');

const targetLoop = `  for (let i = 0; i < board.strokes.length; i++) {
    const s = board.strokes[i];
    if (!s || !validTypes.includes(s.type)) {
      throw new Error(\`board.strokes[\${i}]: invalid or missing type "\${s?.type}". Must be one of: \${validTypes.join(', ')}\`);
    }`;

const replacementLoop = `  for (let i = 0; i < board.strokes.length; i++) {
    const s = board.strokes[i];
    // Normalize segment-based hand-drawn strokes (from AI diagram prompt)
    if (s && !s.type && Array.isArray(s.segments) && s.segments.length > 0) {
      s.type = 'path';
      const points = [];
      s.segments.forEach((seg, sIdx) => {
        if (sIdx === 0) points.push({ x: seg[0], y: seg[1] });
        points.push({ x: seg[2], y: seg[3] });
      });
      s.points = points;
      s.width = s.lineWidth || s.width || 2;
    }
    if (!s || !validTypes.includes(s.type)) {
      throw new Error(\`board.strokes[\${i}]: invalid or missing type "\${s?.type}". Must be one of: \${validTypes.join(', ')}\`);
    }`;

if (!content.includes(targetLoop)) {
  console.error('Target loop not found in board.service.js');
  process.exit(1);
}

content = content.replace(targetLoop, replacementLoop);
fs.writeFileSync(boardPath, content, 'utf8');
console.log('Successfully updated board.service.js to normalize segment-based strokes!');
