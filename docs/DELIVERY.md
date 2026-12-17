# 捏捏乐 · 软乎乎解压屋｜交付记录

记录日期：2026-12-17　｜　新项目目录：`/Users/xudongchen/Desktop/GitHub项目-捏捏乐`

## 一句话状态

**已完成并公开。** 在线玩：[https://nieniele.xudongdedong.workers.dev/](https://nieniele.xudongdedong.workers.dev/)；源码：[https://github.com/xudongdedong1988/nieniele](https://github.com/xudongdedong1988/nieniele)。上一个项目「小满 · 数字华容道」原样保留并已归档，新旧两个项目各自有独立目录、Git 仓库、线上地址与本地存储键，彼此不混用。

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

## 5. 边界与还没做的事

- 这是 **H5 模拟的捏捏手感**，不是触觉反馈设备：没有真实物理回弹与压力感应；视觉弹簧、声音、粒子是它的替代。未加振动（iOS Safari 不支持，且易产生「手机在响」的误解）。
- 音效已验证「何时创建 AudioContext、静音时是否创建振荡器」，**没有用耳朵做主观音量/音色评估，也没有跨设备试听**；不同设备音量与音频输出会不同。
- 手机 / 平板验收是 Chrome 设备模拟 + 真实触摸事件（由 CDP 发送），**没有在实体 iPhone / Android 上测试**；Safari、Firefox 未做真机验证。代码只使用标准 API 并带 `webkit-` 回退，但不虚报跨浏览器通过。
- 没有账号、云同步、排行榜、埋点与统计，所以无法也不宣称有多少访客、完成率或留存。localStorage 按同源按浏览器隔离；清除站点数据会丢记录。
- 旧项目的 GitHub 仓库是只读归档，不再接收功能更新或 Issue；旧线上站仍在线。若未来要修旧项目，需要先解除归档（可逆）。
- 「今日最爱」并列时按五只的固定顺序取第一；跨日以访客设备本地时区零点为界。仅此规则已在帮助与测试中写明。
