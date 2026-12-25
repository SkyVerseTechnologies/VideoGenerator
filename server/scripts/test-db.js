const path = require('path');
const assert = require('node:assert/strict');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const db = require('../services/database.service');

const EXPECTED_TABLES = [
  'courses',
  'syllabus_items',
  'lessons',
  'generated_images',
  'teaching_documents',
  'student_questions',
  'student_learning_history',
  'rag_chunks',
];

async function getEmbeddingDimension(pool) {
  const { rows } = await pool.query(`
    SELECT format_type(a.atttypid, a.atttypmod) AS col_type
    FROM pg_attribute a
    JOIN pg_class c ON a.attrelid = c.oid
    JOIN pg_namespace n ON c.relnamespace = n.oid
    WHERE c.relname = 'rag_chunks'
      AND a.attname = 'embedding'
      AND n.nspname = current_schema()
      AND a.attnum > 0
      AND NOT a.attisdropped
    LIMIT 1
  `);
  const match = rows[0]?.col_type?.match(/vector\((\d+)\)/i);
  return match ? Number(match[1]) : 768;
}

async function run() {
  if (!process.env.DATABASE_URL) {
    console.error('Missing DATABASE_URL. Create server/.env with DATABASE_URL and DB_SSL=true first.');
    process.exit(1);
  }

  const pool = db.getPool();
  let testCourseId = null;

  try {
    const { rows: pingRows } = await pool.query('SELECT NOW() AS server_time');
    console.log('1. Connected to PostgreSQL/Supabase at:', pingRows[0].server_time);

    const { rows: tableRows } = await pool.query(
      `SELECT table_name
       FROM information_schema.tables
       WHERE table_schema = current_schema()
         AND table_name = ANY($1::text[])`,
      [EXPECTED_TABLES]
    );
    const found = new Set(tableRows.map((r) => r.table_name));
    const missing = EXPECTED_TABLES.filter((t) => !found.has(t));
    if (missing.length > 0) {
      throw new Error(
        `Missing tables: ${missing.join(', ')}. Run server/db/schema.sql in the Supabase SQL Editor first.`
      );
    }
    console.log('2. Verified all 8 tables exist.');

    const course = await db.createCourse({
      title: '__smoke_test_course__',
      subject: 'Computer Science',
      description: 'Temporary smoke test record (auto-deleted)',
    });
    testCourseId = course.id;
    console.log('3. Created test course:', testCourseId);

    const { rows: sylRows } = await pool.query(
      `INSERT INTO syllabus_items (course_id, sequence_order, topic_title)
       VALUES ($1, 1, 'Topic 1'), ($1, 3, 'Topic 3 (gap test)')
       RETURNING *`,
      [testCourseId]
    );
    const firstItem = sylRows.find((r) => r.sequence_order === 1);

    const nextTopic = await db.getNextTopic(testCourseId, 1);
    assert.equal(nextTopic?.sequence_order, 3);
    console.log('4. Verified getNextTopic handles sequence gaps (1 -> 3).');

    const lesson = await db.saveCompletedLesson({
      courseId: testCourseId,
      syllabusItemId: firstItem.id,
      jobId: `smoke-job-${Date.now()}`,
      scriptJson: [{ heading: 'Smoke Test Scene' }],
      videoGcsUrl: 'gs://smoke-test-bucket/test.mp4',
      durationSeconds: 30,
    });
    const prevTopics = await db.getPreviousTopics(testCourseId, 3);
    assert.equal(prevTopics.length, 1);
    assert.equal(prevTopics[0].status, 'completed');
    console.log('5. Verified saveCompletedLesson transaction & syllabus status update.');

    await db.upsertLearningHistory({
      studentId: 'smoke-student',
      courseId: testCourseId,
      lessonId: lesson.id,
      status: 'completed',
      progressPercent: 100,
    });
    const rewatched = await db.upsertLearningHistory({
      studentId: 'smoke-student',
      courseId: testCourseId,
      lessonId: lesson.id,
      status: 'started',
      progressPercent: 25,
    });
    assert.equal(rewatched.status, 'completed');
    assert.equal(rewatched.watch_progress_percent, 100);
    console.log('6. Verified upsertLearningHistory preserves completed status and max progress.');

    const dim = await getEmbeddingDimension(pool);
    const sampleVec = Array.from({ length: dim }, (_, i) => (i === 0 ? 1 : 0));
    await db.saveRagChunk({
      courseId: testCourseId,
      lessonId: lesson.id,
      lessonOrder: 1,
      content: 'Smoke test RAG chunk content',
      metadata: { source: 'smoke-test' },
      embedding: sampleVec,
    });
    const ragHits = await db.searchRagChunks({
      courseId: testCourseId,
      queryEmbedding: sampleVec,
      maxLessonOrder: 1,
      limit: 3,
    });
    assert.equal(ragHits.length, 1);
    console.log(`7. Verified pgvector RAG insert & search (VECTOR(${dim})).`);

    console.log('\nALL LIVE SUPABASE SMOKE CHECKS PASSED.');
  } finally {
    if (testCourseId) {
      await pool.query('DELETE FROM courses WHERE id = $1', [testCourseId]).catch((err) => {
        console.warn('Warning: failed to clean up test course:', err.message);
      });
      console.log('Cleanup: removed temporary smoke-test records.');
    }
    await pool.end();
  }
}

run().catch((err) => {
  console.error('\nSmoke test failed:', err.message);
  process.exit(1);
});