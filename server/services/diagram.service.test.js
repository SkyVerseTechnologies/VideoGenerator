const assert = require('node:assert/strict');
const test = require('node:test');
const diagramService = require('./diagram.service');
const {
  Board,
  createRng,
  compileBoardLayout,
  buildAnimationSteps
} = require('../templates/board/board-engine');

const supportedShapes = [
  'terminator',
  'rect',
  'diamond',
  'parallelogram',
  'ellipse',
  'document',
  'cylinder',
  'hexagon',
  'predefined_process',
  'manual_input',
  'delay',
  'display'
];

function renderStructuredScenario(slide) {
  const board = diagramService.slideToBoard(slide);
  assert.ok(board);
  const items = compileBoardLayout(board, 1280, 720, {});
  const nodes = items.filter(item => item.type === 'node');
  const edges = items.filter(item => item.type === 'edge');
  const renderStats = { lineSegments: 0, text: [] };
  const context = {
    save() {},
    restore() {},
    beginPath() {},
    moveTo() { renderStats.lineSegments++; },
    lineTo() { renderStats.lineSegments++; },
    stroke() {},
    fillText(text) { renderStats.text.push(text); },
    measureText(text) { return { width: String(text).length * 8 }; }
  };
  const steps = buildAnimationSteps(
    items.filter(item => item.type === 'node' || item.type === 'edge'),
    1280,
    720,
    Board.resolveStyle({}),
    createRng('flowchart-test')
  );
  steps.forEach(step => step.draw(context, 1));

  assert.equal(nodes.length, board.nodes.length);
  for (const node of nodes) {
    assert.ok(node.x >= 0 && node.y >= 0, `node ${node.id} starts inside the canvas`);
    assert.ok(node.x + node.w <= 1280, `node ${node.id} fits canvas width`);
    assert.ok(node.y + node.h <= 720, `node ${node.id} fits canvas height`);
  }
  assert.equal(edges.length, board.edges.length);
  assert.ok(renderStats.lineSegments > 0);
  assert.ok(renderStats.text.some(text => text.length > 0));
  return { board, nodes, edges, renderStats };
}

test('function execution flow retains semantic shapes and directed connections', () => {
  const { board, nodes, edges } = renderStructuredScenario({
    heading: 'Function Execution',
    nodes: [
      { id: 'start', label: 'Start', shape: 'terminator' },
      { id: 'call', label: 'Call calculateSum', shape: 'predefined_process' },
      { id: 'add', label: 'Add the input values', shape: 'rect' },
      { id: 'result', label: 'Return the result', shape: 'parallelogram' },
      { id: 'end', label: 'End', shape: 'terminator' }
    ],
    edges: [
      { from: 'start', to: 'call' },
      { from: 'call', to: 'add' },
      { from: 'add', to: 'result' },
      { from: 'result', to: 'end' }
    ]
  });

  assert.deepEqual(board.nodes.map(node => node.shape), [
    'terminator', 'predefined_process', 'rect', 'parallelogram', 'terminator'
  ]);
  assert.equal(edges.length, 4);
  assert.ok(edges.every(edge => Number.isFinite(edge.x1) && Number.isFinite(edge.y1)));
});

test('conditional flow renders a diamond with labeled Yes and No branches', () => {
  const { nodes, edges, renderStats } = renderStructuredScenario({
    heading: 'Number Check',
    nodes: [
      { id: 'start', label: 'Start', shape: 'terminator' },
      { id: 'input', label: 'Input a number', shape: 'parallelogram' },
      { id: 'check', label: 'Is it greater than 10?', shape: 'diamond' },
      { id: 'yes', label: 'Display greater than 10', shape: 'display' },
      { id: 'no', label: 'Display 10 or less', shape: 'display' },
      { id: 'end', label: 'End', shape: 'terminator' }
    ],
    edges: [
      { from: 'start', to: 'input' },
      { from: 'input', to: 'check' },
      { from: 'check', to: 'yes', label: 'Yes' },
      { from: 'check', to: 'no', label: 'No' },
      { from: 'yes', to: 'end' },
      { from: 'no', to: 'end' }
    ]
  });

  assert.equal(nodes.find(node => node.id === 'check').shape, 'diamond');
  assert.deepEqual(edges.filter(edge => edge.from === 'check').map(edge => edge.label).sort(), ['No', 'Yes']);
  assert.ok(renderStats.text.includes('Yes'));
  assert.ok(renderStats.text.includes('No'));
});

