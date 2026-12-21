function hasDiagramContent(slide) {
  if (!slide || typeof slide !== 'object') return false;

  const board = slide.board;
  const visual = slide.visual;
  const visualType = typeof slide.visualType === 'string' ? slide.visualType.toLowerCase() : '';

  return slide.isDiagram === true ||
    (typeof slide.sceneType === 'string' && slide.sceneType.toLowerCase() === 'diagram') ||
    (typeof slide.mermaid === 'string' && slide.mermaid.trim().length > 0) ||
    (Array.isArray(slide.strokes) && slide.strokes.length > 0) ||
    !!(board && (
      (Array.isArray(board.nodes) && board.nodes.length > 0) ||
      (Array.isArray(board.strokes) && board.strokes.length > 0) ||
      (typeof board.heading === 'string' && board.heading.trim()) ||
      (typeof board.drawScript === 'string' && board.drawScript.trim()) ||
      (typeof board.script === 'string' && board.script.trim())
    )) ||
    visualType === 'whiteboard_drawing' ||
    visualType.includes('diagram') ||
    !!(visual && visual.enabled !== false && Array.isArray(visual.nodes) && visual.nodes.length > 0);
}

function hasBoardContent(slide) {
  if (!slide || typeof slide !== 'object') return false;

  const board = slide.board;
  return (Array.isArray(slide.strokes) && slide.strokes.length > 0) ||
    !!(board && (
      (Array.isArray(board.nodes) && board.nodes.length > 0) ||
      (Array.isArray(board.strokes) && board.strokes.length > 0)
    ));
}

function isCodeSlide(slide) {
  if (!slide || hasDiagramContent(slide)) return false;

  return !!(
    slide.isCode ||
    slide.sceneType === 'code' ||
    slide.visualType === 'code_editor'
  );
}

module.exports = {
  hasDiagramContent,
  hasBoardContent,
  isCodeSlide
};
