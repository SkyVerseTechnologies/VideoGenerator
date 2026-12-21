const fs = require('fs');

const job = JSON.parse(fs.readFileSync('server/output/jobs/e986334e-b8b7-4f6a-adc9-8baf98aeb3b3.json', 'utf8'));
const rawSlides = JSON.parse(job.requestPayload.text);

console.log('Slides in requestPayload:');
rawSlides.forEach((s, i) => {
  console.log(`Slide ${i+1}: "${s.subheading}", isDiagram: ${s.isDiagram}, isCode: ${s.isCode}, app: ${s.app}, visualType: ${s.visualType}, mermaid: ${s.mermaid ? s.mermaid.substring(0, 30) : 'none'}`);
  if (s.visual) console.log('   visual:', JSON.stringify(s.visual));
  if (s.board) console.log('   board:', JSON.stringify(s.board));
  if (s.strokes) console.log('   strokes:', s.strokes.length);
});
