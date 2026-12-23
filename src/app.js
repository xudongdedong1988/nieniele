/** 捏捏乐 · 页面交互入口（v1.1 双模式）
 *  负责：捏捏乐 / 脆皮捏捏 两个模式的切换、角色主题、指针与键盘、弹簧、脆壳裂纹与碎裂、
 *  计数与目标、粒子、音效、存储、对话框与分享。 */
import { SQUISHIES, squishyById } from './squishies.js';
import { CRISPY_SQUISHIES, CRISPY_DEFAULT_ID, crispyById } from './crispy.js';
import {
  CRISP_MAX_LEVEL, createCrispState, resetCrispState, crispTap, crispFramePressure, addCrispPressure,
} from './crispy-rules.js';
import {
  DAILY_GOAL, DEEP_HOLD_MS, COMBO_WINDOW_MS,
  dateKey, addSqueeze, addCrispBreak, ensureToday, goalState, favoriteId, buildShareText, formatDateChip,
} from './core.js';
import { readProfile, writeProfile, browserStorage } from './storage.js';
import { createSquishState, stepSquish, isSquishSettled, squishTransform, dragToOffset } from './squish-physics.js';
import { createSquishSound } from './sound.js';
import { createHaptics } from './haptics.js';
import { buildShareCardModel, renderShareCardBlob, CARD_FONTS } from './share-card.js';

const $ = (id) => document.getElementById(id);

const els = {
  soundToggle: $('sound-toggle'),
  soundState: $('sound-state'),
  helpOpen: $('help-open'),
  helpLink: $('help-link'),
  helpDialog: $('help-dialog'),
  helpClose: $('help-close'),
  helpClosePrimary: $('help-close-primary'),
  shareDialog: $('share-dialog'),
  shareText: $('share-text'),
  shareKicker: $('share-kicker'),
  shareTitle: $('share-title'),
  shareCardView: $('share-card-view'),
  shareTextView: $('share-text-view'),
  shareCardImg: $('share-card-img'),
  shareCardLead: $('share-card-lead'),
  shareCardHint: $('share-card-hint'),
  shareCardAction: $('share-card-action'),
  shareCardCopy: $('share-card-copy'),
  heroLineOne: $('hero-line-one'),
  heroLineTwo: $('hero-line-two'),
  eyebrowText: $('eyebrow-text'),
  lede: $('lede'),
  modeSoft: $('mode-soft'),
  modeCrispy: $('mode-crispy'),
  stickerMain: $('sticker-main'),
  squadTitle: $('squad-title'),
  squadMeta: $('squad-meta'),
  stage: $('stage'),
  squishy: $('squishy'),
  shadow: $('squishy-shadow'),
  fx: $('fx-layer'),
  shard: $('shard-layer'),
  hint: $('hint'),
  hintText: $('hint-text'),
  recoat: $('recoat'),
  reaction: $('reaction'),
  combo: $('combo'),
  todayHeading: $('today-heading'),
  todayCount: $('today-count'),
  countUnit: $('count-unit'),
  todayGain: $('today-gain'),
  todayDate: $('today-date'),
  meter: $('meter'),
  meterFill: $('meter-fill'),
  goalText: $('goal-text'),
  statOneLabel: $('stat-one-label'),
  statTwoLabel: $('stat-two-label'),
  favName: $('fav-name'),
  totalCount: $('total-count'),
  totalUnit: $('total-unit'),
  statPanel: $('stat-panel'),
  squad: $('squad'),
  shareCta: $('share-cta'),
  shareSub: $('share-sub'),
  share: $('share'),
  toast: $('toast'),
};

const ids = SQUISHIES.map((s) => s.id);
const crispyIds = CRISPY_SQUISHIES.map((s) => s.id);
const storage = browserStorage();
let profile = readProfile(storage, { today: dateKey(), ids, crispyIds });
if (!ids.includes(profile.character)) profile.character = squishyById(profile.character).id;

const sound = createSquishSound();
const haptics = createHaptics(typeof navigator === 'undefined' ? null : navigator);
const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
let reducedMotion = motionQuery.matches;

const squish = createSquishState();
let isSqueezing = false;
const drag = { x: 0, y: 0, targetX: 0, targetY: 0 };
let rafId = 0;
let lastFrame = 0;

/** 脆皮捏捏的状态：糖壳压力、裂纹等级、是否已碎。 */
const crisp = createCrispState();
let crispOrigin = { x: 160, y: 150 };
let crunchTimer = 0;

/** 当前按住的指针（鼠标 1 个；触摸可多个）。空 = 没在按。 */
const activePointers = new Map();
/** 一次「按压手势」：从第一根手指按下，到最后一根手指离开（或键盘松开）。 */
let gesture = null;
let keyboardHeld = false;

let comboCount = 0;
let lastPressAt = -Infinity;
let comboTimer = 0;
let gainTimer = 0;
let toastTimer = 0;
let celebrateTimer = 0;
let shareBusy = false;
let cardShare = null;
let lastPhrase = '';
let storageWarned = false;

const SVG_NS = 'http://www.w3.org/2000/svg';

const MODE_COPY = {
  soft: {
    eyebrow: '今日份的软乎乎，已就位',
    lineOne: '捏一下，',
    lineTwo: '烦恼软掉。',
    lede: '五只 Q 弹捏捏，按住、拖一拖，再听它<span class="nowrap">「啵叽」</span>一声。两分钟，把紧绷的神经泡进棉花糖里。',
    shareTitle: '把软乎乎分给朋友',
    shareSub: '带上今日的数字和这只捏捏',
  },
  crispy: {
    eyebrow: '今日份的脆响，已就位',
    lineOne: '咔嚓一下，',
    lineTwo: '烦恼碎掉。',
    lede: '糖壳里面，还是那只软乎乎的桃气包。按住它，等裂缝爬满——<span class="nowrap">咔嚓！</span>再揉揉软芯。',
    shareTitle: '把这一声脆响分给朋友',
    shareSub: '带上今日的脆响和这只脆皮',
  },
};

/** 触觉反馈：只在支持震动且音效没关时震一下；不支持或失败都静默。 */
function haptic(kind) {
  if (!profile.sound) return false;
  return haptics.pulse(kind);
}

/* ---------------- 模式 / 角色 / 主题 ---------------- */

function isCrispyMode() {
  return profile.mode === 'crispy';
}

function currentSoftCharacter() {
  return squishyById(profile.character);
}

function currentCrispCharacter() {
  return crispyById(CRISPY_DEFAULT_ID);
}

function characterModeOf(id) {
  return CRISPY_SQUISHIES.some((s) => s.id === id) ? 'crispy' : 'soft';
}

function characterById(id) {
  return SQUISHIES.find((s) => s.id === id) ?? CRISPY_SQUISHIES.find((s) => s.id === id) ?? null;
}

let current = isCrispyMode() ? currentCrispCharacter() : currentSoftCharacter();

function applyTheme(character) {
  const root = document.documentElement;
  const { theme } = character;
  root.style.setProperty('--accent', theme.accent);
  root.style.setProperty('--accent-deep', theme.accentDeep);
  root.style.setProperty('--soft', theme.soft);
  root.style.setProperty('--stage-a', theme.stageA);
  root.style.setProperty('--stage-b', theme.stageB);
  root.style.setProperty('--glow', theme.glow);
  document.body.dataset.character = character.id;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme.stageA);
}

