const fs = require('fs');

const job = JSON.parse(fs.readFileSync('server/output/jobs/e986334e-b8b7-4f6a-adc9-8baf98aeb3b3.json', 'utf8'));
const slides = JSON.parse(job.requestPayload.text);

let t = 0;
slides.forEach((s, i) => {
  console.log(`Slide ${i+1}: start=${t}s, dur=${s.estimatedDurationSeconds}s, app=${s.app}`);
  t += s.estimatedDurationSeconds || 15;
});
