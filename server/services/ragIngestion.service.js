const defaultDb = require('./database.service');

let db = defaultDb;

const DEFAULT_MAX_CHARS = 1500;
const DEFAULT_OVERLAP_CHARS = 200;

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

function extractTextFromValue(value, keys = ['title', 'label', 'summary', 'scenario', 'analogy', 'description', 'explanation', 'example', 'caption', 'text']) {
  if (!value) return '';
  if (typeof value === 'string') return value.trim();
  if (Array.isArray(value)) {
    return value.map((item) => extractTextFromValue(item, keys)).filter(Boolean).join('; ');
  }
  if (typeof value === 'object') {
    if (value.enabled === false) return '';
    const parts = [];
    for (const key of keys) {
      const str = cleanString(value[key]);
      if (str && !parts.includes(str)) {
        parts.push(str);
      }
    }
    return parts.join(' - ');
  }
  return '';
}

function extractBoardText(board) {
  if (!board || typeof board !== 'object') return '';

  const lines = [];
  const boardHeading = cleanString(board.heading) || cleanString(board.title);
  if (boardHeading) {
    lines.push(`Board: ${boardHeading}`);
  }

  const nodeLabelById = new Map();
  if (Array.isArray(board.nodes)) {
    const nodeTexts = [];
    for (const node of board.nodes) {
      if (!node || typeof node !== 'object') continue;
      const label = cleanString(node.label) || cleanString(node.text) || cleanString(node.title);
      const sublabel = cleanString(node.sublabel) || cleanString(node.description);
      if (node.id && label) {
        nodeLabelById.set(String(node.id), label);
      }
      const entry = [label, sublabel].filter(Boolean).join(': ');
      if (entry) {
        nodeTexts.push(entry);
      }
    }
    if (nodeTexts.length > 0) {
      lines.push(`Board Concepts: ${nodeTexts.join(' | ')}`);
    }
  }

  const edges = Array.isArray(board.edges)
    ? board.edges
    : Array.isArray(board.connections)
      ? board.connections
      : [];
  if (edges.length > 0) {
    const edgeTexts = [];
    for (const edge of edges) {
      if (!edge || typeof edge !== 'object') continue;
      const fromId = edge.from ?? edge.source;
      const toId = edge.to ?? edge.target;
      const fromLabel = fromId !== undefined ? (nodeLabelById.get(String(fromId)) || String(fromId)) : '';
      const toLabel = toId !== undefined ? (nodeLabelById.get(String(toId)) || String(toId)) : '';
      const edgeLabel = cleanString(edge.label) || cleanString(edge.text);
      if (fromLabel && toLabel) {
        edgeTexts.push(edgeLabel ? `${fromLabel} -> ${toLabel} (${edgeLabel})` : `${fromLabel} -> ${toLabel}`);
      } else if (edgeLabel) {
        edgeTexts.push(edgeLabel);
      }
    }
    if (edgeTexts.length > 0) {
      lines.push(`Board Relations: ${edgeTexts.join('; ')}`);
    }
  }

  return lines.join('\n');
}

/**
 * Normalizes supported lesson JSON shapes:
 *  - metadata.json object: { id, slides: [...] }
 *  - array of slide objects: [slide1, slide2, ...]
 *  - single slide object (like server/scripts/mock/*.json)
 */
function normalizeSlidesInput(input) {
  if (!input) {
    return { shape: 'empty', jobId: null, slides: [] };
  }
  if (Array.isArray(input)) {
    return { shape: 'slide-array', jobId: null, slides: input };
  }
  if (typeof input === 'object' && Array.isArray(input.slides)) {
    return { shape: 'metadata', jobId: cleanString(input.id) || null, slides: input.slides };
  }
  if (typeof input === 'object' && Array.isArray(input.scenes)) {
    return { shape: 'metadata', jobId: cleanString(input.id) || null, slides: input.scenes };
  }
  if (typeof input === 'object') {
    return { shape: 'single-slide', jobId: cleanString(input.id) || null, slides: [input] };
  }
  return { shape: 'invalid', jobId: null, slides: [] };
}