function applyModeCopy() {
  const copy = MODE_COPY[profile.mode] ?? MODE_COPY.soft;
  els.eyebrowText.textContent = copy.eyebrow;
  els.heroLineOne.textContent = copy.lineOne;
  els.heroLineTwo.textContent = copy.lineTwo;
  els.lede.innerHTML = copy.lede;
  els.shareCta.textContent = copy.shareTitle;
  els.shareSub.textContent = copy.shareSub;
  const crisp = profile.mode === 'crispy';
  els.stickerMain.textContent = crisp ? 'CRUNCH!' : 'SOFT!';
  els.squadTitle.textContent = crisp ? '今日脆皮' : '挑一只捏捏';
  els.squadMeta.textContent = crisp ? `${CRISPY_SQUISHIES.length} 只 · 可重复裹壳` : `${SQUISHIES.length} 只软乎乎`;
  document.body.dataset.mode = profile.mode;
}

function syncModeButtons() {
  els.modeSoft.setAttribute('aria-pressed', String(profile.mode === 'soft'));
  els.modeCrispy.setAttribute('aria-pressed', String(profile.mode === 'crispy'));
}

function stageLabelFor(character) {
  if (isCrispyMode()) return `按住或按空格，敲开${character.name}的糖壳；捏碎后还能揉软芯`;
  return `按住、拖动或按空格，捏一捏${character.name}`;
}

function corePhrases() {
  return squishyById(current.coreId ?? 'peach').phrases;
}

/* ---------------- 角色栏 ---------------- */

