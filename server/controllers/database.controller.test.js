const test = require('node:test');
const assert = require('node:assert/strict');
const controller = require('./database.controller');

function createMockRes() {
  return {
    statusCode: null,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

const silentLogger = { error: () => {} };

test('returns 503 when DATABASE_URL is not configured', async () => {
  const prevUrl = process.env.DATABASE_URL;
  delete process.env.DATABASE_URL;
  const res = createMockRes();

  try {
    await controller.createCourse({ body: { title: 'DSA', subject: 'CS' } }, res);
    assert.equal(res.statusCode, 503);
    assert.equal(res.body.success, false);
    assert.match(res.body.message, /DATABASE_URL/);
  } finally {
    if (prevUrl !== undefined) process.env.DATABASE_URL = prevUrl;
  }
});

test('createCourse validates required fields and creates a course', async () => {
  const prevUrl = process.env.DATABASE_URL;
  process.env.DATABASE_URL = 'postgresql://mock/test';
  controller.setLogger(silentLogger);

  let captured = null;
  controller.setDatabaseService({
    createCourse: async (payload) => {
      captured = payload;
      return { id: 'course-uuid-1', ...payload };
    },
  });

  try {
    const badRes = createMockRes();
    await controller.createCourse({ body: { title: 'Only Title' } }, badRes);
    assert.equal(badRes.statusCode, 400);

    const okRes = createMockRes();
    await controller.createCourse({ body: { title: 'DSA', subject: 'CS', description: 'Intro' } }, okRes);
    assert.equal(okRes.statusCode, 201);
    assert.equal(okRes.body.data.id, 'course-uuid-1');
    assert.deepEqual(captured, { title: 'DSA', subject: 'CS', description: 'Intro' });
  } finally {
    controller.setDatabaseService(null);
    controller.setLogger(null);
    if (prevUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = prevUrl;
  }
});

test('getNextTopic validates integer currentOrder and returns next syllabus item', async () => {
  const prevUrl = process.env.DATABASE_URL;
  process.env.DATABASE_URL = 'postgresql://mock/test';
  controller.setLogger(silentLogger);

  controller.setDatabaseService({
    getNextTopic: async (courseId, currentOrder) => ({
      id: 'syl-3',
      course_id: courseId,
      sequence_order: currentOrder + 2,
    }),
  });

  try {
    const badRes = createMockRes();
    await controller.getNextTopic({ params: { courseId: 'c1' }, query: { currentOrder: 'abc' } }, badRes);
    assert.equal(badRes.statusCode, 400);

    const okRes = createMockRes();
    await controller.getNextTopic({ params: { courseId: 'c1' }, query: { currentOrder: '1' } }, okRes);
    assert.equal(okRes.statusCode, 200);
    assert.equal(okRes.body.data.sequence_order, 3);
  } finally {
    controller.setDatabaseService(null);
    controller.setLogger(null);
    if (prevUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = prevUrl;
  }
});

test('upsertLearningHistory validates status and progress bounds', async () => {
  const prevUrl = process.env.DATABASE_URL;
  process.env.DATABASE_URL = 'postgresql://mock/test';
  controller.setLogger(silentLogger);

  controller.setDatabaseService({
    upsertLearningHistory: async (payload) => ({ id: 'hist-1', ...payload }),
  });

  try {
    const badStatus = createMockRes();
    await controller.upsertLearningHistory(
      { body: { studentId: 's1', courseId: 'c1', lessonId: 'l1', status: 'paused', progressPercent: 50 } },
      badStatus
    );
    assert.equal(badStatus.statusCode, 400);

    const badProgress = createMockRes();
    await controller.upsertLearningHistory(
      { body: { studentId: 's1', courseId: 'c1', lessonId: 'l1', status: 'started', progressPercent: 150 } },
      badProgress
    );
    assert.equal(badProgress.statusCode, 400);

    const okRes = createMockRes();
    await controller.upsertLearningHistory(
      { body: { studentId: 's1', courseId: 'c1', lessonId: 'l1', status: 'completed', progressPercent: 100 } },
      okRes
    );
    assert.equal(okRes.statusCode, 200);
    assert.equal(okRes.body.data.status, 'completed');
  } finally {
    controller.setDatabaseService(null);
    controller.setLogger(null);
    if (prevUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = prevUrl;
  }
});

test('searchRagChunks validates queryEmbedding and forwards filters', async () => {
  const prevUrl = process.env.DATABASE_URL;
  process.env.DATABASE_URL = 'postgresql://mock/test';
  controller.setLogger(silentLogger);

  let captured = null;
  controller.setDatabaseService({
    searchRagChunks: async (payload) => {
      captured = payload;
      return [{ id: 'chunk-1', similarity: 0.94 }];
    },
  });

  try {
    const badRes = createMockRes();
    await controller.searchRagChunks({ body: { courseId: 'c1', queryEmbedding: [] } }, badRes);
    assert.equal(badRes.statusCode, 400);

    const okRes = createMockRes();
    await controller.searchRagChunks(
      {
        body: {
          courseId: 'c1',
          queryEmbedding: [0.1, 0.2, 0.3],
          maxLessonOrder: 2,
          includeUnorderedDocs: false,
          limit: 3,
        },
      },
      okRes
    );
    assert.equal(okRes.statusCode, 200);
    assert.equal(okRes.body.data.length, 1);
    assert.deepEqual(captured, {
      courseId: 'c1',
      queryEmbedding: [0.1, 0.2, 0.3],
      maxLessonOrder: 2,
      includeUnorderedDocs: false,
      limit: 3,
    });
  } finally {
    controller.setDatabaseService(null);
    controller.setLogger(null);
    if (prevUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = prevUrl;
  }
});

test('maps PostgreSQL invalid UUID (22P02) to 400 and duplicate (23505) to 409', async () => {
  const prevUrl = process.env.DATABASE_URL;
  process.env.DATABASE_URL = 'postgresql://mock/test';
  controller.setLogger(silentLogger);

  controller.setDatabaseService({
    getCourseSyllabus: async () => {
      const err = new Error('invalid input syntax for type uuid');
      err.code = '22P02';
      throw err;
    },
    createCourse: async () => {
      const err = new Error('duplicate key value violates unique constraint');
      err.code = '23505';
      throw err;
    },
  });

  try {
    const uuidRes = createMockRes();
    await controller.getCourseSyllabus({ params: { courseId: 'not-a-uuid' } }, uuidRes);
    assert.equal(uuidRes.statusCode, 400);

    const dupRes = createMockRes();
    await controller.createCourse({ body: { title: 'DSA', subject: 'CS' } }, dupRes);
    assert.equal(dupRes.statusCode, 409);
  } finally {
    controller.setDatabaseService(null);
    controller.setLogger(null);
    if (prevUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = prevUrl;
  }
});