
const PEDAGOGY_TEMPLATES = require('../config/pedagogyTemplates');

// Patterns used to identify each explanation element.
const ELEMENT_PATTERNS = {
  concept_definition: [
  /\b(is defined as|refers to|means|is known as)\b/i,
  /\b(is a feature|is a process|is a technique|is a method|is a mechanism)\b/i,
  /\b(what is|definition of|allows (?:a |the )?\w+ class|enables (?:a |the )?\w+ class)\b/i
],
 why_it_is_needed: [
  /\b(why|because|purpose|reason|needed|necessary)\b/i,
  /\b(problem|solves|helps us|used to|allows us to|reduces|avoids|prevents)\b/i
],
  working_mechanism: [
    /\b(how it works|works by|working principle|process)\b/i,
    /\b(step by step|first|then|finally|internally|through)\b/i
  ],
  practical_example: [
    /\b(for example|example|consider|suppose|imagine)\b/i,
    /\b(let us see|demonstration)\b/i
  ],
  real_world_application: [
  /\b(real world|real-world|practical application)\b/i,
  /\b(in applications|in industry|used in|commonly used)\b/i,
  /\b(in|within)\s+(?:banking|healthcare|education|business|software|transportation|communication|finance)\b/i
]
};

// Check whether an element has supporting keywords.

// Split the explanation into individual sentences.
function getSentences(text) {
  return text.match(/[^.!?]+[.!?]?/g) || [];
}

// Remove common words that do not provide much information.
function countMeaningfulWords(sentence) {
  const stopWords = new Set([
    'the', 'is', 'a', 'an', 'and', 'or', 'but',
    'it', 'this', 'that', 'to', 'of', 'in', 'on',
    'for', 'by', 'as', 'we', 'us', 'are', 'was',
    'were', 'be', 'can', 'will', 'with', 'from',
    'because', 'they', 'their', 'its'
  ]);

  const words = sentence.toLowerCase().match(/[a-z0-9]+/g) || [];

  return words.filter(word => !stopWords.has(word)).length;
}

// Check whether a sentence contains useful supporting information.
function isMeaningfulSentence(sentence) {
  const meaningfulWords = countMeaningfulWords(sentence);
  const totalWords = sentence.trim().split(/\s+/).length;

  return meaningfulWords >= 2 && totalWords >= 4;
}

// Check whether an element has meaningful supporting evidence.
function containsElement(text, element) {
  const patterns = ELEMENT_PATTERNS[element] || [];
  const sentences = getSentences(text);

  return sentences.some(sentence => {
    const hasKeyword = patterns.some(pattern => pattern.test(sentence));

    return hasKeyword && isMeaningfulSentence(sentence);
  });
}


// Check whether an application mentions a concrete context.
function hasSpecificApplication(text) {
  const applicationContexts =
    /\b(software|banking|hospital|healthcare|education|school|college|website|web application|mobile app|e-commerce|business|industry|transportation|communication|database|network|company|organization|online platform|payment system)\b/i;

  const sentences = getSentences(text);

  return sentences.some(sentence => {
    const hasContext = applicationContexts.test(sentence);
    const meaningfulWords = countMeaningfulWords(sentence);

    return hasContext && meaningfulWords >= 6;
  });
}

// Count meaningful words in the explanation.
function countWords(text) {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

/**
 * Validates the depth of a generated teaching slide.
 */
function validatePedagogy(slide, domain = 'programming') {
  if (!slide || typeof slide !== 'object' || Array.isArray(slide)) {
    return {
      isValid: false,
      score: 0,
      domain,
      missingElements: ['valid_slide'],
      feedback: ['A valid slide object is required.']
    };
  }

  const teachingStage = slide.teachingStage;
  const template = PEDAGOGY_TEMPLATES[teachingStage];

  // Skip validation for stages that do not require deep explanations.
  if (!template) {
    return {
      isValid: true,
      score: 100,
      domain,
      missingElements: [],
      feedback: [],
      skipped: true,
      reason: 'Deep explanation validation is not required for this teaching stage.'
    };
  }
  const narration =
    typeof slide.narration === 'string'
      ? slide.narration
      : '';


  const missingElements = [];
  const feedback = [];

  // Check every required explanation element.
  template.requiredElements.forEach(element => {
    let found = containsElement(narration, element);

    // A real-world application should mention a concrete context.
    if (
      element === 'real_world_application' &&
      found &&
      !hasSpecificApplication(narration)
    ) {
      found = false;
    }

    if (!found) {
      missingElements.push(element);
      feedback.push(template.guidance[element]);
    }
  });

  // Check whether the explanation has enough detail.
  const wordCount = countWords(narration);
  const minimumWords = 35;

  if (wordCount < minimumWords) {
    missingElements.push('sufficient_detail');
    feedback.push(
      `The explanation is too short. Provide at least ${minimumWords} words of narration.`
    );
  }

  const totalElements = template.requiredElements.length + 1;
  const completedElements = totalElements - missingElements.length;

  const score = Math.max(
    0,
    Math.round((completedElements / totalElements) * 100)
  );

  return {
    isValid: missingElements.length === 0,
    score,
    domain,
    wordCount,
    missingElements,
    feedback
  };
}

module.exports = {
  validatePedagogy
};
