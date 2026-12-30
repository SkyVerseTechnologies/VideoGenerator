/**
 * teachingEngine.service.js
 *
 * Human-Like Educational Video Teaching Engine
 *
 * Transforms (Topic + Subtopic + Duration) into a carefully structured,
 * pedagogically sound one-way educational video script.
 *
 * Implements:
 * 1. Domain Classification (Programming, Algorithms, Data Structures, Networking, Databases, Architecture, Math, Science)
 * 2. Duration-Driven Depth & Scope Planning (2m, 5m, 10m, 15m+)
 * 3. Human Teaching Methodology:
 *    - Start simple (intuition & real-world analogies before formal definitions)
 *    - Always explain "WHY" (problem solved, need, importance)
 *    - Real-world production applications
 *    - Misconception debunking & failure scenarios (e.g. missing base case -> stack overflow)
 *    - Topic-specific pedagogical sequences
 *    - Strict One-Way Engagement (rhetorical/predictive hooks with immediate answers; NO "pause/comment/wait")
 *    - Visual synchronization (code, Mermaid diagrams, whiteboard callouts)
 *    - Mental model synthesis
 * 4. Full Backward Compatibility with existing renderers, Mermaid, gTTS, and Translation service.
 */

const path = require('path');
const { GoogleGenAI } = require('@google/genai');
const diagramService = require('./diagram.service');
const realWorldConnectionEngine = require('./realWorldConnectionEngine.service');
const { hasDiagramContent, hasBoardContent, isCodeSlide } = require('../utils/slideType');
const { validatePedagogy } = require('../utils/pedagogyValidator');

if (!process.env.GOOGLE_CLOUD_PROJECT) {
  require('dotenv').config({ path: path.join(__dirname, '../../../.env') });
  require('dotenv').config({ path: path.join(__dirname, '../../.env') });
  require('dotenv').config();
}

const {
  generateCoverageChecklist,
  validateCoverage,
  repairCoverage
} = require("./topicCoverage.service");

// Spoken speech rate: ~135 words per minute for clear educational pacing
const WORDS_PER_MINUTE = 135;

/**
 * Classifies topic and subtopic into a distinct pedagogical domain.
 */
function classifyDomain(topic, subTopic) {
  const combined = `${topic || ''} ${subTopic || ''}`.toLowerCase();

  if (/algorithm|sort|search|graph\s+traversal|dijkstra|dynamic\s+programming|greedy|backtracking|big\s*o|complexity/i.test(combined)) {
    return 'ALGORITHM';
  }
  if (/data\s*structure|array|linked\s*list|stack|queue|tree|binary\s*tree|bst|heap|trie|hash\s*map|hash\s*table/i.test(combined)) {
    return 'DATA_STRUCTURE';
  }
  if (/network|tcp|udp|ip|dns|http|https|socket|osi|packet|router|gateway|handshake|rest\s*api/i.test(combined)) {
    return 'NETWORKING';
  }
  if (/sql|database|db|nosql|mongodb|postgres|mysql|query|join|table|index|transaction|acid|relational/i.test(combined)) {
    return 'DATABASE';
  }
  if (/architecture|microservice|load\s*balancer|docker|kubernetes|cloud|serverless|system\s*design|caching|kafka|queue/i.test(combined)) {
    return 'SYSTEM_ARCHITECTURE';
  }
  if (/math|calculus|algebra|matrix|probability|statistics|boolean|formula|equation|geometry|vector/i.test(combined)) {
    return 'MATHEMATICS';
  }
  if (/physics|chemistry|biology|science|astronomy|circuit|quantum/i.test(combined)) {
    return 'SCIENCE';
  }
  if (/python|javascript|typescript|java|c\+\+|c#|golang|rust|php|ruby|swift|kotlin|code|function|class|object|variable|loop|recursion|oop|syntax|inheritance|polymorphism|programming|data\s*analyst|data\s*analytics|data\s*science|pandas|numpy|dataframe|machine\s*learning|ai\b/i.test(combined)) {
    return 'PROGRAMMING';
  }

  return 'GENERAL';
}

/**
 * Splits raw subtopic string into individual subtopic items.
 * Handles multiline, multi-space (e.g. 2+ spaces), semicolons, commas, bullets, and numbering.
 */
function parseUserSubtopics(subTopicRaw) {
  if (!subTopicRaw || typeof subTopicRaw !== 'string' || subTopicRaw.trim() === '') {
    return [];
  }

  let candidates = [];
  if (subTopicRaw.includes('\n')) {
    candidates = subTopicRaw.split('\n');
  } else if (/\s{2,}/.test(subTopicRaw)) {
    candidates = subTopicRaw.split(/\s{2,}/);
  } else if (subTopicRaw.includes(';')) {
    candidates = subTopicRaw.split(';');
  } else if (subTopicRaw.includes(' | ')) {
    candidates = subTopicRaw.split(' | ');
  } else if (/\d+\.\s+/.test(subTopicRaw)) {
    candidates = subTopicRaw.split(/\d+\.\s+/);
  } else if (subTopicRaw.includes(',')) {
    candidates = subTopicRaw.split(',');
  } else {
    candidates = [subTopicRaw];
  }

  return candidates
    .map(s => s.trim().replace(/^[\d+.*\-•\s]+/, '').trim())
    .filter(s => s.length > 2);
}

/**
 * Computes duration-aware scene planning parameters.
 */
function getDurationPlan(durationMinutes, userSubtopicsCount = 0) {
  const mins = Math.max(1, parseInt(durationMinutes, 10) || 5);
  const totalTargetWords = mins * WORDS_PER_MINUTE;

  let sceneCount;
  let depthTier;
  let depthDescription;
  let stagePlan = [];

  if (mins <= 3) {
    sceneCount = Math.max(userSubtopicsCount > 0 ? userSubtopicsCount + 6 : 8, 8);
    depthTier = 'MICRO_LESSON';
    depthDescription = 'Distilled core lesson with live class opening and closing (~3 mins).';
    stagePlan = ['introduction', 'concept_explanation', 'real_world_application', 'recap'];
  } else if (mins <= 7) {
    sceneCount = Math.max(userSubtopicsCount > 0 ? userSubtopicsCount + 7 : 10, 10);
    depthTier = 'STANDARD_LESSON';
    depthDescription = 'Standard lesson with live class opening, core teaching, and live class closing (~5-7 mins).';
    stagePlan = ['introduction', 'concept_explanation', 'technical_visual', 'diagram_explanation', 'real_world_application', 'recap'];
  } else if (mins <= 15) {
    sceneCount = Math.max(userSubtopicsCount > 0 ? userSubtopicsCount + 8 : 14, 14);
    depthTier = 'COMPREHENSIVE_DEEP_DIVE';
    depthDescription = 'In-depth mastery: Live Opening → Core Concept → Technical Visual → Concrete Example → Real-World Application → Live Closing (~12-15 mins).';
    stagePlan = ['introduction', 'concept_explanation', 'technical_visual', 'diagram_explanation', 'example', 'real_world_application', 'concept_mapping', 'recap'];
  } else if (mins <= 30) {
    sceneCount = Math.max(userSubtopicsCount > 0 ? userSubtopicsCount + 10 : 18, 18);
    depthTier = 'EXTENDED_DEEP_DIVE';
    depthDescription = 'Extended in-depth masterclass (~25-30 mins).';
    stagePlan = ['introduction', 'concept_explanation', 'technical_visual', 'diagram_explanation', 'example', 'real_world_application', 'concept_mapping', 'recap'];
  } else if (mins <= 45) {
    sceneCount = Math.max(userSubtopicsCount > 0 ? userSubtopicsCount + 12 : 22, 22);
    depthTier = 'FULL_MASTERCLASS';
    depthDescription = 'Full Masterclass Course (~40-45 mins).';
    stagePlan = ['introduction', 'concept_explanation', 'technical_visual', 'diagram_explanation', 'example', 'real_world_application', 'real_world_annotation', 'concept_mapping', 'recap'];
  } else {
    // 50-60 mins
    sceneCount = Math.max(userSubtopicsCount > 0 ? userSubtopicsCount + 14 : 26, 26);
    sceneCount = Math.min(sceneCount, 28);
    depthTier = 'MASTERCLASS_COURSE';
    depthDescription = 'Comprehensive 60-Minute Masterclass Course (~50-60 mins).';
    stagePlan = ['introduction', 'concept_explanation', 'technical_visual', 'diagram_explanation', 'example', 'real_world_application', 'real_world_annotation', 'concept_mapping', 'recap'];
  }

  // 2 scenes are pure silence pauses (0 words)
  const speakingScenesCount = Math.max(1, sceneCount - 2);
  const avgWordsPerScene = Math.max(110, Math.round(totalTargetWords / speakingScenesCount));

  return {
    mins,
    totalTargetWords,
    sceneCount,
    depthTier,
    depthDescription,
    avgWordsPerScene,
    stagePlan
  };
}

/**
 * Generates Instructor Mohan's personal welcome and self-introduction speech for Demo Classes.
 * @param {string} courseName
 * @returns {string} Spoken teacher narration
 */
function getMohanInstructorIntroNarration(courseName) {
  const cleanCourse = (courseName || 'Programming').trim();
  return `Hello everyone! Welcome to our ${cleanCourse} course! Hm... so, first of all, let me introduce myself. My name is Mohan, and yeah, I'll be your instructor throughout this course. So, I'm currently working as a Software Developer at Skyvers Technology, and I have around 4 years of professional experience in the software development field. Um... throughout my career, I've had the opportunity to work on more than 10 real-world applications. I've worked with different technologies, faced various development challenges, and learned quite a lot from those experiences. And, you know, one thing I've understood from working on real-world projects is that learning something theoretically and actually implementing it in a project are two completely different things. Hm... that's actually what I want to focus on in this course. I don't want you to just memorize definitions or simply learn what a particular tool does. I want you to understand how things actually work, why we use them, and where we use them in real-world applications. So yeah, throughout this course, we'll go step by step. First, we'll understand the fundamentals, then we'll explore practical examples, and gradually we'll move towards real-world applications and industry-relevant projects. And hey, if you're completely new to this technology, don't worry about that. That's absolutely fine! We'll start right from the basics, and I'll make sure each concept is explained in a simple and understandable way. Um... and whenever possible, I'll connect the concepts with real-world scenarios, so you can understand not just what is happening, but also what's going on behind the scenes. So... yeah, that's a little bit about me and how we're going to approach this course. I'm really excited to be part of your learning journey. And I hope we'll have a great time learning together. Alright... shall we get started? Let's jump into the course!`;
}

/**
 * Returns professional credentials bullet points for Mohan's introduction slide.
 * @returns {string[]}
 */
function getMohanInstructorIntroBullets() {
  return [
    'Instructor: Mohan | Software Developer @ Skyvers Technology',
    '4+ Years Industry Experience | 10+ Production Applications Built',
    'Practical, Real-World Approach (Zero Rote Memorization)',
    'Beginner to Industry-Ready Step-by-Step Mentorship'
  ];
}

/**
 * Returns a greeting phrase ("Good morning", "Good afternoon", or "Good night")
 * for the live online class opening. Can be wired to user local time later.
 */
function getTimeGreeting(timeOfDay) {
  if (typeof timeOfDay === 'string') {
    const t = timeOfDay.trim().toLowerCase();
    if (t === 'morning') return 'Good morning';
    if (t === 'afternoon') return 'Good afternoon';
    if (t === 'night' || t === 'evening') return 'Good night';
  }
  const greetings = ['Good morning', 'Good afternoon', 'Good night'];
  return greetings[Math.floor(Math.random() * greetings.length)];
}

/**
 * Natural conversational variations for Live Online Class Opening (Step 1, Step 2, Step 3).
 * Starts with Good morning / Good afternoon / Good night, checks audio & screen clarity,
 * adds natural live online classroom chatter, tells students to grab their notebook, pen, and paper,
 * and asks for doubts from the previous class.
 */
function getLiveClassOpeningNarration(courseName, timeOfDay) {
  const cleanCourse = (courseName || 'today\'s class').trim();
  const greeting = getTimeGreeting(timeOfDay);
  const variations = [
    `${greeting} everyone, can you hear my voice clearly and see my screen? Okay, great! Thank you for confirming in the chat. How are you all doing today? Hope you're doing great and settled in! Please keep your mics muted if you're not speaking so there's no background noise. Also, before we start, everyone please take your notebook, pen, and paper so you can take notes during today's session. Now, before we jump into today's topic on ${cleanCourse}, does anyone have any doubts from our previous class? If you have any questions from yesterday's session, feel free to ask now.`,
    `${greeting} students, quick check before we begin: can you hear my audio clearly and see my screen? Awesome, thank you! How's everyone doing today? Hope you're all having a good day! Take a quick moment to settle in, keep your mics on mute, and grab your notebook, pen, and paper for taking notes. Alright, before we move into ${cleanCourse}, are there any doubts or questions from our previous class? If anything was unclear from last time, you can ask right now.`,
    `${greeting} everyone, can you hear me clearly and is my screen visible to you? Okay, perfect! Looks like audio and screen are clear. How are you all doing today? Hope everyone is doing well and ready to learn. Please keep your note, pen, and paper ready beside you to jot down key points. Now, before we dive into ${cleanCourse}, does anyone have any doubts from yesterday's class? Feel free to unmute or drop them in the chat.`,
    `${greeting} everyone, can you hear my voice properly and see my screen? Alright, thank you, great! How are you doing today? Hope everyone is feeling energetic! Just make sure your mics are muted when not speaking, and go ahead and get your notebook, pen, and paper ready for taking notes. So, before we get into ${cleanCourse}, did anyone have any doubts or questions from what we covered in our previous class? You can go ahead and ask now.`
  ];
  return variations[Math.floor(Math.random() * variations.length)];
}

/**
 * Natural variations for Step 4: Energetic Class Kickoff & Transition to Today's Topic.
 */
function getTransitionToTopicNarration(courseName, subtopic) {
  const target = (subtopic || courseName || 'today\'s topic').trim();
  const variations = [
    `Okay students, if there are no more doubts, come on, let's get started with our today's class! Make sure your pen and paper are ready, and let's dive into ${target}.`,
    `Alright everyone, since there are no doubts, come on, let's start today's class! Keep your notebook ready as we explore ${target}.`,
    `Great! Looks like everything from yesterday is clear. Come on students, let's get started with our today's class on ${target}.`,
    `Okay everyone, all settled with your notes? If there are no doubts, come on, let's get today's class started and jump straight into ${target}.`
  ];
  return variations[Math.floor(Math.random() * variations.length)];
}

/**
 * Determines the logical next class topic based on current topic and user subtopics.
 */
function getNextClassTopic(topic, subtopic, userSubtopics = []) {
  const cleanTopic = (topic || '').trim().toLowerCase();
  const cleanSub = (subtopic || '').trim().toLowerCase();
  const subList = Array.isArray(userSubtopics) ? userSubtopics.map(s => s.trim()).filter(Boolean) : [];

  // 1. If user provided a list of subtopics, find current subtopic and pick the next one
  if (subList.length > 1) {
    const currentIdx = subList.findIndex(s => s.toLowerCase() === cleanSub || cleanSub.includes(s.toLowerCase()));
    if (currentIdx !== -1 && currentIdx < subList.length - 1) {
      return subList[currentIdx + 1];
    }
  }

  // 2. Domain-based logical curriculum progressions
  if (/if\s+statement|condition/i.test(cleanSub) || (/python/i.test(cleanTopic) && /if|condition/i.test(cleanSub))) {
    return 'Loops and Iterative Processing (for & while loops)';
  }
  if (/loop|iteration|while|for\s+in/i.test(cleanSub)) {
    return 'Functions, Modular Scope & Return Values';
  }
  if (/function|scope|def\b/i.test(cleanSub)) {
    return 'Data Structures (Lists, Dictionaries, and Tuples)';
  }
  if (/list|array/i.test(cleanSub)) {
    return 'Dictionaries, Sets & Key-Value Lookups';
  }
  if (/dict|hash/i.test(cleanSub)) {
    return 'Object-Oriented Programming (Classes & Objects)';
  }
  if (/class|object|oop/i.test(cleanSub)) {
    return 'Inheritance, Polymorphism & Encapsulation';
  }
  if (/sql|select|query/i.test(cleanSub)) {
    return 'SQL Table Joins & Aggregation Functions (GROUP BY, HAVING)';
  }
  if (/join|table/i.test(cleanSub)) {
    return 'Database Indexing, Transactions & ACID Properties';
  }
  if (/react|component/i.test(cleanSub)) {
    return 'State Management and React Hooks (useState & useEffect)';
  }
  if (/network|tcp|ip/i.test(cleanSub)) {
    return 'HTTP/HTTPS Handshakes, REST APIs & Socket Communication';
  }

  // 3. Subject-level default pillars
  const defaultSubs = getDefaultSubtopicsForTopic(topic);
  const foundIdx = defaultSubs.findIndex(s => s.toLowerCase().includes(cleanSub) || cleanSub.includes(s.toLowerCase()));
  if (foundIdx !== -1 && foundIdx < defaultSubs.length - 1) {
    return defaultSubs[foundIdx + 1];
  }

  return `Advanced Applications and Hands-on Projects in ${topic}`;
}

/**
 * Natural variations for Closing Step 1 (Summary), Step 2 (Next Class Preview), Step 3 (Doubts Inquiry).
 */
function getClosingSummaryNarration(topic, subtopic, nextTopic) {
  const t = (subtopic || topic || 'today\'s concepts').trim();
  const nextT = (nextTopic || 'our next topic').trim();
  const variations = [
    `So today, we learned about ${t}, went through the core mechanics, practical code implementation, and real-world scenarios. In our next class, we will be looking at ${nextT}. Now, before we finish, does anyone have any doubts about what we learned today? Feel free to ask!`,
    `Alright, so today we explored ${t}, how it works under the hood, and how to apply it in real-world systems. In the next class, we will be diving into ${nextT}. Before we wrap up, does anyone have any questions or doubts about today's lesson? You can ask right now.`,
    `So to wrap up, today we covered ${t} step by step with practical examples and case studies. For our next class, we'll continue our journey with ${nextT}. Before we conclude today's session, does anyone have any doubts from today's class? Feel free to unmute or ask in the chat.`
  ];
  return variations[Math.floor(Math.random() * variations.length)];
}

/**
 * Natural variations for Closing Step 5: Natural Goodbye.
 */
function getClosingGoodbyeNarration() {
  const variations = [
    `Okay, looks like everything was clear to everyone! That's it for today. Thank you everyone, have a great day, and see you all in the next class!`,
    `Alright then, looks like there are no doubts! Let's wrap up here for today. Practice what we learned, have a wonderful day, and see you all tomorrow!`,
    `Okay, awesome! That brings us to the end of today's live class. Thank you so much everyone for your time, and see you in the next session!`
  ];
  return variations[Math.floor(Math.random() * variations.length)];
}

/**
 * Generates an authentic live online class opening greeting for normal (non-demo) classes.
 * Greets students, asks how they are, checks audio/screen clarity, and asks for doubts from previous class.
 * @param {string} courseName
 * @returns {string}
 */
function getNormalClassOpeningGreeting(courseName) {
  return getLiveClassOpeningNarration(courseName);
}

function setOpeningSlideVisual(slide, className) {
  slide.heading = "Welcome to Today's Class";
  slide.subheading = className || 'Class Session';
  slide.bullets = [];
  slide.app = 'ppt';
  slide.isPPT = true;
  slide.isCode = false;
  slide.isDiagram = false;
  slide.mermaid = '';
  slide.board = null;
  slide.strokes = [];
  slide.imagePath = '';
  slide.imageUrl = '';
  if (slide.visual) slide.visual.enabled = false;
  slide.realWorldVisual = { enabled: false };
  slide.realWorldVisualTiming = { enabled: false, appearAtSecond: 0, triggerPhrase: '' };
}

/**
 * Default subtopics for core subject pillars in demo class roadmaps.
 * @param {string} topic
 * @returns {string[]}
 */
function getDefaultSubtopicsForTopic(topic) {
  const t = (topic || '').toLowerCase();
  if (/data\s*analyst|data\s*analytics|data\s*science/i.test(t)) {
    return [
      'Data Collection & Cleaning (Handling Real-World Datasets)',
      'Relational Databases & SQL Query Optimization',
      'Python for Data Analysis (Pandas DataFrames & Filtering)',
      'Exploratory Data Analysis & Statistical Modeling',
      'Business Intelligence Dashboards & Actionable Insights'
    ];
  }
  if (/python/i.test(t)) {
    return [
      'Syntax, Data Types & Variables',
      'Conditional Logic & Decision Making (if-elif-else)',
      'Loops & Iterative Processing',
      'Functions & Modular Architecture',
      'Data Structures (Lists, Dictionaries, Tuples)'
    ];
  }
  if (/web|javascript|full\s*stack|frontend/i.test(t)) {
    return [
      'Semantic HTML & Responsive CSS Architecture',
      'JavaScript Core Mechanics & DOM Manipulation',
      'Asynchronous Programming & Fetch APIs',
      'Backend REST APIs with Node.js & Express',
      'Database Integration & Production Deployment'
    ];
  }
  return [
    `Fundamentals & Architecture of ${topic}`,
    `Core Syntax, Rules & Mechanics`,
    `Hands-On Programming Implementation`,
    `Production System Design & Scalability`,
    `Real-World Case Studies & Industry Applications`
  ];
}

/**
 * Constructs an explicit, numbered scene-by-scene syllabus for the lesson.
 * This ensures that for a multi-topic 60m course, every single subtopic is given
 * dedicated deep-dive scenes, diagrams, real-world applications, and recap.
 */
