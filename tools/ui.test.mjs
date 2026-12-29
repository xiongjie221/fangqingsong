// 放青松 · 网页端「我的松林」真实浏览器 UI 回归（node tools/ui.test.mjs）
import puppeteer from '/tmp/fqs-test/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { mkdirSync } from 'node:fs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const url = 'file://' + encodeURI(join(root, 'application/index.html'));
const shotDir = '/tmp/fqs-shots';
mkdirSync(shotDir, { recursive: true });

let pass = 0;
const failures = [];
const check = (name, cond, detail) => {
  if (cond) { pass += 1; return; }
  failures.push(`${name}${detail ? ' → ' + detail : ''}`);
};
const eq = (name, a, b) => check(name, a === b, `期望 ${JSON.stringify(b)}，实际 ${JSON.stringify(a)}`);

const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  args: ['--allow-file-access-from-files', '--no-sandbox', '--force-device-scale-factor=2'],
});

// 注入必须早于 app.js 启动：页面 beforeunload 会用内存态回写 storage，
// 先 goto 再 setItem 再 reload 会被覆盖，故用 evaluateOnNewDocument。
const seed = async (page, restDays, themeStats) => {
  await page.evaluateOnNewDocument((rd, ts) => {
    localStorage.setItem('fangqingsong.v2', JSON.stringify({
      settings: { work: 25, rest: 5, notify: false, sound: false, autoStart: false },
      restDays: rd, themeStats: ts, themeIndex: 0,
    }));
  }, restDays, themeStats);
  await page.reload({ waitUntil: 'load' });
  await new Promise((r) => setTimeout(r, 300));
};

const openGrove = async (page) => {
  await page.click('#btn-grove');
  await new Promise((r) => setTimeout(r, 420));
};