function extractSlideText(slide) {
  if (!slide || typeof slide !== 'object') {
    return { text: '', skippedReason: 'invalid_slide', meta: {} };
  }

  const heading = cleanString(slide.heading);
  const subheading = cleanString(slide.subheading);
  const openingCheck = cleanString(slide.openingCheckNarration);
  const narration = cleanString(slide.narration);
  const openingContinuation = cleanString(slide.openingContinuationNarration);
  const bullets = Array.isArray(slide.bullets)
    ? slide.bullets.map((b) => cleanString(b)).filter(Boolean)
    : [];
  const code = cleanString(slide.code);
  const codeOutput = cleanString(slide.codeOutput);
  const runCommand = cleanString(slide.runCommand);
  const mermaid = cleanString(slide.mermaid);
  const boardText = extractBoardText(slide.board);
  const realWorldConnection = extractTextFromValue(slide.realWorldConnection);
  const realWorldVisual = extractTextFromValue(slide.realWorldVisual, [
    'caption',
    'description',
    'title',
    'label',
    'imagePrompt',
  ]);

  const hasSubstantiveBody = Boolean(
    openingCheck ||
    narration ||
    openingContinuation ||
    bullets.length > 0 ||
    code ||
    boardText ||
    mermaid ||
    realWorldConnection
  );

  if ((slide.isSilencePause || slide.sceneType === 'silence_pause') && !hasSubstantiveBody) {
    return { text: '', skippedReason: 'silence_pause', meta: { slideType: 'silence_pause' } };
  }

  const sections = [];
  if (heading) sections.push(`Heading: ${heading}`);
  if (subheading) sections.push(`Subheading: ${subheading}`);
  if (openingCheck) sections.push(`Check-in: ${openingCheck}`);
  if (bullets.length > 0) {
    sections.push(`Key Points:\n${bullets.map((b) => `- ${b}`).join('\n')}`);
  }
  if (narration) sections.push(`Narration: ${narration}`);
  if (openingContinuation) sections.push(`Continuation: ${openingContinuation}`);
  if (code) {
    const fileLabel = cleanString(slide.fileName);
    sections.push(`${fileLabel ? `Code (${fileLabel})` : 'Code'}:\n${code}`);
  }
  if (runCommand) sections.push(`Command: ${runCommand}`);
  if (codeOutput) sections.push(`Output:\n${codeOutput}`);
  if (boardText) sections.push(boardText);
  if (mermaid) sections.push(`Diagram (Mermaid):\n${mermaid}`);
  if (realWorldConnection) sections.push(`Real-World Connection: ${realWorldConnection}`);
  if (realWorldVisual) sections.push(`Visual Context: ${realWorldVisual}`);

  const meta = {
    heading: heading || null,
    slideType: cleanString(slide.sceneType) || cleanString(slide.type) || cleanString(slide.visualType) || (slide.isCode ? 'code' : slide.isDiagram ? 'diagram' : slide.isPPT ? 'ppt' : 'slide'),
    isCode: Boolean(slide.isCode || code),
    isDiagram: Boolean(slide.isDiagram || mermaid),
    hasBoard: Boolean(boardText),
    hasImage: Boolean(slide.imageUrl || slide.imagePath),
    imageUrl: cleanString(slide.imageUrl) || null,
  };

  return {
    text: sections.join('\n\n').trim(),
    skippedReason: sections.length === 0 ? 'empty_slide' : null,
    meta,
  };
}

function splitTextIntoChunks(text, { maxChars = DEFAULT_MAX_CHARS, overlapChars = DEFAULT_OVERLAP_CHARS } = {}) {
  const normalized = cleanString(text).replace(/\r\n/g, '\n');
  if (!normalized) return [];

  const safeMax = Number.isInteger(maxChars) && maxChars > 0 ? maxChars : DEFAULT_MAX_CHARS;
  const safeOverlap = Math.min(Math.max(0, Number.isInteger(overlapChars) ? overlapChars : DEFAULT_OVERLAP_CHARS), safeMax - 1);

  if (normalized.length <= safeMax) {
    return [normalized];
  }

  const chunks = [];
  const separators = ['\n\n', '\n', '. ', '? ', '! ', ' '];
  let start = 0;

  while (start < normalized.length) {
    const remaining = normalized.length - start;
    if (remaining <= safeMax) {
      const tail = normalized.slice(start).trim();
      if (tail) chunks.push(tail);
      break;
    }

    const slice = normalized.slice(start, start + safeMax);
    const minBreakOffset = Math.floor(safeMax * 0.5);
    let end = start + safeMax;

    for (const sep of separators) {
      const idx = slice.lastIndexOf(sep);
      if (idx >= minBreakOffset) {
        end = start + idx + (sep.trim().length > 0 ? sep.length : 0);
        break;
      }
    }

    const chunk = normalized.slice(start, end).trim();
    if (chunk) {
      chunks.push(chunk);
    }

    let nextStart = end - safeOverlap;
    if (safeOverlap > 0) {
      const prevSpace = normalized.lastIndexOf(' ', nextStart);
      if (prevSpace > start && prevSpace < end) {
        nextStart = prevSpace + 1;
      }
    }

    start = nextStart > start ? nextStart : end;
    while (start < normalized.length && /\s/.test(normalized[start])) {
      start += 1;
    }
  }

  return chunks;
}

