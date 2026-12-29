const defaultDb = require('./database.service');

let db = defaultDb;

const DEFAULT_MAX_CHARS = 3500;
const DEFAULT_RAG_LIMIT = 5;

function setDatabaseService(customDb) {
  db = customDb || defaultDb;
}

function isDatabaseConfigured() {
  return Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.trim());
}

function isValidEmbedding(vec) {
  return (
    Array.isArray(vec) &&
    vec.length > 0 &&
    vec.every((v) => typeof v === 'number' && Number.isFinite(v))
  );
}

function cleanString(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function formatSubtopics(checklist) {
  if (!Array.isArray(checklist) || checklist.length === 0) return '';
  const labels = checklist
    .map((item) => {
      if (typeof item === 'string') return item.trim();
      if (item && typeof item === 'object') {
        return cleanString(item.title || item.label || item.name || item.subtopic);
      }
      return '';
    })
    .filter(Boolean);
  return labels.length > 0 ? ` (covered: ${labels.join(', ')})` : '';
}

function truncateText(text, maxLen) {
  if (maxLen <= 0) return '';
  if (text.length <= maxLen) return text;
  if (maxLen <= 3) return text.slice(0, maxLen);
  return `${text.slice(0, maxLen - 3).trimEnd()}...`;
}

/**
 * Pure formatter that converts syllabus history, RAG chunks, and upcoming topic metadata
 * into a character-budgeted prompt context block. Works fully offline.
 */
function formatCourseContext({
  currentTopic = null,
  previousTopics = [],
  nextTopic = null,
  ragChunks = [],
  maxChars = DEFAULT_MAX_CHARS,
} = {}) {
  const safeMax = Number.isInteger(maxChars) && maxChars > 200 ? maxChars : DEFAULT_MAX_CHARS;

  const validPrevious = Array.isArray(previousTopics)
    ? previousTopics.filter((t) => t && cleanString(t.topic_title || t.title))
    : [];

  const validNext = nextTopic && cleanString(nextTopic.topic_title || nextTopic.title)
    ? nextTopic
    : null;

  const validChunks = Array.isArray(ragChunks)
    ? ragChunks.filter((c) => c && cleanString(c.content))
    : [];

  if (validPrevious.length === 0 && !validNext && validChunks.length === 0) {
    return {
      promptText: '',
      stats: {
        previousTopicCount: 0,
        hasNextTopic: false,
        includedChunkCount: 0,
        skippedChunkCount: 0,
        charCount: 0,
        truncated: false,
      },
    };
  }

  const headerLines = ['=== COURSE MEMORY & CONTINUITY CONTEXT ==='];
  if (cleanString(currentTopic)) {
    headerLines.push(`Current Lesson Focus: ${cleanString(currentTopic)}`);
  }

  const fixedSections = [headerLines.join('\n')];

  if (validPrevious.length > 0) {
    const lines = [
      'Previously Covered Topics (build on these naturally without re-teaching from scratch):',
    ];
    for (const item of validPrevious) {
      const orderPrefix = Number.isInteger(item.sequence_order) ? `Lesson ${item.sequence_order}: ` : '';
      const title = cleanString(item.topic_title || item.title);
      const subtopics = formatSubtopics(item.subtopic_checklist);
      lines.push(`- ${orderPrefix}${title}${subtopics}`);
    }
    fixedSections.push(lines.join('\n'));
  }

  let nextSection = '';
  if (validNext) {
    const nextOrder = Number.isInteger(validNext.sequence_order) ? `Lesson ${validNext.sequence_order}: ` : '';
    const nextTitle = cleanString(validNext.topic_title || validNext.title);
    nextSection = [
      'Upcoming Topic Boundary (DO NOT teach ahead or spoil this material yet):',
      `- ${nextOrder}${nextTitle}`,
    ].join('\n');
  }

  const footer = '=== END COURSE MEMORY ===';

  // Reserve budget for fixed sections (header + previous topics + upcoming boundary + footer)
  const reservedParts = [...fixedSections];
  if (nextSection) reservedParts.push(nextSection);
  reservedParts.push(footer);
  const reservedLength = reservedParts.join('\n\n').length;

  let includedChunkCount = 0;
  let skippedChunkCount = 0;
  let truncated = false;
  const ragLines = [];

  if (validChunks.length > 0) {
    const ragHeader = 'Relevant Excerpts From Prior Lessons & Reference Material:';
    let remainingBudget = safeMax - reservedLength - ragHeader.length - 4; // section spacing

    for (let i = 0; i < validChunks.length; i += 1) {
      const chunk = validChunks[i];
      const meta = chunk.metadata && typeof chunk.metadata === 'object' ? chunk.metadata : {};
      const orderTag = Number.isInteger(chunk.lesson_order ?? chunk.lessonOrder)
        ? `Lesson ${chunk.lesson_order ?? chunk.lessonOrder}`
        : meta.source === 'teaching_document'
          ? 'Reference Doc'
          : 'Course Material';
      const headingTag = cleanString(meta.heading || meta.title);
      const score = Number.isFinite(Number(chunk.similarity))
        ? ` | relevance ${(Number(chunk.similarity) * 100).toFixed(0)}%`
        : '';

      const labelParts = [orderTag, headingTag].filter(Boolean).join(' - ');
      const prefix = `[${i + 1}] (${labelParts}${score})\n`;
      const body = cleanString(chunk.content);
      const entry = `${prefix}${body}`;

      if (remainingBudget <= prefix.length + 25) {
        skippedChunkCount += validChunks.length - i;
        truncated = true;
        break;
      }

      if (entry.length + 2 <= remainingBudget) {
        ragLines.push(entry);
        remainingBudget -= entry.length + 2;
        includedChunkCount += 1;
      } else {
        const clippedBody = truncateText(body, remainingBudget - prefix.length - 2);
        if (clippedBody.length > 0) {
          ragLines.push(`${prefix}${clippedBody}`);
          includedChunkCount += 1;
          truncated = true;
        }
        skippedChunkCount += validChunks.length - i - 1;
        break;
      }
    }

    if (ragLines.length > 0) {
      fixedSections.push(`${ragHeader}\n${ragLines.join('\n\n')}`);
    }
  }

  if (nextSection) {
    fixedSections.push(nextSection);
  }
  fixedSections.push(footer);

  let promptText = fixedSections.join('\n\n');
  if (promptText.length > safeMax) {
    promptText = truncateText(promptText, safeMax);
    truncated = true;
  }

  return {
    promptText,
    stats: {
      previousTopicCount: validPrevious.length,
      hasNextTopic: Boolean(validNext),
      includedChunkCount,
      skippedChunkCount,
      charCount: promptText.length,
      truncated,
    },
  };
}

/**
 * Non-blocking course memory loader. Fetches syllabus progression and relevant RAG chunks
 * from PostgreSQL when configured, returning an empty promptText without throwing otherwise.
 */
async function buildCourseContext({
  courseId = null,
  currentOrder = null,
  currentTopic = null,
  queryText = null,
  queryEmbedding = null,
  embedFn = null,
  maxLessonOrder = undefined,
  includeUnorderedDocs = true,
  ragLimit = DEFAULT_RAG_LIMIT,
  maxChars = DEFAULT_MAX_CHARS,
  logger = console,
} = {}) {
  const emptyStats = {
    previousTopicCount: 0,
    hasNextTopic: false,
    includedChunkCount: 0,
    skippedChunkCount: 0,
    charCount: 0,
    truncated: false,
  };

  if (!isDatabaseConfigured()) {
    return {
      available: false,
      reason: 'database_not_configured',
      previousTopics: [],
      nextTopic: null,
      ragChunks: [],
      promptText: '',
      stats: emptyStats,
      warnings: [],
    };
  }

  if (!courseId) {
    return {
      available: false,
      reason: 'missing_course_id',
      previousTopics: [],
      nextTopic: null,
      ragChunks: [],
      promptText: '',
      stats: emptyStats,
      warnings: [],
    };
  }

  const warnings = [];
  let previousTopics = [];
  let nextTopic = null;
  let ragChunks = [];

  const hasOrder = Number.isInteger(currentOrder);

  // 1. Syllabus progression (previous completed topics + upcoming boundary)
  try {
    if (hasOrder) {
      [previousTopics, nextTopic] = await Promise.all([
        db.getPreviousTopics(courseId, currentOrder),
        db.getNextTopic(courseId, currentOrder),
      ]);
    } else if (typeof db.getCourseSyllabus === 'function') {
      const syllabus = await db.getCourseSyllabus(courseId);
      previousTopics = syllabus.filter((item) => item && item.status === 'completed');
      nextTopic = syllabus.find((item) => item && item.status !== 'completed') || null;
    }
  } catch (sylErr) {
    warnings.push(`syllabus_fetch_failed: ${sylErr.message}`);
    logger.warn(`[CourseContext] Failed to load syllabus for course ${courseId}: ${sylErr.message}`);
  }

  // 2. Resolve optional query embedding for RAG search
  let resolvedEmbedding = isValidEmbedding(queryEmbedding) ? queryEmbedding : null;
  const searchPrompt = cleanString(queryText) || cleanString(currentTopic);

  if (!resolvedEmbedding && typeof embedFn === 'function' && searchPrompt) {
    try {
      const candidate = await embedFn(searchPrompt);
      if (isValidEmbedding(candidate)) {
        resolvedEmbedding = candidate;
      } else if (candidate !== null && candidate !== undefined) {
        warnings.push('invalid_query_embedding');
        logger.warn('[CourseContext] embedFn returned an invalid embedding vector; skipping RAG search.');
      }
    } catch (embedErr) {
      warnings.push(`embedding_failed: ${embedErr.message}`);
      logger.warn(`[CourseContext] Failed to generate query embedding: ${embedErr.message}`);
    }
  }

  // 3. Vector similarity search (defaults to lesson_order <= currentOrder - 1 so future lessons never leak)
  if (resolvedEmbedding) {
    const resolvedMaxLessonOrder =
      maxLessonOrder !== undefined
        ? maxLessonOrder
        : hasOrder
          ? currentOrder - 1
          : null;

    try {
      ragChunks = await db.searchRagChunks({
        courseId,
        queryEmbedding: resolvedEmbedding,
        maxLessonOrder: resolvedMaxLessonOrder,
        includeUnorderedDocs: Boolean(includeUnorderedDocs),
        limit: Number.isInteger(ragLimit) && ragLimit > 0 ? ragLimit : DEFAULT_RAG_LIMIT,
      });
    } catch (ragErr) {
      warnings.push(`rag_search_failed: ${ragErr.message}`);
      logger.warn(`[CourseContext] Failed to search RAG chunks for course ${courseId}: ${ragErr.message}`);
    }
  }

  const formatted = formatCourseContext({
    currentTopic,
    previousTopics,
    nextTopic,
    ragChunks,
    maxChars,
  });

  return {
    available: true,
    previousTopics,
    nextTopic,
    ragChunks,
    promptText: formatted.promptText,
    stats: formatted.stats,
    warnings,
  };
}

module.exports = {
  DEFAULT_MAX_CHARS,
  DEFAULT_RAG_LIMIT,
  setDatabaseService,
  isDatabaseConfigured,
  formatCourseContext,
  buildCourseContext,
};