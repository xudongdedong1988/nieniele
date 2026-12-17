/**
 * 捏捏乐 · 角色美术与主题色
 * 纯数据 ES module：浏览器与 Node 都可直接 import，无 DOM 依赖、无副作用。
 * 五只手写内联 SVG 共用同一套笔触、脸部比例与果冻高光；
 * 所有 id 带角色前缀，根 svg 之外不依赖任何外部资源。
 */

export const DEFAULT_SQUISHY_ID = 'peach';

const INK = '#4A342E';

/* ------------------------------------------------------------------ */
/* 共用脸部：两只 sq-eye、两团 sq-blush、两张 sq-mouth（rest / o）      */
/* ------------------------------------------------------------------ */

function face(cx, cy, { blush = '#FF7F9F', blushOpacity = 0.44, mouth = '#7A3C47' } = {}) {
  const ll = cx - 37;
  const rr = cx + 37;
  const bl = cx - 66;
  const br = cx + 66;
  const by = cy + 28;

  // 圆嘴：以 (cx, cy + 21.5) 为中心的小椭圆，顶部在 cy + 9，底部在 cy + 34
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
      <ellipse class="sq-blush sq-blush--left" cx="${bl}" cy="${by}" rx="19.5" ry="10.5" transform="rotate(-8 ${bl} ${by})" fill="${blush}" opacity="${blushOpacity}" stroke="none"/>
      <ellipse class="sq-blush sq-blush--right" cx="${br}" cy="${by}" rx="19.5" ry="10.5" transform="rotate(8 ${br} ${by})" fill="${blush}" opacity="${blushOpacity}" stroke="none"/>
      <path class="sq-mouth sq-mouth--rest" d="M ${cx - 12} ${cy + 17} Q ${cx} ${cy + 29} ${cx + 12} ${cy + 17}" fill="none" stroke="${INK}" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round"/>
      <path class="sq-mouth sq-mouth--o" d="${oMouth}" fill="${mouth}" stroke="${INK}" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round" opacity="0"/>
    </g>`;
}

/* 四角小星点（无描边，Q 控制点收在中心，形成软糖感的凹边） */
function sparkle(x, y, r, fill, opacity = 1) {
  return `<path d="M ${x} ${y - r} Q ${x} ${y} ${x + r} ${y} Q ${x} ${y} ${x} ${y + r} Q ${x} ${y} ${x - r} ${y} Q ${x} ${y} ${x} ${y - r} Z" fill="${fill}" opacity="${opacity}" stroke="none"/>`;
}

/* ------------------------------------------------------------------ */
/* 1. 桃气包 PEACHY — 蜜桃粉 / 珊瑚橘 / 嫩叶绿                         */
/* ------------------------------------------------------------------ */

const PEACH_BODY =
  'M 160 96 C 143 66 111 52 86 60 C 52 70 44 108 52 150 C 60 196 97 240 144 270 ' +
  'C 153 277 167 277 176 270 C 223 240 260 196 268 150 C 276 108 268 70 234 60 ' +
  'C 209 52 177 66 160 96 Z';

const PEACH_ART = `
<svg class="squishy-art" viewBox="0 0 320 320" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
  <defs>
    <radialGradient id="peach-body-grad" cx="34%" cy="24%" r="88%">
      <stop offset="0" stop-color="#FFE4C7"/>
      <stop offset="0.34" stop-color="#FFBBA9"/>
      <stop offset="0.68" stop-color="#FF8FA7"/>
      <stop offset="1" stop-color="#ED6A90"/>
    </radialGradient>
    <linearGradient id="peach-leaf-grad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#D0EE9C"/>
      <stop offset="1" stop-color="#6DBF83"/>
    </linearGradient>
    <linearGradient id="peach-leaf-grad-b" x1="1" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#C8EA94"/>
      <stop offset="1" stop-color="#7BC48A"/>
    </linearGradient>
    <linearGradient id="peach-stem-grad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#B28354"/>
      <stop offset="1" stop-color="#7B4E2E"/>
    </linearGradient>
    <linearGradient id="peach-mouth-grad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#672F39"/>
      <stop offset="1" stop-color="#9E4F5D"/>
    </linearGradient>
    <radialGradient id="peach-shade-grad" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#D94A7D" stop-opacity=".4"/>
      <stop offset="0.55" stop-color="#D94A7D" stop-opacity=".2"/>
      <stop offset="1" stop-color="#D94A7D" stop-opacity="0"/>
    </radialGradient>
    <clipPath id="peach-body-clip"><path d="${PEACH_BODY}"/></clipPath>
  </defs>
  <g stroke="#4A342E" stroke-width="5.5" stroke-linejoin="round" stroke-linecap="round">
    <path d="M 154 98 C 151 84 151 72 157 62 C 161 56 170 58 171 65 C 172 77 169 87 166 98 Z" fill="url(#peach-stem-grad)" stroke-width="4.6"/>
    <path d="M 164 73 C 178 46 211 31 238 39 C 235 64 211 84 178 81 C 171 80 166 77 164 73 Z" fill="url(#peach-leaf-grad)" stroke-width="4.8"/>
    <path d="M 174 73 C 190 61 209 51 228 45" fill="none" stroke="#4E875A" stroke-width="3.2"/>
    <path d="M 156 73 C 146 52 123 41 101 47 C 104 67 125 83 149 80 C 154 79 156 77 156 73 Z" fill="url(#peach-leaf-grad-b)" stroke-width="4.8"/>
    <path d="M 148 74 C 137 64 123 55 109 51" fill="none" stroke="#4E875A" stroke-width="3.2"/>

    <path d="${PEACH_BODY}" fill="url(#peach-body-grad)" stroke="none"/>
    <g clip-path="url(#peach-body-clip)" stroke="none">
      <ellipse cx="212" cy="228" rx="70" ry="50" transform="rotate(-30 212 228)" fill="url(#peach-shade-grad)"/>
      <ellipse class="sq-gloss" cx="99" cy="103" rx="32" ry="14" transform="rotate(-28 99 103)" fill="#FFFFFF" opacity=".58"/>
      <circle cx="76" cy="124" r="5.5" fill="#FFFFFF" opacity=".62"/>
      <path d="M 238 202 C 246 216 244 232 236 245" fill="none" stroke="#FFFFFF" stroke-width="6" opacity=".24"/>
    </g>
    <path d="${PEACH_BODY}" fill="none"/>
    <path d="M 155 99 C 152 109 148 116 142 122" fill="none" stroke="#953E58" stroke-width="3.4" opacity=".5"/>
    <path d="M 165 99 C 168 109 172 116 178 122" fill="none" stroke="#953E58" stroke-width="3.4" opacity=".5"/>

    ${face(160, 176, { blush: '#FF6F94', mouth: 'url(#peach-mouth-grad)' })}

    ${sparkle(51, 70, 8.5, '#FFD36E')}
    ${sparkle(252, 59, 7, '#FFFFFF')}
    <circle cx="268" cy="96" r="2.6" fill="#FFD36E" stroke="none"/>
    <circle cx="48" cy="116" r="2.2" fill="#FFFFFF" stroke="none"/>
  </g>
</svg>`.trim();

/* ------------------------------------------------------------------ */
/* 2. 糯糯团子 MOCHI — 奶油白 / 樱粉 / 抹茶绿                          */
/* ------------------------------------------------------------------ */

const MOCHI_BODY =
  'M 160 106 C 115 106 74 125 59 165 C 45 204 55 247 94 268 C 121 281 199 281 226 268 ' +
  'C 265 247 275 204 261 165 C 246 125 205 106 160 106 Z';

const MOCHI_ART = `
<svg class="squishy-art" viewBox="0 0 320 320" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
  <defs>
    <radialGradient id="mochi-body-grad" cx="35%" cy="24%" r="92%">
      <stop offset="0" stop-color="#FFFFFF"/>
      <stop offset="0.42" stop-color="#FFFBF4"/>
      <stop offset="0.75" stop-color="#FFEFE4"/>
      <stop offset="1" stop-color="#F8DACF"/>
    </radialGradient>
    <linearGradient id="mochi-ear-pink" x1="0" y1="0" x2="0.8" y2="1">
      <stop offset="0" stop-color="#FFE6F0"/>
      <stop offset="0.55" stop-color="#FFC8DC"/>
      <stop offset="1" stop-color="#FFACC9"/>
    </linearGradient>
    <linearGradient id="mochi-leaf-grad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#D5EFA6"/>
      <stop offset="1" stop-color="#7EC48E"/>
    </linearGradient>
    <linearGradient id="mochi-leaf-grad-b" x1="1" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#CDEBA0"/>
      <stop offset="1" stop-color="#89CB95"/>
    </linearGradient>
    <linearGradient id="mochi-mouth-grad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#672F3F"/>
      <stop offset="1" stop-color="#A05770"/>
    </linearGradient>
    <radialGradient id="mochi-shade-grad" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#F0BCC5" stop-opacity=".72"/>
      <stop offset="0.55" stop-color="#F0BCC5" stop-opacity=".38"/>
      <stop offset="1" stop-color="#F0BCC5" stop-opacity="0"/>
    </radialGradient>
    <clipPath id="mochi-body-clip"><path d="${MOCHI_BODY}"/></clipPath>
  </defs>
  <g stroke="#4A342E" stroke-width="5.5" stroke-linejoin="round" stroke-linecap="round">
    <path d="M 98 126 C 83 100 66 73 67 51 C 68 34 87 29 99 41 C 117 60 129 91 138 119 C 124 125 111 130 98 126 Z" fill="url(#mochi-body-grad)"/>
    <path d="M 105 110 C 94 90 81 67 81 54 C 82 45 92 44 98 51 C 112 67 123 89 130 110 C 121 115 113 114 105 110 Z" fill="url(#mochi-ear-pink)" stroke="none"/>
    <ellipse cx="96" cy="60" rx="4.6" ry="9" transform="rotate(-22 96 60)" fill="#FFFFFF" opacity=".6" stroke="none"/>
    <path d="M 222 126 C 237 100 254 73 253 51 C 252 34 233 29 221 41 C 203 60 191 91 182 119 C 196 125 209 130 222 126 Z" fill="url(#mochi-body-grad)"/>
    <path d="M 215 110 C 226 90 239 67 239 54 C 238 45 228 44 222 51 C 208 67 197 89 190 110 C 199 115 207 114 215 110 Z" fill="url(#mochi-ear-pink)" stroke="none"/>
    <ellipse cx="224" cy="60" rx="4.6" ry="9" transform="rotate(22 224 60)" fill="#FFFFFF" opacity=".6" stroke="none"/>

    <path d="${MOCHI_BODY}" fill="url(#mochi-body-grad)" stroke="none"/>
    <g clip-path="url(#mochi-body-clip)" stroke="none">
      <ellipse cx="191" cy="249" rx="92" ry="52" fill="url(#mochi-shade-grad)"/>
      <ellipse class="sq-gloss" cx="99" cy="150" rx="28" ry="12" transform="rotate(-30 99 150)" fill="#FFFFFF" opacity=".95"/>
      <circle cx="73" cy="173" r="5.5" fill="#FFFFFF" opacity=".8"/>
      <path d="M 235 185 C 247 204 247 225 236 242" fill="none" stroke="#FFFFFF" stroke-width="6" opacity=".5"/>
    </g>
    <path d="${MOCHI_BODY}" fill="none"/>

    <path d="M 160 110 C 159 101 160 92 162 84" fill="none" stroke-width="4.6"/>
    <path d="M 162 86 C 170 72 185 65 198 68 C 195 84 180 94 166 93 Z" fill="url(#mochi-leaf-grad)" stroke-width="4.4"/>
    <path d="M 158 88 C 153 72 137 63 124 66 C 127 82 141 94 155 93 Z" fill="url(#mochi-leaf-grad-b)" stroke-width="4.4"/>
    <path d="M 168 84 C 174 78 182 73 190 71" fill="none" stroke="#5A9C67" stroke-width="2.6"/>
    <path d="M 152 86 C 145 77 137 72 131 70" fill="none" stroke="#5A9C67" stroke-width="2.6"/>

    ${face(160, 180, { blush: '#FF7FA5', mouth: 'url(#mochi-mouth-grad)' })}

    ${sparkle(56, 96, 7.5, '#B9DEA2')}
    ${sparkle(264, 116, 7, '#FFB7CF')}
    <circle cx="49" cy="122" r="2.6" fill="#FFD36E" stroke="none"/>
    <circle cx="264" cy="150" r="2.4" fill="#FFFFFF" stroke="none"/>
  </g>
</svg>`.trim();

/* ------------------------------------------------------------------ */
/* 3. 脆脆吐司 TOASTY — 黄油黄 / 焦糖橙 / 烤棕                         */
/* ------------------------------------------------------------------ */

const TOAST_CRUST =
  'M 160 94 C 150 68 128 46 105 46 C 82 46 65 60 65 81 C 51 91 46 109 46 131 ' +
  'L 46 235 C 46 266 68 286 99 286 L 221 286 C 252 286 274 266 274 235 ' +
  'L 274 131 C 274 109 269 91 255 81 C 255 60 238 46 215 46 ' +
  'C 192 46 170 68 160 94 Z';

const TOAST_CRUMB =
  'M 160 115 C 152 92 134 70 112 69 C 95 68 82 80 82 99 C 68 108 61 123 61 141 ' +
  'L 61 232 C 61 253 78 268 99 268 L 221 268 C 242 268 259 253 259 232 ' +
  'L 259 141 C 259 123 252 108 238 99 C 238 80 225 68 208 69 ' +
  'C 186 70 168 92 160 115 Z';

const TOAST_ART = `
<svg class="squishy-art" viewBox="0 0 320 320" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
  <defs>
    <radialGradient id="toast-crust-grad" cx="30%" cy="18%" r="92%">
      <stop offset="0" stop-color="#F6D08D"/>
      <stop offset="0.45" stop-color="#E8AF66"/>
      <stop offset="0.8" stop-color="#D18B45"/>
      <stop offset="1" stop-color="#B9703A"/>
    </radialGradient>
    <radialGradient id="toast-crumb-grad" cx="40%" cy="30%" r="88%">
      <stop offset="0" stop-color="#FFF7CE"/>
      <stop offset="0.45" stop-color="#FFEA9F"/>
      <stop offset="0.8" stop-color="#FFD77D"/>
      <stop offset="1" stop-color="#F5BD5E"/>
    </radialGradient>
    <linearGradient id="toast-butter-grad" x1="0" y1="0" x2="0.8" y2="1">
      <stop offset="0" stop-color="#FFF9BB"/>
      <stop offset="0.55" stop-color="#FFE675"/>
      <stop offset="1" stop-color="#F5C33D"/>
    </linearGradient>
    <linearGradient id="toast-mouth-grad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#5F3321"/>
      <stop offset="1" stop-color="#945B39"/>
    </linearGradient>
    <radialGradient id="toast-shade-grad" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#DE9B45" stop-opacity=".42"/>
      <stop offset="0.55" stop-color="#DE9B45" stop-opacity=".2"/>
      <stop offset="1" stop-color="#DE9B45" stop-opacity="0"/>
    </radialGradient>
    <clipPath id="toast-body-clip"><path d="${TOAST_CRUST}"/></clipPath>
    <clipPath id="toast-crumb-clip"><path d="${TOAST_CRUMB}"/></clipPath>
  </defs>
  <g stroke="#4A342E" stroke-width="5.5" stroke-linejoin="round" stroke-linecap="round">
    <path d="${TOAST_CRUST}" fill="url(#toast-crust-grad)" stroke="none"/>
    <g clip-path="url(#toast-body-clip)" stroke="none">
      <path d="M 54 300 C 88 258 190 268 273 300 Z" fill="#91501F" opacity=".18"/>
      <path d="M 78 76 C 90 58 109 51 127 51" fill="none" stroke="#FFE6B3" stroke-width="6" opacity=".5"/>
      <path d="M 55 236 C 55 252 64 264 79 271" fill="none" stroke="#FFE0A4" stroke-width="4.5" opacity=".35"/>
    </g>
    <path d="${TOAST_CRUST}" fill="none"/>

    <path d="${TOAST_CRUMB}" fill="url(#toast-crumb-grad)" stroke="#9E5D2D" stroke-width="3.8"/>
    <g clip-path="url(#toast-crumb-clip)" stroke="none">
      <ellipse cx="199" cy="238" rx="63" ry="30" fill="url(#toast-shade-grad)"/>
      <ellipse class="sq-gloss" cx="106" cy="108" rx="30" ry="12" transform="rotate(-28 106 108)" fill="#FFFDF0" opacity=".48"/>
      <ellipse cx="96" cy="131" rx="5.4" ry="3.7" transform="rotate(-16 96 131)" fill="#D99642" opacity=".55"/>
      <ellipse cx="230" cy="132" rx="5.8" ry="4" transform="rotate(22 230 132)" fill="#D99642" opacity=".55"/>
      <ellipse cx="87" cy="182" rx="4.1" ry="3" transform="rotate(-10 87 182)" fill="#D99642" opacity=".5"/>
      <ellipse cx="240" cy="190" rx="4.4" ry="3.2" transform="rotate(10 240 190)" fill="#D99642" opacity=".5"/>
      <ellipse cx="100" cy="245" rx="5.4" ry="4" transform="rotate(10 100 245)" fill="#D99642" opacity=".5"/>
      <ellipse cx="219" cy="243" rx="6.2" ry="4.2" transform="rotate(-12 219 243)" fill="#D99642" opacity=".5"/>
      <ellipse cx="211" cy="109" rx="3.5" ry="2.6" fill="#D99642" opacity=".45"/>
      <ellipse cx="133" cy="249" rx="3.2" ry="2.4" fill="#D99642" opacity=".45"/>
    </g>

    <path d="M 138 83 C 138 79 141 76 146 75 L 182 71 C 188 70 192 74 193 79 L 196 96 C 197 101 194 104 189 105 L 185 106 C 185 112 188 117 185 121 C 181 126 174 123 174 115 L 173 108 C 172 104 168 103 166 106 C 164 109 165 113 166 117 L 168 122 C 170 128 168 133 161 133 C 154 134 150 129 150 123 L 151 113 C 152 108 147 105 144 108 C 141 110 139 112 137 110 C 135 108 134 104 134 100 L 134 91 C 134 87 136 84 138 83 Z" fill="url(#toast-butter-grad)" stroke-width="4.6"/>
    <path d="M 145 84 C 157 81 170 78 181 78" fill="none" stroke="#FFFDF0" stroke-width="4.5" opacity=".6" stroke-linecap="round"/>
    <circle cx="146" cy="92" r="2.4" fill="#FFFFFF" opacity=".7" stroke="none"/>

    ${face(160, 180, { blush: '#F28E6E', mouth: 'url(#toast-mouth-grad)' })}

    ${sparkle(263, 53, 7, '#FFD36E')}
    ${sparkle(54, 61, 6, '#FFD36E')}
    <circle cx="266" cy="73" r="2.2" fill="#FFFFFF" stroke="none"/>
    <circle cx="51" cy="81" r="2" fill="#FFFFFF" stroke="none"/>
  </g>
</svg>`.trim();

/* ------------------------------------------------------------------ */
/* 4. 嘟嘟布丁 PUDDING — 蛋奶黄 / 焦糖棕 / 奶油白                       */
/* ------------------------------------------------------------------ */

const PUDDING_BODY =
  'M 93 130 C 95 104 124 88 160 88 C 196 88 225 104 227 130 C 231 160 243 198 250 226 ' +
  'C 256 246 234 260 160 260 C 86 260 64 246 70 226 C 77 198 89 160 93 130 Z';

const PUDDING_WAVE =
  'M 40 140 C 58 141 70 146 82 152 C 95 159 101 134 115 135 C 131 136 132 159 143 162 ' +
  'C 155 165 158 144 166 141 C 175 138 180 162 191 164 C 202 166 205 143 215 141 ' +
  'C 227 139 231 154 242 153 C 251 152 258 143 280 139';

const PUDDING_CAP = PUDDING_WAVE + ' L 280 56 L 40 56 Z';

const PUDDING_ART = `
<svg class="squishy-art" viewBox="0 0 320 320" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
  <defs>
    <radialGradient id="pudding-body-grad" cx="36%" cy="28%" r="88%">
      <stop offset="0" stop-color="#FFF9D5"/>
      <stop offset="0.45" stop-color="#FFEA9C"/>
      <stop offset="0.8" stop-color="#FBD367"/>
      <stop offset="1" stop-color="#EAB24F"/>
    </radialGradient>
    <radialGradient id="pudding-caramel-grad" cx="32%" cy="10%" r="92%">
      <stop offset="0" stop-color="#D99A50"/>
      <stop offset="0.5" stop-color="#AF652C"/>
      <stop offset="1" stop-color="#82421D"/>
    </radialGradient>
    <radialGradient id="pudding-plate-grad" cx="40%" cy="20%" r="90%">
      <stop offset="0" stop-color="#FFFFFF"/>
      <stop offset="0.6" stop-color="#FFF6E6"/>
      <stop offset="1" stop-color="#F4DDBF"/>
    </radialGradient>
    <radialGradient id="pudding-cherry-grad" cx="35%" cy="28%" r="75%">
      <stop offset="0" stop-color="#FFB0AC"/>
      <stop offset="0.5" stop-color="#F26B7C"/>
      <stop offset="1" stop-color="#D44866"/>
    </radialGradient>
    <linearGradient id="pudding-leaf-grad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#C2E49B"/>
      <stop offset="1" stop-color="#7FBE83"/>
    </linearGradient>
    <linearGradient id="pudding-mouth-grad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#653416"/>
      <stop offset="1" stop-color="#9C5B2D"/>
    </linearGradient>
    <radialGradient id="pudding-shade-grad" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#D98A2F" stop-opacity=".38"/>
      <stop offset="0.55" stop-color="#D98A2F" stop-opacity=".18"/>
      <stop offset="1" stop-color="#D98A2F" stop-opacity="0"/>
    </radialGradient>
    <clipPath id="pudding-body-clip"><path d="${PUDDING_BODY}"/></clipPath>
  </defs>
  <g stroke="#4A342E" stroke-width="5.5" stroke-linejoin="round" stroke-linecap="round">
    <ellipse cx="160" cy="263" rx="108" ry="19" fill="url(#pudding-plate-grad)"/>
    <ellipse cx="160" cy="263" rx="86" ry="12" fill="none" stroke="#C9AA80" stroke-width="3.2" opacity=".8"/>
    <path d="M 90 271 C 104 276 120 279 138 280" fill="none" stroke="#FFFFFF" stroke-width="4.5" opacity=".85"/>

    <path d="${PUDDING_BODY}" fill="url(#pudding-body-grad)" stroke="none"/>
    <g clip-path="url(#pudding-body-clip)" stroke="none">
      <path d="${PUDDING_CAP}" fill="url(#pudding-caramel-grad)"/>
      <path d="${PUDDING_WAVE}" fill="none" stroke="#4A342E" stroke-width="4.8" stroke-linejoin="round" stroke-linecap="round"/>
      <ellipse cx="128" cy="108" rx="25" ry="8" transform="rotate(-18 128 108)" fill="#FFF6D6" opacity=".32"/>
      <path d="M 166 100 C 184 97 200 101 212 110" fill="none" stroke="#FFE0A0" stroke-width="5" opacity=".4"/>
      <ellipse cx="204" cy="240" rx="60" ry="30" fill="url(#pudding-shade-grad)"/>
      <ellipse class="sq-gloss" cx="99" cy="174" rx="6.5" ry="15" transform="rotate(10 99 174)" fill="#FFFFFF" opacity=".5"/>
      <circle cx="101" cy="197" r="2.4" fill="#FFFFFF" opacity=".5"/>
      <path d="M 233 181 C 239 198 242 214 240 228" fill="none" stroke="#FFFFFF" stroke-width="5" opacity=".28"/>
      <ellipse cx="210" cy="248" rx="25" ry="7" transform="rotate(-10 210 248)" fill="#FFFFFF" opacity=".2"/>
    </g>
    <path d="${PUDDING_BODY}" fill="none"/>

    <path d="M 160 55 C 158 45 165 38 176 34" fill="none" stroke="#6D4A2F" stroke-width="4.6"/>
    <path d="M 176 35 C 184 25 199 25 206 33 C 198 42 184 43 176 35 Z" fill="url(#pudding-leaf-grad)" stroke-width="3.6"/>
    <circle cx="160" cy="72" r="20.5" fill="url(#pudding-cherry-grad)"/>
    <ellipse cx="151" cy="63" rx="5" ry="7" transform="rotate(-28 151 63)" fill="#FFFFFF" opacity=".8" stroke="none"/>
    <circle cx="169" cy="80" r="2.2" fill="#FFFFFF" opacity=".55" stroke="none"/>

    ${face(160, 185, { blush: '#F58E5B', mouth: 'url(#pudding-mouth-grad)' })}

    ${sparkle(60, 86, 8, '#FFE38F')}
    ${sparkle(264, 128, 6.5, '#FFFFFF')}
    <circle cx="55" cy="112" r="2.4" fill="#FFE38F" stroke="none"/>
    <circle cx="268" cy="156" r="2.2" fill="#FFFFFF" stroke="none"/>
  </g>
</svg>`.trim();

/* ------------------------------------------------------------------ */
/* 5. 噗噗章鱼 OCTO — 薰衣草紫 / 长春花蓝 / 珊瑚粉                     */
/* ------------------------------------------------------------------ */

const OCTO_BODY =
  'M 160 46 C 218 46 262 86 262 142 C 262 174 247 201 226 217 C 242 226 254 241 253 254 ' +
  'C 252 270 238 278 225 273 C 212 268 207 254 215 240 C 214 236 209 234 205 237 ' +
  'C 202 241 200 246 200 252 C 199 266 189 277 177 276 C 166 275 159 264 160 245 ' +
  'C 161 264 154 275 143 276 C 131 277 121 266 120 252 C 120 246 118 241 115 237 ' +
  'C 111 234 106 236 105 240 C 113 254 108 268 95 273 C 82 278 68 270 67 254 ' +
  'C 66 241 78 226 94 217 C 73 201 58 174 58 142 C 58 86 102 46 160 46 Z';

/* 四只卷卷的触手各带两枚小吸盘 */
const OCTO_SUCKERS = [
  [82, 245, 4.4], [91, 260, 4.2],
  [132, 250, 4.1], [143, 262, 4.2],
  [188, 250, 4.1], [177, 262, 4.2],
  [238, 245, 4.4], [229, 260, 4.2],
];

function octopusSucker(cx, cy, r) {
  return (
    `<g stroke="#7B4E5A" stroke-width="1.8">` +
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#FFD2DC"/>` +
    `<circle cx="${cx}" cy="${cy}" r="${(r * 0.36).toFixed(1)}" fill="#F391AC" stroke="none"/>` +
    `</g>`
  );
}

