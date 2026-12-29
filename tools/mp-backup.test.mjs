// 小程序设置页「小记搬家」逻辑测试（Node 里以 wx/Page 桩件驱动真实 settings.js / engine.js）
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
const root = join(dirname(fileURLToPath(import.meta.url)), '..');

let pass = 0;
const failures = [];
const check = (n, c, d) => { if (c) { pass += 1; return; } failures.push(`${n}${d ? ' → ' + d : ''}`); };
const eq = (n, a, b) => check(n, a === b, `期望 ${JSON.stringify(b)}，实际 ${JSON.stringify(a)}`);
const totalOf = (obj) => Object.values(obj || {}).reduce((a, b) => a + b, 0);

// ---- wx / Page / App 桩件 ----
const storage = new Map();
const toasts = [];
const clipboard = [];
let pageInstance = null;
let windowInfo = { windowWidth: 375, windowHeight: 812 };
globalThis.wx = {
  getStorageSync: (k) => (storage.has(k) ? storage.get(k) : ''),
  setStorageSync: (k, v) => storage.set(k, JSON.parse(JSON.stringify(v))),
  showToast: (o) => toasts.push(o.title),
  showTabBar: () => {},
  switchTab: () => {},
  setKeepScreenOn: () => {},
  vibrateShort: () => {},
  vibrateLong: () => {},
  setNavigationBarTitle: () => {},
  getWindowInfo: () => windowInfo,
  setClipboardData: (o) => { clipboard.push(o.data); if (o.success) o.success(); },
  createInnerAudioContext: () => ({
    play() {}, stop() {}, pause() {}, destroy() {}, volume: 1, loop: false, src: '',
    onPlay() {}, onPause() {}, onStop() {}, onError() {}, onEnded() {},
  }),
};
globalThis.Page = (opts) => {
  pageInstance = Object.assign({
    data: JSON.parse(JSON.stringify(opts.data || {})),
    setData(patch) { Object.assign(this.data, patch); },
  }, opts);
};
globalThis.getApp = () => ({ globalData: {} });

const guard = require(join(root, 'miniprogram/core/engine.js'));
const store = require(join(root, 'miniprogram/core/store.js'));
const groveCore = require(join(root, 'miniprogram/core/grove-core.js'));
const webCore = require(join(root, 'application/grove-core.js'));

const seed = (restDays, themeStats) => {
  storage.clear();
  storage.set('fangqingsong.mp.v2', {
    settings: { work: 25, rest: 5, vibrate: false },
    restDays, themeStats, themeIndex: 0,
  });
  guard.engine.restDays = {};
  guard.engine.themeStats = {};
  guard.engine.phase = 'idle';
  guard.load();
};

// ---- 1. 空数据不给导出 ----
seed({}, {});
require(join(root, 'miniprogram/pages/settings/settings.js'));
pageInstance.onLoad();
pageInstance.onShow();
toasts.length = 0;
pageInstance.onExportBackup();
eq('空数据不展开导出面板', pageInstance.data.showExport, false);
check('空数据给出引导 Toast', (toasts.at(-1) || '').includes('先歇一回'), toasts.at(-1));

// ---- 2. 正常导出 ----
seed({ '2026-12-20': 5, '2026-12-29': 6 }, { stretch: 4, water: 3, far: 2, eye: 1, shoulder: 1 });
pageInstance.onShow();
pageInstance.onExportBackup();
eq('导出面板展开', pageInstance.data.showExport, true);
eq('导出面板互斥（导入收起）', pageInstance.data.showImport, false);
check('生成 FQS1 码', pageInstance.data.exportCode.startsWith('FQS1-'));
check('码无空白', !/\s/.test(pageInstance.data.exportCode));
eq('摘要文案与网页一致', pageInstance.data.exportSummary, '这份备份含 2 天小记 · 歇过 11 次 · 3 棵松');
eq('导出不改 restDays', totalOf(guard.engine.restDays), 11);
eq('导出不改 themeStats', totalOf(guard.engine.themeStats), 11);
const mpCode = pageInstance.data.exportCode;
const webParsed = webCore.parseBackupCode(mpCode);
eq('小程序码可被网页核心解开', webParsed.ok, true);
eq('跨端总次数一致', webParsed.totalRests, 11);

// ---- 3. 框高自适应：短码不滚动 ----
eq('短码不提示滚动', pageInstance.data.exportScrollHint, false);
check('短码框高高于默认 150rpx 折算值', pageInstance.data.exportCodeHeight >= 60,
  String(pageInstance.data.exportCodeHeight));
