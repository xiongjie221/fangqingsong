// 小程序松林页 SVG Data URI 真实渲染验证（<image mode="aspectFit"> 等效环境）
import puppeteer from '/tmp/fqs-test/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { mkdirSync } from 'node:fs';

const require = createRequire(import.meta.url);
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const groveCore = require(join(root, 'miniprogram/core/grove.js'));
const shotDir = '/tmp/fqs-shots';
mkdirSync(shotDir, { recursive: true });

let pass = 0;
const failures = [];
const check = (n, c, d) => { if (c) { pass += 1; return; } failures.push(`${n}${d ? ' → ' + d : ''}`); };

const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  args: ['--no-sandbox', '--force-device-scale-factor=2'],
});

// 模拟小程序 375pt 宽 → 690rpx 内容宽，画布 padding-bottom 40%
const cases = [
  ['empty', {}, {}],
  ['sprout1', { '2026-12-29': 1 }, { stretch: 1 }],
  ['sapling', { '2026-12-20': 5, '2026-12-29': 6 }, { stretch: 4, water: 3, far: 2, eye: 1, shoulder: 1 }],
  ['forest', { '2026-12-01': 33 }, { stretch: 12, water: 9, far: 6, shoulder: 3, eye: 2, walk: 1 }],
  ['deep', { '2026-12-01': 120 }, { stretch: 40, water: 30, far: 20, shoulder: 12, eye: 10, walk: 5, squat: 3 }],
];

for (const [name, rd, ts] of cases) {
  const vm = groveCore.viewModel(rd, ts);
  const uri = groveCore.forestSvg(vm);
  const page = await browser.newPage();
  await page.setViewport({ width: 375, height: 300, deviceScaleFactor: 3 });
  await page.setContent(`<!doctype html><meta charset="utf-8">
    <style>
      body{margin:0;background:#e9f1e6;font-family:-apple-system,"PingFang SC",sans-serif}
      .box{position:relative;width:345px;aspect-ratio:5/2;border-radius:17px;overflow:hidden;
        border:0.5px solid rgba(45,76,56,.09);background:linear-gradient(180deg,#edf3ec,#e3ecdf)}
      .box img{position:absolute;left:0;top:0;width:100%;height:100%;object-fit:contain}
    </style><div class="box"><img id="pic" src="${uri}"></div>`);
  await page.waitForFunction(() => {
    const img = document.getElementById('pic');
    return img.complete && img.naturalWidth > 0;
  }, { timeout: 8000 });

  const info = await page.evaluate(() => {
    const img = document.getElementById('pic');
    const box = img.parentElement.getBoundingClientRect();
    const r = img.getBoundingClientRect();
    return {
      nw: img.naturalWidth, nh: img.naturalHeight,
      boxRatio: box.width / box.height,
      imgRatio: r.width / r.height,
      objectFit: getComputedStyle(img).objectFit,
    };
  });
  check(`${name} Data URI 图片成功解码`, info.nw === 600 && info.nh === 240, `${info.nw}x${info.nh}`);
  check(`${name} 容器 5:2`, Math.abs(info.boxRatio - 2.5) < 0.02, info.boxRatio.toFixed(3));
  check(`${name} aspectFit 等比`, info.objectFit === 'contain');
  await page.screenshot({ path: `${shotDir}/MP-${name}.png` });
  await page.close();
}

await browser.close();
console.log(`\n通过 ${pass} 项小程序渲染断言`);
if (failures.length) {
  failures.forEach((f) => console.error('  ✗ ' + f));
  process.exit(1);
}
console.log('✅ 全部通过');
