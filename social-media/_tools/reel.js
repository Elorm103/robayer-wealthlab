// Vertical 1080x1920 Reels and Story images in the Robayer brand style.
//   node reel.js video <spec.json> <out.mp4>   -> animated Reel (30 fps, silent AAC track)
//   node reel.js still <spec.json> <outDir>    -> one JPEG per scene (scene.file), final frame
// Scene types: text {kicker,title,body}, counter {kicker,prefix,steps:[{label,value}],note}, cta {title,body,sub}
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs'), path = require('path');
const repo = path.resolve(__dirname, '../..');
const logo = 'data:image/png;base64,' + fs.readFileSync(path.join(repo, 'assets/branding/logo/logo-mark-dark.png')).toString('base64');
const kente = `<svg viewBox="0 0 360 360" fill="none" stroke-linecap="round"><path d="M40 -10 C 120 120, 240 180, 380 190" stroke="#206F34" stroke-width="22"/><path d="M90 -10 C 160 90, 260 130, 380 135" stroke="#E6AF19" stroke-width="14"/><path d="M140 -10 C 200 60, 280 85, 380 85" stroke="#B5332E" stroke-width="8"/></svg>`;
const css = `
@import url('https://fonts.googleapis.com/css2?family=Newsreader:opsz,wght@6..72,600;6..72,700&family=Space+Grotesk:wght@500;700&family=Work+Sans:wght@400;500;600&display=block');
*{margin:0;padding:0;box-sizing:border-box}
body{width:1080px;height:1920px;background:#16233D;color:#F4F1EA;font-family:'Work Sans',sans-serif;position:relative;overflow:hidden}
.kente{position:absolute;top:-10px;right:-10px;width:420px;height:420px}.kente svg{width:100%;height:100%}
.top{position:absolute;top:150px;left:90px;display:flex;align-items:center;gap:20px}
.top img{height:84px}
.brand{font-family:'Space Grotesk';font-weight:700;letter-spacing:3px;font-size:28px;line-height:1.1}
.brand span{display:block;color:#E6AF19;font-weight:500;font-size:20px;letter-spacing:6px}
#s{position:absolute;left:90px;right:90px;top:360px;bottom:420px;display:flex;flex-direction:column;justify-content:center}
.kicker{align-self:flex-start;background:#E6AF19;color:#16233D;font-family:'Space Grotesk';font-weight:700;font-size:32px;letter-spacing:3px;padding:14px 26px;border-radius:8px;text-transform:uppercase}
h1{font-family:'Newsreader',serif;font-weight:700;font-size:112px;line-height:1.02;margin-top:40px;letter-spacing:-1px}
h1 em{font-style:normal;color:#E6AF19}
.body{margin-top:48px;font-size:46px;line-height:1.4;color:#D9D5CA}.body b{color:#fff;font-weight:600}
.lbl{margin-top:60px;font-family:'Space Grotesk';font-weight:700;font-size:54px;color:#fff}
.val{font-family:'Newsreader';font-weight:700;font-size:166px;line-height:1;color:#E6AF19;margin-top:20px;font-variant-numeric:tabular-nums}
.bar{margin-top:50px;height:34px;border-radius:17px;background:#1F3152;overflow:hidden}.bar i{display:block;height:100%;background:linear-gradient(90deg,#206F34,#E6AF19)}
.chips{display:flex;gap:16px;margin-top:44px;flex-wrap:wrap}
.chip{font-family:'Space Grotesk';font-weight:700;font-size:30px;padding:14px 22px;border-radius:40px;background:#1F3152;color:#8F9AB0}
.chip.on{background:#206F34;color:#fff}
.note{margin-top:44px;font-size:38px;color:#D9D5CA}
.ctabox{margin-top:56px;background:#206F34;border-radius:24px;padding:44px 48px;font-family:'Space Grotesk';font-weight:700;font-size:52px;line-height:1.25}
.ctabox span{display:block;font-family:'Work Sans';font-weight:500;font-size:34px;color:#E9F5EC;margin-top:10px}
.foot{position:absolute;left:0;right:0;bottom:300px;text-align:center;font-family:'Space Grotesk';font-size:24px;letter-spacing:5px;color:#E6AF19}
`;
const shell = `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body>
<div class="kente">${kente}</div><div class="top"><img src="${logo}"><div class="brand">ROBAYER<span>WEALTHLAB</span></div></div>
<div id="s"></div><div class="foot">WHERE SMALL MONEY BUILDS BIG FUTURES</div></body></html>`;

