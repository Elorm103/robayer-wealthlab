// node jan_render.js <page.html> <silent.mp4> <secs>  -> pipes 30fps frames to ffmpeg; last stdout line = sfx times JSON
const { chromium } = require('playwright'); const fs = require('fs'); const { spawn } = require('child_process');
(async () => { const [,, src, out, secs] = process.argv, fps = 30, n = Math.round(secs * fps);
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.setContent(fs.readFileSync(src, 'utf8'), { waitUntil: 'networkidle' }); await p.evaluate(() => document.fonts.ready);
  await p.evaluate(() => { window.AN = document.getAnimations(); AN.forEach(a => a.pause()); });
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', fps, '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'fast', '-threads', '2', '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-crf', '20', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  for (let i = 0; i < n; i++) { await p.evaluate(t => AN.forEach(a => a.currentTime = t), i * 1000 / fps);
    if (!ff.stdin.write(await p.screenshot({ type: 'jpeg', quality: 92 }))) await new Promise(r => ff.stdin.once('drain', r)); }
  ff.stdin.end(); await new Promise(r => ff.on('close', r)); console.log(JSON.stringify(await p.evaluate(() => SFX))); await b.close(); })();
