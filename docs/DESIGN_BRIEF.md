# 放青松 · 新功能产品设计任务书（给 Antigravity 做设计与交互）

> 分工：**你（Antigravity）负责产品设计 + 页面交互方案 + 视觉稿/组件结构**；
> 另一位工程师（Codex）负责按你的方案做代码落地、双端同步与测试。
> 所以你的产出要「可落地」：明确的布局、状态、交互流、组件树、数据结构、复用现有画风与变量，
> 不要只给抽象概念。请**先给设计方案（可含 ASCII/文字线框 + 组件结构 + 交互说明），等我确认后再动手写页面代码**。

---

## 一、产品是什么（现状）
「放青松」是一个**桌面休息守护**小工具：每 25 分钟温柔提醒职场人起身放松，开会可一键静音暂停。
吉祥物叫「松松」，是一棵有豆豆眼的小松树。整体画风：**手绘松林 + 磨砂玻璃卡片 + 蜡笔纸纹**，温柔、不焦虑、无效率考核感。

**已有两端，必须 1:1 同源同步设计：**
- 网页版：`application/`（`index.html` / `app.css` / `app.js`）
- 微信小程序：`miniprogram/`（`pages/{index,grove,settings}`、`core/*`、`components/pine-mascot`）

**已有 7 个放松动作（THEMES，id 固定）：**
`stretch` 伸个懒腰、`water` 喝口水、`far` 看远处、`shoulder` 转转肩颈、`eye` 闭眼养神、`walk` 走两步、`squat` 做几个深蹲。

**已有「本周松林小记」**：在设置页/松林页，用 7 日圆角徽章展示每天休息次数（`restDays = { 'YYYY-MM-DD': count }`）。

---

## 二、这次要新增的两个功能

### 功能 A：种树成林（成长森林）
**用户原话**：「增加一个种树的功能，根据用户使用的时长，种一棵树，直到变成一片森林。」
- 把「好好休息」这件事，可视化成一片**慢慢长出来的松林**：休息得越多，森林越茂密。
- 需要一个**成长森林主视图**：从空地 → 幼苗 → 小树 → 成林，有清晰的阶段感与「再休息 N 次就长出新树」的正反馈。
- 要有**里程碑/仪式感**（例如第 1 棵、第 10 棵、整片林），但保持温柔、不做打卡焦虑、不做效率 KPI。
- 成长口径请你设计并给出建议（按累计休息次数，还是按累计专注时长？给出换算规则，例如「每 X 次休息长一棵树」）。当前可用数据：`restDays`（每天休息次数）与设置里的专注时长 `settings.work`。

### 功能 B：放松动作偏好分析
**用户原话**：「增加一个分析用户最喜欢用哪些动作来放松。」
- 统计用户**最常完成哪些放松动作**，给出温柔的「你的放松偏好」小报告。
- 展示形式请你设计（横向条形 / 占比 / 排行 / 松松点评一句话皆可），要好看、易读、契合画风。
- 需要**新增数据埋点**：目前只记了每天总次数，没记「完成的是哪个动作」。请设计新增字段（建议 `themeStats = { themeId: count }`），并说明在「完成一次休息」时如何累加当前动作。

---

## 三、必须遵守的约束（落地前提）

1. **画风不变**：沿用手绘松林 + 磨砂玻璃 + 蜡笔纸纹。松树画法参考 `miniprogram/components/pine-mascot`（200×200 SVG，云松树冠 + 豆豆眼）与 `index.html` 顶部 brand-dot 简约松树 path。
2. **复用现有 CSS 变量**（昼/夜两套都要考虑）：
   - `--pine-leaf-1:#5bc27e` / `--pine-leaf-2:#44ad69` / `--pine-leaf-3:#369758`
   - `--pine-trunk:#8d684c` / `--pine-trunk-dark:#74533a`
   - `--accent:#316f4c` / `--accent-soft` / `--glass-soft` / `--hairline` / `--ink-strong` / `--muted`
3. **纯本地、零打扰**：无登录、数据只存本机（网页 localStorage `fangqingsong.v2`；小程序 `fangqingsong.mp.v2`）。不引入任何网络请求/账号体系。
4. **双端 1:1**：网页与小程序的视觉、交互、文案、数据结构保持一致。小程序用 WXML/WXSS + SVG（`core/svg-assets.js`），不能用 DOM/浏览器 API。
5. **窄屏不变形**：森林/图表在窄屏（手机、小程序）要自适应，背景图等比裁切不拉伸。
6. **温柔文案**：中文，口吻像松松在陪你，不做焦虑式打卡/排行榜/KPI。
7. **署名**：作者「熊杰」只在设置页出现，森林/分析视图底部不要加署名。
8. **不破坏现有功能**：计时、开会静音、7 动作轮换、松林小记都要保留；新功能与「本周松林小记」的关系请你给出信息架构建议（合并进松林页？还是新增 Tab/分区？）。

---

## 四、现有数据结构（供你设计时对齐，落地由 Codex 负责）

**网页 `application/app.js`：**
- `STORAGE_KEY='fangqingsong.v2'`；`save()` 存 `{settings, restDays, themeIndex, runtime}`；`load()` 读回。
- `restDays = { 'YYYY-MM-DD': count }`，`completeRest()` 里 `restDays[key]++`（约 1581 行）。
- `THEMES`（约 8 行）7 个动作；`currentTheme()` 取当前动作；`renderSettingsPanel()`（约 2103 行）渲染本周松林。
- 清空记录在约 2457 行 `restDays={}`。

**小程序 `miniprogram/core/engine.js`：**
- `engine.restDays`、`engine.lastThemeDone=currentTheme()`（completeRest 约 232 行，已有当前动作引用，方便埋点）。
- `save()` 存 `{settings, restDays, themeIndex, runtime}`；`clearRecords()` 清空；`weekTotal()` 求和。
- `core/store.js`：`KEY='fangqingsong.mp.v2'`，`wx.getStorageSync/setStorageSync`。
- `pages/grove/grove.js` 从 `engine.restDays` 渲染 7 日徽章 + weekTotal。

> 建议新增持久化字段 `themeStats={id:count}`（两端同步），在 completeRest 累加 `currentTheme().id`；森林成长值可由 `restDays` 累计和推导。请你在方案里明确字段与换算，Codex 会据此实现。

---

## 五、请你交付（先方案、后代码）
1. **信息架构**：森林视图 + 偏好分析放在哪（松林页升级 / 新 Tab / 设置分区），与现有「本周松林小记」如何共存。
2. **视觉与布局**：森林主视图、成长阶段、里程碑、偏好分析图表的线框/组件结构（文字或 ASCII 均可），标注复用的 CSS 变量与松树 SVG 画法。
3. **交互流**：点击/切换/动画/空状态/首次进入/窄屏表现；成长与偏好如何随休息实时更新。
4. **数据契约**：新增字段、成长换算规则、埋点时机、清空记录时如何一并重置。
5. **双端落地要点**：网页与小程序各自的组件/文件改动清单（供 Codex 执行），确保 1:1。

**请先输出第 1–5 步的设计方案，不要直接改代码。** 我确认方案后，再进入页面实现。
