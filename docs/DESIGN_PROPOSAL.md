# 放青松 ·「种树成林」与「放松动作偏好分析」双端 1:1 产品设计与交互落地方案

> 关联需求任务书：`docs/DESIGN_BRIEF.md`
> 适用范围：网页版（`application/`）与微信小程序（`miniprogram/`）1:1 同源同步落地

---

## 一、信息架构（IA）：升级独立「松林」视图，双端结构彻底 1:1

### 1. 现状诊断与架构决策
* **小程序端现状**：已有底部三栏 Tab（`守护` / `松林` / `设置`），其中 `松林` 页（`miniprogram/pages/grove/grove.wxml`）目前只有「本周松林小记」和一张占位的静态松松陪伴卡，空间充裕。
* **网页端现状**：没有独立松林弹层，点击底部 `#btn-open-grove` 会打开混合的 `#overlay-settings`（「设置与松林小记」）。
* **架构方案：「松林」独立承载三大成长与洞察模块，「设置」回归纯粹配置**
  1. **小程序端**：不新增第 4 个 Tab，直接升级现有的 **`松林` Tab（`pages/grove`）**，用新增功能替换底部占位陪伴卡。
  2. **网页端**：新增独立弹层 **`#overlay-grove`（「我的松林」）**，并将原设置弹层内的「本周松林小记」迁移至此；原 `#overlay-settings` 标题精简为 **「节奏与设置」**（保留「清空小记」按钮与唯一作者署名）。
  3. **网页端双入口**：
     * **底部松果条 `#btn-open-grove`**（主入口）：点击直接打开 `#overlay-grove`（不再跳去设置页），文案微升级为 `今天已放青松 2 次 · 林间 4 棵松`（0 棵时保持 `今天已放青松 1 次` / `今天还没歇过`）。
     * **顶栏工具区 `.top-tools` 新增 `#btn-grove` 松树图标按钮**：位于 `#btn-mini` 与 `#btn-settings` 之间，方便随时展开看一眼松林。

### 2. 「松林」视图内部叙事动线（自上而下三张磨砂玻璃卡）
```
[松林页 / #overlay-grove]
 ├── 卡片 1：成长松林主视图（长期生命力 · 视觉主场）
 │     ├── 顶栏：阶段徽章（如「初生小树」）+ 累计松树与休息次数
 │     ├── 画布：晨雾山丘 + 随累计休息生长的云松林 SVG（远/中/近景 + 正在长的小嫩芽）
 │     ├── 进度反馈条：下一棵松树温柔进度（3 格松果槽 + 松松陪伴语）
 │     └── 里程碑印记：4 枚无焦虑林间徽章（初萌新芽 / 第一棵松 / 十松成荫 / 苍翠成林）
 │
 ├── 卡片 2：本周松林小记（近期节律 · 100% 保留原有 7 日圆角徽章网格）
 │
 └── 卡片 3：你的放松偏好（自我觉察 · 7 动作温柔小报告）
       ├── 头部：松松洞察一句话点评 +「最常陪伴」动作胶囊签
       └── 主体：7 动作手绘圆角胶囊横向条形图（或首次使用时的温柔空状态卡）
```
> **署名合规检查**：`#overlay-grove` 与小程序 `pages/grove` 底部**均不放置作者署名**；`作者：熊杰` 仅保留在设置页（`#overlay-settings` / `pages/settings`）底部。

---

## 二、成长口径与换算规则（种树成林）

### 1. 口径建议：按「累计完成休息次数 `totalRests`」计算（不按工作时长）
* **产品初心契合**：「放青松」一直坚持「只记你善待自己好好休息的次数，不做效率 KPI」。若按工作专注分钟数换算，会变相鼓励拉长单次久坐时间；按**完成休息次数**浇灌，每一次停下来舒展身体，都是在给自己的松林浇水。
* **老用户历史数据 100% 无损继承**：直接由现有 `restDays` 求和得出 `totalRests = sum(Object.values(restDays))`，老用户升级后打开立刻拥有过去积累长出的小树，且不受中途切换 `15/25/45` 分钟节奏影响。

### 2. 种树换算公式：`每 3 次休息 = 1 棵成树`（中间每 1 次都有肉眼可见生长）
以职场人日均休息 4～6 次推算，3 次一棵树能让用户**第一天上午看到破土嫩芽、当天下午种出人生第一棵松树**，约 1～2 周养成十松成林：

