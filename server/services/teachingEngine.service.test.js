const test = require('node:test');
const assert = require('node:assert/strict');
const {
  postProcessSlides,
  createBatchSyllabus,
  getTimeGreeting,
  getLiveClassOpeningNarration,
  getTransitionToTopicNarration
} = require('./teachingEngine.service');

test('normal class opening keeps only the welcome title and class name on screen', () => {
  const slides = [{
    heading: 'Java',
    subheading: 'Functions',
    bullets: ['Live Online Class: Java', 'Audio & Screen Check: Verified & Clear'],
    narration: 'Generated opening narration'
  }];

  const [opening] = postProcessSlides(slides, {}, 'PROGRAMMING', 'Java', 'Functions', false);

  assert.equal(opening.heading, "Welcome to Today's Class");
  assert.equal(opening.subheading, 'Java');
  assert.deepEqual(opening.bullets, []);
  assert.equal(opening.app, 'ppt');
  assert.equal(opening.openingCheckPauseSeconds, 5);
  assert.match(opening.openingCheckNarration, /good (morning|afternoon|night)/i);
  assert.match(opening.openingCheckNarration, /hear/i);
  assert.match(opening.openingCheckNarration, /screen/i);
  assert.match(opening.openingContinuationNarration, /doing|thank you|great|perfect/i);
  assert.match(opening.openingContinuationNarration, /(note|notebook).*pen.*paper/i);
  const [checkQuestion] = opening.narration.split('?');
  assert.match(checkQuestion, /hear/i);
  assert.match(checkQuestion, /screen/i);
  assert.match(opening.narration, /doubt/i);
});

test('opening helpers & Gemini syllabus prompt instruct greeting, live class chatter, note/pen/paper, and class kickoff', () => {
  assert.equal(getTimeGreeting('morning'), 'Good morning');
  assert.equal(getTimeGreeting('afternoon'), 'Good afternoon');
  assert.equal(getTimeGreeting('night'), 'Good night');

  const sampleOpening = getLiveClassOpeningNarration('Python Loops', 'morning');
  assert.match(sampleOpening, /^Good morning/);
  assert.match(sampleOpening, /(note|notebook)/i);
  assert.match(sampleOpening, /pen/i);
  assert.match(sampleOpening, /paper/i);

  const sampleKickoff = getTransitionToTopicNarration('Python', 'Loops');
  assert.match(sampleKickoff, /come on|get started|start today's class/i);

  const syllabus = createBatchSyllabus('Python', 'Loops', { sceneCount: 8, avgWordsPerScene: 120 }, false);
  assert.match(syllabus[0].guidance, /Good morning.*Good afternoon.*Good night/i);
  assert.match(syllabus[0].guidance, /notebook, pen, and paper/i);
  assert.match(syllabus[2].guidance, /let's get started with our today's class/i);
});

test('postProcessSlides preserves valid Gemini opening narration and enforces energetic class kickoff on Scene 3', () => {
  const customOpening = 'Good afternoon everyone! Can you hear me clearly and see my screen? Awesome, thanks for confirming! Keep your mics muted, grab your notebook, pen, and paper for taking notes, and tell me if you have any doubts from the previous class.';
  const processed = postProcessSlides([
    { heading: 'Python', narration: customOpening },
    { heading: 'Python', subheading: 'Q and A', isSilencePause: true, narration: '' },
    { heading: 'Python', narration: 'Today we will study loops in Python.' }
  ], {}, 'PROGRAMMING', 'Python', 'Loops', false);

  assert.ok(processed[0].narration.startsWith(customOpening));
  assert.match(processed[0].openingCheckNarration, /^Good afternoon everyone! Can you hear me clearly and see my screen\?$/);
  assert.equal(processed[0].openingCheckPauseSeconds, 5);
  assert.match(processed[2].narration, /let's get started with our today's class/i);
});

test('demo class opening uses the same clean title slide and retains instructor narration', () => {
  const [opening] = postProcessSlides([{
    heading: 'Java',
    subheading: 'Welcome & Instructor Introduction',
    bullets: ['Instructor credentials'],
    narration: 'Generated demo narration',
    openingCheckPauseSeconds: 5
  }], {}, 'PROGRAMMING', 'Java Demo Class', '', true);

  assert.equal(opening.heading, "Welcome to Today's Class");
  assert.equal(opening.subheading, 'Java');
  assert.deepEqual(opening.bullets, []);
  assert.match(opening.narration, /My name is Mohan/);
  assert.equal(opening.openingCheckPauseSeconds, undefined);
  assert.equal(opening.openingCheckNarration, undefined);
  assert.equal(opening.openingContinuationNarration, undefined);
});