// ---------- 场景 A：全新用户 / 宽屏 ----------
{
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.setViewport({ width: 1280, height: 900, deviceScaleFactor: 2 });
  await page.goto(url, { waitUntil: 'load' });
  await seed(page, {}, {});

  eq('无 JS 报错', errors.length, 0);
  check('顶栏松林按钮存在', await page.$('#btn-grove') !== null);
  const order = await page.$$eval('.top-tools .icon-btn', (els) => els.map((e) => e.id));
  eq('顶栏顺序 mini→grove→settings', order.join(','), 'btn-ambient,btn-mini,btn-grove,btn-settings');

  await openGrove(page);
  eq('松林弹层已打开', await page.$eval('#overlay-grove', (e) => e.hidden), false);
  eq('设置弹层未被误开', await page.$eval('#overlay-settings', (e) => e.hidden), true);
  eq('body 已锁滚动', await page.evaluate(() => document.body.classList.contains('is-modal-open')), true);
  eq('空态阶段徽章', await page.$eval('#forest-stage-badge', (e) => e.textContent.trim()), '🌫️ 晨雾空地');
  eq('空态偏好不显示条形图', await page.$eval('#pref-bar-list', (e) => e.hidden), true);
  eq('空态显示 7 个动作胶囊', await page.$$eval('#pref-empty-chips .pref-empty-chip', (e) => e.length), 7);
  eq('空态里程碑全未点亮', await page.$$eval('.milestone-card.is-unlocked', (e) => e.length), 0);
  eq('空态松果槽 0 点亮', await page.$$eval('.forest-cone-slot.is-lit', (e) => e.length), 0);
  eq('底部主入口文案', await page.$eval('#today-rest-label', (e) => e.textContent), '今天还没歇过');

  const box = await page.$eval('#forest-stage-box', (e) => {
    const r = e.getBoundingClientRect();
    return { w: r.width, h: r.height };
  });
  check('画布 5:2 等比', Math.abs(box.w / box.h - 2.5) < 0.02, `实际 ${(box.w / box.h).toFixed(3)}`);
  const svgBox = await page.$eval('#forest-canvas svg', (e) => {
    const r = e.getBoundingClientRect();
    return { w: r.width, h: r.height, vb: e.getAttribute('viewBox'), par: e.getAttribute('preserveAspectRatio') };
  });
  eq('SVG viewBox 正确', svgBox.vb, '0 0 600 240');
  eq('SVG 等比策略 meet（绝不拉伸）', svgBox.par, 'xMidYMid meet');
  check('SVG 铺满容器', Math.abs(svgBox.w / svgBox.h - 2.5) < 0.06);

  // CSS 变量真实解析（SVG 内 var() 必须解析成颜色而非黑色）：空态中央松果用 --amber
  const coneFill = await page.$eval('#forest-canvas .grove-seed g path', (e) => getComputedStyle(e).fill);
  check('松果色 var(--amber) 已解析', coneFill === 'rgb(198, 145, 55)', coneFill);
  const skyFill = await page.$eval('#forest-canvas svg > rect', (e) => getComputedStyle(e).fill);
  check('天空渐变引用有效', skyFill.includes('groveGradSky'), skyFill);

  // 点击画布出现轻语，2.2s 后淡出
  await page.click('#forest-stage-box');
  await new Promise((r) => setTimeout(r, 320));
  eq('点击画布出现轻语', await page.$eval('#forest-whisper', (e) => e.classList.contains('is-show')), true);
  check('轻语有文案', (await page.$eval('#forest-whisper', (e) => e.textContent)).length > 4);
  await new Promise((r) => setTimeout(r, 2200));
  eq('轻语自动淡出', await page.$eval('#forest-whisper', (e) => e.classList.contains('is-show')), false);

  // Esc 关闭
  await page.keyboard.press('Escape');
  await new Promise((r) => setTimeout(r, 200));
  eq('Esc 关闭松林', await page.$eval('#overlay-grove', (e) => e.hidden), true);
  eq('关闭后解锁 body', await page.evaluate(() => document.body.classList.contains('is-modal-open')), false);

  // 底部主入口 + 遮罩关闭
  await page.click('#btn-open-grove');
  await new Promise((r) => setTimeout(r, 350));
  eq('底部松果条打开松林', await page.$eval('#overlay-grove', (e) => e.hidden), false);
  await page.evaluate(() => {
    const o = document.getElementById('overlay-grove');
    o.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
  await new Promise((r) => setTimeout(r, 200));
  eq('点击遮罩关闭松林', await page.$eval('#overlay-grove', (e) => e.hidden), true);

  // 设置页已改名且不再含小记
  await page.click('#btn-settings');
  await new Promise((r) => setTimeout(r, 300));
  eq('设置标题已改名', await page.$eval('#settings-title', (e) => e.textContent), '节奏与设置');
  eq('设置内已无周小记', await page.$eval('#overlay-settings', (e) => e.querySelector('#grove-week') === null), true);
  check('设置内保留署名', (await page.$eval('#overlay-settings', (e) => e.textContent)).includes('作者：熊杰'));
  await page.screenshot({ path: `${shotDir}/A-settings.png` });
  await page.keyboard.press('Escape');
  await new Promise((r) => setTimeout(r, 200));

  await openGrove(page);
  await page.screenshot({ path: `${shotDir}/A-grove-empty.png` });
  await page.close();
}

// ---------- 场景 B：老用户 11 次 / 有偏好 ----------
{
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.setViewport({ width: 1280, height: 1000, deviceScaleFactor: 2 });
  await page.goto(url, { waitUntil: 'load' });
  const today = new Date();
  const key = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  await seed(page, { '2026-12-20': 5, [key]: 6 }, { stretch: 4, water: 3, far: 2, eye: 1, shoulder: 1 });
  await openGrove(page);

  eq('B 无 JS 报错', errors.length, 0);
  eq('阶段初生小树', await page.$eval('#forest-stage-badge', (e) => e.textContent.trim()), '🌿 初生小树');
  eq('累计摘要', await page.$eval('#forest-summary', (e) => e.textContent), '已种下 3 棵青松 · 歇过 11 次');
  eq('画布 3 棵树', await page.$$eval('#forest-canvas .grove-tree', (e) => e.length), 3);
  eq('新苗存在（step2）', await page.$$eval('#forest-canvas .grove-sprout', (e) => e.length), 1);
  eq('松果槽点亮 2 格', await page.$$eval('.forest-cone-slot.is-lit', (e) => e.length), 2);
  eq('进度文案', await page.$eval('#forest-progress-text', (e) => e.textContent), '再好好歇 1 次，就能长出第 4 棵小松树');
  eq('里程碑点亮 2 枚', await page.$$eval('.milestone-card.is-unlocked', (e) => e.length), 2);
  eq('偏好 7 行', await page.$$eval('.pref-bar-row', (e) => e.length), 7);
  eq('最爱胶囊', await page.$eval('#pref-top-chip', (e) => e.textContent), '最爱 · 伸个懒腰');
  eq('Top1 数值', await page.$eval('.pref-bar-row.is-top .pref-bar-value', (e) => e.textContent.trim()), '4 次 · 36%');
  eq('未试过标签', await page.$$eval('.pref-bar-value.is-zero', (e) => e.length), 2);
  eq('底部主入口带棵数', await page.$eval('#today-rest-label', (e) => e.textContent), '今天已放青松 6 次 · 林间 3 棵松');

  // 条形图三列栅格不溢出
  const rowMetrics = await page.$$eval('.pref-bar-row', (rows) => rows.map((r) => {
    const rr = r.getBoundingClientRect();
    const cells = Array.from(r.children).map((c) => c.getBoundingClientRect());
    return {
      overflow: cells.some((c) => c.right > rr.right + 1 || c.left < rr.left - 1),
      trackW: cells[1].width,
      nameW: cells[0].width,
    };
  }));
  check('条形行无溢出', rowMetrics.every((m) => !m.overflow));
  check('轨道有可用宽度', rowMetrics.every((m) => m.trackW > 60));

  // Top1 满轨、其余按比例
  const widths = await page.$$eval('.pref-bar-fill', (els) => els.map((e) => e.style.width));
  eq('Top1 满轨', widths[0], '100%');
  eq('第 2 条 75%', widths[1], '75%');

  // 点击已点亮里程碑
  await page.click('.milestone-card.is-unlocked');
  await new Promise((r) => setTimeout(r, 300));
  eq('里程碑轻语弹出', await page.$eval('#forest-whisper', (e) => e.classList.contains('is-show')), true);

  await page.screenshot({ path: `${shotDir}/B-grove-active.png`, fullPage: false });
  await page.close();
}

// ---------- 场景 C：苍翠深林 + 彩蛋 ----------
{
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 1000, deviceScaleFactor: 2 });
  await page.goto(url, { waitUntil: 'load' });
  await seed(page, { '2026-12-01': 120 }, { stretch: 40, water: 30, far: 20, shoulder: 12, eye: 10, walk: 5, squat: 3 });
  await openGrove(page);
  eq('深林阶段', await page.$eval('#forest-stage-badge', (e) => e.textContent.trim()), '🏞️ 苍翠深林');
  eq('画布上限 12 棵', await page.$$eval('#forest-canvas .grove-tree', (e) => e.length), 12);
  eq('小灰兔解锁', await page.$$eval('#forest-canvas .grove-bunny', (e) => e.length), 1);
  eq('里程碑 4 枚全亮', await page.$$eval('.milestone-card.is-unlocked', (e) => e.length), 4);
  eq('无 legacy 提示（数据齐）', await page.$eval('#pref-legacy-note', (e) => e.hidden), true);
  eq('摘要如实显示 40 棵', await page.$eval('#forest-summary', (e) => e.textContent), '已种下 40 棵青松 · 歇过 120 次');
  await page.screenshot({ path: `${shotDir}/C-grove-deep.png` });
  await page.close();
}

