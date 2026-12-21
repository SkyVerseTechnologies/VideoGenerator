const fs = require('fs');

const jobPath = 'server/output/jobs/e986334e-b8b7-4f6a-adc9-8baf98aeb3b3.json';
const job = JSON.parse(fs.readFileSync(jobPath, 'utf8'));

console.log('Topic:', job.topic);
console.log('Subtopics:', job.subtopics);
console.log('Total slides:', job.slides ? job.slides.length : 0);

if (job.slides) {
  job.slides.forEach((s, i) => {
    console.log(`\n--- Slide ${i+1}: "${s.heading}" / "${s.subheading}" ---`);
    console.log(`app: ${s.app}, isDiagram: ${s.isDiagram}, isCode: ${s.isCode}, isPPT: ${s.isPPT}`);
    console.log(`visualType: ${s.visualType}`);
    console.log(`hasMermaid: ${!!s.mermaid}`);
    if (s.mermaid) console.log(`mermaid: ${s.mermaid}`);
    console.log(`hasBoard: ${!!s.board}`);
    if (s.board) {
      console.log(`board keys: ${Object.keys(s.board)}`);
      if (s.board.nodes) console.log(`board nodes: ${JSON.stringify(s.board.nodes)}`);
      if (s.board.edges) console.log(`board edges: ${JSON.stringify(s.board.edges)}`);
      if (s.board.strokes) console.log(`board strokes count: ${s.board.strokes.length}`);
    }
    if (s.strokes) console.log(`slide.strokes count: ${s.strokes.length}`);
  });
}