* **已养成松树数**：`treeCount = Math.floor(totalRests / 3)`
* **当前新苗阶段**：`sproutStep = totalRests % 3`
  * `0`：刚长成一棵新树，林间落下一颗待发芽的小松果
  * `1`：**破土嫩芽**（双叶小绿芽，还差 `2` 次休息成树）
  * `2`：**抽枝幼苗**（带豆豆眼的小圆冠幼苗，还差 `1` 次休息成树）
* **距离下一棵树**：`restsToNextTree = 3 - sproutStep`（范围 `1 ~ 3` 次）

### 3. 六大成长阶段与温柔陪伴文案

| 阶段 ID | 阶段名称 | 触发条件 (`totalRests` / `treeCount`) | 画布视觉呈现 | 松松温柔旁白 (`stageCopy`) |
| :--- | :--- | :--- | :--- | :--- |
| `empty` | **晨雾空地** | `0 次`（0 棵树） | 远近薄雾山坡 + 草坡中央躺着 1 颗暖棕小松果 | 空地松软又安静，歇第一回就会冒出小嫩芽啦 |
| `sprout` | **破土幼苗** | `1 ~ 2 次`（0 棵树 + 新芽/幼苗） | 草坡中央长出双叶嫩芽（1次）或豆豆眼小幼苗（2次） | 小嫩芽探出头啦，再歇 `{{restsToNextTree}}` 次就长成第一棵松 |
| `sapling` | **初生小树** | `3 ~ 14 次`（`1 ~ 4` 棵树） | 近中景错落立起 1～4 棵云松（第 3 棵解锁小红帽伙伴彩蛋） | 林子里已有 `{{treeCount}}` 棵小松树，风吹过来沙沙响 |
| `grove` | **林间小径** | `15 ~ 29 次`（`5 ~ 9` 棵树） | 远中近三层渐次铺开 5～9 棵三色松树，地面浮现暖光斑 | `{{treeCount}}` 棵松树连成小树荫啦，肩膀和眼睛都在偷着乐 |
| `forest` | **十松成林** | `30 ~ 59 次`（`10 ~ 19` 棵树） | 10～12 棵饱满松林错落成片，林间出现散步小灰兔彩蛋 | 十松成林啦，每次停下来都在为心里留一片绿荫 |
| `deep` | **苍翠深林** | `>= 60 次`（`20+` 棵树） | 12 棵主林满景 + 晨光柔雾 + 树下点缀金色松果 | 已是 `{{treeCount}}` 棵松的苍翠森林，松松和整片林子陪你深呼吸 |

> **防拥挤上限规则**：画布内预设 **12 个手工排布的黄金树位坐标**（远景 5 棵、中景 4 棵、近景 3 棵）+ **1 个前景新苗位**。当 `treeCount > 12` 时，画布保持 12 棵层次分明的松林不重叠拥挤，每多满 5 棵树在草坡点缀一颗暖金色小松果（最多 6 颗），顶部数字如实显示 `已种下 N 棵青松`。

### 4. 四枚林间里程碑印记（只记累积美好，断签永不枯萎/清零）
采用 4 列等宽轻量印记卡（窄屏单行排布不换行不拥挤）：
1. **🌱 初萌新芽**：`totalRests >= 1`（解锁文案：`第 1 次停下来歇息` / 未解锁：`歇 1 次点亮`）
2. **🌲 第一棵松**：`treeCount >= 1`（解锁文案：`养成第 1 棵小松树` / 未解锁：`满 3 次点亮`）
3. **🌿 十松成荫**：`treeCount >= 10`（解锁文案：`养成 10 棵青松林` / 未解锁：`满 10 棵点亮`）
4. **🏞️ 苍翠成林**：`treeCount >= 20`（解锁文案：`养成 20 棵深林` / 未解锁：`满 20 棵点亮`）

---

## 三、视觉与布局方案（线框图、组件结构与画风规范）

### 1. 「松林」主视图完整线框（Web `#overlay-grove` 与小程序 `pages/grove` 1:1）

