# 捏捏乐 · 软乎乎解压屋｜交付记录

记录日期：2026-12-17（v1.0 首发记录）｜ 2026-12-17 补记 v1.1「脆皮捏捏」　｜　项目目录：`/Users/xudongchen/Desktop/GitHub项目-捏捏乐`

> **阅读顺序：** 第 0–5 节是 **v1.0** 的完整交付历史，原样保留；第 6–11 节是 **v1.1**（双模式 + 第六只角色「糖壳桃桃」）的交付记录与证据。

## 一句话状态

- **v1.0 已完成并公开。** 在线玩：[https://nieniele.xudongdedong.workers.dev/](https://nieniele.xudongdedong.workers.dev/)；源码：[https://github.com/xudongdedong1988/nieniele](https://github.com/xudongdedong1988/nieniele)。上一个项目「小满 · 数字华容道」原样保留并已归档，新旧两个项目各自有独立目录、Git 仓库、线上地址与本地存储键，彼此不混用。
- **v1.1「脆皮捏捏」已实现、已提交、已部署上线。** 两种模式（捏捏乐 / 脆皮捏捏）、第六只角色「糖壳桃桃」、独立的今日脆响统计、旧存档自动兼容；线上已是 v1.1，14 个线上文件与本地 `dist` 逐字节一致，匿名访客可切到脆皮模式敲碎一只并在刷新后保留。

---

# 第一部分 · v1.0 交付历史（原样保留）

## 0. 先回答：旧项目要不要归档

**要，但不要动原来的文件。** 检查后发现 `/Users/xudongchen/Desktop/GitHub项目` 是已经完成并上线的「小满 · 数字华容道」（`xiaoman-slide`，v1.0.0，公开仓库 + Cloudflare 线上站）。如果在这个目录里继续写捏捏乐，会把两套页面、构建脚本、测试、依赖与 Git 历史混在一起。所以本次做了三件事：

1. **旧项目原位保留**：`/Users/xudongchen/Desktop/GitHub项目` 没有移动、改名、覆盖或提交任何文件；`main` 与 `origin/main` 仍是 `5f9c6bd`，线上站继续使用原地址。
- **旧项目真正归档**：
   - 本地归档目录 `/Users/xudongchen/Desktop/GitHub项目-归档/`：`小满-数字华容道_v1.0.0/` 可浏览源码快照（45 个文件）、同内容 zip（4,583,819 字节，SHA-256 `e57c0bdc…1a5934`）、`README.md`（含归档 commit `5f9c6bd` 与 tag `v1.0.0 → 213857e` 的关系说明）、`SHA256SUMS.txt`（47 项全部通过）。
   - GitHub 仓库 `xudongdedong1988/xiaoman-slide` 已设为 **Archived（只读）**；发布页 <https://github.com/xudongdedong1988/xiaoman-slide/releases/tag/v1.0.0> 对应真正的 v1.0.0 提交 `213857e`，标签未移动。归档后再次访问旧线上站仍为 HTTP 200、10,147 字节，首页 SHA-256 `1416e3f0…147d6074`，与归档快照的 `dist/index.html` 一致。
- **新项目另起炉灶**：新建独立目录 `/Users/xudongchen/Desktop/GitHub项目-捏捏乐`、独立 `git init` 仓库、独立 GitHub 仓库 `nieniele`、独立 Worker `nieniele`、独立存储键 `nieniele.profile.v1`。没有复制任何华容道代码或文件。

| | 小满 · 数字华容道（旧） | 捏捏乐（新） |
| --- | --- | --- |
| 目录 | `~/Desktop/GitHub项目`（原位保留） | `~/Desktop/GitHub项目-捏捏乐` |
| GitHub | `xudongdedong1988/xiaoman-slide`（Archived 只读） | `xudongdedong1988/nieniele`（public） |
| 线上 | https://xiaoman-slide.xudongdedong.workers.dev | https://nieniele.xudongdedong.workers.dev |
| localStorage | `xiaoman-slide.v1` | `nieniele.profile.v1` |
| 本地归档 | `~/Desktop/GitHub项目-归档/` | 无需（本仓库自身即交付） |

> **时点说明（补记于 v1.1）：** 上面第 0 节记的是 v1.0 交付当时的快照。此后旧项目的状态已变：工作目录更名为 `~/Desktop/GitHub项目-华容道`，GitHub 仓库已解除只读归档、恢复公开正常运营（`gh` 实测 `isArchived=false`、`visibility=PUBLIC`、Issues 开启），旧线上站仍 HTTP 200、`~/Desktop/GitHub项目-归档/` 的 v1.0.0 快照仍在。核对结果见第 9 节验收表第 12 条。

## 1. 从一句话到一个「能捏的」东西

[PROJECT_BRIEF.md](../PROJECT_BRIEF.md) 记下了定位、用户、范围、不做什么与验收。核心决定：

- **不是闯关游戏**：没有倒计时、分数排行、失败与打卡压力；只有一个两分钟就能放空的「桌面小盒软糖」。
- **主角必须是「捏」这个动作**：按下 / 深捏 / 拖动 / 双指的真实指针输入驱动弹簧物理，松手回弹；不是循环播放一段挤压动画。
- **五只原创角色**：桃气包、糯糯团子、脆脆吐司、嘟嘟布丁、噗噗章鱼；全部手写内联 SVG，各自有主题色、四句台词和专属音高。美术约定见 [ART-CONTRACT.md](ART-CONTRACT.md)。
- **今日 30 下**：今日、累计、分角色次数、最爱、上次选择、音效偏好进同源 localStorage；过零点只重置今日。
- **零依赖**：原生 HTML / CSS / ES Modules / SVG / Web Audio；没有 npm 运行依赖、CDN、字体、统计或广告。

## 2. 做出了什么

| 能力 | 实现与用户看到的行为 |
| --- | --- |
| 五只捏捏 + 换装主题 | `src/squishies.js`：5 张 320 viewBox 内联 SVG，统一描边/果冻高光/腮红；`squad-btn` 切角色即换主题变量、舞台标签、台词、音效音高，并记住上次选择。缩略图用 data URL，避免同文档重复 SVG id。 |
| 真弹簧 | `src/squish-physics.js`：欠阻尼弹簧（刚度 220 / 200、阻尼 11.5），按 target 0 → 0.34–0.92（按住越久越深）→ 1.08（双指）驱动；松手约 0.7 秒内回位并带轻微过冲。拖拽另叠 translate + rotate，拖动超过阈值不会误点。`prefers-reduced-motion` 换成高阻尼、无位移旋转、小幅度形变。 |
| 输入 | Pointer Events（鼠标 / 触摸 / 多指），`setPointerCapture` + `touch-action:none`；键盘 Tab 聚焦舞台后按住空格或回车同样可捏，`repeat` 不重复计数；窗口失焦/切后台会清空手势。 |
| 计数规则 | 按下立即 +1；同一次按住满 0.8 秒「深捏」再 +1（共 +2）；一次手势只计一次。今日 30 下满格只触发一次庆祝，之后继续计数但不重复庆贺；满格后跨日自动清今日、保留累计。`aria-valuenow` 上限 30、`aria-valuetext` 报告真实次数。 |
| 反馈 | 挤压时眯眼、换「O」嘴型、腮红变深；松开回弹；四色主题粒子、+1 浮字、反应台词（`aria-live`）、连捏 ×N（停手约 1.3 秒消失）、满格庆祝 + 轻柔四音和弦 + toast。 |
| 声音 | `src/sound.js`：Web Audio 现场合成——按下的下行「啾」、松手的上弹「啵」、深捏更低沉、换角色提示音、满格和弦；每种角色不同基频与波形。首次用户手势才创建 AudioContext；静音偏好持久化。无音频文件。 |
| 本地档案 | `src/core.js` + `src/storage.js`：日期用本机日历；`normalizeProfile` 收容损坏 JSON、未知角色、负计数、缺字段；跨日逻辑在读写两侧都有；localStorage 抛错时不白屏、继续玩并提示本次不保存。 |
| 帮助与分享 | 原生 `<dialog>` 帮助（Esc、关闭按钮、底部主按钮、点击遮罩都可关；焦点归还）。分享文案含今日次数 / 当前角色 / 链接；手机支持时优先 `navigator.share`，否则 Clipboard API，失败再退回 `execCommand`，最后给含全文的只读文本框。 |
| 视觉与响应式 | 奶油纸底 + 可可字 + 五套情绪色；三栏桌面、一列平板/手机。1280×960 首屏无需滚动；390×844 首屏完整看到舞台；320×568 自动隐藏长导语保舞台；无横向溢出。原生 `<dialog>` 居中弹层带模糊 backdrop。 |
| 细节 | favicon、PWA manifest（可加主屏幕）、1200×630 OG 封面（`docs/og-card.html` → `public/og.png`）、构建注入 canonical / OG / 页脚真实仓库链接、无第三方请求；字体只用系统字体。 |

## 3. 怎么验的（不是只看 200）

全部在本机 macOS + Chrome 159.0.8154.108 上跑；证据在 `docs/evidence/` 与 `docs/screenshots/`。

| 检查 | 命令 | 结果 |
| --- | --- | --- |
| 单元测试 | `npm test` | **27 / 27 通过**。核心规则/日期/最爱/分享、存储容错与跨日、弹簧形变/回弹/双指/减少动态，以及五只 SVG 的契约与对比度。TAP 见 [unit-tests.tap](evidence/unit-tests.tap)。 |
| 静态检查 | `npm run check` | 通过：JS 语法、相对 import、页面 id 唯一且引用齐全、无外链脚本/样式/图片、CSS 括号平衡与断点、角色关键类名、核心规则/物理快跑。[check.txt](evidence/check.txt) |
| 真实 Chrome 验收 | `SITE_ROOT=dist npm run test:browser` | **21 组通过，0 个脚本/控制台错误**。Chrome 159；视口 1280×960 / 768×1024 / 390×844 / 320×568。见 [browser-proof.json](screenshots/browser-proof.json) 与 [browser-run.txt](evidence/browser-run.txt)。 |
| 线上逐文件校验 | `npm run test:deployment` | 12 个线上文件全部 HTTP 200，字节长度与 SHA-256 与本地 `dist` 逐一一致；根地址=本地首页（11,999 字节，`c6d4fd99…eb64908f`）；不存在路径 404。见 [deployment.json](evidence/deployment.json)。 |
| 匿名新访客 | `npm run test:anonymous` | 全新 Chrome 用户目录、真实公网地址、390×844 触摸：0 下起手 → 按住 +1 → 0.8 秒深捏变 2 → 松手回弹 → 刷新仍是 2；0 个脚本错误。截图 `docs/screenshots/live-mobile-anonymous.png`、`live-mobile-touched.png`；见 [anonymous.json](evidence/anonymous.json)。 |

### 真浏览器验收覆盖的路径（21 组）

- 桌面首页 1280×960：三栏布局、首屏无纵向滚动、0 下、五只角色、手势前 `AudioContext` 数量为 0。
- 按住 / 深捏 / 回弹：160ms 已压缩（`scaleX > 1.05, scaleY < 0.97`）、计数 +1；满 0.8 秒变 2；松手约 0.7 秒回原位；首个手势只创建一个 AudioContext，且有真实振荡器调用。
- 快速连点 3 次：每下 +1 且出现「连捏 ×3」，停手后消失。
- 拖动：一次按压只计一次，产生 translate/rotate，页面不滚动，松手归位。
- 键盘：空格按住 +1、按住 repeat 不重复、0.8 秒深捏 +1；回车 +1；松开回弹。
- 五只角色逐个切换：SVG、`--accent-deep` 主题色、舞台标签、选中态、存储、台词全部同步，计数不变。
- 音效开关：静音后不创建新音效振荡器；重开有提示音且按压恢复音效；关闭状态持久化。
- 实际 `navigate` 刷新：计数 11 → 11、角色、偏好都恢复；刷新后不提前创建 AudioContext。
- 真实 Tab 顺序：`skip-link → brand → sound-toggle → help-open → stage`；键盘焦点环可见；空格捏、下一站是选中角色按钮、方向键切角色且焦点跟随。
- 每日 30 下：29→30 满格提示 / 进度 100% / 一次性庆祝和 toast；31 下继续计数不重复庆祝；`aria-valuenow` 不超过 30。
- 跨日：改成昨日存档后载入 → 今日 0、累计保留、满格清除；再捏一下写回今天。
- 帮助 dialog：打开、Esc、再开、主按钮关、滚动锁每次释放。
- 分享：实际复制内容含「今日数字 / 当前角色 / 地址」；剪贴板拒绝 + `execCommand` 失败时打开全文兜底 dialog，Esc 可关。
- 390×844 真实触摸：首屏舞台完整；单指 +1；双指压缩更深（sq > 0.78）且只计一次基础按压；松手不额外计数。
- 390 下方：统计面板、5 个角色按钮、分享按钮都在屏宽内；点选糯糯团子换主题。
- 320×568：无横向溢出；顶栏/舞台/提示完整可见；自动隐藏长导语。
- 768×1024：单列居中，首屏完整看到舞台。
- `prefers-reduced-motion`：不呼吸、不生成粒子、无旋转/位移、形变幅度更小，但按压形变与计数仍工作。

（五只角色切换各计一组；触屏双指、移动端换装、匿名线上另有截图见下。）

### 截图

- 桌面首页：[desktop-home.png](screenshots/desktop-home.png)　按住：[desktop-squeeze.png](screenshots/desktop-squeeze.png)　深捏：[desktop-deep.png](screenshots/desktop-deep.png)　拖动：[desktop-drag.png](screenshots/desktop-drag.png)
- 五只角色：[mochi](screenshots/desktop-mochi.png) / [toast](screenshots/desktop-toast.png) / [pudding](screenshots/desktop-pudding.png) / [octopus](screenshots/desktop-octopus.png)（桃气包见首页）
- 满格庆祝：[desktop-full.png](screenshots/desktop-full.png)　帮助：[desktop-help.png](screenshots/desktop-help.png)　分享兜底：[desktop-share-fallback.png](screenshots/desktop-share-fallback.png)　减少动态：[desktop-reduced.png](screenshots/desktop-reduced.png)
- 手机 390×844：[首页](screenshots/mobile-390-home.png) / [按住](screenshots/mobile-390-squeeze.png) / [双指](screenshots/mobile-390-two-finger.png) / [下方面板](screenshots/mobile-390-dashboard.png) / [换糯糯团子](screenshots/mobile-390-mochi.png)
- 320×568：[mobile-320-home.png](screenshots/mobile-320-home.png)　768×1024：[tablet-768-home.png](screenshots/tablet-768-home.png)　OG 封面：[og-card.png](screenshots/og-card.png)

### 实现过程中真正修掉的问题

- **桃气包主题色对比不足**：美术稿 `accentDeep #BD3865` 在 `#FFF7EC` 上 5.05 合格，但日期胶囊、选中角色名、帮助步骤徽标会在 `soft #FFE1EA` 上用它，对比只有 4.39。请美术改为 `#B12F5C`（soft 5.02 / cream 5.76），糯糯团子同步调深为 `#A04369`，其余三只复核 ≥ 4.5。
- **鼠标点击后舞台出现一圈「焦点环」**：`pointerdown` 由脚本 `focus()` 后 Chrome 也会命中 `:focus-visible`。现给舞台加 `data-focus-via="pointer"` 抑制指针聚焦的焦点环，Tab 键按下时清除；键盘用户仍看到 3px 焦点环。
- **关闭帮助后滚动锁偶尔残留**：实测 Chrome 159 在「Esc 关 → 再开 → 点底部主按钮」时，原生 `form method=dialog` 有时不派发 `close` 事件，`no-scroll` 便留在 `<html>` 上。现自己接管 `cancel` 与 `submit`（`preventDefault` 后调用统一的 `closeDialog`），不再依赖隐式事件；三条关闭路径都被真实浏览器断言。这是自动化验收抓出来的真 bug。
- **中文导语把「啵叽」拆行 / 出现孤字**：`ch` 单位按拉丁数字宽度算，中文段落被压得太窄。改为 `em` 上限 + 「啵叽」不换行 + `text-wrap: balance`；平板、手机、桌面都改成两行自然排布。
- **验收脚本的误判**：拖动松手后 `dataset.squish` 已很接近 0，但拖动偏移尚未完全衰减，被误判「已静止」。现以计算的 DOMMatrix 判定（平移/旋转/缩放均接近归位）再断言，而不是放宽阈值。
- **无头 Chrome 的测试环境坑**：同一无头 Chrome 用原生 `<dialog>` 模态开关过之后，再发 `Input.dispatchTouchEvent` 会一直等不到 CDP 回执（应用本身正常，全新 Chrome 证实）。手机触摸验收改为在全新 Chrome 进程中跑；这样也更接近匿名首访。此条只记录在测试脚本注释里，不当成产品问题。
- **OG 图生成**：Chrome 命令行 `--screenshot` 对中文路径静默不写文件；改成先写 `/tmp` 再 `copyFile`。`spawnSync` 会卡住同进程静态服务器，改 `spawn` 异步等待。

## 4. 公开发布记录

- **新仓库（public）**：<https://github.com/xudongdedong1988/nieniele>（独立 `git init`；`main` 已推；homepage、description、topics `h5 / squishy / stress-relief / vanilla-js` 已设置；发布页 <https://github.com/xudongdedong1988/nieniele/releases/tag/v1.0.0>）。
- **线上**：<https://nieniele.xudongdedong.workers.dev/>，Cloudflare Workers 静态资源，Worker 名 `nieniele`，无后端；部署版本 ID `b7a23bfa-061e-4c70-b29b-741aeb1a9817`。`npm run deploy` = 构建 → `wrangler deploy` → 等线上首页与 `dist/index.html` 相同。
- **构建**：`dist/` 12 个文件（`index.html` + 11 资源），由 `scripts/build.mjs` 生成；已注入 canonical、OG/Twitter meta（分享封面 `public/og.png`）与页脚真实源码链接。
- **旧项目归档**：GitHub `xiaoman-slide` 已 Archived 只读；Release <https://github.com/xudongdedong1988/xiaoman-slide/releases/tag/v1.0.0> 指向 `213857e`；旧线上站不变（200，字节与快照一致）。本地归档在 `~/Desktop/GitHub项目-归档/`（README 已补记归档后状态，`SHA256SUMS.txt` 仍 47 项全通过）。
- **复现**：Node ≥ 22、本机 Chrome、已登录的 `wrangler` 与 `gh`。步骤见 README 的「本地运行、测试与上线」。无任何凭据被写入仓库或本记录。

## 5. 边界与还没做的事（v1.0 当时的状态）

- 这是 **H5 模拟的捏捏手感**，不是触觉反馈设备：没有真实物理回弹与压力感应；视觉弹簧、声音、粒子是它的替代。未加振动（iOS Safari 不支持，且易产生「手机在响」的误解）。
- 音效已验证「何时创建 AudioContext、静音时是否创建振荡器」，**没有用耳朵做主观音量/音色评估，也没有跨设备试听**；不同设备音量与音频输出会不同。
- 手机 / 平板验收是 Chrome 设备模拟 + 真实触摸事件（由 CDP 发送），**没有在实体 iPhone / Android 上测试**；Safari、Firefox 未做真机验证。代码只使用标准 API 并带 `webkit-` 回退，但不虚报跨浏览器通过。
- 没有账号、云同步、排行榜、埋点与统计，所以无法也不宣称有多少访客、完成率或留存。localStorage 按同源按浏览器隔离；清除站点数据会丢记录。
- 旧项目的 GitHub 仓库是只读归档，不再接收功能更新或 Issue；旧线上站仍在线。若未来要修旧项目，需要先解除归档（可逆）。
- 「今日最爱」并列时按五只的固定顺序取第一；跨日以访客设备本地时区零点为界。仅此规则已在帮助与测试中写明。

---

# 第二部分 · v1.1「脆皮捏捏」交付记录

> 对应设计：[DESIGN-v1.1.md](DESIGN-v1.1.md)　调研：[RESEARCH-crispy.md](RESEARCH-crispy.md)　美术约定：[ART-CONTRACT-crispy.md](ART-CONTRACT-crispy.md)
>
> 本部分的数值全部以 `src/crispy-rules.js` 与 `src/core.js` 的实际代码为准；凡是代码里读不出来的（例如 v1.1 的线上部署结果），一律写明「未从代码确认」；跨仓库与线上状态另用只读命令（`gh`、`curl`）核对，并在表里注明。

## 6. v1.1 做了什么

| 能力 | 代码落点 | 用户看到的行为 |
| --- | --- | --- |
| 双模式入口 | `index.html` 的 `#mode-soft` / `#mode-crispy`（`role="group"` 分段开关），`src/app.js` 的 `setMode()` | 舞台上方二选一：**捏捏乐** / **脆皮捏捏 NEW**；`aria-pressed` 标当前模式，切换后记住（`profile.mode`），刷新仍是上次那一个。 |
| 模式各自成套 | `src/app.js` 的 `MODE_COPY` / `applyModeCopy()` / `renderStats()` | 切到脆皮：眉题、标题（`咔嚓一下，` / `烦恼碎掉。`）、导语、贴纸（`CRUNCH!`）、主题色、角色栏、统计面板、分享文案一起换成脆皮版本；切回软模式原样恢复。切换本身**不增加任何计数**。 |
| 第六只角色「糖壳桃桃」 | `src/crispy.js`（`CRISPY_SQUISHIES`，id `sugar-peach`） | 焦糖金糖壳 + 糖晶 + 烤色，硬糖壳里裹着熟悉的软芯「桃气包」（`coreId: 'peach'`）。全手写内联 SVG，无外部素材。 |
| 脆壳生命周期 | `src/crispy-rules.js` + `src/app.js`（`beginPress()` / `frame()` / `shatterCrisp()` / `recoatCrisp()`） | 完整糖壳 → 1/2/3 级裂纹（从指下长出、不消失）→ 压力满 100「咔嚓」碎开、换回桃气包软芯、飞出壳片 → 软芯还能揉 → 点「再来一只 · 重新裹壳」重新开始。 |
| 独立脆响统计 | `src/core.js`（`addCrispBreak()`、`ensureToday()`）、`src/app.js`（`renderStats()`） | 脆皮模式面板是「今日脆响 N 只 / 糖壳口味 / 累计脆响」，进度条隐藏；软模式的「今日软乎乎 30 下」完全不受影响。 |
| 脆皮音效 | `src/sound.js`（`crispTick()` / `crispShatter()` / `crispWrap()`） | 按下与每升一级裂纹的一小口「咔」（越裂越亮）、碎裂时几粒高低不一的脆裂 + 一记低频闷响、重新裹壳时一层轻扫沙沙声。仍然零音频文件。 |
| 存档兼容 | `src/core.js`（`defaultProfile()` / `normalizeProfile()`）、`src/storage.js` | 存储键不变（`nieniele.profile.v1`），旧存档自动补齐 `mode` 与 `crispy`，软模式数据一个不动。 |

**角色总数：软 5 只（桃气包、糯糯团子、脆脆吐司、嘟嘟布丁、噗噗章鱼）+ 脆皮 1 只（糖壳桃桃）= 6 只。** 脆皮模式只有糖壳桃桃一种口味——「糖壳口味」统计目前恒为「焦糖糖壳」。

**这次真正改动的文件**（相对 v1.0）：`src/app.js`、`src/core.js`、`src/sound.js`、`src/storage.js`、`styles.css`、`index.html`、新增 `src/crispy.js` 与 `src/crispy-rules.js`、`tests/core.test.js`、`tests/browser.mjs`、新增 `tests/crispy.test.js`、`scripts/check.mjs`、`scripts/build.mjs`、`docs/og-card.html` 与 `public/og.png`（OG 封面重画）、`package.json`（版本 1.0.0 → 1.1.0）；新增文档 [DESIGN-v1.1.md](DESIGN-v1.1.md)、[RESEARCH-crispy.md](RESEARCH-crispy.md)、[ART-CONTRACT-crispy.md](ART-CONTRACT-crispy.md)。`docs/screenshots/` 下的截图由浏览器验收脚本重新生成（含新增的脆皮系列截图）。

## 7. 脆壳机制的真实数值

数值全部来自 `src/crispy-rules.js`（纯函数，无 DOM、无时间依赖）：

| 常量 | 值 | 含义 |
| --- | --- | --- |
| `CRISP_BREAK_AT` | `100` | 压力满 100 即碎裂 |
| `CRISP_TAP` | `20` | 每次按下立即加 20 压力 |
| `CRISP_HOLD_RATE` | `62` / 秒 | 按住时持续加压 |
| `CRISP_TWO_FINGER` | `1.8` | 双指按住时的加压倍率 |
| `CRISP_LEVELS` | `[25, 50, 75]` | 一 / 二 / 三级裂纹阈值 |
| `CRISP_MAX_LEVEL` | `3` | 裂纹层数上限 |

- **按住**：`20 + 62 × t = 100` → `t = 80 / 62 ≈ 1.29` 秒捏碎。键盘按住空格 / 回车同理（浏览器实测约 1.3 秒碎开）。加压按**真实经过时间**累加（每帧 dt 上限 0.25 秒），所以低帧率设备也不会「敲不碎」——单测用 20fps / 15fps 两种节奏验证过破壳时间仍在 1.3 秒左右。
- **连点**：每次按下 `+20`。纯 `+20` 口径下 **第 5 下**正好到 100；真实浏览器实测也是**第 5 下咔嚓**——因为按下到抬起之间的按住帧还会额外补一点压力，手工快敲时 4–5 下都可能敲碎。
- **双指**：按住时加压速度 `×1.8`（只影响同一个手势；`crispFramePressure(dt, pointers)` 里 `pointers >= 2` 才乘）。**双指 ×1.8 由单元测试覆盖，浏览器验收组只测了软模式的双指，脆皮双指没有单独的浏览器断言。**
- **裂纹**：压力跨过 25 / 50 / 75 时各生成一层 SVG 裂纹（主枝分别是 4 / 6 / 8 条，带分支与明暗双描边），已生成的裂纹不会消失；`pressure >= 100` 当帧立刻碎。碎裂后糖壳整只换掉，裂纹随之清零。
- **计数**：**只在真正碎开的那一下计 1 只**——`crispy.daily.count += 1`、`crispy.total += 1`、`crispy.byCharacter['sugar-peach'] += 1`。按下、按住、出现裂纹本身都不加脆响；软模式的今日 / 累计 / 角色次数也一点不动。
- **碎后**：换成桃气包软芯（`coreId`），软芯能继续按压、有弹簧形变与桃气包的台词，但**既不加脆响，也不计软模式的次数**；此时 `stage` 的 `aria-label` 改成「糖壳已碎，可以按住揉桃气包软芯；点「再来一只」重新裹壳」。
- **重新裹壳**：压力、裂纹、碎裂态、壳渣清零，换回完整糖壳，脆响计数不变（`resetCrispState()` + 重新渲染 SVG）。
- **刷新页面**：给一只**完好的新脆皮**——脆壳状态（压力 / 裂纹 / 壳渣 / 碎裂态）**不写入存储**，持久化的只有计数、模式与偏好。
- **跨日**：`crispy.daily` 跟随 `ensureToday()` 归零，`crispy.total` 保留。
- **减少动态效果**：不震屏、不生成粒子，壳片静态显示，裂纹直接出现；按键、计数、读屏文案仍工作。

## 8. 数据模型与向后兼容

存储键**不变**：`nieniele.profile.v1`（`src/core.js` 的 `STORAGE_KEY`）。`defaultProfile()` / `normalizeProfile()` 增加两个字段，旧存档由 `normalizeProfile()` 自动补齐默认值：

```json
{
  "version": 1,
  "daily": { "date": "2026-12-17", "count": 0 },
  "total": 0,
  "byCharacter": {},
  "sound": true,
  "character": "peach",
  "mode": "soft",
  "crispy": {
    "daily": { "date": "2026-12-17", "count": 0 },
    "total": 0,
    "byCharacter": {}
  }
}
```

- `mode` 只能是 `soft` / `crispy`；其它值（含缺失、`null`、任意字符串）一律回退 `soft`。
- `crispy` 用与软模式同样的容错：坏 JSON、非对象、负数、未知脆皮角色、错误日期全部被清洗；`crispy.daily.count` 不允许大于 `crispy.total`。
- 旧存档（没有 `mode` / `crispy`）**不需要迁移脚本**：`normalizeProfile()` 直接给出 `mode: 'soft'` + 全 0 的 `crispy`，软模式的今日 / 累计 / 分角色次数 / 最爱 / 上次选择 / 音效偏好一个不动。
- `ensureToday()` 同时处理 `daily` 与 `crispy.daily`：跨日只清各自的「今日」，累计永远保留。
- 分享文案按模式分支（`buildShareText()`）：软模式延续原句；脆皮模式在「今天捏碎了几只」与「0 只也能分享」两套话术之间切换，都带链接。
- 单测覆盖（`tests/core.test.js` 里 21 条，其中 9 条是 v1.1 专属）：v1.1 迁移 2 条、脆皮跨日 3 条、脆皮计数 1 条、脆皮分享 1 条、日期非法与结构损坏兜底 2 条（见 [unit-tests.tap](evidence/unit-tests.tap)）。

## 9. 怎么验的（v1.1 真实命令输出）

环境：本机 macOS + Node **v22.17.1**（`package.json` 要求 `node >= 22`）+ Chrome **159.0.8154.108**（无头，CDP 直连）。三个证据文件都是本机命令的真实输出，未经手写。

| 检查 | 命令 | 本次真实结果 | 证据 |
| --- | --- | --- | --- |
| 单元测试 | `npm test` | **47 / 47 通过**（0 失败 / 0 跳过）。按文件分：核心规则与存档 21 条（含 v1.1 迁移 / 脆皮计数 / 脆皮跨日 / 脆皮分享 / 非法日期兜底 9 条）、脆壳规则与糖壳桃桃 11 条（含 NaN 防护与低帧率破壳）、五只软角色 4 条、物理 6 条、存储 5 条。 | [unit-tests.tap](evidence/unit-tests.tap) |
| 静态检查 | `npm run check` | **通过**：「语法、相对引用、页面元素、角色契约、无外部运行依赖、核心规则与物理、响应式样式」。 | [check.txt](evidence/check.txt) |
| 真实 Chrome 验收 | `SITE_ROOT=dist npm run test:browser` | **30 组通过，0 个脚本/控制台错误**（本次直接测构建产物 `dist/`）。视口 1280×960 / 768×1024 / 390×844 / 320×568；截图与 `browser-proof.json` 由脚本重新生成。 | [browser-run.txt](evidence/browser-run.txt) · [browser-proof.json](screenshots/browser-proof.json) |
| 线上逐文件校验 | `npm run test:deployment` | **14 个线上文件全部 HTTP 200，且 SHA-256 与本地 `dist` 逐一一致**；根地址 = 本地首页（14,222 字节）；不存在路径 404。 | [deployment.json](evidence/deployment.json) |
| 匿名新访客 | `npm run test:anonymous` | **5 项通过，0 脚本错误**：全新 Chrome 用户目录 + 真实公网地址 + 390×844 触摸。软模式按下 +1 / 深捏 +1 → 刷新保留；切到脆皮模式连点敲碎一只 → 今日脆响 +1 且软计数不受影响 → 刷新后两套计数都保留。 | [anonymous.json](evidence/anonymous.json) |

30 组 = v1.0 的 21 组全部回归通过 + 脆皮模式新增 9 组（模式切换、脆壳连点、碎后软芯与再来一只、按住与键盘、刷新保持、切回捏捏乐、390 脆皮手机视图、320 脆皮窄屏、减少动态效果 · 脆皮）。每一组的完整逐行输出见 [browser-run.txt](evidence/browser-run.txt)。

v1.1 的截图：`desktop-crispy-home` / `crack1` / `crack3` / `broken` / `core` / `hold` / `hold-broken` / `recoat` / `reload` / `keyboard`、`mobile-390-crispy`、`desktop-reduced-crispy`（均在 `docs/screenshots/`）。

本次浏览器验收直接跑在**构建产物**上：先 `npm run build` 生成 `dist/`（`index.html` + 13 个资源，含 `src/crispy.js` 与 `src/crispy-rules.js`），再 `SITE_ROOT=dist npm run test:browser`；`docs/screenshots/browser-proof.json` 里记录的 `siteRoot` 即 `dist`、`checks` 30 条、`errors` 0 条。

### 验收逐条对照（`docs/DESIGN-v1.1.md` 的 12 条）

| # | 验收点 | 支撑证据 | 结论 |
| --- | --- | --- | --- |
| 1 | 初始默认软模式，五只角色与旧行为不变；`捏捏乐` `aria-pressed=true` | browser-run「桌面首页 1280×960」（初始 0 下、5 只角色）；browser-run「脆皮捏捏模式切换」（断言 `modeSoftPressed=false` / `modeCrispyPressed=true`）；unit-tests「默认档案：软 / 脆皮双模式各自归零、默认软模式与桃气包」 | ✅ 通过 |
| 2 | 切到脆皮：标题 / 导语 / 主题色 / 舞台标签 / 统计面板 / 角色栏 / 分享文案全切；切换不加计数 | browser-run「脆皮捏捏模式切换」（`今日脆响` 0、`进度条隐藏`、`squadCount=1`、`--accent-deep=#8a4a12`、软计数前后相等、`stored.mode=crispy`） | ✅ 通过 |
| 3 | 按住：压力过 25 / 50 / 75 依次出现 1 / 2 / 3 级裂纹；约 1.3 秒内裂开；今日脆响 0→1；咔嚓 + 软芯桃气包 + 壳渣 + 「再来一只」 | browser-run「脆皮捏捏的脆壳」（连点逐级 0→1→2→3 级裂纹，第 5 下咔嚓，换软芯、飞出碎片、+1 只、软计数不动）；browser-run「脆皮按住与键盘」（按住约 1.3 秒碎成第 2 只）；unit-tests「按住不放：约 1.29 秒碎（20 + 62/s）；跨等级返回新增等级」「低帧率下按住仍按真实时间碎（20fps / 15fps 不应显著变慢）」 | ✅ 通过 |
| 4 | 碎后继续按软芯：有弹簧形变，但脆响不再增加；软模式计数不变 | browser-run「碎后软芯与再来一只」（软芯 `sq > 0.12`、形变 `a > 1.03 && d < 0.98`、计数仍为 1） | ✅ 通过 |
| 5 | 点「再来一只」：完整糖壳回来，裂纹 / 壳渣 / 碎裂态清除，计数不变，再按又能碎 | browser-run「碎后软芯与再来一只」（重裹后 `core=false`、裂纹 0、壳渣 0、计数仍 1）+ 后续「脆皮按住与键盘」（重裹后按住碎成第 2 只） | ✅ 通过 |
| 6 | 连点 4–5 下能碎；每次 +20 由单测覆盖；双指加快；键盘空格 / 回车按住也能碎 | unit-tests「一次按下 +20；连续 5 下敲碎（前 4 下不碎），经过三级裂纹」「双指加压更快；crispFramePressure 对异常 dt 钳制」；browser-run「脆皮捏捏的脆壳」「脆皮按住与键盘」（空格按住碎成第 3 只） | ✅ 通过（**双指 ×1.8 只有单测覆盖，浏览器没有脆皮双指断言**） |
| 7 | 刷新后：模式仍是脆皮、今日脆响与累计仍在、糖壳是完好的新一只；切回软模式五只与软计数保留 | browser-run「脆皮刷新保持」（刷新记住脆皮模式与 3 只脆响、糖壳回新的一只、软计数与上次软角色保留）+「切回捏捏乐」（五只、主题、统计、上次角色原样回来，软 / 脆互不混） | ✅ 通过 |
| 8 | 跨日：脆皮今日归零、累计保留；软计数同样规则 | unit-tests「脆皮每日跨日：crispy.daily 归零、crispy.total 保留，软模式不受影响」「ensureToday 同时清零两种模式的今日，不碰累计」「addCrispBreak 跨日自动把脆皮今日清零，累计继续」 | ✅ 规则由单测覆盖（**浏览器的跨日组只验证软模式，没有脆皮跨日的浏览器断言**） |
| 9 | 减少动态效果：脆皮仍可捏碎、计数正确，但无粒子 / 动画震动；有替代文本 | browser-run「prefers-reduced-motion · 脆皮」（糖壳仍能按到咔嚓、脆响 +1、无粒子、无震屏、壳片静态、0 脚本错误） | ✅ 通过 |
| 10 | 既有软模式 21 组回归全过；无横向溢出（1280×960 / 768×1024 / 390×844 / 320×568）；0 个脚本错误 | browser-run.txt 全量 30 组含原 21 组；unit-tests.tap 47 条全过；check.txt 通过 | ✅ 通过 |
| 11 | 线上：resize 后仍是同一个 Worker 地址，dist 文件哈希一致，匿名访客可切到脆皮捏碎一只并刷新保留 | **已上线**：`npm run deploy` 已把 v1.1 部署到 `https://nieniele.xudongdedong.workers.dev`（Worker 版本 `0dedcd1f`）；`npm run test:deployment` 逐文件校验 **14 个线上文件全部 HTTP 200 且 SHA-256 与本地 `dist` 一致**（含 `src/crispy.js`、`src/crispy-rules.js`），不存在路径 404；`npm run test:anonymous` 用全新 Chrome 用户目录访问线上站，**5 项检查通过、0 脚本错误**：软模式触摸 +1 / 深捏 +1 → 刷新保留；再切到脆皮模式连点敲碎一只 → **今日脆响 +1 且软模式的 2 下不受影响** → 刷新后仍在脆皮模式、两套计数都保留。证据见 [deployment.json](evidence/deployment.json) 与 [anonymous.json](evidence/anonymous.json) | ✅ 通过 |
| 12 | 华容道仓库 `isArchived=false`、Issues / PR 可用；旧目录改名后本地 git / worktree / 旧线上站正常，两项目不同目录、都公开 | 本机只读核对：`gh repo view xudongdedong1988/xiaoman-slide` → `isArchived=false`、`visibility=PUBLIC`、`hasIssuesEnabled=true`；旧线上站 HTTP 200 / 10,147 字节（与 v1.0 记录一致）；旧仓库本地 HEAD `2c6d5ec`、tag `v1.0.0` 在位，工作目录已更名为 `~/Desktop/GitHub项目-华容道`，归档快照仍在 `~/Desktop/GitHub项目-归档/`；本仓库远端为 `https://github.com/xudongdedong1988/nieniele.git`，两个目录、仓库、线上地址、存储键互不混用 | ✅ 已核对 |

## 10. 已知边界与明确不做的事（v1.1）

- **脆壳状态不持久化**：压力、裂纹、壳渣、碎裂态都不写进 localStorage，刷新页面必得一只完好的新脆皮。这是有意为之（脆皮是「一次性」的），但也意味着**断点续敲不存在**。
- **脆皮只有一种口味**：只有糖壳桃桃一只脆皮角色，「糖壳口味」统计恒为「焦糖糖壳」；没有第二种壳、没有壳的厚度 / 硬度差异。
- **脆皮不参与软模式的 30 下目标**：碎裂与揉软芯都不计入软模式的今日 / 累计 / 分角色次数；反过来软模式也完全不影响脆响。
- **浏览器组没有覆盖的两件事**：脆皮双指的浏览器断言、脆皮模式的跨日浏览器断言（这两项目前只有单元测试覆盖）。真实浏览器里是否完全等价，本记录不替它打包票。
- **音效仍只做了程序性验证**：已验证「何时创建 AudioContext、静音时是否创建振荡器」，**没有用耳朵做主观音量 / 音色评估，也没有跨设备试听**；脆皮的三种音效（按下的「咔」、碎裂的脆裂 + 低频闷响、裹壳的沙沙）同样如此。
- **仍不是触觉反馈设备**：没有真实物理回弹与压力感应；视觉弹簧、合成音、粒子是它的替代。未加振动。
- **没有实体机与跨浏览器验证**：手机 / 平板验收是 Chrome 设备模拟 + CDP 真实触摸事件，**没有在实体 iPhone / Android 上测试**；Safari、Firefox 未做真机验证。
- **没有账号、云同步、排行榜、埋点与统计**，因此无法宣称访客数、完成率或留存；清除站点数据会丢记录。
- **明确不做**（与设计一致）：3D / WebGL、爆浆液体、食材浪费与「吃掉」、一次性付费、外部项目美术 / 声音 / 代码的复制、治疗焦虑之类的医疗宣称、任何统计脚本；也不做提示音轰炸与强制分享。

## 11. v1.1 过程中真正修掉的缺陷

- **构建产物漏模块（部署阻断级）**：v1.1 早期版本的构建清单漏了 `src/crispy.js` 与 `src/crispy-rules.js`——页面 import 这两个模块，构建本身不报错，但**直接部署上线会白屏**（问题只在浏览器里出现）。已修：两个模块进入 `scripts/build.mjs` 的运行时资源清单；构建末尾新增**「dist 内模块 import 完整性」断言**——`dist/` 里任何一个 JS 模块的相对 import 找不到对应文件就直接构建失败，防止回归。本次验收就是跑在构建产物上（`SITE_ROOT=dist npm run test:browser`，30 组全过），等于把要发布的那份产物又验了一遍。
- **低帧率下糖壳「敲不碎」**：脆壳加压原本按被物理步长钳到 0.04 秒的 dt 累加，20fps 设备要 1.65 秒、15fps 要 2.2 秒才碎，和「按住约 1.29 秒」对不上。现改为按**真实经过时间**加压（每帧 dt 上限 0.25 秒），4fps 以上都是约 1.29 秒碎；新增两条单测（异常数值不产生 NaN 压力、低帧率下的破壳时间）。
- **裂纹原点算偏**：糖壳裂纹原本按 `getBoundingClientRect()` 换算成 SVG 坐标，而这个矩形带着按压时的 scale / rotate 变换，裂纹会随形变偏离指下。改用未变换的 `offsetWidth / offsetHeight` 与元素布局位置换算，裂纹真正长在按压点。
- **裂纹时响了两声**：原先「按下的小咔」与「跨级时的脆响」会连着响两次；现在跨级只响一下，没跨级才响按下的那一声。

## 12. v1.1 复现步骤

```sh
cd /Users/xudongchen/Desktop/GitHub项目-捏捏乐
npm test                 # 47 个单元测试（TAP）
npm run check            # 静态检查
npm run build            # 先构建（构建里有 dist 模块完整性断言）
SITE_ROOT=dist npm run test:browser   # 真实 Chrome：30 组检查 + 截图（会重写 docs/screenshots/ 与 browser-proof.json）
npm run deploy           # build → wrangler deploy → 等线上首页与 dist 一致
npm run test:deployment  # 逐文件比较线上与 dist 的 SHA-256
npm run test:anonymous   # 全新用户目录访问线上站：软 + 脆两种模式
npm run push             # 推送 main
```

需要 Node ≥ 22、本机 Chrome、已登录的 `wrangler` 与 `gh`。无第三方运行依赖，无需 `npm install`。

> 推送请用 `npm run push` 而不是 `git push`：Apple Git 2.50.1 在 HTTP/2 下，`POST /git-receive-pack` 不会带上前一次 GET 认证过的 Authorization 头，GitHub 会回 401（`RPC failed; HTTP 401`）。`scripts/git-push.sh` 在 push 时显式挂上认证头，让每个请求都带上凭据。

---

# 第三部分 · 2026-12-23 P0 增补（震动 + 今日脆响分享卡）

以上 v1.1 记录原样保留。本轮按东哥确认的 P0 只做两件：**补上真正的震动反馈**和**「今日脆响」分享图片卡**；不改计数规则、不改存档结构，也不动已经有的连击 / 粒子 / 裂纹音阶。

## 13. 这次做了什么

- **震动反馈**（`src/haptics.js`）：特性检测 `navigator.vibrate`；裂纹每升一级轻震 12ms；「咔嚓」碎开时三拍 26 / 28 / 46ms。跟随现有音效开关（静音不震）；不支持的浏览器（如 iOS Safari）静默跳过。调用点在 `beginPress`、`frame`、`shatterCrisp`。
- **今日脆响分享卡**（`src/share-card.js`）：脆皮模式点分享 → 本地 Canvas 2D 画 1080×1350（4:5）PNG → 分享对话框先预览。内容：今日脆响只数、日期、糖壳桃桃、网址。0 只如实写 0 只。能力允许时主按钮是「分享这张卡片」（`navigator.share({ files })`）；否则「下载分享卡」。也可长按图片保存或复制分享文案。无第三方库、无外部请求。
- **修复的坑**：无头 Chrome 在该对话框「Esc 关过 → 再开 → 再 Esc」时偶发不派发 `close` 事件。图片 blob URL 的释放在 `closeDialog()` 里同步做，`close` 监听只作兜底，避免泄漏。

## 14. 怎么验的

- `npm test`：**53 个单元测试全过**（+6：haptics 3 组、share-card 文案 3 组）。
- `npm run check`：通过。
- `SITE_ROOT=dist npm run test:browser`：**34 组真实 Chrome 检查全过，0 个脚本 / 控制台错误**。新增：0 只分享卡不编成绩、下载文件名带日期与数量、3 只卡读数正确、系统文件分享收到 1 张 PNG 与分享文案、手机 390 宽完整可见、音效关闭不震、打开后 tick（12ms）→ break（[26,28,46]）三拍。
- `npm run deploy`：已部署 `https://nieniele.xudongdedong.workers.dev`，Worker 版本 `dab082ba-d5c7-4223-99ff-cad096b53968`。
- `npm run test:deployment`：**16 个线上文件全部 HTTP 200，SHA-256 与 dist 一致**（含 `src/haptics.js`、`src/share-card.js`），不存在路径 404。
- `npm run test:anonymous`：全新 Chrome 用户目录访问线上站，5 项通过（软模式触摸 / 深捏、刷新保留、脆皮敲碎一只、脆皮刷新保留）。
- 截图：`docs/screenshots/desktop-share-card-zero.png`、`desktop-share-card.png`、`mobile-390-share-card.png`、`desktop-crispy-haptic.png`。

## 15. 边界

- 震动只在支持 `navigator.vibrate` 的浏览器生效（如 Android Chrome）；iOS Safari 没有该 API，静默跳过。**未在实体 Android / iPhone 上验证实际震感**。
- 微信内置浏览器通常不支持 Web Share；此时走「预览 + 长按保存 / 下载 PNG」。**真机微信转发流程尚未实测**。
- 分享卡没有二维码，只有网址文字；没有排行榜、没有分享次数统计。

---

# 第四部分 · 2026-12-26「脆皮捏捏」审查与二轮体验迭代（本地工作树，未推送/未部署）

> 完整审查、候选横评、G1–G11 验收、CSV 对比与性能基准见 [docs/OPTIMIZATION-crispy.md](OPTIMIZATION-crispy.md)。本轮基线为 `045a902`，未改压力规则（+20 / 62 每秒 / 25-50-75 / 100 碎）、未改存档 key 与数据结构、未改软模式规则、未改脆皮角色数量（仍 1 只 `sugar-peach`）。**未执行 `git commit / git push / npm run deploy`，线上仍是上一版。**

## 16. 改了什么（真实落点）

| 能力 | 代码落点 | 用户看到的行为 |
| --- | --- | --- |
| 裂纹渲染修复 | `src/crispy-fx.js`（新，36,927 B）、`src/app.js`、`styles.css` | 实心收尖裂纹 ribbon（无 `stroke-dasharray/pathLength`），子组 `scale/opacity` 生长；桃形 `clip-path` 裁剪；插槽位于糖晶与脸部之前，不压眼嘴；1→3 级像素级亮度下降实测 938 → 3082 → 4801。 |
| 精确触点 | `src/app.js` `crispOriginFromPoint`、`src/crispy-fx.js` `clampPointToBody` | `svg.createSVGPoint()` + `getScreenCTM().inverse()` 还原含按压形变的 SVG 坐标，再收拢进桃形；5 个非中心触点最大误差 0.00 SVG 单位。 |
| 糖壳材质 | `src/crispy.js`（15,140 B） | 玻璃感双窗格锐利高光、底部焦糖果冻透光带、内壳壁亮边、14 颗糖泡、多面体冰糖簇 + 釉面投影；新增吃力嘴型 `sq-mouth--strain`、糖汗 `strain-drop`、压陷渐变 `sugar-peach-dimple-grad`、裂纹插槽 `data-fissure-slot`；主题色/对比度/台词/契约不变。 |
| 壳压条与表情 | `index.html`、`src/app.js` `syncCrispGauge`、`styles.css` | `#hint` 内嵌 `role="progressbar"` 壳压条（25/50/75 刻度 + 百分比 + `aria-valuenow/valuetext`，不撑高布局）；压力 ≥18% 即半眯眼+波浪嘴+糖汗，>32% 临碎高频微颤（独立 `translate/rotate`）；副贴纸状态机 `Q 弹 → 薄脆壳 → 咔咔裂 → 快碎啦 → 软芯!`。 |
| 碎裂表现 | `src/app.js` `spawnCrispShards`/`shardMarkup`、`src/crispy-fx.js` 弹道 | 16 片 SVG 多面体糖壳片（外釉、浅金内壁断面、釉面高光、糖泡），按阻力+重力弹道只动画 `transform/opacity`，`left/top` 固定在最终落点；壳渣层在地面影子之上、软芯之后；减少动态恒 4 片静态。 |
| 残壳与下半场 | `src/app.js` `mountCoreRemnants`/`renderCoreDents`/`detachRemnantsNear`、`src/crispy-fx.js` 凹痕场 | 碎后软芯边缘附着 8–10 片带壳壁断面的焦糖残壳；按/拖软芯在皮表锚点留下永久塑性凹痕（保体积鼓起 + 局部阻尼摆动，松手回弹两下后稳定）、同步更新 3 条桃形路径/残壳/折痕/脸部微位移；每次按压或持续揉捏震落附近残壳；R/r 键重裹。 |
| 音效重做 | `src/sound.js`（13,396 B） | `tone/texture` 增加 `attack`/`pan`（软模式默认 14/18ms 不变）；脆壳瞬态起音 0.9–2.5ms + 非谐波泛音；`crispTick` 去松手二次小咔；新增 `crispMicro`（按住 88–240ms 自适应微裂）、`crispFlake`、`coreRub`；`crispShatter` 同步排程 3 频爆点 + 8 粒撕裂级联 + 低频闷弹 + 8 声落地泛音（0.48–0.91s）；噪声随机片段起点；`StereoPanner` 特性检测回退；静音零节点。 |
| 分享卡 | `src/share-card.js`（13,136 B） | 有脆响时左肩画裂纹（过滤脸部包围盒不盖眼嘴）、`CRUNCH!` 斜贴纸、6 片地面焦糖壳渣；`buildShareCardModel` 字段与文件名不变。 |
| 窄屏/无障碍 | `src/app.js`、`styles.css`、`index.html` | 去掉模式切换冗余 toast；移动端 toast 改顶部不压 hint/重裹；帮助文案补壳压条与 R 键；减少动态下裂纹静态、无应力环/糖粒。 |
| 测试与工程 | `tests/crispy-fx.test.js`（新 8 组）、`tests/sound.test.js`（新 5 组）、`tests/browser.mjs`、`scripts/build.mjs`、`scripts/check.mjs` | 单测 53→66；浏览器 34→39 组（补脆皮双指真实触摸、脆皮跨日、CTM、像素可见性、残壳、凹痕、R 键）；`browser.mjs` 增加 `CHROME_NO_SANDBOX=1` 显式开关；`dist` 构建清单加入 `src/crispy-fx.js`。 |

## 17. 本轮验证发现并修掉的真实问题

- **按住裂纹不可见的更深根因**：原 `pathLength=1` + CSS `stroke-dasharray:1` 会把虚线刻度缩放成 1px，且按住期间每帧改 `.squishy` 的 `transform` 会吞掉 `stroke-dashoffset` 主线程重绘（松手停更后 5 条圆头细棍才出现）。改为实心收尖多边形 + 子组 `transform/opacity` 生长，不再依赖 dash。
- **残壳插入层级错误**：`.sq-face` 父节点是 SVG 内层主 `<g>` 而非 `<svg>`，`svg.insertBefore` 抛 `NotFoundError`；改 `face.parentNode.insertBefore`，残壳组显式 `stroke="none"` 防止继承 5.5px 深棕描边。
- **凹痕模型衰减过强**：按内部点做高斯时轮廓只缩 4.3 SVG 单位；改为投影到最近皮表锚点的凹陷场后实测最大内缩 22.7 SVG 单位，且稳定路径与零摆动平衡路径逐字节一致。
- **残壳跨桃顶凹口自交**：包含轮廓索引 0（桃顶深凹口 `(160,96)`）的残壳簇会桥接出深色小环；跳过含索引 0 的簇，500 组种子片数 8–10 片仍达标。
- **壳片弹道两处错误**：原水平总行程约 55% 舞台宽，抽样 25%–37.5% 碎片撞到 11%/89% 夹紧边界；竖直角度又抵消水平速度，0.1s 最小位移仅 4.3px。改为径向保底 84%/s + 水平阻尼 6.4–7.6/s + 高重力 690–760，大壳片外抛、小糖渣落正下方；30 种子复测 0% 撞边、0.1s 大壳片位移 ≥29.6px、全部弹跳 2 次。
- **三级圆孔崩口像爪印**：改为 2 级 1 道、3 级 2 道两端尖的狭长撕裂口（长宽比 ≥3.2、中心错开 ≥18 单位），并降低发丝密度与主缝宽度。

## 18. 最终验证（2026-12-26 14:10–14:12，Asia/Shanghai）

环境：macOS · Node v22.23.4 · Google Chrome 159.0.8154.113 无头（`CHROME_NO_SANDBOX=1`，`--disable-gpu` 软件光栅）。

| 检查 | 命令 | 结果 | 证据 |
| --- | --- | --- | --- |
| 单元测试 | `node --test --test-reporter=tap tests/*.test.js` | **66 / 66 通过**，0 失败，436.67 ms | [evidence/unit-tests.tap](evidence/unit-tests.tap) |
| 静态检查 | `npm run check` | 通过 | [evidence/check.txt](evidence/check.txt) |
| 构建 | `npm run build` | `dist/`：`index.html` + 16 个资源，模块完整性断言通过 | `dist/` |
| 真实 Chrome 验收 | `SITE_ROOT=dist CHROME_NO_SANDBOX=1 npm run test:browser` | **39 / 39 组通过，0 脚本/控制台错误**，39 张截图 | [evidence/browser-run.txt](evidence/browser-run.txt)、[screenshots/browser-proof.json](../screenshots/browser-proof.json) |
| 性能基准 | 基线与最终版同条件脚本（无头软件光栅，测量窗口零 CDP 读取） | 见 [evidence/crispy-perf.json](evidence/crispy-perf.json) 与优化文档 7.5 | [evidence/crispy-perf.json](evidence/crispy-perf.json) |

本轮浏览器关键实测：5 个偏心触点 CTM 原点最大误差 **0.00 SVG 单位**；静止同姿态 ROI 亮度下降（ΔL≥0.06）像素 **938 → 3082 → 4801**；16 片壳片动画关键帧全部无 `left/top`、落点 top 均 ≥83.4%；碎后残壳 8–10 片，揉 2 次后 **10 → 6**，轮廓最大内缩 **22.7 SVG 单位**且松手 1.2s 不衰减、外层 `transform` 精确归零；真实双触点按住 300ms 壳压 **38 → 93（+55，单指同窗口约 +18.6）**；脆皮跨日今日 0 / 累计 9 保留；减少动态下裂纹无生长动画、无应力环/糖粒、4 片静态壳。

性能（同机同条件）：关音效的按住→碎裂窗口，最终版 **0 个长任务、最大帧 33.3ms、平均 16.78ms**（基线 1 个 64ms 长任务、最大 83.3ms、平均 17.21ms）；揉捏带凹痕软芯窗口两版均平均 16.67ms / p95 16.7ms / 0 掉帧。开音效时首个长任务出现在按下后 +1ms（基线）/ +6ms（最终版），是无头假音频首次 `AudioContext` 初始化的既有开销（多次运行 333–583ms 波动，两版共有），不是本轮渲染改动引入。

## 19. 边界与未做项

- **未提交 / 未推送 / 未部署**：本轮改动只在本地工作树与本地 `dist/`；`npm run test:deployment` / `test:anonymous` 未重跑（线上仍是上一版）。发布时再跑 `npm run deploy`、`npm run push`、`npm run test:deployment`、`npm run test:anonymous`。
- **未用人耳试听**：音效只做了 FakeAudioContext 包络/节点/静音/回退单测与无头运行验证，没有真实扬声器/耳机的主观音量与刺耳度评估；1.1ms 起音在真实小扬声器上如偏尖，可把 `src/sound.js` 的 `snap` attack 调到 2–3ms。
- **无实体机与跨浏览器验证**：手机/平板仍是 Chrome 设备模拟 + CDP 真实 touch；未测实体 iPhone / Android / 微信 WebView、Safari、Firefox。
- **性能环境局限**：`--disable-gpu` 软件光栅无头环境；未测真实手机 GPU 合成帧率与发热；首次音频上下文启动长任务未在真实声卡复测。
- **体积代价**：未压缩源码 JS+CSS+HTML 从 177,396 B 增至 254,883 B（+77,487 B，+43.7%），仍零第三方运行依赖、零网络字体/图片；未引入压缩构建工具。
- **P2 未做**：第二/第三种壳口味（受 `CRISPY_SQUISHIES.length === 1` 硬契约限制，需先修订 Brief 与测试）、刮擦/撕拉手势。
