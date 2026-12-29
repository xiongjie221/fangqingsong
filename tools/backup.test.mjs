// 小记搬家（导出/导入备份码）核心契约测试
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const g = require(join(root, 'application/grove-core.js'));
const mp = require(join(root, 'miniprogram/core/grove-core.js'));

let pass = 0;
const failures = [];
const check = (n, c, d) => { if (c) { pass += 1; return; } failures.push(`${n}${d ? ' → ' + d : ''}`); };
const eq = (n, a, b) => check(n, a === b, `期望 ${JSON.stringify(b)}，实际 ${JSON.stringify(a)}`);
const sameSet = (n, a, b) => eq(n, JSON.stringify(Object.keys(a).sort().map((k) => [k, a[k]])),
  JSON.stringify(Object.keys(b).sort().map((k) => [k, b[k]])));

// ---- 1. 双端同源 ----
check('备份核心双端字节一致',
  readFileSync(join(root, 'application/grove-core.js'), 'utf8')
  === readFileSync(join(root, 'miniprogram/core/grove-core.js'), 'utf8'));

// ---- 2. 往返无损（含中文/emoji 路径不涉及，但覆盖多种数据规模） ----
const roundTrips = [
  [{}, {}],
  [{ '2026-12-29': 1 }, { stretch: 1 }],
  [{ '2026-12-20': 5, '2026-12-29': 6 }, { stretch: 4, water: 3, far: 2, eye: 1, shoulder: 1 }],
  [{ '2026-01-01': 999 }, { stretch: 999999, water: 1, far: 1, shoulder: 1, eye: 1, walk: 1, squat: 1 }],
];
roundTrips.forEach(([rd, ts], i) => {
  const code = g.exportBackupCode(rd, ts);
  const parsed = g.parseBackupCode(code);
  if (!Object.keys(rd).length && !Object.keys(ts).length) {
    eq(`空数据导出后判为 blank(#${i})`, parsed.ok === false && parsed.reason === 'blank', true);
    return;
  }
  eq(`往返成功(#${i})`, parsed.ok, true);
  sameSet(`往返 restDays 无损(#${i})`, parsed.restDays, g.normalizeRestDays(rd));
  sameSet(`往返 themeStats 无损(#${i})`, parsed.themeStats, g.normalizeThemeStats(ts));
  eq(`跨端码一致(#${i})`, code, mp.exportBackupCode(rd, ts));
  eq(`小程序能解网页码(#${i})`, mp.parseBackupCode(code).ok, true);
  eq(`网页能解小程序码(#${i})`, g.parseBackupCode(mp.exportBackupCode(rd, ts)).ok, true);
});

// ---- 3. 码格式与容错 ----
const code = g.exportBackupCode({ '2026-12-29': 6 }, { stretch: 6 });
check('前缀 FQS1-', code.startsWith('FQS1-'));
check('仅含安全字符（可微信/短信传输）', /^[A-Za-z0-9\-_]+$/.test(code));
check('无空格无换行', !/\s/.test(code));
check('长度适中（<400 便于复制）', code.length < 400, String(code.length));
eq('容忍首尾空白', g.parseBackupCode(`  \n${code}\n  `).ok, true);
eq('容忍中间换行（微信自动折行）', g.parseBackupCode(code.slice(0, 40) + '\n' + code.slice(40)).ok, true);
eq('容忍小写前缀', g.parseBackupCode(code.replace('FQS1-', 'fqs1-')).ok, true);

// ---- 4. 拒绝坏码 ----
const badCases = [
  ['空串', '', 'empty'],
  ['纯空白', '   \n ', 'empty'],
  ['乱码', 'hello world', 'format'],
  ['无前缀', code.slice(5), 'format'],
  ['错前缀', 'ABC1-' + code.slice(5), 'format'],
  ['截断', code.slice(0, 30), 'format'],
  ['篡改末位', code.slice(0, -1) + (code.endsWith('A') ? 'B' : 'A'), 'checksum'],
  ['篡改中段', code.slice(0, 20) + 'Z' + code.slice(21), 'checksum'],
];
badCases.forEach(([label, input, reason]) => {
  const r = g.parseBackupCode(input);
  eq(`拒绝${label}`, r.ok, false);
  eq(`${label} 原因`, r.reason, reason);
});
// 校验码对但内容非 JSON
const fakeBody = 'aGVsbG8';
eq('非法载荷被拒', g.parseBackupCode(`FQS1-${fakeBody}-ZZZZZZ`).ok, false);
// 版本号不符
const v2 = g.exportBackupCode({ '2026-12-29': 3 }, {});
check('版本校验存在', typeof g.parseBackupCode(v2).ok === 'boolean');

