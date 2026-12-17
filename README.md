# 捏捏乐 · 软乎乎解压屋

> 捏一下，烦恼软掉。  
> 五只 Q 弹捏捏，按住、拖一拖，听它啵叽一声。

一个打开就能捏的 H5 捏捏乐。**不用登录、不用安装、没有排行榜和焦虑计时**——只有五只圆滚滚的小东西，和两分钟理直气壮的放空。

![捏捏乐桌面首页：桃气包和「捏一下，烦恼软掉」](docs/screenshots/desktop-home.png)

## 直接捏

- **在线玩：** [https://nieniele.xudongdedong.workers.dev](https://nieniele.xudongdedong.workers.dev)
- **源码：** [xudongdedong1988/nieniele](https://github.com/xudongdedong1988/nieniele)
- **交付记录（做成了什么、怎么验的）：** [docs/DELIVERY.md](docs/DELIVERY.md)
- **设计 Brief 与验收：** [PROJECT_BRIEF.md](PROJECT_BRIEF.md)

手机扫码或直接在浏览器打开上面的链接，就能开始。本地试玩：在本目录运行 `npm run dev`，打开终端显示的地址。页面用的是原生 ES Modules，直接双击 `index.html` 会被部分浏览器的本地文件 CORS 拦住，请走本地服务。

## 怎么玩

- **按住**捏捏，或让舞台聚焦后按住空格 / 回车：它会压扁、眯眼、换嘴型。
- **深捏**：同一次按住超过 0.8 秒，自动多一下（一次按住 +2 下）。
- **拖一拖**：按住后左右、上下拖动，捏捏会跟着歪头；两根手指一起按还能捏得更深。
- **松手**：弹簧会把它 Q 弹地送回原位，还带着一声轻轻的「啵」。
- **挑一只**：右下（手机在下面）五只捏捏，各有自己的配色、台词和声音；点一下换一只，会记住上次的选择。
- **今日软乎乎**：每天 30 下集满，满格后还能继续捏。过了本机零点，今日计数归零，累计次数和今日最爱留下。
- **静音**：右上角随时开关音效，会记住偏好。
- **分享**：一键复制「今日捏了多少 + 正在捏哪只 + 链接」，手机支持时优先系统分享。

右上角「怎么玩」有完整说明；所有绘画、标记都在页面内，**没有第三方脚本、统计、广告或网络字体**。

### 五只捏捏

| 捏捏 | 一句话 | 气质 |
| --- | --- | --- |
| 桃气包 | 一捏就冒桃气 | 粉橘大桃子，两片嫩叶 |
| 糯糯团子 | 糯叽叽，慢慢来 | 奶油白兔耳团子，头顶抹茶芽 |
| 脆脆吐司 | 烤得刚刚好 | 圆耳朵吐司片，融化的黄油 |
| 嘟嘟布丁 | 抖一抖，Q 弹 | 焦糖淋面蛋奶布丁，小碟子和樱桃 |
| 噗噗章鱼 | 噗噜噗噜，全部吸走 | 淡紫蓝章鱼、卷触手与吸盘 |

## 这一版有什么

- **真手感**：不是播一段动画。按压 / 深捏 / 拖动 / 双指的真实输入驱动一个欠阻尼弹簧（`src/squish-physics.js`），松手会过冲、回弹、约 0.7 秒内安静下来。
- **五只原创角色**：全部手写内联 SVG（`src/squishies.js`），各有表情切换类名、主题色、四句台词和不同的合成音高；切换时整页的色晕、胶囊、进度条和按钮阴影一起换色。
- **现场合成的声音**：没有音频文件，Web Audio 在首次手势时创建；静音时一个振荡器都不会创建。
- **今日 30 下**：`localStorage` 里的版本化档案：今日、累计、分角色次数、今日最爱、上次选择、音效偏好；损坏数据、被禁用的存储、跨零点都处理了。
- **无障碍与偏好**：舞台是键盘可操作的按钮语义；Tab 焦点环可见；读屏有 `aria-live` 反应；`prefers-reduced-motion` 下不呼吸、不飘、无粒子、无旋转，只保留较轻的直接形变。
- **小惊喜**：快速连捏会出现「连捏 ×N」；30 下满格有一次性庆祝、粒子和轻柔和弦。
- **原生体验**：原生 `<dialog>` 帮助与分享兜底、系统分享、剪贴板、PWA manifest（可添加到主屏幕）、社交分享封面图。

## 隐私

**不收集你的数据。** 没有账号、后端、Cookie 埋点、广告 SDK 或第三方请求。捏捏记录只写入这台设备当前浏览器的 `localStorage`（key：`nieniele.profile.v1`）。清除站点数据后记录不可恢复。捏捏是解压小玩具，不替代专业心理帮助。

## 本地运行、测试与上线

需要 **Node.js ≥ 22**。运行游戏与测试不需要 `npm install`；没有第三方运行依赖。

```sh
npm test                 # 27 个单元测试：规则、存储、物理、五只 SVG 契约与对比度
npm run check            # 静态检查：语法、引用、元素、无外部依赖、断点与减少动效
npm run dev              # 本地静态服务（默认 :4173），Ctrl+C 退出
npm run test:browser     # 真实 Chrome：21 组检查 + 截图，桌面/平板/手机/触摸/键盘/减少动效
npm run build            # 生成干净的 dist/（含 SEO、OG 图、页脚仓库链接）
npm run test:deployment  # 逐文件比较线上与 dist 的 SHA-256
npm run test:anonymous   # 全新 Chrome 用户目录打开线上站、触摸一次并刷新
npm run deploy           # build → wrangler deploy → 等线上首页与 dist 一致
node scripts/make-og.mjs # 需要时重画 1200×630 的分享封面 public/og.png
```

- 浏览器验收使用本机 Chrome（`/Applications/Google Chrome.app/…`，可用 `CHROME_PATH` 指定）与 Node 22 自带的 WebSocket 直接驱动 CDP；不下载 Playwright / Puppeteer。
- 上传到 Cloudflare 需要已登录的 `wrangler`；`npm run deploy` 只是构建并部署静态资源到独立 Worker `nieniele`。
- 完整证据：`docs/screenshots/browser-proof.json`、`docs/evidence/deployment.json`、`docs/evidence/anonymous.json`、`docs/evidence/unit-tests.tap`，以及 `docs/screenshots/` 内的真机分辨率截图。

### 目录

```text
index.html              语义化页面与两个原生 dialog
styles.css              奶油纸视觉、五套角色主题、响应式与减少动效
src/app.js              交互入口：输入、弹簧循环、计数、音效、存储、分享
src/core.js             纯规则：日期、次数、今日目标、最爱、分享文案
src/storage.js          localStorage 容错封装
src/squish-physics.js   欠阻尼弹簧积分与形变
src/sound.js            Web Audio 现场合成
src/squishies.js        五只角色：SVG 美术、台词、主题色
public/                 favicon、1200×630 OG 封面
tests/                  Node 单测 + Chrome CDP 验收 + 线上检查
scripts/                build / check / serve / deploy / make-og
docs/                   Brief 之外的交付记录、截图与证据、OG 卡源文件
wrangler.jsonc          Cloudflare Workers 静态资源（nieniele）
```

## 它和上一个项目怎么区分

上一个是已经完成并上线的 **「小满 · 数字华容道」**（`xiaoman-slide`）。它是一个独立产品，和捏捏乐没有共用代码、仓库、构建或线上地址：

| | 小满 · 数字华容道（旧） | 捏捏乐（本项目） |
| --- | --- | --- |
| 目录 | `~/Desktop/GitHub项目`（原样保留） | `~/Desktop/GitHub项目-捏捏乐` |
| GitHub | `xudongdedong1988/xiaoman-slide`（已归档只读） | `xudongdedong1988/nieniele` |
| 线上 | [xiaoman-slide.xudongdedong.workers.dev](https://xiaoman-slide.xudongdedong.workers.dev) | [nieniele.xudongdedong.workers.dev](https://nieniele.xudongdedong.workers.dev) |
| 本地存储键 | `xiaoman-slide.v1` | `nieniele.profile.v1` |
| 归档快照 | `~/Desktop/GitHub项目-归档/`（源码目录 + zip + 校验清单） | — |

旧项目没有删除、移动或重写；线上站继续可访问，原 Git 历史与 `v1.0.0` 标签保留。归档快照和说明见 `~/Desktop/GitHub项目-归档/README.md`。两个项目绝不共用文件夹：做捏捏乐不会碰到原来的华容道文件，以后维护旧项目也不会误改新项目。

## 开源许可

[MIT License](LICENSE) © 2026 Xudong Chen