function renderSquad() {
  const isCrisp = isCrispyMode();
  const list = isCrisp ? CRISPY_SQUISHIES : SQUISHIES;
  els.squad.classList.toggle('squad--single', isCrisp);
  const frag = document.createDocumentFragment();
  for (const s of list) {
    const count = isCrisp ? (profile.crispy.byCharacter[s.id] || 0) : (profile.byCharacter[s.id] || 0);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'squad-btn';
    btn.dataset.character = s.id;
    btn.dataset.kind = isCrisp ? 'crispy' : 'soft';
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', String(s.id === current.id));
    btn.setAttribute('aria-label', isCrisp
      ? `${s.name}，${s.tagline}。已捏碎 ${count} 只`
      : `${s.name}，${s.tagline}。已捏 ${count} 下`);
    btn.tabIndex = s.id === current.id ? 0 : -1;
    btn.style.setProperty('--card-a', s.theme.stageA);
    btn.style.setProperty('--card-b', s.theme.stageB);

    const thumb = document.createElement('span');
    thumb.className = 'squad-thumb';
    thumb.setAttribute('aria-hidden', 'true');
    const img = document.createElement('img');
    img.alt = '';
    img.width = 54;
    img.height = 54;
    img.draggable = false;
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(s.art)}`;
    thumb.append(img);

    const name = document.createElement('span');
    name.className = 'squad-name';
    name.textContent = s.name;
    const countEl = document.createElement('span');
    countEl.className = 'squad-count';
    countEl.textContent = isCrisp ? `已捏碎 ${count} 只` : `${count} 下`;

    if (isCrisp) {
      const tag = document.createElement('span');
      tag.className = 'squad-tag';
      tag.textContent = `${s.flavor} · 内芯是${squishyById(s.coreId).name}`;
      btn.append(thumb, name, tag, countEl);
    } else {
      btn.append(thumb, name, countEl);
    }
    btn.addEventListener('click', () => selectCharacter(s.id));
    frag.append(btn);
  }
  els.squad.replaceChildren(frag);
}

function syncSquad() {
  const isCrisp = isCrispyMode();
  for (const btn of els.squad.querySelectorAll('.squad-btn')) {
    const selected = btn.dataset.character === current.id;
    btn.setAttribute('aria-checked', String(selected));
    btn.tabIndex = selected ? 0 : -1;
    const s = isCrisp ? crispyById(btn.dataset.character) : squishyById(btn.dataset.character);
    const count = isCrisp ? (profile.crispy.byCharacter[s.id] || 0) : (profile.byCharacter[s.id] || 0);
    btn.setAttribute('aria-label', isCrisp
      ? `${s.name}，${s.tagline}。已捏碎 ${count} 只`
      : `${s.name}，${s.tagline}。已捏 ${count} 下`);
    const countEl = btn.querySelector('.squad-count');
    if (countEl) countEl.textContent = isCrisp ? `已捏碎 ${count} 只` : `${count} 下`;
  }
}

/** 把当前角色挂上舞台：换主题、换 SVG、清掉脆壳 / 粒子 / 手势状态并刷新所有文案。 */
function mountCharacter(character, { bounce = 0.36, rerenderSquad = false } = {}) {
  current = character;
  applyTheme(character);
  els.squishy.innerHTML = character.art;
  els.squishy.classList.remove('is-core', 'is-squeezing');
  els.stage.classList.remove('is-squeezing', 'is-crunching', 'is-pressing');
  els.shard.replaceChildren();
  els.fx.replaceChildren();
  els.recoat.hidden = true;
  els.hint.hidden = false;
  resetCrispState(crisp);
  crispOrigin = { x: 160, y: 150 };
  lastPhrase = '';
  isSqueezing = false;
  drag.x = 0;
  drag.y = 0;
  drag.targetX = 0;
  drag.targetY = 0;
  squish.amount = bounce;
  squish.velocity = 0;
  resetCombo();
  lastPressAt = -Infinity;
  clearTimeout(celebrateTimer);
  els.statPanel.classList.remove('is-celebrating');
  els.stage.setAttribute('aria-label', stageLabelFor(character));
  applyModeCopy();
  syncModeButtons();
  if (rerenderSquad) renderSquad();
  else syncSquad();
  renderStats();
  updateHint();
  wake();
}

function selectCharacter(id) {
  const next = characterById(id);
  if (!next) return;
  const nextMode = characterModeOf(id);
  if (nextMode !== profile.mode) {
    setMode(nextMode);
    return;
  }
  if (next.id === current.id) return;
  hardRelease();
  if (profile.mode === 'soft') {
    profile.character = next.id;
    persist();
  }
  mountCharacter(next, { bounce: 0.36 });
  setReaction(isCrispyMode() ? '糖壳完好，等你来敲。' : `${next.name}来啦，捏我呀。`, { phrase: true, pop: true });
  if (profile.sound) {
    if (isCrispyMode()) sound.crispTick(2);
    else sound.blip(next.id);
  }
}

function setMode(mode, { fromUser = false } = {}) {
  if (mode !== 'soft' && mode !== 'crispy') return;
  if (profile.mode === mode) return;
  hardRelease();
  profile.mode = mode;
  persist();
  const next = mode === 'crispy' ? currentCrispCharacter() : currentSoftCharacter();
  mountCharacter(next, { bounce: 0.34, rerenderSquad: true });
  if (mode === 'crispy') {
    setReaction('糖壳完好，等你来敲。', { phrase: true, pop: true });
    if (profile.sound) sound.crispWrap();
    if (fromUser) toast('脆皮捏捏：按住糖壳桃桃，等它咔嚓碎开～');
  } else {
    setReaction(`${next.name}来啦，捏我呀。`, { phrase: true, pop: true });
    if (profile.sound) sound.blip(next.id);
    if (fromUser) toast('回到捏捏乐：慢慢捏，Q 弹回位～');
  }
}

/* ---------------- 数字、进度与文案 ---------------- */

function persist() {
  const ok = writeProfile(profile, storage);
  if (!ok && !storageWarned) {
    storageWarned = true;
    toast('这个浏览器不允许本地记录，本次的捏捏只在当前页面保留');
  }
  return ok;
}

function renderStats() {
  if (isCrispyMode()) {
    const count = profile.crispy.daily.count;
    const total = profile.crispy.total;
    els.todayHeading.textContent = '今日脆响';
    els.todayCount.textContent = String(count);
    els.countUnit.textContent = '只';
    els.totalCount.textContent = String(total);
    els.totalUnit.textContent = '只';
    els.statOneLabel.textContent = '糖壳口味';
    els.statTwoLabel.textContent = '累计脆响';
    els.favName.textContent = current.flavor ?? '焦糖糖壳';
    els.todayDate.textContent = formatDateChip(profile.crispy.daily.date);
    const chip = els.todayDate.closest('.date-chip');
    if (chip) chip.title = profile.crispy.daily.date;
    els.meter.hidden = true;
    els.meter.classList.remove('is-full');
    els.goalText.classList.remove('is-full');
    els.goalText.textContent = count === 0
      ? '按住糖壳桃桃，等它“咔嚓”裂开。'
      : `今天已捏碎 ${count} 只。再来一只，继续听个响～`;
    syncSquad();
    return;
  }

  const done = goalState(profile.daily.count);
  els.todayHeading.textContent = '今日软乎乎';
  els.todayCount.textContent = String(profile.daily.count);
  els.countUnit.textContent = '下';
  els.totalCount.textContent = String(profile.total);
  els.totalUnit.textContent = '下';
  els.statOneLabel.textContent = '今日最爱';
  els.statTwoLabel.textContent = '累计捏捏';
  els.todayDate.textContent = formatDateChip(profile.daily.date);
  const chip = els.todayDate.closest('.date-chip');
  if (chip) chip.title = profile.daily.date;
  els.meter.hidden = false;
  els.meter.setAttribute('aria-valuenow', String(Math.min(profile.daily.count, DAILY_GOAL)));
  els.meter.setAttribute('aria-valuetext', `今日已捏 ${profile.daily.count} 下，目标 ${DAILY_GOAL} 下`);
  els.meterFill.style.width = `${done.percent}%`;
  els.meter.classList.toggle('is-full', done.full);
  els.goalText.classList.toggle('is-full', done.full);
  els.goalText.textContent = done.full
    ? '今日份软乎乎已满格！想捏还可以继续～'
    : done.count === 0
      ? '捏第一下，启动今日份软乎乎。'
      : `再捏 ${done.remaining} 下，今日份软乎乎就满格。`;
  const fav = favoriteId(profile.byCharacter, ids);
  els.favName.textContent = fav ? squishyById(fav).name : '等你来捏';
  syncSquad();
}

function bumpCount() {
  els.todayCount.classList.remove('is-bump');
  void els.todayCount.offsetWidth;
  els.todayCount.classList.add('is-bump');
}

function showGain(delta) {
  els.todayGain.textContent = `+${delta}`;
  els.todayGain.classList.add('is-on');
  clearTimeout(gainTimer);
  gainTimer = setTimeout(() => els.todayGain.classList.remove('is-on'), 760);
}

function chooseFrom(list) {
  let i = Math.floor(Math.random() * list.length);
  if (list.length > 1 && list[i] === lastPhrase) i = (i + 1) % list.length;
  lastPhrase = list[i];
  return lastPhrase;
}

function choosePhrase() {
  return chooseFrom(current.phrases);
}

function setReaction(text, { phrase = false, pop = true } = {}) {
  els.reaction.textContent = text;
  els.reaction.classList.toggle('is-phrase', phrase);
  if (pop && !reducedMotion) {
    els.reaction.classList.remove('is-pop');
    void els.reaction.offsetWidth;
    els.reaction.classList.add('is-pop');
  }
}

function updateHint() {
  let text;
  let deep = false;
  if (isCrispyMode()) {
    if (crisp.broken) {
      text = '脆啦！软芯还可以继续揉';
    } else if (gesture) {
      if (crisp.level >= 2) text = '咔… 咔嚓——快碎了！';
      else if (activePointers.size >= 2) text = '两只手一起敲 · 脆得快';
      else text = crisp.level >= 1 ? '裂缝在长… 别松手' : '再用点力 · 听它裂开';
    } else if (crisp.level > 0) {
      text = '还差一点点 · 继续敲';
    } else {
      text = '按住壳壳 · 听它咔嚓';
    }
  } else {
    const done = goalState(profile.daily.count);
    deep = Boolean(gesture && gesture.deepDone);
    if (gesture) {
      text = gesture.deepDone
        ? '深捏中 · 松手会 Q 弹'
        : activePointers.size >= 2
          ? '两只手一起捏 · 好软'
          : '软乎乎～ 再按一会儿';
    } else if (done.full) {
      text = '满格啦 · 想捏继续捏';
    } else if (profile.daily.count > 0) {
      text = '按住不放 · 深捏 +1';
    } else {
      text = '按住 · 捏一捏';
    }
  }
  els.hintText.textContent = text;
  els.hint.classList.toggle('is-deep', deep);
}

function toast(message, duration = 2200) {
  els.toast.textContent = message;
  els.toast.classList.add('is-on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.remove('is-on'), duration);
}

function celebrate() {
  if (profile.sound) sound.celebrate();
  toast('今日份软乎乎满格啦！想捏还可以继续～', 3200);
  els.statPanel.classList.add('is-celebrating');
  clearTimeout(celebrateTimer);
  celebrateTimer = setTimeout(() => els.statPanel.classList.remove('is-celebrating'), 2400);
  spawnBurst({ count: 24, spread: true });
  spawnRise('满格！');
}

/* ---------------- 粒子 / 壳渣 / 裂纹 ---------------- */

function spawnBurst({ count = 4, spread = false } = {}) {
  if (reducedMotion) return;
  const palette = Array.isArray(current.theme.confetti) && current.theme.confetti.length
    ? current.theme.confetti
    : [current.theme.accent, '#FFD76E', '#FFFFFF'];
  const glyphs = ['✦', '●', '♥', '✿', '♪', '＋'];
  for (let i = 0; i < count; i++) {
    const span = document.createElement('span');
    span.className = 'fx-particle';
    span.setAttribute('aria-hidden', 'true');
    span.textContent = glyphs[Math.floor(Math.random() * glyphs.length)];
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.9;
    const radius = spread ? 10 + Math.random() * 22 : 15 + Math.random() * 17;
    const x = 50 + Math.cos(angle) * radius;
    const y = 49 + Math.sin(angle) * radius * 0.82;
    const distance = spread ? 110 + Math.random() * 150 : 52 + Math.random() * 92;
    span.style.setProperty('--x', `${x.toFixed(2)}%`);
    span.style.setProperty('--y', `${y.toFixed(2)}%`);
    span.style.setProperty('--dx', `${(Math.cos(angle) * distance).toFixed(1)}px`);
    span.style.setProperty('--dy', `${(Math.sin(angle) * distance - 18).toFixed(1)}px`);
    span.style.setProperty('--rot', `${Math.round((Math.random() * 2 - 1) * 160)}deg`);
    span.style.setProperty('--scale', (0.8 + Math.random() * 0.7).toFixed(2));
    span.style.setProperty('--size', `${Math.round(11 + Math.random() * 11)}px`);
    span.style.setProperty('--dur', `${Math.round(spread ? 850 + Math.random() * 450 : 620 + Math.random() * 360)}ms`);
    span.style.setProperty('--c', palette[i % palette.length]);
    els.fx.append(span);
    setTimeout(() => span.remove(), 1420);
  }
}

function spawnRise(text, { left = 61, top = 25 } = {}) {
  if (reducedMotion) return;
  const span = document.createElement('span');
  span.className = 'fx-rise';
  span.setAttribute('aria-hidden', 'true');
  span.textContent = text;
  span.style.setProperty('--x', `${left}%`);
  span.style.setProperty('--y', `${top}%`);
  els.fx.append(span);
  setTimeout(() => span.remove(), 880);
}

function seededRandom(seed) {
  let a = (seed >>> 0) || 1;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 把指针位置换算成糖壳 SVG 里的 320×320 坐标。
 *  注意：不能用 getBoundingClientRect()——它带着 squishTransform 的 scale/rotate，
 *  换算出来的原点会随按压时的形变偏移，裂纹就不在指下。这里改用未变换的
 *  offsetWidth/offsetHeight 配合元素自身的布局位置来算。 */
function crispOriginFromPoint(clientX, clientY) {
  const host = els.squishy;
  const width = Math.max(1, host.offsetWidth || 320);
  const height = Math.max(1, host.offsetHeight || 320);
  const box = host.getBoundingClientRect();
  // 矩形含变换，用它反推中心点会偏；改用未变换的偏移量：
  // 元素中心在视口里的位置 = 变换前布局位置 + 未变换尺寸的一半。
  const scaleX = box.width / width;
  const scaleY = box.height / height;
  const centerX = box.left + box.width / 2;
  const centerY = box.top + box.height / 2;
  const x = ((clientX - centerX) / (width * scaleX || 1)) * 320 + 160;
  const y = ((clientY - centerY) / (height * scaleY || 1)) * 320 + 160;
  return { x: Math.min(234, Math.max(86, x)), y: Math.min(234, Math.max(86, y)) };
}

/** 在完整糖壳上叠一层从按压点长出来的裂纹；level 1–3 逐级更多、更长。 */
function drawCrackLayer(level) {
  const svg = els.squishy.querySelector('svg.squishy-art');
  if (!svg) return;
  const group = document.createElementNS(SVG_NS, 'g');
  group.setAttribute('class', `crisp-cracks crisp-cracks--${level}`);
  group.setAttribute('aria-hidden', 'true');
  group.setAttribute('data-level', String(level));
  group.setAttribute('transform', `translate(${crispOrigin.x.toFixed(1)} ${crispOrigin.y.toFixed(1)})`);
  const rand = seededRandom(level * 7919 + Math.round(crispOrigin.x) * 31 + Math.round(crispOrigin.y) * 17);
  const arms = level === 1 ? 5 : level === 2 ? 7 : 9;
  // 一级也要看得清：短一点没关系，但不能细到看不见。
  const baseLen = [34, 52, 70][level - 1] ?? 34;
  let order = 0;

  const addCrack = (d, delay) => {
    for (const kind of ['shadow', 'light']) {
      const path = document.createElementNS(SVG_NS, 'path');
      path.setAttribute('d', d);
      path.setAttribute('class', `crisp-crack crisp-crack--${kind}`);
      path.setAttribute('pathLength', '1');
      path.style.animationDelay = `${delay}ms`;
      group.append(path);
    }
  };

  for (let i = 0; i < arms; i++) {
    const angle = (Math.PI * 2 * i) / arms + (rand() - 0.5) * 0.6;
    const len = baseLen * (0.72 + rand() * 0.56);
    const pts = [[0, 0]];
    let a = angle;
    let x = 0;
    let y = 0;
    const segs = 3 + Math.floor(rand() * 2);
    for (let s = 0; s < segs; s++) {
      a += (rand() - 0.5) * 0.72;
      const step = (len / segs) * (0.82 + rand() * 0.42);
      x += Math.cos(a) * step;
      y += Math.sin(a) * step;
      pts.push([x, y]);
    }
    const d = pts.map((p, j) => `${j ? 'L' : 'M'} ${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
    addCrack(d, order * 22);
    order += 1;

    if (level >= 2 && i % 2 === 0) {
      const from = pts[1 + Math.floor(rand() * (pts.length - 1))];
      const branchAngle = angle + (rand() < 0.5 ? 1 : -1) * (0.8 + rand() * 0.5);
      const branchLen = len * (0.24 + rand() * 0.28);
      const ex = from[0] + Math.cos(branchAngle) * branchLen;
      const ey = from[1] + Math.sin(branchAngle) * branchLen;
      addCrack(`M ${from[0].toFixed(1)} ${from[1].toFixed(1)} L ${ex.toFixed(1)} ${ey.toFixed(1)}`, order * 22);
      order += 1;
    }
  }
  svg.append(group);
}