test('database and API lifecycle renders specialized operation shapes', () => {
  const { board, edges } = renderStructuredScenario({
    heading: 'API Request Lifecycle',
    nodes: [
      { id: 'start', label: 'Start', shape: 'terminator' },
      { id: 'request', label: 'Receive user request', shape: 'manual_input' },
      { id: 'prepare', label: 'Validate and prepare request', shape: 'hexagon' },
      { id: 'wait', label: 'Wait for service response', shape: 'delay' },
      { id: 'store', label: 'Read user record', shape: 'cylinder' },
      { id: 'report', label: 'Create response report', shape: 'document' },
      { id: 'result', label: 'Display response', shape: 'display' },
      { id: 'connector', label: 'Continue to next request', shape: 'ellipse' },
      { id: 'end', label: 'End', shape: 'terminator' }
    ],
    edges: [
      { from: 'start', to: 'request' },
      { from: 'request', to: 'prepare' },
      { from: 'prepare', to: 'wait' },
      { from: 'wait', to: 'store' },
      { from: 'store', to: 'report' },
      { from: 'report', to: 'result' },
      { from: 'result', to: 'connector' },
      { from: 'connector', to: 'end' }
    ]
  });

  assert.deepEqual(board.nodes.map(node => node.shape), [
    'terminator', 'manual_input', 'hexagon', 'delay', 'cylinder',
    'document', 'display', 'ellipse', 'terminator'
  ]);
  assert.equal(edges.length, 8);
});

test('horizontal and vertical whiteboard layouts retain semantic node geometry', () => {
  const nodes = [
    { id: 'start', label: 'Start', shape: 'terminator' },
    { id: 'input', label: 'Read request', shape: 'parallelogram' },
    { id: 'check', label: 'Request is valid?', shape: 'diamond' },
    { id: 'store', label: 'Save record', shape: 'cylinder' },
    { id: 'report', label: 'Create report', shape: 'document' },
    { id: 'end', label: 'End', shape: 'terminator' }
  ];
  const edges = nodes.slice(0, -1).map((node, index) => ({
    from: node.id,
    to: nodes[index + 1].id
  }));

  for (const layout of ['horizontal', 'vertical']) {
    const result = renderStructuredScenario({
      board: { heading: 'Responsive Flow', layout, nodes, edges }
    });
    assert.equal(result.nodes.length, nodes.length);
    assert.equal(result.edges.length, edges.length);
    assert.deepEqual(result.nodes.map(node => node.shape), nodes.map(node => node.shape));
  }
});

test('each supported flowchart shape has distinct hand-drawn geometry', () => {
  const segmentCounts = new Set();
  for (const shape of supportedShapes) {
    const strokes = Board.geometry.flowchartShape(
      shape, 40, 50, 180, 64, '#123456', createRng(shape)
    );
    const segments = strokes.flatMap(stroke => stroke.segments);
    assert.ok(segments.length > 0, `${shape} has drawable outline segments`);
    assert.ok(segments.every(segment => segment.every(Number.isFinite)), `${shape} has finite coordinates`);
    segmentCounts.add(segments.length);
  }
  assert.ok(segmentCounts.size >= 8, 'shapes use distinct outline geometries');
});

test('flowchart labels select the Paint Text tool before typing in a standard text box', () => {
  const steps = buildAnimationSteps([
    {
      type: 'node',
      id: 'step',
      label: 'Validate input',
      lines: ['Validate input'],
      shape: 'rect',
      x: 100,
      y: 80,
      w: 200,
      h: 64
    },
    {
      type: 'edge',
      from: 'step',
      to: 'next',
      label: 'Yes',
      x1: 200,
      y1: 144,
      x2: 200,
      y2: 200
    }
  ], 400, 300, Board.resolveStyle({}), createRng('text-entry'));
  const metrics = { textBoxes: 0, dashedFrames: 0 };
  const context = {
    save() {},
    restore() {},
    beginPath() {},
    moveTo() {},
    lineTo() {},
    stroke() {},
    fillRect() {},
    strokeRect() { metrics.textBoxes++; },
    setLineDash(parts) { if (parts.length > 0) metrics.dashedFrames++; },
    fillText() {},
    measureText(text) { return { width: String(text).length * 7 }; }
  };

  assert.equal(steps[0].draw(context, 0.29) !== null, true);
  assert.equal(steps[0].draw(context, 0.44), null);
  assert.equal(steps[0].activeToolAt(0.44), 'pencil');
  assert.equal(steps[0].activeToolAt(0.46), 'text');
  assert.equal(steps[0].cursorMotionAt(0.29), null);
  const moveToTool = steps[0].cursorMotionAt(0.35);
  assert.equal(moveToTool.to, 'tool');
  assert.ok(Number.isFinite(moveToTool.from.x));
  const toolClick = steps[0].cursorMotionAt(0.45);
  assert.equal(toolClick.from, 'tool');
  assert.equal(toolClick.to, 'tool');
  assert.equal(toolClick.clicking, true);
  const returnToLabel = steps[0].cursorMotionAt(0.53);
  assert.equal(returnToLabel.from, 'tool');
  assert.deepEqual(returnToLabel.to, { x: 200, y: 112 });
  assert.equal(steps[0].cursorMotionAt(0.61), null);
  assert.equal(steps[0].draw(context, 0.75), null);
  assert.match(context.font, /Arial/);
  assert.ok(metrics.textBoxes > 0);
  const completedBoxCount = metrics.textBoxes;
  assert.equal(steps[0].draw(context, 1), null);
  assert.equal(metrics.textBoxes, completedBoxCount);

  assert.equal(steps[1].activeToolAt(0.44), 'pencil');
  assert.equal(steps[1].activeToolAt(0.46), 'text');
  assert.equal(steps[1].cursorMotionAt(0.35).to, 'tool');
  assert.equal(steps[1].cursorMotionAt(0.45).clicking, true);
  assert.equal(steps[1].draw(context, 0.75), null);
  assert.match(context.font, /Arial/);
  assert.ok(metrics.dashedFrames > 0);
});

