const test = require('node:test');
const assert = require('node:assert/strict');
const GeminiTTSProvider = require('./GeminiTTSProvider');

const getStyleInstruction = async (language) => {
  const provider = new GeminiTTSProvider();
  let requestBody;
  provider.googleFetch = async (_url, options) => {
    requestBody = JSON.parse(options.body);
    return {
      candidates: [{
        content: {
          parts: [{ inlineData: { data: Buffer.alloc(100).toString('base64') } }]
        }
      }]
    };
  };
  provider.convertWavToMp3 = async () => {};

  await provider.generateSpeech({
    text: 'Here is the lesson.',
    language,
    outputPath: 'unused.mp3'
  });

  return requestBody.contents[0].parts[0].speechMetadata.style;
};

test('English Gemini TTS defaults to storytelling emotion', async () => {
  const style = await getStyleInstruction('en');
  assert.match(style, /Expressive storyteller/);
});

test('non-English Gemini TTS keeps its existing default emotion', async () => {
  const hindiStyle = await getStyleInstruction('hi');
  const tamilStyle = await getStyleInstruction('ta');
  const spanishStyle = await getStyleInstruction('es');

  assert.match(hindiStyle, /Confident, bold and commanding/);
  assert.match(tamilStyle, /Warm, friendly and genuinely engaged/);
  assert.match(spanishStyle, /Warm, friendly and genuinely engaged/);
});
