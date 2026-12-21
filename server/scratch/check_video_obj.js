const fs = require('fs');

const job = JSON.parse(fs.readFileSync('server/output/jobs/e986334e-b8b7-4f6a-adc9-8baf98aeb3b3.json', 'utf8'));
console.log('requestPayload:', JSON.stringify(job.requestPayload));

const videoObj = job.data && job.data.videoObject;
if (videoObj && videoObj.slides) {
  console.log('Total slides in videoObject:', videoObj.slides.length);
  videoObj.slides.forEach((s, i) => {
    console.log(`\n--- Slide ${i+1}: "${s.heading}" / "${s.subheading}" ---`);
    console.log(`app: ${s.app}, isDiagram: ${s.isDiagram}, isCode: ${s.isCode}, isPPT: ${s.isPPT}`);
    console.log(`visualType: ${s.visualType}`);
    console.log(`hasMermaid: ${!!s.mermaid}`);
    if (s.mermaid) console.log(`mermaid: ${s.mermaid}`);
    console.log(`hasBoard: ${!!s.board}`);
    if (s.board) {
      console.log(`board keys: ${Object.keys(s.board)}`);
      if (s.board.nodes) console.log(`board nodes count: ${s.board.nodes.length}`);
      if (s.board.strokes) console.log(`board strokes count: ${s.board.strokes.length}`);
    }
    if (s.strokes) console.log(`slide.strokes count: ${s.strokes.length}`);
  });
}
