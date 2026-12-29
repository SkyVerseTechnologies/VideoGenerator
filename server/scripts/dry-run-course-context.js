const fs = require('fs');
const path = require('path');
const { buildLessonChunks } = require('../services/ragIngestion.service');
const { formatCourseContext } = require('../services/courseContext.service');

const mockDir = path.join(__dirname, 'mock');
const files = fs
  .readdirSync(mockDir)
  .filter((f) => f.endsWith('.json'))
  .sort();

const previousTopics = [];
const simulatedChunks = [];

for (let i = 0; i < files.length; i += 1) {
  const fileName = files[i];
  const parsed = JSON.parse(fs.readFileSync(path.join(mockDir, fileName), 'utf8'));
  const lessonOrder = i + 1;

  previousTopics.push({
    sequence_order: lessonOrder,
    topic_title: parsed.heading || fileName,
    subtopic_checklist: Array.isArray(parsed.bullets) ? parsed.bullets.slice(0, 2) : [],
  });

  const built = buildLessonChunks({
    courseId: 'preview-course-id',
    lessonId: `preview-lesson-${lessonOrder}`,
    lessonOrder,
    input: parsed,
    sourceName: fileName,
  });

  for (const chunk of built.chunks) {
    simulatedChunks.push({
      ...chunk,
      lesson_order: chunk.lessonOrder,
      similarity: Number((0.95 - i * 0.04).toFixed(2)),
    });
  }
}

const nextTopic = {
  sequence_order: files.length + 2,
  topic_title: 'Distributed Consensus & Raft Protocol',
};

const maxCharsArg = Number(process.argv[2]);
const maxChars = Number.isInteger(maxCharsArg) && maxCharsArg > 200 ? maxCharsArg : 2200;

const formatted = formatCourseContext({
  currentTopic: 'Event-Driven Systems & Graph Indexing',
  previousTopics,
  nextTopic,
  ragChunks: simulatedChunks,
  maxChars,
});

console.log('[DRY-RUN] Course Context Preview (offline using server/scripts/mock/*.json)\n');
console.log(formatted.promptText);
console.log('\n[DRY-RUN] Stats:', JSON.stringify(formatted.stats, null, 2));