function spawnSugar(level, shattered = false) {
  if (reducedMotion) return;
  const layer = els.shard.getBoundingClientRect();
  const matrix = els.squishy.querySelector('svg').getScreenCTM();
  const origin = new DOMPoint(crispOrigin.x, crispOrigin.y).matrixTransform(matrix);
  const count = shattered ? 54 : 8 + level * 4;
  const colors = [...current.crust.slice(0, 3), '#FFF9DD'];
  for (let i = 0; i < count; i++) {
    const chip = document.createElement('span');
    const kind = i % 6 === 0 ? 'star' : i % 6 < 3 ? 'dot' : 'crystal';
    chip.className = `sugar-chip sugar-chip--${kind}`;
    const angle = (i + Math.random()) * Math.PI * 2 / count;
    const side = Math.cos(angle);
    // 裂纹从指下冒糖屑，碎壳时则沿整圈糖壳向外飞。
    const x = shattered ? 0.5 + side * 0.22 : (origin.x - layer.left) / layer.width;
    const y = shattered ? 0.5 + Math.sin(angle) * 0.14 : (origin.y - layer.top) / layer.height;
    const size = (7 + Math.random() * 10) * (kind === 'dot' ? 0.45 : 1);
    chip.style.width = `${size}px`;
    chip.style.color = colors[i % colors.length];
    chip.style.left = `${x * 100}%`;
    chip.style.top = `${y * 100}%`;
    els.shard.append(chip);

    const reach = shattered ? 0.26 : 0.15 + level * 0.05;
    const dx = side * reach * (0.55 + Math.random() * 0.45);
    const lift = 0.08 + Math.random() * reach - Math.sin(angle) * 0.09;
    const spin = Math.random() * 720 - 360;
    const pose = (t, height) =>
      `translate(-50%, -50%) translate(${dx * t * layer.width}px, ${height * layer.height}px) rotate(${spin * t}deg)`;
    const floor = 0.84 + Math.random() * 0.06 - y;
    const flight = chip.animate([
      { transform: pose(0, 0), easing: 'ease-out' },
      { transform: pose(0.38, -lift), offset: 0.32, easing: 'ease-in' },
      { transform: pose(0.8, floor), offset: 0.72, opacity: 1, easing: 'ease-out' },
      { transform: pose(0.91, floor - lift * 0.32), offset: 0.86, easing: 'ease-in' },
      { transform: pose(1, floor), opacity: 0 },
    ], { duration: (shattered ? 800 : 560) + Math.random() * 260, fill: 'forwards' });
    flight.onfinish = () => chip.remove();
  }
}