// Runs in the page: draws scene `i` at local time `t` (seconds) of a scene lasting `d`.
function draw(sc, i, t, d) {
  const s = document.getElementById('s');
  const ease = x => 1 - Math.pow(1 - Math.min(Math.max(x, 0), 1), 3);
  const fmt = n => Math.round(n).toLocaleString('en-US');
  if (s.dataset.i != String(i)) {
    s.dataset.i = i; let h = '';
    if (sc.kicker) h += `<div class="kicker a">${sc.kicker}</div>`;
    if (sc.type === 'counter') {
      h += `<div class="lbl a" id="lbl"></div><div class="val a" id="val"></div><div class="bar a"><i id="bar"></i></div><div class="chips a">` +
        sc.steps.map((st, k) => `<div class="chip" id="c${k}">${st.label}</div>`).join('') + `</div>` + (sc.note ? `<div class="note a">${sc.note}</div>` : '');
    } else {
      if (sc.title) h += `<h1 class="a">${sc.title}</h1>`;
      if (sc.body) h += `<div class="body a">${sc.body}</div>`;
      if (sc.type === 'cta') h += `<div class="ctabox a">${sc.cta || ''}<span>${sc.sub || ''}</span></div>`;
    }
    s.innerHTML = h;
  }
  [...s.querySelectorAll('.a')].forEach((el, k) => {
    const p = ease((t - k * 0.18) / 0.55), out = d - t < 0.3 ? (d - t) / 0.3 : 1;
    el.style.opacity = p * out; el.style.transform = `translateY(${(1 - p) * 60}px)`;
  });
  if (sc.type === 'counter') {
    const n = sc.steps.length, seg = (d - 0.6) / n, max = sc.steps[n - 1].value;
    const k = Math.min(n - 1, Math.floor(Math.max(t - 0.6, 0) / seg));
    const prev = k ? sc.steps[k - 1].value : 0, p = ease((t - 0.6 - k * seg) / (seg * 0.6));
    const v = prev + (sc.steps[k].value - prev) * p;
    document.getElementById('val').textContent = (sc.prefix || '') + fmt(v);
    document.getElementById('lbl').textContent = sc.steps[k].label;
    document.getElementById('bar').style.width = (100 * v / max) + '%';
    sc.steps.forEach((_, j) => document.getElementById('c' + j).classList.toggle('on', j <= k));
  }
}

(async () => {
  const [, , mode, file, out] = process.argv;
  const spec = JSON.parse(fs.readFileSync(file, 'utf8'));
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  await page.setContent(shell, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(`window.draw=${draw.toString()}`);
  const at = (sc, i, t, d) => page.evaluate(([sc, i, t, d]) => draw(sc, i, t, d), [sc, i, t, d]);
  if (mode === 'still') {
    for (const [i, sc] of spec.scenes.entries()) {
      await at(sc, i, sc.dur || 5, (sc.dur || 5) + 1);
      await page.screenshot({ path: path.join(out, sc.file), type: 'jpeg', quality: 92 });
      console.log('wrote', sc.file);
    }
  } else {
    const fps = 30, total = spec.scenes.reduce((a, s) => a + s.dur, 0);
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-i', '-',
      '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo', '-shortest', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18',
      '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
    let start = 0;
    for (const [i, sc] of spec.scenes.entries()) {
      for (let f = 0; f < Math.round(sc.dur * fps); f++) {
        await at(sc, i, f / fps, sc.dur);
        const buf = await page.screenshot({ type: 'jpeg', quality: 95 });
        if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
      }
      start += sc.dur;
    }
    ff.stdin.end();
    await new Promise(r => ff.on('close', r));
    console.log('wrote', out, total + 's');
  }
  await browser.close();
})();
