const test = require('node:test');
const assert = require('node:assert/strict');
const db = require('./database.service');

test('getNextTopic handles gaps using sequence_order > currentOrder', async () => {
  const calls = [];
  db.setPool({
    query: async (sql, params) => {
      calls.push({ sql, params });
      return { rows: [{ topic_title: 'Object-Oriented Programming (OOPs)', sequence_order: 6 }] };
    },
  });

  const next = await db.getNextTopic('course-uuid-1', 4);
  assert.equal(next.topic_title, 'Object-Oriented Programming (OOPs)');
  assert.equal(next.sequence_order, 6);
  assert.match(calls[0].sql, /sequence_order\s*>\s*\$2/);
  assert.match(calls[0].sql, /ORDER BY sequence_order ASC/);
  assert.deepEqual(calls[0].params, ['course-uuid-1', 4]);
});

test('saveCompletedLesson wraps insert and syllabus update in a transaction', async () => {
  const queries = [];
  let released = false;
  db.setPool({
    connect: async () => ({
      query: async (sql, params) => {
        queries.push({ sql, params });
        if (/INSERT INTO lessons/.test(sql)) {
          return { rows: [{ id: 'lesson-1', job_id: 'job-123' }] };
        }
        return { rows: [] };
      },
      release: () => {
        released = true;
      },
    }),
  });

  const lesson = await db.saveCompletedLesson({
    courseId: 'course-1',
    syllabusItemId: 'syl-1',
    jobId: 'job-123',
    scriptJson: [{ heading: 'Loops' }],
    videoGcsUrl: 'gs://bucket/video.mp4',
  });

  assert.equal(lesson.job_id, 'job-123');
  assert.equal(queries.length, 4);
  assert.equal(queries[0].sql, 'BEGIN');
  assert.match(queries[1].sql, /INSERT INTO lessons/);
  assert.match(queries[2].sql, /UPDATE syllabus_items/);
  assert.equal(queries[3].sql, 'COMMIT');
  assert.equal(released, true);
});

test('saveCompletedLesson rolls back and releases client if syllabus update fails', async () => {
  const queries = [];
  let released = false;
  db.setPool({
    connect: async () => ({
      query: async (sql) => {
        queries.push(sql);
        if (/UPDATE syllabus_items/.test(sql)) {
          throw new Error('simulated update failure');
        }
        return { rows: [{ id: 'lesson-1', job_id: 'job-123' }] };
      },
      release: () => {
        released = true;
      },
    }),
  });

  await assert.rejects(
    () =>
      db.saveCompletedLesson({
        courseId: 'course-1',
        syllabusItemId: 'syl-1',
        jobId: 'job-123',
        scriptJson: [{ heading: 'Loops' }],
        videoGcsUrl: 'gs://bucket/video.mp4',
      }),
    /simulated update failure/
  );

  assert.equal(queries[0], 'BEGIN');
  assert.equal(queries[queries.length - 1], 'ROLLBACK');
  assert.equal(released, true);
});

test('upsertLearningHistory prevents downgrading completed status', async () => {
  const calls = [];
  db.setPool({
    query: async (sql, params) => {
      calls.push({ sql, params });
      return { rows: [{ status: 'completed', watch_progress_percent: 100 }] };
    },
  });

  const row = await db.upsertLearningHistory({
    studentId: 'stu-1',
    courseId: 'course-1',
    lessonId: 'lesson-1',
    status: 'started',
    progressPercent: 20,
  });

  assert.equal(row.status, 'completed');
  assert.match(calls[0].sql, /student_learning_history\.status = 'completed'/);
  assert.match(calls[0].sql, /GREATEST\(/);
});

test('saveRagChunk allows null embedding and rejects empty array', async () => {
  const calls = [];
  db.setPool({
    query: async (sql, params) => {
      calls.push({ sql, params });
      return { rows: [{ id: 'chunk-1', course_id: 'course-1', lesson_order: null }] };
    },
  });

  const saved = await db.saveRagChunk({
    courseId: 'course-1',
    content: 'Course overview notes',
    embedding: null,
  });
  assert.equal(saved.id, 'chunk-1');
  assert.equal(calls[0].params[6], null);

  await assert.rejects(
    () =>
      db.saveRagChunk({
        courseId: 'course-1',
        content: 'Bad chunk',
        embedding: [],
      }),
    /non-empty array/
  );
});

test('searchRagChunks filters null embeddings and handles unordered docs flag', async () => {
  const calls = [];
  db.setPool({
    query: async (sql, params) => {
      calls.push({ sql, params });
      return { rows: [{ id: 'chunk-1', similarity: 0.91 }] };
    },
  });

  const results = await db.searchRagChunks({
    courseId: 'course-1',
    queryEmbedding: [0.1, 0.2, 0.3],
    maxLessonOrder: 2,
    includeUnorderedDocs: true,
    limit: 5,
  });

  assert.equal(results.length, 1);
  assert.match(calls[0].sql, /embedding IS NOT NULL/);
  assert.match(calls[0].sql, /lesson_order IS NULL/);
  assert.deepEqual(calls[0].params, ['course-1', '[0.1,0.2,0.3]', 2, true, 5]);

  await assert.rejects(
    () =>
      db.searchRagChunks({
        courseId: 'course-1',
        queryEmbedding: [],
      }),
    /non-empty array/
  );
});