function createBatchSyllabus(topic, userSubtopics, totalScenes, targetWordsPerScene, domain, isDemoClass = false) {
  const syllabus = [];
  const rawTopic = (topic || 'Core Subject').trim();
  const rawSubtopicsStr = Array.isArray(userSubtopics) ? userSubtopics.join(' ') : '';
  const detectedDemo = Boolean(isDemoClass) || /demo\s*class|demo\s*session|demo\s*lecture|\bdemo\b/i.test(`${rawTopic} ${rawSubtopicsStr}`);
  const cleanTopic = rawTopic.replace(/\bdemo\s*(class|session|lecture)?\b/gi, '').replace(/\s{2,}/g, ' ').trim() || rawTopic;

  // Filter out any subtopics that are just "demo class" strings
  const filteredUserSubtopics = (Array.isArray(userSubtopics) ? userSubtopics : [])
    .filter(st => !/^\s*demo(\s*class|\s*session|\s*lecture)?\s*$/i.test(st));

  const subtopics = filteredUserSubtopics.length > 0 
    ? filteredUserSubtopics 
    : getDefaultSubtopicsForTopic(cleanTopic);

  if (detectedDemo) {
    // -------------------------------------------------------------
    // DEMO CLASS SYLLABUS:
    // Scene 1: Instructor Intro (Mohan's Welcome & Credentials)
    // Scene 2: Domain Overview & Core Curriculum Roadmap
    // Scene 3: Chosen Programming Topic Deep Dive (Mechanics + Cinema Analogy)
    // Scene 4: Hands-On Programming in VS Code (Executable Source Code)
    // Scene 5: Real-World Visual System Case Study
    // Scene 6: Demo Conclusion & Course Action Plan
    // (For >6 scenes, intermediate topics cycle modularly)
    // -------------------------------------------------------------
    const deepDiveTopic = subtopics[2] || subtopics[0] || `Core Programming with ${cleanTopic}`;

    // Scene 1: Instructor Introduction
    syllabus.push({
      sceneIndex: 1,
      heading: "Welcome to Today's Class",
      subheading: cleanTopic,
      bullets: [],
      teachingStage: 'introduction',
      sceneType: 'introduction',
      targetWords: 180,
      guidance: `CRITICAL MANDATORY INSTRUCTOR INTRO FOR DEMO CLASS:
Scene 1 is Instructor Mohan's personal welcome speech.
Spoken Narration MUST be exactly:
"${getMohanInstructorIntroNarration(cleanTopic)}"
Opening slide visual must contain only the title "Welcome to Today's Class" and the class name "${cleanTopic}" as its subtitle. Do not add bullets, checklists, or instructor credentials to the slide.
isCode: false, isDiagram: false, realWorldVisual.enabled: false.`
    });

    // Scene 2: Domain Overview & Curriculum Roadmap
    syllabus.push({
      sceneIndex: 2,
      heading: cleanTopic,
      subheading: 'Domain Overview & Core Curriculum Roadmap',
      teachingStage: 'concept_explanation',
      sceneType: 'concept',
      targetWords: targetWordsPerScene,
      guidance: `Introduce the domain of "${cleanTopic}". Explain why modern technology and businesses depend on it, what problems it solves in industry, and present the 4 to 5 major pillars that make up this professional curriculum:
${subtopics.slice(0, 5).map((st, idx) => `${idx + 1}. ${st}`).join('\n')}
Explain that students will master every one of these pillars in the upcoming course, and announce that for today's demo class, we will immediately jump into a deep-dive hands-on programming topic: "${deepDiveTopic}"!`
    });

    // Allocate intermediate scenes (from Scene 3 up to totalScenes - 1)
    const remainingScenesCount = Math.max(1, totalScenes - 3); // excluding scene 1, 2, and last scene
    if (remainingScenesCount === 1) {
      syllabus.push({
        sceneIndex: 3,
        heading: cleanTopic,
        subheading: `Hands-On Programming: ${deepDiveTopic}`,
        teachingStage: 'example',
        sceneType: 'code',
        targetWords: targetWordsPerScene,
        guidance: `Provide complete, clean, executable source code for "${deepDiveTopic}" in VS Code. Provide ONLY pure programming language code (pure code only, without any shell or terminal command lines).`
      });
    } else if (remainingScenesCount === 2) {
      syllabus.push({
        sceneIndex: 3,
        heading: cleanTopic,
        subheading: `Deep-Dive: ${deepDiveTopic} - Mechanics & Logic`,
        teachingStage: 'concept_explanation',
        sceneType: 'concept',
        targetWords: targetWordsPerScene,
        guidance: `First explain the inner mechanics, syntax, rules, and logic behind ${deepDiveTopic}. THEN introduce an intuitive Indian cinema dilemma analogy in spoken audio. Whiteboard bullets must be clean technical rules!`
      });
      syllabus.push({
        sceneIndex: 4,
        heading: cleanTopic,
        subheading: `Hands-On Programming: ${deepDiveTopic} in VS Code`,
        teachingStage: 'example',
        sceneType: 'code',
        targetWords: targetWordsPerScene,
        guidance: `Provide complete, clean, executable source code for ${deepDiveTopic} matching fileName (e.g. main.py or index.js) in VS Code. In "code", provide ONLY pure programming language code without any terminal command lines.`
      });
    } else if (remainingScenesCount === 3) {
      // Standard 6-scene Demo Class (5-7 mins):
      syllabus.push({
        sceneIndex: 3,
        heading: cleanTopic,
        subheading: `Deep-Dive: ${deepDiveTopic} - Mechanics & Logic`,
        teachingStage: 'concept_explanation',
        sceneType: 'concept',
        targetWords: targetWordsPerScene,
        guidance: `First explain the inner mechanics, syntax, rules, and logic behind ${deepDiveTopic}. THEN introduce an intuitive Indian cinema dilemma analogy (e.g. Vikram Vedha for if-else, Maanaadu for loops, Jailer for functions) in spoken audio. Whiteboard bullets must be clean technical rules!`
      });
      syllabus.push({
        sceneIndex: 4,
        heading: cleanTopic,
        subheading: `Hands-On Implementation: ${deepDiveTopic} in VS Code`,
        teachingStage: 'example',
        sceneType: 'code',
        targetWords: targetWordsPerScene,
        guidance: `Provide complete, clean, executable source code snippet (6 to 15 lines) matching fileName (e.g. main.py or index.js) in VS Code. In "code", provide ONLY pure programming language code without any terminal command lines or shell commands.`
      });
      syllabus.push({
        sceneIndex: 5,
        heading: cleanTopic,
        subheading: `Production Architecture & Real-World Case Study`,
        teachingStage: 'real_world_application',
        sceneType: 'concept',
        targetWords: targetWordsPerScene,
        guidance: `Provide an industry-grade real-world visual scenario with realWorldVisual.enabled = true. In spoken audio, FIRST thoroughly describe the visual diagram on screen, and THEN connect it to a high-stakes real-world production incident or Indian system (e.g. DigiYatra, UPI, ISRO Chandrayaan-3, IRCTC Tatkal).`
      });
    } else {
      // Multi-scene Demo Class (10m, 15m, 30m, 40m, 60m):
      const modularCycle = ['concept_explanation', 'technical_visual', 'example', 'real_world_application'];
      for (let i = 0; i < remainingScenesCount; i++) {
        const sceneNum = i + 3;
        const subIdx = Math.floor((i / remainingScenesCount) * subtopics.length);
        const currentSubtopic = subtopics[Math.min(subIdx, subtopics.length - 1)];
        const stage = modularCycle[i % modularCycle.length];

        let visualFocus = '';
        let sceneType = 'concept';
        if (stage === 'concept_explanation') {
          visualFocus = `
MANDATORY DEEP CONCEPT EXPLANATION STRUCTURE:

In the spoken AUDIO narration, explain the concept thoroughly
using the following five elements in a natural teaching sequence:

1. CONCEPT DEFINITION:
Clearly explain what "${currentSubtopic}" means in simple language.
Do not assume that students already understand the concept.

2. WHY IT IS NEEDED:
Explain why this concept was introduced, what problem it solves,
and why students or developers need it.

3. WORKING MECHANISM:
Explain how the concept actually works step by step.
Describe its important rules, logic, syntax, and internal behaviour.
Do not simply list features; explain the reasoning behind them.

4. PRACTICAL EXAMPLE:
Give a relevant, understandable example.
Walk through the example step by step and explain its result.

5. REAL-WORLD APPLICATION:
Connect the concept to a genuine industry or everyday use case.
Explain how and why the concept is useful in that situation.

After explaining these five elements, introduce an intuitive
Indian cinema analogy when it genuinely helps students understand
the concept. Explain the connection clearly.

IMPORTANT:
- Use simple, natural, conversational English.
- Explain each element with sufficient detail.
- Do not repeat the same idea just to increase narration length.
- Do not invent technical facts or misleading examples.
- Keep PowerPoint bullets concise and professional.
- The spoken narration must provide the actual detailed teaching.
`;
sceneType = 'concept';
        } else if (stage === 'technical_visual') {
          visualFocus = 'Must provide an interactive whiteboard diagram or technical flow representing the concept architecture.';
          sceneType = 'diagram';
        } else if (stage === 'example') {
          visualFocus = 'Provide executable code example with clean comments in VS Code.';
          sceneType = 'code';
        } else if (stage === 'real_world_application') {
          visualFocus = 'Provide an industry-grade real-world visual scenario with realWorldVisual enabled. In spoken audio, FIRST explain the diagram/image on screen, and THEN connect it to a high-stakes real-world incident or Indian/Tamil famous pioneer.';
          sceneType = 'concept';
        }

        syllabus.push({
          sceneIndex: sceneNum,
          heading: cleanTopic,
          subheading: currentSubtopic,
          teachingStage: stage,
          sceneType,
          targetWords: targetWordsPerScene,
          guidance: `Teaching module on "${currentSubtopic}". Stage: ${stage}. ${visualFocus} Teach naturally and thoroughly for an advanced learner.`
        });
      }
    }

    // Final Scene: Demo Class Conclusion & Roadmap
    syllabus.push({
      sceneIndex: totalScenes,
      heading: cleanTopic,
      subheading: 'Demo Class Conclusion & Course Roadmap',
      teachingStage: 'recap',
      sceneType: 'summary',
      targetWords: Math.max(160, Math.min(260, targetWordsPerScene)),
      guidance: `Synthesize today's demo class. Summarize instructor Mohan's welcome, the curriculum roadmap, our deep dive into ${deepDiveTopic}, the live VS Code coding demo, and the real-world production case study. Provide an inspiring call to action encouraging students to join the full course with instructor Mohan.`
    });

    return syllabus;
  }

  const nextTopic = getNextClassTopic(cleanTopic, subtopics[0] || cleanTopic, subtopics);

  // ── SECTION 1: OPENING SEQUENCE (Before Starting the Topic) ──────────────
  // Scene 1: Audio and Screen Check + Natural Greetings + Previous Class Doubt Interaction
  syllabus.push({
    sceneIndex: 1,
    heading: "Welcome to Today's Class",
    subheading: cleanTopic,
    bullets: [],
    teachingStage: 'introduction',
    sceneType: 'opening_greeting',
    targetWords: 80,
    guidance: `CRITICAL MANDATORY LIVE ONLINE CLASS OPENING SEQUENCE:
This video MUST behave like a real human teacher conducting a live online class.
Step 1 (Time Greeting + Audio & Screen Check): Start the narration with a natural time-of-day greeting — either "Good morning", "Good afternoon", or "Good night" (we will make this time-dependent later, so pick one naturally like "Good morning, everyone!" or "Good afternoon, students!" or "Good night, everyone!") — immediately followed by checking whether students can hear and see you (e.g. "Good morning everyone! Can you hear my voice clearly and see my screen?").
After the audio and screen check question, leave five seconds of complete silence before continuing. This pause is inserted into the audio; do not speak during it or say that you are pausing.
Step 2 (Normal Live Online Class Words + Notebook, Pen & Paper Reminder): Continue naturally with everyday live online classroom talk (e.g. "Okay, great, thank you for confirming in the chat! How are you all doing today? Hope everyone is settled in. Please keep your mics muted unless you have a question."). Then explicitly tell students to grab their notebook, pen, and paper for taking notes (e.g. "Before we start, please take your notebook, pen, and paper so you can take notes during today's class.").
Step 3 (Previous Class Doubt Interaction): Ask students whether they have any doubts from the previous class (e.g. "Now, before we start today's topic on ${cleanTopic}, does anyone have any doubts from the previous class? If you have any questions from yesterday's session, you can ask now.").
Opening slide visual must contain only the title "Welcome to Today's Class" and the class name "${cleanTopic}" as its subtitle. Do not add bullets or a checklist; keep the audio and screen check in the spoken narration.
Spoken Narration MUST use simple, friendly, conversational English with natural fillers ("Okay,", "So,", "Alright,").`
  });

  // Scene 2: Real 15-Second Silence Pause
  syllabus.push({
    sceneIndex: 2,
    heading: cleanTopic,
    subheading: 'Q and A 🤔',
    teachingStage: 'introduction',
    sceneType: 'silence_pause',
    isSilencePause: true,
    pauseDuration: 15.0,
    targetWords: 0,
    guidance: `CRITICAL MANDATORY 15-SECOND SILENCE PAUSE:
This scene represents an exact 15-second real silence in the video timeline while the teacher stops speaking and waits for students to ask doubts from the previous class.
Spoken narration MUST be an EMPTY STRING: "". DO NOT output any speech, DO NOT say "Wait 15 seconds", DO NOT explain anything. Spoken narration MUST be strictly "".
PowerPoint presentation text:
- Q and A 🤔
- Feel free to unmute your microphone or ask in the chat`
  });

  // Scene 3: Transition to Today's Topic
  syllabus.push({
    sceneIndex: 3,
    heading: cleanTopic,
    subheading: `Today's Topic: ${cleanTopic} Overview`,
    teachingStage: 'introduction',
    sceneType: 'hook',
    targetWords: Math.max(90, Math.min(180, targetWordsPerScene)),
    guidance: `CRITICAL MANDATORY STEP 4 CLASS KICKOFF & TRANSITION TO TODAY'S TOPIC:
Start the narration immediately after the 15-second pause with an energetic, natural live-class opening before diving into the topic — remind everyone to have their note, pen, and paper ready and kick off the class with phrases like:
"Okay students, if there are no more doubts, come on, let's get started with our today's class!"
Then introduce today's topic "${cleanTopic}" and outline why it is essential, what problem it solves in industry, and our roadmap for today.`
  });

  // ── SECTION 2: MAIN TEACHING SECTION ─────────────────────────────────────
  // Allocate intermediate scenes (Scene 4 up to totalScenes - 3)
  const remainingScenesCount = Math.max(1, totalScenes - 6);
  let assignedStages = [];

  if (remainingScenesCount === 1) {
    assignedStages = ['concept_explanation'];
  } else if (remainingScenesCount === 2) {
    assignedStages = ['concept_explanation', 'real_world_application'];
  } else if (remainingScenesCount === 3) {
    assignedStages = ['concept_explanation', 'technical_visual', 'real_world_application'];
  } else if (remainingScenesCount === 4) {
    assignedStages = ['concept_explanation', 'technical_visual', 'example', 'real_world_application'];
  } else {
    const modularCycle = ['concept_explanation', 'technical_visual', 'example', 'real_world_application'];
    assignedStages = [];
    for (let sIdx = 0; sIdx < remainingScenesCount; sIdx++) {
      assignedStages.push(modularCycle[sIdx % modularCycle.length]);
    }
  }

  for (let i = 0; i < remainingScenesCount; i++) {
    const sceneNum = i + 4;
    // Map to user subtopic
    const subIdx = Math.floor((i / remainingScenesCount) * subtopics.length);
    const currentSubtopic = subtopics[Math.min(subIdx, subtopics.length - 1)];
    const stage = assignedStages[i];

    let visualFocus = '';
    let sceneType = 'concept';
    if (stage === 'concept_explanation') {
      visualFocus = 'First deep-dive into the inner mechanics, syntax, rules, and logic behind the concept. THEN, in the same spoken AUDIO narration, introduce an intuitive Indian cinema dilemma analogy (e.g. Vikram Vedha for if-else, Maanaadu for loops, Jailer for functions) explaining how that movie scene relates directly to the programming concept. DO NOT write movie storylines in PowerPoint bullets—bullets must remain clean, professional technical rules!';
      sceneType = 'concept';
    } else if (stage === 'technical_visual') {
      visualFocus = 'Must provide an interactive whiteboard diagram or technical flow in MS Paint representing the concept architecture.';
      sceneType = 'diagram';
    } else if (stage === 'example') {
      visualFocus = domain === 'PROGRAMMING' 
        ? 'Provide executable code example with clean comments in VS Code.' 
        : 'Provide a concrete visual walkthrough example.';
      sceneType = domain === 'PROGRAMMING' ? 'code' : 'concept';
    } else if (stage === 'real_world_application' || stage === 'real_world_annotation') {
      visualFocus = 'Provide an industry-grade real-world visual scenario in PowerPoint (2-column layout) with realWorldVisual enabled. In the spoken AUDIO narration, FIRST thoroughly explain the diagram/image on screen, and THEN connect it to a high-stakes real-world incident or Indian/Tamil famous pioneer (e.g. UPI, IRCTC Tatkal, ISRO Chandrayaan-3, Aadhaar, Ramanujan, Kalam). Keep PowerPoint bullets focused on clean architectural takeaways!';
      sceneType = 'concept';
    }

    syllabus.push({
      sceneIndex: sceneNum,
      heading: cleanTopic,
      subheading: currentSubtopic,
      teachingStage: stage,
      sceneType,
      targetWords: targetWordsPerScene,
      guidance: `Teaching module on "${currentSubtopic}". Stage: ${stage}. ${visualFocus} Teach naturally and thoroughly like a human teacher.`
    });
  }

  // ── SECTION 3: CLOSING SEQUENCE (After Lesson Completion) ────────────────
  // Scene totalScenes - 2: Summarize Today's Lesson + Introduce Next Class Topic + Ask for Doubts
  syllabus.push({
    sceneIndex: totalScenes - 2,
    heading: cleanTopic,
    subheading: 'Lesson Summary & Next Class Preview',
    teachingStage: 'recap',
    sceneType: 'summary',
    targetWords: Math.max(90, Math.min(180, targetWordsPerScene)),
    guidance: `CRITICAL MANDATORY CLOSING SEQUENCE:
Step 1 (Summarize Today's Lesson): Briefly summarize what was taught today in a friendly, conversational way: "So today, we learned about ${cleanTopic}..."
Step 2 (Introduce Next Class Topic): Tell the students what will be covered in the next session: "${nextTopic}" (e.g. "In our next class, we will be looking at ${nextTopic}...").
Step 3 (Ask for Doubts on Today's Lesson): Ask students if they have any doubts about what we learned today: "Before we finish, does anyone have any doubts about what we learned today? Feel free to ask!"
PowerPoint bullets:
- Today's Summary: Core Practical Takeaways
- Next Class Topic: ${nextTopic}
- Doubts on Today's Session: Feel free to ask`
  });

  // Scene totalScenes - 1: Real 10-Second Silence Pause
  syllabus.push({
    sceneIndex: totalScenes - 1,
    heading: cleanTopic,
    subheading: 'Q and A 🤔',
    teachingStage: 'recap',
    sceneType: 'silence_pause',
    isSilencePause: true,
    pauseDuration: 10.0,
    targetWords: 0,
    guidance: `CRITICAL MANDATORY 10-SECOND SILENCE PAUSE:
This scene represents an exact 10-second real silence in the video timeline while the teacher stops speaking completely and waits for students to ask questions about today's lesson.
Spoken narration MUST be an EMPTY STRING: "". DO NOT output any speech. Narration MUST be strictly "".
PowerPoint presentation text:
- Q and A 🤔
- Feel free to unmute your microphone or ask in the chat`
  });

  // Scene totalScenes: Natural Goodbye & Class Wrap-up
  syllabus.push({
    sceneIndex: totalScenes,
    heading: cleanTopic,
    subheading: 'Session Complete | Thank You!',
    teachingStage: 'recap',
    sceneType: 'closing_goodbye',
    targetWords: 40,
    guidance: `CRITICAL MANDATORY STEP 5 NATURAL GOODBYE:
After the 10-second silence, end the class naturally and casually:
"Okay, that's it for today. Thank you everyone, and see you in the next class!"
(or "Alright then, let's wrap up here. Have a great day, and see you all tomorrow!").
PowerPoint bullets:
- Class Session Complete
- Practice today's concepts before our next class
- See you in the next session!`
  });

  return syllabus;
}

/**
 * Builds the focused pedagogical prompt for a batch of scenes.
 */
