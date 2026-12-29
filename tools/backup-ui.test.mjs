// 小记搬家 · 网页端真实浏览器交互测试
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
const check = (n, c, d) => { if (c) { pass += 1; return; } failures.push(`${n}${d ? ' → ' + d : ''}`); };
const eq = (n, a, b) => check(n, a === b, `期望 ${JSON.stringify(b)}，实际 ${JSON.stringify(a)}`);

const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  args: ['--allow-file-access-from-files', '--no-sandbox', '--force-device-scale-factor=2'],
});

const newPage = async (restDays, themeStats, viewport) => {
  const page = await browser.newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(String(e)));
  await page.setViewport(viewport || { width: 1280, height: 1200, deviceScaleFactor: 2 });
  await page.evaluateOnNewDocument((rd, ts) => localStorage.setItem('fangqingsong.v2', JSON.stringify({
    settings: { work: 25, rest: 5, notify: false, sound: false, autoStart: false },
    restDays: rd, themeStats: ts, themeIndex: 0,
  })), restDays, themeStats);
  await page.goto(url, { waitUntil: 'load' });
  await new Promise((r) => setTimeout(r, 300));
  return page;
};
const openSettings = async (page) => {
  await page.click('#btn-settings');
  await new Promise((r) => setTimeout(r, 350));
};
const readStore = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('fangqingsong.v2')));
const totalOf = (obj) => Object.values(obj || {}).reduce((a, b) => a + b, 0);

// ---------- A. 导出 ----------
{
  const page = await newPage({ '2026-12-20': 5, '2026-12-29': 6 }, { stretch: 4, water: 3, far: 2, eye: 1, shoulder: 1 });
  await openSettings(page);
  eq('A 无 JS 报错', page.errors.length, 0);
  eq('初始两个面板都收起', await page.evaluate(() => document.getElementById('backup-export-panel').hidden
    && document.getElementById('backup-import-panel').hidden), true);

  await page.click('#btn-export-backup');
  await new Promise((r) => setTimeout(r, 300));
  eq('导出面板展开', await page.$eval('#backup-export-panel', (e) => e.hidden), false);
  const code = await page.$eval('#backup-code-out', (e) => e.value);
  check('生成 FQS1 备份码', code.startsWith('FQS1-'), code.slice(0, 12));
  check('码无空白便于传输', !/\s/.test(code));
  eq('摘要文案', await page.$eval('#backup-export-summary', (e) => e.textContent),
    '这份备份含 2 天小记 · 歇过 11 次 · 3 棵松');
  eq('自动全选便于复制', await page.evaluate(() => {
    const t = document.getElementById('backup-code-out');
    return t.selectionStart === 0 && t.selectionEnd === t.value.length;
  }), true);

  await page.click('#btn-copy-backup');
  await new Promise((r) => setTimeout(r, 300));
  check('复制后有 Toast 反馈', (await page.$eval('#toast', (e) => e.textContent)).length > 4);
  await page.screenshot({ path: `${shotDir}/BACKUP-export.png` });

  await page.click('#btn-close-export');
  await new Promise((r) => setTimeout(r, 200));
  eq('收起导出面板', await page.$eval('#backup-export-panel', (e) => e.hidden), true);

  // 导出不改动任何数据
  const store = await readStore(page);
  eq('导出不改 restDays', totalOf(store.restDays), 11);
  eq('导出不改 themeStats', totalOf(store.themeStats), 11);
  await page.close();
}

// ---------- B. 空数据不给导出 ----------
{
  const page = await newPage({}, {});
  await openSettings(page);
  await page.click('#btn-export-backup');
  await new Promise((r) => setTimeout(r, 300));
  eq('空数据不展开面板', await page.$eval('#backup-export-panel', (e) => e.hidden), true);
  check('空数据给出温柔提示', (await page.$eval('#toast', (e) => e.textContent)).includes('先歇一回'));
  await page.close();
}