// ---------- 场景 D：老用户无 themeStats（升级过渡态） ----------
{
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 1000, deviceScaleFactor: 2 });
  await page.goto(url, { waitUntil: 'load' });
  await seed(page, { '2026-12-01': 9 }, {});
  await openGrove(page);
  eq('老数据立即成树 3 棵', await page.$$eval('#forest-canvas .grove-tree', (e) => e.length), 3);
  eq('过渡态不渲染条形图', await page.$eval('#pref-bar-list', (e) => e.hidden), true);
  check('过渡态文案含次数', (await page.$eval('#pref-insight-text', (e) => e.textContent)).includes('已经好好休息过 9 次'));
  await page.screenshot({ path: `${shotDir}/D-grove-legacy.png` });
  await page.close();
}

// ---------- 场景 E：窄屏 320 / 375 / 430 不变形 ----------
for (const width of [320, 375, 430]) {
  const page = await browser.newPage();
  await page.setViewport({ width, height: 780, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await page.goto(url, { waitUntil: 'load' });
  await seed(page, { '2026-12-20': 33 }, { stretch: 12, water: 9, far: 6, shoulder: 3, eye: 2, walk: 1 });
  await openGrove(page);

  const m = await page.evaluate(() => {
    const box = document.getElementById('forest-stage-box').getBoundingClientRect();
    const svgEl = document.querySelector('#forest-canvas svg');
    const svg = svgEl.getBoundingClientRect();
    const par = svgEl.getAttribute('preserveAspectRatio');
    const card = document.querySelector('.grove-modal-card');
    const grid = document.getElementById('milestone-grid');
    const cols = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
    const rows = Array.from(document.querySelectorAll('.pref-bar-row')).map((r) => {
      const rr = r.getBoundingClientRect();
      return Array.from(r.children).some((c) => {
        const cr = c.getBoundingClientRect();
        return cr.right > rr.right + 1 || cr.left < rr.left - 1;
      });
    });
    const msOverflow = Array.from(document.querySelectorAll('.milestone-card')).some((c) => c.scrollWidth > c.clientWidth + 1);
    return {
      ratio: box.width / box.height,
      svgRatio: svg.width / svg.height,
      par,
      hScroll: card.scrollWidth > card.clientWidth + 1,
      docScroll: document.documentElement.scrollWidth > window.innerWidth + 1,
      cols,
      rowsOverflow: rows.some(Boolean),
      msOverflow,
    };
  });
  check(`${width}px 画布等比 5:2`, Math.abs(m.ratio - 2.5) < 0.03, `实际 ${m.ratio.toFixed(3)}`);
  eq(`${width}px SVG 等比策略 meet`, m.par, 'xMidYMid meet');
  check(`${width}px SVG 视口近似 5:2`, Math.abs(m.svgRatio - 2.5) < 0.06, `实际 ${m.svgRatio.toFixed(3)}`);
  check(`${width}px 弹层无横向滚动`, !m.hScroll);
  check(`${width}px 页面无横向溢出`, !m.docScroll);
  check(`${width}px 条形行不溢出`, !m.rowsOverflow);
  check(`${width}px 里程碑文字不挤压`, !m.msOverflow);
  eq(`${width}px 里程碑列数`, m.cols, width <= 350 ? 2 : 4);
  await page.screenshot({ path: `${shotDir}/E-grove-${width}.png` });
  await page.close();
}

// ---------- 场景 F：深色模式 ----------
{
  const page = await browser.newPage();
  await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'dark' }]);
  await page.setViewport({ width: 1280, height: 1000, deviceScaleFactor: 2 });
  await page.goto(url, { waitUntil: 'load' });
  await seed(page, { '2026-12-20': 21 }, { stretch: 8, water: 6, far: 4, eye: 3 });
  await openGrove(page);
  const colors = await page.evaluate(() => {
    const trunk = document.querySelector('#forest-canvas .grove-tree rect');
    const badge = document.getElementById('forest-stage-badge');
    const sky = document.querySelector('#forest-canvas svg > rect');
    const skyStops = Array.from(document.querySelectorAll('#forest-canvas #groveGradSky stop')).map((s) => s.getAttribute('stop-color'));
    return {
      trunk: getComputedStyle(trunk).fill,
      badgeColor: getComputedStyle(badge).color,
      boxBg: getComputedStyle(document.getElementById('forest-stage-box')).backgroundImage,
      skyStops,
    };
  });
  eq('深色模式树干走夜色色板', colors.trunk, 'rgb(109, 83, 64)');
  check('深色徽章用深色强调绿', colors.badgeColor === 'rgb(93, 178, 124)', colors.badgeColor);
  check('深色画布天空为夜色（不刺眼）', colors.skyStops.includes('#101a14'), JSON.stringify(colors.skyStops.slice(0, 4)));
  const lum = await page.evaluate(() => {
    const stop = document.querySelector('#forest-canvas #groveGradSky stop');
    const hex = stop.getAttribute('stop-color').replace('#', '');
    const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  });
  check('深色画布亮度 < 40（护眼）', lum < 40, lum.toFixed(1));
  await page.screenshot({ path: `${shotDir}/F-grove-dark.png` });
  await page.close();
}