function buildBatchPrompt(topic, batchSyllabus, totalCourseScenes, durationMinutes, domain, isDemoClass = false) {
  const domainStrategy = getDomainTeachingStrategy(domain);

  const hasIntroScene = batchSyllabus.some(s => s.sceneIndex === 1 && /instructor\s*intro|welcome/i.test(s.subheading));
  const isDemo = Boolean(isDemoClass) || hasIntroScene;
  const demoClassInstructions = isDemo ? `
7. DEMO CLASS SPECIAL INSTRUCTIONS (INSTRUCTOR MOHAN & HANDS-ON CODING):
   - SCENE 1 (INSTRUCTOR WELCOME & SELF-INTRODUCTION):
     * The spoken narration MUST be Instructor Mohan's authentic speech:
       "${getMohanInstructorIntroNarration(topic)}"
     * The opening slide may show only "Welcome to Today's Class" as its heading and "${topic}" as its subtitle. Do not add bullets or instructor credentials to the slide.
     * isCode: false, isDiagram: false, realWorldVisual: { enabled: false }.
   - SCENE 2 (DOMAIN OVERVIEW & ROADMAP):
     * Explain what the domain "${topic}" is, why modern industries rely on it, and outline the 4 to 5 major pillars that make up this professional curriculum.
     * Conclude the narration by announcing that for today's demo class, we will immediately dive deep into a hands-on programming topic!
   - CODE SCENES (MANDATORY VS CODE HANDS-ON):
     * Must be a real programming topic implemented in VS Code (e.g. Python, SQL, JavaScript).
     * Set isCode: true, sceneType: "code", and provide the complete runnable source code in "code".
     * CRITICAL: In "code", provide ONLY pure programming language code to be typed into the editor. DO NOT include shell/terminal command lines (such as 'python main.py', 'pip install', 'npm ...'), or CLI instructions anywhere in "code" or in comments!
` : '';

  const sceneSpecs = batchSyllabus.map(s => {
    return `### SCENE ${s.sceneIndex} of ${totalCourseScenes}:
- Heading: "${s.heading}"
- Subheading: "${s.subheading}"
- Stage: "${s.teachingStage}" (Type: "${s.sceneType}")
- Target Narration Word Count: ${s.targetWords} words (CRITICAL: write in-depth narration matching this word count; DO NOT summarize or write short 20-word snippets!)
- Pedagogical Objective: ${s.guidance}`;
  }).join('\n\n');

  return `You are an elite educational instructor and senior software engineer designing scenes for a high-production educational video course on "${topic}".
Total Course Duration: ${durationMinutes} Minutes across ${totalCourseScenes} Comprehensive Scenes.
Domain: ${domain}

${domainStrategy}

YOUR ASSIGNMENT:
Generate the JSON scene definitions for the following ${batchSyllabus.length} scenes (Scenes ${batchSyllabus[0].sceneIndex} to ${batchSyllabus[batchSyllabus.length - 1].sceneIndex} of ${totalCourseScenes}):

${sceneSpecs}

STRICT NARRATION & TEACHING GUIDELINES:
1. HUMAN TEACHER CONDUCTING A LIVE ONLINE CLASS:
   - The teacher MUST behave like a real human teacher conducting a live online class (Zoom / Google Meet).
   - Communicate naturally with students, using simple, friendly, conversational English rather than overly professional or formal language.
   - ABSOLUTELY AVOID overly professional or corporate greetings:
     * NEVER say "A very warm welcome to this session."
     * NEVER say "Greetings, esteemed learners."
     * NEVER say "I am delighted to welcome you all."
     * NEVER sound robotic, stiff, or corporate!
   - THREE CLEAR TEACHING FLOW SECTIONS (EVERY VIDEO MUST FOLLOW THIS):
     * SECTION 1: OPENING SEQUENCE (Before starting topic):
       - Scene 1 (Audio & Screen Check + Natural Greetings + Previous Class Doubt Interaction):
         Step 1: Start with "Good morning", "Good afternoon", or "Good night" + audio/screen check question: "Good morning everyone! Can you hear my voice clearly and see my screen?"
         Step 2: Add normal live online class words and tell students to get their notebook, pen, and paper: "Okay, great, thanks for confirming in the chat! Hope you're doing great today. Please keep your mics muted so there's no disturbance, and everyone grab your notebook, pen, and paper for taking notes."
         Step 3: Previous class doubt inquiry: "Now, before we start today's topic on ${topic}, does anyone have any doubts from our previous class? If you have any questions from yesterday's session, feel free to ask now!"
       - Scene 2 (Exact 15-Second Silence Pause):
         Stop speaking completely. Narration MUST be strictly an empty string: "". No voice-over for 15 seconds. Timeline preserved in video.
       - Scene 3 (Transition to Today's Topic):
         Step 4: Kick off the class enthusiastically before moving to the topic: "Okay students, if there are no more doubts, come on, let's get started with our today's class!" Then introduce the topic and session roadmap.
     * SECTION 2: MAIN TEACHING SECTION:
       - Explain concepts with intuition, simple real-world dilemmas, and cinema analogies in spoken audio.
       - Whiteboard drawings in MS Paint.
       - Clean, runnable executable code in VS Code with exact terminal output.
       - Real-world case study images in PowerPoint (2-column layout).
     * SECTION 3: CLOSING SEQUENCE (After lesson completion):
       - Scene N-2 (Summary + Next Class Preview + Doubts Inquiry):
         Step 1: Summarize today's lesson in conversational English: "So today, we learned about..."
         Step 2: Introduce next class topic: "In our next class, we will be looking at..."
         Step 3: Ask for doubts on today's lesson: "Before we finish, does anyone have any doubts about what we learned today? Feel free to ask!"
       - Scene N-1 (Exact 10-Second Silence Pause):
         Stop speaking completely. Narration MUST be strictly an empty string: "". No voice-over for 10 seconds.
       - Scene N (Natural Goodbye):
         Step 5: Natural Goodbye: "Okay, that's it for today. Thank you everyone, and see you in the next class!"
   - NATURAL HUMAN HESITATION & SPEECH CADENCE (AUDIO NARRATION ONLY):
     * Speak like an authentic, highly engaging human teacher in a live online classroom.
     * Naturally generate realistic hesitation fillers into the spoken narration such as "Um...", "Hm...", "Ah,", "Um,", or "Hm," and conversational transitions like "Okay, so", "Now see,", "Alright,".
     * STRICT SPELLING RULE: Use ONLY single 'm' fillers: "Um...", "Hm...", "Ah,", "Um,", "Hm,". NEVER use double 'mm' fillers ("Umm", "Hmm")!
     * WHITEBOARD & SCREEN DISPLAY RULE (ZERO FILLERS ON SCREEN):
       - Visual screen content ("bullets", "code", "heading", "subheading", whiteboard drawings, diagrams) MUST NEVER contain ANY natural hesitation fillers or thinking sounds! Keep all on-screen text 100% clean, professional, concise, and technical.
       - Natural hesitation fillers belong EXCLUSIVELY in the spoken audio "narration"!
   - Use one-way teaching: ask rhetorical questions and immediately explain them ("Why do we need this? Because without it...").
   - NEVER say "Pause the video", "Comment below", or "Leave your answers in the chat".
2. ACCURATE SLIDE HEADINGS:
   - Use the exact Heading ("${topic}") and Subheading specified for each scene in the syllabus.
   - DO NOT concatenate or paste multiple topics into a single subheading.
3. VISUALS & WHITEBOARD:
   - For technical/architecture scenes, provide structured whiteboard nodes or Mermaid diagrams.
   - For real-world application scenes, set realWorldVisual.enabled = true with clear visual scenarios.
4. CODE SCENES (When sceneType is 'code' or isCode is true):
   - VS Code is ONLY for actual executable programming source code! NEVER put bullet points, descriptions, command lines, or text into VS Code!
   - In "code": Provide the complete, clean, executable source code snippet (6 to 15 lines) matching fileName (e.g. valid Python, JavaScript, Java, C++, HTML/CSS).
   - STRICT MANDATE: In "code", provide ONLY pure programming code to be typed into the editor. ABSOLUTELY DO NOT include command lines, shell commands (e.g., NO 'python main.py', NO 'pip install', NO 'npm ...'), or CLI instructions anywhere in "code" or in code comments!
   - In "codeOutput": Provide the exact terminal stdout result from print()/console.log() when the code executes (or empty string ""). For Matplotlib/visual Python code, do NOT write prose like "A window displaying..."; the backend executes Python with Matplotlib's Agg backend and displays rendered figures automatically.
   - In "bullets": Set to [code] or leave empty [].
5. REAL-WORLD CONNECTIONS & MOVIE ANALOGIES (TWO-TIER PEDAGOGICAL PLACEMENT):
   - TIER 1 (Concept Explanation / Slide 2 & all concept_explanation scenes):
          * MANDATORY FIVE-ELEMENT DEEP EXPLANATION (SPOKEN AUDIO):
       Before introducing any movie analogy, explain the concept using all five elements in a logical teaching sequence:

       1. CONCEPT DEFINITION:
          Clearly explain what the concept means using simple language.

       2. WHY IT IS NEEDED:
          Explain the problem this concept solves and why it is useful.

       3. WORKING MECHANISM:
          Explain how it works step by step, including relevant rules, syntax, and internal logic.

       4. PRACTICAL EXAMPLE:
          Give a relevant example and walk through how it works and what result it produces.

       5. REAL-WORLD APPLICATION:
          Explain one genuine real-world situation where this concept is used and why it is useful there.

     * QUALITY REQUIREMENTS:
       - Explain the reasoning behind each point instead of merely mentioning keywords.
       - Connect each explanation step naturally to the next.
       - Use technically correct information relevant to the requested topic and subtopic.
       - Avoid repetitive sentences, unnecessary filler, and unsupported claims.
       - Use examples appropriate to the student's learning level.
       - The narration must teach the concept, not simply describe its features.

     * Spoken Narration Step 2 (THEN):
       After completing all five explanation elements, smoothly transition to an intuitive Indian cinema reference (e.g. Vikram Vedha for if-else, Maanaadu for loops, Jailer for functions, Anniyan for validation rules, 24 for time/timing, Baahubali for data structures).
     * CONCRETE MOVIE STORYTELLING DIRECTIVE (FOR ALL MOVIES):
       - NEVER speak in vague generalities like "Action A vs Action B", "two paths", or "one truth"!
       - You MUST explain the specific story situation, relevant character, and concrete decision or sequence that represents the technical concept. When the concept involves two alternatives, explicitly explain both choices.
         * Example (Vikram Vedha): Use a recognizable dilemma from the movie only when it accurately represents the concept being taught. Explain the relevant character, situation, condition, and possible outcomes. Clearly connect the character's decision to the programming logic without inventing dialogue or story details.
         *For every movie analogy, explain a specific and recognizable story situation, the relevant character, and the concrete decision or sequence that represents the technical concept. When the concept involves two alternatives, explicitly explain both choices. Do not invent movie scenes or force a two-choice comparison when it does not fit the concept.
     * Notepad Bullets: Strictly clean technical syntax, rules, and logic! NEVER write movie stories or character dialogue on the Notepad (AUDIO ONLY!).
     * Visual: Use a clean technical Notepad callout card for the concept explanation. Keep movie storytelling exclusively in spoken narration. Set realWorldVisual.enabled = false for this concept explanation slide without disabling other technical diagrams or visuals.
    - Keep the Tier 1 real-world application brief and introductory. Reserve the detailed system diagram and extended real-world explanation for the dedicated Tier 2 real_world_application scene. Avoid repeating the same narration.
    - TIER 2 (Real-World Application / Slide 5 & all real_world_application scenes):
     * Visual: Set realWorldVisual.enabled = true with a clean educational system/architecture diagram.
     * CRITICAL AUDIENCE RULE (SIMPLE & RELATABLE FOR SCHOOL & COLLEGE STUDENTS):
       - Explain the real-world application in simple, friendly, crystal-clear everyday English that a 10th-grade school or 1st-year college student can easily understand in 10 seconds!
       - ABSOLUTELY NO dense aerospace, telemetry, or complex academic jargon (avoid words like "telemetry attitude thruster anomalies", "compound boolean heuristics", or "state space evaluation")!
       - Keep it intuitive and relatable (e.g., airport smart gates opening if face matches ticket, stock market pausing if prices drop 10%, payment apps sending money if balance is sufficient).
       - FOCUS ON ONLY ONE SCENARIO PER SLIDE: The narration MUST match the visual diagram on screen exactly. NEVER talk about two different incidents in the same slide (e.g. do NOT talk about Chandrayaan-3 if the diagram shows DigiYatra)!
     * Spoken Narration Step 1 (FIRST): Thoroughly describe and explain the educational visual on screen in simple, clear terms (describe the components, inputs, decision nodes, and outputs).
     * Spoken Narration Step 2 (THEN): Explain one verified real-world application, documented incident, or relevant contribution by a pioneer. Connect it directly to the concept being taught. If a reliable example is unavailable, use a simple realistic application instead of inventing historical facts.
     * Notepad Bullets: Strictly clean architectural principles and engineering takeaways! NEVER write narrative incident prose on Notepad (AUDIO ONLY!).
   - This two-tier pedagogical architecture applies across ALL course durations (5 min, 15 min, 30 min, 40 min, 60 min).
   - Weave these references naturally into the spoken teacher narration! Only set "hasConnection": true on the dedicated real-world application or concept slide.

${realWorldConnectionEngine.getPromptInstructions()}
${demoClassInstructions}
6. VALID JSON ONLY:
   - Return ONLY a JSON array with exactly ${batchSyllabus.length} scene objects conforming to the provided schema.`;
}

/**
 * Domain-specific pedagogical teaching sequence and guidelines.
 */
function getDomainTeachingStrategy(domain) {
  switch (domain) {
    case 'PROGRAMMING':
      return `
DOMAIN: PROGRAMMING CONCEPT
Pedagogical Sequence:
1. Real-world Problem & Intuition (relatable analogy, why this concept exists)
2. Core Principle & Syntax Breakdown (what happens behind the scenes)
3. Basic Working Code Example (clean, 6-10 lines, executable, showing exact output)
4. Step-by-Step Execution & Trace (how data flows line by line, visual trace)
5. Failure Scenario or Common Mistake (e.g., missing base case, off-by-one, null pointer, infinite loop)
6. Real-World Production Use Cases (e.g., file system traversal, parsing, routing, data processing)
7. Best Practices & Final Mental Model Summary
`;

    case 'ALGORITHM':
      return `
DOMAIN: ALGORITHM
Pedagogical Sequence:
1. The Problem: What specific challenge are we trying to solve?
2. Why Naive Approach Fails or Is Inefficient: Establish the motivation.
3. The Core Algorithmic Idea: Intuitive explanation before writing a single line of code.
4. Step-by-Step Algorithm Walkthrough & Diagram: Flowchart or state transition diagram.
5. Concrete Implementation: Clean code snippet demonstrating the algorithm.
6. Execution Trace: Step-by-step state changes on sample input.
7. Time & Space Complexity: Intuitive explanation of efficiency.
8. Real-World Applications & Summary Mental Model.
`;

    case 'DATA_STRUCTURE':
      return `
DOMAIN: DATA STRUCTURE
Pedagogical Sequence:
1. Real-World Physical Analogy (e.g., Stack = cafeteria plates, Queue = ticketing line, Tree = organizational hierarchy).
2. Internal Structure & Memory Layout (how nodes/elements are connected).
3. Visual Diagram: Clear structural Mermaid diagram of the data structure.
4. Core Operations (Insert, Search, Delete, Traverse) with time complexity comparison.
5. Code Implementation Snippet: Concise working implementation.
6. Comparison with Alternative Data Structures (e.g., Array vs Linked List).
7. Real-World Applications & Summary.
`;

    case 'NETWORKING':
      return `
DOMAIN: COMPUTER NETWORKING
Pedagogical Sequence:
1. Real-World Communication Analogy (e.g., postal mail, phone call, restaurant ordering).
2. The Actors & Components (Client, Server, Router, Socket, Protocol).
3. Visual Sequence Diagram: Mermaid sequence diagram showing packet/message flow.
4. Step-by-Step Packet Flow (headers, payloads, state transitions).
5. What Happens When Things Go Wrong? (Packet loss, timeouts, retries, handshake failure).
6. Real-World Services (Netflix streaming, WhatsApp messaging, web browsing).
7. Protocol Comparison & Summary Mental Model.
`;

    case 'DATABASE':
      return `
DOMAIN: DATABASE & DATA STORAGE
Pedagogical Sequence:
1. The Data Problem: Why plain files or disorganized storage fail at scale.
2. Conceptual Structure: Tables, records, keys, relationships.
3. Visual Relationship Diagram: Clean Mermaid diagram showing table relationships or query flow.
4. Concrete SQL / Query Example: Clean query demonstrating the concept with sample tabular output.
5. Execution Mechanics: How the database engine evaluates the operation.
6. Common Mistake or Performance Trap (e.g., missing index, Cartesian product, null values in joins).
7. Real-World Industry Application (Banking transactions, E-commerce inventory, Social feeds) & Summary.
`;

    case 'SYSTEM_ARCHITECTURE':
      return `
DOMAIN: SYSTEM ARCHITECTURE & CLOUD
Pedagogical Sequence:
1. The Scale or Reliability Problem: Single server bottleneck or failure point.
2. Architectural Solution: The new component and its core responsibility.
3. System Architecture Diagram: Mermaid diagram showing request flow between components.
4. Step-by-Step Traffic Flow: How a user request travels through the system.
5. Failure Scenarios & Fault Tolerance: What happens when a node or service goes down?
6. Trade-offs: Latency vs consistency, cost vs reliability.
7. Real-World Systems (e.g., Uber, Amazon, YouTube) & Summary Mental Model.
`;

    case 'MATHEMATICS':
      return `
DOMAIN: MATHEMATICS & THEORETICAL COMPUTER SCIENCE
Pedagogical Sequence:
1. Intuitive Question or Visual Observation.
2. The Core Concept Explained in Plain English without symbols.
3. Visual Representation or Diagram illustrating the concept.
4. The Formula or Definition: Dissecting what every single symbol means.
5. Step-by-Step Walkthrough of a concrete calculation.
6. Where this is applied in computer science, software, or nature.
7. Summary & Intuitive Mental Rule.
`;

    default:
      return `
DOMAIN: EDUCATIONAL CONCEPT
Pedagogical Sequence:
1. Hook & Curiosity: Real-world scenario or thought experiment.
2. Intuition First: Explain what it is and why it exists in simple terms.
3. Real-World Analogy: Relatable physical parallel.
4. Visual Explanation / Diagram: Structural or process diagram.
5. Practical Example & Walkthrough: Step-by-step application.
6. Common Misconceptions & Edge Cases.
7. Real-World Impact & Summary Mental Model.
`;
  }
}

/**
 * Builds the comprehensive pedagogical system prompt.
 */
