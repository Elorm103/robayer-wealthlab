// Usage: node story_render.js <spec.json> <outDir>  -> 1080x1920 story JPEGs
// spec item: {file, type:"post", image:"<path to 1080x1350 jpg>", label} | {file, type:"question", kicker, q, hint}
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const repo = path.resolve(__dirname, '../..');
const d = p => 'data:image/' + (p.endsWith('png') ? 'png' : 'jpeg') + ';base64,' + fs.readFileSync(p).toString('base64');
const logo = d(path.join(repo, 'assets/branding/logo/logo-mark-dark.png'));
const css = `@import url('https://fonts.googleapis.com/css2?family=Newsreader:opsz,wght@6..72,700&family=Space+Grotesk:wght@500;700&family=Work+Sans:wght@400;500&display=block');
*{margin:0;padding:0;box-sizing:border-box}body{width:1080px;height:1920px;background:#16233D;color:#F4F1EA;font-family:'Work Sans';position:relative;overflow:hidden}
.top{position:absolute;top:170px;left:80px;display:flex;align-items:center;gap:16px}.top img{height:70px}
.brand{font-family:'Space Grotesk';font-weight:700;letter-spacing:3px;font-size:24px;line-height:1.1}.brand span{display:block;color:#E6AF19;font-weight:500;font-size:18px;letter-spacing:5px}
.post{position:absolute;top:300px;left:70px;width:940px;border-radius:24px;box-shadow:0 30px 80px rgba(0,0,0,.5)}
.lab{position:absolute;top:1560px;left:0;right:0;text-align:center}.lab b{display:inline-block;background:#E6AF19;color:#16233D;font-family:'Space Grotesk';font-size:40px;padding:20px 40px;border-radius:50px}
.q{position:absolute;top:420px;left:80px;right:80px}.k{display:inline-block;background:#206F34;font-family:'Space Grotesk';font-weight:700;font-size:30px;letter-spacing:3px;padding:14px 24px;border-radius:8px}
h1{font-family:'Newsreader';font-size:110px;line-height:1.04;margin-top:44px}h1 em{font-style:normal;color:#E6AF19}
.h{margin-top:60px;font-size:46px;line-height:1.4;color:#D9D5CA}.h b{color:#E6AF19}
.foot{position:absolute;bottom:300px;left:0;right:0;text-align:center;font-family:'Space Grotesk';font-size:24px;letter-spacing:5px;color:#E6AF19}`;
(async () => {
  const [,, spec, out] = process.argv; const items = JSON.parse(fs.readFileSync(spec, 'utf8'));
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  for (const s of items) {
    const inner = s.type === 'post'
      ? `<img class="post" src="${d(path.resolve(path.dirname(spec), s.image))}"><div class="lab"><b>${s.label}</b></div>`
      : `<div class="q"><div class="k">${s.kicker}</div><h1>${s.q}</h1><div class="h">${s.hint}</div></div>`;
    await p.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body><div class="top"><img src="${logo}"><div class="brand">ROBAYER<span>WEALTHLAB</span></div></div>${inner}${s.type==="post"?"":`<div class="foot">WHERE SMALL MONEY BUILDS BIG FUTURES</div>`}</body></html>`, { waitUntil: 'networkidle' });
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: path.join(out, s.file), type: 'jpeg', quality: 92 }); console.log('wrote', s.file);
  }
  await b.close();
})();