```
+---------------------------------------------------------------+
|  我的松林                              [Web端右上角 × 关闭钮]  |
|---------------------------------------------------------------|
|  +---------------------------------------------------------+  |
|  | [阶段胶囊: 🌿 初生小树]            累计 3 棵松 · 歇过 11 次 |  |
|  |                                                         |  |
|  |   +-------------------------------------------------+   |  |
|  |   |          ☁️                       ☁️            |   |  |
|  |   |       🌲        🌲          🌲    (远山浅雾松)   |   |  |
|  |   |   ~~~~~~~~~~~~~~~~~~~ 远山 --hill-far ~~~~~~~~~ |   |  |
|  |   |          🌲(小红帽)     🌳(主松豆豆眼)          |   |  |
|  |   |   ~~~~~~~~~~~ 近坡 --hill-near ~~~~~ 🌱(幼苗) ~~|   |  |
|  |   +-------------------------------------------------+   |  |
|  |   (viewBox 600×240, 宽高比 5:2, 圆角 24px, 等比不拉伸)  |  |
|  |                                                         |  |
|  |  林子里已有 3 棵小松树，风吹过来沙沙响                  |  |
|  |  [●] [●] [○]  再好好歇 1 次，就能长出第 4 棵小松树      |  |
|  |                                                         |  |
|  |  +-----------+ +-----------+ +-----------+ +-----------+ |  |
|  |  |  🌱 已点亮 | |  🌲 已点亮 | |  🌿 待解锁 | |  🏞️ 待解锁 | |  |
|  |  |  初萌新芽  | |  第一棵松  | |  十松成荫  | |  苍翠成林  | |  |
|  |  |  歇满 1 次 | |  种下 1 棵 | |  种满10棵  | |  种满20棵  | |  |
|  |  +-----------+ +-----------+ +-----------+ +-----------+ |  |
|  +---------------------------------------------------------+  |
|                                                               |
|  +---------------------------------------------------------+  |
|  | 本周松林小记（只记你好好休息的次数）                    |  |
|  | 本周已放青松 6 次                    每一次停下来都很值得 |  |
|  |  [·]   [2]   [1]   [·]   [1]   [·]   [2]                |  |
|  |   三    四    五    六    日    一    今                 |  |
|  +---------------------------------------------------------+  |
|                                                               |
|  +---------------------------------------------------------+  |
|  | 你的放松偏好                            [最爱 · 伸个懒腰] |  |
|  | 💬 "你最爱伸个懒腰，每次把背脊舒展开，整个人都松快啦"   |  |
|  |                                                         |  |
|  | 伸个懒腰   [████████████████████]         4 次 · 36%    |  |
|  | 喝口水     [███████████████░░░░░]         3 次 · 27%    |  |
|  | 看远处     [██████████░░░░░░░░░░]         2 次 · 18%    |  |
|  | 闭眼养神   [█████░░░░░░░░░░░░░░░]         1 次 ·  9%    |  |
|  | 转转肩颈   [█████░░░░░░░░░░░░░░░]         1 次 ·  9%    |  |
|  | 走两步     [░░░░░░░░░░░░░░░░░░░░]            还没试过   |  |
|  | 做几个深蹲 [░░░░░░░░░░░░░░░░░░░░]            还没试过   |  |
|  +---------------------------------------------------------+  |
+---------------------------------------------------------------+
```

### 2. 休息完成画面（Sanctuary Complete）即时联动微胶囊
在「精神回来啦 🌲」完成页的松果点（`#complete-cones`）下方，新增一行极轻的林木成长提示 `.complete-grove-pill`：
* **平时（新苗长高）**：`🌱 林间小苗又长高了一截 · 再歇 1 次长出新松树`
* **逢 3 倍数（新树长成）**：`🌲 叮！松林里长出了第 4 棵小松树`（配 `--amber-soft` 暖金微光底色 + `--ease-spring` 轻弹入场）

### 3. 画风、松树 SVG 画法与 CSS 变量映射规范

