# AI Video Generator

An automated **Live Online Class Screen-Share Video Generator** built with React, Node.js, Google Gemini / Vertex AI, Puppeteer, and FFmpeg.

Given a topic, subtopic, and target duration, the application generates a structured teaching script, realistic conversational teacher narration (with interactive Q&A pauses), hand-drawn whiteboard diagrams, real-world scenario visuals, and executable code walkthroughs—then records everything as an animated 1280×720 desktop screen-share `.mp4` video.

---

## Key Features & How It Works

1. **AI Lesson Planning & Script Generation (`server/services/teachingEngine.service.js`)**
   - Uses Gemini (`@google/genai`) to generate a structured teaching syllabus:
     - **Live Class Opening:** Time-of-day greeting (`Good morning` / `Good afternoon` / `Good night`), audio & screen check with a 5-second pause, notebook/pen/paper reminder, previous-class doubt check, a 15-second Q&A silence pause, and class kickoff.
     - **Core Teaching Scenes:** Concept explanations, whiteboard flowcharts/diagrams, live code demos, and real-world case studies.
     - **Live Class Closing:** Summary, next-topic preview, 10-second Q&A silence pause, and natural sign-off.
2. **Multi-App Screen-Share Renderer (`server/templates/screen_share.html`, `server/services/puppeteer.service.js`)**
   - Simulates a Windows 11 desktop switching between three applications with Alt+Tab transitions:
     - **Microsoft PowerPoint (`ppt`):** Lesson titles, clean bullets, Q&A screens, real-world scenario images, and stepped visual outputs.
     - **Microsoft Paint (`paint`):** Animated hand-drawn marker flowcharts and diagrams rendered via `board-engine.js` (Topological DAG layout, canvas `drawScript` parser, Rough.js, Hershey vector font, and regional Noto Sans fonts) or Mermaid (`diagram.service.js`).
     - **Visual Studio Code (`vscode`):** Syntax-highlighted typing animation, PowerShell terminal execution, and a Matplotlib Figure output viewer.
3. **Headless Python & Matplotlib Execution (`server/services/pythonExecution.service.js`)**
   - Runs Python Matplotlib code headlessly using the `Agg` backend (`MPLBACKEND=Agg`).
   - Intercepts `plt.show()` to automatically export high-resolution PNG and SVG figures (including multi-figure scripts and subplots) and displays them inside VS Code during the video.
4. **Text-to-Speech & Multilingual Support (`server/services/audio.service.js`, `server/services/translation.service.js`)**
   - Generates per-scene audio using Gemini TTS / Google Custom Voice / `gtts`, inserts real silence for Q&A pauses, and matches slide duration to exact audio length.
   - Optionally translates and renders localized videos in **English (`en`)**, **Tamil (`ta`)**, **Hindi (`hi`)**, **Malayalam (`ml`)**, **Telugu (`te`)**, and **Kannada (`kn`)**.
5. **FFmpeg Encoding & Cloud Storage (`server/services/ffmpeg.service.js`, `server/services/storage.service.js`)**
   - Pipes Puppeteer JPEG screenshots directly to FFmpeg stdin and muxes video + audio into final `.mp4` files stored in `server/output/` (and optionally Google Cloud Storage).

---

## Project Structure

```text
videogenerator/
├── client/                  # React + Vite + Tailwind CSS frontend
│   ├── src/
│   │   └── config.js        # API base URL configuration (VITE_API_URL)
│   └── package.json
└── server/                  # Node.js + Express backend & video pipeline
    ├── config/              # Language & renderer configurations
    ├── controllers/         # API route handlers (generate, video, voice)
    ├── jobs/                # Background video generation worker (videoGeneration.job.js)
    ├── renderer/            # Renderer factory & VS Code / AWS wrappers
    ├── routes/              # Express API routes
    ├── services/            # Gemini teaching engine, TTS, Python/Matplotlib, Puppeteer, FFmpeg, GCS
    ├── templates/           # screen_share.html & board-engine.js whiteboard renderer
    ├── utils/               # FFmpeg path resolver, promise pool, slide helpers
    └── package.json
```

---

## Prerequisites

- **Node.js** (v18+ or v22+ recommended) and **npm**
- **Python 3** with `matplotlib` and `numpy` installed *(for executing Python visualization code slides)*:
  ```bash
  pip install matplotlib numpy
  ```
