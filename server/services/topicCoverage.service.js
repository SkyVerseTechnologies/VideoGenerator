// server/services/topicCoverage.service.js

async function requestJson(client, model, prompt, schema) {
  const result = await client.models.generateContent({
    model,
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: schema
    }
  });

  return JSON.parse(result.text);
}

// Generate required subtopics dynamically
async function generateCoverageChecklist(
  client,
  model,
  topic,
  subTopic,
  domain,
  duration
) {
  const schema = {
    type: "array",
    items: {
      type: "object",
      properties: {
        id: { type: "string" },
        name: { type: "string" },
        description: { type: "string" }
      },
      required: ["id", "name", "description"]
    }
  };

  const prompt = `
    You are an educational curriculum expert.

    Subject domain: ${domain}
    Topic: ${topic}
    Requested subtopics: ${subTopic || "Not specified"}
    Lesson duration: ${duration} minutes

    Identify the essential subtopics required
    to teach this topic comprehensively.

    Rules:
    1. Support all academic subject domains.
    2. Include important concepts and applications.
    3. Avoid duplicate subtopics.
    4. Respect the user's requested scope.
    5. Consider the available lesson duration.
    6. Assign unique IDs such as T1, T2, T3.
    7. Do not invent unrelated subtopics.

    Return the checklist as JSON.
  `;

  const checklist = await requestJson(
    client, model, prompt, schema
  );

  if (!Array.isArray(checklist) || checklist.length === 0) {
    throw new Error("Invalid coverage checklist");
  }

  return checklist;
}

// Validate actual lesson content
async function validateCoverage(
  client,
  model,
  checklist,
  slides
) {
  const schema = {
    type: "object",
    properties: {
      missingTopics: {
        type: "array",
        items: { type: "string" }
      }
    },
    required: ["missingTopics"]
  };

  const prompt = `
    You are an educational content reviewer.

    Required subtopics:
    ${JSON.stringify(checklist)}

    Generated teaching scenes:
    ${JSON.stringify(slides)}

    Check whether each required subtopic is
    adequately explained in the actual narration
    and teaching content.

    Rules:
    - A heading alone does not count as coverage.
    - Mentioning a concept without explaining it
      does not count as complete coverage.
    - Accept equivalent terminology.
    - Identify missing or insufficiently explained
      subtopics using their checklist IDs.
    - Return an empty missingTopics array if
      all required subtopics are adequately covered.
  `;

  const result = await requestJson(
    client, model, prompt, schema
  );

  if (!Array.isArray(result.missingTopics)) {
    throw new Error("Invalid coverage validation result");
  }

  return result.missingTopics;
}
// Regenerate missing or insufficiently covered topics
async function repairCoverage(
  client,
  model,
  checklist,
  slides,
  maxAttempts = 3
) {
  let updatedSlides = [...slides];

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {

    const missingTopics = await validateCoverage(
      client,
      model,
      checklist,
      updatedSlides
    );

    if (missingTopics.length === 0) {
      console.log("Topic coverage validation successful");
      return updatedSlides;
    }

    console.log(
      `Coverage repair attempt ${attempt}:`,
      missingTopics
    );

    const missingDetails = checklist.filter(
      item => missingTopics.includes(item.id)
    );

    const prompt = `
      You are an expert educational content generator.

      Existing teaching scenes:
      ${JSON.stringify(updatedSlides)}

      Missing or insufficiently explained topics:
      ${JSON.stringify(missingDetails)}

      Instructions:
      1. Preserve all existing educational content.
      2. Add detailed explanations for missing topics.
      3. Maintain the original scene structure.
      4. Maintain the same JSON properties and data types.
      5. Insert new scenes in a logical teaching sequence.
      6. Avoid duplicate explanations.
      7. Ensure narration and visual content cover the topics.
      8. Support the subject represented by the existing scenes.

      Return the complete updated array of teaching scenes
      as valid JSON only.
    `;

    const result = await client.models.generateContent({
      model,
      contents: prompt,
      config: {
        responseMimeType: "application/json"
      }
    });

    const repairedSlides = JSON.parse(result.text);

    if (
      !Array.isArray(repairedSlides) ||
      repairedSlides.length === 0
    ) {
      throw new Error("Invalid repaired slides");
    }

    updatedSlides = repairedSlides;
  }

  const remainingTopics = await validateCoverage(
    client,
    model,
    checklist,
    updatedSlides
  );

  if (remainingTopics.length > 0) {
    throw new Error(
      `Incomplete topic coverage: ${remainingTopics.join(", ")}`
    );
  }

  return updatedSlides;
}

module.exports = {
  generateCoverageChecklist,
  validateCoverage,
  repairCoverage
};