#### (1) 松树 SVG 四态同源画法（拒绝尖角折线树，100% 沿用云朵松冠）
* **网页端**直接使用内联 `<svg viewBox="0 0 600 240">`，外层可挂载现有 `filter="url(#crayon-soft)"` 获得细腻蜡笔纸纹边缘。
* **小程序端**在 `core/grove.js` 中按同一套坐标与 Path 模板动态拼装纯 SVG 1.1 Data URI（`data:image/svg+xml,...`），用 `<image class="forest-canvas-img" src="{{forestSvg}}" mode="aspectFit" />` 渲染，零 DOM 依赖且完美等比缩放。
* **元素造型复用**：
  * **远/中/近景成树**：复用 `application/index.html`（第 45–53 行）`.brand-dot` 的轻量三团云松轮廓 Path（`M20 8 C24.5 8 ... H14.8 ... Z`），通过 `<g transform="translate(x, y) scale(s)">` 定位缩放：
    * 远景树（`scale: 0.72~0.82`）：树冠填 `--pine-leaf-3`（`#369758`），不画五官，营造景深空气感。
    * 中景树（`scale: 0.95~1.08`）：树冠填 `--pine-leaf-2`（`#44ad69`），带简约圆豆眼（`--pine-face`）；其中第 3 棵树头顶叠加小红帽路径（`--pine-hat: #d85345`）。
    * 近景主树（`scale: 1.22~1.35`）：树冠填 `url(#pineGrad)`（`--pine-leaf-1` → `--pine-leaf-3` 渐变），带圆豆眼 + 粉腮红（`--pine-blush`）+ 微笑弧线 + 木纹树干（`--pine-trunk` / `--pine-trunk-dark`）+ 地面柔影（`--pine-ground`）。
  * **新苗位（前景右侧固定观察位）**：
    * `sproutStep === 1`：直接复用 `application/app.js`（第 290–293 行）`.pine-prop-sprout` 双叶嫩芽路径。
    * `sproutStep === 2`：单团饱满小圆冠（`--pine-baby: #77d493`）+ 短树干 + 豆豆眼。

#### (2) CSS 变量复用对照表（昼/夜双模式自动适配）

| 组件区域 | 复用现有 CSS 变量 | 昼 / 夜表现说明 |
| :--- | :--- | :--- |
| 模块大卡片底板 | `--glass` / `--glass-border` / `--shadow-card` | 半透明磨砂玻璃纸感，深色模式下为静谧深松墨绿 |
| 森林画布视窗底色 | `linear-gradient(180deg, var(--sky-top), var(--sky-bot))` + `1px solid var(--hairline)` | 自带昼/傍晚/深色林间天空微气候过渡 |
| 画布远山与近坡 | `--hill-far` / `--hill-near` | 与页面背景地平线同源叠色 |
| 阶段胶囊 / 最爱标签 | `--accent-soft` 底 + `--accent` 字 | 清润松针绿强调，无刺眼高饱和色 |
| 下一棵树 3 格松果槽 | 已点亮：`--pine-leaf-2`；未点亮：`--hairline` + `--glass-strong` | 直观传达 `1/3`、`2/3` 进度 |
| 里程碑徽章卡 | 未解锁：`--glass-soft` + `opacity: 0.62`；已解锁：`--glass-strong` + 边框 `--accent-ring` | 柔和点亮，无灰暗挫败感 |
| 偏好条形图轨道与填充 | 底轨：`--glass-strong`；Top1 填充：`linear-gradient(90deg, var(--pine-leaf-2), var(--pine-leaf-1))`；其余有次数项：`var(--pine-leaf-3)`（72% 透明度） | 层次分明，Top 1 一眼识别且温润护眼 |

---

## 四、偏好分析文案与全状态交互流

### 1. 7 个动作专属「松松温柔点评」字典（`THEME_INSIGHTS`）
统计最高频动作（次数并列第一时，按 `THEMES` 顺序取首项）生成陪伴评语：
* **`stretch` 伸个懒腰**：「你最爱伸个懒腰，每次把背脊高高舒展开，僵硬的肩膀也跟着松快啦」
* **`water` 喝口水**：「你最常起身喝口水，温水润润嗓子的片刻，整个人都清爽起来啦」
* **`far` 看远处**：「你最偏爱看远处，常把视线投向窗外远方，疲惫的眼睛一定很感激你」
* **`shoulder` 转转肩颈**：「你最喜欢转转肩颈，把攒了半天的紧绷轻轻画着圈卸掉啦」
* **`eye` 闭眼养神**：「你最享受闭眼养神，安静跟着呼吸慢下来，思绪也变得轻盈许多」
* **`walk` 走两步**：「你最爱离开工位走两步，慢悠悠溜达一小圈，腰背和灵感都透透气」
* **`squat` 做几个深蹲**：「你最常做几个深蹲，唤醒久坐沉睡的腿脚，全身又充满暖洋洋的活力」