- **Google Chrome / Chromium** *(Puppeteer downloads Chrome on install, or set `PUPPETEER_EXECUTABLE_PATH`)*
- **Google Gemini API Key** or **Google Cloud Vertex AI / Cloud Storage credentials**

---

## Environment Variables (Example `.env`)

### 1. Backend (`server/.env`)

Create `server/.env` (you can copy from `server/.env.example`):

```env
PORT=5000

# Enable/disable multilingual video generation (true | false)
ENABLE_MULTILINGUAL_AUDIO=false

# Option A: Google Cloud Vertex AI (recommended for Gemini + TTS + GCS)
GOOGLE_GENAI_USE_VERTEXAI=true
GOOGLE_CLOUD_PROJECT=your-gcp-project-id
GOOGLE_CLOUD_LOCATION=global
GOOGLE_APPLICATION_CREDENTIALS=C:/path/to/your-service-account.json

# Option B: Direct Gemini API Key (if not using Vertex AI)
# GEMINI_API_KEY=your-gemini-api-key

# Google Cloud Storage (optional - falls back to local server/output/ if omitted)
GCS_BUCKET_NAME=
GCS_SIGNED_URL_EXPIRATION_HOURS=24

# Job Execution Mode
FORCE_LOCAL_JOB=true
ALLOW_LOCAL_FALLBACK=true
CLOUD_RUN_JOB_NAME=video-generator-job
CLOUD_RUN_JOB_REGION=asia-south1

# Concurrency Controls
TRANSLATION_CONCURRENCY=3
TTS_CONCURRENCY=2
IMAGE_GENERATION_CONCURRENCY=2
RENDER_CONCURRENCY=2

# Gemini Image & Script Models
GEMINI_IMAGE_MODEL=gemini-3.1-flash-image
GEMINI_IMAGE_FALLBACK_MODELS=gemini-2.5-flash-image
GEMINI_IMAGE_TIMEOUT_MS=45000
GEMINI_IMAGE_MAX_RETRIES=2
ENABLE_IMAGE_FALLBACK=true

# Renderer, Puppeteer & Python/Matplotlib Settings
VIDEO_RENDER_FPS=2
VIDEO_RENDER_FPS_BOARD=3
PUPPETEER_EXECUTABLE_PATH=
PYTHON_EXECUTABLE=python
PYTHON_EXEC_TIMEOUT_MS=20000
MATPLOTLIB_EXPORT_DPI=200
```

### 2. Frontend (`client/.env`)

Create `client/.env` (you can copy from `client/.env.example`):

```env
VITE_API_URL=http://localhost:5000
```

---

## Installation & Run Commands

### 1. Install Dependencies

Open two terminals (or run sequentially):

```bash
# Install backend dependencies
cd server
npm install

# Install frontend dependencies
cd ../client
npm install
```

### 2. Run the Application (Development)

**Terminal 1 — Start Backend (`server/`):**
```bash
cd server
npm run dev
```
*(Runs `nodemon server.js` on `http://localhost:5000`, ignoring `output/`, `uploads/`, and `chrome-profile/`.)*

For production without nodemon:
```bash
cd server
npm start
```

**Terminal 2 — Start Frontend (`client/`):**
```bash
cd client
npm run dev
```
*(Starts the Vite dev server, typically at `http://localhost:5173`.)*

### 3. Run Backend Tests

From the repository root (or inside `server/`):

```bash
node --test server/services/teachingEngine.service.test.js server/services/audio.service.test.js server/services/diagram.service.test.js server/utils/slideType.test.js server/services/pythonExecution.service.test.js
```

---

## Tech Stack

- **Frontend:** React 19, Vite 8, Tailwind CSS v4, Axios, Lucide React, PptxGenJS, JSZip
- **Backend:** Node.js, Express 5, Multer, Dotenv, UUID
- **AI & Voice:** `@google/genai` (Gemini / Vertex AI), `groq-sdk`, Gemini TTS, Google Custom Voice, `gtts` / `node-gtts`
- **Rendering & Graphics:** Puppeteer, `@sparticuz/chromium`, HTML5 Canvas, Rough.js, Hershey Vector Font, Mermaid.js, Python 3 + Matplotlib (`Agg`) + NumPy
- **Media & Storage:** FFmpeg (`ffmpeg-static`), FFprobe (`ffprobe-static`), `fluent-ffmpeg`, Google Cloud Storage (`@google-cloud/storage`)
