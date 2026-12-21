const test = require('node:test');
const assert = require('node:assert/strict');
const { splitNarrationAfterOpeningCheck } = require('./audio.service');

test('opening narration splits after both audio and screen checks', () => {
  assert.deepEqual(
    splitNarrationAfterOpeningCheck('Can you hear my voice clearly? Is my screen visible? Great, let us begin.'),
    ['Can you hear my voice clearly? Is my screen visible?', 'Great, let us begin.']
  );
  assert.deepEqual(
    splitNarrationAfterOpeningCheck('Can you hear me and see my screen? Great, let us begin.'),
    ['Can you hear me and see my screen?', 'Great, let us begin.']
  );
});

test('opening narration split supports non-English question punctuation', () => {
  assert.deepEqual(
    splitNarrationAfterOpeningCheck('क्या आप मेरी आवाज़ साफ़ सुन सकते हैं؟ क्या मेरी स्क्रीन दिख रही है؟ चलिए शुरू करते हैं।'),
    ['क्या आप मेरी आवाज़ साफ़ सुन सकते हैं؟ क्या मेरी स्क्रीन दिख रही है؟', 'चलिए शुरू करते हैं।']
  );
});

test('opening narration split rejects missing check or following speech', () => {
  assert.throws(
    () => splitNarrationAfterOpeningCheck('Can you hear my voice clearly? Great, let us begin.'),
    /include both audio and screen checks/
  );
  assert.throws(
    () => splitNarrationAfterOpeningCheck('Can you hear me and see my screen?'),
    /must contain speech before and after/
  );
});