### 2. 三种边界状态与空状态处理（关键体验细节）
1. **全新用户（`totalRests === 0` 且 `themeStatsTotal === 0`）**：
   * 森林画布显示「晨雾空地 + 一颗小松果」。
   * 偏好卡片不渲染 7 条空的 `0%` 进度条（避免冷冰冰的空报表感），改为展示一张松软内卡：7 个动作以浅色小胶囊排布 + 文案 `「还没有偏好记录呢，等会儿跟着松松歇第一回，我就知道你最喜欢哪种放松方式啦 🌲」`。
2. **老用户无缝升级态（历史 `totalRests > 0`，但新字段 `themeStatsTotal === 0`）**：
   * 森林画布**立即根据历史 `totalRests` 长出对应数量的松树与里程碑**！
   * 偏好卡片展示温柔过渡提示：`「你已经好好休息过 N 次啦 🌱 从下一次休息开始，松松会替你记下最喜欢的放松动作。」`
   * 当老用户完成升级后的第 1 次休息后，平滑切换为 7 动作横向条形图；若 `themeStatsTotal < totalRests`，在偏好卡片底部附一行极淡小字（`--muted-soft`, `12px`）：`动作偏好自 2.1 版本起统计`。
3. **横向条形图比例算法**：
   * **填充条宽度百分比**：`barWidth = maxCount > 0 ? Math.max(count > 0 ? 8 : 0, Math.round((count / maxCount) * 100)) : 0`（以最高频动作为 `100%` 满轨基准，只要 `count > 0` 至少给 `8%` 圆头可见宽度，避免次数差距大时变成看不见的细线）。
   * **右侧数据标签**：`count > 0` 显示 `{{count}} 次 · {{sharePercent}}%`（其中 `sharePercent = Math.round((count / themeStatsTotal) * 100)`）；`count === 0` 显示柔和浅字 `还没试过`。

### 3. 核心交互流与窄屏表现
* **实时更新闭环**：
  * 完成一次真实休息（倒计时自然结束 / 点击「歇好了，继续工作」 / 后台切回超时补算）→ `restDays[today]++` 且 `themeStats[doneThemeId]++` → 休息完成页显示新苗/新树提示胶囊 → 打开「我的松林」即刻看到新苗破土或新树入林（网页端最新长出的一棵树带 `0.5s` `--ease-spring` 轻弹生长动效 `.is-newest`）。
  * **严格排除非完成态**：`预览休息提醒`（`previewMode === true`）、`手头忙 5 分钟后`（延后）、`跳过这次` **均不触发**种树与动作偏好累加。
* **轻点互动微彩蛋**：
  * 点击森林画布任意区域或已解锁的里程碑徽章，画布上方轻轻浮现松松气泡轻语（如点画布弹出对应阶段的随机林间短句，2.2 秒自动淡出；已解锁里程碑点击轻弹反馈），不跳转复杂二级页。
* **窄屏自适应规范（`320px ~ 430px` 手机竖屏 & 桌面窄窗）**：
  * **森林画布**：固定 `viewBox="0 0 600 240"`，容器使用 `width: 100%; aspect-ratio: 5 / 2;`（小程序端固定比例 `width: 100%; height: 268rpx;`，`<image mode="aspectFit" />` 配合同色渐变背景容器），**无论屏幕多窄均等比展示，绝不拉伸变形**。
  * **里程碑网格**：桌面/常规手机 `grid-template-columns: repeat(4, 1fr)`；超窄屏 `@media (max-width: 350px)` 自动降为 `repeat(2, 1fr)` 2×2 网格，防止字号挤压折行。
  * **偏好条形行**：采用三列弹性栅格 `grid-template-columns: 5.5em 1fr auto; align-items: center; gap: 10px;`，左侧动作名固定 `5.5em` 不换行（最长「做几个深蹲」5 个字刚好对齐），中间胶囊轨自适应伸缩，右侧次数占比右对齐 `font-variant-numeric: tabular-nums`。
  * **网页迷你胶囊态（`body.is-mini`）**：保持现有极简挂机原则，隐藏顶栏与底栏，不额外打扰。
