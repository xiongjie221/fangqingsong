// 放青松 ·「种树成林 + 放松偏好」双端同源核心回归测试（node tools/grove.test.mjs）
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const webCore = require(join(root, 'application/grove-core.js'));
const mpCore = require(join(root, 'miniprogram/core/grove.js'));
const { THEMES } = require(join(root, 'miniprogram/core/themes.js'));

let pass = 0;
const failures = [];
function check(name, cond, detail) {
  if (cond) { pass += 1; return; }
  failures.push(`${name}${detail ? ' → ' + detail : ''}`);
}
function eq(name, actual, expected) {
  check(name, actual === expected, `期望 ${JSON.stringify(expected)}，实际 ${JSON.stringify(actual)}`);
}

const days = (n) => (n > 0 ? { '2026-12-29': n } : {});
const statsOf = (obj) => obj;

// ---- 1. 双端字节同源 ----
check('核心文件双端字节一致',
  readFileSync(join(root, 'application/grove-core.js'), 'utf8')
  === readFileSync(join(root, 'miniprogram/core/grove-core.js'), 'utf8'));
eq('两端导出 API 一致',
  Object.keys(webCore).sort().join(','),
  Object.keys(mpCore).filter((k) => !['viewModel', 'forestSvg'].includes(k)).sort().join(','));

// ---- 2. 成长换算与阶段边界 ----
const stageCases = [
  [0, 0, 0, 3, 'empty'], [1, 0, 1, 2, 'sprout'], [2, 0, 2, 1, 'sprout'],
  [3, 1, 0, 3, 'sapling'], [14, 4, 2, 1, 'sapling'], [15, 5, 0, 3, 'grove'],
  [29, 9, 2, 1, 'grove'], [30, 10, 0, 3, 'forest'], [59, 19, 2, 1, 'forest'],
  [60, 20, 0, 3, 'deep'], [300, 100, 0, 3, 'deep'],
];
stageCases.forEach(([rests, trees, step, toNext, stage]) => {
  const vm = webCore.computeGroveViewModel(days(rests), {}, THEMES);
  eq(`rests=${rests} treeCount`, vm.treeCount, trees);
  eq(`rests=${rests} sproutStep`, vm.sproutStep, step);
  eq(`rests=${rests} restsToNextTree`, vm.restsToNextTree, toNext);
  eq(`rests=${rests} stage`, vm.stage.id, stage);
  eq(`rests=${rests} justGrewTree`, vm.justGrewTree, rests > 0 && rests % 3 === 0);
  check(`rests=${rests} 双端 VM 一致`,
    JSON.stringify(vm) === JSON.stringify(mpCore.viewModel(days(rests), {})));
});

// ---- 3. 老数据无损继承（多天求和） ----
const legacyDays = { '2026-12-01': 4, '2026-12-20': 5, '2026-12-29': 2 };
eq('多天 restDays 求和', webCore.computeGroveViewModel(legacyDays, {}, THEMES).totalRests, 11);
eq('老数据直接成树', webCore.computeGroveViewModel(legacyDays, {}, THEMES).treeCount, 3);
eq('老用户偏好过渡态', webCore.computeGroveViewModel(legacyDays, {}, THEMES).preference.mode, 'legacy-wait');
eq('全新用户偏好空态', webCore.computeGroveViewModel({}, {}, THEMES).preference.mode, 'empty');

// ---- 4. 树位上限 / 松果彩蛋 / 小灰兔 ----
[0, 1, 3, 12, 13, 36, 51, 66, 100].forEach((trees) => {
  const vm = webCore.computeGroveViewModel(days(trees * 3), {}, THEMES);
  check(`trees=${trees} 画布树数 ≤ 12`, vm.visibleTrees.length === Math.min(trees, 12));
  eq(`trees=${trees} bonusCones`, vm.bonusCones, Math.min(6, Math.max(0, Math.floor((trees - 12) / 5))));
  eq(`trees=${trees} hasBunny`, vm.hasBunny, trees >= 10);
  check(`trees=${trees} 树位不重复`,
    new Set(vm.visibleTrees.map((t) => `${t.x},${t.y}`)).size === vm.visibleTrees.length);
});
const vm12 = webCore.computeGroveViewModel(days(36), {}, THEMES);
eq('第 3 棵解锁小红帽', vm12.visibleTrees.filter((t) => t.hasHat).length, 1);
eq('小红帽在第 3 棵', vm12.visibleTrees.findIndex((t) => t.hasHat), 2);
check('远景树不画五官', vm12.visibleTrees.filter((t) => t.layer === 'far').every((t) => !t.hasFace));
check('最新树标记唯一', vm12.visibleTrees.filter((t) => t.isNewest).length === 1);

