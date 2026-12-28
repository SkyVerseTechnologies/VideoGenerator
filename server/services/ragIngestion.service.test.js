const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const rag = require('./ragIngestion.service');

const silentLogger = { log: () => {}, warn: () => {} };

test('parses real Tamil/English single-slide mock-concept.json cleanly', () => {
  const filePath = path.join(__dirname, '..', 'scripts', 'mock', 'mock-concept.json');
  const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));

  const result = rag.buildLessonChunks({
    courseId: 'course-1',
    lessonId: 'lesson-1',
    lessonOrder: 1,
    input: data,
    sourceName: 'mock-concept.json',
  });

  assert.equal(result.shape, 'single-slide');
  assert.equal(result.slideCount, 1);
  assert.equal(result.skippedSlides.length, 0);
  assert.equal(result.chunks.length, 1);

  const chunk = result.chunks[0];
  assert.equal(chunk.courseId, 'course-1');
  assert.equal(chunk.lessonId, 'lesson-1');
  assert.equal(chunk.documentId, null);
  assert.equal(chunk.lessonOrder, 1);
  assert.match(chunk.content, /Data Structures/);
  assert.match(chunk.content, /Board Concepts:/);
  assert.equal(chunk.metadata.sourceName, 'mock-concept.json');
  assert.equal(chunk.metadata.hasBoard, true);
  assert.equal(chunk.metadata.slideNumber, 1);
});

test('handles metadata.json shape, board edges, code slides, and skips pure silence pauses', () => {
  const metadata = {
    id: 'job-abc-123',
    slides: [
      {
        heading: 'Pause',
        sceneType: 'silence_pause',
        isSilencePause: true,
        pauseDuration: 15,
      },
      {
        heading: 'Binary Search',
        isCode: true,
        fileName: 'search.py',
        code: 'def binary_search(arr, target):\n    return -1',
        codeOutput: '-1',
        board: {
          heading: 'Flow',
          nodes: [
            { id: 'n1', label: 'Start' },
            { id: 'n2', label: 'Compare Mid' },
          ],
          edges: [
            { from: 'n1', to: 'n2', label: 'next' },
          ],
        },
        realWorldConnection: {
          title: 'Dictionary Lookup',
          description: 'Splitting a physical dictionary in half each step',
        },
        realWorldVisual: {
          enabled: false,
          imagePrompt: 'Should be ignored when generation failed',
        },
      },
    ],
  };

  const result = rag.buildLessonChunks({
    courseId: 'course-2',
    lessonOrder: 3,
    input: metadata,
  });

  assert.equal(result.shape, 'metadata');
  assert.equal(result.jobId, 'job-abc-123');
  assert.equal(result.slideCount, 2);
  assert.deepEqual(result.skippedSlides, [{ slideIndex: 0, reason: 'silence_pause' }]);
  assert.equal(result.chunks.length, 1);

  const chunk = result.chunks[0];
  assert.equal(chunk.metadata.jobId, 'job-abc-123');
  assert.equal(chunk.metadata.slideNumber, 2);
  assert.equal(chunk.metadata.isCode, true);
  assert.match(chunk.content, /Code \(search\.py\):/);
  assert.match(chunk.content, /Start -> Compare Mid \(next\)/);
  assert.match(chunk.content, /Dictionary Lookup/);
  assert.doesNotMatch(chunk.content, /Should be ignored/);
});

test('splitTextIntoChunks respects maxChars, overlap, and terminates safely', () => {
  const paragraph = 'Databases persist structured course state across sessions. '.repeat(12).trim();
  const chunks = rag.splitTextIntoChunks(paragraph, { maxChars: 140, overlapChars: 30 });

  assert.ok(chunks.length > 3);
  for (const chunk of chunks) {
    assert.ok(chunk.length > 0 && chunk.length <= 140);
  }
  // Single unbroken token longer than maxChars should also split without hanging
  const unbroken = 'A'.repeat(250);
  const hardSplit = rag.splitTextIntoChunks(unbroken, { maxChars: 100, overlapChars: 10 });
  assert.ok(hardSplit.length >= 3);
  assert.ok(hardSplit.every((c) => c.length <= 100));
});

test('buildDocumentChunks keeps lessonOrder null so unordered docs remain searchable', () => {
  const result = rag.buildDocumentChunks({
    courseId: 'course-3',
    documentId: 'doc-9',
    title: 'Unit 1 Notes',
    docType: 'pdf',
    text: 'First paragraph of notes.\n\nSecond paragraph of notes.',
  });

  assert.equal(result.chunkCount, 1);
  assert.equal(result.chunks[0].lessonOrder, null);
  assert.equal(result.chunks[0].documentId, 'doc-9');
  assert.equal(result.chunks[0].metadata.source, 'teaching_document');
});

test('ingestLessonChunks skips DB writes when dryRun=true or DATABASE_URL is missing', async () => {
  const prevUrl = process.env.DATABASE_URL;
  delete process.env.DATABASE_URL;

  try {
    const dryRes = await rag.ingestLessonChunks({
      courseId: 'course-1',
      input: { heading: 'Intro', narration: 'Welcome' },
      dryRun: true,
      logger: silentLogger,
    });
    assert.equal(dryRes.dryRun, true);
    assert.equal(dryRes.ingested, false);
    assert.equal(dryRes.preparedCount, 1);

    const noDbRes = await rag.ingestLessonChunks({
      courseId: 'course-1',
      input: { heading: 'Intro', narration: 'Welcome' },
      logger: silentLogger,
    });
    assert.equal(noDbRes.ingested, false);
    assert.equal(noDbRes.reason, 'database_not_configured');
  } finally {
    if (prevUrl !== undefined) process.env.DATABASE_URL = prevUrl;
  }
});

test('ingestLessonChunks saves embeddings via embedFn and falls back to null on invalid vector', async () => {
  const prevUrl = process.env.DATABASE_URL;
  process.env.DATABASE_URL = 'postgresql://mock/test';

  const savedCalls = [];
  rag.setDatabaseService({
    saveRagChunk: async (payload) => {
      savedCalls.push(payload);
      return { id: `chunk-${savedCalls.length}`, course_id: payload.courseId, lesson_order: payload.lessonOrder };
    },
  });

  try {
    const res = await rag.ingestLessonChunks({
      courseId: 'course-1',
      lessonId: 'lesson-1',
      lessonOrder: 2,
      input: [
        { heading: 'Slide One', narration: 'First slide content' },
        { heading: 'Slide Two', narration: 'Second slide content' },
      ],
      embedFn: async (text) => (text.includes('First') ? [0.1, 0.2, 0.3] : []),
      logger: silentLogger,
    });

    assert.equal(res.ingested, true);
    assert.equal(res.savedCount, 2);
    assert.equal(res.failedCount, 0);
    assert.deepEqual(savedCalls[0].embedding, [0.1, 0.2, 0.3]);
    assert.equal(savedCalls[1].embedding, null);
  } finally {
    rag.setDatabaseService(null);
    if (prevUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = prevUrl;
  }
});