function buildPedagogicalPrompt(topic, subTopic, plan, domain) {
  const domainStrategy = getDomainTeachingStrategy(domain);

  return `
You are an expert, compassionate human teacher who excels at creating captivating recorded educational video lessons.
You do not speak like an encyclopedia or a chatbot; you speak like a gifted mentor who makes complex ideas feel natural, intuitive, and exciting.

Your mission is to create a complete, scene-by-scene educational script for a pre-recorded educational video.

TOPIC: "${topic}"
SUBTOPIC: "${subTopic || 'Core Principles & Practical Application'}"
TARGET DURATION: ${plan.mins} MINUTES (~${plan.totalTargetWords} words total narration, exactly ${plan.sceneCount} scenes).
LESSON TIER: ${plan.depthTier} (${plan.depthDescription})
CLASSIFIED DOMAIN: ${domain}

================================================================================
AUTHORITATIVE LESSON IDENTITY (HEADING & SUBHEADING RULES)
================================================================================
USER_TOPIC = "${topic}"
USER_SUBTOPIC = "${subTopic || topic}"

USER_TOPIC and USER_SUBTOPIC are authoritative lesson metadata.
Never replace them with creative titles, metaphorical names, or clickbait phrases!

1. HEADING MUST BE DERIVED DIRECTLY FROM USER_TOPIC:
   - For Scene 1, "heading" MUST be exactly "${topic}".
   - For subsequent scenes (Scene 2..N), "heading" MUST remain "${topic}" (or clearly anchored to the topic, e.g. "${topic}").
   - Do NOT creatively rename, summarize, rephrase, or convert the topic into an analogy (e.g. do NOT rename "Networks" into "The Global Postal System of Data" or "Python" into "The Magic Blueprint").

2. SUBHEADING MUST BE DERIVED DIRECTLY FROM USER_SUBTOPIC:
   - For Scene 1, "subheading" MUST be exactly "${subTopic || topic}".
   - For subsequent scenes, "subheading" MUST describe the specific academic/technical concept being covered (e.g. "How Devices Communicate", "Request & Response Flow", "Understanding Network Protocols", "Common Pitfalls", "Summary & Mental Model").
   - Do NOT use metaphorical phrases or analogies as subheadings (e.g. do NOT use "The Digital Restaurant" or "The Power of Blueprints").

3. SEPARATE TEACHING HOOK FROM LESSON TITLE:
   - Lesson Title = User's Topic and Subtopic (accurate, professional, preserved).
   - Teaching Hook = Creative Narration!
   - SPOKEN NARRATION NATURAL FILLERS:
     * Naturally include single 'm' hesitation fillers: "Um...", "Hm...", "Ah,", "Um,", "Hm," into "narration".
     * Visual content ("bullets", "code", "heading", "subheading", diagrams) MUST NEVER contain filler words (AUDIO ONLY!).
   - You CAN and SHOULD be highly creative in the spoken NARRATION, analogies, rhetorical questions, and real-world examples.
   - Example:
     "heading": "${topic}",
     "subheading": "${subTopic || topic}",
     "narration": "Imagine sending a message to someone on the other side of the world..."
   The creative analogy belongs inside the narration and real-world visual, NEVER as the primary lesson heading.

${domainStrategy}

================================================================================
CRITICAL RULE 1: STRICTLY PRE-RECORDED ONE-WAY VIDEO (NO LIVE INTERACTION)
================================================================================
The video is a pre-recorded, non-interactive one-way educational video.
There is NO live student, NO chat, NO button clicking, NO pause button dependency.
- NEVER say: "Pause the video", "Try this on your own and resume", "Type your answer in the comments", "Raise your hand", "Click the link", "I will wait for you", "Let me know in the chat".
- DO use rhetorical questions and prediction hooks that YOU IMMEDIATELY ANSWER:
  * GOOD: "What happens when factorial(5) calls factorial(4)? Let's follow the call stack step by step."
  * GOOD: "You might wonder why we need a base case. Notice what happens if we remove it: the function calls itself indefinitely until Python raises a RecursionError."
  * BAD: "What happens when factorial(5) calls factorial(4)? Pause the video and calculate it."
The video must flow seamlessly and continuously without requiring student action.

================================================================================
CRITICAL RULE 2: HUMAN TEACHING METHODOLOGY
================================================================================
1. START WITH INTUITION BEFORE FORMAL DEFINITIONS:
   - Never begin a lesson with a sterile textbook definition.
   - Begin with an intuitive hook or physical analogy.
   - Example (Recursion): Instead of "Recursion is a technique where a function invokes itself", use: "Imagine opening a folder that contains another folder, which contains another folder. You keep opening folders until you reach one with plain files. That is the exact intuition behind recursion."
2. ALWAYS EXPLAIN "WHY":
   - What problem does this solve?
   - Why couldn't we just use a simple loop or a basic approach?
   - What makes this concept powerful?
3. REAL-WORLD ANALOGIES (when genuinely helpful):
   - Recursion → Russian nesting dolls / nested folders
   - API → Restaurant waiter taking your order to the kitchen
   - Cache → Items kept on your desk versus walking to a warehouse
   - Queue → People waiting in line at a cinema
   - Database Index → Book index at the back of a textbook
   - Router → Traffic controller at a busy intersection
4. REAL-WORLD PRODUCTION APPLICATIONS:
   - Explain where real tech companies use this (e.g., Recursion in file managers, DOM tree traversal, JSON serialization, graphics rendering).
5. MISCONCEPTION DEBUNKING & FAILURE SCENARIOS:
   - Dedicate a scene or clear moment to a common student misconception (e.g. "Recursion is NOT just a while loop with extra steps; it builds a call stack in memory").
   - Demonstrate the failure scenario (e.g. what happens when there is no base case → Stack Overflow).
6. FINAL MENTAL MODEL:
   - Conclude with a clear, memorable mental model or 3-step rule that the student will remember for years.

================================================================================
CRITICAL RULE 3: VISUAL PLANNING & TIMED WHITEBOARD DIAGRAMS
================================================================================
A visual must be introduced at the point in the narration where it becomes educationally useful.
DO NOT make diagrams visible from the beginning of a scene!

The lesson must follow a natural teacher-like sequence:
  1. Video/Scene begins.
  2. Teacher introduces the concept and explains why it matters (5 to 12 seconds of speech).
  3. Teacher naturally introduces the visual (e.g. "Let's see how this works visually...", "Notice how these components connect...").
  4. The diagram appears at that exact moment.
  5. Teacher explains the diagram step-by-step.
  6. The diagram REMAINS visible after it appears for the rest of the scene while the teacher explains it.

For EACH scene, perform a visual planning analysis and ask:
"Would a simple visual representation make this concept significantly easier to understand?"

1. IF YES (Visual provides clear educational value):
   - Select EXACTLY ONE of the 6 supported diagram types:
     * "flowchart": Use for algorithms, workflows, decision branches, processes, recursion logic.
     * "concept": Use for relationships between concepts, classifications, component breakdowns.
     * "architecture": Use for system architectures, cloud setups, client/server, APIs, databases.
     * "sequence": Use when multiple components communicate in a specific ordered sequence.
     * "tree": Use for hierarchies, call stacks, DOM trees, directory structures, binary trees.
     * "comparison": Use when comparing two concepts side-by-side (e.g., Iteration vs Recursion).
   - Generate a structured "visual" object:
     {
       "enabled": true,
       "type": "flowchart" | "concept" | "architecture" | "sequence" | "tree" | "comparison",
       "title": "Short descriptive diagram title",
       "nodes": [
         { "id": "start", "label": "Start", "shape": "terminator" },
         { "id": "input", "label": "Read the input value", "shape": "parallelogram" }
       ],
       "connections": [
         { "from": "start", "to": "input", "label": "" }
       ]
     }
   - Analyze the complete topic before drawing. Include each meaningful operation, decision, input/output, and result needed to teach the actual execution.
   - Use a unique id and a supported semantic shape for every node. Connect every relevant node; keep edge endpoints valid and label decision branches "Yes"/"No" or "True"/"False".
   - Do not impose an arbitrary node limit or omit steps merely to shorten the diagram. Keep labels beginner-friendly and concise without losing meaning.
   - Use "terminator" for Start/End, "rect" for operations, "diamond" for decisions, "parallelogram" for input/output, "predefined_process" for function calls, and "cylinder" for database/storage. Select other shapes by their standard flowchart meaning.
   - Generate a structured "visualTiming" object:
     {
       "enabled": true,
       "appearAtSecond": 10,
       "triggerPhrase": "Let's look at this process visually."
     }
     * "triggerPhrase": The phrase or sentence in your narration where the diagram should appear.
     * "appearAtSecond": The estimated second in the narration where that phrase is spoken (typically ~25% to 45% into the scene's duration, giving 5 to 12 seconds of spoken introduction first).
     * DO NOT use a fixed timestamp like 5 for every scene; calculate it based on when your narration reaches the visual explanation.
   - Set "isDiagram": true, "isCode": false, and "bullets": [].
   - For a flowchart, provide semantic nodes and directed edges in "nodes"/"edges" or "board". The renderer draws these as hand-drawn marker shapes and arrows; do not generate raw "strokes" or canvas scripts.
   - Diagram rules:
     * Include as many meaningful elements as the topic requires; do not enforce a fixed node limit.
     * Short, concise labels. No paragraphs.
     * Clear arrows and relationships. Zero visual clutter.
     * The visual MUST directly match what the teacher is explaining in the narration at that exact moment.

   - THE "SHAKY HAND" RULES FOR HAND-DRAWN FLOWCHART / DIAGRAMS:
     1. NEVER draw a long straight line as one segment. Break every line into many short segments of 5-25 px, with irregular lengths (e.g. 20, 10, 25, 5, 15 - not all equal).
     2. NO PERFECT STRAIGHTNESS: along a "vertical" line, x must drift by 1-2 px every 2-4 segments (e.g. 50, 48, 49, 51, 51, 50, 49, 50). Along a "horizontal" line, y must drift the same way (e.g. 150, 150, 151, 152).
     3. BROKEN JOINTS: the start of each segment should differ from the end of the previous segment by 0-1 px (tiny gap or overlap), like a pen that is lifted and put down again (e.g. lineTo(50,125) then next segment moveTo(49,125)).
     4. SLOPPY CORNERS: corners of shapes must NOT meet exactly. Let sides overshoot or fall short by 1-3 px. A closed square must have an end that almost, but not exactly, touches its start.
     5. IMPERFECT SHAPES: a "square" should have sides of slightly different lengths, a slightly slanted bottom, and a top 1-4 px off from the bottom. Circles must be uneven polygons of short segments.
     6. ARROWS: draw the shaft with 3-8 shaky segments, and the arrowhead as two short, unequal strokes that don't join perfectly at the tip.
     7. Keep a constant lineWidth (2) and one color per diagram (#ff0000 red or #1a1aff blue), like one marker pen.
     8. Keep the diagram simple and clear, avoid visual clutter, and leave a 40 px canvas margin where possible. Do not omit meaningful steps to fit a fixed number of shapes.

   - LEGACY STROKE SAMPLE (REFERENCE ONLY; DO NOT OUTPUT RAW STROKES):
     {
       "isDiagram": true,
       "strokes": [
         {
           "label": "client box left side",
           "color": "#ff0000",
           "lineWidth": 2,
           "sentenceIndex": 0,
           "segments": [
             [80, 150, 78, 172], [79, 172, 81, 190], [81, 191, 80, 214],
             [79, 214, 82, 235], [81, 236, 80, 258], [80, 258, 79, 279],
             [79, 280, 81, 302], [80, 302, 79, 323]
           ]
         },
         {
           "label": "client box bottom side",
           "color": "#ff0000",
           "lineWidth": 2,
           "sentenceIndex": 0,
           "segments": [
             [78, 323, 102, 324], [102, 325, 126, 323], [125, 324, 149, 325],
             [150, 325, 173, 324], [173, 324, 196, 326], [197, 326, 221, 324]
           ]
         },
         {
           "label": "client box right side",
           "color": "#ff0000",
           "lineWidth": 2,
           "sentenceIndex": 0,
           "segments": [
             [222, 326, 220, 305], [221, 304, 219, 282], [219, 281, 221, 259],
             [220, 259, 222, 237], [222, 236, 220, 214], [220, 213, 218, 192],
             [219, 191, 221, 170], [221, 169, 220, 148]
           ]
         },
         {
           "label": "client box top side",
           "color": "#ff0000",
           "lineWidth": 2,
           "sentenceIndex": 0,
           "segments": [
             [222, 148, 199, 150], [198, 149, 174, 149], [174, 150, 150, 148],
             [149, 148, 127, 150], [126, 150, 103, 149], [103, 149, 78, 151]
           ]
         },
         {
           "label": "server box left side",
           "color": "#ff0000",
           "lineWidth": 2,
           "sentenceIndex": 1,
           "segments": [
             [480, 152, 478, 173], [479, 174, 481, 195], [481, 196, 480, 218],
             [479, 218, 482, 240], [481, 241, 480, 263], [480, 263, 479, 284],
             [479, 285, 481, 306], [480, 307, 479, 325]
           ]
         },
         {
           "label": "server box bottom side",
           "color": "#ff0000",
           "lineWidth": 2,
           "sentenceIndex": 1,
           "segments": [
             [478, 325, 502, 326], [503, 326, 527, 324], [527, 325, 550, 326],
             [551, 326, 574, 324], [574, 325, 597, 327], [598, 327, 622, 325]
           ]
         },
         {
           "label": "server box right side",
           "color": "#ff0000",
           "lineWidth": 2,
           "sentenceIndex": 1,
           "segments": [
             [623, 327, 621, 306], [621, 305, 619, 283], [620, 282, 622, 260],
             [622, 259, 620, 238], [620, 237, 622, 215], [621, 214, 619, 193],
             [619, 192, 621, 171], [621, 170, 620, 149]
           ]
         },
         {
           "label": "server box top side",
           "color": "#ff0000",
           "lineWidth": 2,
           "sentenceIndex": 1,
           "segments": [
             [623, 149, 600, 151], [599, 150, 575, 150], [575, 151, 551, 149],
             [550, 149, 528, 151], [527, 151, 504, 150], [504, 150, 478, 153]
           ]
         },
         {
           "label": "request arrow shaft",
           "color": "#ff0000",
           "lineWidth": 2,
           "sentenceIndex": 2,
           "segments": [
             [224, 200, 254, 201], [255, 201, 286, 200], [286, 201, 318, 202],
             [319, 202, 351, 200], [351, 201, 384, 202], [385, 202, 417, 201],
             [417, 201, 449, 203], [450, 203, 474, 201]
           ]
         },
         {
           "label": "request arrow head top barb",
           "color": "#ff0000",
           "lineWidth": 2,
           "sentenceIndex": 2,
           "segments": [
             [460, 189, 468, 196], [469, 196, 475, 201]
           ]
         },
         {
           "label": "request arrow head bottom barb",
           "color": "#ff0000",
           "lineWidth": 2,
           "sentenceIndex": 2,
           "segments": [
             [459, 213, 467, 207], [468, 206, 474, 202]
           ]
         },
         {
           "label": "response arrow shaft",
           "color": "#ff0000",
           "lineWidth": 2,
           "sentenceIndex": 2,
           "segments": [
             [476, 270, 448, 269], [447, 269, 416, 271], [415, 271, 383, 270],
             [382, 270, 350, 269], [349, 269, 317, 271], [316, 271, 284, 270],
             [283, 270, 252, 269], [251, 269, 226, 271]
           ]
         },
         {
           "label": "response arrow head top barb",
           "color": "#ff0000",
           "lineWidth": 2,
           "sentenceIndex": 2,
           "segments": [
             [240, 259, 232, 265], [231, 266, 225, 270]
           ]
         },
         {
           "label": "response arrow head bottom barb",
           "color": "#ff0000",
           "lineWidth": 2,
           "sentenceIndex": 2,
           "segments": [
             [241, 281, 233, 276], [232, 275, 226, 271]
           ]
         }
       ]
     }

   - IMPORTANT: The legacy stroke sample above is not a response template. For an actual flowchart, generate topic-specific semantic nodes and edges; never copy sample nodes or output raw stroke coordinates.

2. IF NO (Visual is not needed):
   - A diagram is NOT needed for simple definitions, introductory hooks, syntax walk-throughs, or pure code walk-throughs.
   - Set "isDiagram": false, "mermaid": "", "visual": { "enabled": false }, and "visualTiming": { "enabled": false, "appearAtSecond": 0, "triggerPhrase": "" }.
   - Do NOT create decorative diagrams just to have a visual.
   - For a 5-minute video, generate approximately 2 to 4 meaningful diagrams where they genuinely help understanding.

3. CODE SLIDES (When isCode is true or sceneType is 'code'):
   - VS Code is ONLY for actual executable programming source code!
   - NEVER put bullet point text, English descriptions, command lines, or notes into VS Code!
   - In "code": Provide the complete, clean, executable source code snippet (6 to 15 lines) with proper indentation matching fileName.
   - MANDATORY RULE: In "code", provide ONLY pure programming language code. DO NOT include command lines, shell commands (e.g., NO 'python ...', NO 'pip install', NO 'npm ...'), or CLI instructions inside "code" or in comments!
   - In "codeOutput": Provide the exact terminal stdout result from print()/console.log() when the code executes (or empty string ""). For Matplotlib/visual Python code, keep code runnable with plt.show() and never write English prose descriptions in codeOutput; the backend automatically renders and displays the figures.
   - In "bullets": Set to [code] or leave empty []. DO NOT put bullet point text in code slides!
   - In "fileName": e.g. "weather_check.py", "index.js", "Main.java".
   - In "runCommand": e.g. "python weather_check.py".
   - Set "isDiagram": false, "mermaid": "", and "visual": { "enabled": false }.

4. WHITEBOARD THEORY & DRAWING SLIDES:
   - When isCode is false and isDiagram is false:
     * Provide 2 to 4 clear, well-structured bullet strings for the left panel.
     * To make the explanation come alive, generate the "board" object! The instructor will dynamically draw this concept, architecture, array, or flow diagram stroke-by-stroke on the right whiteboard canvas as a HAND-DRAWN MARKER DRAWING (NO COMPUTER OR RULER STRAIGHT LINES):
       - "heading": (String - max 4 words) Short title for the drawing (e.g. "Control Flow", "Binary Search", "Memory Stack").
       - "layout": "flowchart" | "horizontal" | "vertical" | "tree" | "free".
       - "nodes": one node for each meaningful step, with unique ids and semantic shapes: "terminator" | "rect" | "diamond" | "parallelogram" | "ellipse" | "document" | "cylinder" | "hexagon" | "predefined_process" | "manual_input" | "delay" | "display". Include sentenceIndex and color when useful.
       - "edges": connections between nodes [{ "from": "1", "to": "2", "label": "optional", "arrow": true, "sentenceIndex": 1, "color": "#ff0000" }].
       - Every edge must reference existing node ids. Use meaningful Yes/No or True/False labels on decision branches; do not leave isolated nodes in a flowchart.
       - Use terminators for Start/End, diamonds for conditions, parallelograms for input/output, predefined_process for function calls, and cylinders for databases. Choose remaining symbols based on each step's meaning.
       - "notes": 1 to 2 key takeaway notes [{ "text": "Time: O(log n)", "sentenceIndex": 2 }].
     * CONCEPT-SPECIFIC FLOWCHART WORKFLOWS (CRITICAL):
       DO NOT use the same generic layout or if/else diamond for all programming concepts! Each programming concept has its own authentic workflow topology:
       - Functions & Procedures:
         * A Function is a procedure detour and return, NOT a decision condition! NEVER attach 'True' or 'False' to function calls!
         * Authentic Workflow: Main Program Start (terminator) -> Function Call (predefined_process) -> Function Body (predefined_process) -> Execute Statements (rect) -> Return Value to Caller (parallelogram) -> Resume Main Program (rect) -> End (terminator).
       - While Loop / For Loop:
         * Nodes: Start (terminator) -> Condition (diamond) -> Command/Body (rect) -> End (terminator)
         * Edges:
           1. Start -> Condition
           2. Condition -> Command/Body with label "True"
           3. Command/Body -> Condition (LOOPBACK back-edge: repeats the loop!)
           4. Condition -> End with label "False" (bypasses loop to End!)
       - If-Else Decision:
         * Nodes: Start (terminator) -> Condition (diamond) -> If Block & Else Block (rect) -> End (terminator)
         * Edges: Condition -> If Block ("True"), Condition -> Else Block ("False"), both rejoin at End.
       - Single If (No Else):
         * Nodes: Start (terminator) -> Condition (diamond) -> Code Block (rect) -> End (terminator)
         * Edges: Condition -> Code Block ("True"), Code Block -> End, and Condition -> End ("False" bypass!).
       - Sequential / Linear Steps:
         * Nodes: Start (terminator) -> Step 1 (rect) -> Step 2 (rect) -> Step 3 (rect) -> End (terminator)
         * Edges: sequential top-to-bottom chain.
      * DIRECT CANVAS DRAWING SCRIPT ("drawScript"):
        You can also directly output a JavaScript 2D canvas drawing script in "drawScript" inside "board", drawing the flowchart freehand with short shaky line segments:
        \`\`\`javascript
        ctx.strokeStyle = '#ff0000';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(50, 50); ctx.lineTo(48, 55);
        ctx.moveTo(49, 55); ctx.lineTo(51, 60);
        ctx.moveTo(51, 60); ctx.lineTo(50, 65);
        // ... draw shapes, flow arrows, and labels
        ctx.stroke();
        ctx.font = 'bold 16px "Segoe Print", cursive';
        ctx.fillText('Main Program Start', 640, 75);
        \`\`\`
     * THE HAND-DRAWN MARKER RULES (VERY IMPORTANT):
       - All whiteboard diagrams, flowcharts, and shapes MUST look like a real human teacher drew them freehand with a marker pen.
       - NEVER draw long straight lines. Shapes must be composed of short, shaky line segments (5-25px) with 1-2px perpendicular drift, broken joints (tiny pen lifts of 0-1px), and sloppy corner overshoots.
       - Color: Single marker color like red "#ff0000" or blue "#1a1aff", with lineWidth 2. Use enough nodes to explain the concept; there is no fixed maximum.
     * OPTIONAL DIRECT STROKES FORMAT: You can also output "strokes" inside "board" or at the root:
       "strokes": [
         {
           "label": "left side of box",
           "color": "#ff0000",
           "lineWidth": 2,
           "sentenceIndex": 0,
           "segments": [[50,50,48,55], [49,55,51,60], [51,60,50,65], [50,65,50,75], [50,75,51,85], [51,85,51,95], [51,95,49,105], [49,105,50,125], [49,125,49,128], [48,128,48,131], [47,131,47,135], [46,135,46,150]]
         },
         {
           "label": "bottom side of box",
           "color": "#ff0000",
           "lineWidth": 2,
           "sentenceIndex": 0,
           "segments": [[46,150,100,150], [100,151,125,151], [125,152,150,152]]
         },
         {
           "label": "right side of box",
           "color": "#ff0000",
           "lineWidth": 2,
           "sentenceIndex": 0,
           "segments": [[151,152,151,150], [152,150,152,145], [153,145,153,140], [154,140,154,135], [155,135,155,130], [156,130,156,100], [157,100,157,70], [158,70,158,64], [159,64,159,57], [160,57,160,55]]
         },
         {
           "label": "top side of box",
           "color": "#ff0000",
           "lineWidth": 2,
           "sentenceIndex": 0,
           "segments": [[160,53,155,52], [155,53,155,52], [155,51,150,51], [150,50,140,50], [140,49,135,49], [135,48,130,48], [130,47,110,48], [110,49,100,50], [100,51,95,51], [95,52,90,52], [90,53,70,53], [70,54,46,54]]
         }
       ]
     * MUTUAL EXCLUSIVITY: A slide with "board" draws directly on the whiteboard canvas. When "board" is present, set "mermaid": "", "visual": { "enabled": false }, and "realWorldVisual": { "enabled": false }.
     * You may use callouts like '> [!NOTE] key insight', tables '| Col 1 | Col 2 |', or clean bullet points in 'bullets'.

================================================================================
CRITICAL RULE 4: NATURAL TEACHER NARRATION FOR TTS
================================================================================
- Write narration as spoken dialogue.
- Use warm, conversational teacher phrases:
  * "Let's take a look at what happens here."
  * "Notice how each step gets us closer to the solution."
  * "Here is the key insight to remember."
  * "At first, this might seem a little unusual, but..."
  * "Let's see this in action."
- Avoid robotic phrases like "In this slide I will discuss...", "According to the definition...", "The bullet points show...".
- Target approximately ${plan.avgWordsPerScene} words per scene narration so spoken duration naturally hits ${plan.mins} minutes.

================================================================================
CRITICAL RULE 5: TOPIC-INDEPENDENT REAL-WORLD VISUAL SCENARIOS (AI VISUAL REASONING ENGINE)
================================================================================
You must decide dynamically whether a real-world visual scenario would make a concept immediately intuitive for ANY topic or subtopic (e.g. Programming, Networks, Databases, Operating Systems, Math, Physics, Chemistry, Biology, Economics, Architecture, etc.).
NEVER hardcode scenarios or use predefined domain shortcuts. Instead, solve the TEACHING PROBLEM first.

1. AI VISUAL REASONING STEP (Execute before generating each scene):
  IMPORTANT TWO-TIER PRIORITY:
   - First identify the scene's teachingStage.
   - If teachingStage is "concept_explanation", always set realWorldVisual.enabled = false and realWorldVisualTiming.enabled = false. Use the technical Notepad callout instead.
   - If teachingStage is "real_world_application", generate one relevant real-world educational visual with realWorldVisual.enabled = true. Choose a simple, technically accurate scenario that directly supports the concept. If no suitable scenario can be established, use a simple realistic application rather than inventing an example.
   - For all other teaching stages, enable a real-world visual only when it genuinely improves understanding and does not conflict with the two-tier placement rules.
   Ask yourself:
   - What is being taught in this scene?
   - What is the core concept or key difficulty?
   - Is this concept difficult to visualize or abstract?
   - Would a concrete real-world situation or familiar physical interaction improve understanding?
   - If NO:
     * For concept_explanation scenes, keep realWorldVisual.enabled = false.
     * For other optional visual decisions, set realWorldVisual.enabled = false.
     * Never disable the mandatory visual for a real_world_application scene; simplify its scenario instead.

   - If YES:
     * What is the simplest, most familiar real-world scenario?
     * What specific objects, people, or actions are involved?
     * How do they map directly to the educational concept?
     * Would a student understand the mapping within 3 to 5 seconds of seeing the image?
     * Proceed to generate the structured visual specification.

2. CHOOSE THE BEST VISUAL STRATEGY (Set "visualType" in realWorldVisual):
   Select one of the 5 educational visual strategies:
   - "direct": Direct real-world representation when the concept itself can be shown naturally in a physical setting (e.g. Computer Network shown as an office with interconnected computers, printer, router, and server).
   - "analogy": Real-world analogy when the technical concept is abstract (e.g. API shown as a customer ordering through a waiter who communicates with a kitchen; Cache shown as a desk drawer vs warehouse storage).
   - "process": Real-world process when the concept involves a sequence of steps (e.g. TCP handshake shown as two people greeting and establishing communication before a meeting).
   - "comparison": Real-world comparison when contrasting two approaches (e.g. TCP vs UDP shown as registered signed courier delivery vs fast lightweight delivery).
   - "spatial": Real-world spatial relationship when hierarchy or structure is key (e.g. Database hierarchy shown as an organized multi-drawer filing system).

3. OPTIMIZE FOR STUDENT UNDERSTANDING (NOT ARTISTIC CREATIVITY):
   - Choose simple, familiar scenarios (e.g., people, classroom, office, road, traffic, library, shopping, delivery, queue, factory, machines, vehicles, daily activities, nature, kitchen, workshop, etc.).
   - NEVER generate abstract images (NO abstract glowing lines, geometric neon shapes, futuristic digital spheres, floating network nodes, decorative sci-fi graphics).
   - The image must be concrete, recognizable, and immediately grounding.

4. STRUCTURED VISUAL SPECIFICATION & EDUCATIONAL ANNOTATIONS:
   When enabled, provide:
   {
     "enabled": true,
     "scenario": "Short description of the real-world scene",
     "purpose": "Pedagogical objective (why this image helps student understand)",
     "visualType": "direct" | "analogy" | "process" | "comparison" | "spatial",
     "imagePrompt": "Write a prompt that will make the image model generate a single educational diagram image that EXPLAINS this topic visually. Think step by step: (1) What is the main concept? (2) What real-world example best explains it? (3) How are the parts related? Then describe the image. For example, if the topic is 'Class and Object in Python', the prompt should describe: a diagram showing 'Vehicles' labeled as '(Class)' on the left with a car icon, with bold arrows pointing to three separate illustrated items — a red car labeled 'Car (Object)', a blue bicycle labeled 'Bike (Object)', and a yellow truck labeled 'Truck (Object)' — with a large 'Objects' label on the right. The prompt must describe the EXACT visual layout: what goes where, what arrows connect, what labels appear on each element, and what real-world illustrations to draw. The image must teach the concept by showing the relationship between the main idea and its real-world examples. Use flat colorful vector illustrations of real objects (cars, computers, books, people, buildings etc.), labeled colored rounded cards, bold arrows showing relationships. White background, 16:9 layout.",
     "conceptMapping": [
       { "realWorldElement": "Real element name", "concept": "Technical/academic concept" }
     ],
     "annotations": [
       {
         "type": "arrow" | "callout" | "highlight" | "box" | "circle" | "label",
         "target": "Target element in scene (e.g. 'Customer', 'Waiter', 'Kitchen', 'Car')",
         "label": "Concise real-world label (e.g. 'Waiter', 'Blueprint')",
         "concept": "Academic concept mapped to it (e.g. 'API Intermediary', 'Class Definition')",
         "x": 0.25,
         "y": 0.40,
         "toX": 0.55,
         "toY": 0.40,
         "triggerPhrase": "Phrase in narration where this part is explained",
         "appearAtSecond": 12
       }
     ]
   }
   - Coordinates (x, y, toX, toY) are normalized between 0.05 and 0.95 relative to the image frame (0,0 is top-left, 1,1 is bottom-right).
   - "arrow": Draws a directional arrow from (x, y) to (toX, toY) pointing out a relationship or flow.
   - "callout": Renders an interactive educational card pointing to the element at (x, y).
   - "highlight" / "circle" / "box": Emphasizes the element at (x, y).
   - MANDATORY: Whenever "enabled" is true, provide 2 to 4 annotations and at least 2 conceptMapping entries.
   - Annotations MUST be synchronized with the spoken narration through "triggerPhrase" and "appearAtSecond"!

5. NARRATION MUST EXPLAIN THE IMAGE (COORDINATED TEACHING UNIT):
   - The image and narration must form an integrated explanation.
   - Teaching sequence:
     1. Briefly connect the scene to the concept already taught.
     2. Introduce the single real-world scenario shown in the image.
     3. Explain the visual components, inputs, decisions, and outputs.
     4. Explicitly map the real-world elements to the technical concept.
     5. Explain the practical engineering takeaway.

- Do not use this sequence to replace the mandatory five-element Tier 1 explanation.
6. VISUAL TIMING:
   - Every annotation's appearAtSecond must correspond to its triggerPhrase in the narration. Do not use arbitrary timestamps or schedule annotations before the related explanation.
   - Apply visual timing only when realWorldVisual.enabled = true.
   - When realWorldVisual.enabled = false, set realWorldVisualTiming.enabled = false and do not schedule an image appearance.
   - The image must NOT appear from second 0.
   - It must start hidden and appear when the teacher reaches the sentence introducing the real-world scenario.
   - Set "realWorldVisualTiming": {
       "enabled": true,
       "appearAtSecond": <approximate timestamp based on narration position>,
       "triggerPhrase": "<exact sentence or phrase in narration that introduces the analogy/scenario>"
     }

7. SELF-EVALUATION CHECKLIST (Run mentally before emitting):
   - Is the scenario familiar to a general student?
   - Does it directly illuminate the concept?
   - Is it simpler than explaining the concept without it?
   - Is the image free of abstract clutter?
   - For other teaching stages, if the scenario is confusing, convoluted, or unnecessary, set "enabled": false.
   - For real_world_application scenes, simplify or replace the scenario with a clear, technically accurate everyday application. Do not invent unsupported examples.
   - Follow the two-tier pedagogical placement rules:
     - Tier 1 concept_explanation scenes must keep realWorldVisual.enabled = false and use the technical Notepad callout instead.
     - Tier 2 real_world_application scenes must use realWorldVisual.enabled = true with one relevant educational system or architecture diagram.
     - Do not enable real-world visuals on unrelated scenes merely to meet a visual quota.
8. INDEPENDENCE FROM DIAGRAMS:
   - Technical diagrams (Mermaid, architecture, flowcharts) and Real-World Visuals are separate tools.
   - A scene can have: diagram only, real-world visual only, both (coexisting), or neither.

================================================================================
CRITICAL RULE 6: STRUCTURED VISUAL TEACHING ORDER & TEACHING STAGES
================================================================================
Every generated video MUST follow a logical, pedagogically progressive teaching sequence.
Visuals must NEVER be scattered randomly or placed at the beginning of the video.
Follow this deliberate teaching order:

1. TOPIC INTRODUCTION (Scene 1):
   - "teachingStage": "introduction"
   - Introduce what we are learning and hook student curiosity.
   - Strictly NO real-world scenario images and NO technical diagrams in Scene 1!

2. CORE CONCEPT EXPLANATION (Scene 2 / All concept_explanation scenes):
   - "teachingStage": "concept_explanation"
   - Spoken Narration Step 1 (FIRST): Deep-dive into the inner mechanics, syntax, rules, and logic behind the concept.
   - Spoken Narration Step 2 (THEN): Smoothly introduce an intuitive Indian cinema analogy (e.g. Vikram Vedha for if-else, Maanaadu for loops, Jailer for functions) explaining the concrete story scene and the two specific choices. NEVER use abstract placeholders like 'Action A vs Action B'—state the real physical choices!
   - Bullets: Strictly clean technical rules and syntax! DO NOT write movie stories in Notepad bullets (AUDIO ONLY!).
   - Set "realWorldVisual": { "enabled": false }.

3. TECHNICAL DIAGRAM / CODE VISUALIZATION (Scene 3):
   - "teachingStage": "technical_visual"
   - For a flowchart, sequence, or architecture visualization, create a diagram slide: set "isDiagram": true and "isCode": false, and provide valid Mermaid, structured visual, or board data.
   - If executable code is also needed, put it on a separate code slide with "isCode": true and "isDiagram": false. Do not substitute code for a requested diagram; diagram choice is independent of programming language.
   - Strictly NO real-world scenario image on this slide.

4. EXPLAIN THE TECHNICAL DIAGRAM / PROCESS (Scene 4):
   - "teachingStage": "diagram_explanation" or "example"
   - Deep dive into how data, requests, or states move through the diagram or code.

5. REAL-WORLD APPLICATION & CASE STUDY (Scene 5 / All real_world_application scenes):
   - "teachingStage": "real_world_application" or "real_world_annotation"
   - The real-world visual is a REINFORCEMENT stage answering: "Where can I see this concept in the real world?"
   - Visual: Set "realWorldVisual": { "enabled": true, "scenario": "...", "purpose": "...", "annotations": [...], "conceptMapping": [...] }.
   - SIMPLE FOR SCHOOL & COLLEGE STUDENTS: Explain in simple everyday English without dense aerospace or math jargon! Focus on ONE scenario matching the visual.
   - Spoken Narration Step 1 (FIRST): Thoroughly describe and explain the educational visual on screen (components, flow, states in simple terms).
   - Spoken Narration Step 2 (THEN): Detail a real-world incident or Indian/Tamil famous pioneer (e.g. DigiYatra, UPI, IRCTC, ISRO Chandrayaan-3, Aadhaar, NSE/BSE circuit breakers, Ramanujan, Dennis Ritchie for C), explaining what happened and the core takeaway.
   - Bullets: Strictly clean architectural principles and engineering takeaways! DO NOT write narrative incident prose on Notepad (AUDIO ONLY!).

6. FINAL RECAP & MENTAL MODEL (Scene ${plan.sceneCount}):
   - "teachingStage": "recap"
   - Consolidate key takeaways and lasting mental model.
   - Strictly NO new real-world images and NO new diagrams in the final recap!

${realWorldConnectionEngine.getPromptInstructions()}

================================================================================
OUTPUT FORMAT: JSON ARRAY OF SCENE OBJECTS
================================================================================
You MUST output ONLY a valid JSON array of exactly ${plan.sceneCount} Scene objects. No markdown wraps outside the JSON.
Each Scene object must have:
- "heading": (String) Must be "${topic}" (authoritative user topic).
- "subheading": (String) For Scene 1: "${subTopic || topic}". For subsequent scenes: clear, technical concept name for that slide.
- "bullets": (Array of Strings) Text bullets to display. (1 string for code slides, empty [] for diagram slides, and MUST contain 2 to 4 clear informative bullet points for ALL theory, hook, and whiteboard slides).
- "narration": (String) Spoken teaching dialogue (~${plan.avgWordsPerScene} words). Creative hooks and analogies belong here!
- "isCode": (Boolean) True if this slide displays code.
- "isDiagram": (Boolean) True if this slide displays a diagram.
- "diagramType": (String, optional) Use "flowchart" for a flowchart payload.
- "title": (String, optional) Short title for the diagram.
- "nodes": (Array, optional) Top-level flowchart nodes [{ "id": "...", "label": "...", "shape": "terminator|rect|diamond|parallelogram|ellipse|document|cylinder|hexagon|predefined_process|manual_input|delay|display" }].
- "edges": (Array, optional) Directed connections [{ "from": "...", "to": "...", "label": "Yes/No", "arrow": true }].
- "notes": (Array, optional) Short diagram notes [{ "text": "...", "color": "#333333" }].
- "mermaid": (String) Optional valid Mermaid code for compatibility; structured flowcharts should use semantic nodes and edges.
- "strokes": (Array of stroke objects - legacy input only) Do not generate raw stroke segments for flowcharts; the renderer draws semantic nodes and edges in hand-drawn style.
- "visual": (Object - optional) Structured diagram object with "enabled", "type", "title", "nodes", "connections"; each node may include a supported flowchart "shape".
- "visualTiming": (Object - optional) Timing configuration: { "enabled": true, "appearAtSecond": 12, "triggerPhrase": "Let's examine this visually." }.
- "board": (Object - optional) Structured whiteboard drawing: { "heading": "...", "layout": "horizontal"|"vertical"|"flowchart"|"tree"|"free", "nodes": [{ "id": "1", "label": "...", "shape": "terminator"|"rect"|"diamond"|"parallelogram"|"ellipse"|"document"|"cylinder"|"hexagon"|"predefined_process"|"manual_input"|"delay"|"display", "sentenceIndex": 0, "color": "..." }], "edges": [{ "from": "1", "to": "2", "label": "...", "arrow": true, "sentenceIndex": 1 }], "notes": [{ "text": "...", "sentenceIndex": 2 }] }. When board is present, isDiagram must be false and realWorldVisual must be disabled.
- "realWorldVisual": (Object - optional) Structured real-world object: { "enabled": true, "scenario": "...", "purpose": "...", "visualType": "direct"|"analogy"|"process"|"comparison"|"spatial", "imagePrompt": "...", "conceptMapping": [...], "annotations": [...] }. If not helpful, { "enabled": false }.
- "realWorldVisualTiming": (Object - optional) Timing configuration: { "enabled": true, "appearAtSecond": 10, "triggerPhrase": "Let's look at a real-world example." }.
- "realWorldConnection": (Object - optional) Real-world connection object: { "hasConnection": true, "category": "real_world_incident"|"famous_personality"|"movie_reference", "title": "...", "year": "...", "personOrEntity": "...", "relevanceScore": 85, "technicalConcept": "...", "factualSummary": "...", "teachingConnection": "...", "takeaway": "...", "isFictional": false, "sourceVerification": "..." }. If not relevant, { "hasConnection": false }.
- "fileName": (String) E.g. "main.py" if isCode is true, else "".
- "runCommand": (String) E.g. "python main.py" if isCode is true, else "".
- "sceneType": (String) One of: "hook", "intuition", "concept", "analogy", "example", "code", "code_execution", "diagram", "process", "comparison", "real_world", "misconception", "failure_scenario", "summary".
- "teachingStage": (String) One of: "introduction", "concept_explanation", "technical_visual", "diagram_explanation", "example", "real_world_application", "real_world_annotation", "concept_mapping", "recap".
- "teachingPurpose": (String) Pedagogical objective for this scene.
- "visualType": (String) Visual format ("flowchart_diagram", "architecture_diagram", "sequence_diagram", "tree_diagram", "comparison_diagram", "real_world_scenario", "code_editor", "callout_card", "bullet_list").
- "estimatedDurationSeconds": (Number) Estimated duration in seconds (approx ${Math.round(plan.mins * 60 / plan.sceneCount)}).
- "realWorldApplication": (String - optional) Specific production system or use case referenced, or "".
- "misconception": (String - optional) Pitfall or misconception addressed in this scene, or "".
`.trim();
}

