// 小程序松林页逻辑与数据契约测试（在 Node 里以 wx/Page 桩件驱动真实 grove.js / engine.js）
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

// ---- wx / Page / App 桩件 ----
const storage = new Map();
const toasts = [];
let pageInstance = null;
globalThis.wx = {
  getStorageSync: (k) => (storage.has(k) ? storage.get(k) : ''),
  setStorageSync: (k, v) => storage.set(k, JSON.parse(JSON.stringify(v))),
  showToast: (o) => toasts.push(o.title),
  showTabBar: () => {},
  vibrateShort: () => {},
  vibrateLong: () => {},
  setNavigationBarTitle: () => {},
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
const { THEMES } = require(join(root, 'miniprogram/core/themes.js'));

const today = store.todayKey();
const seedStorage = (restDays, themeStats) => {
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

// ---- 1. 空态首屏 ----
seedStorage({}, {});
require(join(root, 'miniprogram/pages/grove/grove.js'));
pageInstance.onShow();
eq('空态阶段徽章', pageInstance.data.stageBadge, '🌫️ 晨雾空地');
eq('空态摘要', pageInstance.data.summaryText, '还没种下松树 · 歇过 0 次');
check('空态 SVG 已生成', pageInstance.data.forestSvg.startsWith('data:image/svg+xml,'));
eq('空态不显示条形图', pageInstance.data.prefShowBars, false);
eq('空态 7 个胶囊', pageInstance.data.prefChips.length, 7);
eq('空态松果槽全灰', pageInstance.data.coneSlots.filter(Boolean).length, 0);
eq('空态里程碑全灰', pageInstance.data.milestones.filter((m) => m.unlocked).length, 0);
eq('周小记 7 天', pageInstance.data.days.length, 7);
eq('最后一天标今', pageInstance.data.days[6].label, '今');
eq('无署名数据字段', JSON.stringify(pageInstance.data).includes('熊杰'), false);

// ---- 2. 轻点画布互动 ----
pageInstance.onTapForest();
check('点击画布出现轻语', pageInstance.data.whisper.length > 4);
pageInstance.onHide();
eq('onHide 清空轻语', pageInstance.data.whisper, '');

// ---- 3. 老用户历史数据立即成林 ----
seedStorage({ '2026-12-01': 5, [today]: 6 }, { stretch: 4, water: 3, far: 2, eye: 1, shoulder: 1 });
pageInstance.render();
eq('老数据 3 棵松', pageInstance.data.summaryText, '已种下 3 棵青松 · 歇过 11 次');
eq('阶段初生小树', pageInstance.data.stageBadge, '🌿 初生小树');
eq('松果槽 2 格亮', pageInstance.data.coneSlots.filter(Boolean).length, 2);
eq('进度文案', pageInstance.data.progressText, '再好好歇 1 次，就能长出第 4 棵小松树');
eq('里程碑亮 2 枚', pageInstance.data.milestones.filter((m) => m.unlocked).length, 2);
eq('偏好切 active', pageInstance.data.prefShowBars, true);
eq('最爱胶囊', pageInstance.data.prefTopName, '伸个懒腰');
eq('条形 7 项', pageInstance.data.prefItems.length, 7);
eq('Top1 满轨', pageInstance.data.prefItems[0].barWidthPercent, 100);
eq('本周次数', pageInstance.data.weekTotal, 6);

// 已点亮里程碑可点，未点亮不响应
pageInstance.onTapMilestone({ currentTarget: { dataset: { index: 0 } } });
check('点亮里程碑可弹轻语', pageInstance.data.whisper.length > 4);
pageInstance.onHide();
pageInstance.onTapMilestone({ currentTarget: { dataset: { index: 3 } } });
eq('未点亮里程碑不弹轻语', pageInstance.data.whisper, '');

// ---- 4. 升级过渡态 ----
seedStorage({ '2026-12-01': 9 }, {});
pageInstance.render();
eq('过渡态不渲染条形', pageInstance.data.prefShowBars, false);
check('过渡态文案含历史次数', pageInstance.data.prefInsight.includes('已经好好休息过 9 次'));
eq('过渡态仍立即成林 3 棵', pageInstance.data.summaryText, '已种下 3 棵青松 · 歇过 9 次');
eq('过渡态无 legacy 小字（statsTotal=0）', pageInstance.data.prefLegacy, false);

// ---- 5. 真实完成休息 → 埋点 + 种树联动 ----
seedStorage({ '2026-12-01': 2 }, { stretch: 2 });
guard.engine.themeIndex = 1; // water
guard.startRest();
guard.completeRest(false);
eq('restDays 今日 +1', guard.engine.restDays[today], 1);
eq('themeStats 记的是完成时动作 water', guard.engine.themeStats.water, 1);
eq('themeStats 未误记下一个动作', guard.engine.themeStats.far || 0, 0);
eq('lastThemeDone 仍是 water', guard.engine.lastThemeDone.id, 'water');
const pill = guard.grovePill();
eq('第 3 次触发新树庆祝', pill.isNewTree, true);
eq('新树文案', pill.text, '🌲 叮！松林里长出了第 1 棵小松树');
pageInstance.render();
eq('松林立即可见新树摘要', pageInstance.data.summaryText, '已种下 1 棵青松 · 歇过 3 次');
eq('新树后松果槽归零', pageInstance.data.coneSlots.filter(Boolean).length, 0);
const persisted = storage.get('fangqingsong.mp.v2');
eq('themeStats 已持久化', persisted.themeStats.water, 1);

// 下一次完成（非 3 倍数）应提示新苗
guard.engine.themeIndex = 2; // far
guard.startRest();
guard.completeRest(false);
const pill2 = guard.grovePill();
eq('第 4 次不庆祝新树', pill2.isNewTree, false);
check('第 4 次提示新苗', pill2.text.includes('再歇 2 次'));
eq('themeStats 累加 far', guard.engine.themeStats.far, 1);

// ---- 6. 跳过 / 延后 不种树 ----
seedStorage({ '2026-12-01': 6 }, { stretch: 6 });
const beforeRests = guard.groveViewModel().totalRests;
const beforeStats = guard.groveViewModel().preference.statsTotal;
guard.engine.themeIndex = 0;
guard.skipBreak();
eq('跳过不增加休息次数', guard.groveViewModel().totalRests, beforeRests);
eq('跳过不增加动作统计', guard.groveViewModel().preference.statsTotal, beforeStats);
guard.engine.phase = 'alert';
guard.snoozeAlert();
eq('延后不增加休息次数', guard.groveViewModel().totalRests, beforeRests);
eq('延后不增加动作统计', guard.groveViewModel().preference.statsTotal, beforeStats);

// ---- 7. 切后台超时补算仍记正确动作 ----
seedStorage({}, {});
guard.engine.themeIndex = 3; // shoulder
guard.startRest();
guard.engine.endsAt = Date.now() - 1000; // 模拟已过休息结束时间
guard.tick();
eq('后台补算计入 shoulder', guard.engine.themeStats.shoulder, 1);
eq('后台补算休息次数 1', guard.groveViewModel().totalRests, 1);

// ---- 8. 清空双清 ----
seedStorage({ '2026-12-01': 30 }, { stretch: 20, water: 10 });
guard.clearRecords();
eq('clearRecords 清 restDays', Object.keys(guard.engine.restDays).length, 0);
eq('clearRecords 清 themeStats', Object.keys(guard.engine.themeStats).length, 0);
eq('清空已落盘 restDays', Object.keys(storage.get('fangqingsong.mp.v2').restDays).length, 0);
eq('清空已落盘 themeStats', Object.keys(storage.get('fangqingsong.mp.v2').themeStats).length, 0);
pageInstance.render();
eq('松林回到晨雾空地', pageInstance.data.stageBadge, '🌫️ 晨雾空地');
eq('偏好回到空态', pageInstance.data.prefShowBars, false);

// ---- 9. 脏数据兼容 ----
storage.clear();
storage.set('fangqingsong.mp.v2', {
  settings: { work: 25, rest: 5 },
  restDays: { '2026-12-01': 4 },
  themeStats: { stretch: '3', bogus: 99, water: -2, far: NaN },
  themeIndex: 0,
});
guard.engine.themeStats = {};
guard.load();
eq('脏数据 stretch 归一化', guard.engine.themeStats.stretch, 3);
eq('脏数据未知键剔除', 'bogus' in guard.engine.themeStats, false);
eq('脏数据负数剔除', 'water' in guard.engine.themeStats, false);
eq('脏数据 NaN 剔除', 'far' in guard.engine.themeStats, false);

// ---- 10. WXML 绑定字段全部有值 ----
const wxml = readFileSync(join(root, 'miniprogram/pages/grove/grove.wxml'), 'utf8');
seedStorage({ '2026-12-01': 33 }, { stretch: 12, water: 9, far: 6, shoulder: 3, eye: 2, walk: 1 });
pageInstance.render();
// 只取表达式里的根标识符（去掉字符串字面量与属性访问后缀）
const bound = new Set();
for (const m of wxml.matchAll(/\{\{([^}]+)\}\}/g)) {
  const expr = m[1].replace(/'[^']*'|"[^"]*"/g, ' ');
  for (const id of expr.matchAll(/(?:^|[^\w.])([a-zA-Z_][a-zA-Z0-9_]*)/g)) bound.add(id[1]);
}
const locals = new Set(['item', 'index', 'true', 'false', 'null']);
const missing = [...bound].filter((k) => !locals.has(k) && !(k in pageInstance.data));
eq('WXML 绑定字段全部在 data 中', missing.length, 0);
if (missing.length) console.error('  缺失字段:', missing);

// ---- 11. 守护页底部文案与完成胶囊 ----
const indexSrc = readFileSync(join(root, 'miniprogram/pages/index/index.js'), 'utf8');
check('守护页底部带棵数', indexSrc.includes('林间 ${groveVM.treeCount} 棵松'));
check('守护页完成胶囊受预览态屏蔽', indexSrc.includes('const showGrovePill = !this.data.previewMode'));
const indexWxml = readFileSync(join(root, 'miniprogram/pages/index/index.wxml'), 'utf8');
check('守护页完成胶囊已挂载', indexWxml.includes('complete-grove-pill'));

console.log(`\n通过 ${pass} 项小程序页面断言`);
if (failures.length) { failures.forEach((f) => console.error('  ✗ ' + f)); process.exit(1); }
console.log('✅ 全部通过');