// ---- 5. 里程碑 ----
const msCases = [[0, 0], [1, 1], [3, 2], [30, 3], [60, 4]];
msCases.forEach(([rests, unlocked]) => {
  const vm = webCore.computeGroveViewModel(days(rests), {}, THEMES);
  eq(`rests=${rests} 已点亮里程碑数`, vm.milestones.filter((m) => m.unlocked).length, unlocked);
  eq(`rests=${rests} 里程碑总数`, vm.milestones.length, 4);
});

// ---- 6. 偏好统计与条形算法 ----
const stats = statsOf({ stretch: 4, water: 3, far: 2, eye: 1, shoulder: 1 });
const prefVM = webCore.computeGroveViewModel(days(11), stats, THEMES);
const pref = prefVM.preference;
eq('偏好态 active', pref.mode, 'active');
eq('statsTotal', pref.statsTotal, 11);
eq('Top1 动作', pref.topTheme.id, 'stretch');
eq('Top1 占比', pref.topTheme.sharePercent, 36);
eq('Top1 满轨', pref.items[0].barWidthPercent, 100);
eq('降序排列', pref.items.map((i) => i.count).join(','), '4,3,2,1,1,0,0');
eq('同分保 THEMES 原序', pref.items.slice(3, 5).map((i) => i.id).join(','), 'shoulder,eye');
eq('未试过条宽 0', pref.items[5].barWidthPercent, 0);
eq('7 项齐全', pref.items.length, 7);
check('每项都有洞察文案或空态', typeof pref.insightCopy === 'string' && pref.insightCopy.length > 8);

const tiny = webCore.computeGroveViewModel(days(101), { stretch: 100, water: 1 }, THEMES).preference;
eq('极小占比最低可见宽 8%', tiny.items.find((i) => i.id === 'water').barWidthPercent, 8);
eq('legacy gap 提示', tiny.hasLegacyGap, false);
const gap = webCore.computeGroveViewModel(days(20), { stretch: 3 }, THEMES).preference;
eq('部分历史缺口提示', gap.hasLegacyGap, true);

// 并列第一按 THEMES 顺序
const tie = webCore.computeGroveViewModel(days(6), { water: 3, stretch: 3 }, THEMES).preference;
eq('并列取 THEMES 首项', tie.topTheme.id, 'stretch');

// ---- 7. themeStats 归一化防脏数据 ----
const dirty = webCore.normalizeThemeStats({
  stretch: '5', water: -3, far: 2.6, squat: NaN, hacker: 99, eye: null, walk: 1e9, shoulder: 'abc',
});
eq('字符串数字被接受', dirty.stretch, 5);
check('负数被剔除', !('water' in dirty));
eq('小数四舍五入', dirty.far, 3);
check('NaN 被剔除', !('squat' in dirty));
check('未知键被剔除', !('hacker' in dirty));
check('null 被剔除', !('eye' in dirty));
eq('超大值被 clamp', dirty.walk, 999999);
check('非数字字符串被剔除', !('shoulder' in dirty));
eq('null 输入返回空对象', Object.keys(webCore.normalizeThemeStats(null)).length, 0);
eq('数组输入返回空对象', Object.keys(webCore.normalizeThemeStats([1, 2])).length, 0);

// ---- 8. 完成页微文案 ----
eq('第 3 次提示新树', webCore.grovePillText(webCore.computeGroveViewModel(days(3), {}, THEMES)), '🌲 叮！松林里长出了第 1 棵小松树');
check('第 4 次提示新苗', webCore.grovePillText(webCore.computeGroveViewModel(days(4), {}, THEMES)).includes('再歇 2 次'));
eq('0 次不提示', webCore.grovePillText(webCore.computeGroveViewModel({}, {}, THEMES)), '');