* **清空记录联动**：
  * 在设置页点击「清空小记」→ 变为「再次点击确认清空」（3.5 秒内二次点击确认）→ **同时清空 `restDays = {}` 与 `themeStats = {}`**，松林回到「晨雾空地」，里程碑与偏好小报告同步重置，Toast 提示 `松林与小记已清空`。

---

## 五、数据契约（供 Codex 双端同源实现）

### 1. 本地存储结构（Storage Key 保持不变，无缝兼容 v2）
* 网页端 `localStorage` Key：`fangqingsong.v2`
* 小程序 `wx.setStorageSync` Key：`fangqingsong.mp.v2`

```json
{
  "settings": { "work": 25, "rest": 5, "...": "..." },
  "restDays": {
    "2026-12-28": 3,
    "2026-12-29": 4
  },
  "themeStats": {
    "stretch": 3,
    "water": 2,
    "far": 1,
    "shoulder": 1,
    "eye": 0,
    "walk": 0,
    "squat": 0
  },
  "themeIndex": 2,
  "runtime": { "...": "..." }
}
```

### 2. 数据归一化与埋点契约（防坑要点）
1. **读取兼容 `normalizeThemeStats(raw)`**：
   * 固定合法键集合：`VALID_THEME_IDS = ['stretch', 'water', 'far', 'shoulder', 'eye', 'walk', 'squat']`。
   * 若 `data.themeStats` 不存在或非对象，初始化为 `{}`；遍历 `VALID_THEME_IDS`，仅保留合法 id 并用 `clampInt(raw[id], 0, 999999, 0)` 清洗，忽略未知键。
2. **埋点精确时机（必须在 `swapTheme` 切走当前动作之前！）**：
   * **网页端 `application/app.js`（约第 1579–1604 行）`completeRest(silent = false)`**：
     ```js
     function completeRest(silent = false) {
       const doneTheme = currentTheme(); // 必须在 silent 分支的 swapTheme(false) 之前取！
       const key = todayKey();
       restDays[key] = (restDays[key] || 0) + 1;
       themeStats[doneTheme.id] = (themeStats[doneTheme.id] || 0) + 1;
       lastCompletedGroveSnap = computeGroveSnapshot(restDays); // 供完成页展示新树/新苗微提示
       // ...原有逻辑 + save() 持久化 themeStats
     }
     ```
   * **小程序端 `miniprogram/core/engine.js`（约第 232–253 行）`completeRest(silent)`**：
     ```js
     function completeRest(silent) {
       const done = currentTheme(); // 必须在 swapTheme() 之前取！
       const key = store.todayKey();
       engine.restDays[key] = (engine.restDays[key] || 0) + 1;
       engine.themeStats[done.id] = (engine.themeStats[done.id] || 0) + 1;
       engine.lastThemeDone = done;
       // ...原有逻辑 + save() 持久化 engine.themeStats
     }
     ```
3. **清空重置契约**：
   * 网页端 `#btn-clear-data` 二次确认时：`restDays = {}; themeStats = {}; save();`
   * 小程序端 `clearRecords()`：`engine.restDays = {}; engine.themeStats = {}; save(); emit('settings');`

### 3. 双端共享派生计算契约 `computeGroveViewModel(restDays, themeStats, themes)`
建议抽象为纯函数，双端输入输出结构完全一致：
* **输入**：`restDays`, `themeStats`, `THEMES`
* **输出**：
  * `totalRests`: `number`（`restDays` 所有天次数之和）
  * `treeCount`: `Math.floor(totalRests / 3)`
  * `sproutStep`: `totalRests % 3`（`0 | 1 | 2`）
  * `restsToNextTree`: `3 - (totalRests % 3)`（`1 | 2 | 3`）
  * `justGrewTree`: `totalRests > 0 && totalRests % 3 === 0`（用于休息完成页高亮庆祝）
  * `stage`: `{ id, name, badgeIcon, copy }`（对应第二章 6 大阶段表）
  * `visibleTrees`: `Array<{ slotIndex, x, y, scale, layer: 'far'|'mid'|'near', hasHat, hasFace, isNewest }>`（最多 12 棵，按固定黄金树位截取前 `Math.min(treeCount, 12)` 项）
  * `bonusCones`: `Math.min(6, Math.max(0, Math.floor((treeCount - 12) / 5)))`（超出 12 棵后的树下金松果彩蛋数）
  * `hasBunny`: `treeCount >= 10`（十松成林解锁林间小灰兔）
  * `milestones`: 4 项 `{ id, icon, title, targetText, unlocked: boolean }`
  * `preference`:
    * `mode`: `'empty'`（`totalRests === 0`） | `'legacy-wait'`（`totalRests > 0 && statsTotal === 0`） | `'active'`（`statsTotal > 0`）
    * `statsTotal`: `number`
    * `hasLegacyGap`: `totalRests > statsTotal && statsTotal > 0`
    * `topTheme`: `{ id, name, count, sharePercent, insightCopy } | null`
    * `items`: 按 `count` 降序（同分保原序）排列的 7 项 `{ id, name, count, sharePercent, barWidthPercent, isTop }`

