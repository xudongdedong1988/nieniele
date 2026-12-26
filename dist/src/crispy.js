/**
 * 捏捏乐 · 脆皮捏捏「糖壳桃桃」
 * 纯数据 ES module：浏览器与 Node 都可直接 import，无 DOM 依赖、无副作用。
 * 完整糖壳的 SVG 在此；碎裂后的软芯复用 src/squishies.js 里的 peach（coreId）。
 *
 * 结构顺序约定（供 app.js 叠动态裂纹）：
 *   糖壳底色与釉面纹理 → 外轮廓 → [data-fissure-slot 裂纹插槽] → 冰糖簇 → 脸部。
 * 这样裂纹被 clipPath 收在桃形内、压在糖壳表面，却不会盖住眼睛嘴巴和大糖晶。
 */

export const CRISPY_DEFAULT_ID = 'sugar-peach';

const INK = '#4A342E';

const SUGAR_PEACH_BODY =
  'M 160 96 C 143 66 111 52 86 60 C 52 70 44 108 52 150 C 60 196 97 240 144 270 ' +
  'C 153 277 167 277 176 270 C 223 240 260 196 268 150 C 276 108 268 70 234 60 ' +
  'C 209 52 177 66 160 96 Z';

function face(cx, cy, blush = '#FF6C76') {
  const ll = cx - 37;
  const rr = cx + 37;
  const bl = cx - 66;
  const br = cx + 66;
  const by = cy + 28;

  const oMouth =
    `M ${cx} ${cy + 9} ` +
    `C ${cx + 7.8} ${cy + 9} ${cx + 12.5} ${cy + 14} ${cx + 12.5} ${cy + 21.5} ` +
    `C ${cx + 12.5} ${cy + 29} ${cx + 7} ${cy + 34} ${cx} ${cy + 34} ` +
    `C ${cx - 7} ${cy + 34} ${cx - 12.5} ${cy + 29} ${cx - 12.5} ${cy + 21.5} ` +
    `C ${cx - 12.5} ${cy + 14} ${cx - 7.8} ${cy + 9} ${cx} ${cy + 9} Z`;

  return `
    <g class="sq-face">
      <g class="sq-eye sq-eye--left">
        <ellipse cx="${ll}" cy="${cy}" rx="9.8" ry="12.8" fill="#3D2B27"/>
        <circle cx="${ll - 3.5}" cy="${cy - 4.8}" r="3.7" fill="#FFFFFF"/>
        <circle cx="${ll + 4.2}" cy="${cy + 4.4}" r="1.8" fill="#FFFFFF" opacity=".85"/>
      </g>
      <g class="sq-eye sq-eye--right">
        <ellipse cx="${rr}" cy="${cy}" rx="9.8" ry="12.8" fill="#3D2B27"/>
        <circle cx="${rr - 3.5}" cy="${cy - 4.8}" r="3.7" fill="#FFFFFF"/>
        <circle cx="${rr + 4.2}" cy="${cy + 4.4}" r="1.8" fill="#FFFFFF" opacity=".85"/>
      </g>
      <ellipse class="sq-blush sq-blush--left" cx="${bl}" cy="${by}" rx="19.5" ry="10.5" transform="rotate(-8 ${bl} ${by})" fill="${blush}" opacity=".44" stroke="none"/>
      <ellipse class="sq-blush sq-blush--right" cx="${br}" cy="${by}" rx="19.5" ry="10.5" transform="rotate(8 ${br} ${by})" fill="${blush}" opacity=".44" stroke="none"/>
      <path class="sq-mouth sq-mouth--rest" d="M ${cx - 12} ${cy + 17} Q ${cx} ${cy + 29} ${cx + 12} ${cy + 17}" fill="none" stroke="${INK}" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round"/>
      <path class="sq-mouth sq-mouth--strain" d="M ${cx - 12} ${cy + 20} Q ${cx - 6} ${cy + 14} ${cx} ${cy + 19} Q ${cx + 6} ${cy + 24} ${cx + 12} ${cy + 18}" fill="none" stroke="${INK}" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round" opacity="0"/>
      <path class="sq-mouth sq-mouth--o" d="${oMouth}" fill="url(#sugar-peach-mouth-grad)" stroke="${INK}" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round" opacity="0"/>
    </g>`;
}