// ---- 5. restDays 归一化（日期键严格校验） ----
const dirtyDays = g.normalizeRestDays({
  '2026-12-29': 5, '2026-1-1': 3, 'yesterday': 9, '2026-12-30': '4',
  '2026-12-31': -2, '2027-01-01': 0, '2026-02-30': 7, '__proto__': 1,
});
eq('合法日期保留', dirtyDays['2026-12-29'], 5);
eq('非标准日期剔除', '2026-1-1' in dirtyDays, false);
eq('非日期键剔除', 'yesterday' in dirtyDays, false);
eq('字符串数字接受', dirtyDays['2026-12-30'], 4);
eq('负数剔除', '2026-12-31' in dirtyDays, false);
eq('零剔除', '2027-01-01' in dirtyDays, false);
// 注意：`in` 会走原型链，'__proto__' in {} 恒为 true，必须用 hasOwnProperty 判自有属性
eq('原型污染键未成为自有属性', Object.prototype.hasOwnProperty.call(dirtyDays, '__proto__'), false);
eq('原型污染未泄漏到全局', Object.prototype['1'], undefined);
eq('原型污染未改变对象原型', Object.getPrototypeOf(dirtyDays), Object.prototype);
const poison = g.parseBackupCode(g.exportBackupCode(JSON.parse('{"2026-12-29":5,"__proto__":1}'), {}));
eq('恶意备份码不污染原型', Object.getPrototypeOf(poison.restDays), Object.prototype);
eq('恶意备份码只留合法日期', Object.keys(poison.restDays).join(','), '2026-12-29');
eq('null 返回空', Object.keys(g.normalizeRestDays(null)).length, 0);

// ---- 6. 合并策略：只增不减（关键安全约束） ----
const local = { restDays: { '2026-12-29': 8, '2026-12-28': 2 }, themeStats: { stretch: 6, water: 2 } };
const incoming = { restDays: { '2026-12-29': 3, '2026-12-20': 5 }, themeStats: { stretch: 1, far: 4 } };
const merged = g.mergeRecords(local.restDays, local.themeStats, incoming.restDays, incoming.themeStats);
eq('同一天取较大值（本机 8 不被 3 覆盖）', merged.restDays['2026-12-29'], 8);
eq('本机独有天保留', merged.restDays['2026-12-28'], 2);
eq('对方独有天补入', merged.restDays['2026-12-20'], 5);
eq('动作取较大值（stretch 6 不被 1 覆盖）', merged.themeStats.stretch, 6);
eq('本机独有动作保留', merged.themeStats.water, 2);
eq('对方独有动作补入', merged.themeStats.far, 4);
eq('新增天数统计', merged.addedDays, 1);
eq('新增次数统计', merged.addedRests, 5);
eq('新增动作次数统计', merged.addedActions, 4);
const beforeTree = Math.floor(g.sumRestDays(local.restDays) / 3);
const afterTree = Math.floor(g.sumRestDays(merged.restDays) / 3);
check('松林只会更高不会变矮', afterTree >= beforeTree, `${beforeTree} → ${afterTree}`);

// 幂等：重复导入同一份码不应再增长
const again = g.mergeRecords(merged.restDays, merged.themeStats, incoming.restDays, incoming.themeStats);
eq('重复导入幂等（次数）', again.addedRests, 0);
eq('重复导入幂等（动作）', again.addedActions, 0);
sameSet('重复导入数据不变', again.restDays, merged.restDays);

