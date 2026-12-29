// 放青松 · 松林功能全量回归入口：node tools/run-all.mjs
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const dir = dirname(fileURLToPath(import.meta.url));
const suites = [
  ['核心逻辑 · 双端同源', 'grove.test.mjs'],
  ['小程序页面 · 数据契约', 'mp-page.test.mjs'],
  ['小程序 SVG · 真实渲染', 'mp-render.test.mjs'],
  ['网页 UI · 真实浏览器', 'ui.test.mjs'],
  ['双端画布 · 像素比对', 'parity.test.mjs'],
  ['小记搬家 · 核心契约', 'backup.test.mjs'],
  ['小记搬家 · 小程序页面', 'mp-backup.test.mjs'],
  ['小记搬家 · UI 交互', 'backup-ui.test.mjs'],
];

let failed = 0;
for (const [label, file] of suites) {
  console.log(`\n━━━ ${label} ━━━`);
  const r = spawnSync(process.execPath, [join(dir, file)], { stdio: 'inherit' });
  if (r.status !== 0) failed += 1;
}
console.log(`\n${failed === 0 ? '✅ 全部套件通过' : `❌ ${failed} 个套件失败`}`);
process.exit(failed === 0 ? 0 : 1);