const shortHeight = pageInstance.data.exportCodeHeight;

// ---- 4. 复制到本地剪贴板 ----
clipboard.length = 0;
toasts.length = 0;
pageInstance.onCopyBackup();
eq('剪贴板拿到完整码', clipboard[0], mpCode);
check('复制有 Toast', (toasts.at(-1) || '').includes('已复制'), toasts.at(-1));

// ---- 5. 收起复位 ----
pageInstance.onCloseBackup();
eq('收起导出面板', pageInstance.data.showExport, false);
eq('收起清空码', pageInstance.data.exportCode, '');
eq('收起复位滚动提示', pageInstance.data.exportScrollHint, false);
eq('收起复位导入提示', pageInstance.data.importNoteState, '');

// ---- 6. 导入：网页码 → 小程序，只增不减 ----
seed({ '2026-12-29': 2 }, { stretch: 2 });
pageInstance.onShow();
pageInstance.onOpenImport();
eq('导入面板展开', pageInstance.data.showImport, true);
eq('导入面板互斥', pageInstance.data.showExport, false);
const incoming = webCore.exportBackupCode({ '2026-12-20': 5, '2026-12-29': 6 }, { stretch: 4, water: 3 });
pageInstance.onImportInput({ detail: { value: incoming } });
pageInstance.onConfirmImport();
eq('导入后同日取较大值', guard.engine.restDays['2026-12-29'], 6);
eq('导入后补进新日期', guard.engine.restDays['2026-12-20'], 5);
eq('导入后动作取较大值', guard.engine.themeStats.stretch, 4);
eq('导入后补进新动作', guard.engine.themeStats.water, 3);
eq('导入后总次数', totalOf(guard.engine.restDays), 11);
eq('导入提示为成功态', pageInstance.data.importNoteState, 'is-ok');
check('导入提示报增量', pageInstance.data.importNote.includes('补进'), pageInstance.data.importNote);
eq('导入后清空输入框', pageInstance.data.importCode, '');
eq('导入落盘 restDays', totalOf(storage.get('fangqingsong.mp.v2').restDays), 11);
eq('导入落盘 themeStats', totalOf(storage.get('fangqingsong.mp.v2').themeStats), 7);

// ---- 7. 重复导入幂等 ----
pageInstance.onImportInput({ detail: { value: incoming } });
pageInstance.onConfirmImport();
eq('重复导入总次数不变', totalOf(guard.engine.restDays), 11);
check('重复导入报已最新', pageInstance.data.importNote.includes('已是最新'), pageInstance.data.importNote);

// ---- 8. 导入更小的备份不会让松林变矮 ----
const smaller = webCore.exportBackupCode({ '2026-12-29': 1 }, { stretch: 1 });
pageInstance.onImportInput({ detail: { value: smaller } });
pageInstance.onConfirmImport();
eq('小备份不降低当日次数', guard.engine.restDays['2026-12-29'], 6);
eq('小备份不降低动作次数', guard.engine.themeStats.stretch, 4);
eq('小备份不删日期', guard.engine.restDays['2026-12-20'], 5);

// ---- 9. 坏码不写数据 ----
const badCases = [
  ['乱码', 'not-a-code', '不是放青松的备份码'],
  ['被篡改', 'FQS1-eyJ2IjoxLCJkIjp7IjIwMjYtMTItMjkiOjZ9fQ-ZZZZZZ', '不完整或被改动'],
  ['空提交', '', '先粘贴'],
];
for (const [label, input, expect] of badCases) {
  pageInstance.onImportInput({ detail: { value: input } });
  pageInstance.onConfirmImport();
  check(`${label} 报错文案`, pageInstance.data.importNote.includes(expect), pageInstance.data.importNote);
  eq(`${label} 报错态`, pageInstance.data.importNoteState, 'is-error');
  eq(`${label} 未写入数据`, totalOf(guard.engine.restDays), 11);
  eq(`${label} 未污染动作`, totalOf(guard.engine.themeStats), 7);
}
pageInstance.onImportInput({ detail: { value: 'F' } });
eq('输入后错误态复位', pageInstance.data.importNoteState, '');

// ---- 10. 微信折行的码仍可导入 ----
const folded = incoming.replace(/(.{40})/g, '$1\n');
pageInstance.onImportInput({ detail: { value: `\n  ${folded}  \n` } });
pageInstance.onConfirmImport();
eq('折行码仍可解析（不报错）', pageInstance.data.importNoteState, 'is-ok');

