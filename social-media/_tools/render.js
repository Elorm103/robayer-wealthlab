// Usage: node render.js posts.json outDir
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const repo = path.resolve(__dirname, '../..');
const b64 = p => fs.readFileSync(path.join(repo, p)).toString('base64');
const logo = 'data:image/png;base64,' + b64('assets/branding/logo/logo-mark-dark.png');
const kente = `<svg viewBox="0 0 360 360" fill="none" stroke-linecap="round"><path d="M40 -10 C 120 120, 240 180, 380 190" stroke="#206F34" stroke-width="22"/><path d="M90 -10 C 160 90, 260 130, 380 135" stroke="#E6AF19" stroke-width="14"/><path d="M140 -10 C 200 60, 280 85, 380 85" stroke="#B5332E" stroke-width="8"/></svg>`;
const css = `
@import url('https://fonts.googleapis.com/css2?family=Newsreader:opsz,wght@6..72,600;6..72,700&family=Space+Grotesk:wght@500;700&family=Work+Sans:wght@400;500;600&display=block');
*{margin:0;padding:0;box-sizing:border-box}
body{width:1080px;height:1350px;background:#16233D;color:#F4F1EA;font-family:'Work Sans',sans-serif;position:relative;overflow:hidden}
.card{position:absolute;inset:0;padding:84px 84px 0 84px;display:flex;flex-direction:column}
.kente{position:absolute;top:-10px;right:-10px;width:360px;height:360px;opacity:.9}
.kente svg{width:100%;height:100%}
.top{display:flex;align-items:center;gap:18px}
.top img{height:70px}
.brand{font-family:'Space Grotesk';font-weight:700;letter-spacing:3px;font-size:24px;line-height:1.1}
.brand span{display:block;color:#E6AF19;font-weight:500;font-size:18px;letter-spacing:5px}
.kicker{margin-top:90px;display:inline-block;align-self:flex-start;background:#E6AF19;color:#16233D;font-family:'Space Grotesk';font-weight:700;font-size:26px;letter-spacing:3px;padding:12px 22px;border-radius:6px;text-transform:uppercase}
h1{font-family:'Newsreader',serif;font-weight:700;font-size:92px;line-height:1.02;margin-top:34px;letter-spacing:-1px}
h1 em{font-style:normal;color:#E6AF19}
.body{margin-top:44px;font-size:36px;line-height:1.45;color:#D9D5CA;flex:1}
.body b{color:#fff;font-weight:600}
.list{margin-top:40px;display:flex;flex-direction:column;gap:22px}
.row{display:flex;gap:22px;align-items:flex-start;font-size:34px;line-height:1.3}
.num{flex:none;width:58px;height:58px;border-radius:50%;background:#206F34;color:#fff;font-family:'Space Grotesk';font-weight:700;font-size:28px;display:flex;align-items:center;justify-content:center}
.big{display:flex;gap:20px;margin-right:0;margin-top:50px}
.stat{flex:1;min-width:0;background:#1F3152;border-radius:18px;padding:30px 26px;border-top:6px solid #E6AF19}
.stat .v{font-family:'Newsreader';font-weight:700;font-size:50px;color:#E6AF19}
.stat .l{font-size:26px;color:#D9D5CA;margin-top:6px}
.opts{display:grid;grid-template-columns:1fr 1fr;gap:22px;margin-top:50px}
.opt{background:#1F3152;border-radius:18px;padding:30px;font-size:32px;line-height:1.3;border-left:8px solid #206F34}
.opt b{display:block;font-family:'Space Grotesk';font-size:44px;color:#E6AF19;margin-bottom:6px}
.cta{margin:0 -84px;background:#206F34;padding:34px 84px;display:flex;justify-content:space-between;align-items:center}
.cta .t{font-family:'Space Grotesk';font-weight:700;font-size:32px}
.cta .u{font-size:26px;color:#E9F5EC;margin-top:4px}
.cta .arrow{font-size:56px;color:#E6AF19;font-weight:700}
.foot{margin:0 -84px;background:#0F1A2E;padding:18px 84px;font-family:'Space Grotesk';font-size:20px;letter-spacing:4px;color:#E6AF19;text-align:center}
`;
(async () => {
  const [,, file, out] = process.argv;
  const posts = JSON.parse(fs.readFileSync(file, 'utf8'));
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 });
  for (const p of posts) {
    const html = `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body><div class="kente">${kente}</div><div class="card">
<div class="top"><img src="${logo}"><div class="brand">ROBAYER<span>WEALTHLAB</span></div></div>
<div class="kicker">${p.kicker}</div><h1>${p.title}</h1><div class="body">${p.body}</div>
<div class="cta"><div><div class="t">${p.cta}</div><div class="u">${p.url}</div></div><div class="arrow">→</div></div>
<div class="foot">WHERE SMALL MONEY BUILDS BIG FUTURES</div></div></body></html>`;
    await page.setContent(html, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: path.join(out, p.file), type: 'jpeg', quality: 92 });
    console.log('wrote', p.file);
  }
  await browser.close();
})();
