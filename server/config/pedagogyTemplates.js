
/**
 * Pedagogy Templates
 * Defines the essential elements required for deep concept explanations.
 */

const PEDAGOGY_TEMPLATES = {
  concept_explanation: {
    requiredElements: [
      'concept_definition',
      'why_it_is_needed',
      'working_mechanism',
      'practical_example',
      'real_world_application'
    ],

    guidance: {
      concept_definition:
        'Clearly explain what the concept means in simple language.',

      why_it_is_needed:
        'Explain why the concept is used and what problem it solves.',

      working_mechanism:
        'Explain how the concept works step by step.',

      practical_example:
        'Provide a simple example to demonstrate the concept.',

      real_world_application:
        'Connect the concept to a practical real-world use case.'
    }
  }
};

module.exports = PEDAGOGY_TEMPLATES;
