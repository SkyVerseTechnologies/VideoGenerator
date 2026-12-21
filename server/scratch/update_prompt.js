const fs = require('fs');

const teachingPath = 'server/services/teachingEngine.service.js';
let content = fs.readFileSync(teachingPath, 'utf8');

const targetSection = `   - Set "isDiagram": true, "isCode": false, and "bullets": [].
   - Provide the corresponding valid raw Mermaid code in "mermaid".
   - Diagram rules:
     * Maximum 5 to 8 major elements per diagram for instant legibility.
     * Short, concise labels. No paragraphs.
     * Clear arrows and relationships. Zero visual clutter.
     * The visual MUST directly match what the teacher is explaining in the narration at that exact moment.`;

const replacementSection = `   - Set "isDiagram": true, "isCode": false, and "bullets": [].
   - Provide the corresponding valid raw Mermaid code in "mermaid", OR when generating a whiteboard/flowchart diagram, output it as hand-drawn marker "strokes" with SHORT, SHAKY line segments (as if a real teacher drew it by hand with a marker, NOT computer-straight or ruler-drawn).
   - Diagram rules:
     * Maximum 5 to 8 major elements per diagram for instant legibility.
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
     8. Keep the diagram simple and clear: max 6-8 shapes, leave 40 px margin around canvas.

   - EXAMPLE HAND-DRAWN FLOWCHART / ARCHITECTURE DIAGRAM (JSON FORMAT):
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
     }`;

if (!content.includes(targetSection)) {
  console.error('Target section not found in teachingEngine.service.js');
  process.exit(1);
}

content = content.replace(targetSection, replacementSection);

// Also update the OUTPUT FORMAT list to include strokes
const outputFormatTarget = `- "mermaid": (String) Valid Mermaid code if isDiagram is true, else "".`;
const outputFormatReplacement = `- "mermaid": (String) Valid Mermaid code if isDiagram is true, else "".
- "strokes": (Array of stroke objects - optional for hand-drawn whiteboard diagrams when isDiagram is true) List of hand-drawn shaky segment strokes with "label", "color", "lineWidth", "sentenceIndex", and "segments": [[x1,y1,x2,y2], ...].`;

content = content.replace(outputFormatTarget, outputFormatReplacement);

// Also in postProcessScenes: wire slide.strokes into slide.board
const postProcessTarget = `    let hasValidBoard = !!(slide.board && (
      (Array.isArray(slide.board.nodes) && slide.board.nodes.length > 0) ||
      (Array.isArray(slide.board.strokes) && slide.board.strokes.length > 0)
    ));`;

const postProcessReplacement = `    if (Array.isArray(slide.strokes) && slide.strokes.length > 0) {
      if (!slide.board) slide.board = {};
      slide.board.strokes = slide.strokes;
    }

    let hasValidBoard = !!(slide.board && (
      (Array.isArray(slide.board.nodes) && slide.board.nodes.length > 0) ||
      (Array.isArray(slide.board.strokes) && slide.board.strokes.length > 0)
    ));`;

content = content.replace(postProcessTarget, postProcessReplacement);

fs.writeFileSync(teachingPath, content, 'utf8');
console.log('Successfully updated teachingEngine.service.js with hand-drawn diagram prompt and example!');
