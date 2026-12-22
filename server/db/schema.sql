-- Enable UUID and pgvector extensions (for RAG similarity search)
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS vector;

-- 1. Courses
CREATE TABLE IF NOT EXISTS courses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  subject TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Course Syllabus & Previous-Class Topics
CREATE TABLE IF NOT EXISTS syllabus_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  sequence_order INT NOT NULL,
  topic_title TEXT NOT NULL,
  subtopic_checklist JSONB DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed')),
  completed_at TIMESTAMPTZ,
  UNIQUE (course_id, sequence_order)
);

-- 3. Completed Lessons (linked to Cloud Run video jobs)
CREATE TABLE IF NOT EXISTS lessons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  syllabus_item_id UUID REFERENCES syllabus_items(id) ON DELETE SET NULL,
  job_id TEXT UNIQUE NOT NULL,
  language TEXT DEFAULT 'en',
  script_json JSONB NOT NULL,
  video_gcs_url TEXT,
  duration_seconds INT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Generated Images
CREATE TABLE IF NOT EXISTS generated_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lesson_id UUID REFERENCES lessons(id) ON DELETE CASCADE,
  scene_id TEXT,
  prompt TEXT NOT NULL,
  gcs_url TEXT NOT NULL,
  model_used TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Teaching Documents (PDFs, notes, reference slides)
CREATE TABLE IF NOT EXISTS teaching_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id UUID REFERENCES courses(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  doc_type TEXT NOT NULL,
  gcs_url TEXT NOT NULL,
  extracted_text TEXT,
  uploaded_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. Student Questions
CREATE TABLE IF NOT EXISTS student_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id TEXT NOT NULL,
  course_id UUID REFERENCES courses(id) ON DELETE CASCADE,
  lesson_id UUID REFERENCES lessons(id) ON DELETE SET NULL,
  question_text TEXT NOT NULL,
  answer_text TEXT,
  asked_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. Student Learning History
CREATE TABLE IF NOT EXISTS student_learning_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id TEXT NOT NULL,
  course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  lesson_id UUID NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'started' CHECK (status IN ('started', 'completed')),
  watch_progress_percent INT DEFAULT 0 CHECK (watch_progress_percent BETWEEN 0 AND 100),
  last_accessed_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (student_id, lesson_id)
);

-- 8. RAG Documents & Knowledge Sources
CREATE TABLE IF NOT EXISTS rag_chunks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  lesson_id UUID REFERENCES lessons(id) ON DELETE CASCADE,
  document_id UUID REFERENCES teaching_documents(id) ON DELETE CASCADE,
  lesson_order INT,
  content TEXT NOT NULL,
  metadata JSONB DEFAULT '{}'::jsonb,
  embedding VECTOR(768),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_syllabus_course_order ON syllabus_items (course_id, sequence_order);
CREATE INDEX IF NOT EXISTS idx_lessons_course ON lessons (course_id);
CREATE INDEX IF NOT EXISTS idx_questions_student_course ON student_questions (student_id, course_id);
CREATE INDEX IF NOT EXISTS idx_history_student ON student_learning_history (student_id, course_id);
CREATE INDEX IF NOT EXISTS idx_rag_course_order ON rag_chunks (course_id, lesson_order);