function spawnCrispShards() {
  els.shard.replaceChildren();
  const crust = Array.isArray(current.crust) && current.crust.length >= 2
    ? current.crust
    : [current.theme.glow, current.theme.accent, current.theme.accentDeep, current.theme.soft];
  const outlines = [
    'polygon(6% 26%, 78% 0%, 100% 58%, 58% 100%, 10% 80%)',
    'polygon(0% 14%, 62% 4%, 100% 42%, 82% 100%, 18% 76%)',
    'polygon(16% 0%, 96% 22%, 74% 94%, 10% 68%)',
    'polygon(0% 36%, 46% 0%, 100% 24%, 78% 82%, 24% 100%)',
  ];
  const count = reducedMotion ? 4 : 9;
  for (let i = 0; i < count; i++) {
    const el = document.createElement('span');
    el.className = 'shell-shard';
    el.setAttribute('aria-hidden', 'true');
    const size = 18 + Math.random() * 22;
    const startX = 50 + (Math.random() * 14 - 7);
    const startY = 48 + (Math.random() * 12 - 6);
    const endX = 10 + Math.random() * 80;
    const endY = 66 + Math.random() * 20;
    const rot = Math.round((Math.random() * 2 - 1) * 150);
    const c1 = crust[Math.floor(Math.random() * 2)];
    const c2 = crust[2 + Math.floor(Math.random() * Math.max(1, crust.length - 2))];
    el.style.width = `${size.toFixed(1)}px`;
    el.style.height = `${(size * (0.55 + Math.random() * 0.3)).toFixed(1)}px`;
    el.style.left = `${endX.toFixed(1)}%`;
    el.style.top = `${endY.toFixed(1)}%`;
    el.style.background = `linear-gradient(${Math.round(120 + Math.random() * 60)}deg, ${c1}, ${c2})`;
    el.style.clipPath = outlines[Math.floor(Math.random() * outlines.length)];
    const finalTransform = `translate(-50%, -50%) rotate(${rot}deg) scale(1)`;
    if (reducedMotion) {
      el.style.opacity = '0.9';
      el.style.transform = finalTransform;
      els.shard.append(el);
      continue;
    }
    els.shard.append(el);
    el.animate([
      { left: `${startX.toFixed(1)}%`, top: `${startY.toFixed(1)}%`, opacity: 0, transform: 'translate(-50%, -50%) rotate(0deg) scale(0.3)' },
      { opacity: 1, offset: 0.18 },
      { left: `${endX.toFixed(1)}%`, top: `${endY.toFixed(1)}%`, opacity: 0.95, transform: finalTransform },
    ], {
      duration: 760 + Math.random() * 360,
      delay: i * 22,
      easing: 'cubic-bezier(0.16, 0.72, 0.24, 1)',
      fill: 'forwards',
    });
  }
}

/* ---------------- 脆皮：碎裂与重裹 ---------------- */

function shatterCrisp() {
  if (profile.sound) sound.crispShatter();
  haptic('break');
  const core = squishyById(current.coreId ?? 'peach');
  els.squishy.innerHTML = core.art;
  els.squishy.classList.add('is-core');
  els.stage.classList.add('is-crunching');
  clearTimeout(crunchTimer);
  crunchTimer = setTimeout(() => els.stage.classList.remove('is-crunching'), 380);
  spawnCrispShards();
  spawnSugar(CRISP_MAX_LEVEL, true);
  spawnRise('咔嚓！', { left: 56, top: 22 });
  addCrispBreak(profile, current.id);
  persist();
  renderStats();
  bumpCount();
  showGain(1);
  lastPhrase = '';
  setReaction('咔嚓——糖壳碎啦！', { phrase: true, pop: true });
  els.hint.hidden = true;
  els.recoat.hidden = false;
  els.stage.setAttribute('aria-label', `糖壳已碎，可以按住揉${core.name}软芯；点「再来一只」重新裹壳`);
  squish.velocity = Math.max(squish.velocity, 0) + 1.2;
  toast('咔嚓——糖壳碎啦！今日脆响 +1', 2400);
  updateHint();
  wake();
}

function recoatCrisp() {
  if (!isCrispyMode()) return;
  const hadFocus = document.activeElement === els.recoat;
  hardRelease();
  resetCrispState(crisp);
  crispOrigin = { x: 160, y: 150 };
  els.shard.replaceChildren();
  els.squishy.innerHTML = current.art;
  els.squishy.classList.remove('is-core', 'is-squeezing');
  els.stage.classList.remove('is-squeezing', 'is-crunching');
  isSqueezing = false;
  drag.x = 0;
  drag.y = 0;
  drag.targetX = 0;
  drag.targetY = 0;
  squish.amount = 0.28;
  squish.velocity = 0;
  els.recoat.hidden = true;
  els.hint.hidden = false;
  lastPhrase = '';
  resetCombo();
  lastPressAt = -Infinity;
  els.stage.setAttribute('aria-label', stageLabelFor(current));
  if (profile.sound) sound.crispWrap();
  setReaction('新的一只，糖壳裹好啦！', { phrase: true, pop: true });
  updateHint();
  wake();
  if (hadFocus) els.stage.focus({ preventScroll: true });
}

/* ---------------- 连捏 / 连敲 ---------------- */

function renderCombo() {
  const on = comboCount >= 2;
  const verb = isCrispyMode() ? (crisp.broken ? '连揉' : '连敲') : '连捏';
  els.combo.textContent = on ? `${verb} ×${comboCount}` : '';
  els.combo.classList.toggle('is-on', on);
}

function resetCombo() {
  clearTimeout(comboTimer);
  comboCount = 0;
  renderCombo();
}

function registerCombo(now) {
  comboCount = now - lastPressAt <= COMBO_WINDOW_MS ? comboCount + 1 : 1;
  lastPressAt = now;
  clearTimeout(comboTimer);
  comboTimer = setTimeout(() => {
    comboCount = 0;
    renderCombo();
  }, COMBO_WINDOW_MS + 200);
  renderCombo();
}

/* ---------------- 一次按压（软 / 脆皮 两条分支） ---------------- */

