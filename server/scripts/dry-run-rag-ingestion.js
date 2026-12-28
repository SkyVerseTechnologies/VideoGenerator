const fs = require('fs');
const path = require('path');
const { buildLessonChunks } = require('../services/ragIngestion.service');

const targetArg = process.argv[2];
const defaultMockDir = path.join(__dirname, 'mock');
const targetPath = targetArg ? path.resolve(targetArg) : defaultMockDir;

if (!fs.existsSync(targetPath)) {
  console.error(`[DRY-RUN] Path not found: ${targetPath}`);
  process.exit(1);
}

const stats = fs.statSync(targetPath);
const files = stats.isDirectory()
  ? fs
      .readdirSync(targetPath)
      .filter((f) => f.endsWith('.json'))
      .sort()
      .map((f) => path.join(targetPath, f))
  : [targetPath];

if (files.length === 0) {
  console.log(`[DRY-RUN] No JSON files found in ${targetPath}`);
  process.exit(0);
}

console.log(`[DRY-RUN] Previewing RAG chunks for ${files.length} file(s) from ${targetPath}\n`);

let totalChunks = 0;
let totalChars = 0;
let sampleChunk = null;

for (let i = 0; i < files.length; i += 1) {
  const filePath = files[i];
  const fileName = path.basename(filePath);
  const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));

  const result = buildLessonChunks({
    courseId: 'preview-course-id',
    lessonId: `preview-lesson-${i + 1}`,
    lessonOrder: i + 1,
    input: parsed,
    sourceName: fileName,
  });

  const fileChars = result.chunks.reduce((sum, c) => sum + c.content.length, 0);
  totalChunks += result.chunks.length;
  totalChars += fileChars;

  console.log(`- ${fileName}`);
  console.log(`  shape=${result.shape} | slides=${result.slideCount} | skipped=${result.skippedSlides.length} | chunks=${result.chunks.length} | chars=${fileChars}`);

  if (!sampleChunk && result.chunks.length > 0) {
    sampleChunk = result.chunks[0];
  }
}

console.log(`\n[DRY-RUN] Totals: ${totalChunks} chunk(s), ${totalChars} character(s) (no database writes performed).`);

if (sampleChunk) {
  console.log('\n[DRY-RUN] Sample chunk:');
  console.log(JSON.stringify(sampleChunk, null, 2));
}