const OCTO_SUCKER_SVG = OCTO_SUCKERS.map(([x, y, r]) => octopusSucker(x, y, r)).join('\n    ');

const OCTO_ART = `
<svg class="squishy-art" viewBox="0 0 320 320" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
  <defs>
    <radialGradient id="octopus-body-grad" cx="35%" cy="24%" r="88%">
      <stop offset="0" stop-color="#E2DEFF"/>
      <stop offset="0.4" stop-color="#C1BBFA"/>
      <stop offset="0.76" stop-color="#9B94EC"/>
      <stop offset="1" stop-color="#817BDB"/>
    </radialGradient>
    <radialGradient id="octopus-shade-grad" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#655CC0" stop-opacity=".42"/>
      <stop offset="0.55" stop-color="#655CC0" stop-opacity=".2"/>
      <stop offset="1" stop-color="#655CC0" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="octopus-mouth-grad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#473064"/>
      <stop offset="1" stop-color="#7A4A86"/>
    </linearGradient>
    <clipPath id="octopus-body-clip"><path d="${OCTO_BODY}"/></clipPath>
  </defs>
  <g stroke="#4A342E" stroke-width="5.5" stroke-linejoin="round" stroke-linecap="round">
    <path d="${OCTO_BODY}" fill="url(#octopus-body-grad)" stroke="none"/>
    <g clip-path="url(#octopus-body-clip)" stroke="none">
      <ellipse cx="209" cy="214" rx="58" ry="34" fill="url(#octopus-shade-grad)"/>
      <ellipse class="sq-gloss" cx="105" cy="87" rx="30" ry="12" transform="rotate(-28 105 87)" fill="#FFFFFF" opacity=".55"/>
      <circle cx="78" cy="114" r="5.5" fill="#FFFFFF" opacity=".6"/>
      <path d="M 235 146 C 243 163 243 180 236 195" fill="none" stroke="#FFFFFF" stroke-width="6" opacity=".26"/>
      <circle cx="218" cy="90" r="3.4" fill="#EEEBFF" opacity=".6"/>
      <circle cx="231" cy="100" r="2.4" fill="#EEEBFF" opacity=".6"/>
      <circle cx="205" cy="78" r="2.4" fill="#EEEBFF" opacity=".55"/>
    </g>
    <path d="${OCTO_BODY}" fill="none"/>

    ${OCTO_SUCKER_SVG}

    <path d="M 222 93 Q 222 108 237 108 Q 222 108 222 123 Q 222 108 207 108 Q 222 108 222 93 Z" fill="#FFA3B9" stroke-width="3.6"/>

    <g stroke-width="3.2">
      <circle cx="255" cy="72" r="8.5" fill="#EAF7FF" fill-opacity=".7"/>
      <circle cx="264" cy="94" r="4.2" fill="#EAF7FF" fill-opacity=".7"/>
      <circle cx="54" cy="95" r="5.6" fill="#EAF7FF" fill-opacity=".7"/>
      <circle cx="50" cy="111" r="3" fill="#EAF7FF" fill-opacity=".7"/>
    </g>
    <path d="M 250 69 C 252 66 255 66 257 68" fill="none" stroke="#FFFFFF" stroke-width="2" opacity=".9" stroke-linecap="round"/>

    ${face(160, 154, { blush: '#F58CAE', mouth: 'url(#octopus-mouth-grad)' })}

    ${sparkle(50, 78, 6, '#FFD36E')}
    <circle cx="268" cy="58" r="2.2" fill="#FFD36E" stroke="none"/>
  </g>
</svg>`.trim();

