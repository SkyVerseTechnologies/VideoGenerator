const test = require('node:test');
const assert = require('node:assert/strict');
const db = require('./database.service');

test('getNextTopic queries sequence_order + 1 and returns next topic', async () => {
  const calls = [];
  db.setPool({
    query: async (sql, params) => {
      calls.push({ sql, params });
      return { rows: [{ topic_title: 'Object-Oriented Programming (OOPs)', sequence_order: 5 }] };
    },
  });

  const next = await db.getNextTopic('course-uuid-1', 4);
  assert.equal(next.topic_title, 'Object-Oriented Programming (OOPs)');
  assert.deepEqual(calls[0].params, ['course-uuid-1', 4]);
});

test('saveCompletedLesson inserts lesson and marks syllabus item completed', async () => {
  const queries = [];
  db.setPool({
    query: async (sql, params) => {
      queries.push({ sql, params });
      return { rows: [{ id: 'lesson-1', job_id: 'job-123' }] };
    },
  });

  const lesson = await db.saveCompletedLesson({
    courseId: 'course-1',
    syllabusItemId: 'syl-1',
    jobId: 'job-123',
    scriptJson: [{ heading: 'Loops' }],
    videoGcsUrl: 'gs://bucket/video.mp4',
  });

  assert.equal(lesson.job_id, 'job-123');
  assert.equal(queries.length, 2);
  assert.match(queries[1].sql, /UPDATE syllabus_items/);
});