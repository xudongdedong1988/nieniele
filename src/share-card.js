/**
 * 「今日脆响」分享卡：纯 Canvas 2D 画的 1080×1350（4:5）图片。
 * 零依赖、零网络请求、离线可生成；文字与图只来自页面自己的数据与手写 SVG。
 */
import { buildCrackNetwork } from './crispy-fx.js';

export const SHARE_CARD_WIDTH = 1080;
export const SHARE_CARD_HEIGHT = 1350;

const INK = '#3E2D27';
const INK_SOFT = '#786359';
const ACCENT_DEEP = '#8A4A12';
const BUTTER = '#FFD76E';
const CARD_PAPER = '#FFFCF4';

export const CARD_FONTS = {
  display: '"Yuanti SC", "Hiragino Maru Gothic ProN", "YouYuan", "PingFang SC", "Microsoft YaHei", "Noto Sans SC", sans-serif',
  sans: '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans SC", sans-serif',
};

/** 分享卡上的纯文案 / 文件名。0 只时也不编造数字。 */
export function buildShareCardModel({ count = 0, date = '', url = '' } = {}) {
  const numeric = Number(count);
  const safe = Number.isFinite(numeric) ? Math.max(0, Math.floor(numeric)) : 0;
  const cleanDate = /^\d{4}-\d{2}-\d{2}$/.test(String(date)) ? String(date) : '';
  const [, month = '', day = ''] = cleanDate.split('-');
  const dateChip = month && day ? `${Number(month)}.${Number(day)}` : '';
  const cleanUrl = String(url || '')
    .replace(/^https?:\/\//i, '')
    .replace(/\/+$/, '');
  const hasCount = safe > 0;
  return {
    count: safe,
    date: cleanDate,
    dateChip,
    dateLong: cleanDate ? cleanDate.replaceAll('-', '.') : '',
    headline: hasCount ? '咔嚓一下，烦恼碎掉。' : '来听个响，把烦恼捏碎。',
    note: hasCount ? `今天已经捏碎了 ${safe} 只脆皮捏捏` : '今天还没开敲，第一声咔嚓等你来',
    urlText: cleanUrl,
    filename: `nieniele-crisp-${cleanDate || 'today'}-${safe}.png`,
  };
}

function pathRoundRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function roundedRect(ctx, x, y, width, height, radius, fill, stroke = null, lineWidth = 0) {
  pathRoundRect(ctx, x, y, width, height, radius);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function sparkle(ctx, x, y, radius, color, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.quadraticCurveTo(x, y, x, y + radius);
  ctx.quadraticCurveTo(x, y, x - radius, y);
  ctx.quadraticCurveTo(x, y, x, y - radius);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** 手动加字距：不依赖 ctx.letterSpacing（Safari 旧版没有）。 */
function spacedText(ctx, text, x, y, spacing) {
  let cursor = x;
  for (const char of text) {
    ctx.fillText(char, cursor, y);
    cursor += ctx.measureText(char).width + spacing;
  }
  return cursor;
}

function drawBackground(ctx) {
  const bg = ctx.createLinearGradient(0, 0, SHARE_CARD_WIDTH, SHARE_CARD_HEIGHT);
  bg.addColorStop(0, '#FFF9EB');
  bg.addColorStop(0.55, '#FFEBC2');
  bg.addColorStop(1, '#FFD995');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, SHARE_CARD_WIDTH, SHARE_CARD_HEIGHT);

  // 柔和的底纹色块 + 糖霜小点
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(930, 170, 310, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = '#FFC66B';
  ctx.beginPath();
  ctx.arc(80, 1230, 260, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.fillStyle = 'rgba(138, 74, 18, 0.16)';
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 6; col++) {
      ctx.beginPath();
      ctx.arc(84 + col * 30, 92 + row * 30, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawHeader(ctx, model, fonts) {
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  // 品牌
  ctx.fillStyle = INK;
  ctx.font = `900 62px ${fonts.display}`;
  ctx.fillText('捏捏乐', 112, 174);
  ctx.fillStyle = ACCENT_DEEP;
  ctx.font = `800 21px ${fonts.sans}`;
  spacedText(ctx, 'SOFTLY SQUISHY', 116, 214, 4.2);

  // 日期胶囊
  const chipText = model.dateChip || '今日';
  ctx.font = `900 42px ${fonts.display}`;
  const chipWidth = Math.max(138, ctx.measureText(chipText).width + 64);
  const chipX = 968 - chipWidth;
  roundedRect(ctx, chipX, 108, chipWidth, 78, 39, BUTTER, INK, 4);
  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  ctx.fillText(chipText, chipX + chipWidth / 2, 163);
  ctx.textAlign = 'left';

  // 分隔线
  ctx.save();
  ctx.strokeStyle = 'rgba(62, 45, 39, 0.16)';
  ctx.lineWidth = 3;
  ctx.setLineDash([9, 9]);
  ctx.beginPath();
  ctx.moveTo(112, 248);
  ctx.lineTo(968, 248);
  ctx.stroke();
  ctx.restore();
}

function drawCountBlock(ctx, model, fonts) {
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  ctx.fillStyle = ACCENT_DEEP;
  ctx.font = `900 80px ${fonts.display}`;
  ctx.fillText('今日脆响', 108, 356);

  // 大数字：位数多了就自动缩到左边这一列的宽度里
  const text = String(model.count);
  let size = 336;
  ctx.font = `900 ${size}px ${fonts.display}`;
  const natural = ctx.measureText(text).width;
  const maxWidth = 344;
  if (natural > maxWidth) {
    size = Math.max(150, Math.floor(size * (maxWidth / natural)));
    ctx.font = `900 ${size}px ${fonts.display}`;
  }
  const numberWidth = ctx.measureText(text).width;
  const baseline = 690;
  ctx.fillStyle = INK;
  ctx.fillText(text, 104, baseline);

  // 单位「只」：贴着数字右边，基线略抬
  ctx.font = `900 86px ${fonts.display}`;
  ctx.fillStyle = ACCENT_DEEP;
  ctx.fillText('只', 104 + numberWidth + 22, baseline - 8);

  // 数字下的一条手绘感下划线
  ctx.save();
  ctx.strokeStyle = BUTTER;
  ctx.lineWidth = 16;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(112, 724);
  ctx.quadraticCurveTo(250, 740, 350, 722);
  ctx.stroke();
  ctx.restore();
}

function drawShardConfetti(ctx, x, y, size, angle, fill) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(-size * 0.55, -size * 0.2);
  ctx.lineTo(size * 0.15, -size * 0.55);
  ctx.lineTo(size * 0.6, size * 0.05);
  ctx.lineTo(size * 0.25, size * 0.5);
  ctx.lineTo(-size * 0.48, size * 0.34);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-size * 0.32, -size * 0.08);
  ctx.lineTo(size * 0.1, -size * 0.3);
  ctx.strokeStyle = '#FFF5D6';
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.restore();
}

/** 画在糖壳肩部的裂纹：过滤掉落入脸部区域（眼/嘴）的点，避免盖住表情。 */
function drawShoulderCracks(ctx, count) {
  const origin = { x: 102, y: 110 };
  const net = buildCrackNetwork({ origin, level: 2, seed: 7001 + count * 31 });
  const scale = 498 / 320;
  const inFaceZone = (pt) => {
    const gx = pt.x + net.origin.x;
    const gy = pt.y + net.origin.y;
    return gx > 96 && gx < 224 && gy > 150 && gy < 226;
  };
  const keep = (item) => Array.isArray(item.points) && !item.points.some(inFaceZone);

  ctx.save();
  ctx.translate(505 + net.origin.x * scale, 236 + net.origin.y * scale);
  ctx.scale(scale, scale);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // 先画高光折射边，再画深琥珀裂口与粉芯细缝
  for (const b of net.branches.filter(keep)) {
    ctx.strokeStyle = 'rgba(255, 244, 204, 0.85)';
    ctx.lineWidth = 0.85;
    ctx.stroke(new Path2D(b.lineD));
  }
  for (const m of net.mains.filter(keep)) {
    ctx.fillStyle = 'rgba(84, 38, 12, 0.82)';
    ctx.fill(new Path2D(m.d));
    ctx.strokeStyle = 'rgba(255, 244, 204, 0.88)';
    ctx.lineWidth = 0.9;
    ctx.stroke(new Path2D(m.lineD));
  }
  ctx.restore();
}

function drawCrunchSticker(ctx, fonts) {
  ctx.save();
  ctx.translate(566, 274);
  ctx.rotate((-11 * Math.PI) / 180);
  roundedRect(ctx, -70 + 5, -26 + 6, 140, 52, 14, INK);
  roundedRect(ctx, -70, -26, 140, 52, 14, BUTTER, INK, 4);
  ctx.fillStyle = INK;
  ctx.font = `900 28px ${fonts.display}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('CRUNCH!', 0, 2);
  ctx.restore();
}

function drawArt(ctx, artImage, model, fonts) {
  // 舞台下方的椭圆影子，让桃子落在卡面上
  ctx.save();
  ctx.fillStyle = 'rgba(138, 74, 18, 0.13)';
  ctx.beginPath();
  ctx.ellipse(748, 756, 184, 30, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.drawImage(artImage, 505, 236, 498, 498);

  if (model.count > 0) drawShoulderCracks(ctx, model.count);

  // 地面焦糖糖壳纸屑：让画面一眼是“碎糖壳”，不是普通软桃
  drawShardConfetti(ctx, 552, 754, 28, -0.4, '#F5C35D');
  drawShardConfetti(ctx, 612, 774, 20, 0.5, '#E09632');
  drawShardConfetti(ctx, 664, 768, 15, -0.9, '#FFD978');
  drawShardConfetti(ctx, 846, 772, 18, 0.7, '#F5C35D');
  drawShardConfetti(ctx, 904, 754, 29, 0.32, '#E09632');
  drawShardConfetti(ctx, 954, 772, 17, -0.6, '#FFD978');

  drawCrunchSticker(ctx, fonts);

  // 糖霜闪光
  sparkle(ctx, 954, 304, 24, BUTTER, 0.95);
  sparkle(ctx, 520, 552, 16, '#FFFFFF', 0.9);
  sparkle(ctx, 984, 610, 14, ACCENT_DEEP, 0.35);
  sparkle(ctx, 566, 318, 11, '#FFFFFF', 0.95);
}

function drawBottom(ctx, model, fonts) {
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  // 一句有记忆点的收尾
  ctx.fillStyle = INK;
  ctx.font = `900 62px ${fonts.display}`;
  ctx.fillText(model.headline, 110, 888);

  ctx.fillStyle = INK_SOFT;
  ctx.font = `500 30px ${fonts.sans}`;
  ctx.fillText(model.note, 112, 944);

  // 分隔线
  ctx.save();
  ctx.strokeStyle = 'rgba(62, 45, 39, 0.16)';
  ctx.lineWidth = 3;
  ctx.setLineDash([9, 9]);
  ctx.beginPath();
  ctx.moveTo(112, 1002);
  ctx.lineTo(968, 1002);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = ACCENT_DEEP;
  ctx.font = `800 30px ${fonts.sans}`;
  ctx.fillText('把这一声脆响，分给朋友', 112, 1064);

  // 网址按钮
  roundedRect(ctx, 112, 1092, 856, 102, 51, INK);
  ctx.fillStyle = '#FFF7EC';
  ctx.font = `700 36px ${fonts.sans}`;
  ctx.textBaseline = 'middle';
  ctx.fillText(model.urlText, 158, 1145);

  // 右上角小圆箭头
  ctx.fillStyle = BUTTER;
  ctx.beginPath();
  ctx.arc(914, 1143, 33, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.font = `900 42px ${fonts.sans}`;
  ctx.textAlign = 'center';
  ctx.fillText('↗', 914, 1145);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'rgba(120, 99, 89, 0.85)';
  ctx.font = `600 24px ${fonts.sans}`;
  ctx.fillText('打开就能捏 · 不用登录 · 只记在这台设备', 540, 1258);
}

/**
 * 把分享卡画到 ctx 上。artImage 必须是已经加载完成的 SVG 图片。
 * 不碰 DOM，方便在浏览器测试里复用。
 */
export function drawShareCard(ctx, { model, artImage, fonts = CARD_FONTS }) {
  const { width, height } = { width: SHARE_CARD_WIDTH, height: SHARE_CARD_HEIGHT };
  ctx.save();
  ctx.clearRect(0, 0, width, height);

  drawBackground(ctx);

  // 拍立得式纸卡
  ctx.save();
  ctx.shadowColor = 'rgba(88, 48, 16, 0.24)';
  ctx.shadowBlur = 38;
  ctx.shadowOffsetY = 18;
  roundedRect(ctx, 46, 46, 988, 1258, 64, CARD_PAPER, INK, 5);
  ctx.restore();
  roundedRect(ctx, 46, 46, 988, 1258, 64, null, INK, 5);

  ctx.save();
  pathRoundRect(ctx, 50, 50, 980, 1250, 60);
  ctx.clip();
  drawHeader(ctx, model, fonts);
  drawCountBlock(ctx, model, fonts);
  drawArt(ctx, artImage, model, fonts);
  drawBottom(ctx, model, fonts);
  ctx.restore();

  ctx.restore();
}

/** 给页面用的包装：canvas → PNG Blob（不下载、不上传）。 */
export async function renderShareCardBlob({ model, artSvg, fonts = CARD_FONTS }) {
  if (typeof document === 'undefined') throw new Error('分享卡只能在浏览器里画');
  if (!artSvg) throw new Error('分享卡缺少角色素材');
  const canvas = document.createElement('canvas');
  canvas.width = SHARE_CARD_WIDTH;
  canvas.height = SHARE_CARD_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('当前浏览器不支持 Canvas');

  // 把 SVG 当图片画：不经过网络，也不会污染 canvas。
  const svgUrl = URL.createObjectURL(new Blob([artSvg], { type: 'image/svg+xml;charset=utf-8' }));
  let artImage;
  try {
    artImage = await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('分享卡角色素材加载失败'));
      img.src = svgUrl;
    });
  } finally {
    URL.revokeObjectURL(svgUrl);
  }

  drawShareCard(ctx, { model, artImage, fonts });

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('分享卡生成失败'));
    }, 'image/png');
  });
}
