# 放青松 2.2 ·「种树成林 + 放松偏好 + 小记搬家」落地与测试记录

> 设计来源：Antigravity IDE 产出 `docs/DESIGN_PROPOSAL.md`
> 开发执行与测试：Codex（本文件记录实现口径与验证结果）

## 一、双端同源架构

核心计算与画法只有**一份源文件**，双端字节一致：

| 文件 | 角色 |
| :-- | :-- |
| `application/grove-core.js` | 权威源（UMD：浏览器挂 `window.GroveCore`，Node 走 `module.exports`） |
| `miniprogram/core/grove-core.js` | 与上者**字节完全相同**的副本（`cmp` 校验，测试断言守住） |
| `miniprogram/core/grove.js` | 小程序薄适配层：注入 `THEMES`、输出 Data URI |

改动核心后必须 `cp application/grove-core.js miniprogram/core/grove-core.js`，
`tools/grove.test.mjs` 第一条断言就会拦住忘记同步的情况。

**画法同源关键决策**：SVG 内**不用 CSS 变量**，改用 `PALETTE` / `PALETTE_DARK` 实色常量。
原因：小程序 `<image src="data:image/svg+xml,...">` 是独立文档，读不到宿主 `var()`；
且网页 `--hill-far` 是半透明 rgba，叠加在天空渐变上会与小程序合成结果不同。
统一实色后双端画布**像素级差异 ≤ 0.022%**（仅抗锯齿）。
网页深色模式由 `matchMedia('(prefers-color-scheme: dark)')` 切 `PALETTE_DARK`，并监听系统切换实时重绘。

## 二、成长口径

按**累计完成休息次数**换算（不按工时，避免鼓励久坐）：

- `totalRests = sum(Object.values(restDays))` → 老用户历史数据无损继承
- `treeCount = floor(totalRests / 3)`；`sproutStep = totalRests % 3`；`restsToNextTree = 3 - sproutStep`
- 6 阶段：`empty`(0) / `sprout`(1~2) / `sapling`(1~4 棵) / `grove`(5~9) / `forest`(10~19) / `deep`(20+)
- 画布最多 12 棵（远 5 / 中 4 / 近 3），超出后每满 5 棵点缀 1 颗金松果（≤6），顶部数字如实显示
- 彩蛋：第 3 棵解锁小红帽；≥10 棵解锁林间小灰兔
- 4 里程碑：歇 1 次 / 1 棵 / 10 棵 / 20 棵，**永不枯萎、断签不清零**

新苗观察位分两档，避免与中景树重叠：`treeCount < 10` 走右下角 `SPROUT_SLOT_SPARSE`，
≥10 棵走中央前景 `SPROUT_SLOT`（此时中景已密，中央反而留白）。

## 三、动作偏好埋点

新增 `themeStats = { themeId: count }`，7 个合法 id：
`stretch / water / far / shoulder / eye / walk / squat`。

**埋点时机是硬约束**：必须在 `swapTheme()` 切走当前动作**之前**取 `currentTheme()`。
两端都已按此实现，测试用源码位置断言守住。

- 计入：倒计时自然结束、点「歇好了」、后台切回超时补算
- **不计入**：预览休息提醒、手头忙 5 分钟后、跳过这次
- `normalizeThemeStats` 清洗：仅保留合法 id，`clampInt(0, 999999)`，剔除未知键 / 负数 / NaN
- 清空小记：`restDays` 与 `themeStats` **双清**，Toast「松林与小记已清空」
- 三种边界态：`empty`（全新）/ `legacy-wait`（有历史无统计）/ `active`；
  `hasLegacyGap` 时附极淡小字「动作偏好自 2.2 版本起统计」
- 条形宽度以最高频为 100% 满轨，`count > 0` 至少给 8% 圆头可见宽

## 四、信息架构落地

- **网页**：新增独立弹层 `#overlay-grove`「我的松林」，三卡（成长松林 / 本周小记 / 放松偏好）；
  周小记从设置迁入；`#overlay-settings` 改名「节奏与设置」，保留清空按钮与唯一署名。
  双入口：顶栏 `#btn-grove`（在 mini 与 settings 之间）+ 底部 `#btn-open-grove`。
  Esc / 遮罩 / × 三种关闭，已纳入 `syncModalBodyLock()`。
- **小程序**：升级现有 `pages/grove` 松林 Tab 为同三卡，不加第 4 个 Tab；
  守护页底部文案带棵数、完成态加 `.complete-grove-pill`。
- **署名合规**：`作者：熊杰` 只在设置页出现，松林与守护页均无（测试断言校验全文只出现 1 次）。

## 五、窄屏不变形

- 双端画布统一 `aspect-ratio: 5 / 2` + SVG `preserveAspectRatio="xMidYMid meet"`
- 小程序 `<image mode="aspectFit">`，容器同比例
- 里程碑：常规 4 列，`max-width: 350px` 降 2×2
- 偏好行三列栅格 `5.5em 1fr auto`，右值 `tabular-nums`
- 窄屏周小记标题改纵向堆叠，避免「本周已放青松 N 次」折行
- 已实测 320 / 375 / 430px：画布等比、无横向溢出、里程碑文字不挤压

## 六、测试

```bash
node tools/run-all.mjs      # 全量 8 套件
```

