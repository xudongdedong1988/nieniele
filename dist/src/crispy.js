/**
 * 捏捏乐 v1.1 · 脆皮捏捏「糖壳桃桃」
 * 纯数据 ES module：浏览器与 Node 都可直接 import，无 DOM 依赖、无副作用。
 * 完整糖壳的 SVG 在此；碎裂后的软芯复用 src/squishies.js 里的 peach（coreId）。
 */

export const CRISPY_DEFAULT_ID = 'sugar-peach';

const INK = '#4A342E';

const SUGAR_PEACH_BODY =
  'M 160 96 C 143 66 111 52 86 60 C 52 70 44 108 52 150 C 60 196 97 240 144 270 ' +
  'C 153 277 167 277 176 270 C 223 240 260 196 268 150 C 276 108 268 70 234 60 ' +
  'C 209 52 177 66 160 96 Z';

/* 与现有五只完全同一套脸部比例：双 eye、双 blush、rest / o 两张嘴。 */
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
      <path class="sq-mouth sq-mouth--o" d="${oMouth}" fill="url(#sugar-peach-mouth-grad)" stroke="${INK}" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round" opacity="0"/>
    </g>`;
}

/* 四角星点：与软捏捏同一支“糖霜闪光”。 */
function sparkle(x, y, r, fill, opacity = 1) {
  return `<path d="M ${x} ${y - r} Q ${x} ${y} ${x + r} ${y} Q ${x} ${y} ${x} ${y + r} Q ${x} ${y} ${x - r} ${y} Q ${x} ${y} ${x} ${y - r} Z" fill="${fill}" opacity="${opacity}" stroke="none"/>`;
}

/* 糖晶：带三个折面的小冰糖块，比软捏捏的星点更有“硬”的棱角。 */
function crystal(x, y, s = 1, rot = 0) {
  return `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})" stroke="#4A342E" stroke-width="3.4" stroke-linejoin="round">
      <path d="M 0 -18 L 14 -5 L 8 14 L -11 9 L -15 -4 Z" fill="url(#sugar-peach-crystal-grad)"/>
      <path d="M 0 -18 L 2 -4 L -15 -4 Z" fill="#FFFFFF" opacity=".55" stroke="none"/>
      <path d="M 2 -4 L 14 -5 L 8 14 Z" fill="#F6B63F" opacity=".55" stroke="none"/>
      <path d="M 0 -18 L 2 -4 L 8 14 M 2 -4 L -11 9" fill="none" stroke="#A76622" stroke-width="1.8" opacity=".65"/>
      <circle cx="-5" cy="-4" r="1.8" fill="#FFFFFF" stroke="none"/>
    </g>`;
}

/* 零星糖晶碎粒（无描边，小颗粒）。 */
function sugarBit(x, y, r, rot, fill = '#FFF7D6', opacity = 0.9) {
  return `<path d="M ${x} ${y - r} L ${x + r * 0.62} ${y - r * 0.14} L ${x + r * 0.15} ${y + r} L ${x - r * 0.7} ${y + r * 0.28} L ${x - r * 0.8} ${y - r * 0.52} Z" fill="${fill}" opacity="${opacity}" stroke="none" transform="rotate(${rot} ${x} ${y})"/>`;
}

const SUGAR_PEACH_ART = `
<svg class="squishy-art crispy-art" viewBox="0 0 320 320" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
  <defs>
    <radialGradient id="sugar-peach-shell-grad" cx="34%" cy="22%" r="90%">
      <stop offset="0" stop-color="#FFF7D1"/>
      <stop offset="0.24" stop-color="#FFE594"/>
      <stop offset="0.5" stop-color="#FBC14E"/>
      <stop offset="0.74" stop-color="#E89728"/>
      <stop offset="1" stop-color="#BF6514"/>
    </radialGradient>
    <linearGradient id="sugar-peach-rim-grad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#FFEFB8"/>
      <stop offset="0.4" stop-color="#DB8E26"/>
      <stop offset="1" stop-color="#7E3B0D"/>
    </linearGradient>
    <radialGradient id="sugar-peach-shade-grad" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#9A460B" stop-opacity=".5"/>
      <stop offset="0.55" stop-color="#9A460B" stop-opacity=".25"/>
      <stop offset="1" stop-color="#9A460B" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="sugar-peach-burn-grad" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#8E3F0C" stop-opacity=".5"/>
      <stop offset="0.6" stop-color="#8E3F0C" stop-opacity=".24"/>
      <stop offset="1" stop-color="#8E3F0C" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="sugar-peach-crystal-grad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#FFFFFF"/>
      <stop offset="0.55" stop-color="#FFF3BD"/>
      <stop offset="1" stop-color="#FFD158"/>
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
      <path d="${SUGAR_PEACH_BODY}" fill="none" stroke="url(#sugar-peach-rim-grad)" stroke-width="17"/>
      <ellipse cx="211" cy="228" rx="70" ry="50" transform="rotate(-30 211 228)" fill="url(#sugar-peach-shade-grad)"/>
      <ellipse cx="242" cy="187" rx="17" ry="28" transform="rotate(18 242 187)" fill="url(#sugar-peach-burn-grad)"/>
      <ellipse cx="100" cy="232" rx="22" ry="20" fill="url(#sugar-peach-burn-grad)" opacity=".7"/>
      <ellipse cx="235" cy="212" rx="5.2" ry="3.2" transform="rotate(24 235 212)" fill="#A44E10" opacity=".32"/>
      <ellipse cx="110" cy="242" rx="5.6" ry="3.2" transform="rotate(-20 110 242)" fill="#A44E10" opacity=".3"/>
      <ellipse cx="197" cy="257" rx="4.2" ry="2.4" transform="rotate(10 197 257)" fill="#A44E10" opacity=".3"/>

      <path d="M 60 137 C 66 106 82 84 102 68" fill="none" stroke="#FFF7C9" stroke-width="4" opacity=".55"/>

      <path class="sq-gloss" d="M 84 112 C 92 92 110 77 131 69 C 136 67 139 71 135 78 C 122 92 108 105 98 122 C 93 131 82 125 84 112 Z" fill="#FFFFFF" opacity=".78"/>
      <path class="sq-gloss" d="M 104 130 C 111 120 119 112 128 104 C 131 101 134 104 132 108 C 124 122 116 134 108 146 C 104 152 99 138 104 130 Z" fill="#FFFFFF" opacity=".55"/>
      <circle cx="80" cy="128" r="4" fill="#FFFFFF" opacity=".8"/>

      <path d="M 185 105 C 196 115 205 127 211 141" fill="none" stroke="#FFF4C0" stroke-width="2.4" opacity=".45"/>
      <path d="M 210 139 C 214 146 214 153 211 160" fill="none" stroke="#FFF4C0" stroke-width="2" opacity=".38"/>
      <path d="M 204 126 C 211 126 217 128 223 133" fill="none" stroke="#FFF4C0" stroke-width="2" opacity=".35"/>

      ${sugarBit(202, 104, 4, 15)}
      ${sugarBit(228, 173, 3.4, -20)}
      ${sugarBit(103, 232, 4.2, 20)}
      ${sugarBit(203, 251, 3.6, -10)}
      ${sugarBit(64, 164, 3.2, -30)}
      ${sugarBit(243, 158, 3.2, 25)}
      ${sugarBit(176, 233, 3.4, 30)}
      ${sugarBit(87, 174, 3.2, 18)}
    </g>
    <path d="${SUGAR_PEACH_BODY}" fill="none"/>
    <path d="M 155 99 C 152 109 148 116 142 122" fill="none" stroke="#8A4512" stroke-width="3.4" opacity=".55"/>
    <path d="M 165 99 C 168 109 172 116 178 122" fill="none" stroke="#8A4512" stroke-width="3.4" opacity=".55"/>

    ${crystal(233, 112, 1, -8)}
    ${crystal(252, 130, 0.62, 14)}
    ${crystal(71, 152, 0.82, -18)}
    ${crystal(158, 247, 0.78, 12)}
    ${crystal(185, 240, 0.46, -30)}

    ${face(160, 176)}

    ${sparkle(51, 70, 8.5, '#FFE49A')}
    ${sparkle(252, 59, 7, '#FFFFFF')}
    ${sparkle(259, 211, 6.5, '#FFF2B8')}
    ${sparkle(55, 217, 5, '#FFEFC0')}
    <circle cx="268" cy="96" r="2.6" fill="#FFE49A" stroke="none"/>
    <circle cx="48" cy="116" r="2.2" fill="#FFFFFF" stroke="none"/>
    <circle cx="272" cy="174" r="2.2" fill="#FFF2B8" stroke="none"/>

    ${sugarBit(47, 185, 4.4, -18, '#FFE8A0', 0.9)}
    ${sugarBit(266, 229, 4.6, 22, '#FFF0B8', 0.9)}
    ${sugarBit(234, 269, 3.6, -20, '#FFD574', 0.9)}
    ${sugarBit(68, 249, 3.4, 28, '#FFE8A0', 0.85)}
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
