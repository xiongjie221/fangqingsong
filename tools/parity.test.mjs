// 双端松林画布像素级 1:1 比对（网页内联 SVG vs 小程序 Data URI <image>）
import puppeteer from '/tmp/fqs-test/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { mkdirSync, writeFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const groveCore = require(join(root, 'miniprogram/core/grove.js'));
const webUrl = 'file://' + encodeURI(join(root, 'application/index.html'));
const shotDir = '/tmp/fqs-shots';
mkdirSync(shotDir, { recursive: true });

let pass = 0;
const failures = [];
const check = (n, c, d) => { if (c) { pass += 1; return; } failures.push(`${n}${d ? ' → ' + d : ''}`); };

const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new', args: ['--allow-file-access-from-files', '--no-sandbox'],
});

// 600x240 逻辑像素，DPR=1，两端画布尺寸严格一致
const cases = [
  ['empty', {}, {}],
  ['sprout1', { '2026-12-29': 1 }, { stretch: 1 }],
  ['sprout2', { '2026-12-29': 2 }, { stretch: 2 }],
  ['sapling', { '2026-12-20': 5, '2026-12-29': 6 }, { stretch: 4, water: 3, far: 2 }],
  ['grove', { '2026-12-01': 17 }, { stretch: 8, water: 5, far: 4 }],
  ['forest', { '2026-12-01': 33 }, { stretch: 12, water: 9, far: 6 }],
  ['deep', { '2026-12-01': 120 }, { stretch: 40, water: 30, far: 20 }],
];

for (const [name, rd, ts] of cases) {
  const vm = groveCore.viewModel(rd, ts);

  // A. 网页端：真实页面里把画布固定成 600x240 后截图
  const webPage = await browser.newPage();
  await webPage.evaluateOnNewDocument((r, t) => localStorage.setItem('fangqingsong.v2', JSON.stringify({
    restDays: r, themeStats: t, themeIndex: 0,
    settings: { work: 25, rest: 5, notify: false, sound: false, autoStart: false },
  })), rd, ts);
  await webPage.setViewport({ width: 1000, height: 900, deviceScaleFactor: 1 });
  await webPage.goto(webUrl, { waitUntil: 'load' });
  await new Promise((r) => setTimeout(r, 250));
  await webPage.click('#btn-grove');
  await new Promise((r) => setTimeout(r, 450));
  await webPage.evaluate(() => {
    const box = document.getElementById('forest-stage-box');
    box.style.width = '600px';
    box.style.height = '240px';
    box.style.aspectRatio = 'auto';
    box.style.border = '0';
    box.style.borderRadius = '0';
    // 去掉蜡笔滤镜与生长动画，只比对几何与配色本身
    const svg = box.querySelector('svg');
    svg.removeAttribute('filter');
    svg.querySelectorAll('.is-newest').forEach((e) => e.classList.remove('is-newest'));
  });
  await new Promise((r) => setTimeout(r, 250));
  const webShot = await (await webPage.$('#forest-stage-box')).screenshot({ encoding: 'base64' });
  await webPage.close();

  // B. 小程序端：Data URI 走 <image> 等效 <img>，同尺寸
  const mpPage = await browser.newPage();
  await mpPage.setViewport({ width: 700, height: 300, deviceScaleFactor: 1 });
  await mpPage.setContent(`<!doctype html><meta charset="utf-8"><style>
    body{margin:0}#box{width:600px;height:240px;position:relative;overflow:hidden}
    #box img{position:absolute;left:0;top:0;width:100%;height:100%;object-fit:contain}
  </style><div id="box"><img id="pic" src="${groveCore.forestSvg(vm)}"></div>`);
  await mpPage.waitForFunction(() => {
    const i = document.getElementById('pic');
    return i.complete && i.naturalWidth > 0;
  }, { timeout: 8000 });
  const mpShot = await (await mpPage.$('#box')).screenshot({ encoding: 'base64' });
  await mpPage.close();

  writeFileSync(`${shotDir}/PARITY-web-${name}.png`, Buffer.from(webShot, 'base64'));
  writeFileSync(`${shotDir}/PARITY-mp-${name}.png`, Buffer.from(mpShot, 'base64'));

  // 逐像素比对（在浏览器里解码两张 PNG）
  const cmpPage = await browser.newPage();
  await cmpPage.setContent('<!doctype html><meta charset="utf-8"><body></body>');
  const diff = await cmpPage.evaluate(async (a, b) => {
    const load = (b64) => new Promise((res, rej) => {
      const img = new Image();
      img.onload = () => res(img);
      img.onerror = rej;
      img.src = 'data:image/png;base64,' + b64;
    });
    const [ia, ib] = await Promise.all([load(a), load(b)]);
    if (ia.width !== ib.width || ia.height !== ib.height) {
      return { sizeMismatch: [ia.width, ia.height, ib.width, ib.height] };
    }
    const grab = (img) => {
      const c = document.createElement('canvas');
      c.width = img.width; c.height = img.height;
      const ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0);
      return ctx.getImageData(0, 0, c.width, c.height).data;
    };
    const da = grab(ia), db = grab(ib);
    let diffPixels = 0, maxDelta = 0, sumDelta = 0;
    for (let i = 0; i < da.length; i += 4) {
      const d = Math.max(
        Math.abs(da[i] - db[i]), Math.abs(da[i + 1] - db[i + 1]),
        Math.abs(da[i + 2] - db[i + 2]), Math.abs(da[i + 3] - db[i + 3]),
      );
      if (d > 2) { diffPixels += 1; sumDelta += d; maxDelta = Math.max(maxDelta, d); }
    }
    const total = da.length / 4;
    return { total, diffPixels, pct: (diffPixels / total) * 100, maxDelta, avgDelta: diffPixels ? sumDelta / diffPixels : 0 };
  }, webShot, mpShot);
  await cmpPage.close();

  check(`${name} 两端画布尺寸一致`, !diff.sizeMismatch, JSON.stringify(diff.sizeMismatch));
  if (!diff.sizeMismatch) {
    check(`${name} 像素差异 < 0.5%`, diff.pct < 0.5,
      `${diff.pct.toFixed(3)}% (${diff.diffPixels}/${diff.total}) maxΔ=${diff.maxDelta}`);
    console.log(`  ${name}: 差异 ${diff.pct.toFixed(3)}% · maxΔ ${diff.maxDelta}`);
  }
}

await browser.close();
console.log(`\n通过 ${pass} 项双端像素比对断言`);
if (failures.length) { failures.forEach((f) => console.error('  ✗ ' + f)); process.exit(1); }
console.log('✅ 双端 1:1 全部通过');