function beginPress() {
  const now = performance.now();
  registerCombo(now);
  els.stage.classList.add('is-pressing');

  if (isCrispyMode()) {
    if (!crisp.broken) {
      const result = addCrispPressure(crisp, crispTap());
      if (result.newLevels.length && !result.justBroke) {
        for (const level of result.newLevels) drawCrackLayer(level);
        // 跨级时只响这一下（按新的裂纹等级），不再叠加「按下的小咔」。
        if (profile.sound) sound.crispTick(result.level);
        haptic('tick');
      } else {
        // 没跨级：按下的一声小咔。
        if (profile.sound) sound.crispTick(Math.min(CRISP_MAX_LEVEL, crisp.level + 1));
      }
      if (result.justBroke) {
        shatterCrisp();
        return;
      }
      lastPhrase = '';
      setReaction(`“${choosePhrase()}”`, { phrase: true, pop: true });
      spawnSugar(result.level);
      updateHint();
      return;
    }
    // 糖壳已碎：现在按的是桃气包软芯，不计脆响，也不计软模式的次数。
    if (profile.sound) sound.press(current.coreId ?? 'peach');
    lastPhrase = '';
    setReaction(`“${chooseFrom(corePhrases())}”`, { phrase: true, pop: true });
    spawnBurst({ count: 4 });
    updateHint();
    return;
  }

  if (profile.sound) sound.press(current.id);
  const result = addSqueeze(profile, current.id, { amount: 1 });
  persist();
  renderStats();
  bumpCount();
  showGain(1);
  if (result.justFilled) celebrate();
  lastPhrase = '';
  setReaction(`“${choosePhrase()}”`, { phrase: true, pop: true });
  spawnBurst({ count: 4 });
  spawnRise('+1');
  updateHint();
}

function deepen() {
  if (!gesture || gesture.deepDone || isCrispyMode()) return;
  gesture.deepDone = true;
  if (profile.sound) sound.press(current.id, { deep: true });
  const result = addSqueeze(profile, current.id, { amount: 1 });
  persist();
  renderStats();
  bumpCount();
  showGain(1);
  if (result.justFilled) celebrate();
  lastPhrase = '';
  setReaction(`“${choosePhrase()}”`, { phrase: true, pop: true });
  spawnBurst({ count: 8 });
  spawnRise('+1', { left: 66, top: 22 });
  updateHint();
}

function finishGesture({ silent = false } = {}) {
  if (!gesture) return;
  gesture = null;
  keyboardHeld = false;
  drag.targetX = 0;
  drag.targetY = 0;
  els.stage.classList.remove('is-pressing');
  if (!silent && profile.sound) {
    if (isCrispyMode()) {
      if (crisp.broken) sound.release(current.coreId ?? 'peach');
      else sound.crispTick(1);
    } else {
      sound.release(current.id);
    }
  }
  updateHint();
  wake();
}

/** 清空指针与手势（窗口失焦 / 切后台 / 切换角色时）：不额外计数，只复位。 */
function hardRelease() {
  for (const id of [...activePointers.keys()]) {
    try { els.stage.releasePointerCapture?.(id); } catch { /* noop */ }
  }
  activePointers.clear();
  keyboardHeld = false;
  if (gesture) {
    gesture = null;
    drag.targetX = 0;
    drag.targetY = 0;
    els.stage.classList.remove('is-pressing');
    updateHint();
    wake();
  }
}

/* ---------------- 弹簧循环 ---------------- */

function pressTarget(now) {
  if (!gesture) return 0;
  if (isCrispyMode() && !crisp.broken) {
    // 完整糖壳只轻轻陷下去一点；压力越高，弯得越明显。
    return 0.1 + Math.min(1, crisp.pressure / 100) * 0.22;
  }
  if (activePointers.size >= 2) return 1.08;
  const held = Math.max(0, now - gesture.startT);
  if (held < DEEP_HOLD_MS) return 0.34 + (held / DEEP_HOLD_MS) * 0.42;
  return 0.76 + Math.min((held - DEEP_HOLD_MS) / 1200, 1) * 0.16;
}

function applyPose() {
  els.squishy.style.transform = squishTransform(squish.amount, drag.x, drag.y, reducedMotion);
  const amount = Math.min(1, squish.amount);
  els.squishy.style.setProperty('--sq', amount.toFixed(3));
  els.squishy.dataset.squish = squish.amount.toFixed(3);
  const squeezing = squish.amount > 0.24;
  if (squeezing !== isSqueezing) {
    isSqueezing = squeezing;
    els.squishy.classList.toggle('is-squeezing', squeezing);
    els.stage.classList.toggle('is-squeezing', squeezing);
  }
  els.shadow.style.transform = `scale(${(1 + amount * 0.22).toFixed(3)}, ${(1 - amount * 0.12).toFixed(3)})`;
  els.shadow.style.opacity = String(Math.max(0.55, 1 - amount * 0.35));
}

function frame(now) {
  rafId = 0;
  const rawDt = (now - lastFrame) / 1000;
  const dt = Math.min(Math.max(rawDt, 0.001), 0.04);
  lastFrame = now;

  if (gesture && isCrispyMode() && !crisp.broken) {
    // 用真实经过时间加压，而不是被物理步长钳到 0.04 的 dt：
    // 否则低帧率设备上糖壳会「敲不碎」（20fps 要 1.65 秒、15fps 要 2.2 秒）。
    const result = addCrispPressure(crisp, crispFramePressure(rawDt, activePointers.size));
    if (result.newLevels.length && !result.justBroke) {
      for (const level of result.newLevels) drawCrackLayer(level);
      spawnSugar(crisp.level);
      if (profile.sound) sound.crispTick(crisp.level);
      haptic('tick');
      updateHint();
    }
    if (result.justBroke) shatterCrisp();
  }
  if (gesture && !isCrispyMode() && !gesture.deepDone && now - gesture.startT >= DEEP_HOLD_MS) deepen();

  stepSquish(squish, dt, pressTarget(now), { reduced: reducedMotion });
  // 松手后的尾段只有亚像素级抖动：低于 1.5% 就直接归零，
  // 不让弹簧在 0.001–0.01 之间拖很久（也让「减少动态效果」更干脆）。
  if (!gesture && squish.amount < 0.015) {
    squish.amount = 0;
    squish.velocity = 0;
  }

  const k = 1 - Math.exp(-dt * 15);
  drag.x += (drag.targetX - drag.x) * k;
  drag.y += (drag.targetY - drag.y) * k;
  applyPose();

  const dragging = Math.abs(drag.x) > 0.25 || Math.abs(drag.y) > 0.25
    || Math.abs(drag.targetX) > 0.05 || Math.abs(drag.targetY) > 0.05;
  if (gesture || dragging || !isSquishSettled(squish, 0)) {
    rafId = requestAnimationFrame(frame);
  } else {
    drag.x = 0;
    drag.y = 0;
    squish.amount = 0;
    squish.velocity = 0;
    applyPose();
  }
}

function wake() {
  if (!rafId) {
    lastFrame = performance.now();
    rafId = requestAnimationFrame(frame);
  }
}

/* ---------------- 指针与键盘 ---------------- */

