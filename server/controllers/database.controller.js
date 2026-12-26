const defaultDb = require('../services/database.service');

let db = defaultDb;
let logger = console;

function setDatabaseService(customDb) {
  db = customDb || defaultDb;
}

function setLogger(customLogger) {
  logger = customLogger || console;
}

function isDatabaseConfigured() {
  return Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.trim());
}

function ensureDbConfigured(res) {
  if (!isDatabaseConfigured()) {
    res.status(503).json({
      success: false,
      message: 'Database is not configured (DATABASE_URL is missing)',
    });
    return false;
  }
  return true;
}

function parseStrictInt(value) {
  if (value === undefined || value === null || value === '') {
    return null;
  }
  const num = Number(value);
  return Number.isInteger(num) ? num : NaN;
}

function handleDbError(res, err, context) {
  logger.error(`[DatabaseController] ${context}:`, err.message);

  if (err.code === '22P02') {
    return res.status(400).json({ success: false, message: 'Invalid ID or input syntax' });
  }
  if (err.code === '23505') {
    return res.status(409).json({ success: false, message: 'Record already exists' });
  }
  if (err.code === '23503') {
    return res.status(400).json({ success: false, message: 'Referenced course, syllabus item, lesson, or document does not exist' });
  }
  if (/embedding must/i.test(err.message || '')) {
    return res.status(400).json({ success: false, message: err.message });
  }

  return res.status(500).json({ success: false, message: 'Database operation failed', error: err.message });
}

async function getHealth(req, res) {
  if (!ensureDbConfigured(res)) return;
  try {
    const { rows } = await db.getPool().query('SELECT NOW() AS server_time');
    return res.status(200).json({
      success: true,
      connected: true,
      serverTime: rows[0]?.server_time || null,
    });
  } catch (err) {
    return handleDbError(res, err, 'getHealth');
  }
}

async function createCourse(req, res) {
  if (!ensureDbConfigured(res)) return;
  const { title, subject, description = '' } = req.body || {};

  if (!title || !subject) {
    return res.status(400).json({ success: false, message: 'title and subject are required' });
  }

  try {
    const course = await db.createCourse({ title, subject, description });
    return res.status(201).json({ success: true, data: course });
  } catch (err) {
    return handleDbError(res, err, 'createCourse');
  }
}

async function getCourseSyllabus(req, res) {
  if (!ensureDbConfigured(res)) return;
  const { courseId } = req.params;

  if (!courseId) {
    return res.status(400).json({ success: false, message: 'courseId is required' });
  }

  try {
    const items = await db.getCourseSyllabus(courseId);
    return res.status(200).json({ success: true, data: items });
  } catch (err) {
    return handleDbError(res, err, 'getCourseSyllabus');
  }
}

async function getPreviousTopics(req, res) {
  if (!ensureDbConfigured(res)) return;
  const { courseId } = req.params;
  const currentOrder = parseStrictInt(req.query?.currentOrder);

  if (!courseId || currentOrder === null || Number.isNaN(currentOrder)) {
    return res.status(400).json({ success: false, message: 'courseId and integer query param currentOrder are required' });
  }

  try {
    const topics = await db.getPreviousTopics(courseId, currentOrder);
    return res.status(200).json({ success: true, data: topics });
  } catch (err) {
    return handleDbError(res, err, 'getPreviousTopics');
  }
}

async function getNextTopic(req, res) {
  if (!ensureDbConfigured(res)) return;
  const { courseId } = req.params;
  const currentOrder = parseStrictInt(req.query?.currentOrder);

  if (!courseId || currentOrder === null || Number.isNaN(currentOrder)) {
    return res.status(400).json({ success: false, message: 'courseId and integer query param currentOrder are required' });
  }

  try {
    const nextTopic = await db.getNextTopic(courseId, currentOrder);
    return res.status(200).json({ success: true, data: nextTopic });
  } catch (err) {
    return handleDbError(res, err, 'getNextTopic');
  }
}

async function saveTeachingDocument(req, res) {
  if (!ensureDbConfigured(res)) return;
  const { courseId = null, title, docType, gcsUrl, extractedText = '' } = req.body || {};

  if (!title || !docType || !gcsUrl) {
    return res.status(400).json({ success: false, message: 'title, docType, and gcsUrl are required' });
  }

  try {
    const doc = await db.saveTeachingDocument({ courseId, title, docType, gcsUrl, extractedText });
    return res.status(201).json({ success: true, data: doc });
  } catch (err) {
    return handleDbError(res, err, 'saveTeachingDocument');
  }
}

