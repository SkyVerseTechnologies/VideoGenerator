const { execSync } = require('child_process');
const ffmpegPath = require('../utils/ffmpegPath');

const videoPath = 'output/video/e986334e-b8b7-4f6a-adc9-8baf98aeb3b3.mp4';
[180, 200, 210, 220].forEach(sec => {
  const outImg = `C:/Users/Admin B/.gemini/antigravity/brain/735c8f55-d79a-480c-8494-47c6915ec83a/frame_${sec}s.png`;
  const cmd = `"${ffmpegPath}" -y -ss ${sec} -i "${videoPath}" -vframes 1 "${outImg}"`;
  execSync(cmd, { cwd: 'server' });
});
console.log('All frames extracted!');