// ---- 9. SVG 结构合规（纯 SVG 1.1，无 var()、无外链、无 script） ----
[0, 1, 2, 3, 9, 30, 36, 60, 300].forEach((rests) => {
  const vm = webCore.computeGroveViewModel(days(rests), stats, THEMES);
  const svg = webCore.buildForestSvg(vm);
  check(`rests=${rests} SVG 含 xmlns`, svg.includes('xmlns="http://www.w3.org/2000/svg"'));
  check(`rests=${rests} SVG viewBox 600x240`, svg.includes('viewBox="0 0 600 240"'));
  check(`rests=${rests} SVG 无 CSS var()`, !svg.includes('var('));
  check(`rests=${rests} SVG 无 script/外链`, !/<script|href=|xlink:href/.test(svg));
  check(`rests=${rests} SVG 标签闭合平衡`,
    (svg.match(/<g[ >]/g) || []).length === (svg.match(/<\/g>/g) || []).length);
  check(`rests=${rests} SVG 无 NaN/undefined`, !/NaN|undefined/.test(svg));
  const uri = mpCore.forestSvg(vm);
  check(`rests=${rests} Data URI 前缀正确`, uri.startsWith('data:image/svg+xml,'));
  check(`rests=${rests} Data URI 可解码还原`, decodeURIComponent(uri.slice('data:image/svg+xml,'.length)) === svg);
  check(`rests=${rests} Data URI 无裸 # 与空格`, !/[#\s"]/.test(uri.slice('data:image/svg+xml,'.length)));
});

// ---- 10. 空态 / 新苗画法分支 ----
const emptySvg = webCore.buildForestSvg(webCore.computeGroveViewModel({}, {}, THEMES));
check('空地画中央松果', emptySvg.includes('translate(300 214)'));
check('空地无树', !emptySvg.includes('grove-tree'));
const s1 = webCore.buildForestSvg(webCore.computeGroveViewModel(days(1), {}, THEMES));
check('step1 双叶嫩芽', s1.includes('grove-sprout') && s1.includes('#8fe082'));
const s2 = webCore.buildForestSvg(webCore.computeGroveViewModel(days(2), {}, THEMES));
check('step2 豆豆眼幼苗', s2.includes('grove-sprout') && s2.includes('#77d493'));
const s3 = webCore.buildForestSvg(webCore.computeGroveViewModel(days(3), {}, THEMES));
check('step0 无新苗', !s3.includes('grove-sprout'));
check('10 棵解锁小灰兔', webCore.buildForestSvg(webCore.computeGroveViewModel(days(30), {}, THEMES)).includes('grove-bunny'));

// ---- 11. 双端渲染同源 ----
[0, 5, 33, 90].forEach((rests) => {
  const vm = webCore.computeGroveViewModel(days(rests), stats, THEMES);
  eq(`rests=${rests} 双端 SVG 完全一致`, mpCore.forestSvg(vm), webCore.buildForestSvgDataUri(vm));
});

// ---- 11b. 夜色色板双端可用 ----
check('导出夜色色板', typeof webCore.PALETTE_DARK === 'object' && webCore.PALETTE_DARK.skyTop === '#101a14');
eq('夜色色板键与昼间一致',
  Object.keys(webCore.PALETTE_DARK).sort().join(','), Object.keys(webCore.PALETTE).sort().join(','));
const darkSvg = webCore.buildForestSvg(webCore.computeGroveViewModel(days(33), stats, THEMES), { palette: webCore.PALETTE_DARK });
check('夜色 SVG 无 var()', !darkSvg.includes('var('));
check('夜色 SVG 用暗天空', darkSvg.includes('#101a14'));
check('夜色 SVG 不含昼间亮天空', !darkSvg.includes('#edf3ec'));
eq('夜色双端一致',
  webCore.buildForestSvgDataUri(webCore.computeGroveViewModel(days(33), stats, THEMES), { palette: webCore.PALETTE_DARK }),
  'data:image/svg+xml,' + encodeURIComponent(darkSvg));

// ---- 12. 集成：engine 埋点时机与清空 ----
const storePath = join(root, 'miniprogram/core/store.js');
const engineSrc = readFileSync(join(root, 'miniprogram/core/engine.js'), 'utf8');
const completeBody = engineSrc.slice(engineSrc.indexOf('function completeRest'), engineSrc.indexOf('function completeNext'));
check('小程序埋点在 swapTheme 之前',
  completeBody.indexOf('const done = currentTheme()') < completeBody.indexOf('swapTheme()'));
check('小程序累加 themeStats', completeBody.includes('engine.themeStats[done.id]'));
check('小程序 clearRecords 同步清空',
  /function clearRecords\(\)[\s\S]*?engine\.themeStats = \{\};/.test(engineSrc));
check('小程序 save 持久化 themeStats', /store\.save\(\{[\s\S]*?themeStats: engine\.themeStats/.test(engineSrc));
check('store 导出 normalizeThemeStats', readFileSync(storePath, 'utf8').includes('normalizeThemeStats'));

const webSrc = readFileSync(join(root, 'application/app.js'), 'utf8');
const webComplete = webSrc.slice(webSrc.indexOf('function completeRest'), webSrc.indexOf('function snoozeAlert'));
check('网页埋点在 swapTheme 之前',
  webComplete.indexOf('const doneTheme = currentTheme()') < webComplete.indexOf('swapTheme(false)'));
check('网页累加 themeStats', webComplete.includes('themeStats[doneTheme.id]'));
check('网页清空同步 themeStats', /restDays = \{\};\s*\n\s*themeStats = \{\};/.test(webSrc));
check('网页 save 持久化 themeStats', /JSON\.stringify\(\{[\s\S]*?themeStats,/.test(webSrc));
check('网页 load 归一化 themeStats', webSrc.includes('themeStats = grove.normalizeThemeStats(data.themeStats)'));
check('网页松林弹层纳入 body lock', /syncModalBodyLock[\s\S]{0,220}overlayGrove\.hidden/.test(webSrc));
check('网页 Esc 关闭松林', /Escape[\s\S]{0,120}overlayGrove\.hidden.*closeGrove/.test(webSrc));
check('预览模式不种树', webSrc.includes("const pillText = isPreview ? '' : grove.grovePillText(groveVM)"));

// ---- 13. 署名合规：仅设置页 ----
const webHtml = readFileSync(join(root, 'application/index.html'), 'utf8');
const groveBlock = webHtml.slice(webHtml.indexOf('id="overlay-grove"'), webHtml.indexOf('id="overlay-settings"'));
check('网页松林弹层无署名', !groveBlock.includes('熊杰'));
check('网页设置页保留署名', webHtml.slice(webHtml.indexOf('id="overlay-settings"')).includes('作者：熊杰'));
eq('网页署名总数', (webHtml.match(/熊杰/g) || []).length, 1);
const mpGrove = readFileSync(join(root, 'miniprogram/pages/grove/grove.wxml'), 'utf8');
const mpIndex = readFileSync(join(root, 'miniprogram/pages/index/index.wxml'), 'utf8');
const mpSettings = readFileSync(join(root, 'miniprogram/pages/settings/settings.wxml'), 'utf8');
check('小程序松林页无署名', !mpGrove.includes('熊杰'));
check('小程序守护页无署名', !mpIndex.includes('熊杰'));
check('小程序设置页有署名', mpSettings.includes('熊杰'));
check('双端版本号一致 2.2', webHtml.includes('放青松 2.2') && mpSettings.includes('放青松 2.2'));
check('双端 legacy 提示口径一致 2.2',
  webHtml.includes('动作偏好自 2.2 版本起统计') && mpGrove.includes('动作偏好自 2.2 版本起统计'));

// ---- 14. 窄屏等比不变形 ----
const webCss = readFileSync(join(root, 'application/app.css'), 'utf8');
check('网页画布固定 5:2 比例', /\.forest-stage-box\s*\{[\s\S]*?aspect-ratio:\s*5 \/ 2/.test(webCss));
check('网页超窄屏里程碑降 2 列', /@media \(max-width: 350px\)[\s\S]*?milestone-grid[\s\S]*?repeat\(2, 1fr\)/.test(webCss));
const mpGroveCss = readFileSync(join(root, 'miniprogram/pages/grove/grove.wxss'), 'utf8');
check('小程序画布 aspect-ratio 5:2 等比', /\.forest-stage-box\s*\{[\s\S]*?aspect-ratio:\s*5 \/ 2/.test(mpGroveCss));
check('小程序 image aspectFit', mpGrove.includes('mode="aspectFit"'));
const mpAppCss = readFileSync(join(root, 'miniprogram/app.wxss'), 'utf8');
['--pine-leaf-1', '--pine-leaf-2', '--pine-leaf-3', '--pine-trunk', '--pine-ground'].forEach((v) => {
  check(`小程序全局变量 ${v} 已定义`, mpAppCss.includes(`${v}:`));
});

console.log(`\n通过 ${pass} 项断言`);
if (failures.length) {
  console.error(`\n失败 ${failures.length} 项：`);
  failures.forEach((f) => console.error('  ✗ ' + f));
  process.exit(1);
}
console.log('✅ 全部通过');