test('normalization preserves connections, repairs invalid shapes and fills missing flow edges', () => {
  const board = diagramService.normalizeDiagramBoard({
    layout: 'flowchart',
    nodes: [
      { id: 'same', label: 'First', shape: 'not-a-shape' },
      { id: 'same', label: 'Second', shape: 'rect' },
      { id: 'last', label: 'Last', shape: 'terminator' }
    ],
    edges: [{ from: 'same', to: 'missing' }]
  });

  assert.deepEqual(board.nodes.map(node => node.id), ['same', 'same_2', 'last']);
  assert.deepEqual(board.nodes.map(node => node.shape), ['rect', 'rect', 'terminator']);
  assert.deepEqual(board.edges.map(edge => [edge.from, edge.to]), [
    ['same', 'same_2'],
    ['same_2', 'last']
  ]);
});

test('dense horizontal layouts fit nodes inside the canvas without overlap', () => {
  const nodes = Array.from({ length: 12 }, (_, index) => ({
    id: `step_${index + 1}`,
    label: `Step ${index + 1}`,
    shape: 'rect'
  }));
  const board = diagramService.normalizeDiagramBoard({
    layout: 'horizontal',
    nodes,
    edges: nodes.slice(0, -1).map((node, index) => ({
      from: node.id,
      to: nodes[index + 1].id
    }))
  });
  const items = compileBoardLayout(board, 1280, 720, {});
  const renderedNodes = items.filter(item => item.type === 'node');

  assert.equal(renderedNodes.length, nodes.length);
  for (const node of renderedNodes) {
    assert.ok(node.x >= 0 && node.x + node.w <= 1280, `${node.id} fits the canvas width`);
    assert.ok(node.y >= 0 && node.y + node.h <= 720, `${node.id} fits the canvas height`);
  }
  for (let leftIndex = 0; leftIndex < renderedNodes.length; leftIndex++) {
    for (let rightIndex = leftIndex + 1; rightIndex < renderedNodes.length; rightIndex++) {
      const left = renderedNodes[leftIndex];
      const right = renderedNodes[rightIndex];
      const overlaps = left.x < right.x + right.w && left.x + left.w > right.x &&
        left.y < right.y + right.h && left.y + left.h > right.y;
      assert.equal(overlaps, false, `${left.id} does not overlap ${right.id}`);
    }
  }
});

test('routed edge labels use the longest segment for clearer placement', () => {
  const steps = buildAnimationSteps([{
    type: 'edge',
    from: 'branch',
    to: 'result',
    label: 'Continue',
    points: [
      { x: 200, y: 100 },
      { x: 205, y: 100 },
      { x: 205, y: 300 },
      { x: 405, y: 300 }
    ],
    arrow: true
  }], 500, 400, Board.resolveStyle({}), createRng('routed-edge-label'));
  const labelMotion = steps[0].cursorMotionAt(0.53);

  assert.equal(labelMotion.from, 'tool');
  assert.deepEqual(labelMotion.to, { x: 315, y: 288 });
});

test('Mermaid sanitization removes repeated identical connections and preserves labels', () => {
  const sanitized = diagramService.sanitizeMermaid([
    'flowchart LR',
    '  source[Source] -->|valid| target[Target]',
    '  source[Source] -->|valid| target[Target]',
    '  source -->|retry| target'
  ].join('\n'));
  const connections = sanitized.split('\n').filter(line => line.includes('-->'));

  assert.equal(connections.length, 2);
  assert.ok(sanitized.includes('source -->|valid| target'));
  assert.ok(sanitized.includes('source -->|retry| target'));
});