function sparkle(x, y, r, fill, opacity = 1) {
  return `<path d="M ${x} ${y - r} Q ${x} ${y} ${x + r} ${y} Q ${x} ${y} ${x} ${y + r} Q ${x} ${y} ${x - r} ${y} Q ${x} ${y} ${x} ${y - r} Z" fill="${fill}" opacity="${opacity}" stroke="none"/>`;
}

/* 多面体冰糖簇：带釉面投影、浅棕切面线与白色折光面，减少“贴纸感”。 */
function crystal(x, y, s = 1, rot = 0) {
  return `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})">
      <ellipse cx="3" cy="10" rx="18" ry="9" fill="#8E3F0C" opacity=".22" stroke="none"/>
      <g stroke="#5C3619" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round">
        <path d="M -4 -20 L 14 -12 L 17 6 L 3 17 L -15 10 L -19 -5 Z" fill="url(#sugar-peach-crystal-grad)" fill-opacity=".95"/>
        <path d="M -4 -20 L 2 -5 L -19 -5 Z" fill="#FFFFFF" opacity=".86" stroke="none"/>
        <path d="M -4 -20 L 14 -12 L 2 -5 Z" fill="#FFF9DF" opacity=".95" stroke="none"/>
        <path d="M 2 -5 L 14 -12 L 17 6 L 3 17 Z" fill="#F2B443" opacity=".42" stroke="none"/>
        <path d="M -4 -20 L 2 -5 L 3 17 M 2 -5 L -15 10 M 2 -5 L -19 -5" fill="none" stroke="#B97524" stroke-width="1.2" opacity=".68"/>
        <path d="M -11 -9 L -4 -14" fill="none" stroke="#FFFFFF" stroke-width="2.5" opacity=".96"/>
      </g>
    </g>`;
}

function sugarBit(x, y, r, rot, fill = '#FFF7D6', opacity = 0.86) {
  return `<path d="M ${x} ${y - r} L ${x + r * 0.62} ${y - r * 0.14} L ${x + r * 0.15} ${y + r} L ${x - r * 0.7} ${y + r * 0.28} L ${x - r * 0.8} ${y - r * 0.52} Z" fill="${fill}" opacity="${opacity}" stroke="none" transform="rotate(${rot} ${x} ${y})"/>`;
}

/* 煮焦糖釉面里困住的小糖泡：琥珀色外圈 + 左上高光点。 */
function sugarBubble(x, y, r, opacity = 0.5) {
  return `<g transform="translate(${x} ${y})" opacity="${opacity}" stroke="none">
      <circle r="${r}" fill="#B85C10" opacity=".34"/>
      <circle r="${Math.max(0.8, r - 0.7).toFixed(2)}" fill="#FFD97A" opacity=".28"/>
      <circle cx="${(-r * 0.32).toFixed(2)}" cy="${(-r * 0.32).toFixed(2)}" r="${Math.max(0.65, r * 0.32).toFixed(2)}" fill="#FFFBEF" opacity=".9"/>
    </g>`;
}