function buildLessonChunks({
  courseId,
  lessonId = null,
  lessonOrder = null,
  input,
  sourceName = null,
  maxChars = DEFAULT_MAX_CHARS,
  overlapChars = DEFAULT_OVERLAP_CHARS,
}) {
  if (!courseId) {
    throw new Error('courseId is required to build lesson chunks');
  }

  const { shape, jobId, slides } = normalizeSlidesInput(input);
  const chunks = [];
  const skippedSlides = [];

  for (let i = 0; i < slides.length; i += 1) {
    const slide = slides[i];
    const { text, skippedReason, meta } = extractSlideText(slide);

    if (!text) {
      skippedSlides.push({ slideIndex: i, reason: skippedReason || 'empty_slide' });
      continue;
    }

    const pieces = splitTextIntoChunks(text, { maxChars, overlapChars });
    for (let j = 0; j < pieces.length; j += 1) {
      chunks.push({
        courseId,
        lessonId,
        documentId: null,
        lessonOrder: lessonOrder === undefined ? null : lessonOrder,
        content: pieces[j],
        metadata: {
          source: 'lesson_slide',
          sourceName: sourceName || null,
          inputShape: shape,
          jobId: jobId || null,
          slideIndex: i,
          slideNumber: i + 1,
          chunkIndex: j,
          chunkCount: pieces.length,
          charCount: pieces[j].length,
          ...meta,
        },
      });
    }
  }

  return {
    shape,
    jobId,
    slideCount: slides.length,
    skippedSlides,
    chunks,
  };
}

function buildDocumentChunks({
  courseId,
  documentId = null,
  title = null,
  docType = null,
  text,
  maxChars = DEFAULT_MAX_CHARS,
  overlapChars = DEFAULT_OVERLAP_CHARS,
}) {
  if (!courseId) {
    throw new Error('courseId is required to build document chunks');
  }
  const normalizedText = cleanString(text);
  if (!normalizedText) {
    return { chunkCount: 0, chunks: [] };
  }

  const pieces = splitTextIntoChunks(normalizedText, { maxChars, overlapChars });
  const chunks = pieces.map((content, idx) => ({
    courseId,
    lessonId: null,
    documentId,
    lessonOrder: null,
    content,
    metadata: {
      source: 'teaching_document',
      title: title || null,
      docType: docType || null,
      chunkIndex: idx,
      chunkCount: pieces.length,
      charCount: content.length,
    },
  }));

  return {
    chunkCount: chunks.length,
    chunks,
  };
}

async function persistPreparedChunks({
  chunks = [],
  embedFn = null,
  strictEmbeddings = false,
  dryRun = false,
  logger = console,
}) {
  if (dryRun) {
    return {
      ingested: false,
      dryRun: true,
      preparedCount: chunks.length,
      savedCount: 0,
      failedCount: 0,
      chunks,
    };
  }

  if (!isDatabaseConfigured()) {
    return {
      ingested: false,
      reason: 'database_not_configured',
      preparedCount: chunks.length,
      savedCount: 0,
      failedCount: 0,
      chunks,
    };
  }

  const saved = [];
  let failedCount = 0;

  for (const chunk of chunks) {
    let embedding = null;

    if (typeof embedFn === 'function') {
      try {
        const candidate = await embedFn(chunk.content, chunk);
        if (candidate !== null && candidate !== undefined) {
          if (!isValidEmbedding(candidate)) {
            throw new Error('embedFn returned an invalid embedding vector');
          }
          embedding = candidate;
        }
      } catch (embedErr) {
        if (strictEmbeddings) {
          throw embedErr;
        }
        logger.warn(`[RagIngestion] Embedding skipped for chunk: ${embedErr.message}`);
      }
    }

    try {
      const row = await db.saveRagChunk({
        ...chunk,
        embedding,
      });
      saved.push(row);
    } catch (dbErr) {
      failedCount += 1;
      logger.warn(`[RagIngestion] Failed to save chunk: ${dbErr.message}`);
    }
  }

  return {
    ingested: saved.length > 0,
    preparedCount: chunks.length,
    savedCount: saved.length,
    failedCount,
    saved,
  };
}

async function ingestLessonChunks(options) {
  const built = buildLessonChunks(options);
  const result = await persistPreparedChunks({
    chunks: built.chunks,
    embedFn: options.embedFn,
    strictEmbeddings: options.strictEmbeddings,
    dryRun: options.dryRun,
    logger: options.logger,
  });

  return {
    ...built,
    ...result,
  };
}

async function ingestTeachingDocument(options) {
  const built = buildDocumentChunks(options);
  const result = await persistPreparedChunks({
    chunks: built.chunks,
    embedFn: options.embedFn,
    strictEmbeddings: options.strictEmbeddings,
    dryRun: options.dryRun,
    logger: options.logger,
  });

  return {
    ...built,
    ...result,
  };
}

module.exports = {
  DEFAULT_MAX_CHARS,
  DEFAULT_OVERLAP_CHARS,
  setDatabaseService,
  isDatabaseConfigured,
  normalizeSlidesInput,
  extractBoardText,
  extractSlideText,
  splitTextIntoChunks,
  buildLessonChunks,
  buildDocumentChunks,
  persistPreparedChunks,
  ingestLessonChunks,
  ingestTeachingDocument,
};