function updateDragFromPointer(clientX, clientY) {
  if (!gesture) return;
  const width = gesture.width || els.stage.getBoundingClientRect().width || 360;
  const offset = dragToOffset(clientX - gesture.startX, clientY - gesture.startY, width);
  drag.targetX = offset.x;
  drag.targetY = offset.y;
}

function onPointerDown(event) {
  if (event.pointerType === 'mouse' && event.button !== 0) return;
  if (activePointers.has(event.pointerId)) return;
  // 不调用 preventDefault：让浏览器按真实指针方式把焦点给舞台；
  // 鼠标/触摸聚焦时用 data-focus-via 抑制焦点环，Tab 过来时仍然能看到它。
  els.stage.dataset.focusVia = 'pointer';
  try { els.stage.focus({ preventScroll: true }); } catch { /* noop */ }

  const first = activePointers.size === 0;
  activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
  try { els.stage.setPointerCapture(event.pointerId); } catch { /* noop */ }

  if (first) {
    if (isCrispyMode() && !crisp.broken) crispOrigin = crispOriginFromPoint(event.clientX, event.clientY);
    gesture = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startT: performance.now(),
      deepDone: false,
      width: els.stage.getBoundingClientRect().width || 360,
    };
    beginPress();
  } else {
    updateHint();
  }
  updateDragFromPointer(event.clientX, event.clientY);
  wake();
}

function onPointerMove(event) {
  if (!activePointers.has(event.pointerId)) return;
  activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
  if (gesture && gesture.pointerId === event.pointerId) {
    updateDragFromPointer(event.clientX, event.clientY);
    wake();
  }
}

function onPointerEnd(event) {
  if (!activePointers.has(event.pointerId)) return;
  activePointers.delete(event.pointerId);

  if (activePointers.size === 0) {
    finishGesture();
    return;
  }
  // 第一根手指先离开、还有手指按着：手势继续，把拖动原点交给下一根手指。
  if (gesture && gesture.pointerId === event.pointerId) {
    const [nextId, point] = activePointers.entries().next().value;
    gesture.pointerId = nextId;
    gesture.startX = point.x;
    gesture.startY = point.y;
    drag.targetX = 0;
    drag.targetY = 0;
  }
  updateHint();
  wake();
}

function onKeyDown(event) {
  const isPressKey = event.key === ' ' || event.key === 'Spacebar' || event.key === 'Enter';
  if (!isPressKey) return;
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  event.preventDefault();
  if (event.repeat) return;
  if (gesture) return;
  if (activePointers.size > 0) return;
  keyboardHeld = true;
  if (isCrispyMode() && !crisp.broken) crispOrigin = { x: 160, y: 150 };
  gesture = {
    pointerId: 'keyboard',
    key: event.key,
    startX: 0,
    startY: 0,
    startT: performance.now(),
    deepDone: false,
    width: els.stage.getBoundingClientRect().width || 360,
  };
  beginPress();
  wake();
}

function onKeyUp(event) {
  if (!gesture || gesture.pointerId !== 'keyboard') return;
  if (event.key !== gesture.key) return;
  event.preventDefault();
  finishGesture();
}

function onStageBlur() {
  if (gesture && gesture.pointerId === 'keyboard') finishGesture();
}

/* ---------------- 音效开关 ---------------- */

function syncSound() {
  els.soundToggle.setAttribute('aria-pressed', String(profile.sound));
  els.soundToggle.setAttribute('aria-label', `音效：${profile.sound ? '开' : '关'}`);
  els.soundState.textContent = profile.sound ? '开' : '关';
}

function toggleSound() {
  profile.sound = !profile.sound;
  persist();
  syncSound();
  if (profile.sound) {
    if (isCrispyMode()) sound.crispTick(2);
    else sound.blip(current.id);
    toast('音效打开啦，捏起来更有感觉');
  } else {
    toast('音效已关闭，安静地捏一捏');
  }
}

/* ---------------- 对话框 ---------------- */

function openDialog(dialog) {
  if (dialog.open) return;
  if (typeof dialog.showModal === 'function') dialog.showModal();
  else dialog.setAttribute('open', '');
  document.documentElement.classList.add('no-scroll');
}

function closeDialog(dialog) {
  if (dialog.open) {
    if (typeof dialog.close === 'function') dialog.close();
    else dialog.removeAttribute('open');
  }
  if (!els.helpDialog.open && !els.shareDialog.open) document.documentElement.classList.remove('no-scroll');
  if (dialog === els.shareDialog) releaseCardShare();
}

function wireDialog(dialog) {
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) closeDialog(dialog);
  });
  // Esc：接管 cancel 自己关，不依赖浏览器随后的隐式 close 事件，滚动锁一定一起释放。
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    closeDialog(dialog);
  });
  // 不走原生 form method="dialog" 的隐式关闭：实测 Chrome 在「Esc 关闭 → 再开 → 点主按钮」
  // 时有可能不派发 close 事件，滚动锁就会残留。这里自己收口，保证每次关闭都解锁。
  dialog.addEventListener('submit', (event) => {
    if (event.target instanceof HTMLFormElement && String(event.target.method).toLowerCase() === 'dialog') {
      event.preventDefault();
      closeDialog(dialog);
    }
  });
  dialog.addEventListener('close', () => {
    if (!els.helpDialog.open && !els.shareDialog.open) document.documentElement.classList.remove('no-scroll');
  });
}

/* ---------------- 分享 ---------------- */

function shareUrl() {
  const canonical = document.querySelector('link[rel="canonical"]');
  if (canonical && canonical.href) return canonical.href;
  return `${location.origin}${location.pathname}`;
}

function fallbackCopy(text) {
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.top = '-1000px';
    area.style.opacity = '0';
    document.body.append(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  } catch {
    return false;
  }
}

async function copyText(text) {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch { /* 继续用 execCommand 兜底 */ }
  return fallbackCopy(text);
}

/** 分享对话框有两个视图：文字兜底 / 今日脆响图片卡。 */
function setShareView(view) {
  const card = view === 'card';
  els.shareCardView.hidden = !card;
  els.shareTextView.hidden = card;
  els.shareKicker.textContent = card ? 'SHARE THE CRUNCH' : 'SHARE THE SOFTNESS';
  els.shareTitle.textContent = card ? '把这一声脆响分给朋友' : '把这段话分给朋友';
}

/** 释放上一次的分享卡图片 URL（close 事件在 Chrome 里偶有不派发，这里同步收口）。 */
function releaseCardShare() {
  if (cardShare?.url) URL.revokeObjectURL(cardShare.url);
  cardShare = null;
  els.shareCardImg.removeAttribute('src');
}

function canShareFiles(file) {
  try {
    return typeof navigator.share === 'function'
      && typeof navigator.canShare === 'function'
      && navigator.canShare({ files: [file] }) === true;
  } catch {
    return false;
  }
}

/** 系统分享图片（能用就用）；不支持或失败就下载。 */
async function shareCardAction() {
  if (!cardShare) return;
  if (cardShare.canShare) {
    try {
      await navigator.share({
        files: [cardShare.file],
        title: '今日脆响 · 捏捏乐',
        text: cardShare.text,
      });
      toast('分享成功，谢谢你把这份快乐递出去～');
      closeDialog(els.shareDialog);
      return;
    } catch (error) {
      if (error && error.name === 'AbortError') return;
      // 系统分享失败时，退到最稳的一条路：下载图片。
    }
  }
  downloadShareCard();
}