const SUGAR_PEACH_ART = `
<svg class="squishy-art crispy-art" viewBox="0 0 320 320" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
  <defs>
    <radialGradient id="sugar-peach-shell-grad" cx="31%" cy="19%" r="92%">
      <stop offset="0" stop-color="#FFF3BC"/>
      <stop offset="0.18" stop-color="#FFE07A"/>
      <stop offset="0.42" stop-color="#FBB83C"/>
      <stop offset="0.68" stop-color="#EA8E1F"/>
      <stop offset="0.88" stop-color="#CA6C13"/>
      <stop offset="1" stop-color="#A64B0B"/>
    </radialGradient>
    <radialGradient id="sugar-peach-core-glow" cx="57%" cy="47%" r="46%">
      <stop offset="0" stop-color="#FF8D72" stop-opacity=".34"/>
      <stop offset="0.52" stop-color="#FFA757" stop-opacity=".16"/>
      <stop offset="1" stop-color="#FFB347" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="sugar-peach-rim-grad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#FFF3C4"/>
      <stop offset="0.38" stop-color="#EB9D2C"/>
      <stop offset="1" stop-color="#753007"/>
    </linearGradient>
    <radialGradient id="sugar-peach-shade-grad" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#8E3B07" stop-opacity=".56"/>
      <stop offset="0.58" stop-color="#9A460B" stop-opacity=".26"/>
      <stop offset="1" stop-color="#9A460B" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="sugar-peach-dimple-grad" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#983D06" stop-opacity=".34"/>
      <stop offset="0.5" stop-color="#A64B0B" stop-opacity=".16"/>
      <stop offset="1" stop-color="#A64B0B" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="sugar-peach-burn-grad" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#863808" stop-opacity=".5"/>
      <stop offset="0.6" stop-color="#8E3F0C" stop-opacity=".24"/>
      <stop offset="1" stop-color="#8E3F0C" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="sugar-peach-spec-grad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#FFFFFF" stop-opacity=".98"/>
      <stop offset="0.65" stop-color="#FFFFFF" stop-opacity=".86"/>
      <stop offset="1" stop-color="#FFF9E2" stop-opacity=".55"/>
    </linearGradient>
    <linearGradient id="sugar-peach-crystal-grad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#FFFFFF"/>
      <stop offset="0.48" stop-color="#FFF4C4"/>
      <stop offset="1" stop-color="#F8C653"/>
    </linearGradient>
    <linearGradient id="sugar-peach-leaf-grad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#EEF6B6"/>
      <stop offset="1" stop-color="#A6C861"/>
    </linearGradient>
    <linearGradient id="sugar-peach-leaf-grad-b" x1="1" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#E8F2AB"/>
      <stop offset="1" stop-color="#9EC269"/>
    </linearGradient>
    <linearGradient id="sugar-peach-stem-grad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#B67B40"/>
      <stop offset="1" stop-color="#7A431E"/>
    </linearGradient>
    <linearGradient id="sugar-peach-mouth-grad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#5B2C10"/>
      <stop offset="1" stop-color="#8F4C1C"/>
    </linearGradient>
    <clipPath id="sugar-peach-body-clip"><path d="${SUGAR_PEACH_BODY}"/></clipPath>
  </defs>
  <g stroke="#4A342E" stroke-width="5.5" stroke-linejoin="round" stroke-linecap="round">
    <path d="M 154 98 C 151 84 151 72 157 62 C 161 56 170 58 171 65 C 172 77 169 87 166 98 Z" fill="url(#sugar-peach-stem-grad)" stroke-width="4.6"/>
    <path d="M 164 73 C 178 46 211 31 238 39 C 235 64 211 84 178 81 C 171 80 166 77 164 73 Z" fill="url(#sugar-peach-leaf-grad)" stroke-width="4.8"/>
    <path d="M 174 73 C 190 61 209 51 228 45" fill="none" stroke="#5E7E2E" stroke-width="3.2"/>
    <path d="M 181 60 C 195 50 212 44 229 43" fill="none" stroke="#FFFBDB" stroke-width="3.4" opacity=".5"/>
    <path d="M 156 73 C 146 52 123 41 101 47 C 104 67 125 83 149 80 C 154 79 156 77 156 73 Z" fill="url(#sugar-peach-leaf-grad-b)" stroke-width="4.8"/>
    <path d="M 148 74 C 137 64 123 55 109 51" fill="none" stroke="#5E7E2E" stroke-width="3.2"/>
    <path d="M 139 57 C 128 52 117 51 109 52" fill="none" stroke="#FFFBDB" stroke-width="3.2" opacity=".5"/>

    <path d="${SUGAR_PEACH_BODY}" fill="url(#sugar-peach-shell-grad)" stroke="none"/>
    <g clip-path="url(#sugar-peach-body-clip)" stroke="none">
      <path d="${SUGAR_PEACH_BODY}" fill="none" stroke="url(#sugar-peach-rim-grad)" stroke-width="15"/>
      <ellipse cx="182" cy="160" rx="92" ry="84" fill="url(#sugar-peach-core-glow)"/>
      <ellipse cx="214" cy="228" rx="74" ry="54" transform="rotate(-30 214 228)" fill="url(#sugar-peach-shade-grad)"/>
      <ellipse cx="243" cy="185" rx="17" ry="29" transform="rotate(18 243 185)" fill="url(#sugar-peach-burn-grad)"/>
      <ellipse cx="99" cy="234" rx="23" ry="20" fill="url(#sugar-peach-burn-grad)" opacity=".72"/>
      <ellipse cx="196" cy="255" rx="17" ry="10" transform="rotate(-12 196 255)" fill="url(#sugar-peach-burn-grad)" opacity=".45"/>

      <!-- 底部透光焦糖果冻的聚光色带与右下反光边：硬糖壳的“厚度”线索 -->
      <path d="M 92 238 C 122 262 158 272 190 256 C 211 246 232 224 244 202" fill="none" stroke="#FFE58A" stroke-width="8" opacity=".34"/>
      <path d="M 255 126 C 260 154 248 191 224 220" fill="none" stroke="#FFD56B" stroke-width="3" opacity=".42"/>
      <path d="M 63 136 C 70 184 104 230 150 260" fill="none" stroke="#FFF2B8" stroke-width="3.2" opacity=".62"/>

      <!-- 未破糖壳自带的极浅冰花釉纹，低对比，给动态深色裂纹让位 -->
      <path d="M 188 111 C 198 120 204 131 207 142 M 207 142 L 216 146" fill="none" stroke="#B86414" stroke-width="1.3" opacity=".2"/>
      <path d="M 104 198 C 113 205 120 213 124 222 M 116 209 L 109 216" fill="none" stroke="#B86414" stroke-width="1.2" opacity=".18"/>
      <path d="M 218 176 C 226 181 231 188 233 196" fill="none" stroke="#FFF4C6" stroke-width="1.4" opacity=".26"/>

      <!-- 锐利玻璃感主高光（双窗格折光）+ 右缘反光亮线 -->
      <path class="sq-gloss" d="M 76 128 C 82 100 101 79 125 68 C 132 65 136 70 132 76 C 112 90 97 107 90 131 C 87 141 74 139 76 128 Z" fill="url(#sugar-peach-spec-grad)"/>
      <path class="sq-gloss" d="M 97 143 C 103 129 113 117 124 108 C 128 105 131 109 128 113 C 118 124 111 135 106 146 C 103 152 94 149 97 143 Z" fill="#FFFFFF" opacity=".72"/>
      <ellipse cx="79" cy="143" rx="4.6" ry="2.7" transform="rotate(-52 79 143)" fill="#FFFFFF" opacity=".95"/>
      <circle cx="135" cy="73" r="2.3" fill="#FFFFFF" opacity=".96"/>
      <path d="M 247 111 C 253 126 254 143 250 157" fill="none" stroke="#FFF9DE" stroke-width="3" opacity=".5" stroke-linecap="round"/>

      <!-- 焦糖小糖泡 -->
      ${sugarBubble(207, 98, 3.1, 0.62)}
      ${sugarBubble(217, 119, 2.1, 0.55)}
      ${sugarBubble(232, 168, 2.7, 0.52)}
      ${sugarBubble(214, 190, 2.2, 0.48)}
      ${sugarBubble(193, 213, 2.9, 0.5)}
      ${sugarBubble(116, 226, 2.4, 0.45)}
      ${sugarBubble(89, 196, 2.6, 0.48)}
      ${sugarBubble(68, 172, 2.2, 0.52)}
      ${sugarBubble(91, 151, 1.9, 0.44)}
      ${sugarBubble(183, 139, 2.1, 0.38)}
      ${sugarBubble(199, 157, 1.7, 0.38)}
      ${sugarBubble(152, 126, 2.2, 0.36)}
      ${sugarBubble(232, 214, 1.8, 0.42)}
      ${sugarBubble(146, 241, 2.1, 0.44)}

      <!-- 釉面细糖晶颗粒（避开双眼正中心） -->
      ${sugarBit(200, 91, 3.5, 15, '#FFF9DF', 0.85)}
      ${sugarBit(226, 183, 3, -20, '#FFF4C8', 0.78)}
      ${sugarBit(104, 224, 3.6, 20, '#FFF7D6', 0.8)}
      ${sugarBit(205, 246, 3.2, -10, '#FFF2C0', 0.78)}
      ${sugarBit(64, 161, 2.8, -30, '#FFF7D6', 0.82)}
      ${sugarBit(243, 150, 2.7, 25, '#FFF7D6', 0.8)}
      ${sugarBit(177, 229, 2.9, 30, '#FFF7D6', 0.76)}
    </g>
    <path d="${SUGAR_PEACH_BODY}" fill="none"/>
    <path d="M 155 99 C 152 109 148 116 142 122" fill="none" stroke="#8A4512" stroke-width="3.2" opacity=".55"/>
    <path d="M 165 99 C 168 109 172 116 178 122" fill="none" stroke="#8A4512" stroke-width="3.2" opacity=".55"/>

    <!-- 动态裂纹插槽：位于外壳高光之上、冰糖簇和脸部之下 -->
    <g class="shell-fissure-slot" data-fissure-slot="1" stroke="none"></g>

    ${crystal(228, 109, 0.94, -10)}
    ${crystal(249, 126, 0.5, 16)}
    ${crystal(71, 155, 0.76, -18)}
    ${crystal(160, 248, 0.68, 12)}
    ${crystal(182, 241, 0.4, -28)}

    ${face(160, 176)}

    <g class="strain-drop" opacity="0" transform="translate(206 130)" stroke="#8A4A12" stroke-width="2">
      <path d="M 0 -9 C 4 -3 6 1 6 4 A 6 6 0 1 1 -6 4 C -6 1 -4 -3 0 -9 Z" fill="#FFF2BE"/>
      <circle cx="-2" cy="4" r="1.7" fill="#FFFFFF" stroke="none"/>
    </g>

    ${sparkle(50, 69, 7.5, '#FFE49A')}
    ${sparkle(251, 56, 7.5, '#FFFFFF')}
    ${sparkle(266, 207, 5.5, '#FFF2B8', 0.85)}
    ${sugarBit(47, 186, 3.8, -18, '#FFE8A0', 0.88)}
    ${sugarBit(267, 229, 4, 22, '#FFF0B8', 0.88)}
    ${sugarBit(68, 250, 3, 28, '#FFE8A0', 0.8)}
  </g>
</svg>`.trim();

