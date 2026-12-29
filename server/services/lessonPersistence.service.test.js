const test = require('node:test');
const assert = require('node:assert/strict');
const persistence = require('./lessonPersistence.service');

const silentLogger = { log: () => {}, warn: () => {} };

test('skips gracefully when DATABASE_URL is not configured', async () => {
  const prevUrl = process.env.DATABASE_URL;
  delete process.env.DATABASE_URL;

  try {
    const res = await persistence.persistCompletedVideoJob({
      courseId: 'course-1',
      jobId: 'job-1',
      slides: [],
      logger: silentLogger,
    });
    assert.deepEqual(res, { persisted: false, reason: 'database_not_configured' });
  } finally {
    if (prevUrl !== undefined) process.env.DATABASE_URL = prevUrl;
  }
});

test('skips gracefully when courseId is not provided', async () => {
  const prevUrl = process.env.DATABASE_URL;
  process.env.DATABASE_URL = 'postgresql://mock/test';

  try {
    const res = await persistence.persistCompletedVideoJob({
      jobId: 'job-2',
      slides: [],
      logger: silentLogger,
    });
    assert.deepEqual(res, { persisted: false, reason: 'missing_course_id' });
  } finally {
    if (prevUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = prevUrl;
  }
});

test('saves completed lesson, generated scene images, and RAG chunks with resolved lessonOrder', async () => {
  const prevUrl = process.env.DATABASE_URL;
  process.env.DATABASE_URL = 'postgresql://mock/test';

  const savedLessons = [];
  const savedImages = [];
  const savedChunks = [];

  persistence.setDatabaseService({
    saveCompletedLesson: async (payload) => {
      savedLessons.push(payload);
      return { id: 'lesson-uuid-1', job_id: payload.jobId };
    },
    saveGeneratedImage: async (payload) => {
      savedImages.push(payload);
      return { id: 'img-uuid-1' };
    },
    getCourseSyllabus: async () => [
      { id: 'syl-1', sequence_order: 2, topic_title: 'Binary Search' },
    ],
    saveRagChunk: async (payload) => {
      savedChunks.push(payload);
      return { id: `chunk-${savedChunks.length}`, course_id: payload.courseId, lesson_order: payload.lessonOrder };
    },
  });

  try {
    const res = await persistence.persistCompletedVideoJob({
      courseId: 'course-1',
      syllabusItemId: 'syl-1',
      jobId: 'job-3',
      videoGcsUrl: 'https://storage.googleapis.com/bucket/videos/job-3/english.mp4',
      englishDurations: [10.4, 15.2, 4.7],
      slides: [
        {
          heading: 'Intro',
          narration: 'Welcome to binary search.',
          imageUrl: 'https://storage.googleapis.com/bucket/videos/job-3/images/scene_0.jpg',
          realWorldVisual: { imagePrompt: 'Classroom whiteboard diagram' },
        },
        {
          heading: 'No image slide',
          narration: 'Key complexity takeaway.',
        },
      ],
      logger: silentLogger,
    });

    assert.deepEqual(res, {
      persisted: true,
      lessonId: 'lesson-uuid-1',
      savedImagesCount: 1,
      savedRagChunksCount: 2,
    });
    assert.equal(savedLessons.length, 1);
    assert.equal(savedLessons[0].durationSeconds, 30);
    assert.equal(savedLessons[0].syllabusItemId, 'syl-1');
    assert.equal(savedImages.length, 1);
    assert.equal(savedImages[0].lessonId, 'lesson-uuid-1');
    assert.equal(savedImages[0].sceneId, 'scene_1');
    assert.equal(savedImages[0].prompt, 'Classroom whiteboard diagram');
    assert.equal(savedChunks.length, 2);
    assert.equal(savedChunks[0].lessonId, 'lesson-uuid-1');
    assert.equal(savedChunks[0].lessonOrder, 2);
    assert.equal(savedChunks[0].embedding, null);
  } finally {
    persistence.setDatabaseService(null);
    if (prevUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = prevUrl;
  }
});

test('catches RAG ingestion errors without failing lesson persistence', async () => {
  const prevUrl = process.env.DATABASE_URL;
  process.env.DATABASE_URL = 'postgresql://mock/test';

  persistence.setDatabaseService({
    saveCompletedLesson: async (payload) => ({ id: 'lesson-uuid-2', job_id: payload.jobId }),
    saveGeneratedImage: async () => ({ id: 'img-uuid-2' }),
  });
  persistence.setRagIngestionService({
    ingestLessonChunks: async () => {
      throw new Error('chunk write failed');
    },
  });

  try {
    const res = await persistence.persistCompletedVideoJob({
      courseId: 'course-1',
      jobId: 'job-rag-err',
      slides: [{ heading: 'Slide 1', narration: 'Hello' }],
      logger: silentLogger,
    });

    assert.deepEqual(res, {
      persisted: true,
      lessonId: 'lesson-uuid-2',
      savedImagesCount: 0,
      savedRagChunksCount: 0,
    });
  } finally {
    persistence.setRagIngestionService(null);
    persistence.setDatabaseService(null);
    if (prevUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = prevUrl;
  }
});

test('skips RAG ingestion when autoIngestRag is false', async () => {
  const prevUrl = process.env.DATABASE_URL;
  process.env.DATABASE_URL = 'postgresql://mock/test';

  let ragCalled = false;
  persistence.setDatabaseService({
    saveCompletedLesson: async (payload) => ({ id: 'lesson-uuid-3', job_id: payload.jobId }),
    saveGeneratedImage: async () => ({ id: 'img-uuid-3' }),
  });
  persistence.setRagIngestionService({
    ingestLessonChunks: async () => {
      ragCalled = true;
      return { savedCount: 1 };
    },
  });

  try {
    const res = await persistence.persistCompletedVideoJob({
      courseId: 'course-1',
      jobId: 'job-no-rag',
      slides: [{ heading: 'Slide 1', narration: 'Hello' }],
      autoIngestRag: false,
      logger: silentLogger,
    });

    assert.equal(ragCalled, false);
    assert.equal(res.persisted, true);
    assert.equal(res.savedRagChunksCount, 0);
  } finally {
    persistence.setRagIngestionService(null);
    persistence.setDatabaseService(null);
    if (prevUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = prevUrl;
  }
});

test('catches DB errors without throwing so video jobs stay green', async () => {
  const prevUrl = process.env.DATABASE_URL;
  process.env.DATABASE_URL = 'postgresql://mock/test';

  persistence.setDatabaseService({
    saveCompletedLesson: async () => {
      throw new Error('connection timeout');
    },
  });

  try {
    const res = await persistence.persistCompletedVideoJob({
      courseId: 'course-1',
      jobId: 'job-4',
      slides: [],
      logger: silentLogger,
    });

    assert.equal(res.persisted, false);
    assert.equal(res.reason, 'db_error');
    assert.match(res.error, /connection timeout/);
  } finally {
    persistence.setDatabaseService(null);
    if (prevUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = prevUrl;
  }
});