/* ------------------------------------------------------------------ */
/* 五只角色（顺序固定：peach → mochi → toast → pudding → octopus）      */
/* ------------------------------------------------------------------ */

export const SQUISHIES = [
  {
    id: 'peach',
    name: '桃气包',
    en: 'PEACHY',
    tagline: '一捏就冒桃气',
    phrases: ['桃气满满！', '软软甜甜～', '坏心情被桃走啦', '啵叽！'],
    theme: {
      accent: '#FF86A8',
      accentDeep: '#B12F5C',
      soft: '#FFE1EA',
      stageA: '#FFF0F4',
      stageB: '#FFD6E2',
      glow: '#FFB6CB',
      confetti: ['#FF86A8', '#FFD36E', '#9FE0C4', '#FFFFFF'],
    },
    art: PEACH_ART,
  },
  {
    id: 'mochi',
    name: '糯糯团子',
    en: 'MOCHI',
    tagline: '软软糯糯，捏一下就化',
    phrases: ['糯叽叽～', '捏捏更软啦', '兔耳抖一抖', '贴贴！'],
    theme: {
      accent: '#F29AB8',
      accentDeep: '#A04369',
      soft: '#FFEAF2',
      stageA: '#FFF4F8',
      stageB: '#FFDCEA',
      glow: '#FFC9DB',
      confetti: ['#F7A8C4', '#A9D6A0', '#FFE6A8', '#FFFFFF'],
    },
    art: MOCHI_ART,
  },
  {
    id: 'toast',
    name: '脆脆吐司',
    en: 'TOASTY',
    tagline: '黄油一融，软到心里',
    phrases: ['酥酥软软～', '黄油融啦', '再捏一口嘛', '叮！出炉啦'],
    theme: {
      accent: '#F2A34F',
      accentDeep: '#8A4B19',
      soft: '#FFEBCB',
      stageA: '#FFF3DE',
      stageB: '#FFD89E',
      glow: '#FFC97A',
      confetti: ['#F3A952', '#FFD976', '#C77A3A', '#FFFFFF'],
    },
    art: TOAST_ART,
  },
  {
    id: 'pudding',
    name: '嘟嘟布丁',
    en: 'PUDDING',
    tagline: '晃呀晃，弹呀弹',
    phrases: ['晃呀晃～', '弹弹弹！', '焦糖最甜啦', '一口软乎乎'],
    theme: {
      accent: '#F6C84F',
      accentDeep: '#7B4314',
      soft: '#FFF4CE',
      stageA: '#FFF9E7',
      stageB: '#FFE9B7',
      glow: '#FFDD87',
      confetti: ['#F6C84F', '#FFDF7F', '#B6662F', '#FFF8E8'],
    },
    art: PUDDING_ART,
  },
  {
    id: 'octopus',
    name: '噗噗章鱼',
    en: 'OCTO',
    tagline: '八只小手手，抱抱你',
    phrases: ['噗噗～', '八只手抱抱', '吸住你啦', '转转小触手'],
    theme: {
      accent: '#8E8CEB',
      accentDeep: '#4A4CA8',
      soft: '#EBE9FF',
      stageA: '#F4F2FF',
      stageB: '#DEDBFF',
      glow: '#C3BEFF',
      confetti: ['#9690F0', '#7FC8E8', '#FFA7B8', '#FFFFFF'],
    },
    art: OCTO_ART,
  },
];

const SQUISHY_INDEX = new Map(SQUISHIES.map((squishy) => [squishy.id, squishy]));

/**
 * 按 id 取角色；找不到（或传入空值）时回退到默认的桃气包。
 */
export function squishyById(id) {
  return SQUISHY_INDEX.get(id) ?? SQUISHIES[0];
}