| 套件 | 断言数 | 覆盖 |
| :-- | --: | :-- |
| `tools/grove.test.mjs` | 276 | 换算边界、阶段、里程碑、偏好算法、脏数据、SVG 1.1 合规、双端字节同源、埋点时机、署名、版本号 |
| `tools/mp-page.test.mjs` | 60 | wx/Page 桩件驱动真实 `grove.js`+`engine.js`：三态渲染、互动、埋点、跳过不计、后台补算、双清、WXML 绑定字段齐全 |
| `tools/mp-render.test.mjs` | 15 | Data URI 在真实渲染器解码 + `aspectFit` 等比 |
| `tools/ui.test.mjs` | 100 | Chrome 真实页面：入口/关闭/锁滚动、三态、条形比例、里程碑互动、窄屏 320~430、深色护眼、真实完成种树、预览不计、清空双清 |
| `tools/parity.test.mjs` | 14 | 7 个成长阶段下网页内联 SVG 与小程序 Data URI **逐像素比对** |
| `tools/backup.test.mjs` | 136 | 备份码往返无损、双端互解、坏码拒绝、合并只增不减、幂等、原型污染、365 天大数据、零上传合规、框高布局 |
| `tools/mp-backup.test.mjs` | 81 | wx/Page 桩件驱动真实 `settings.js`：导出/复制/导入、只增不减、幂等、坏码不写、微信折行码、`onHide` 复位、三机型框高、机型 API 缺失兜底、清空双清 |
| `tools/backup-ui.test.mjs` | 75 | Chrome 真实页面：导出/复制/导入/坏码报错、面板复位、320~375 窄屏不截半行、一年长码可滚、转屏重算、深色可读 |

合计 **757 项断言全部通过**。

依赖：`puppeteer-core` + 本机 Chrome。测试从 `/tmp/fqs-test/node_modules` 解析 puppeteer，
首次运行需 `cd /tmp/fqs-test && npm i puppeteer-core@23`。

**测试脚手架坑（已踩过）**：注入 localStorage 必须用 `evaluateOnNewDocument`，
不能「先 goto → setItem → reload」——页面 `beforeunload` 会用内存态回写覆盖种子数据。

截图产物在 `/tmp/fqs-shots/`。

## 七、小记搬家（导出 / 导入备份码）

换手机、换电脑时把松林与小记搬过去，**全程不联网、不登录、不上云**。
入口在设置页「小记搬家（换设备时用，不上传云端）」，双端 1:1。

### 码格式

```
FQS1-<base64url(JSON)>-<6 位校验码>
```

- JSON 形如 `{"v":1,"d":{"2026-12-29":6},"s":{"stretch":4,...}}`，只装次数，不装任何身份信息
- base64url 与 UTF-8 编解码**纯手写**：小程序没有 `btoa` / `atob`，不能依赖宿主 API
- 校验码 = djb2 变体 `hash.toString(36).slice(0,6).toUpperCase()`，防的是「复制漏了一截」，不是防篡改
- 一年 365 天数据实测 7419 字符，50 次解析 < 2000ms
- 容错：容忍首尾空白、中间换行（微信长按复制会折行）、小写 `fqs1-` 前缀

### 拒绝口径

`parseBackupCode` 失败返回 `{ ok:false, reason }`，6 种 reason 各有专属中文文案：
`empty` / `format` / `checksum` / `decode` / `version` / `blank`。
**坏码一律不写任何数据**，测试对每种坏码都断言 `restDays` / `themeStats` 总量不变。

### 合并策略：只增不减（关键安全约束）

`mergeRecords()` 对同一天、同一动作取 `Math.max(本机, 备份)`。

**为什么不做加法**：同一份备份可能被导入两次，加法会凭空翻倍；
取 max 天然幂等，且**导入永远不会让松林变矮**。UI 明写「你的松林只会更高，不会变矮」。

返回 `{ restDays, themeStats, addedDays, addedRests, addedActions }`，
据此给两种反馈：有增量报「补进 N 次休息，现在共 M 次 · K 棵松」，无增量报「这台设备的小记已是最新」。

`normalizeRestDays` 严格校验日期键 `/^\d{4}-\d{2}-\d{2}$/`，`clampInt(0,999999)`，
剔除 0 / 负数 / 非法键；已验证 `__proto__` 不会成为自有属性、全局原型未污染
（判自有属性必须用 `Object.prototype.hasOwnProperty.call()`，`'__proto__' in {}` 恒为 true）。

### 框高自适应：短码不截半行，长码封顶可滚

`backupCodeLayout(code, opts)` 是双端共用的纯函数，按等宽字宽 `fontSize * 0.6` 估行数：

- 短码（几天数据）整段展开，**不出现半行截断**
- 长码封顶 `min(6 行, 屏高 22%)`，框内滚动，并显示提示
  「备份码较长，可在框内上下滑动看全；点「复制备份码」会一次复制完整内容。」
- 网页 `resize` 时重算；小程序按 `wx.getWindowInfo()` 的机型宽高换算 rpx

### 零上传合规

测试用源码正则守住：核心与双端备份逻辑不得出现
`fetch(` / `XMLHttpRequest` / `sendBeacon` / `wx.request` / `wx.login` / `uploadFile` / `cloud.`。
复制只走 `navigator.clipboard`（失败回退 `execCommand`）与 `wx.setClipboardData`。
