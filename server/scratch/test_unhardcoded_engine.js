const fs = require('fs');

// We simulate the new compileBoardLayout logic with Function payload
const job = require('../output/jobs/3a2a23dc-cc44-4496-b1b7-ccddcd4ac80a.json');
const payload = JSON.parse(job.requestPayload.text);
const funcSlide = payload.find(s => s.board && s.board.nodes);
console.log('Testing with slide heading:', funcSlide.heading, funcSlide.subheading);
console.log('Nodes in payload:', funcSlide.board.nodes.map(n => n.label));