async function logStudentQuestion(req, res) {
  if (!ensureDbConfigured(res)) return;
  const { studentId, courseId = null, lessonId = null, questionText, answerText = null } = req.body || {};

  if (!studentId || !questionText) {
    return res.status(400).json({ success: false, message: 'studentId and questionText are required' });
  }

  try {
    const record = await db.logStudentQuestion({ studentId, courseId, lessonId, questionText, answerText });
    return res.status(201).json({ success: true, data: record });
  } catch (err) {
    return handleDbError(res, err, 'logStudentQuestion');
  }
}

async function upsertLearningHistory(req, res) {
  if (!ensureDbConfigured(res)) return;
  const {
    studentId,
    courseId,
    lessonId,
    status = 'started',
    progressPercent = 0,
  } = req.body || {};

  if (!studentId || !courseId || !lessonId) {
    return res.status(400).json({ success: false, message: 'studentId, courseId, and lessonId are required' });
  }

  if (!['started', 'completed'].includes(status)) {
    return res.status(400).json({ success: false, message: "status must be 'started' or 'completed'" });
  }

  const parsedProgress = parseStrictInt(progressPercent);
  if (parsedProgress === null || Number.isNaN(parsedProgress) || parsedProgress < 0 || parsedProgress > 100) {
    return res.status(400).json({ success: false, message: 'progressPercent must be an integer between 0 and 100' });
  }

  try {
    const history = await db.upsertLearningHistory({
      studentId,
      courseId,
      lessonId,
      status,
      progressPercent: parsedProgress,
    });
    return res.status(200).json({ success: true, data: history });
  } catch (err) {
    return handleDbError(res, err, 'upsertLearningHistory');
  }
}

async function saveRagChunk(req, res) {
  if (!ensureDbConfigured(res)) return;
  const {
    courseId,
    lessonId = null,
    documentId = null,
    lessonOrder = null,
    content,
    metadata = {},
    embedding = null,
  } = req.body || {};

  if (!courseId || !content) {
    return res.status(400).json({ success: false, message: 'courseId and content are required' });
  }

  const parsedOrder = parseStrictInt(lessonOrder);
  if (Number.isNaN(parsedOrder)) {
    return res.status(400).json({ success: false, message: 'lessonOrder must be an integer or null' });
  }

  try {
    const chunk = await db.saveRagChunk({
      courseId,
      lessonId,
      documentId,
      lessonOrder: parsedOrder,
      content,
      metadata,
      embedding,
    });
    return res.status(201).json({ success: true, data: chunk });
  } catch (err) {
    return handleDbError(res, err, 'saveRagChunk');
  }
}

async function searchRagChunks(req, res) {
  if (!ensureDbConfigured(res)) return;
  const {
    courseId,
    queryEmbedding,
    maxLessonOrder = null,
    includeUnorderedDocs = true,
    limit = 5,
  } = req.body || {};

  if (!courseId || !Array.isArray(queryEmbedding) || queryEmbedding.length === 0) {
    return res.status(400).json({ success: false, message: 'courseId and a non-empty queryEmbedding array are required' });
  }

  const parsedMaxOrder = parseStrictInt(maxLessonOrder);
  if (Number.isNaN(parsedMaxOrder)) {
    return res.status(400).json({ success: false, message: 'maxLessonOrder must be an integer or null' });
  }

  const parsedLimit = parseStrictInt(limit);
  if (parsedLimit === null || Number.isNaN(parsedLimit) || parsedLimit < 1 || parsedLimit > 50) {
    return res.status(400).json({ success: false, message: 'limit must be an integer between 1 and 50' });
  }

  try {
    const chunks = await db.searchRagChunks({
      courseId,
      queryEmbedding,
      maxLessonOrder: parsedMaxOrder,
      includeUnorderedDocs: Boolean(includeUnorderedDocs),
      limit: parsedLimit,
    });
    return res.status(200).json({ success: true, data: chunks });
  } catch (err) {
    return handleDbError(res, err, 'searchRagChunks');
  }
}

module.exports = {
  setDatabaseService,
  setLogger,
  getHealth,
  createCourse,
  getCourseSyllabus,
  getPreviousTopics,
  getNextTopic,
  saveTeachingDocument,
  logStudentQuestion,
  upsertLearningHistory,
  saveRagChunk,
  searchRagChunks,
};