---

## 六、双端落地文件改动清单（供 Codex 施工与测试）

### 1. 网页端（`application/`）
* **`application/index.html`**
  * `.top-tools` 新增 `#btn-grove`（简约松树 SVG 图标，`title="我的松林"`）。
  * `#sanctuary-complete` 内 `#complete-cones` 下方新增 `<p class="complete-grove-pill" id="complete-grove-pill"></p>`。
  * 新增独立弹层 `#overlay-grove`（含成长松林主卡、迁移过来的本周松林小记卡、放松动作偏好卡；**底部无署名**）。
  * `#overlay-settings` 标题改为「节奏与设置」，移除原松林小记区块，保留底部 `#btn-clear-data` 与作者「熊杰」署名。
* **`application/app.css`**
  * 新增 `.grove-modal-card`、`.forest-stage-box`（`aspect-ratio: 5 / 2`）、`.forest-progress-row`（3 格松果点）、`.milestone-grid`（4 列响应式网格）、`.pref-insight-box`、`.pref-bar-list` / `.pref-bar-fill` 及 `.complete-grove-pill` 样式，全部复用既有 CSS 变量与昼夜深色模式媒体查询。
* **`application/app.js`**
  * 新增 `themeStats` 状态、`normalizeThemeStats`、`load()/save()` 读写、`btnClearData` 同步清空。
  * `completeRest()` 顶部累加 `themeStats[doneTheme.id]`，`showRestComplete()` 渲染 `#complete-grove-pill`。
  * 新增 `computeGroveViewModel()`、`buildForestSVG(vm)`、`renderGroveModal()`，绑定 `#btn-grove` 与底部 `#btn-open-grove` 打开 `#overlay-grove`（支持 `Esc` 与点击遮罩关闭，纳入 `syncModalBodyLock()`）。

### 2. 微信小程序端（`miniprogram/`）
* **新增 `miniprogram/core/grove.js`**
  * 存放与网页端 1:1 同源的 `THEME_INSIGHTS`、`TREE_SLOTS`、`computeGroveViewModel()` 以及生成纯 SVG 1.1 Data URI 的 `buildForestSvgDataUri(vm)`（解决小程序无内联 `<svg>` 限制，保证矢量高清且窄屏等比不拉伸）。
* **`miniprogram/core/store.js` & `miniprogram/core/engine.js`**
  * `store.js` 新增 `normalizeThemeStats(raw)`。
  * `engine.js` 新增 `engine.themeStats = {}`，在 `load()`、`save()`、`completeRest()`、`clearRecords()` 中同步读写与清空，并导出 `groveViewModel()` 便捷方法。
* **`miniprogram/pages/index/index.wxml` & `index.js` & `index.wxss`**
  * 底部 `.pinecones` 文案同步携带松树棵数微提示；休息完成全屏态同步新增 `.complete-grove-pill`。
* **`miniprogram/pages/grove/grove.wxml` & `grove.js` & `grove.wxss`**
  * 升级为三卡结构：「成长松林主卡（含 `<image src="{{grove.forestSvg}}" mode="aspectFit" />` + 气泡轻语互动 + 3 格进度 + 4 里程碑）」+「本周松林小记卡（保留）」+「放松动作偏好卡（含空状态/老用户过渡态/7 动作胶囊条形图）」。底部不放署名。
* **`miniprogram/app.wxss`**
  * 补齐与网页版一致的 `--pine-leaf-1/2/3`、`--pine-trunk`、`--pine-ground` 变量定义及 `@media (prefers-color-scheme: dark)` 深色模式变量映射，确保双端昼夜视觉一致。