// ---------- 场景 G：真实完成一次休息 → 种树联动 ----------
{
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.setViewport({ width: 1280, height: 1000, deviceScaleFactor: 2 });
  await page.goto(url, { waitUntil: 'load' });
  await seed(page, { '2026-12-20': 2 }, { stretch: 2 });

  // 直接走「现在歇一下」→「歇好了」真实完成路径
  await page.evaluate(() => document.getElementById('btn-primary').click());
  await new Promise((r) => setTimeout(r, 200));
  await page.evaluate(() => document.getElementById('btn-secondary').click());
  await new Promise((r) => setTimeout(r, 400));
  await page.evaluate(() => document.getElementById('sanctuary-done').click());
  await new Promise((r) => setTimeout(r, 600));

  eq('完成页显示', await page.$eval('#sanctuary-complete', (e) => e.hidden), false);
  eq('G 无 JS 报错', errors.length, 0);
  const pill = await page.$eval('#complete-grove-pill', (e) => ({ hidden: e.hidden, text: e.textContent, newTree: e.classList.contains('is-new-tree') }));
  eq('第 3 次触发新树庆祝', pill.newTree, true);
  eq('新树文案', pill.text, '🌲 叮！松林里长出了第 1 棵小松树');
  await page.screenshot({ path: `${shotDir}/G-complete-newtree.png` });

  const persisted = await page.evaluate(() => JSON.parse(localStorage.getItem('fangqingsong.v2')));
  eq('themeStats 已落盘', Object.values(persisted.themeStats).reduce((a, b) => a + b, 0), 3);
  check('themeStats 记的是完成时动作', Object.keys(persisted.themeStats).length >= 1);

  await page.evaluate(() => document.getElementById('complete-pause').click());
  await new Promise((r) => setTimeout(r, 300));
  await openGrove(page);
  eq('松林立即可见 1 棵树', await page.$$eval('#forest-canvas .grove-tree', (e) => e.length), 1);
  eq('偏好切到 active', await page.$eval('#pref-bar-list', (e) => e.hidden), false);
  await page.screenshot({ path: `${shotDir}/G-grove-after-rest.png` });
  await page.close();
}

