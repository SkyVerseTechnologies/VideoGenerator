const { execSync } = require('child_process');
const ffmpegPath = require('../utils/ffmpegPath');

const videoPath = 'output/video/e986334e-b8b7-4f6a-adc9-8baf98aeb3b3.mp4';
const outImg = 'C:/Users/Admin B/.gemini/antigravity/brain/735c8f55-d79a-480c-8494-47c6915ec83a/actual_video_slide6_frame.png';

const cmd = `"${ffmpegPath}" -y -ss 190 -i "${videoPath}" -vframes 1 "${outImg}"`;
console.log('Running:', cmd);
execSync(cmd, { cwd: 'server' });
console.log('Frame extracted successfully!');
