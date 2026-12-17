# 捏捏乐 · 角色美术交付约定

本文件交给负责 `src/squishies.js` 的美术实现者。产品其余部分（页面、交互、样式、测试、部署）由主线实现。

## 你要交付的文件

只写 `/Users/xudongchen/Desktop/GitHub项目-捏捏乐/src/squishies.js`（可用 `/tmp` 做预览，不要改其他项目文件）。
它是浏览器 ES module，也被 Node 测试直接 import，不能访问 DOM、不能有副作用。

```js
export const DEFAULT_SQUISHY_ID = 'peach';
export const SQUISHIES = [
  {
    id: 'peach',
    name: '桃气包',
    en: 'PEACHY',
    tagline: '一捏就冒桃气',
    phrases: ['桃气满满！', '软软甜甜～', '坏心情被桃走啦', '啵叽！'],
    theme: {
      accent: '#FF86A8',       // 明亮主色：装饰、选中态描边
      accentDeep: '#C63E6C',   // 深主色：浅底上的文字/图标，需与 #FFF7EC 达到 4.5:1
      soft: '#FFE1EA',         // 淡色面：胶囊、卡片底
      stageA: '#FFF0F4',       // 舞台渐变起色（很浅）
      stageB: '#FFD6E2',       // 舞台渐变终色
      glow: '#FFB6CB',         // 舞台光晕
      confetti: ['#FF86A8', '#FFD36E', '#9FE0C4', '#FFFFFF'] // 粒子色 4 个
    },
    art: `<svg class="squishy-art" viewBox="0 0 320 320" ...>...</svg>`
  }
  // 共 5 只
];
export function squishyById(id) { /* 返回对应对象，找不到回退默认 */ }
```

固定顺序与 id：`peach` 桃气包、`mochi` 糯糯团子、`toast` 脆脆吐司、`pudding` 嘟嘟布丁、`octopus` 噗噗章鱼。
每组 phrases 写 4 句，简短、可爱、符合角色；不要低俗、不要焦虑营销。

## 五只角色的外形

| id | 名字 | 外形要点 | 主色方向 |
| --- | --- | --- | --- |
| peach | 桃气包 | 桃心形的大桃子，顶部有叶子和小梗；粉橘渐变 | 蜜桃粉 / 珊瑚橘 / 嫩叶绿 |
| mochi | 糯糯团子 | 长着两只兔耳朵的白色糯米团子，软圆身体；内耳淡粉 | 奶油白 / 樱粉 / 抹茶绿 |
| toast | 脆脆吐司 | 带圆耳朵轮廓的吐司片，金棕面包边，顶部一小块融化的黄油 | 黄油黄 / 焦糖橙 / 烤棕 |
| pudding | 嘟嘟布丁 | 倒扣的圆顶布丁，深焦糖顶、摇晃的蛋奶黄身体，下面一只小碟子 | 蛋奶黄 / 焦糖棕 / 奶油白 |
| octopus | 噗噗章鱼 | 圆脑袋、下方几条卷卷的小触手，带小吸盘，淡紫蓝色 | 薰衣草紫 / 长春花蓝 / 珊瑚粉 |

## SVG 硬约定（页面样式依赖这些类名，请逐条满足）

1. 根元素：`<svg class="squishy-art" viewBox="0 0 320 320" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">`；角色画在中间，约占 viewBox 的 65–80%，左右留白均衡，**不要画背景矩形和地面阴影**（页面会另画光晕和投影）；不要写 `<style>`、脚本、`<image>`、外链字体或 URL。
2. 所有 `id`（渐变、clipPath、filter 等）以角色 id 开头，例如 `peach-body-grad`、`mochi-ear-pink`。同页任意时刻只内联一只的完整 SVG；缩略图用 data URL，因此同角色不会在同一文档重复 id。但不要用 `peach` 这种过于宽泛的 id（统一前缀 `peach-...`）。
3. 脸部必须包在 `<g class="sq-face">` 里，并包含：
   - 两只眼睛：每只单独给 `class="sq-eye sq-eye--left"` / `class="sq-eye sq-eye--right"`（可以是 `<g>`，里面可含眼白/高光；CSS 会把整个元素以中心为原点纵向压扁）。
   - 两团腮红：`<ellipse class="sq-blush ...">`。
   - 两张嘴：`<path class="sq-mouth sq-mouth--rest" ...>`（平时的小微笑）与 `<path class="sq-mouth sq-mouth--o" ...>`（被捏时的圆嘴/波浪嘴）。页面会用 CSS 在按压时切换二者透明度（静止时 `sq-mouth--o` 用 `opacity="0"` 属性或样式都行，我会用 CSS 覆盖）。
4. 高光可加 `class="sq-gloss"`。其余装饰（叶子、黄油、吸盘等）自由。
5. 风格：**软萌贴纸感**——饱满圆润的轮廓描边（约 5–6px、圆角连接、深暖棕 `#4A342E` 左右）、柔和渐变、白色果冻高光、腮红、少许小星点。五只保持同一套笔触与脸部比例，站在一起像一盒系列盲盒。不要用 emoji 或文字替代图形，不要写实。表情要开心、治愈，眼睛间距与嘴的位置保持可爱。
6. 整只角色会受到页面 `.squishy` 的 `scaleX/scaleY/rotate` 形变，因此不要把脸或装饰画到 viewBox 的边外。请确保 320×320 边框内至少留 12px 安全距。加一点「可被捏」的圆胖体积感（底部宽、顶部软）。
7. 可以自由使用 `<defs>`（linearGradient/radialGradient/clipPath），避免昂贵滤镜；如果使用 filter，区域别超出 viewBox。
8. `theme` 的 `accentDeep` 与 `#FFF7EC` 对比须 ≥ 4.5:1（用 WCAG 公式算一下，或挑深一点）。其他色只作浅底/光晕/装饰。

## 自检（请做，不要只靠感觉）

1. `node --input-type=module -e "import('file:///.../src/squishies.js').then(m=>console.log(m.SQUISHIES.map(s=>[s.id,s.name,s.art.length])))"` 能 import、5 只、无语法错误。
2. 写一个临时预览 HTML（放 `/tmp` 或只用于自检，不要放进项目），把 5 只并排展示，用本机 Chrome 无头截图并自己 `read_image` 看：
   `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome --headless=new --disable-gpu --hide-scrollbars --window-size=1400,900 --screenshot=/tmp/nienie-art.png file:///tmp/...html`
   检查：五只都可辨认、轮廓完整不裁切、脸部可爱、配色协调、描边平滑、没有多余/错位元素。
3. 另截一张模拟「被捏」状态的图（给根 svg 临时套上 `transform: scaleX(1.25) scaleY(0.76)`，或切换 `.sq-mouth--o` 可见）确认形变下脸仍对齐。

完成后回报：文件路径、每只的角色/配色一句话、你实际做过的截图与检查、若有取舍请说明。不要改 `src/` 其他文件、不要装依赖、不要调用 GitHub/Cloudflare。