// ---------- 场景 H：预览 / 跳过 / 延后 不种树 ----------
{
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 1000, deviceScaleFactor: 2 });
  await page.goto(url, { waitUntil: 'load' });
  await seed(page, { '2026-12-20': 6 }, { stretch: 6 });
  const before = await page.evaluate(() => localStorage.getItem('fangqingsong.v2'));

  await page.click('#btn-settings');
  await new Promise((r) => setTimeout(r, 300));
  await page.click('#btn-preview-alert');
  await new Promise((r) => setTimeout(r, 400));
  await page.click('#alert-start');
  await new Promise((r) => setTimeout(r, 500));
  await page.evaluate(() => document.getElementById('sanctuary-done').click());
  await new Promise((r) => setTimeout(r, 500));
  const previewPill = await page.$eval('#complete-grove-pill', (e) => e.hidden);
  eq('预览完成页不显示种树提示', previewPill, true);
  const after = await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('fangqingsong.v2'));
    return { rests: Object.values(d.restDays).reduce((a, b) => a + b, 0), stats: Object.values(d.themeStats).reduce((a, b) => a + b, 0) };
  });
  eq('预览不增加休息次数', after.rests, 6);
  eq('预览不增加动作统计', after.stats, 6);
  await page.close();
}

// ---------- 场景 I：清空小记双清 ----------
{
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 1000, deviceScaleFactor: 2 });
  await page.goto(url, { waitUntil: 'load' });
  await seed(page, { '2026-12-20': 30 }, { stretch: 20, water: 10 });
  await page.click('#btn-settings');
  await new Promise((r) => setTimeout(r, 300));
  await page.click('#btn-clear-data');
  await new Promise((r) => setTimeout(r, 200));
  eq('二次确认文案', await page.$eval('#btn-clear-data', (e) => e.textContent), '再次点击确认清空');
  await page.click('#btn-clear-data');
  await new Promise((r) => setTimeout(r, 300));
  const cleared = await page.evaluate(() => JSON.parse(localStorage.getItem('fangqingsong.v2')));
  eq('restDays 已清空', Object.keys(cleared.restDays).length, 0);
  eq('themeStats 已清空', Object.keys(cleared.themeStats).length, 0);
  eq('清空 Toast', await page.$eval('#toast', (e) => e.textContent), '松林与小记已清空');
  await page.keyboard.press('Escape');
  await new Promise((r) => setTimeout(r, 200));
  await openGrove(page);
  eq('松林回到晨雾空地', await page.$eval('#forest-stage-badge', (e) => e.textContent.trim()), '🌫️ 晨雾空地');
  eq('偏好回到空态', await page.$eval('#pref-bar-list', (e) => e.hidden), true);
  await page.screenshot({ path: `${shotDir}/I-grove-cleared.png` });
  await page.close();
}

await browser.close();
console.log(`\n通过 ${pass} 项 UI 断言`);
if (failures.length) {
  console.error(`\n失败 ${failures.length} 项：`);
  failures.forEach((f) => console.error('  ✗ ' + f));
  process.exit(1);
}
console.log('✅ 全部通过 · 截图目录 ' + shotDir);
