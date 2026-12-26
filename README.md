# 捏捏乐 · 软乎乎解压屋

> 捏一下，烦恼软掉。  
> 还有脆皮捏捏：咔嚓一下，烦恼碎掉。

一个打开就能捏的 H5 捏捏乐，现在有**两种模式**：五只 Q 弹软捏捏，和可以敲碎糖壳的「脆皮捏捏」。**不用登录、不用安装、没有排行榜和焦虑计时**——只有六只圆滚滚的小东西，和两分钟理直气壮的放空。

![捏捏乐桌面首页：桃气包和「捏一下，烦恼软掉」](docs/screenshots/desktop-home.png)

![脆皮捏捏：糖壳桃桃和「咔嚓一下，烦恼碎掉」](docs/screenshots/desktop-crispy-home.png)

## 直接捏

- **在线玩：** [https://nieniele.xudongdedong.workers.dev](https://nieniele.xudongdedong.workers.dev)
- **源码：** [xudongdedong1988/nieniele](https://github.com/xudongdedong1988/nieniele)
- **交付记录（做成了什么、怎么验的）：** [docs/DELIVERY.md](docs/DELIVERY.md)
- **设计 Brief 与验收：** [PROJECT_BRIEF.md](PROJECT_BRIEF.md)
- **脆皮捏捏的调研与取舍：** [docs/RESEARCH-crispy.md](docs/RESEARCH-crispy.md) · [v1.1 设计说明](docs/DESIGN-v1.1.md)
- **脆皮捏捏审查、优化规划与二轮迭代实测：** [docs/OPTIMIZATION-crispy.md](docs/OPTIMIZATION-crispy.md)

手机扫码或直接在浏览器打开上面的链接，就能开始。本地试玩：在本目录运行 `npm run dev`，打开终端显示的地址。页面用的是原生 ES Modules，直接双击 `index.html` 会被部分浏览器的本地文件 CORS 拦住，请走本地服务。

## 两种模式

舞台上方有两个选项：**捏捏乐**（软乎乎）和 **脆皮捏捏 NEW**（咔嚓脆）。选中的模式会记住，刷新后还在原地。

### 捏捏乐（软乎乎）

- **按住**捏捏，或聚焦舞台后按住空格 / 回车：它会压扁、眯眼、换嘴型。
- **深捏**：同一次按住超过 0.8 秒，自动多一下（一次按住 +2 下）。
- **拖一拖**：按住后左右、上下拖动，捏捏会跟着歪头；两根手指一起按能捏得更深。
- **松手**：弹簧会把它 Q 弹地送回原位，还带着一声轻轻的「啵」。
- **五只软捏捏**：桃气包、糯糯团子、脆脆吐司、嘟嘟布丁、噗噗章鱼——各有主题色、四句台词、不同音色与手写 SVG。
- **今日软乎乎**：每天 30 下集满，满格后还能继续捏；过了本机零点今日清零，累计与今日最爱留下。

### 脆皮捏捏（咔嚓脆）· v1.1 新玩法

- **新主角：糖壳桃桃**——焦糖金硬糖壳，里面是熟悉的软芯「桃气包」。
- **敲开糖壳**：按住约 1.3 秒，或连续点按 4–5 下。每按一下 +20 压力，按住每秒 +62（双指 ×1.8）；舞台提示内嵌 **壳压条**（25 / 50 / 75 刻度 + 百分比 + 读屏 `progressbar`），压力过刻度时收尖裂纹从指尖位置长开、互相连接成多边形壳块，2、3 级裂缝里会露出粉色软芯与狭长撕裂口。
- **看得见的吃力与临碎感**：壳压 ≥18% 桃桃就半眯眼、波浪嘴、冒糖汗；指尖下有柔和压陷阴影；超过 32% 糖壳会轻微高频发颤；副贴纸随状态切换「薄脆壳 → 咔咔裂 → 快碎啦 → 软芯!」。
- **咔嚓！**：压力到 100 时糖壳碎开：16 片带釉面、壳壁断面和糖泡的 SVG 壳片按重力弹道飞散、落地弹跳两次并留在舞台地面；今日脆响 +1 只。
- **碎后还有下半场**：软芯边缘粘着 8–10 片带壳壁断面的焦糖残壳；继续按/拖会留下**不会弹回的凹痕**（保体积鼓起 + 松手回弹两下后稳定），同时把附近残壳震落。点「再来一只 · 重新裹壳」或按 **R 键**回到完整糖壳；刷新页面也会得到一只完好的新脆皮（计数仍保留）。
- **今日脆响独立计数**：不会记到软捏捏的 30 下里，也不会把软模式的数字记过来。
- **分享卡**：脆皮模式的 1080×1350 分享卡带肩部裂纹、`CRUNCH!` 斜贴纸和地面焦糖壳渣；今日脆响 0 只时也如实显示、不编成绩。

右上角「怎么玩」有完整说明；所有绘画、标记都在页面内，**没有第三方脚本、统计、广告或网络字体**。

### 六只捏捏

| 图案 | 捏捏 | 一句话 | 气质 |
| --- | --- | --- | --- |
| 软 | 桃气包 | 一捏就冒桃气 | 粉橘大桃子，两片嫩叶 |
| 软 | 糯糯团子 | 糯叽叽，慢慢来 | 奶油白兔耳团子，头顶抹茶芽 |
| 软 | 脆脆吐司 | 烤得刚刚好 | 圆耳朵吐司片，融化的黄油 |
| 软 | 嘟嘟布丁 | 抖一抖，Q 弹 | 焦糖淋面蛋奶布丁，小碟子和樱桃 |
| 软 | 噗噗章鱼 | 噗噜噗噜，全部吸走 | 淡紫蓝章鱼、卷触手与吸盘 |
| **脆** | **糖壳桃桃** | **敲一敲，咔嚓脆** | **焦糖金糖壳、糖晶切面与烤色；内芯是桃气包** |

## 这一版（v1.1）有什么

- **真手感**：按压 / 深捏 / 拖动 / 双指的真实输入驱动一个欠阻尼弹簧（`src/squish-physics.js`），松手会过冲、回弹、约 0.7 秒内安静下来；低幅度尾段会干净归零。
- **两种模式的真实区别**：软模式可以一直捏、30 下满格；脆皮模式有完整 → 三级裂纹 → 碎裂 → 软芯 → 重新裹壳的生命周期，有独立统计与文案。切换模式时，标题、导语、主题色、角色栏、统计、分享文案一起切换，互不混计。
- **六只原创角色**：全部手写内联 SVG（`src/squishies.js` 五只 + `src/crispy.js` 糖壳桃桃），各有表情切换类名、主题色和四句台词；五只软捏捏各有自己的合成音高，糖壳桃桃用的是专属的一组脆响；脆壳另有四级糖壳配色（碎屑 / 粒子）。
- **现场合成的声音**：没有音频文件。软模式是下行「啾」与上弹「啵」（保持 14–18ms 柔和起音）；脆皮模式用 0.9–2.5ms 极快起音 + 非谐波糖晶泛音 + 立体声声像散布：按键小「咔」、按住期间 88–240ms 自适应微裂声、三级裂纹脆响、碎裂三层咔嚓 + 8 声对齐弹道的落地泛音、残壳剥落声与揉芯摩擦声。静音时不会创建新的振荡器或噪声源。
- **本地档案**：`localStorage` 的 `nieniele.profile.v1` 升级为向后兼容的双模式档案；旧存档自动补齐 `mode` 与 `crispy`，软数据不丢。今日、累计、分角色次数、最爱、上次选择、模式与音效偏好都容错处理；损坏数据、禁用存储、跨零点都能应对。
- **无障碍与偏好**：舞台是可操作按钮语义；键盘 Tab 顺序包括两个模式按钮；帮助用原生 `<dialog>`；读屏有 `aria-live` 反应；`prefers-reduced-motion` 下不呼吸、不飘、无粒子、无震屏、不清淡直接形变；脆皮模式仍能按到咔嚓。
- **小惊喜**：软模式连捏 ×N 与 30 下满格庆祝；脆皮模式连敲 ×N、壳片飞出、软芯仍可揉。
- **原生体验**：帮助与分享兜底、系统分享、剪贴板、PWA manifest（可加主屏幕）、1200×630 的 OG 封面（软 / 脆两种模式都写在上面）。

## 2026-12-26 脆皮捏捏体验迭代（本地工作树，未推送/未部署）

- 审查了原实现并做了两轮迭代：修复按住时裂纹因 `stroke-dashoffset` 重绘失效而几乎不可见的真 bug，改为桃形裁剪的实心收尖裂纹网络 + 粉芯透缝 + 狭长撕裂口；触点改用 `getScreenCTM` 精确映射（5 个偏心触点误差 0.00 SVG 单位）。
- 糖壳材质升级为玻璃感双高光 + 焦糖果冻透光 + 糖泡 + 内壳壁亮边；新增壳压条、吃力表情、临碎微颤、局部凹陷。
- 碎裂改为 16 片多面体 SVG 壳片（纯 `transform/opacity` 弹道，落地弹跳后留在地面）+ 8–10 片边缘残壳；碎后软芯可揉出**持久凹痕**并震落残壳，R 键重裹。
- 音效瞬态起音从 14–18ms 降到 0.9–2.5ms，补按住微裂声、残壳剥落与 8 声落地泛音；分享卡加裂纹、`CRUNCH!` 贴纸与壳渣。
- 测试从 53 单测 / 34 浏览器组扩到 **66 单测 / 39 浏览器组**（补脆皮双指真实触摸、脆皮跨日、像素级裂纹可见性、凹痕留存、R 键等），0 失败 0 脚本错误。完整审查、规划、量化对比与性能数据见 [docs/OPTIMIZATION-crispy.md](docs/OPTIMIZATION-crispy.md) 与 [docs/DELIVERY.md](docs/DELIVERY.md) 第 16 节。
- **状态说明**：本轮改动只在本地仓库工作树与本地 `dist/`，尚未 `git commit / push / deploy`；线上站仍是上一版。

## 2026-12-23 P0 增补：震动 + 今日脆响分享卡

- **震动反馈**：脆皮模式每跨一级裂纹轻震一下（12ms），「咔嚓」碎开时三拍（26 / 28 / 46ms）。只在 `navigator.vibrate` 可用的浏览器（如 Android Chrome）生效，并跟随音效开关——静音就不震；iOS Safari 不支持时静默跳过，玩法不受影响。
- **今日脆响分享卡**：在脆皮模式点分享，先用 Canvas 画一张 1080×1350（4:5）的图片卡：今日脆响只数、日期、糖壳桃桃、网址。0 只也如实显示，不编成绩。支持文件分享的手机可用 `navigator.share({ files })` 直接发图；不支持就下载 PNG，或长按图片保存。卡片在本机生成，无第三方库、无外部请求。

## 隐私

**不收集你的数据。** 没有账号、后端、Cookie 埋点、广告 SDK 或第三方请求。捏捏记录只写入这台设备当前浏览器的 `localStorage`（key：`nieniele.profile.v1`）。清除站点数据后记录不可恢复。捏捏是解压小玩具，不替代专业心理帮助。

## 本地运行、测试与上线

需要 **Node.js ≥ 22**。运行游戏与测试不需要 `npm install`；没有第三方运行依赖。

```sh
npm test                 # 66 个单元测试：软/脆规则、存储、物理、6 只 SVG 契约与对比度、震动、分享卡文案、裂纹/弹道/残壳/凹痕纯函数、音频包络
npm run check            # 静态检查：语法、引用、元素、角色契约、无外部依赖、响应式与减少动效
npm run dev              # 本地静态服务（默认 :4173），Ctrl+C 退出
npm run test:browser     # 真实 Chrome：39 组检查 + 截图，桌面/平板/手机/触摸/键盘/两种模式/分享卡/震动/像素可见性/凹痕/残壳/减少动效
# 外层沙箱或容器拦截 Chrome 自身 sandbox（日志含 sandbox initialization failed）时，显式加 CHROME_NO_SANDBOX=1：
# CHROME_NO_SANDBOX=1 SITE_ROOT=dist npm run test:browser
npm run build            # 生成干净的 dist/（含 SEO、OG 图、页脚仓库链接）
npm run test:deployment  # 逐文件比较线上与 dist 的 SHA-256
npm run test:anonymous   # 全新 Chrome 用户目录打开线上站：软模式触摸一次 + 脆皮模式敲碎一只 + 刷新
npm run deploy           # build → wrangler deploy → 等线上首页与 dist 一致
npm run push             # 推送 main（Apple Git 的 HTTP/2 认证问题，见下方说明）
node scripts/make-og.mjs # 需要时重画 1200×630 的分享封面 public/og.png
```

- 浏览器验收使用本机 Chrome（`/Applications/Google Chrome.app/…`，可用 `CHROME_PATH` 指定）与 Node 22 自带的 WebSocket 直接驱动 CDP；不下载 Playwright / Puppeteer。无头 Chrome 在连续重 DOM 读取后偶尔需要一次 `captureScreenshot` 才续跑 rAF——测试脚本有针对这个环境特性的轻量唤醒，**不是页面的交互依赖**。
- 上传到 Cloudflare 需要已登录的 `wrangler`；`npm run deploy` 只是构建并部署静态资源到独立 Worker `nieniele`。
- **推送请用 `npm run push`**：Apple Git 2.50.1 在 HTTP/2 下，`POST /git-receive-pack` 不会带上前一次 GET 认证过的 Authorization 头，GitHub 会直接回 401，表现为 `RPC failed; HTTP 401`。`scripts/git-push.sh` 会在 push 时显式挂上认证头，让每个请求都成立。
- 完整证据：`docs/screenshots/browser-proof.json`、`docs/evidence/deployment.json`、`docs/evidence/anonymous.json`、`docs/evidence/unit-tests.tap`，以及 `docs/screenshots/` 内的多分辨率截图（Chrome 设备模拟，非实体机）与两种模式截图。

### 目录

```text
index.html              语义化页面、模式开关、两个原生 dialog
styles.css              奶油纸视觉、两套模式主题、脆壳裂纹 / 壳渣 / 响应式 / 减少动效
src/app.js              交互入口：模式切换、弹簧、脆壳状态机、裂纹 / 壳渣、计数、音效、存储、分享
src/core.js             纯规则：日期、软/脆计数、今日目标、最爱、分享文案、旧存档兼容
src/storage.js          localStorage 容错封装
src/squish-physics.js   欠阻尼弹簧积分与形变
src/crispy-rules.js     脆壳纯规则：压力、三级阈值、碎裂判定
src/crispy-fx.js        脆皮视觉纯函数：桃形轮廓裁剪、收尖裂纹、撕裂口、残壳多边形、壳片弹道、软芯凹痕场（零 DOM）
src/sound.js            Web Audio 现场合成（软音 / 脆壳瞬态 / 微裂 / 碎裂落地泛音 / 残壳剥落 / 揉芯）
src/squishies.js        五只软角色：SVG 美术、台词、主题色
src/crispy.js           糖壳桃桃：脆壳 SVG、主题色、crust 配色、台词
src/haptics.js          震动反馈：navigator.vibrate 的特性检测与模式，失败静默
src/share-card.js       今日脆响分享卡：Canvas 2D 画 1080×1350 图片（纯文案 / 绘制 / PNG Blob）
public/                 favicon、1200×630 OG 封面
tests/                  Node 单测 + Chrome CDP 验收 + 线上检查
scripts/                build / check / serve / deploy / make-og / git-push
docs/                   RESEARCH-crispy / DESIGN-v1.1 / ART-CONTRACT* / OPTIMIZATION-crispy / DELIVERY / 截图与证据
wrangler.jsonc          Cloudflare Workers 静态资源（nieniele）
```

## 它和上一个项目怎么区分

上一个是已经完成并上线的 **「小满 · 数字华容道」**（`xiaoman-slide`）。两个是互相独立的产品：没有共用代码、仓库、构建、部署或线上地址。

| | 小满 · 数字华容道 | 捏捏乐（本项目） |
| --- | --- | --- |
| 目录 | `~/Desktop/GitHub项目-华容道` | `~/Desktop/GitHub项目-捏捏乐` |
| GitHub | [xudongdedong1988/xiaoman-slide](https://github.com/xudongdedong1988/xiaoman-slide) · public · **正常运营**（可提 Issue / PR） | [xudongdedong1988/nieniele](https://github.com/xudongdedong1988/nieniele) · public · 正常运营 |
| 线上 | [xiaoman-slide.xudongdedong.workers.dev](https://xiaoman-slide.xudongdedong.workers.dev) | [nieniele.xudongdedong.workers.dev](https://nieniele.xudongdedong.workers.dev) |
| 本地存储键 | `xiaoman-slide.v1` | `nieniele.profile.v1` |
| 历史归档快照 | `~/Desktop/GitHub项目-归档/`（v1.0.0 源码快照 + zip + 校验清单） | — |

两个项目都是公开的：**公开可读、公开可玩、也可以公开提 Issue / PR；所有权仍在项目所有者账号下。** 旧项目已按所有者要求解除只读归档、恢复正常运营；本地目录已更名为 `~/Desktop/GitHub项目-华容道`（原仓库、原远端、原提交历史与 `v1.0.0` 标签都没有变，线上站照常可玩）。`~/Desktop/GitHub项目-归档/` 里的只是 v1.0.0 历史快照，不再代表旧仓库的当前运营状态。

## 开源许可

[MIT License](LICENSE) © 2026 Xudong Chen
