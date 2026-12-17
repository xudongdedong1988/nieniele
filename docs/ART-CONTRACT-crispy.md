# 捏捏乐 v1.1 · 脆皮角色「糖壳桃桃」美术约定

给负责脆皮新角色的美术实现者。现有五只软捏捏在 `src/squishies.js`，**不要改它们**。这次只新增一个文件，让「脆皮捏捏」模式有一只自己的主角。

## 交付文件

只写 `/Users/xudongchen/Desktop/GitHub项目-捏捏乐/src/crispy.js`（临时预览可放 `/tmp`），不改其他项目文件，不安装依赖，不调用 GitHub / Cloudflare。

浏览器与 Node 都可直接 `import`，不能有 DOM 依赖或副作用：

```js
export const CRISPY_DEFAULT_ID = 'sugar-peach';
export const CRISPY_SQUISHIES = [
  {
    id: 'sugar-peach',
    name: '糖壳桃桃',
    en: 'CRUNCHY PEACH',
    tagline: '敲一敲，咔嚓脆',
    flavor: '焦糖糖壳',
    coreId: 'peach',              // 捏碎后露出 src/squishies.js 里的桃气包（不用你再画软芯）
    phrases: ['…', '…', '…', '…'], // 4 句完整糖壳时的台词，2–14 字，可爱、有“脆/糖壳/咔嚓”的暗示
    theme: {
      accent: '#…',        // 明亮主色：糖壳主题的装饰、选中态描边、阴影
      accentDeep: '#…',    // 深主色：浅底上的文字/图标，须与 #FFF7EC / #FFFDF8 / soft / stageB 均 ≥ 4.5:1
      soft: '#FFF…',       // 淡色面：日期胶囊、选中卡底
      stageA: '#…',        // 舞台渐变起色（很浅）
      stageB: '#…',        // 舞台渐变终色
      glow: '#…',          // 光晕
      confetti: ['#…', '#…', '#…', '#…'] // 4 个碎屑/粒子色
    },
    crust: ['#…', '#…', '#…', '#…'], // 4 个糖壳碎片颜色，从浅到深（供页面画飞出壳渣）
    art: `<svg class="squishy-art crispy-art" viewBox="0 0 320 320" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">…</svg>`
  }
];
export function crispyById(id) { /* 找不到回退到 CRISPY_SQUISHIES[0] */ }
```

## 糖壳桃桃长什么样

- **不是**把桃气包换个颜色：要一眼看出是**裹了一层硬糖壳 / 焦糖脆壳的桃子**：焦糖金 / 蜜琥珀色的渐变壳、比软桃更硬的镜面高光、糖晶碎粒、轻微烤色边缘；可以保留桃子心形轮廓、小梗和叶子（像裹了糖的桃子）。
- 可以给外壳加一点**细糖纹 / 糖衣裂纹底纹**（浅褐色或亮金的细纹，低对比，不要像已经碎开），给页面动态画上去的深色裂纹留出辨识空间。
- 表情仍是软萌路线：两只亮亮的圆眼、粉腮红和小嘴，和现有五只同一套萌感；表情类名必须齐全（页面用它们做被捏时的眯眼 / 换嘴）。
- 整体比例、描边粗细、果冻高光、暖棕描边与现有五只一致，放在同一组里不违和。

## SVG 硬约定（与现有五只相同，再补充两条）

1. 根元素必须是 `<svg class="squishy-art crispy-art" viewBox="0 0 320 320" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">`；角色约占 viewBox 的 65–80%，四周留 ≥12px 安全距；**不要背景矩形、地面阴影**；不要 `<style>`、脚本、`<image>`、外链字体/URL、`<foreignObject>`、内联事件。
2. 所有 `id` 以 `sugar-peach-` 开头且在本 SVG 内唯一（例如 `sugar-peach-shell-grad`）。根 SVG 不要占用 `sq-cracks` / `crispy-cracks` / `crack-layer` 这些类名（页面会动态追加裂纹组）；可以保留 `sq-gloss` 等。
3. 脸部包在 `<g class="sq-face">`，必须包含：
   - `class="sq-eye sq-eye--left"` 与 `class="sq-eye sq-eye--right"` 的两只眼（可各是一个 `<g>`，含眼白/高光）；
   - `class="sq-blush"` 的腮红（至少 2 个，可带自己的修饰类）；
   - 两张嘴：`class="sq-mouth sq-mouth--rest"`（平时）与 `class="sq-mouth sq-mouth--o"`（被捏时，初始 `opacity="0"`）。
4. 整只会被页面用 `translate/rotate/scale(scaleX, scaleY)` 压扁（最大约 1.25 / 0.76）；整只必须仍在 320 边框内。页面还会在它上方叠加深棕色裂纹、在碎裂时把它换成软芯桃气包，因此**完整糖壳的外轮廓建议与桃气包相近的大桃形**，切换时不会突然变大小。
5. 建议外壳主题：焦糖 / 烤糖的颜色（金橙、琥珀、蜂蜜、深焦糖）；`accentDeep` 用较深的焦糖棕，例如可参考 `#8A4A12` 这个量级（请自己算对比度）。`crust` 4 色建议从浅到深，例如 `#FFE3A0` → `#F3BC5C` → `#C37424` → `#8E4A14`，可自行优化搭配。
6. `phrases` 4 句**完整糖壳状态**的台词，简短、可爱、让人想捏，例如「敲一敲，听个响」「糖壳硬邦邦」「咔嚓一声，烦恼碎掉」这类；不要低俗，不要医疗承诺。碎裂后页面会用桃气包自己的台词。

## 自检（请实际做）

1. `node --input-type=module -e "import('file:///…/src/crispy.js').then(m=>console.log(m.CRISPY_SQUISHIES.map(s=>[s.id,s.name,s.art.length,Object.keys(s.theme)])))"` 可导入，有 1 只，id / coreId / phrases / theme / crust 齐全。
2. 用本机 Chrome 无头做预览截图（临时 HTML 放 `/tmp`）：一只完整糖壳桃桃单独 1400×900；再与现有桃气包并排，确认能看出「这是裹了硬糖壳的桃子」而不是重复；再模拟挤压（`transform: scaleX(1.22) scaleY(0.78)`）与切换 `sq-mouth--o`。用 `read_image` 自己看，不满意就改。
3. 用 WCAG 公式确认 `accentDeep` 对 `#FFF7EC`、`#FFFDF8`、自己的 `soft` 与 `stageB` 都 ≥ 4.5:1；所有 theme / crust 色为 6 位 hex。
4. 确认所有 id 带 `sugar-peach-` 前缀且唯一、无外部资源、无 `sq-cracks` 占用。

完成后回报：文件路径、界面截图检查结果、主题色与对比度数值、4 句台词、任何取舍。不要修改 `src/squishies.js` 或别处。
