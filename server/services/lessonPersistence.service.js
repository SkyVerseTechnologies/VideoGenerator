const defaultDb = require('./database.service');

let db = defaultDb;

function setDatabaseService(customDb) {
  db = customDb || defaultDb;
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

/**
 * Safely persists a completed video lesson and its generated scene images to PostgreSQL.
 * Non-blocking by design: skips when DATABASE_URL or courseId is absent, and catches DB errors
 * so existing GCS video generation flows never fail due to database availability.
 */
async function persistCompletedVideoJob({
  courseId = null,
  syllabusItemId = null,
  jobId,
  language = 'en',
  slides = [],
  videoGcsUrl = null,
  englishDurations = [],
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

    logger.log(
      `[LessonPersistence] Saved lesson ${lesson.id} (job ${jobId}) and ${savedImagesCount}/${images.length} generated image(s) to PostgreSQL.`
    );

    return {
      persisted: true,
      lessonId: lesson.id,
      savedImagesCount,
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
  isDatabaseConfigured,
  computeDurationSeconds,
  extractGeneratedImages,
  persistCompletedVideoJob,
};