// ---------- C. 导入合并（跨设备真实场景） ----------
{
  // 设备 1 导出
  const p1 = await newPage({ '2026-12-20': 5, '2026-12-29': 6 }, { stretch: 4, water: 3, far: 2, eye: 1, shoulder: 1 });
  await openSettings(p1);
  await p1.click('#btn-export-backup');
  await new Promise((r) => setTimeout(r, 300));
  const code = await p1.$eval('#backup-code-out', (e) => e.value);
  await p1.close();

  // 设备 2（不同数据）导入
  const p2 = await newPage({ '2026-12-29': 2, '2026-12-25': 3 }, { stretch: 1, walk: 2 });
  await openSettings(p2);
  await p2.click('#btn-import-backup');
  await new Promise((r) => setTimeout(r, 300));
  eq('导入面板展开', await p2.$eval('#backup-import-panel', (e) => e.hidden), false);
  eq('导出面板互斥收起', await p2.$eval('#backup-export-panel', (e) => e.hidden), true);

  await p2.type('#backup-code-in', code);
  await p2.click('#btn-confirm-import');
  await new Promise((r) => setTimeout(r, 400));

  const store = await readStore(p2);
  eq('同一天取较大值（6 而非 2）', store.restDays['2026-12-29'], 6);
  eq('本机独有天保留', store.restDays['2026-12-25'], 3);
  eq('对方独有天补入', store.restDays['2026-12-20'], 5);
  eq('总次数 14', totalOf(store.restDays), 14);
  eq('动作 stretch 取较大 4', store.themeStats.stretch, 4);
  eq('本机独有 walk 保留', store.themeStats.walk, 2);
  eq('对方 water 补入', store.themeStats.water, 3);
  const note = await p2.$eval('#backup-import-note', (e) => ({ text: e.textContent, cls: e.className }));
  check('成功提示为绿色态', note.cls.includes('is-ok'), note.cls);
  check('提示含新增次数', note.text.includes('补进'), note.text);
  eq('输入框已清空', await p2.$eval('#backup-code-in', (e) => e.value), '');

  // 松林立即可见
  await p2.keyboard.press('Escape');
  await new Promise((r) => setTimeout(r, 200));
  await p2.click('#btn-grove');
  await new Promise((r) => setTimeout(r, 400));
  eq('导入后松林 4 棵', await p2.$$eval('#forest-canvas .grove-tree', (e) => e.length), 4);
  eq('摘要如实', await p2.$eval('#forest-summary', (e) => e.textContent), '已种下 4 棵青松 · 歇过 14 次');
  await p2.screenshot({ path: `${shotDir}/BACKUP-imported-grove.png` });

  // 幂等：再导一次不增长
  await p2.keyboard.press('Escape');
  await new Promise((r) => setTimeout(r, 200));
  await openSettings(p2);
  await p2.click('#btn-import-backup');
  await new Promise((r) => setTimeout(r, 250));
  await p2.type('#backup-code-in', code);
  await p2.click('#btn-confirm-import');
  await new Promise((r) => setTimeout(r, 350));
  const store2 = await readStore(p2);
  eq('重复导入次数不变', totalOf(store2.restDays), 14);
  check('重复导入提示已是最新', (await p2.$eval('#backup-import-note', (e) => e.textContent)).includes('已是最新'));
  eq('C 无 JS 报错', p2.errors.length, 0);
  await p2.close();
}

// ---------- D. 坏码报错不写数据 ----------
{
  const page = await newPage({ '2026-12-29': 6 }, { stretch: 6 });
  await openSettings(page);
  await page.click('#btn-import-backup');
  await new Promise((r) => setTimeout(r, 250));

  const badInputs = [
    ['乱码', 'not-a-code', '不是放青松的备份码'],
    ['被篡改', 'FQS1-eyJ2IjoxLCJkIjp7IjIwMjYtMTItMjkiOjZ9fQ-ZZZZZZ', '不完整或被改动'],
    ['空提交', '', '先粘贴'],
  ];
  for (const [label, input, expect] of badInputs) {
    await page.evaluate(() => { document.getElementById('backup-code-in').value = ''; });
    if (input) await page.type('#backup-code-in', input);
    await page.click('#btn-confirm-import');
    await new Promise((r) => setTimeout(r, 250));
    const note = await page.$eval('#backup-import-note', (e) => ({ text: e.textContent, cls: e.className }));
    check(`${label} 报错文案`, note.text.includes(expect), note.text);
    check(`${label} 报错为红字`, note.cls.includes('is-error'), note.cls);
    const store = await readStore(page);
    eq(`${label} 未写入数据`, totalOf(store.restDays), 6);
    eq(`${label} 未污染动作`, totalOf(store.themeStats), 6);
    if (label === '被篡改') await page.screenshot({ path: `${shotDir}/BACKUP-import-error.png` });
  }

  // 输入新内容后错误提示自动复位
  await page.type('#backup-code-in', 'F');
  await new Promise((r) => setTimeout(r, 200));
  eq('输入后错误态复位', await page.$eval('#backup-import-note', (e) => e.className.includes('is-error')), false);
  await page.screenshot({ path: `${shotDir}/BACKUP-import-reset.png` });
  await page.close();
}