// ---- 11. onHide 复位面板 ----
pageInstance.onExportBackup();
eq('重新导出展开', pageInstance.data.showExport, true);
pageInstance.onHide();
eq('切走后导出收起', pageInstance.data.showExport, false);
eq('切走后导入收起', pageInstance.data.showImport, false);
eq('切走后滚动提示复位', pageInstance.data.exportScrollHint, false);

// ---- 12. 一年长码：封顶 + 滚动提示（多机型） ----
const yearDays = {};
for (let i = 0; i < 365; i += 1) {
  yearDays[new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10)] = 3 + (i % 5);
}
const yearStats = { stretch: 400, water: 300, far: 200, eye: 150, shoulder: 100 };
for (const [w, h] of [[320, 568], [375, 812], [430, 932]]) {
  windowInfo = { windowWidth: w, windowHeight: h };
  seed(yearDays, yearStats);
  pageInstance.onShow();
  pageInstance.onExportBackup();
  check(`${w}pt 一年长码提示可滚动`, pageInstance.data.exportScrollHint, String(pageInstance.data.exportCodeHeight));
  check(`${w}pt 长码框高封顶屏高 22%`, pageInstance.data.exportCodeHeight <= h * 0.22 + 1,
    String(pageInstance.data.exportCodeHeight));
  check(`${w}pt 长码框至少 3 行`, pageInstance.data.exportCodeHeight > 40, String(pageInstance.data.exportCodeHeight));
  seed({ '2026-12-20': 5, '2026-12-29': 6 }, { stretch: 4, water: 3 });
  pageInstance.onShow();
  pageInstance.onExportBackup();
  eq(`${w}pt 短码不提示滚动`, pageInstance.data.exportScrollHint, false);
  check(`${w}pt 短码框高高于长码封顶前的 3 行`, pageInstance.data.exportCodeHeight > 50,
    String(pageInstance.data.exportCodeHeight));
}
windowInfo = { windowWidth: 375, windowHeight: 812 };

// ---- 13. 取不到机型尺寸也不崩 ----
const savedGetWindow = globalThis.wx.getWindowInfo;
delete globalThis.wx.getWindowInfo;
globalThis.wx.getSystemInfoSync = () => { throw new Error('unsupported'); };
seed({ '2026-12-29': 6 }, { stretch: 6 });
pageInstance.onShow();
pageInstance.onExportBackup();
check('机型 API 缺失时回落默认尺寸', pageInstance.data.exportCodeHeight > 40,
  String(pageInstance.data.exportCodeHeight));
globalThis.wx.getWindowInfo = savedGetWindow;
delete globalThis.wx.getSystemInfoSync;

// ---- 14. 清空双清 + 文案 ----
seed({ '2026-12-29': 6 }, { stretch: 6 });
pageInstance.onShow();
toasts.length = 0;
pageInstance.onClear();
eq('首次点击进入待确认态', pageInstance.data.clearArmed, true);
pageInstance.onClear();
eq('清空 restDays', totalOf(guard.engine.restDays), 0);
eq('清空 themeStats', totalOf(guard.engine.themeStats), 0);
check('清空文案含松林与小记', (toasts.at(-1) || '').includes('松林与小记已清空'), toasts.at(-1));

// ---- 15. 零上传 / 署名合规 ----
const src = readFileSync(join(root, 'miniprogram/pages/settings/settings.js'), 'utf8');
check('设置页无网络请求', !/wx\.request|wx\.login|getUserProfile|uploadFile|cloud\.|token/.test(src));
const wxml = readFileSync(join(root, 'miniprogram/pages/settings/settings.wxml'), 'utf8');
check('小程序搬家卡挂在设置页', wxml.includes('小记搬家'));
check('小程序 textarea 绑定动态高度', wxml.includes('height: {{exportCodeHeight}}px'));
check('小程序长码提示节点存在', wxml.includes('exportScrollHint'));
check('双端核心字节一致',
  readFileSync(join(root, 'application/grove-core.js'), 'utf8')
  === readFileSync(join(root, 'miniprogram/core/grove-core.js'), 'utf8'));
eq('小程序 data 无署名字段', JSON.stringify(pageInstance.data).includes('熊杰'), false);
check('核心不含网络 API', !/fetch\(|XMLHttpRequest|btoa|atob/.test(
  readFileSync(join(root, 'miniprogram/core/grove-core.js'), 'utf8')));

console.log(`\n通过 ${pass} 项小程序搬家断言`);
if (failures.length) { failures.forEach((f) => console.error('  ✗ ' + f)); process.exit(1); }
console.log('✅ 全部通过');