function downloadShareCard() {
  if (!cardShare) return;
  const link = document.createElement('a');
  link.href = cardShare.url;
  link.download = cardShare.filename;
  link.rel = 'noopener';
  document.body.append(link);
  link.click();
  link.remove();
  toast('分享卡已开始下载，去发给朋友吧～', 2600);
}

async function copyCardText() {
  if (!cardShare) return;
  const copied = await copyText(cardShare.text);
  toast(copied ? '分享文案已复制，去黏给朋友吧～' : '没复制成功，长按上面的图片保存吧');
}

/** 脆皮模式：先画「今日脆响」图片卡，再在对话框里预览 / 分享 / 下载。 */
async function openShareCard(text) {
  const url = shareUrl();
  const count = profile.crispy.daily.count;
  const date = profile.crispy.daily.date;
  const model = buildShareCardModel({ count, date, url });
  const blob = await renderShareCardBlob({
    model,
    artSvg: currentCrispCharacter().art,
    fonts: CARD_FONTS,
  });
  const file = new File([blob], model.filename, { type: 'image/png' });

  if (cardShare?.url) URL.revokeObjectURL(cardShare.url);
  cardShare = {
    url: URL.createObjectURL(blob),
    blob,
    file,
    text,
    filename: model.filename,
    canShare: canShareFiles(file),
  };

  els.shareCardImg.src = cardShare.url;
  els.shareCardImg.alt = `今日脆响分享卡：今日捏碎 ${count} 只脆皮捏捏，${model.dateLong || date}`;
  els.shareCardLead.textContent = `今日脆响 ${count} 只 · ${model.dateChip || model.dateLong}`;
  els.shareCardAction.textContent = cardShare.canShare ? '分享这张卡片' : '下载分享卡';
  els.shareCardHint.textContent = cardShare.canShare
    ? '点一下，把这张脆响卡发给朋友；也可以长按图片保存。'
    : '长按图片保存；或点下面的按钮下载。';
  setShareView('card');
  openDialog(els.shareDialog);
  const body = els.shareDialog.querySelector('.sheet-body');
  if (body) body.scrollTop = 0;
}

async function shareToday() {
  if (shareBusy) return;
  shareBusy = true;
  try {
    const url = shareUrl();
    const text = buildShareText(profile, { characterName: current.name, url });

    if (isCrispyMode()) {
      try {
        await openShareCard(text);
        return;
      } catch {
        // 画卡失败（极老的浏览器 / 内存不足）就退回原来的文字分享。
      }
    }

    const coarse = window.matchMedia('(pointer: coarse)').matches;
    if (coarse && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: '捏捏乐 · 软乎乎解压屋', text, url });
        toast('分享成功，谢谢你把这份快乐递出去～');
        return;
      } catch (error) {
        if (error && error.name === 'AbortError') return;
      }
    }
    const copied = await copyText(text);
    if (copied) {
      toast('分享文案已复制，去黏给朋友吧～');
      return;
    }
    els.shareText.value = text;
    setShareView('text');
    openDialog(els.shareDialog);
    setTimeout(() => { try { els.shareText.focus(); els.shareText.select(); } catch { /* noop */ } }, 30);
  } finally {
    shareBusy = false;
  }
}

/* ---------------- 日期切换 ---------------- */

function refreshDay({ announce = false } = {}) {
  const today = dateKey();
  if (profile.daily.date === today && profile.crispy?.daily?.date === today) return false;
  ensureToday(profile, today);
  persist();
  resetCombo();
  lastPhrase = '';
  renderStats();
  updateHint();
  setReaction(isCrispyMode() ? '新的一天，脆壳也换新啦。' : `${current.name}，新的一天也要软乎乎。`, { pop: false });
  if (announce) toast(isCrispyMode() ? '新的一天，今日脆响从 0 开始' : '新的一天，今日软乎乎从 0 开始');
  return true;
}

/* ---------------- 初始化 ---------------- */

function init() {
  applyModeCopy();
  syncModeButtons();
  applyTheme(current);
  els.squishy.innerHTML = current.art;
  els.stage.setAttribute('aria-label', stageLabelFor(current));
  renderSquad();
  syncSound();
  renderStats();
  updateHint();
  setReaction(isCrispyMode() ? '糖壳完好，等你来敲。' : `${current.name}，准备好了。`, { pop: false });
  applyPose();

  els.stage.addEventListener('pointerdown', onPointerDown);
  els.stage.addEventListener('pointermove', onPointerMove);
  els.stage.addEventListener('pointerup', onPointerEnd);
  els.stage.addEventListener('pointercancel', onPointerEnd);
  els.stage.addEventListener('contextmenu', (event) => event.preventDefault());
  els.stage.addEventListener('keydown', onKeyDown);
  els.stage.addEventListener('keyup', onKeyUp);
  els.stage.addEventListener('blur', onStageBlur);

  els.modeSoft.addEventListener('click', () => setMode('soft', { fromUser: true }));
  els.modeCrispy.addEventListener('click', () => setMode('crispy', { fromUser: true }));
  els.recoat.addEventListener('click', recoatCrisp);

  els.squad.addEventListener('keydown', (event) => {
    const btn = event.target.closest('.squad-btn');
    if (!btn) return;
    const buttons = [...els.squad.querySelectorAll('.squad-btn')];
    const index = buttons.indexOf(btn);
    let nextIndex = -1;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') nextIndex = (index + 1) % buttons.length;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') nextIndex = (index - 1 + buttons.length) % buttons.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = buttons.length - 1;
    if (nextIndex < 0) return;
    event.preventDefault();
    const next = buttons[nextIndex];
    next.focus();
    selectCharacter(next.dataset.character);
  });

  els.soundToggle.addEventListener('click', toggleSound);
  els.helpOpen.addEventListener('click', () => openDialog(els.helpDialog));
  els.helpLink.addEventListener('click', () => openDialog(els.helpDialog));
  els.share.addEventListener('click', () => { shareToday().catch(() => toast('分享没成功，再试一次吧')); });
  els.shareCardAction.addEventListener('click', () => {
    shareCardAction().catch(() => toast('分享没成功，再试一次吧'));
  });
  els.shareCardCopy.addEventListener('click', () => {
    copyCardText().catch(() => toast('没复制成功，长按上面的图片保存吧'));
  });
  els.shareDialog.addEventListener('close', releaseCardShare);
  wireDialog(els.helpDialog);
  wireDialog(els.shareDialog);

  window.addEventListener('blur', hardRelease);
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Tab') delete els.stage.dataset.focusVia;
  }, true);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) hardRelease();
    else refreshDay({ announce: true });
  });
  window.addEventListener('resize', () => { if (gesture) gesture.width = els.stage.getBoundingClientRect().width || gesture.width; });

  if (typeof motionQuery.addEventListener === 'function') {
    motionQuery.addEventListener('change', (event) => { reducedMotion = event.matches; });
  } else if (typeof motionQuery.addListener === 'function') {
    motionQuery.addListener((event) => { reducedMotion = event.matches; });
  }
}

init();
