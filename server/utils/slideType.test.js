const assert = require('node:assert/strict');
const test = require('node:test');
const { hasDiagramContent, hasBoardContent, isCodeSlide } = require('./slideType');

test('explicit diagrams take precedence over code slides in any file language', () => {
  for (const fileName of ['main.py', 'index.js', 'Main.java', 'main.cpp']) {
    const slide = {
      isCode: true,
      isDiagram: true,
      sceneType: 'code',
      fileName
    };

    assert.equal(hasDiagramContent(slide), true);
    assert.equal(isCodeSlide(slide), false);
  }
});

test('Mermaid and board data identify diagrams even when code metadata is present', () => {
  assert.equal(isCodeSlide({ isCode: true, mermaid: 'flowchart TD\nA-->B' }), false);
  assert.equal(isCodeSlide({ sceneType: 'code', board: { nodes: [{ id: 'A' }] } }), false);
});

test('board content remains independently identifiable for Paint routing', () => {
  assert.equal(hasBoardContent({ app: 'ppt', board: { nodes: [{ id: 'A' }] } }), true);
  assert.equal(hasBoardContent({ board: { strokes: [{ segments: [[0, 0, 1, 1]] }] } }), true);
  assert.equal(hasBoardContent({ strokes: [{ segments: [[0, 0, 1, 1]] }] }), true);
  assert.equal(hasBoardContent({ board: { nodes: [], strokes: [] } }), false);
});

test('code-only slides remain code slides', () => {
  assert.equal(isCodeSlide({ isCode: true, fileName: 'index.js' }), true);
  assert.equal(isCodeSlide({ sceneType: 'code' }), true);
  assert.equal(isCodeSlide({ isCode: true, visual: { enabled: false, nodes: [{ id: 'A' }] } }), true);
});