// ---------- E. 关闭设置时清理面板 ----------
{
  const page = await newPage({ '2026-12-29': 6 }, { stretch: 6 });
  await openSettings(page);
  await page.click('#btn-export-backup');
  await new Promise((r) => setTimeout(r, 250));
  await page.keyboard.press('Escape');
  await new Promise((r) => setTimeout(r, 250));
  await openSettings(page);
  eq('重开设置面板已复位', await page.evaluate(() => document.getElementById('backup-export-panel').hidden
    && document.getElementById('backup-import-panel').hidden), true);
  await page.close();
}

// ---------- F. 窄屏 320 / 375 不溢出 ----------
const yearDays = {};
for (let i = 0; i < 365; i += 1) {
  yearDays[new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10)] = 3 + (i % 5);
}
const yearStats = { stretch: 400, water: 300, far: 200, eye: 150, shoulder: 100 };
for (const width of [320, 375]) {
  const page = await newPage({ '2026-12-20': 5, '2026-12-29': 6 }, { stretch: 4, water: 3 },
    { width, height: 820, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await openSettings(page);
  await page.click('#btn-export-backup');
  await new Promise((r) => setTimeout(r, 350));
  const m = await page.evaluate(() => {
    const card = document.querySelector('#overlay-settings .settings-card');
    const box = document.querySelector('.backup-box');
    const ta = document.getElementById('backup-code-out');
    const btns = Array.from(document.querySelectorAll('.backup-actions .btn, .backup-panel-foot .btn'));
    const cs = getComputedStyle(ta);
    const mirror = document.createElement('div');
    mirror.style.cssText = `position:absolute;visibility:hidden;pointer-events:none;left:-9999px;top:0;`
      + `width:${ta.clientWidth}px;box-sizing:border-box;padding:${cs.paddingTop} ${cs.paddingRight} ${cs.paddingBottom} ${cs.paddingLeft};`
      + `font-family:${cs.fontFamily};font-size:${cs.fontSize};line-height:${cs.lineHeight};`
      + `white-space:pre-wrap;overflow-wrap:break-word;word-break:${cs.wordBreak};`;
    mirror.textContent = ta.value;
    document.body.appendChild(mirror);
    const contentHeight = mirror.offsetHeight;
    mirror.remove();
    ta.scrollTop = ta.scrollHeight;
    const reachedEnd = ta.scrollTop + ta.clientHeight >= ta.scrollHeight - 1;
    ta.scrollTop = 0;
    return {
      cardScroll: card.scrollWidth > card.clientWidth + 1,
      docScroll: document.documentElement.scrollWidth > window.innerWidth + 1,
      taOverflow: ta.getBoundingClientRect().right > box.getBoundingClientRect().right + 1,
      btnOverflow: btns.some((b) => b.getBoundingClientRect().right > box.getBoundingClientRect().right + 1),
      allReachable: ta.scrollHeight + 1 >= contentHeight && reachedEnd,
      noClip: ta.scrollHeight <= ta.clientHeight + 1,
      hintHidden: document.getElementById('backup-scroll-hint').hidden,
      contentHeight,
      scrollHeight: ta.scrollHeight,
      clientHeight: ta.clientHeight,
    };
  });
  check(`${width}px 设置弹层无横向滚动`, !m.cardScroll);
  check(`${width}px 页面无横向溢出`, !m.docScroll);
  check(`${width}px 文本框不溢出`, !m.taOverflow);
  check(`${width}px 按钮不溢出`, !m.btnOverflow);
  check(`${width}px 短码全文可达（无隐藏截断）`, m.allReachable,
    `内容 ${m.contentHeight} / 可视 ${m.clientHeight} / 可滚 ${m.scrollHeight}`);
  check(`${width}px 短码整段展开不截半行`, m.noClip,
    `内容 ${m.scrollHeight} / 可视 ${m.clientHeight}`);
  check(`${width}px 短码不显示滚动提示`, m.hintHidden);
  await page.screenshot({ path: `${shotDir}/BACKUP-${width}.png` });
  await page.close();
}

// ---------- F2. 一年长码在窄屏必须可滚动读全 ----------
for (const width of [320, 375]) {
  const page = await newPage(yearDays, yearStats,
    { width, height: 820, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await openSettings(page);
  await page.click('#btn-export-backup');
  await new Promise((r) => setTimeout(r, 350));
  const m = await page.evaluate(() => {
    const ta = document.getElementById('backup-code-out');
    const box = document.querySelector('.backup-box');
    const head = ta.value;
    ta.scrollTop = ta.scrollHeight;
    const tail = ta.scrollTop + ta.clientHeight >= ta.scrollHeight - 1;
    ta.scrollTop = 0;
    return {
      len: head.length,
      scrollable: ta.scrollHeight > ta.clientHeight + 1,
      tail,
      overflow: ta.getBoundingClientRect().right > box.getBoundingClientRect().right + 1,
      docScroll: document.documentElement.scrollWidth > window.innerWidth + 1,
      hintShown: !document.getElementById('backup-scroll-hint').hidden,
      hintFits: document.getElementById('backup-scroll-hint').getBoundingClientRect().right
        <= box.getBoundingClientRect().right + 1,
      capped: ta.getBoundingClientRect().height <= window.innerHeight * 0.22 + 1,
    };
  });
  check(`${width}px 一年长码超千字符`, m.len > 3000, String(m.len));
  check(`${width}px 一年长码可滚动`, m.scrollable);
  check(`${width}px 一年长码能滚到末尾`, m.tail);
  check(`${width}px 一年长码不横向溢出`, !m.overflow && !m.docScroll);
  check(`${width}px 一年长码显示滚动提示`, m.hintShown);
  check(`${width}px 滚动提示不溢出`, m.hintFits);
  check(`${width}px 长码框高封顶不超屏高 22%`, m.capped);
  await page.screenshot({ path: `${shotDir}/BACKUP-year-${width}.png` });
  await page.close();
}

// ---------- F3. 转屏 / 缩放后重算框高 ----------
{
  const page = await newPage({ '2026-12-20': 5, '2026-12-29': 6 }, { stretch: 4, water: 3 },
    { width: 320, height: 820, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await openSettings(page);
  await page.click('#btn-export-backup');
  await new Promise((r) => setTimeout(r, 350));
  const before = await page.$eval('#backup-code-out', (e) => e.getBoundingClientRect().height);
  await page.setViewport({ width: 430, height: 820, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await new Promise((r) => setTimeout(r, 400));
  const after = await page.evaluate(() => {
    const ta = document.getElementById('backup-code-out');
    return { h: ta.getBoundingClientRect().height, noClip: ta.scrollHeight <= ta.clientHeight + 1 };
  });
  check('转屏后框高重算', Math.abs(after.h - before) > 1 || after.noClip, `${before} → ${after.h}`);
  check('转屏后短码仍不截断', after.noClip);
  await page.close();
}

// ---------- G. 深色模式 ----------
{
  const page = await browser.newPage();
  await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'dark' }]);
  await page.setViewport({ width: 1280, height: 1200, deviceScaleFactor: 2 });
  await page.evaluateOnNewDocument(() => localStorage.setItem('fangqingsong.v2', JSON.stringify({
    settings: { work: 25, rest: 5, notify: false, sound: false, autoStart: false },
    restDays: { '2026-12-29': 6 }, themeStats: { stretch: 6 }, themeIndex: 0,
  })));
  await page.goto(url, { waitUntil: 'load' });
  await new Promise((r) => setTimeout(r, 300));
  await openSettings(page);
  await page.click('#btn-export-backup');
  await new Promise((r) => setTimeout(r, 350));
  const contrast = await page.evaluate(() => {
    const ta = document.getElementById('backup-code-out');
    const cs = getComputedStyle(ta);
    const lum = (c) => {
      const m = c.match(/\d+/g).map(Number);
      return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2];
    };
    return { fg: cs.color, bg: cs.backgroundColor, delta: Math.abs(lum(cs.color) - lum(cs.backgroundColor)) };
  });
  check('深色下备份码可读（对比 > 60）', contrast.delta > 60, JSON.stringify(contrast));
  await page.screenshot({ path: `${shotDir}/BACKUP-dark.png` });
  await page.close();
}

await browser.close();
console.log(`\n通过 ${pass} 项搬家 UI 断言`);
if (failures.length) { failures.forEach((f) => console.error('  ✗ ' + f)); process.exit(1); }
console.log('✅ 全部通过');
