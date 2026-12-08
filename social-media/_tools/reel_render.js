// Usage: node reel_render.js <page.html> <out.mp4> <seconds>
// Renders a CSS-animated 1080x1920 page frame-by-frame at 30fps, then encodes with a soft ambient pad.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const repo = path.resolve(__dirname, '../..');
(async () => {
  const [,, src, out, secs] = process.argv; const fps = 30, n = Math.round(+secs * fps);
  const logo = 'data:image/png;base64,' + fs.readFileSync(path.join(repo, 'assets/branding/logo/logo-mark-dark.png')).toString('base64');
  const html = fs.readFileSync(src, 'utf8').replace('LOGO', logo);
  const dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'reel-'));
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.setContent(html, { waitUntil: 'networkidle' }); await p.evaluate(() => document.fonts.ready);
  await p.evaluate(() => document.getAnimations().forEach(a => a.pause()));
  for (let i = 0; i < n; i++) {
    await p.evaluate(t => document.getAnimations().forEach(a => a.currentTime = t), i * 1000 / fps);
    await p.screenshot({ path: path.join(dir, `f${String(i).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 90 });
  }
  await b.close();
  // soft ambient pad: C major-ish chord with slow tremolo, fades in/out
  const aud = `aevalsrc='0.05*(sin(2*PI*130.8*t)+0.8*sin(2*PI*196*t)+0.6*sin(2*PI*261.6*t)+0.4*sin(2*PI*329.6*t))*(0.75+0.25*sin(2*PI*0.25*t))':s=44100:d=${secs}`;
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', path.join(dir, 'f%05d.jpg'), '-f', 'lavfi', '-i', aud,
    '-af', `afade=t=in:d=1.5,afade=t=out:st=${secs - 2}:d=2`, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-crf', '20',
    '-c:a', 'aac', '-b:a', '128k', '-ac', '2', '-shortest', '-movflags', '+faststart', out]);
  fs.rmSync(dir, { recursive: true }); console.log('wrote', out);
})();