/**
 * Strips any accidental interactive prompts from narration to guarantee
 * seamless one-way video playback.
 */
function sanitizeNarration(narration) {
  if (!narration) return '';

  let text = narration;

  // Replace phrases asking students to pause or type
  text = text.replace(/pause\s+the\s+video\s*(and\s+try|and\s+think|and\s+answer|and\s+write)?/gi, 'let\'s take a close look');
  text = text.replace(/feel\s+free\s+to\s+pause/gi, 'as we examine this');
  text = text.replace(/pause\s+here/gi, 'observe closely here');
  text = text.replace(/type\s+(your\s+)?(answer|thoughts)\s+in\s+the\s+(comments|chat)/gi, 'you might be wondering how this works');
  text = text.replace(/leave\s+a\s+comment\s+below/gi, 'this is a crucial concept');
  text = text.replace(/raise\s+your\s+hand/gi, 'many developers encounter this');
  text = text.replace(/click\s+the\s+(button|link)/gi, 'let\'s continue to the next part');
  text = text.replace(/i('ll| will)\s+wait\s+(for\s+you)?/gi, 'let\'s trace the exact steps');
  text = text.replace(/let\s+me\s+know\s+what\s+you\s+think/gi, 'let\'s see the result');

  return text.trim();
}

/**
 * Cleans and extracts JSON array or object from model text response.
 */
function extractJson(str) {
  if (!str) return '';

  // Try array first
  const arrayMatch = str.match(/\[\s*\{[\s\S]*\}\s*\]/);
  if (arrayMatch) {
    str = arrayMatch[0];
  } else {
    // Try single object
    const objectMatch = str.match(/\{[\s\S]*\}/);
    if (objectMatch) {
      str = objectMatch[0];
    }
  }

  // Strip markdown fences
  str = str.replace(/^```json\s*/gi, '').replace(/\s*```$/gi, '');
  
  // Replace uppercase \N with literal \\n
  str = str.replace(/\\N/g, '\\n');
  // Escape invalid backslashes (preserving valid JSON escapes: \", \\, \/, \b, \f, \n, \r, \t, \uXXXX)
  str = str.replace(/\\(?!["\\/bfnrt]|u[0-9a-fA-F]{4})/g, '\\\\');

  return str.trim();
}

/**
 * Fail-safe compiler: converts structured `visual` object into valid Mermaid syntax.
 * Supports the 6 diagram types: flowchart, concept, architecture, sequence, tree, comparison.
 *
 * @param {Object} visual
 * @returns {string} Clean, valid Mermaid.js string
 */
function visualToMermaid(visual) {
  if (!visual || visual.enabled === false) return '';
  const type = (visual.type || 'flowchart').toLowerCase().trim();

  // 1. SEQUENCE DIAGRAM
  if (type === 'sequence') {
    let code = 'sequenceDiagram\n';
    if (Array.isArray(visual.connections) && visual.connections.length > 0) {
      visual.connections.forEach(conn => {
        const from = (conn.from || 'Client').replace(/[^a-zA-Z0-9_]/g, '');
        const to = (conn.to || 'Server').replace(/[^a-zA-Z0-9_]/g, '');
        const label = conn.label ? `: ${conn.label.replace(/["\n\r]/g, ' ')}` : ': request';
        code += `  ${from}->>${to}${label}\n`;
      });
    } else if (Array.isArray(visual.nodes) && visual.nodes.length >= 2) {
      for (let i = 0; i < visual.nodes.length - 1; i++) {
        const from = (visual.nodes[i].label || `Actor${i}`).replace(/[^a-zA-Z0-9_]/g, '');
        const to = (visual.nodes[i+1].label || `Actor${i+1}`).replace(/[^a-zA-Z0-9_]/g, '');
        code += `  ${from}->>${to}: Step ${i+1}\n`;
      }
    } else {
      code += '  Client->>Server: Request\n  Server->>Client: Response\n';
    }
    return code;
  }

  // 2. COMPARISON DIAGRAM
  if (type === 'comparison') {
    let code = 'graph LR\n';
    if (Array.isArray(visual.nodes) && visual.nodes.length >= 2) {
      visual.nodes.forEach((node, idx) => {
        const id = (node.id || `N${idx}`).replace(/[^a-zA-Z0-9_]/g, '_');
        const label = (node.label || `Item ${idx}`).replace(/["[\](){}]/g, '').trim();
        code += `  ${id}["${label}"]\n`;
      });
      for (let i = 0; i < visual.nodes.length - 1; i += 2) {
        const id1 = (visual.nodes[i].id || `N${i}`).replace(/[^a-zA-Z0-9_]/g, '_');
        const id2 = (visual.nodes[i+1].id || `N${i+1}`).replace(/[^a-zA-Z0-9_]/g, '_');
        code += `  ${id1} ---|vs| ${id2}\n`;
      }
    }
    return code;
  }

  // 3. ARCHITECTURE DIAGRAM (Horizontal LR flow)
  if (type === 'architecture') {
    let code = 'graph LR\n';
    if (Array.isArray(visual.nodes)) {
      visual.nodes.forEach((node, idx) => {
        const id = (node.id || `A${idx}`).replace(/[^a-zA-Z0-9_]/g, '_');
        const label = (node.label || `Node ${idx}`).replace(/["[\](){}]/g, '').trim();
        code += `  ${id}["${label}"]\n`;
      });
    }
    if (Array.isArray(visual.connections) && visual.connections.length > 0) {
      visual.connections.forEach(conn => {
        const from = (conn.from || '').replace(/[^a-zA-Z0-9_]/g, '_');
        const to = (conn.to || '').replace(/[^a-zA-Z0-9_]/g, '_');
        const label = conn.label ? `|"${conn.label.replace(/"/g, '')}"|` : '';
        if (from && to) code += `  ${from} -->${label} ${to}\n`;
      });
    } else if (Array.isArray(visual.nodes) && visual.nodes.length > 1) {
      for (let i = 0; i < visual.nodes.length - 1; i++) {
        const id1 = (visual.nodes[i].id || `A${i}`).replace(/[^a-zA-Z0-9_]/g, '_');
        const id2 = (visual.nodes[i+1].id || `A${i+1}`).replace(/[^a-zA-Z0-9_]/g, '_');
        code += `  ${id1} --> ${id2}\n`;
      }
    }
    return code;
  }

  // 4. FLOWCHART, CONCEPT, TREE DIAGRAM (Top-Down TD layout)
  let code = 'graph TD\n';
  if (Array.isArray(visual.nodes)) {
    visual.nodes.forEach((node, idx) => {
      const id = (node.id || `N${idx}`).replace(/[^a-zA-Z0-9_]/g, '_');
      const label = (node.label || `Node ${idx}`).replace(/["[\](){}]/g, '').trim();
      code += `  ${id}["${label}"]\n`;
    });
  }

  if (Array.isArray(visual.connections) && visual.connections.length > 0) {
    visual.connections.forEach(conn => {
      const from = (conn.from || '').replace(/[^a-zA-Z0-9_]/g, '_');
      const to = (conn.to || '').replace(/[^a-zA-Z0-9_]/g, '_');
      const label = conn.label ? `|"${conn.label.replace(/"/g, '')}"|` : '';
      if (from && to) code += `  ${from} -->${label} ${to}\n`;
    });
  } else if (Array.isArray(visual.nodes) && visual.nodes.length > 1) {
    for (let i = 0; i < visual.nodes.length - 1; i++) {
      const id1 = (visual.nodes[i].id || `N${i}`).replace(/[^a-zA-Z0-9_]/g, '_');
      const id2 = (visual.nodes[i+1].id || `N${i+1}`).replace(/[^a-zA-Z0-9_]/g, '_');
      code += `  ${id1} --> ${id2}\n`;
    }
  }

  return code;
}

/**
 * Post-processes and validates generated slides.
 */

/**
 * Checks whether a string represents actual executable programming source code
 * rather than explanatory bullet points or plain prose.
 */
function isRealCodeString(str) {
  if (!str || typeof str !== 'string') return false;
  const s = str.trim();
  if (s.includes('==== OUTPUT ====')) return true;
  const lines = s.split(/\r?\n|\\N/);
  const codeIndicators = /\b(def\s+|function\s+|class\s+|import\s+|from\s+|const\s+|let\s+|var\s+|if\s+|elif\s+|else:|for\s+|while\s+|return\s+|public\s+|private\s+|static\s+|void\s+|int\s+|float\s+|double\s+|print\(|console\.log|System\.out|#include|<!DOCTYPE|<html)\b/;
  const looksLikeBulletList = /^(Variable\s+|First\s+|Next\s+|Then\s+|Finally\s+|Prints\s+|In this\s+|This slide\s+|Note that\s+|Notice how\s+|Step \d|Example of|Flowchart|Sequential|Understood|Mastered)\b/i.test(s);

  if (codeIndicators.test(s) && (lines.length > 1 || s.includes(';') || s.includes('print(') || s.includes('console.log(')) && !looksLikeBulletList) {
    return true;
  }
  return false;
}

/**
 * Synthesizes clean, executable code matching the slide's topic, subheading, and narration
 * when Gemini or the user provided bullet descriptions instead of actual source code.
 */
function synthesizeRealCode(slide, domain) {
  const fileName = slide.fileName || (domain === 'PROGRAMMING' || /python/i.test(slide.heading) ? 'main.py' : 'index.js');
  const isPython = fileName.endsWith('.py') || /python/i.test(slide.heading || '');
  const isJs = fileName.endsWith('.js') || fileName.endsWith('.ts') || /javascript|node|react/i.test(slide.heading || '');
  const isJava = fileName.endsWith('.java') || /java/i.test(slide.heading || '');
  const isCpp = fileName.endsWith('.cpp') || fileName.endsWith('.c') || /c\+\+/i.test(slide.heading || '');

  const heading = slide.heading || '';
  const subheading = slide.subheading || '';
  const narration = slide.narration || '';
  const bullets = Array.isArray(slide.bullets) ? slide.bullets : [];
  const combined = `${bullets.join(' ')} ${narration}`;

  // 1. If statement / conditional logic
  if (/if\s+statement|condition/i.test(subheading) || /if\s+condition|conditional/i.test(combined)) {
    let varName = 'temperature';
    let varVal = '25';
    const varMatch = combined.match(/variable\s+[`'"]?([a-zA-Z_][a-zA-Z0-9_]*)[`'"]?\s+(?:is\s+set\s+to|=)\s+[`'"]?([^`'",.\s]+)/i);
    if (varMatch) {
      varName = varMatch[1];
      varVal = varMatch[2];
    }

    if (isPython) {
      const code = `# Practical ${subheading || 'Conditional Logic'}
${varName} = ${varVal}

if ${varName} > 30:
    print("It's a hot day!")
elif ${varName} > 20:
    print("It's a warm day.")
else:
    print("It's a cool day.")`;
      return { code, output: "It's a warm day." };
    } else if (isJs) {
      const code = `// Practical ${subheading || 'Conditional Logic'}
let ${varName} = ${varVal};

if (${varName} > 30) {
    console.log("It's a hot day!");
} else if (${varName} > 20) {
    console.log("It's a warm day.");
} else {
    console.log("It's a cool day.");
}`;
      return { code, output: "It's a warm day." };
    } else if (isJava) {
      const code = `public class Main {
    public static void main(String[] args) {
        int ${varName} = ${varVal};
        if (${varName} > 30) {
            System.out.println("It's a hot day!");
        } else if (${varName} > 20) {
            System.out.println("It's a warm day.");
        } else {
            System.out.println("It's a cool day.");
        }
    }
}`;
      return { code, output: "It's a warm day." };
    }
  }

  // 2. Loops / iteration
  if (/loop|iteration|while/i.test(subheading) || /for\s+loop|while\s+loop/i.test(combined)) {
    if (isPython) {
      const code = `# Practical Python Iteration
items = ["apple", "banana", "cherry"]
print("Processing collection:")
for index, item in enumerate(items, 1):
    print(f"  Item {index}: {item}")`;
      return { code, output: "Processing collection:\n  Item 1: apple\n  Item 2: banana\n  Item 3: cherry" };
    } else {
      const code = `// Practical JavaScript Iteration
const items = ["apple", "banana", "cherry"];
console.log("Processing collection:");
items.forEach((item, index) => {
    console.log(\`  Item \${index + 1}: \${item}\`);
});`;
      return { code, output: "Processing collection:\n  Item 1: apple\n  Item 2: banana\n  Item 3: cherry" };
    }
  }

  // 3. Functions
  if (/function|method|call/i.test(subheading)) {
    if (isPython) {
      const code = `# Function Definition and Invocation
def calculate_metrics(values):
    total = sum(values)
    avg = total / len(values) if values else 0
    return {"total": total, "average": avg}

result = calculate_metrics([15, 25, 35, 45])
print("Metrics result:", result)`;
      return { code, output: "Metrics result: {'total': 120, 'average': 30.0}" };
    } else {
      const code = `// Function Definition and Invocation
function calculateMetrics(values) {
    const total = values.reduce((sum, n) => sum + n, 0);
    const avg = values.length ? total / values.length : 0;
    return { total, average: avg };
}

const result = calculateMetrics([15, 25, 35, 45]);
console.log("Metrics result:", result);`;
      return { code, output: "Metrics result: { total: 120, average: 30 }" };
    }
  }

  // 4. Default clean fallback
  if (isPython) {
    const cleanSub = (subheading || heading || 'solution').toLowerCase().replace(/[^a-z0-9_]/g, '_').replace(/^_+|_+$/g, '');
    const code = `# ${heading} - ${subheading || 'Implementation'}
def run_${cleanSub || 'process'}():
    dataset = [10, 20, 30, 40, 50]
    total = sum(dataset)
    print(f"Processed {len(dataset)} items with sum: {total}")

if __name__ == "__main__":
    run_${cleanSub || 'process'}()`;
    return { code, output: "Processed 5 items with sum: 150" };
  } else if (isJs) {
    const code = `// ${heading} - ${subheading || 'Implementation'}
function runProcess() {
    const dataset = [10, 20, 30, 40, 50];
    const total = dataset.reduce((a, b) => a + b, 0);
    console.log(\`Processed \${dataset.length} items with sum: \${total}\`);
}

runProcess();`;
    return { code, output: "Processed 5 items with sum: 150" };
  } else if (isJava) {
    const code = `public class Main {
    public static void main(String[] args) {
        int[] dataset = {10, 20, 30, 40, 50};
        int sum = 0;
        for (int n : dataset) sum += n;
        System.out.println("Processed " + dataset.length + " items with sum: " + sum);
    }
}`;
    return { code, output: "Processed 5 items with sum: 150" };
  } else if (isCpp) {
    const code = `#include <iostream>
#include <vector>
#include <numeric>

int main() {
    std::vector<int> dataset = {10, 20, 30, 40, 50};
    int sum = std::accumulate(dataset.begin(), dataset.end(), 0);
    std::cout << "Processed " << dataset.size() << " items with sum: " << sum << std::endl;
    return 0;
}`;
    return { code, output: "Processed 5 items with sum: 150" };
  } else {
    const code = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>${heading} Demo</title>
</head>
<body>
    <h1>${subheading || heading}</h1>
    <script>
        console.log("Demo loaded successfully");
    </script>
</body>
</html>`;
    return { code, output: "Demo loaded successfully" };
  }
}

function stripScreenFillers(str) {
  if (typeof str !== 'string') return str;
  return str
    .replace(/\b(um+|hm+|ah+)\.{2,3}\s*/gi, '')
    .replace(/\b(um+|hm+|ah+),\s*/gi, '')
    .replace(/\b(um+|hm+|ah+)\b\s*/gi, '')
    .trim();
}

function postProcessSlides(slides, plan, domain, topic, subTopic, isDemoClass = false) {
  if (!Array.isArray(slides)) {
    throw new Error('Teaching engine expected an array of slides');
  }

  const rawTopic = (topic || 'Core Subject').trim();
  const rawSubTopic = (subTopic || '').trim();
  const detectedDemo = Boolean(isDemoClass) || /demo\s*class|demo\s*session|demo\s*lecture|\bdemo\b/i.test(`${rawTopic} ${rawSubTopic}`);
  const cleanTopic = rawTopic.replace(/\bdemo\s*(class|session|lecture)?\b/gi, '').replace(/\s{2,}/g, ' ').trim() || rawTopic;

  // ── PASS 0: DEMO CLASS GUARANTEED INSTRUCTOR INTRO & VS CODE CODING ──
  if (detectedDemo && slides.length > 0) {
    setOpeningSlideVisual(slides[0], cleanTopic);
    slides[0].narration = getMohanInstructorIntroNarration(cleanTopic);
    delete slides[0].openingCheckPauseSeconds;
    delete slides[0].openingCheckNarration;
    delete slides[0].openingContinuationNarration;
    slides[0].teachingStage = 'introduction';
    slides[0].sceneType = 'introduction';

    // Ensure at least one code slide (VS Code live coding) exists
    const hasCode = slides.some(s => s.isCode);
    if (!hasCode && slides.length >= 4) {
      const codeIdx = Math.min(3, slides.length - 2);
      slides[codeIdx].isCode = true;
      slides[codeIdx].sceneType = 'code';
      slides[codeIdx].teachingStage = 'example';
      slides[codeIdx].isDiagram = false;
      slides[codeIdx].mermaid = '';
      if (slides[codeIdx].visual) slides[codeIdx].visual.enabled = false;
      if (slides[codeIdx].realWorldVisual) slides[codeIdx].realWorldVisual.enabled = false;
      if (!slides[codeIdx].code) {
        slides[codeIdx].code = synthesizeRealCode(cleanTopic, slides[codeIdx].subheading || 'Hands-On Programming', 'PROGRAMMING');
        slides[codeIdx].codeOutput = 'Filtered Records: 42 matches found.\nExecution status: 0';
        slides[codeIdx].bullets = [slides[codeIdx].code];
      }
    }
  }

  // ── PASS 0B: NORMAL CLASS GUARANTEED ONLINE CLASS OPENING SEQUENCE ───
  if (!detectedDemo && slides.length > 0) {
    const s0 = slides[0];
    const rawS0Narration = (s0.narration || '').trim();
    const firstQIdx = rawS0Narration.indexOf('?');
    const firstQuestion = firstQIdx !== -1 ? rawS0Narration.slice(0, firstQIdx + 1) : '';
    const hasValidGeminiOpening = Boolean(
      rawS0Narration.length > 60 &&
      firstQIdx !== -1 &&
      /good\s+(morning|afternoon|evening|night)/i.test(firstQuestion) &&
      /hear/i.test(firstQuestion) &&
      /screen/i.test(firstQuestion) &&
      /(note|notebook|pen|paper)/i.test(rawS0Narration) &&
      /(doubt|question)/i.test(rawS0Narration)
    );

    s0.narration = hasValidGeminiOpening ? rawS0Narration : getLiveClassOpeningNarration(cleanTopic);
    s0.openingCheckPauseSeconds = 5;
    const openingCheckEnd = s0.narration.indexOf('?') + 1;
    s0.openingCheckNarration = s0.narration.slice(0, openingCheckEnd).trim();
    s0.openingContinuationNarration = s0.narration.slice(openingCheckEnd).trim();

    setOpeningSlideVisual(s0, cleanTopic);

    // Step 3 Guarantee: Ensure Scene 2 is the exact 15-second real silence pause
    const hasOpeningSilence = slides.length > 1 && (slides[1].isSilencePause || slides[1].sceneType === 'silence_pause' || /silence/i.test(slides[1].subheading || ''));
    if (!hasOpeningSilence) {
      slides.splice(1, 0, {
        heading: cleanTopic,
        subheading: 'Q and A 🤔',
        bullets: [
          'Q and A 🤔',
          'Feel free to unmute your microphone or ask in the chat'
        ],
        narration: '',
        isSilencePause: true,
        pauseDuration: 15.0,
        sceneType: 'silence_pause',
        teachingStage: 'introduction',
        app: 'ppt',
        isPPT: true,
        isCode: false,
        isDiagram: false,
        realWorldVisual: { enabled: false }
      });
    } else {
      slides[1].isSilencePause = true;
      slides[1].pauseDuration = 15.0;
      slides[1].sceneType = 'silence_pause';
      slides[1].subheading = 'Q and A 🤔';
      slides[1].bullets = ['Q and A 🤔'];
      slides[1].narration = '';
      slides[1].app = 'ppt';
      slides[1].isPPT = true;
      slides[1].isCode = false;
      slides[1].isDiagram = false;
      slides[1].realWorldVisual = { enabled: false };
    }

    // Step 4 Guarantee: Ensure Scene 3 starts with an energetic class kickoff & smooth transition to today's topic
    if (slides.length > 2) {
      const s2 = slides[2];
      const s2Narration = (s2.narration || '').trim();
      const hasTransition = /if\s*there\s*are\s*no\s*(more\s*)?doubts|no\s*doubts.*let'?s|since\s*there\s*are\s*no\s*doubts|let'?s\s*(get\s*started|start\s*(our\s*)?today'?s\s*class)/i.test(s2Narration);
      if (!hasTransition) {
        s2.narration = `Okay students, if there are no more doubts, come on, let's get started with our today's class! ${s2Narration}`.trim();
      }
    }
  }

  // ── PASS 0C: GUARANTEED CLOSING SEQUENCE (Summary, 10s Silence, Goodbye) ──
  if (slides.length > 3) {
    const parsedSubs = parseUserSubtopics(subTopic);
    const nextTopic = getNextClassTopic(cleanTopic, parsedSubs[0] || cleanTopic, parsedSubs);

    let closingSilenceIdx = -1;
    for (let i = slides.length - 1; i >= Math.max(2, slides.length - 3); i--) {
      if (slides[i].isSilencePause || slides[i].sceneType === 'silence_pause' || /silence/i.test(slides[i].subheading || '')) {
        closingSilenceIdx = i;
        break;
      }
    }

    if (closingSilenceIdx === -1 || closingSilenceIdx <= 1) {
      // Splicing in 10s silence pause and goodbye
      const closingSilenceSlide = {
        heading: cleanTopic,
        subheading: 'Q and A 🤔',
        bullets: [
          'Q and A 🤔',
          'Feel free to unmute your microphone or ask in the chat'
        ],
        narration: '',
        isSilencePause: true,
        pauseDuration: 10.0,
        sceneType: 'silence_pause',
        teachingStage: 'recap',
        app: 'ppt',
        isPPT: true,
        isCode: false,
        isDiagram: false,
        realWorldVisual: { enabled: false }
      };

      const goodbyeSlide = {
        heading: cleanTopic,
        subheading: 'Session Complete | Thank You!',
        bullets: [
          'Class Session Complete',
          'Practice today\'s concepts before our next class',
          'See you in the next session!'
        ],
        narration: getClosingGoodbyeNarration(),
        sceneType: 'closing_goodbye',
        teachingStage: 'recap',
        app: 'ppt',
        isPPT: true,
        isCode: false,
        isDiagram: false,
        realWorldVisual: { enabled: false }
      };

      const lastSlide = slides[slides.length - 1];
      if (lastSlide && !/doubt|question/i.test(lastSlide.narration || '')) {
        lastSlide.narration = `${lastSlide.narration || ''} In our next class, we will be looking at ${nextTopic}. Before we finish, does anyone have any doubts about what we learned today? Feel free to ask!`.trim();
      }

      slides.push(closingSilenceSlide, goodbyeSlide);
    } else {
      slides[closingSilenceIdx].isSilencePause = true;
      slides[closingSilenceIdx].pauseDuration = 10.0;
      slides[closingSilenceIdx].sceneType = 'silence_pause';
      slides[closingSilenceIdx].subheading = 'Q and A 🤔';
      slides[closingSilenceIdx].bullets = ['Q and A 🤔'];
      slides[closingSilenceIdx].narration = '';
      slides[closingSilenceIdx].app = 'ppt';
      slides[closingSilenceIdx].isPPT = true;
      slides[closingSilenceIdx].isCode = false;
      slides[closingSilenceIdx].isDiagram = false;
      slides[closingSilenceIdx].realWorldVisual = { enabled: false };

      if (closingSilenceIdx > 0) {
        const prevSlide = slides[closingSilenceIdx - 1];
        if (!/doubt|question/i.test(prevSlide.narration || '')) {
          prevSlide.narration = `${prevSlide.narration || ''} In our next class, we will be looking at ${nextTopic}. Before we finish, does anyone have any doubts about what we learned today? Feel free to ask!`.trim();
        }
      }

      if (closingSilenceIdx === slides.length - 1) {
        slides.push({
          heading: cleanTopic,
          subheading: 'Session Complete | Thank You!',
          bullets: [
            'Class Session Complete',
            'Practice today\'s concepts before our next class',
            'See you in the next session!'
          ],
          narration: getClosingGoodbyeNarration(),
          sceneType: 'closing_goodbye',
          teachingStage: 'recap',
          app: 'ppt',
          isPPT: true,
          isCode: false,
          isDiagram: false,
          realWorldVisual: { enabled: false }
        });
      } else {
        const afterSlide = slides[closingSilenceIdx + 1];
        afterSlide.sceneType = 'closing_goodbye';
        afterSlide.teachingStage = 'recap';
        if (!afterSlide.narration || afterSlide.narration.length < 15) {
          afterSlide.narration = getClosingGoodbyeNarration();
        }
      }
    }
  }

  // ── PASS 1: STRUCTURED VISUAL TEACHING ORDER & GUARDRAILS ─────────────
  // Guard Scene 0: MUST be an introduction; NEVER a real-world visual or diagram
  if (slides.length > 0) {
    if (slides[0].realWorldVisual && slides[0].realWorldVisual.enabled) {
      const targetIdx = Math.max(1, Math.min(slides.length - 2, 4));
      if (slides[targetIdx] && !slides[targetIdx].isDiagram && !slides[targetIdx].isCode) {
        slides[targetIdx].realWorldVisual = slides[0].realWorldVisual;
        slides[targetIdx].realWorldVisualTiming = slides[0].realWorldVisualTiming;
      }
      slides[0].realWorldVisual = { enabled: false };
      slides[0].realWorldVisualTiming = { enabled: false, appearAtSecond: 0, triggerPhrase: '' };
    }
    slides[0].isDiagram = false;
    slides[0].mermaid = '';
    slides[0].teachingStage = 'introduction';
  }

  // Guard Final Scene: MUST be a recap; NEVER a real-world visual or diagram
  if (slides.length > 1) {
    const lastIdx = slides.length - 1;
    if (slides[lastIdx].realWorldVisual && slides[lastIdx].realWorldVisual.enabled) {
      const prevIdx = lastIdx - 1;
      if (!slides[prevIdx].isDiagram && !slides[prevIdx].isCode) {
        slides[prevIdx].realWorldVisual = slides[lastIdx].realWorldVisual;
        slides[prevIdx].realWorldVisualTiming = slides[lastIdx].realWorldVisualTiming;
      }
      slides[lastIdx].realWorldVisual = { enabled: false };
      slides[lastIdx].realWorldVisualTiming = { enabled: false, appearAtSecond: 0, triggerPhrase: '' };
    }
    slides[lastIdx].isDiagram = false;
    slides[lastIdx].mermaid = '';
    slides[lastIdx].teachingStage = 'recap';
  }

  // Reorder if realWorldVisual appears BEFORE the technical diagram:
  // (The real-world scenario must act as reinforcement AFTER the technical diagram/code)
  let firstDiagramIdx = -1;
  let firstRealWorldIdx = -1;
  for (let i = 0; i < slides.length; i++) {
    if (firstDiagramIdx === -1 && (slides[i].isDiagram || slides[i].isCode || (slides[i].visual && slides[i].visual.enabled))) {
      firstDiagramIdx = i;
    }
    if (firstRealWorldIdx === -1 && slides[i].realWorldVisual && slides[i].realWorldVisual.enabled) {
      firstRealWorldIdx = i;
    }
  }

  if (firstDiagramIdx !== -1 && firstRealWorldIdx !== -1 && firstRealWorldIdx < firstDiagramIdx) {
    const targetIdx = Math.max(firstDiagramIdx + 1, Math.min(slides.length - 2, firstDiagramIdx + 2));
    if (!slides[targetIdx].isDiagram && !slides[targetIdx].isCode) {
      const rwData = slides[firstRealWorldIdx].realWorldVisual;
      const rwTiming = slides[firstRealWorldIdx].realWorldVisualTiming;
      slides[firstRealWorldIdx].realWorldVisual = { enabled: false };
      slides[firstRealWorldIdx].realWorldVisualTiming = { enabled: false, appearAtSecond: 0, triggerPhrase: '' };
      slides[targetIdx].realWorldVisual = rwData;
      slides[targetIdx].realWorldVisualTiming = rwTiming;
    }
  }

  const usedReferencesSet = new Set();

  let processedSlides = slides.map((slide, idx) => {
    // Sanitize narration
    slide.narration = sanitizeNarration(slide.narration || '');

    // Strict preservation of user topic and subtopic as heading and subheading
    const parsedSubtopics = parseUserSubtopics(subTopic);
    if (idx === 0) {
      slide.heading = cleanTopic || (slide.heading || 'Lesson Overview');
      if (detectedDemo) {
        slide.subheading = 'Welcome & Instructor Introduction';
      } else if (parsedSubtopics.length > 1) {
        slide.subheading = parsedSubtopics[0];
      } else {
        slide.subheading = (subTopic && subTopic.trim()) ? subTopic.trim() : (slide.subheading || cleanTopic);
      }
    } else if (cleanTopic) {
      if (!slide.heading || /blueprint|restaurant|magic|journey|adventure|story|mystery|secret|intro|welcome/i.test(slide.heading)) {
        slide.heading = cleanTopic;
      }
      if (!slide.heading.toLowerCase().includes(cleanTopic.toLowerCase())) {
        if (slide.heading && (!slide.subheading || slide.subheading === cleanTopic)) {
          slide.subheading = slide.heading;
        }
        slide.heading = cleanTopic;
      }
      // If the slide ended up with the entire raw multi-subtopic string, clean it up
      if (slide.subheading && subTopic && slide.subheading.trim() === subTopic.trim() && parsedSubtopics.length > 1) {
        const subIdx = Math.min(idx, parsedSubtopics.length - 1);
        slide.subheading = parsedSubtopics[subIdx] || slide.subheading;
      }
    }

    // Guard against excessively long subheadings (e.g. accidental syllabus dump)
    if (slide.subheading && slide.subheading.length > 80) {
      const firstPart = slide.subheading.split(/[\n;]| {2,}/)[0].trim();
      slide.subheading = firstPart.length > 5 ? firstPart : slide.subheading.slice(0, 75);
    }

    // Word count and timing estimate
    const wordCount = slide.narration.split(/\s+/).filter(Boolean).length;
    const estimatedSecs = Math.max(15, Math.round((wordCount / WORDS_PER_MINUTE) * 60));
    slide.estimatedDurationSeconds = slide.estimatedDurationSeconds || estimatedSecs;

    // Fill pedagogical metadata defaults if missing
    if (!slide.sceneType) {
      if (idx === 0) slide.sceneType = 'hook';
      else if (idx === slides.length - 1) slide.sceneType = 'summary';
      else if (slide.isCode) slide.sceneType = 'code';
      else if (slide.isDiagram) slide.sceneType = 'diagram';
      else slide.sceneType = 'concept';
    }
        // Keep Tier 1 concept explanations free from real-world visuals
    if (
      slide.teachingStage === 'concept_explanation' &&
      slide.realWorldVisual &&
      slide.realWorldVisual.enabled
    ) {
      slide.realWorldVisual = { enabled: false };
      slide.realWorldVisualTiming = {
        enabled: false,
        appearAtSecond: 0,
        triggerPhrase: ''
      };
    }
    // Assign and normalize teachingStage
    const validStages = [
      'introduction',
      'concept_explanation',
      'technical_visual',
      'diagram_explanation',
      'example',
      'real_world_application',
      'real_world_annotation',
      'concept_mapping',
      'recap'
    ];
    if (idx === 0) {
      slide.teachingStage = 'introduction';
    } else if (idx === slides.length - 1) {
      slide.teachingStage = 'recap';
    } else if (slide.realWorldVisual && slide.realWorldVisual.enabled) {
      slide.teachingStage = (slide.teachingStage && slide.teachingStage.includes('annotation')) 
        ? 'real_world_annotation' 
        : 'real_world_application';
    } else if (slide.isDiagram || (slide.visual && slide.visual.enabled)) {
      slide.teachingStage = 'technical_visual';
    } else if (!slide.teachingStage || !validStages.includes(slide.teachingStage)) {
      if (idx === 1) slide.teachingStage = 'concept_explanation';
      else if (idx === 2) slide.teachingStage = 'example';
      else if (idx === slides.length - 2) slide.teachingStage = 'concept_mapping';
      else slide.teachingStage = 'concept_explanation';
    }
    // Final Tier 1 visual safeguard after teachingStage assignment
    if (slide.teachingStage === 'concept_explanation') {
      slide.realWorldVisual = { enabled: false };
      slide.realWorldVisualTiming = {
        enabled: false,
        appearAtSecond: 0,
        triggerPhrase: ''
      };
    }

    if (!slide.teachingPurpose) {
      if (slide.sceneType === 'hook') slide.teachingPurpose = 'create_curiosity';
      else if (slide.sceneType === 'summary') slide.teachingPurpose = 'build_mental_model';
      else if (slide.sceneType === 'code') slide.teachingPurpose = 'demonstrate_implementation';
      else if (slide.sceneType === 'diagram') slide.teachingPurpose = 'visualize_structure';
      else slide.teachingPurpose = 'explain_core_mechanics';
    }

    // ── MUTUAL EXCLUSIVITY & SANITIZATION FOR BOARD (Decision 4 & 2) ──
    const USE_WHITEBOARD_FLOWCHARTS = process.env.USE_WHITEBOARD_FLOWCHARTS !== 'false';

    if (Array.isArray(slide.strokes) && slide.strokes.length > 0) {
      if (!slide.board) slide.board = {};
      slide.board.strokes = slide.strokes;
    }

    const normalizedBoard = diagramService.slideToBoard(slide);
    if (normalizedBoard) {
      slide.board = normalizedBoard;
    } else if (slide.board && Array.isArray(slide.board.nodes)) {
      slide.board = Array.isArray(slide.board.strokes) && slide.board.strokes.length > 0
        ? Object.assign({}, slide.board, { nodes: [], edges: [] })
        : null;
    }

    let hasValidBoard = !!(slide.board && (
      (Array.isArray(slide.board.nodes) && slide.board.nodes.length > 0) ||
      (Array.isArray(slide.board.strokes) && slide.board.strokes.length > 0)
    ));

    // Adapter: convert legacy or Gemini flowchart/diagram data into animated whiteboard board
    if (!hasValidBoard && USE_WHITEBOARD_FLOWCHARTS) {
      if (slide.visual && slide.visual.enabled !== false && Array.isArray(slide.visual.nodes) && slide.visual.nodes.length > 0) {
        try {
          const convertedBoard = diagramService.visualToBoard(slide.visual, slide.heading);
          if (convertedBoard && convertedBoard.nodes && convertedBoard.nodes.length > 0) {
            slide.board = convertedBoard;
            hasValidBoard = true;
          }
        } catch (convErr) {
          console.warn(`[TeachingEngine] Failed to convert visual to whiteboard board on slide ${idx + 1}: ${convErr.message}`);
        }
      } else if (slide.mermaid && slide.mermaid.trim()) {
        try {
          const convertedBoard = diagramService.mermaidToBoard(slide.mermaid, slide.heading);
          if (convertedBoard && convertedBoard.nodes && convertedBoard.nodes.length > 0) {
            slide.board = convertedBoard;
            hasValidBoard = true;
          }
        } catch (convErr) {
          console.warn(`[TeachingEngine] Failed to convert mermaid to whiteboard board on slide ${idx + 1}: ${convErr.message}`);
        }
      }
    }

    if (hasValidBoard) {
      slide.isCode = false;
      slide.isDiagram = false;
      slide.mermaid = '';
      if (slide.visual) slide.visual.enabled = false;
      if (slide.realWorldVisual) {
        slide.realWorldVisual = { enabled: false };
        slide.realWorldVisualTiming = { enabled: false, appearAtSecond: 0, triggerPhrase: '' };
      }
      if (!slide.visualType) slide.visualType = 'whiteboard_drawing';

      // Decision 2: sanitize board.heading to max 4 words
      if (slide.board.heading && typeof slide.board.heading === 'string') {
        const words = slide.board.heading.trim().split(/\s+/);
        slide.board.heading = words.slice(0, 4).join(' ');
      }
    }

    const hasVisual = !hasValidBoard && slide.visual && slide.visual.enabled !== false && (slide.visual.nodes && slide.visual.nodes.length > 0);
    if (!hasValidBoard && (slide.isDiagram || hasVisual || (slide.mermaid && slide.mermaid.trim()))) {
      slide.isCode = false;

      // STRICT ISOLATION: Diagram slides must never have realWorldVisual enabled
      if (slide.realWorldVisual && slide.realWorldVisual.enabled) {
        slide.realWorldVisual = { enabled: false };
        slide.realWorldVisualTiming = { enabled: false, appearAtSecond: 0, triggerPhrase: '' };
      }

      // Sanitize and strictly enforce visual type to one of the 6 supported types
      if (hasVisual) {
        const rawType = (slide.visual.type || '').toLowerCase();
        if (rawType.includes('seq')) slide.visual.type = 'sequence';
        else if (rawType.includes('arch')) slide.visual.type = 'architecture';
        else if (rawType.includes('tree')) slide.visual.type = 'tree';
        else if (rawType.includes('comp')) slide.visual.type = 'comparison';
        else if (rawType.includes('concept')) slide.visual.type = 'concept';
        else slide.visual.type = 'flowchart';

        slide.visual.enabled = true;
      }

      let validMermaid = '';
      // 1. If structured visual exists, compile cleanly from visual
      if (hasVisual) {
        try {
          validMermaid = visualToMermaid(slide.visual);
        } catch (err) {
          console.warn(`[TeachingEngine] Failed to compile visual to mermaid on slide ${idx + 1}:`, err.message);
        }
      }

      // 2. If no visual but raw mermaid is present, sanitize with diagramService (backward compatibility)
      if (!validMermaid && slide.mermaid && slide.mermaid.trim()) {
        try {
          validMermaid = diagramService.sanitizeMermaid(slide.mermaid);
        } catch (e) {
          console.warn(`[TeachingEngine] Sanitizing mermaid failed on slide ${idx + 1}:`, e.message);
        }
      }

      if (validMermaid) {
        slide.isDiagram = true;
        slide.mermaid = validMermaid;
        if (!slide.visualType) {
          slide.visualType = slide.visual?.type ? `${slide.visual.type}_diagram` : 'flowchart_diagram';
        }
      } else {
        // Fallback: render as normal slide
        slide.isDiagram = false;
        slide.mermaid = '';
        if (slide.visual) slide.visual.enabled = false;
        if (!slide.visualType) slide.visualType = 'callout_card';
      }

      if (!slide.bullets) slide.bullets = [];
    } else {
      slide.isDiagram = false;
      slide.mermaid = '';
      if (slide.visual) slide.visual.enabled = false;
      if (!slide.visualType) slide.visualType = slide.isCode ? 'code_editor' : 'callout_card';
    }

    // Process visualTiming for diagram slides
    if (slide.isDiagram || hasVisual) {
      if (!slide.visualTiming) {
        slide.visualTiming = { enabled: true };
      } else {
        slide.visualTiming.enabled = true;
      }

      const totalSecs = slide.estimatedDurationSeconds || 30;

      // Extract or compute triggerPhrase
      if (!slide.visualTiming.triggerPhrase) {
        const sentences = (slide.narration || '').split(/(?<=[.?!])\s+/);
        const visualSentence = sentences.find(s => /visual|diagram|look at|see this|trace|chart|flow|stack|overview/i.test(s));
        if (visualSentence) {
          slide.visualTiming.triggerPhrase = visualSentence.trim();
        } else if (sentences.length > 1) {
          slide.visualTiming.triggerPhrase = sentences[1].trim();
        } else {
          slide.visualTiming.triggerPhrase = "Let's examine how this works.";
        }
      }

      let calculatedSec = slide.visualTiming.appearAtSecond;
      if (!calculatedSec || calculatedSec <= 0 || calculatedSec >= totalSecs) {
        if (slide.visualTiming.triggerPhrase && slide.narration) {
          const phraseIdx = slide.narration.toLowerCase().indexOf(slide.visualTiming.triggerPhrase.toLowerCase().substring(0, 20));
          if (phraseIdx !== -1 && slide.narration.length > 0) {
            const ratio = phraseIdx / slide.narration.length;
            calculatedSec = Math.round(Math.max(0.20, Math.min(0.60, ratio)) * totalSecs);
          }
        }
        if (!calculatedSec || calculatedSec <= 0) {
          calculatedSec = Math.round(Math.max(3, totalSecs * 0.30));
        }
      }

      slide.visualTiming.appearAtSecond = Math.max(2.5, Math.min(Math.round(totalSecs * 0.75), calculatedSec));
    } else {
      slide.visualTiming = { enabled: false, appearAtSecond: 0, triggerPhrase: '' };
    }

    // ── INTELLIGENT REAL-WORLD CONNECTION ENGINE ENRICHMENT & VALIDATION ──
    slide = realWorldConnectionEngine.enrichAndValidateSlide(slide, topic, domain, usedReferencesSet, subTopic);

    // Process realWorldVisual and realWorldVisualTiming (Topic-Independent AI Decision)
    const hasRealWorld = !!(slide.realWorldVisual && slide.realWorldVisual.enabled === true &&
      (slide.realWorldVisual.scenario || slide.realWorldVisual.imagePrompt));

    if (hasRealWorld) {
      slide.realWorldVisual.enabled = true;

      // Normalize visualType among the 5 strategies
      const validTypes = ['direct', 'analogy', 'process', 'comparison', 'spatial'];
      let vType = (slide.realWorldVisual.visualType || '').toLowerCase().trim();
      if (!validTypes.includes(vType)) {
        if (vType.includes('anal')) vType = 'analogy';
        else if (vType.includes('proc')) vType = 'process';
        else if (vType.includes('comp')) vType = 'comparison';
        else if (vType.includes('spat') || vType.includes('hier')) vType = 'spatial';
        else vType = 'direct';
      }
      slide.realWorldVisual.visualType = vType;

      if (!slide.realWorldVisual.scenario) {
        slide.realWorldVisual.scenario = `Real-world visual for ${slide.heading}`;
      }
      if (!slide.realWorldVisual.imagePrompt) {
        const conceptName = slide.subheading || slide.heading || 'the concept';
        const scenario = slide.realWorldVisual.scenario || '';
        const vType = slide.realWorldVisual.visualType || 'direct';
        const mappingList = slide.realWorldVisual.conceptMapping || [];

        // Build a concrete visual description from the concept mappings
        let mappingDesc = '';
        if (mappingList.length > 0) {
          const parts = mappingList.map((m, idx) => {
            const colors = ['red', 'blue', 'green', 'orange', 'purple', 'teal'];
            const color = colors[idx % colors.length];
            return `a ${color} illustrated ${m.realWorldElement} labeled "${m.realWorldElement} (${m.concept})"`;
          });
          mappingDesc = `with bold arrows pointing to: ${parts.join(', ')}`;
        }

        let layoutDesc = '';
        if (vType === 'analogy') layoutDesc = `On the left side, show "${conceptName}" as the main concept in a large labeled card. ${mappingDesc || 'With arrows pointing to real-world examples on the right side.'}`;
        else if (vType === 'process') layoutDesc = `Show the steps of "${conceptName}" flowing left to right, each step in a labeled card with arrows between them. ${mappingDesc}`;
        else if (vType === 'comparison') layoutDesc = `Show a side-by-side comparison explaining "${conceptName}", with two labeled panels. ${mappingDesc}`;
        else if (vType === 'spatial') layoutDesc = `Show "${conceptName}" as a hierarchy or layered diagram, with the main concept on top and sub-concepts below. ${mappingDesc}`;
        else layoutDesc = `Show "${conceptName}" as the main concept in a large labeled card on the left. ${mappingDesc || 'With arrows pointing to its real-world examples on the right side.'}`;

        slide.realWorldVisual.imagePrompt = `Educational diagram that visually explains "${conceptName}". ${scenario ? `Real-world example: ${scenario}. ` : ''}${layoutDesc} Each element should have a flat colorful vector illustration of the real object and a clear text label. Use bold dark arrows to show the relationships. White background, clean 16:9 layout.`;
      }
      if (!slide.realWorldVisual.purpose) {
        slide.realWorldVisual.purpose = `Help students intuitively understand ${slide.heading} through a real-world scenario`;
      }
      if (!Array.isArray(slide.realWorldVisual.conceptMapping)) {
        slide.realWorldVisual.conceptMapping = [];
      }

      if (!slide.realWorldVisualTiming) {
        slide.realWorldVisualTiming = { enabled: true };
      } else {
        slide.realWorldVisualTiming.enabled = true;
      }

      const totalSecs = slide.estimatedDurationSeconds || 30;
      if (!slide.realWorldVisualTiming.triggerPhrase) {
        const sentences = (slide.narration || '').split(/(?<=[.?!])\s+/);
        const analogySentence = sentences.find(s => /imagine|picture|think of|like a|consider a|for example|real-world|look at|in this scenario|suppose/i.test(s));
        if (analogySentence) {
          slide.realWorldVisualTiming.triggerPhrase = analogySentence.trim();
        } else if (sentences.length > 1) {
          slide.realWorldVisualTiming.triggerPhrase = sentences[1].trim();
        } else {
          slide.realWorldVisualTiming.triggerPhrase = "Let's look at a real-world example.";
        }
      }

      let calculatedSec = slide.realWorldVisualTiming.appearAtSecond;
      if (!calculatedSec || calculatedSec <= 0 || calculatedSec >= totalSecs) {
        if (slide.realWorldVisualTiming.triggerPhrase && slide.narration) {
          const phraseIdx = slide.narration.toLowerCase().indexOf(slide.realWorldVisualTiming.triggerPhrase.toLowerCase().substring(0, 25));
          if (phraseIdx !== -1 && slide.narration.length > 0) {
            const ratio = phraseIdx / slide.narration.length;
            calculatedSec = Math.round(Math.max(0.18, Math.min(0.60, ratio)) * totalSecs);
          }
        }
        if (!calculatedSec || calculatedSec <= 0) {
          calculatedSec = Math.round(Math.max(3, totalSecs * 0.28));
        }
      }

      slide.realWorldVisualTiming.appearAtSecond = Math.max(2.5, Math.min(Math.round(totalSecs * 0.75), calculatedSec));

      // Process and normalize annotations (arrows, callouts, highlights, boxes)
      const baseAppear = slide.realWorldVisualTiming.appearAtSecond || 4;
      let mappings = slide.realWorldVisual.conceptMapping || [];
      if (mappings.length === 0) {
        const scenarioText = slide.realWorldVisual.scenario || '';
        const parts = scenarioText
          .split(/,|\sand\s|\swith\s/i)
          .map(p => p.trim())
          .filter(p => p.length > 3 && !/scene|background|foreground|setting/i.test(p));

        if (parts.length >= 2) {
          slide.realWorldVisual.conceptMapping = parts.slice(0, 3).map((part, pIdx) => ({
            realWorldElement: part.replace(/^(a|an|the)\s+/i, '').trim(),
            concept: pIdx === 0 ? 'Primary Actor' : (pIdx === 1 ? 'Intermediary / Process' : 'Target / Resource')
          }));
        } else {
          slide.realWorldVisual.conceptMapping = [
            { realWorldElement: 'Physical Analogy', concept: slide.subheading || slide.heading }
          ];
        }
        mappings = slide.realWorldVisual.conceptMapping;
      }

      if (!Array.isArray(slide.realWorldVisual.annotations) || slide.realWorldVisual.annotations.length === 0) {
        slide.realWorldVisual.annotations = mappings.map((m, mIdx, arr) => {
          const count = Math.max(1, arr.length);
          const xPos = Number((0.20 + (mIdx / Math.max(1, count - 1)) * 0.60).toFixed(2));
          return {
            type: 'callout',
            target: m.realWorldElement,
            label: m.realWorldElement,
            concept: m.concept,
            x: xPos,
            y: 0.35,
            appearAtSecond: Number((baseAppear + (mIdx * 2.0)).toFixed(1)),
            triggerPhrase: m.realWorldElement
          };
        });
      } else {
        // Validate and clamp coordinates, sync timing
        slide.realWorldVisual.annotations = slide.realWorldVisual.annotations.map((ann, aIdx) => {
          const validTypes = ['arrow', 'callout', 'highlight', 'box', 'circle', 'label'];
          ann.type = validTypes.includes(ann.type) ? ann.type : 'callout';
          ann.x = Math.max(0.05, Math.min(0.95, typeof ann.x === 'number' ? ann.x : 0.5));
          ann.y = Math.max(0.05, Math.min(0.95, typeof ann.y === 'number' ? ann.y : 0.5));
          if (typeof ann.toX === 'number') ann.toX = Math.max(0.05, Math.min(0.95, ann.toX));
          if (typeof ann.toY === 'number') ann.toY = Math.max(0.05, Math.min(0.95, ann.toY));

          if (ann.triggerPhrase && slide.narration) {
            const phraseIdx = slide.narration.toLowerCase().indexOf(ann.triggerPhrase.toLowerCase().substring(0, 20));
            if (phraseIdx !== -1 && slide.narration.length > 0) {
              const ratio = phraseIdx / slide.narration.length;
              ann.appearAtSecond = Math.max(baseAppear, Math.round(ratio * totalSecs));
            }
          }
          if (!ann.appearAtSecond || ann.appearAtSecond < baseAppear) {
            ann.appearAtSecond = Number((baseAppear + (aIdx * 2.0)).toFixed(1));
          }
          return ann;
        });
      }
    } else {
      slide.realWorldVisual = { enabled: false };
      slide.realWorldVisualTiming = { enabled: false, appearAtSecond: 0, triggerPhrase: '' };
    }

    const hasDiagramVisual = hasDiagramContent(slide);
    if (hasDiagramVisual) slide.isCode = false;

    if (isCodeSlide(slide)) {
      slide.app = 'vscode';
      slide.isCode = true;
      slide.isPPT = false;
      slide.isDiagram = false;
      slide.mermaid = '';
      if (slide.visual) slide.visual.enabled = false;
      if (slide.realWorldVisual) slide.realWorldVisual = { enabled: false };

      if (!slide.fileName) {
        if (domain === 'PROGRAMMING' || /python/i.test(slide.heading)) slide.fileName = 'main.py';
        else if (/javascript|node|react/i.test(slide.heading)) slide.fileName = 'index.js';
        else if (/java/i.test(slide.heading)) slide.fileName = 'Main.java';
        else if (/c\+\+/i.test(slide.heading)) slide.fileName = 'main.cpp';
        else slide.fileName = 'main.py';
      }

      if (!slide.runCommand) {
        if (slide.fileName.endsWith('.py')) slide.runCommand = `python ${slide.fileName}`;
        else if (slide.fileName.endsWith('.js')) slide.runCommand = `node ${slide.fileName}`;
        else if (slide.fileName.endsWith('.java')) slide.runCommand = `java Main`;
        else if (slide.fileName.endsWith('.cpp')) slide.runCommand = `g++ main.cpp -o main && ./main`;
        else slide.runCommand = `python ${slide.fileName}`;
      }

      let validCode = '';
      let validOutput = slide.codeOutput || '';

      if (slide.code && isRealCodeString(slide.code)) {
        validCode = slide.code;
      } else if (Array.isArray(slide.bullets) && slide.bullets.length === 1 && isRealCodeString(slide.bullets[0])) {
        const parts = slide.bullets[0].split(/\n\n==== OUTPUT ====\n|\n==== OUTPUT ====\n|\\N\\N==== OUTPUT ====\\N/);
        validCode = parts[0].replace(/\\N/g, '\n');
        if (!validOutput && parts.length > 1) validOutput = parts[1].replace(/\\N/g, '\n');
      }

      // If no valid code found (e.g. bullets contained descriptive English sentences), synthesize real executable code!
      if (!validCode) {
        const synthesized = synthesizeRealCode(slide, domain);
        validCode = synthesized.code;
        if (!validOutput) validOutput = synthesized.output;
      }

      slide.code = validCode;
      slide.codeOutput = validOutput;
      slide.bullets = [validCode + (validOutput ? `\n\n==== OUTPUT ====\n${validOutput}` : '')];
    } else {
      // Classify non-code slides into Drawing (MS Paint) vs Text/Images (PowerPoint):
      // Paint is STRICTLY for drawing (board strokes, flowchart, diagrams drawn with strokes).
      // Images (realWorldVisual, imageUrl, imagePath) and text theory slides are rendered in PowerPoint (PPT)!
      const hasImage = !!(
        slide.imagePath || slide.imageUrl ||
        (Array.isArray(slide.outputImages) && slide.outputImages.length > 0) ||
        (slide.realWorldVisual && (slide.realWorldVisual.enabled || slide.realWorldVisual.imagePath || slide.realWorldVisual.imageUrl))
      );

      const hasDrawing = hasBoardContent(slide) || (!hasImage && hasDiagramVisual);

      if (slide.isSilencePause || slide.sceneType === 'silence_pause' || /silence\s*pause/i.test(slide.subheading || '')) {
        slide.isSilencePause = true;
        slide.sceneType = 'silence_pause';
        slide.pauseDuration = Number(slide.pauseDuration) || (slide.subheading && slide.subheading.includes('10') ? 10.0 : 15.0);
        slide.narration = '';
        slide.app = 'ppt';
        slide.isPPT = true;
        slide.isCode = false;
        slide.isDiagram = false;
        slide.mermaid = '';
        slide.visual = { enabled: false };
        slide.realWorldVisual = { enabled: false };
        slide.estimatedDurationSeconds = slide.pauseDuration;
      } else if (hasDrawing) {
        slide.app = 'paint';
        slide.isCode = false;
        slide.isPPT = false;
      } else {
        // Pure text, theory slides, and slides with images: rendered in authentic Microsoft PowerPoint
        slide.app = 'ppt';
        slide.isCode = false;
        slide.isPPT = true;
        slide.visualType = hasImage ? 'real_world_visual' : 'presentation';
      }

      // For non-code slides: ensure bullets array is valid
      if (!Array.isArray(slide.bullets)) {
        slide.bullets = [];
      }

      // If this is a text/PPT slide without visual diagrams or drawings, guarantee bullets are never empty
      const isPureTextSlide = !hasDrawing;
      if (isPureTextSlide && slide.bullets.length === 0) {
        if (Array.isArray(slide.keyPoints) && slide.keyPoints.length > 0) slide.bullets = slide.keyPoints;
        else if (Array.isArray(slide.points) && slide.points.length > 0) slide.bullets = slide.points;
        else if (Array.isArray(slide.takeaways) && slide.takeaways.length > 0) slide.bullets = slide.takeaways;
        else if (typeof slide.content === 'string' && slide.content.trim()) slide.bullets = [slide.content.trim()];
        else if (typeof slide.text === 'string' && slide.text.trim()) slide.bullets = [slide.text.trim()];
        else if (slide.narration && typeof slide.narration === 'string') {
          const sentences = slide.narration
            .split(/(?<=[.!?])\s+/)
            .map(s => s.trim())
            .filter(s => s.length >= 20 && !/^(welcome|hello|today|in this|let'?s\s+(begin|start|look)|imagine)/i.test(s));
          if (sentences.length >= 2) {
            slide.bullets = sentences.slice(0, 3);
          } else if (sentences.length === 1) {
            slide.bullets = [
              sentences[0],
              `Understanding the core concepts of ${slide.subheading || slide.heading}`,
              `Key principles and practical implementation in ${slide.heading}`
            ];
          } else {
            slide.bullets = [
              `Core overview and essential principles of ${slide.subheading || slide.heading}`,
              `Structured implementation and best practices in ${slide.heading}`,
              `Practical real-world execution and common patterns`
            ];
          }
        }
      }
    }

    // GUARANTEE ZERO FILLER WORDS ON SCREEN (Fillers are strictly audio narration only)
    if (slide.heading) slide.heading = stripScreenFillers(slide.heading);
    if (slide.subheading) slide.subheading = stripScreenFillers(slide.subheading);
    if (!slide.isCode && Array.isArray(slide.bullets)) {
      slide.bullets = slide.bullets.map(b => stripScreenFillers(b)).filter(Boolean);
    }
    if (slide.board) {
      if (slide.board.heading) slide.board.heading = stripScreenFillers(slide.board.heading);
      if (Array.isArray(slide.board.nodes)) {
        slide.board.nodes.forEach(n => { if (n.label) n.label = stripScreenFillers(n.label); });
      }
      if (Array.isArray(slide.board.notes)) {
        slide.board.notes.forEach(nt => { if (nt.text) nt.text = stripScreenFillers(nt.text); });
      }
    }
    if (slide.visual) {
      if (slide.visual.title) slide.visual.title = stripScreenFillers(slide.visual.title);
      if (Array.isArray(slide.visual.nodes)) {
        slide.visual.nodes.forEach(n => { if (n.label) n.label = stripScreenFillers(n.label); });
      }
    }

    return slide;
  });

  // Guarantee at least one authentic real-world connection across the course
  processedSlides = realWorldConnectionEngine.ensureCourseConnection(processedSlides, topic, subTopic, domain);

    if (processedSlides.length > 0) {
    setOpeningSlideVisual(processedSlides[0], cleanTopic);
  }

  // Validate deep concept explanations
  processedSlides = processedSlides.map(slide => {
    if (slide.teachingStage === 'concept_explanation') {
      const validationResult = validatePedagogy(slide, domain);

      // Store validation results without removing slide content
      slide.pedagogyValidation = validationResult;
    }

    return slide;
  });

  return processedSlides;
}

/**
 * Main entry point: Generates a complete, high-quality educational teaching script.
 *
 * @param {Object} params
 * @param {string} params.topic - Main topic
 * @param {string} params.subTopic - Subtopic or focus area
 * @param {number|string} params.durationMinutes - Target video duration in minutes
 * @returns {Promise<Object>} { success: true, text: string, plan: Object, domain: string }
 */
async function generateTeachingScript({ topic, subTopic, durationMinutes = 5, isDemoClass }) {
  if (!topic || topic.trim() === '') {
    throw new Error('Topic is required for script generation');
  }

  const rawTopic = topic.trim();
  const rawSubTopic = (subTopic || '').trim();
  const detectedDemo = Boolean(isDemoClass) || /demo\s*class|demo\s*session|demo\s*lecture|\bdemo\b/i.test(`${rawTopic} ${rawSubTopic}`);
  const cleanTopic = rawTopic.replace(/\bdemo\s*(class|session|lecture)?\b/gi, '').replace(/\s{2,}/g, ' ').trim() || rawTopic;

  let domain = classifyDomain(cleanTopic, rawSubTopic);
  if (detectedDemo && (domain === 'GENERAL' || domain === 'GENERAL_ACADEMIC')) {
    domain = 'PROGRAMMING';
  }

  const userSubtopics = parseUserSubtopics(rawSubTopic).filter(st => !/^\s*demo(\s*class|\s*session|\s*lecture)?\s*$/i.test(st));
  const plan = getDurationPlan(durationMinutes, userSubtopics.length);

  console.log(`[TeachingEngine] Planning lesson: Topic="${cleanTopic}" (DemoMode=${detectedDemo}), SubTopic="${rawSubTopic}", Duration=${plan.mins}m, Domain=${domain}, Scenes=${plan.sceneCount}, TargetWords=~${plan.totalTargetWords}, ParsedSubtopics=${userSubtopics.length}`);

  // Initialize @google/genai client with proper Vertex AI / API Key precedence
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  const useVertexAi = process.env.GOOGLE_GENAI_USE_VERTEXAI === 'true' || !apiKey;
  const clientConfig = {};

  if (useVertexAi) {
    clientConfig.vertexai = true;
    clientConfig.project = process.env.GOOGLE_CLOUD_PROJECT || 'sky-meet-01';
    clientConfig.location = process.env.GOOGLE_CLOUD_LOCATION || 'us-central1';
  } else {
    clientConfig.apiKey = apiKey.trim();
  }

  const client = new GoogleGenAI(clientConfig);

  const primaryModel = process.env.GEMINI_SCRIPT_MODEL || 'gemini-2.5-flash';
  const envFallbacks = process.env.GEMINI_FALLBACK_MODELS 
    ? process.env.GEMINI_FALLBACK_MODELS.split(',').map(m => m.trim())
    : ['gemini-2.5-flash'];
  
  const candidateModels = [...new Set([primaryModel, ...envFallbacks])].filter(m => m !== 'gemini-2.0-flash-001');

  // Generate dynamic topic coverage checklist
  const coverageChecklist =
    await generateCoverageChecklist(
      client,
      primaryModel,
      cleanTopic,
      rawSubTopic,
      domain,
      plan.mins
    );

  console.log(
    "[TopicCoverage] Required subtopics:",
    coverageChecklist
  );

  
  const defaultTimeoutMs = 180000;
  const timeoutMs = process.env.GEMINI_SCRIPT_TIMEOUT_MS 
    ? parseInt(process.env.GEMINI_SCRIPT_TIMEOUT_MS, 10) 
    : defaultTimeoutMs;

  console.log(`[TeachingEngine] Gemini provider: ${useVertexAi ? 'vertex-ai' : 'api-key'}`);
  if (useVertexAi) {
    console.log(`[TeachingEngine] Project: ${clientConfig.project} | Location: ${clientConfig.location}`);
  }
  console.log(`[TeachingEngine] Candidate models: [${candidateModels.join(', ')}] | Timeout: ${Math.round(timeoutMs / 1000)}s`);

  const jsonSchema = {
    type: 'array',
    items: {
      type: 'object',
      properties: {
        heading: { type: 'string' },
        subheading: { type: 'string' },
        bullets: {
          type: 'array',
          items: { type: 'string' }
        },
        narration: { type: 'string' },
        isCode: { type: 'boolean' },
        isDiagram: { type: 'boolean' },
        diagramType: { type: 'string', enum: ['flowchart'] },
        title: { type: 'string' },
        nodes: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              label: { type: 'string' },
              shape: {
                type: 'string',
                enum: ['terminator', 'rect', 'diamond', 'parallelogram', 'ellipse', 'document', 'cylinder', 'hexagon', 'predefined_process', 'manual_input', 'delay', 'display']
              },
              color: { type: 'string' },
              sentenceIndex: { type: 'number' }
            },
            required: ['id', 'label', 'shape']
          }
        },
        edges: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              from: { type: 'string' },
              to: { type: 'string' },
              label: { type: 'string' },
              arrow: { type: 'boolean' },
              color: { type: 'string' },
              sentenceIndex: { type: 'number' }
            },
            required: ['from', 'to']
          }
        },
        notes: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              text: { type: 'string' },
              color: { type: 'string' },
              sentenceIndex: { type: 'number' }
            },
            required: ['text']
          }
        },
        mermaid: { type: 'string' },
        visual: {
          type: 'object',
          properties: {
            enabled: { type: 'boolean' },
            type: {
              type: 'string',
              enum: ['flowchart', 'concept', 'architecture', 'sequence', 'tree', 'comparison']
            },
            title: { type: 'string' },
            nodes: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  label: { type: 'string' },
                  shape: {
                    type: 'string',
                    enum: ['terminator', 'rect', 'diamond', 'parallelogram', 'ellipse', 'document', 'cylinder', 'hexagon', 'predefined_process', 'manual_input', 'delay', 'display']
                  }
                },
                required: ['id', 'label', 'shape']
              }
            },
            connections: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  from: { type: 'string' },
                  to: { type: 'string' },
                  label: { type: 'string' },
                  arrow: { type: 'boolean' }
                },
                required: ['from', 'to']
              }
            }
          }
        },
        visualTiming: {
          type: 'object',
          properties: {
            enabled: { type: 'boolean' },
            appearAtSecond: { type: 'number' },
            triggerPhrase: { type: 'string' }
          }
        },
        board: {
          type: 'object',
          properties: {
            heading: { type: 'string' },
            drawScript: {
              type: 'string',
              description: 'JavaScript 2D canvas drawing script using ctx.moveTo(x1,y1); ctx.lineTo(x2,y2); ctx.fillText(text,x,y) to draw the whiteboard flowchart or diagram freehand with short shaky line segments.'
            },
            layout: {
              type: 'string',
              enum: ['horizontal', 'vertical', 'flowchart', 'tree', 'free']
            },
            nodes: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  label: { type: 'string' },
                  shape: {
                    type: 'string',
                    enum: ['terminator', 'rect', 'diamond', 'parallelogram', 'ellipse', 'document', 'cylinder', 'hexagon', 'predefined_process', 'manual_input', 'delay', 'display']
                  },
                  color: { type: 'string' },
                  sentenceIndex: { type: 'number' }
                },
                required: ['id', 'label', 'shape']
              }
            },
            edges: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  from: { type: 'string' },
                  to: { type: 'string' },
                  label: { type: 'string' },
                  arrow: { type: 'boolean' },
                  color: { type: 'string' },
                  sentenceIndex: { type: 'number' }
                },
                required: ['from', 'to']
              }
            },
            notes: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  text: { type: 'string' },
                  color: { type: 'string' },
                  sentenceIndex: { type: 'number' }
                },
                required: ['text']
              }
            }
          }
        },
        realWorldVisual: {
          type: 'object',
          properties: {
            enabled: { type: 'boolean' },
            scenario: { type: 'string' },
            purpose: { type: 'string' },
            visualType: {
              type: 'string',
              enum: ['direct', 'analogy', 'process', 'comparison', 'spatial']
            },
            imagePrompt: { type: 'string' },
            conceptMapping: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  realWorldElement: { type: 'string' },
                  concept: { type: 'string' }
                },
                required: ['realWorldElement', 'concept']
              }
            },
            annotations: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  type: {
                    type: 'string',
                    enum: ['arrow', 'callout', 'highlight', 'box', 'circle', 'label']
                  },
                  target: { type: 'string' },
                  label: { type: 'string' },
                  concept: { type: 'string' },
                  x: { type: 'number' },
                  y: { type: 'number' },
                  toX: { type: 'number' },
                  toY: { type: 'number' },
                  appearAtSecond: { type: 'number' },
                  triggerPhrase: { type: 'string' }
                },
                required: ['type', 'label', 'concept', 'x', 'y']
              }
            }
          },
          required: ['enabled']
        },
        realWorldVisualTiming: {
          type: 'object',
          properties: {
            enabled: { type: 'boolean' },
            appearAtSecond: { type: 'number' },
            triggerPhrase: { type: 'string' }
          }
        },
        fileName: { type: 'string' },
        runCommand: { type: 'string' },
        code: {
          type: 'string',
          description: 'When isCode is true, provide the complete, clean, executable source code snippet (6 to 15 lines) matching fileName. MUST be real valid programming code with proper indentation. NEVER put bullet points, descriptions, or plain text here.'
        },
        codeOutput: {
          type: 'string',
          description: 'Expected console output when running runCommand (e.g. "It\'s a warm day.")'
        },
        sceneType: { type: 'string' },
        teachingStage: {
          type: 'string',
          enum: [
            'introduction',
            'concept_explanation',
            'technical_visual',
            'diagram_explanation',
            'example',
            'real_world_application',
            'real_world_annotation',
            'concept_mapping',
            'recap'
          ]
        },
        teachingPurpose: { type: 'string' },
        visualType: { type: 'string' },
        estimatedDurationSeconds: { type: 'number' },
        realWorldApplication: { type: 'string' },
        misconception: { type: 'string' }
      },
      required: [
        'heading',
        'subheading',
        'bullets',
        'narration',
        'isCode',
        'isDiagram',
        'mermaid',
        'sceneType',
        'teachingStage',
        'teachingPurpose',
        'visualType',
        'realWorldVisual'
      ]
    }
  };

  const callModelWithRetry = async (batchPrompt) => {
    let result = null;
    let lastError = null;
    const MAX_ATTEMPTS = 3;
    const backoffDelays = [2000, 5000, 10000];

    for (const modelName of candidateModels) {
      for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        console.log(`[TeachingEngine] Attempt ${attempt}/${MAX_ATTEMPTS} with ${modelName}`);
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);

        try {
          result = await client.models.generateContent({
            model: modelName,
            contents: batchPrompt,
            config: {
              responseMimeType: 'application/json',
              responseSchema: jsonSchema,
              abortSignal: controller.signal
            }
          });

          clearTimeout(timer);

          if (result) {
            console.log(`[TeachingEngine] Successfully received response`);
            if (result.usageMetadata) {
              console.log(`[Token Usage] Provider: ${useVertexAi ? 'vertex-ai' : 'api-key'}, Model: ${modelName}, Input Tokens: ${result.usageMetadata.promptTokenCount}, Output Tokens: ${result.usageMetadata.candidatesTokenCount}, Total Tokens: ${result.usageMetadata.totalTokenCount}, Timestamp: ${new Date().toISOString()}`);
            }
            return result.text;
          }
        } catch (err) {
          clearTimeout(timer);
          lastError = err;
          const errMsg = err.message || String(err);
          const isAbort = controller.signal.aborted || /abort|timeout/i.test(errMsg);
          const status = err.status || err.statusCode || err.response?.status;

          if (isAbort) {
            console.warn(`[TeachingEngine] Gemini request timed out`);
          } else {
            console.warn(`[TeachingEngine] Model ${modelName} failed (${errMsg})`);
          }

          const is404 = /404|not found|Publisher model/i.test(errMsg) || status === 404;
          const isPermanent = !isAbort && (
            is404 ||
            (status && Number(status) >= 400 && Number(status) < 500 && Number(status) !== 429) ||
            /400|invalid argument|bad request|401|unauthorized|403|permission denied|forbidden/i.test(errMsg)
          );

          if (isPermanent) {
            console.warn(`[TeachingEngine] Permanent error for ${modelName} (${errMsg}). Skipping further retries for this model.`);
            break;
          }

          if (attempt < MAX_ATTEMPTS) {
            const delay = backoffDelays[attempt - 1] || 10000;
            console.log(`[TeachingEngine] Retrying after ${delay} ms`);
            await new Promise(resolve => setTimeout(resolve, delay));
          }
        }
      }

      if (result) break;
    }

    if (!result) {
      throw new Error(`All Gemini attempts failed. Last error: ${lastError ? lastError.message : 'Unknown'}`);
    }

    return result.text;
  };

  const parseSlideJson = (rawText) => {
    const cleaned = extractJson(rawText);
    try {
      return JSON.parse(cleaned);
    } catch (parseErr) {
      console.warn('[TeachingEngine] Initial JSON parse failed:', parseErr.message, 'Attempting auto-repair...');
      try {
        let repaired = cleaned
          .replace(/[\u0000-\u0009\u000B\u000C\u000E-\u001F\u007F-\u009F]/g, ' ')
          .replace(/\\(?!["\\/bfnrt]|u[0-9a-fA-F]{4})/g, '');
        return JSON.parse(repaired);
      } catch (retryErr) {
        throw new Error(`Failed to parse AI-generated script JSON: ${parseErr.message}`);
      }
    }
  };

  let rawSlides = [];

  // If sceneCount <= 7 (short lessons 2-7 mins), run in a single high-quality call
  if (plan.sceneCount <= 7) {
    const syllabus = createBatchSyllabus(cleanTopic, userSubtopics, plan.sceneCount, plan.avgWordsPerScene, domain, detectedDemo);
    const prompt = buildBatchPrompt(cleanTopic, syllabus, plan.sceneCount, plan.mins, domain, detectedDemo);
    console.log(`[TeachingEngine] Generating ${syllabus.length} scenes in single prompt for ${plan.mins}m lesson...`);
    const coveragePrompt = `
      ${prompt}

      MANDATORY TOPIC COVERAGE:

      ${JSON.stringify(coverageChecklist, null, 2)}

      Ensure every required subtopic is adequately
      explained across the generated teaching scenes.

      Do not merely mention the subtopic.
      Include meaningful explanations and suitable
      examples wherever appropriate.
      `;

    const rawText = await callModelWithRetry(
      coveragePrompt
    );
    const parsed = parseSlideJson(rawText);
    rawSlides = Array.isArray(parsed) ? parsed : (parsed.scenes || []);
  } else {
    // Multi-batch chunked generation for comprehensive masterclass lessons (15m, 30m, 40m, 60m)
    const syllabus = createBatchSyllabus(cleanTopic, userSubtopics, plan.sceneCount, plan.avgWordsPerScene, domain, detectedDemo);
    const BATCH_SIZE = 5;
    const batches = [];
    for (let i = 0; i < syllabus.length; i += BATCH_SIZE) {
      batches.push(syllabus.slice(i, i + BATCH_SIZE));
    }

    console.log(`[TeachingEngine] Multi-batch mode: Generating ${syllabus.length} scenes in ${batches.length} batches for ${plan.mins}m course...`);

    for (let bIdx = 0; bIdx < batches.length; bIdx++) {
      const batchSyllabus = batches[bIdx];
      const startScene = batchSyllabus[0].sceneIndex;
      const endScene = batchSyllabus[batchSyllabus.length - 1].sceneIndex;
      console.log(`[TeachingEngine] Generating Batch ${bIdx + 1}/${batches.length} (Scenes ${startScene} to ${endScene})...`);

      const batchPrompt = buildBatchPrompt(cleanTopic, batchSyllabus, plan.sceneCount, plan.mins, domain, detectedDemo);
      try {
        const coveragePrompt = `
          ${batchPrompt}

          Overall lesson coverage checklist:
          ${JSON.stringify(coverageChecklist, null, 2)}

          Follow the assigned batch syllabus.
          Cover the relevant required subtopics in
          this batch without unnecessarily repeating
          content from other batches.
          `;

        const rawText = await callModelWithRetry(
          coveragePrompt
        );
        const parsed = parseSlideJson(rawText);
        const batchSlides = Array.isArray(parsed) ? parsed : (parsed.scenes || []);
        console.log(`[TeachingEngine] Batch ${bIdx + 1} successfully generated ${batchSlides.length} scenes.`);
        rawSlides.push(...batchSlides);
      } catch (batchErr) {
        console.error(`[TeachingEngine] Error in batch ${bIdx + 1}: ${batchErr.message}`);
      }
    }
  }

  if (!rawSlides || rawSlides.length === 0) {
    throw new Error('Failed to generate any valid lesson scenes from model.');
  }

  // Validate and post-process
  let processedSlides = postProcessSlides(
    rawSlides,
    plan,
    domain,
    cleanTopic,
    rawSubTopic,
    detectedDemo
  );

  // Automatically repair incomplete topic coverage
  processedSlides = await repairCoverage(
    client,
    primaryModel,
    coverageChecklist,
    processedSlides,
    3
  );
  const formattedJsonText = JSON.stringify(processedSlides, null, 2);

  console.log(`[TeachingEngine] Successfully generated ${processedSlides.length} educational scenes for "${cleanTopic}" (DemoMode=${detectedDemo}, Duration: ${plan.mins}m).`);

  return {
    success: true,
    text: formattedJsonText,
    plan,
    domain,
    slideCount: processedSlides.length
  };
}

module.exports = {
  isRealCodeString,
  synthesizeRealCode,
  generateTeachingScript,
  classifyDomain,
  getDurationPlan,
  sanitizeNarration,
  visualToMermaid,
  postProcessSlides,
  parseUserSubtopics,
  createBatchSyllabus,
  getMohanInstructorIntroNarration,
  getMohanInstructorIntroBullets,
  getTimeGreeting,
  getLiveClassOpeningNarration,
  getTransitionToTopicNarration,
  getDefaultSubtopicsForTopic,
  realWorldConnectionEngine
};
