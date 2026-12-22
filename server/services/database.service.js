const { Pool } = require('pg');

let pool = null;

function getPool() {
  if (!pool) {
    if (!process.env.DATABASE_URL) {
      throw new Error('DATABASE_URL is not set in server/.env');
    }
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
    });
  }
  return pool;
}

function setPool(customPool) {
  pool = customPool;
}

async function createCourse({ title, subject, description = '' }) {
  const { rows } = await getPool().query(
    `INSERT INTO courses (title, subject, description)
     VALUES ($1, $2, $3) RETURNING *`,
    [title, subject, description]
  );
  return rows[0];
}

async function getCourseSyllabus(courseId) {
  const { rows } = await getPool().query(
    `SELECT * FROM syllabus_items
     WHERE course_id = $1
     ORDER BY sequence_order ASC`,
    [courseId]
  );
  return rows;
}

async function getPreviousTopics(courseId, currentOrder) {
  const { rows } = await getPool().query(
    `SELECT * FROM syllabus_items
     WHERE course_id = $1 AND sequence_order < $2 AND status = 'completed'
     ORDER BY sequence_order ASC`,
    [courseId, currentOrder]
  );
  return rows;
}

async function getNextTopic(courseId, currentOrder) {
  const { rows } = await getPool().query(
    `SELECT * FROM syllabus_items
     WHERE course_id = $1 AND sequence_order = $2 + 1
     LIMIT 1`,
    [courseId, currentOrder]
  );
  return rows[0] || null;
}

async function saveCompletedLesson({
  courseId,
  syllabusItemId,
  jobId,
  language = 'en',
  scriptJson,
  videoGcsUrl,
  durationSeconds = null,
}) {
  const { rows } = await getPool().query(
    `INSERT INTO lessons (course_id, syllabus_item_id, job_id, language, script_json, video_gcs_url, duration_seconds)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (job_id) DO UPDATE
       SET video_gcs_url = EXCLUDED.video_gcs_url,
           script_json = EXCLUDED.script_json,
           duration_seconds = EXCLUDED.duration_seconds
     RETURNING *`,
    [courseId, syllabusItemId, jobId, language, JSON.stringify(scriptJson), videoGcsUrl, durationSeconds]
  );

  if (syllabusItemId) {
    await getPool().query(
      `UPDATE syllabus_items
       SET status = 'completed', completed_at = NOW()
       WHERE id = $1`,
      [syllabusItemId]
    );
  }
  return rows[0];
}

async function saveGeneratedImage({ lessonId, sceneId, prompt, gcsUrl, modelUsed }) {
  const { rows } = await getPool().query(
    `INSERT INTO generated_images (lesson_id, scene_id, prompt, gcs_url, model_used)
     VALUES ($1, $2, $3, $4, $5) RETURNING *`,
    [lessonId, sceneId, prompt, gcsUrl, modelUsed]
  );
  return rows[0];
}

async function saveTeachingDocument({ courseId, title, docType, gcsUrl, extractedText = '' }) {
  const { rows } = await getPool().query(
    `INSERT INTO teaching_documents (course_id, title, doc_type, gcs_url, extracted_text)
     VALUES ($1, $2, $3, $4, $5) RETURNING *`,
    [courseId, title, docType, gcsUrl, extractedText]
  );
  return rows[0];
}

async function logStudentQuestion({ studentId, courseId, lessonId = null, questionText, answerText = null }) {
  const { rows } = await getPool().query(
    `INSERT INTO student_questions (student_id, course_id, lesson_id, question_text, answer_text)
     VALUES ($1, $2, $3, $4, $5) RETURNING *`,
    [studentId, courseId, lessonId, questionText, answerText]
  );
  return rows[0];
}

async function upsertLearningHistory({ studentId, courseId, lessonId, status = 'started', progressPercent = 0 }) {
  const { rows } = await getPool().query(
    `INSERT INTO student_learning_history (student_id, course_id, lesson_id, status, watch_progress_percent)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (student_id, lesson_id) DO UPDATE
       SET status = EXCLUDED.status,
           watch_progress_percent = GREATEST(student_learning_history.watch_progress_percent, EXCLUDED.watch_progress_percent),
           last_accessed_at = NOW()
     RETURNING *`,
    [studentId, courseId, lessonId, status, progressPercent]
  );
  return rows[0];
}

async function saveRagChunk({ courseId, lessonId = null, documentId = null, lessonOrder = null, content, metadata = {}, embedding = null }) {
  const embeddingLiteral = embedding ? `[${embedding.join(',')}]` : null;
  const { rows } = await getPool().query(
    `INSERT INTO rag_chunks (course_id, lesson_id, document_id, lesson_order, content, metadata, embedding)
     VALUES ($1, $2, $3, $4, $5, $6, $7::vector) RETURNING id, course_id, lesson_order`,
    [courseId, lessonId, documentId, lessonOrder, content, JSON.stringify(metadata), embeddingLiteral]
  );
  return rows[0];
}

async function searchRagChunks({ courseId, queryEmbedding, maxLessonOrder = null, limit = 5 }) {
  const embeddingLiteral = `[${queryEmbedding.join(',')}]`;
  const { rows } = await getPool().query(
    `SELECT id, lesson_id, lesson_order, content, metadata,
            1 - (embedding <=> $2::vector) AS similarity
     FROM rag_chunks
     WHERE course_id = $1
       AND ($3::int IS NULL OR lesson_order <= $3)
     ORDER BY embedding <=> $2::vector ASC
     LIMIT $4`,
    [courseId, embeddingLiteral, maxLessonOrder, limit]
  );
  return rows;
}

module.exports = {
  getPool,
  setPool,
  createCourse,
  getCourseSyllabus,
  getPreviousTopics,
  getNextTopic,
  saveCompletedLesson,
  saveGeneratedImage,
  saveTeachingDocument,
  logStudentQuestion,
  upsertLearningHistory,
  saveRagChunk,
  searchRagChunks,
};