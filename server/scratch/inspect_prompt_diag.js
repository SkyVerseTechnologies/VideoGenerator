const fs = require('fs');

const content = fs.readFileSync('server/services/teachingEngine.service.js', 'utf8');
const idx = content.indexOf('1. IF YES (Visual provides clear educational value):');
console.log(content.substring(idx, idx + 1800));
