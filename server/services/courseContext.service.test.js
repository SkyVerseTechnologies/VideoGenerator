const test = require('node:test');
const assert = require('node:assert/strict');
const courseContext = require('./courseContext.service');

const silentLogger = { log: () => {}, warn: () => {} };

test('formatCourseContext returns empty prompt when all inputs are empty', () => {
  const res = courseContext.formatCourseContext({});
  assert.equal(res.promptText, '');
  assert.equal(res.stats.charCount, 0);
  assert.equal(res.stats.includedChunkCount, 0);
});

test('formatCourseContext renders previous topics, RAG excerpts, and upcoming boundary', () => {
  const res = courseContext.formatCourseContext({
    currentTopic: 'Binary Search Trees',
    previousTopics: [
      {
        sequence_order: 1,
        topic_title: 'Arrays and Lists',
        subtopic_checklist: ['Memory layout', 'Indexing'],
      },
      {
        sequence_order: 2,
        topic_title: 'Binary Search',
        subtopic_checklist: [{ title: 'Midpoint calculation' }, { title: 'O(log n) analysis' }],
      },
    ],
    nextTopic: {
      sequence_order: 4,
      topic_title: 'Balanced AVL Trees',
    },
    ragChunks: [
      {
        lesson_order: 2,
        similarity: 0.91,
        content: 'Binary search halves the sorted array at every iteration.',
        metadata: { heading: 'Binary Search Intuition' },
      },
      {
        lesson_order: null,
        similarity: 0.84,
        content: 'Reference sheet: Big-O complexity table for common lookups.',
        metadata: { source: 'teaching_document', title: 'Complexity Cheat Sheet' },
      },
    ],
  });

  assert.match(res.promptText, /Current Lesson Focus: Binary Search Trees/);
  assert.match(res.promptText, /Lesson 1: Arrays and Lists \(covered: Memory layout, Indexing\)/);
  assert.match(res.promptText, /Lesson 2: Binary Search \(covered: Midpoint calculation, O\(log n\) analysis\)/);
  assert.match(res.promptText, /Lesson 2 - Binary Search Intuition \| relevance 91%/);
  assert.match(res.promptText, /Reference Doc - Complexity Cheat Sheet \| relevance 84%/);
  assert.match(res.promptText, /DO NOT teach ahead/);
  assert.match(res.promptText, /Lesson 4: Balanced AVL Trees/);
  assert.equal(res.stats.previousTopicCount, 2);
  assert.equal(res.stats.hasNextTopic, true);
  assert.equal(res.stats.includedChunkCount, 2);
  assert.equal(res.stats.skippedChunkCount, 0);
  assert.equal(res.stats.truncated, false);
});

test('formatCourseContext enforces maxChars budget by clipping or skipping excess chunks', () => {
  const longText = 'Detailed explanation of prior concepts. '.repeat(25).trim();
  const res = courseContext.formatCourseContext({
    previousTopics: [{ sequence_order: 1, topic_title: 'Intro' }],
    nextTopic: { sequence_order: 3, topic_title: 'Graphs' },
    ragChunks: [
      { lesson_order: 1, content: longText, metadata: { heading: 'Chunk 1' } },
      { lesson_order: 1, content: longText, metadata: { heading: 'Chunk 2' } },
      { lesson_order: 1, content: longText, metadata: { heading: 'Chunk 3' } },
    ],
    maxChars: 650,
  });

  assert.ok(res.promptText.length <= 650);
  assert.equal(res.stats.truncated, true);
  assert.ok(res.stats.skippedChunkCount >= 1);
  // Upcoming topic boundary should still be preserved
  assert.match(res.promptText, /Lesson 3: Graphs/);
});

test('buildCourseContext skips gracefully when DATABASE_URL or courseId is missing', async () => {
  const prevUrl = process.env.DATABASE_URL;
  delete process.env.DATABASE_URL;

  try {
    const noDb = await courseContext.buildCourseContext({
      courseId: 'course-1',
      currentOrder: 2,
      logger: silentLogger,
    });
    assert.equal(noDb.available, false);
    assert.equal(noDb.reason, 'database_not_configured');
    assert.equal(noDb.promptText, '');

    process.env.DATABASE_URL = 'postgresql://mock/test';
    const noCourse = await courseContext.buildCourseContext({
      currentOrder: 2,
      logger: silentLogger,
    });
    assert.equal(noCourse.available, false);
    assert.equal(noCourse.reason, 'missing_course_id');
  } finally {
    if (prevUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = prevUrl;
  }
});

test('buildCourseContext caps RAG search at currentOrder - 1 and invokes embedFn', async () => {
  const prevUrl = process.env.DATABASE_URL;
  process.env.DATABASE_URL = 'postgresql://mock/test';

  let capturedSearchArgs = null;
  let embeddedPrompt = null;

  courseContext.setDatabaseService({
    getPreviousTopics: async () => [{ sequence_order: 1, topic_title: 'Basics' }],
    getNextTopic: async () => ({ sequence_order: 4, topic_title: 'Advanced' }),
    searchRagChunks: async (args) => {
      capturedSearchArgs = args;
      return [{ lesson_order: 1, similarity: 0.88, content: 'Prior lesson recap', metadata: { heading: 'Basics' } }];
    },
  });

  try {
    const res = await courseContext.buildCourseContext({
      courseId: 'course-99',
      currentOrder: 3,
      currentTopic: 'Trees',
      embedFn: async (text) => {
        embeddedPrompt = text;
        return [0.2, 0.4, 0.6];
      },
      logger: silentLogger,
    });

    assert.equal(res.available, true);
    assert.equal(embeddedPrompt, 'Trees');
    assert.deepEqual(capturedSearchArgs, {
      courseId: 'course-99',
      queryEmbedding: [0.2, 0.4, 0.6],
      maxLessonOrder: 2,
      includeUnorderedDocs: true,
      limit: 5,
    });
    assert.equal(res.warnings.length, 0);
    assert.match(res.promptText, /Prior lesson recap/);
  } finally {
    courseContext.setDatabaseService(null);
    if (prevUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = prevUrl;
  }
});

test('buildCourseContext stays non-blocking when DB or RAG search fails', async () => {
  const prevUrl = process.env.DATABASE_URL;
  process.env.DATABASE_URL = 'postgresql://mock/test';

  courseContext.setDatabaseService({
    getPreviousTopics: async () => [{ sequence_order: 1, topic_title: 'Variables' }],
    getNextTopic: async () => ({ sequence_order: 3, topic_title: 'Functions' }),
    searchRagChunks: async () => {
      throw new Error('pgvector timeout');
    },
  });

  try {
    const res = await courseContext.buildCourseContext({
      courseId: 'course-1',
      currentOrder: 2,
      queryEmbedding: [0.1, 0.2],
      logger: silentLogger,
    });

    assert.equal(res.available, true);
    assert.equal(res.warnings.length, 1);
    assert.match(res.warnings[0], /rag_search_failed/);
    // Syllabus context should still render cleanly despite RAG error
    assert.match(res.promptText, /Lesson 1: Variables/);
    assert.match(res.promptText, /Lesson 3: Functions/);
  } finally {
    courseContext.setDatabaseService(null);
    if (prevUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = prevUrl;
  }
});