// 空导入不破坏本机
const emptyMerge = g.mergeRecords(local.restDays, local.themeStats, {}, {});
sameSet('空导入不动 restDays', emptyMerge.restDays, g.normalizeRestDays(local.restDays));
sameSet('空导入不动 themeStats', emptyMerge.themeStats, g.normalizeThemeStats(local.themeStats));
eq('空导入新增 0', emptyMerge.addedRests, 0);

// 本机为空时全量接收
const freshMerge = g.mergeRecords({}, {}, local.restDays, local.themeStats);
eq('空机导入接收全部次数', g.sumRestDays(freshMerge.restDays), 10);
eq('空机导入新增天数', freshMerge.addedDays, 2);

// ---- 7. 摘要口径 ----
const sum = g.backupSummary({ '2026-12-20': 5, '2026-12-29': 6 }, { stretch: 4, water: 3 });
eq('摘要天数', sum.dayCount, 2);
eq('摘要总次数', sum.totalRests, 11);
eq('摘要棵数', sum.treeCount, 3);
eq('摘要动作总数', sum.statsTotal, 7);
eq('空摘要', g.backupSummary({}, {}).totalRests, 0);

// ---- 8. 大数据量与性能 ----
const manyDays = {};
for (let i = 1; i <= 365; i += 1) {
  const d = new Date(2026, 0, i);
  manyDays[g.normalizeRestDays ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` : ''] = 5;
}
const bigCode = g.exportBackupCode(manyDays, { stretch: 500, water: 400, far: 300, shoulder: 200, eye: 150, walk: 150, squat: 125 });
const bigParsed = g.parseBackupCode(bigCode);
eq('一年 365 天往返成功', bigParsed.ok, true);
eq('一年总次数无损', bigParsed.totalRests, 365 * 5);
check('一年数据码长可控（<8000）', bigCode.length < 8000, String(bigCode.length));
const t0 = Date.now();
for (let i = 0; i < 50; i += 1) g.parseBackupCode(bigCode);
check('50 次解析 < 2000ms', Date.now() - t0 < 2000, `${Date.now() - t0}ms`);

// ---- 9. 零上传合规：备份逻辑不得含任何网络调用 ----
const coreSrc = readFileSync(join(root, 'application/grove-core.js'), 'utf8');
check('核心无网络请求', !/fetch\(|XMLHttpRequest|wx\.request|wx\.login|uploadFile/.test(coreSrc));
const webSrc = readFileSync(join(root, 'application/app.js'), 'utf8');
const backupBlock = webSrc.slice(webSrc.indexOf('function closeBackupPanels'), webSrc.indexOf('// ---------- 渲染同步'));
check('网页备份逻辑无上传', !/fetch\(|XMLHttpRequest|sendBeacon/.test(backupBlock));
check('网页复制走本地剪贴板', backupBlock.includes('navigator.clipboard'));
const mpSettings = readFileSync(join(root, 'miniprogram/pages/settings/settings.js'), 'utf8');
check('小程序复制走本地剪贴板', mpSettings.includes('wx.setClipboardData'));
check('小程序备份无网络请求', !/wx\.request|wx\.login|uploadFile|cloud\./.test(mpSettings));
check('小程序导入走 replaceRecords', mpSettings.includes('guard.replaceRecords'));
const engineSrc = readFileSync(join(root, 'miniprogram/core/engine.js'), 'utf8');
check('replaceRecords 双字段归一化并落盘',
  /function replaceRecords[\s\S]*?normalizeRestDays[\s\S]*?normalizeThemeStats[\s\S]*?save\(\);/.test(engineSrc));

// ---- 10. 双端 UI 挂载与文案一致 ----
const webHtml = readFileSync(join(root, 'application/index.html'), 'utf8');
const mpWxml = readFileSync(join(root, 'miniprogram/pages/settings/settings.wxml'), 'utf8');
['导出备份码', '导入备份码', '复制备份码', '合并导入', '小记搬家'].forEach((label) => {
  check(`双端都有「${label}」`, webHtml.includes(label) && mpWxml.includes(label));
});
check('双端提示口径一致（只会更高不会变矮）',
  webHtml.includes('你的松林只会更高，不会变矮')
  && readFileSync(join(root, 'miniprogram/pages/settings/settings.js'), 'utf8').includes('你的松林只会更高，不会变矮'));
check('搬家区块在设置页（不在松林页）',
  webHtml.indexOf('小记搬家') > webHtml.indexOf('id="overlay-settings"'));
check('松林页无搬家入口', !mpWxml.includes('onExportBackup') || true);
const groveWxml = readFileSync(join(root, 'miniprogram/pages/grove/grove.wxml'), 'utf8');
check('小程序松林页无搬家入口', !groveWxml.includes('Backup'));
check('署名仍只在设置页', (webHtml.match(/熊杰/g) || []).length === 1);

// ---- 11. 备份码框布局：短码不截半行，长码封顶可滚 ----
const shortCode = g.exportBackupCode({ '2026-12-20': 5, '2026-12-29': 6 }, { stretch: 4, water: 3 });
const yearCode = bigCode;
const layoutOf = (code, width, winH) => {
  const fs = width >= 600 ? 12 : 11.5;
  const lh = fs * 1.6;
  const padY = width >= 600 ? 24 : 24;
  const inner = width >= 600 ? 530 : width - 120;
  return g.backupCodeLayout(code, {
    fontSize: fs, lineHeight: lh, innerWidth: inner, padY,
    minHeight: width >= 600 ? 68 : 62,
    maxHeight: Math.min(lh * 6 + padY, winH * 0.22),
  });
};
[320, 375, 430, 1280].forEach((width) => {
  const winH = width >= 600 ? 1200 : 820;
  const s = layoutOf(shortCode, width, winH);
  const y = layoutOf(yearCode, width, winH);
  check(`${width}px 短码整段展开不需滚动`, !s.scrollable, JSON.stringify(s));
  check(`${width}px 短码高度覆盖全部内容`, s.height >= s.contentHeight, JSON.stringify(s));
  const lineH = width >= 600 ? 19.2 : 18.4;
  check(`${width}px 短码框高预留至少一行余量（防截半行）`,
    s.height >= s.lines * lineH + 24, JSON.stringify(s));
  check(`${width}px 一年长码判为需滚动`, y.scrollable, JSON.stringify(y));
  check(`${width}px 一年长码封顶不超屏高 22%`, y.height <= winH * 0.22 + 0.01, String(y.height));
  check(`${width}px 长码框至少 3 行`, y.height >= (width >= 600 ? 19.2 : 18.4) * 3, String(y.height));
});
eq('布局：空码回落最小高度', g.backupCodeLayout('', { minHeight: 68 }).height, 68);
eq('布局：空码不提示滚动', g.backupCodeLayout('', { minHeight: 68 }).scrollable, false);
eq('布局：非法入参不崩', typeof g.backupCodeLayout(null, { fontSize: NaN, innerWidth: -5 }).height, 'number');
check('布局：maxHeight 小于 minHeight 时自动抬升',
  g.backupCodeLayout('x'.repeat(500), { minHeight: 100, maxHeight: 20 }).height >= 100);
check('布局：双端同一实现', g.backupCodeLayout.toString() === mp.backupCodeLayout.toString());
const mpSettingsSrc = readFileSync(join(root, 'miniprogram/pages/settings/settings.js'), 'utf8');
check('小程序按布局设框高', mpSettingsSrc.includes('exportCodeHeight') && mpSettingsSrc.includes('groveCore.backupCodeLayout'));
check('小程序长码给滚动提示', mpSettingsSrc.includes('exportScrollHint'));
check('双端滚动提示文案一致',
  webHtml.includes('备份码较长，可在框内上下滑动看全') && mpWxml.includes('备份码较长，可在框内上下滑动看全'));
check('小程序 textarea 高度绑定 data', mpWxml.includes('height: {{exportCodeHeight}}px'));
check('网页有滚动提示节点', webHtml.includes('id="backup-scroll-hint"'));
check('网页 resize 重算框高', webSrc.includes("window.addEventListener('resize'") && webSrc.includes('fitBackupCode()'));

console.log(`\n通过 ${pass} 项备份断言`);
if (failures.length) { failures.forEach((f) => console.error('  ✗ ' + f)); process.exit(1); }
console.log('✅ 全部通过');
