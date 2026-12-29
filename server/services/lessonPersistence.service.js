const defaultDb = require('./database.service');
const defaultRagIngestion = require('./ragIngestion.service');

let db = defaultDb;
let ragIngestion = defaultRagIngestion;

function setDatabaseService(customDb) {
  db = customDb || defaultDb;
  if (typeof defaultRagIngestion.setDatabaseService === 'function') {
    defaultRagIngestion.setDatabaseService(customDb);
  }
}

function setRagIngestionService(customRag) {
  ragIngestion = customRag || defaultRagIngestion;
}

function isDatabaseConfigured() {
  return Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.trim());
}

function computeDurationSeconds(durations) {
  if (!Array.isArray(durations) || durations.length === 0) {
    return null;
  }
  const total = durations.reduce((sum, val) => {
    const num = Number(val);
    return Number.isFinite(num) && num > 0 ? sum + num : sum;
  }, 0);
  return total > 0 ? Math.round(total) : null;
}

function extractGeneratedImages(slides = [], defaultModel = null) {
  const modelFallback = defaultModel || process.env.GEMINI_IMAGE_MODEL || 'gemini-3.1-flash-image';
  const images = [];

  for (let i = 0; i < slides.length; i += 1) {
    const slide = slides[i];
    if (!slide) continue;

    const gcsUrl = slide.imageUrl || slide.imageObject;
    if (!gcsUrl) continue;

    const prompt =
      (slide.realWorldVisual && slide.realWorldVisual.imagePrompt) ||
      slide.imagePrompt ||
      slide.heading ||
      `Scene ${i + 1} visual`;

    images.push({
      sceneId: String(slide.sceneId || slide.id || `scene_${i + 1}`),
      prompt,
      gcsUrl,
      modelUsed: slide.imageModelUsed || modelFallback,
    });
  }

  return images;
}

async function resolveLessonOrder({ courseId, syllabusItemId, lessonOrder, logger }) {
  if (Number.isInteger(lessonOrder)) {
    return lessonOrder;
  }
  if (!syllabusItemId || typeof db.getCourseSyllabus !== 'function') {
    return null;
  }
  try {
    const syllabusItems = await db.getCourseSyllabus(courseId);
    const match = Array.isArray(syllabusItems)
      ? syllabusItems.find((item) => item && String(item.id) === String(syllabusItemId))
      : null;
    return match && Number.isInteger(match.sequence_order) ? match.sequence_order : null;
  } catch (err) {
    logger.warn(`[LessonPersistence] Could not resolve lessonOrder for syllabusItem ${syllabusItemId}: ${err.message}`);
    return null;
  }
}

/**
 * Safely persists a completed video lesson, its generated scene images, and its RAG chunks to PostgreSQL.
 * Non-blocking by design: skips when DATABASE_URL or courseId is absent, and catches DB/RAG errors
 * so existing GCS video generation flows never fail due to database availability.
 */
async function persistCompletedVideoJob({
  courseId = null,
  syllabusItemId = null,
  lessonOrder = null,
  jobId,
  language = 'en',
  slides = [],
  videoGcsUrl = null,
  englishDurations = [],
  autoIngestRag = true,
  embedFn = null,
  logger = console,
}) {
  if (!isDatabaseConfigured()) {
    return { persisted: false, reason: 'database_not_configured' };
  }

  if (!courseId) {
    return { persisted: false, reason: 'missing_course_id' };
  }

  if (!jobId) {
    return { persisted: false, reason: 'missing_job_id' };
  }

  try {
    const durationSeconds = computeDurationSeconds(englishDurations);

    const lesson = await db.saveCompletedLesson({
      courseId,
      syllabusItemId: syllabusItemId || null,
      jobId,
      language,
      scriptJson: slides,
      videoGcsUrl,
      durationSeconds,
    });

    const images = extractGeneratedImages(slides);
    let savedImagesCount = 0;

    for (const img of images) {
      try {
        await db.saveGeneratedImage({
          lessonId: lesson.id,
          sceneId: img.sceneId,
          prompt: img.prompt,
          gcsUrl: img.gcsUrl,
          modelUsed: img.modelUsed,
        });
        savedImagesCount += 1;
      } catch (imgErr) {
        logger.warn(`[LessonPersistence] Failed to save image (${img.sceneId}) for job ${jobId}:`, imgErr.message);
      }
    }

    let savedRagChunksCount = 0;
    if (autoIngestRag && Array.isArray(slides) && slides.length > 0 && typeof ragIngestion.ingestLessonChunks === 'function') {
      try {
        const resolvedOrder = await resolveLessonOrder({
          courseId,
          syllabusItemId,
          lessonOrder,
          logger,
        });

        const ragResult = await ragIngestion.ingestLessonChunks({
          courseId,
          lessonId: lesson.id,
          lessonOrder: resolvedOrder,
          input: { id: jobId, slides },
          sourceName: `job:${jobId}`,
          embedFn,
          logger,
        });
        savedRagChunksCount = ragResult.savedCount || 0;
      } catch (ragErr) {
        logger.warn(`[LessonPersistence] Failed to ingest RAG chunks for job ${jobId}: ${ragErr.message}`);
      }
    }

    logger.log(
      `[LessonPersistence] Saved lesson ${lesson.id} (job ${jobId}), ${savedImagesCount}/${images.length} image(s), and ${savedRagChunksCount} RAG chunk(s) to PostgreSQL.`
    );

    return {
      persisted: true,
      lessonId: lesson.id,
      savedImagesCount,
      savedRagChunksCount,
    };
  } catch (err) {
    logger.warn(`[LessonPersistence] Skipping DB persistence for job ${jobId}: ${err.message}`);
    return {
      persisted: false,
      reason: 'db_error',
      error: err.message,
    };
  }
}

module.exports = {
  setDatabaseService,
  setRagIngestionService,
  isDatabaseConfigured,
  computeDurationSeconds,
  extractGeneratedImages,
  persistCompletedVideoJob,
};