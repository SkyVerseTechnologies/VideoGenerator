function parseCanvasScript(code) {
  var items = [];
  var curSegs = [];
  var lastX = 0, lastY = 0;

  var mockCtx = {
    strokeStyle: '#ff0000',
    lineWidth: 2,
    fillStyle: '#1e293b',
    font: 'bold 16px "Segoe Print", cursive',
    beginPath: function() {
      if (curSegs.length > 0) {
        items.push({ type: 'stroke', color: mockCtx.strokeStyle, lineWidth: mockCtx.lineWidth, segments: curSegs.slice() });
        curSegs = [];
      }
    },
    moveTo: function(x, y) { lastX = Number(x) || 0; lastY = Number(y) || 0; },
    lineTo: function(x, y) {
      var nx = Number(x) || 0;
      var ny = Number(y) || 0;
      curSegs.push([Math.round(lastX), Math.round(lastY), Math.round(nx), Math.round(ny)]);
      lastX = nx;
      lastY = ny;
    },
    stroke: function() {
      if (curSegs.length > 0) {
        items.push({ type: 'stroke', color: mockCtx.strokeStyle, lineWidth: mockCtx.lineWidth, segments: curSegs.slice() });
        curSegs = [];
      }
    },
    fillText: function(text, x, y) {
      items.push({ type: 'text', text: String(text), x: Number(x) || 0, y: Number(y) || 0, color: mockCtx.fillStyle, font: mockCtx.font });
    },
    strokeText: function(text, x, y) {
      items.push({ type: 'text', text: String(text), x: Number(x) || 0, y: Number(y) || 0, color: mockCtx.strokeStyle, font: mockCtx.font });
    },
    save: function(){}, restore: function(){}, arc: function(){}, closePath: function(){}
  };

  try {
    // Strip HTML script tags if present
    var cleanCode = code.replace(/<\/?script[^>]*>/gi, '');
    var fn = new Function('ctx', 'canvas', cleanCode);
    fn(mockCtx, { width: 1280, height: 720 });
    if (curSegs.length > 0) {
      items.push({ type: 'stroke', color: mockCtx.strokeStyle, lineWidth: mockCtx.lineWidth, segments: curSegs.slice() });
    }
  } catch (e) {
    console.warn('Direct eval failed, using regex fallback:', e.message);
    // Regex fallback for ctx.moveTo(...) and ctx.lineTo(...)
    var regex = /ctx\s*\.\s*(moveTo|lineTo|fillText)\s*\(([^)]+)\)/g;
    var match;
    while ((match = regex.exec(code)) !== null) {
      var op = match[1];
      var args = match[2].split(',').map(s => s.trim().replace(/^['"]|['"]$/g, ''));
      if (op === 'moveTo') {
        lastX = parseFloat(args[0]) || 0;
        lastY = parseFloat(args[1]) || 0;
      } else if (op === 'lineTo') {
        var tx = parseFloat(args[0]) || 0;
        var ty = parseFloat(args[1]) || 0;
        curSegs.push([Math.round(lastX), Math.round(lastY), Math.round(tx), Math.round(ty)]);
        lastX = tx;
        lastY = ty;
      } else if (op === 'fillText') {
        if (curSegs.length > 0) {
          items.push({ type: 'stroke', color: '#ff0000', lineWidth: 2, segments: curSegs.slice() });
          curSegs = [];
        }
        items.push({ type: 'text', text: args[0], x: parseFloat(args[1]) || 0, y: parseFloat(args[2]) || 0, color: '#1e293b' });
      }
    }
    if (curSegs.length > 0) {
      items.push({ type: 'stroke', color: '#ff0000', lineWidth: 2, segments: curSegs.slice() });
    }
  }
  return items;
}

const sampleCode = `
ctx.strokeStyle = '#ff0000';
ctx.lineWidth = 2;
ctx.beginPath();
ctx.moveTo(50, 50);
ctx.lineTo(48, 55);
ctx.moveTo(49, 55);
ctx.lineTo(51, 60);
ctx.moveTo(51, 60);
ctx.lineTo(50, 65);
ctx.stroke();
ctx.fillText('Start Box', 60, 60);
`;

const res = parseCanvasScript(sampleCode);
console.log('Result count:', res.length);
console.log(JSON.stringify(res, null, 2));