export const CRISPY_SQUISHIES = [
  {
    id: 'sugar-peach',
    name: '糖壳桃桃',
    en: 'CRUNCHY PEACH',
    tagline: '敲一敲，咔嚓脆',
    flavor: '焦糖糖壳',
    coreId: 'peach',
    phrases: ['敲一敲，听个响', '糖壳硬邦邦', '咔嚓一声，烦恼碎掉', '别松手，快到咔嚓啦'],
    theme: {
      accent: '#F3A63C',
      accentDeep: '#8A4A12',
      soft: '#FFEECF',
      stageA: '#FFF8E9',
      stageB: '#FFDD9C',
      glow: '#FFC66B',
      confetti: ['#F5AE45', '#FFD878', '#C97A2B', '#FFF9E8'],
    },
    crust: ['#FFE7A8', '#F5C35D', '#C87A29', '#8E4A14'],
    art: SUGAR_PEACH_ART,
  },
];

const CRISPY_INDEX = new Map(CRISPY_SQUISHIES.map((squishy) => [squishy.id, squishy]));

/** 按 id 取脆皮角色；找不到时回退到 CRISPY_SQUISHIES[0]（糖壳桃桃）。 */
export function crispyById(id) {
  return CRISPY_INDEX.get(id) ?? CRISPY_SQUISHIES[0];
}
