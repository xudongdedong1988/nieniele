/** 捏捏乐 · 页面交互入口（v1.1 双模式）
 *  负责：捏捏乐 / 脆皮捏捏 两个模式的切换、角色主题、指针与键盘、弹簧、脆壳裂纹与碎裂、
 *  计数与目标、粒子、音效、存储、对话框与分享。 */
import { SQUISHIES, squishyById } from './squishies.js';
import { CRISPY_SQUISHIES, CRISPY_DEFAULT_ID, crispyById } from './crispy.js';
import {
  CRISP_MAX_LEVEL, createCrispState, resetCrispState, crispTap, crispFramePressure, addCrispPressure,
} from './crispy-rules.js';
import {
  buildCrackNetwork, buildShardSpecs, simulateShardFlight, buildRemnantPlates,
  clampPointToBody, svgPointToStagePercent,
  createCoreDentState, resetCoreDentState, imprintCoreDent, kickCoreDentRelease,
  stepCoreDentSpring, isCoreDentSpringSettled, deformCoreContour, coreDeformedPath, buildDentCreases,
  PEACH_BODY_D,
} from './crispy-fx.js';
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
  stickerSecondary: $('sticker-secondary'),
  crispGauge: $('crisp-gauge'),
  crispGaugeFill: $('crisp-gauge-fill'),
  crispGaugeValue: $('crisp-gauge-value'),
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
let crackOrigins = [];
let crackInstanceSeed = 1;
let remnantLayer = null;
let dimpleGroup = null;
const coreDent = createCoreDentState();
let coreBodyPaths = [];
let coreCreaseLayer = null;
let coreFaceEl = null;
let lastDentRenderKey = '';
let lastDentRenderImprints = -1;
let nextCrackleAt = Infinity;
const coreLastPoint = { x: 160, y: 168 };
let crunchTimer = 0;
let lastGaugePercent = -1;
let lastGaugeLevel = -1;
let lastGaugeCrispLevel = -1;
let lastGaugeLabel = '';
let lastSecondarySticker = '';
let lastTrembleKey = '';
const crumbTimers = new Set();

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
  syncSecondarySticker();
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
  els.squishy.classList.remove('is-core', 'is-squeezing', 'is-straining');
  els.squishy.style.translate = '';
  els.squishy.style.rotate = '';
  els.stage.classList.remove('is-squeezing', 'is-crunching', 'is-pressing', 'is-straining', 'is-revealed');
  clearCrumbTimers();
  els.shard.replaceChildren();
  els.fx.replaceChildren();
  els.recoat.hidden = true;
  els.hint.hidden = false;
  resetCrispState(crisp);
  crispOrigin = { x: 160, y: 150 };
  crackOrigins = [];
  crackInstanceSeed += 1;
  remnantLayer = null;
  dimpleGroup = null;
  resetCoreVisualMemory();
  nextCrackleAt = Infinity;
  lastGaugePercent = -1;
  lastGaugeLevel = -1;
  lastSecondarySticker = '';
  lastTrembleKey = '';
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
  } else {
    setReaction(`${next.name}来啦，捏我呀。`, { phrase: true, pop: true });
    if (profile.sound) sound.blip(next.id);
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
  syncCrispGauge();
  syncSecondarySticker();
}

function syncSecondarySticker() {
  if (!els.stickerSecondary) return;
  let label = 'Q 弹';
  if (isCrispyMode()) {
    if (crisp.broken) label = '软芯!';
    else if (crisp.level >= 3) label = '快碎啦';
    else if (crisp.level >= 1) label = '咔咔裂';
    else label = '薄脆壳';
  }
  if (label !== lastSecondarySticker) {
    lastSecondarySticker = label;
    els.stickerSecondary.textContent = label;
    els.stickerSecondary.dataset.state = label;
  }
}

function syncCrispGauge() {
  const show = isCrispyMode() && !crisp.broken && !els.hint.hidden;
  els.crispGauge.hidden = !show;
  els.hint.classList.toggle('has-gauge', show);
  if (!show) {
    els.squishy.classList.remove('is-straining');
    els.stage.classList.remove('is-straining');
    updateShellDimple(0);
    dimpleGroup = null;
    return;
  }
  const p = Math.max(0, Math.min(100, crisp.pressure));
  const rounded = Math.round(p);
  if (Math.abs(p - lastGaugePercent) >= 0.4 || rounded !== Math.round(lastGaugePercent)) {
    lastGaugePercent = p;
    els.crispGaugeFill.style.transform = `scaleX(${(p / 100).toFixed(4)})`;
  }
  updateShellDimple(gesture ? p : 0);
  if (rounded !== lastGaugeLevel || crisp.level !== lastGaugeCrispLevel) {
    lastGaugeLevel = rounded;
    lastGaugeCrispLevel = crisp.level;
    els.crispGaugeValue.textContent = `${rounded}%`;
    els.crispGauge.setAttribute('aria-valuenow', String(rounded));
  }
  const stateText = crisp.level >= 3 ? '裂纹密布，即将碎裂' : crisp.level === 2 ? '裂缝扩散中' : crisp.level === 1 ? '糖壳已开裂' : '糖壳完好';
  if (stateText !== lastGaugeLabel || rounded !== Number(els.crispGauge.dataset.ariaP || -1)) {
    lastGaugeLabel = stateText;
    els.crispGauge.dataset.ariaP = String(rounded);
    els.crispGauge.setAttribute('aria-valuetext', `糖壳压力 ${rounded}%，${stateText}`);
  }
  const straining = Boolean(gesture) && crisp.pressure >= 18;
  els.squishy.classList.toggle('is-straining', straining);
  els.stage.classList.toggle('is-straining', straining);
}

function clearCrumbTimers() {
  for (const timer of crumbTimers) clearTimeout(timer);
  crumbTimers.clear();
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
  span.className = text === '咔嚓！' ? 'fx-rise fx-rise--crunch' : 'fx-rise';
  span.setAttribute('aria-hidden', 'true');
  span.textContent = text;
  span.style.setProperty('--x', `${left}%`);
  span.style.setProperty('--y', `${top}%`);
  els.fx.append(span);
  setTimeout(() => span.remove(), 880);
}

/* 裂纹与壳片的确定性随机数由 src/crispy-fx.js 内部生成，这里不重复实现。 */

/** 屏幕坐标 → SVG 320 坐标：用 svg.getScreenCTM() 逆矩阵精确还原（包含 CSS scale / rotate / translate）。 */
function crispOriginFromPoint(clientX, clientY) {
  const svg = els.squishy.querySelector('svg.squishy-art');
  if (svg && typeof svg.getScreenCTM === 'function') {
    const ctm = svg.getScreenCTM();
    if (ctm) {
      try {
        const pt = svg.createSVGPoint();
        pt.x = clientX;
        pt.y = clientY;
        const local = pt.matrixTransform(ctm.inverse());
        return clampPointToBody({ x: local.x, y: local.y }, { insetPx: 8 });
      } catch { /* 回退到矩形换算 */ }
    }
  }
  const host = els.squishy;
  const box = host.getBoundingClientRect();
  const x = box.width ? ((clientX - box.left) / box.width) * 320 : 160;
  const y = box.height ? ((clientY - box.top) / box.height) * 320 : 160;
  return clampPointToBody({ x, y }, { insetPx: 8 });
}

function svgNode(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
  return node;
}

/** 指尖在糖壳表面的局部受压凹影：画在裂纹插槽最底层（裂纹之上再压裂纹，脸部与糖晶不受遮罩）。 */
function updateShellDimple(percent) {
  if (percent <= 0.5 || !isCrispyMode() || crisp.broken) {
    if (dimpleGroup) dimpleGroup.setAttribute('opacity', '0');
    return;
  }
  const slot = els.squishy.querySelector('[data-fissure-slot]');
  if (!slot) return;
  if (!dimpleGroup || !dimpleGroup.isConnected || dimpleGroup.ownerSVGElement !== slot.ownerSVGElement) {
    dimpleGroup = svgNode('g', {
      class: 'crisp-dimple',
      'clip-path': 'url(#sugar-peach-body-clip)',
      'aria-hidden': 'true',
    });
    dimpleGroup.append(svgNode('ellipse', { class: 'crisp-dimple-shadow' }));
    slot.insertBefore(dimpleGroup, slot.firstChild);
  }
  const k = Math.min(1, Math.max(0, percent / 100));
  const shadow = dimpleGroup.firstElementChild;
  dimpleGroup.setAttribute('opacity', (0.3 + k * 0.55).toFixed(3));
  shadow.setAttribute('cx', crispOrigin.x.toFixed(1));
  shadow.setAttribute('cy', crispOrigin.y.toFixed(1));
  shadow.setAttribute('rx', (30 + k * 42).toFixed(1));
  shadow.setAttribute('ry', (27 + k * 38).toFixed(1));
}

/** 在糖壳上叠一层收尖裂纹网络；外层 clip 到桃形轮廓、不位移，内层用 scale/opacity 生长，绕开 pathLength 虚线坑。 */
function drawCrackLayer(level) {
  const svg = els.squishy.querySelector('svg.squishy-art');
  if (!svg || crisp.broken) return;
  const origin = crispOrigin;
  crackOrigins.push(origin);
  const seed = crackInstanceSeed * 104729 + level * 7919 + Math.round(origin.x) * 31 + Math.round(origin.y) * 17;
  const net = buildCrackNetwork({
    origin,
    level,
    seed,
    previousOrigins: crackOrigins.slice(0, -1),
  });

  const group = svgNode('g', {
    class: `crisp-cracks crisp-cracks--${level}`,
    'data-level': String(level),
    'data-origin-x': net.origin.x.toFixed(1),
    'data-origin-y': net.origin.y.toFixed(1),
    'clip-path': 'url(#sugar-peach-body-clip)',
    'aria-hidden': 'true',
  });
  const atOrigin = svgNode('g', { transform: `translate(${net.origin.x.toFixed(2)} ${net.origin.y.toFixed(2)})` });

  // 1. 微翘壳片亮面（最底层）
  if (net.facets.length) {
    const g = svgNode('g', { class: 'crack-grow crack-grow--facets' });
    for (const d of net.facets) g.append(svgNode('path', { class: 'crisp-crack-facet', d }));
    atOrigin.append(g);
  }

  // 2. 主裂缝（收尖暗缝 → 缝内粉芯透光 → 左上折射亮边）
  const mainGrow = svgNode('g', { class: 'crack-grow crack-grow--main' });
  for (const m of net.mains) {
    mainGrow.append(svgNode('path', { class: 'crisp-crack crisp-crack--fissure', d: m.d, 'data-kind': 'main' }));
  }
  for (const d of net.peeks) mainGrow.append(svgNode('path', { class: 'crisp-crack-peek', d }));
  for (const d of net.highlights) mainGrow.append(svgNode('path', { class: 'crisp-crack-hi', d }));
  atOrigin.append(mainGrow);

  // 3. 侧枝与连接桥 + 发丝糖釉纹（晚 70ms 生长，形成“先裂主缝、再炸细枝”的层次）
  const twigGrow = svgNode('g', { class: 'crack-grow crack-grow--twigs' });
  for (const b of net.branches) {
    twigGrow.append(svgNode('path', { class: 'crisp-crack crisp-crack--branch', d: b.d, 'data-kind': b.kind }));
  }
  for (const d of net.hairs) twigGrow.append(svgNode('path', { class: 'crisp-crack-hair', d }));
  atOrigin.append(twigGrow);

  // 4. 指尖崩口（2、3 级）：浅金壳壁外圈 + 粉色软芯内口，画在最上面
  if (net.chips.length) {
    const chipGrow = svgNode('g', { class: 'crack-grow crack-grow--chips' });
    for (const chip of net.chips) {
      chipGrow.append(svgNode('path', { class: 'crisp-crack-chip-rim', d: chip.rimD }));
      chipGrow.append(svgNode('path', { class: 'crisp-crack-chip', d: chip.d }));
    }
    atOrigin.append(chipGrow);
  }

  group.append(atOrigin);
  const slot = svg.querySelector('[data-fissure-slot]');
  if (slot) slot.append(group);
  else {
    const face = svg.querySelector('.sq-face');
    if (face?.parentNode) face.parentNode.insertBefore(group, face);
    else svg.append(group);
  }

  if (!reducedMotion) {
    spawnStressRing(net.origin, level);
    spawnCrispChips(8 + level * 4, net.origin, 0.8 + level * 0.22);
  }
}

function shardMarkup(spec, crust) {
  const pts = spec.outline;
  const pointStr = (arr) => arr.map(([x, y]) => `${x},${y}`).join(' ');
  const inner = pts.map(([x, y]) => [x * 0.64 - 1.5, y * 0.64 - 2.4]);
  // 断面亮边：选最靠下的 3 个顶点连成折线，画成浅金色壳壁横截面
  const bottom = [...pts].sort((a, b) => b[1] - a[1]).slice(0, 3).sort((a, b) => a[0] - b[0]);
  const wallPts = pointStr(bottom);
  const cLight = crust[spec.variant === 0 ? 0 : 1] ?? '#FFE7A8';
  const cMid = crust[1] ?? '#F5C35D';
  const cDark = crust[2] ?? '#C87A29';
  const baseFill = spec.variant === 2 ? cDark : cMid;
  return `<svg viewBox="-28 -28 56 56" focusable="false" aria-hidden="true">` +
    `<polygon points="${pointStr(pts)}" fill="${baseFill}" stroke="#4A342E" stroke-width="2.5" stroke-linejoin="round"/>` +
    `<polygon points="${pointStr(inner)}" fill="${cLight}" opacity=".9" stroke="none"/>` +
    `<polyline points="${wallPts}" fill="none" stroke="#FFE9AE" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M -10 -9 L 4 -13" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" opacity=".88"/>` +
    `<circle cx="8" cy="3" r="1.6" fill="#B85C10" opacity=".35"/>` +
    `</svg>`;
}

/** 硬脆材质的碎糖晶与糖雾：只用棱角几何体，不用软模式的爱心/音符/花朵。 */
function spawnCrispChips(count, originSvg = crispOrigin, power = 1, shattered = false) {
  if (reducedMotion) return;
  const crust = Array.isArray(current.crust) ? current.crust : ['#FFE7A8', '#F5C35D', '#C87A29', '#8E4A14'];
  const pos = svgPointToStagePercent(originSvg);
  const layer = els.fx.getBoundingClientRect();
  for (let i = 0; i < count; i++) {
    const chip = document.createElement('span');
    const isDust = i % 3 === 2;
    chip.className = isDust ? 'crisp-dust' : 'crisp-chip';
    if (i % 6 === 0) chip.classList.add('crisp-chip--star');
    chip.setAttribute('aria-hidden', 'true');
    const angle = (i + Math.random()) * Math.PI * 2 / count;
    const side = Math.cos(angle);
    // 裂纹从指下冒糖屑，碎壳时则沿整圈糖壳向外飞。
    const x = shattered ? 0.5 + side * 0.22 : pos.x / 100;
    const y = shattered ? 0.5 + Math.sin(angle) * 0.14 : pos.y / 100;
    const size = (7 + Math.random() * 10) * (isDust ? 0.45 : 1);
    chip.style.width = `${size}px`;
    chip.style.height = chip.style.width;
    chip.style.color = isDust ? '#FFF5D6' : crust[i % crust.length];
    chip.style.left = `${x * 100}%`;
    chip.style.top = `${y * 100}%`;
    els.fx.append(chip);

    const reach = shattered ? 0.26 : 0.15 + power * 0.1;
    const dx = side * reach * (0.55 + Math.random() * 0.45);
    const lift = 0.08 + Math.random() * reach - Math.sin(angle) * 0.09;
    const spin = Math.random() * 720 - 360;
    const pose = (t, height) =>
      `translate(-50%, -50%) translate(${dx * t * layer.width}px, ${height * layer.height}px) rotate(${spin * t}deg)`;
    const floor = 0.84 + Math.random() * 0.06 - y;
    const anim = chip.animate([
      { transform: pose(0, 0), easing: 'ease-out' },
      { transform: pose(0.38, -lift), offset: 0.32, easing: 'ease-in' },
      { transform: pose(0.8, floor), offset: 0.72, opacity: 1, easing: 'ease-out' },
      { transform: pose(0.91, floor - lift * 0.32), offset: 0.86, easing: 'ease-in' },
      { transform: pose(1, floor), opacity: 0 },
    ], { duration: (shattered ? 800 : 560) + Math.random() * 260, fill: 'forwards' });
    const cleanup = () => chip.remove();
    anim.onfinish = cleanup;
    const timer = setTimeout(() => { crumbTimers.delete(timer); cleanup(); }, 1100);
    crumbTimers.add(timer);
  }
}

function spawnStressRing(originSvg = crispOrigin, level = 1) {
  if (reducedMotion) return;
  const pos = svgPointToStagePercent(originSvg);
  const ring = document.createElement('span');
  ring.className = 'stress-ring';
  ring.setAttribute('aria-hidden', 'true');
  ring.style.left = `${pos.x.toFixed(2)}%`;
  ring.style.top = `${pos.y.toFixed(2)}%`;
  els.fx.append(ring);
  const fromScale = 0.2;
  const toScale = level === 0 ? 1.3 : 1.4 + level * 0.55;
  const anim = ring.animate([
    { transform: `translate(-50%, -50%) scale(${fromScale})`, opacity: level === 0 ? 0.5 : 0.85 },
    { transform: `translate(-50%, -50%) scale(${toScale})`, opacity: 0 },
  ], {
    duration: level === 0 ? 320 : 430,
    easing: 'cubic-bezier(0.16, 0.78, 0.24, 1)',
    fill: 'both',
  });
  const cleanup = () => ring.remove();
  anim.onfinish = cleanup;
  const timer = setTimeout(() => { crumbTimers.delete(timer); cleanup(); }, 900);
  crumbTimers.add(timer);
}

function spawnCrispShards() {
  els.shard.replaceChildren();
  const crust = Array.isArray(current.crust) && current.crust.length >= 4
    ? current.crust
    : ['#FFE7A8', '#F5C35D', '#C87A29', '#8E4A14'];
  const count = reducedMotion ? 4 : 16;
  const stageSize = els.stage.clientWidth || els.stage.getBoundingClientRect().width || 420;
  const origins = crackOrigins.length ? crackOrigins : [crispOrigin];
  const seed = crackInstanceSeed * 65537 + (profile.crispy.total + 1) * 977;
  const specs = buildShardSpecs({ count: 16, seed, origins, reduced: reducedMotion });
  const fragment = document.createDocumentFragment();

  for (const spec of specs) {
    const sim = simulateShardFlight(spec, { stageSize });
    const el = document.createElement('span');
    el.className = `shell-shard shell-shard--v${spec.variant}`;
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = shardMarkup(spec, crust);
    el.style.width = `${spec.size.toFixed(1)}px`;
    el.style.height = `${spec.size.toFixed(1)}px`;
    el.style.left = `${(sim.endX || spec.endX).toFixed(2)}%`;
    el.style.top = `${spec.floorY.toFixed(2)}%`;
    el.style.zIndex = String(Math.round(spec.floorY * 10));

    if (reducedMotion) {
      el.style.opacity = '0.96';
      el.style.transform = `translate(-50%, -50%) rotate(${spec.rot}deg) scale(${spec.scaleFinal})`;
      fragment.append(el);
      continue;
    }

    const toCss = (f) => `translate(-50%, -50%) translate(${f.dx}px, ${f.dy}px) rotate(${f.rot}deg) scale(${f.scale})`;
    el.style.transform = toCss(sim.frames[0]);
    el.style.opacity = '1';
    fragment.append(el);
    // 动画只改 transform / opacity；left/top 固定在最终落点，不做逐帧布局。
    const anim = el.animate(
      sim.frames.map((f) => ({ transform: toCss(f), opacity: f.opacity })),
      { duration: sim.durationMs, delay: spec.delay, easing: 'linear', fill: 'both' },
    );
    el._shardBounces = sim.bounces.map((b) => ({ ...b, delayMs: spec.delay }));
    el._shardAnim = anim;
  }
  els.shard.append(fragment);
}

/* ---------------- 脆皮：碎裂与重裹 ---------------- */

function mountCoreRemnants() {
  const svg = els.squishy.querySelector('svg.squishy-art');
  if (!svg) return null;
  const plates = buildRemnantPlates({
    count: 10,
    seed: crackInstanceSeed * 31337 + profile.crispy.total * 97 + 11,
  });
  const group = svgNode('g', { class: 'shell-remnants', 'aria-hidden': 'true', stroke: 'none' });
  group.append(svgNode('defs'));
  const defs = group.firstElementChild;
  const gradients = [
    ['nieniele-remnant-glaze-a', '#FFD778', '#D98222'],
    ['nieniele-remnant-glaze-b', '#FFE49A', '#C8731C'],
  ];
  for (const [id, a, b] of gradients) {
    const lg = svgNode('linearGradient', { id, x1: '0', y1: '0', x2: '0.8', y2: '1' });
    lg.append(svgNode('stop', { offset: '0', 'stop-color': a }), svgNode('stop', { offset: '1', 'stop-color': b }));
    defs.append(lg);
  }

  for (const plate of plates) {
    const g = svgNode('g', {
      class: 'shell-remnant',
      'data-order': String(plate.order),
      'data-contour-index': String(plate.contourIndex),
    });
    g.append(
      svgNode('path', { class: 'shell-remnant-body', d: plate.d, fill: `url(#nieniele-remnant-glaze-${plate.variant ? 'b' : 'a'})`, stroke: '#4A342E', 'stroke-width': '2.3', 'stroke-linejoin': 'round' }),
      svgNode('path', { class: 'shell-remnant-band', d: plate.bandD, fill: '#FFE7A8', opacity: '.95', stroke: 'none' }),
      svgNode('path', { class: 'shell-remnant-edge', d: plate.innerLineD, fill: 'none', stroke: '#5A2D0E', 'stroke-width': '1.4', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }),
      svgNode('path', { class: 'shell-remnant-glint', d: plate.glintD, fill: 'none', stroke: '#FFF8DC', 'stroke-width': '2', 'stroke-linecap': 'round', opacity: '.8' }),
    );
    g._plate = plate;
    group.append(g);
  }
  const face = svg.querySelector('.sq-face');
  if (face?.parentNode) face.parentNode.insertBefore(group, face);
  else svg.append(group);
  remnantLayer = group;
  return group;
}

function resetCoreVisualMemory() {
  resetCoreDentState(coreDent);
  coreBodyPaths = [];
  coreCreaseLayer = null;
  coreFaceEl = null;
  lastDentRenderKey = '';
  lastDentRenderImprints = -1;
  coreLastPoint.x = 160;
  coreLastPoint.y = 168;
}

function setupCoreDentDom() {
  const svg = els.squishy.querySelector('svg.squishy-art');
  coreBodyPaths = svg ? [...svg.querySelectorAll('path')].filter((p) => p.getAttribute('d') === PEACH_BODY_D) : [];
  coreFaceEl = svg?.querySelector('.sq-face') ?? null;
  coreCreaseLayer = svgNode('g', { class: 'core-dent-creases', 'aria-hidden': 'true', fill: 'none', stroke: 'none' });
  if (svg && coreFaceEl?.parentNode) coreFaceEl.parentNode.insertBefore(coreCreaseLayer, coreFaceEl);
  else if (svg) svg.append(coreCreaseLayer);
  renderCoreDents(true);
}

function renderCoreDents(force = false) {
  if (!isCrispyMode() || !crisp.broken || !coreBodyPaths.length) return;
  const key = `${coreDent.imprints}|${coreDent.dents.length}|${coreDent.wobble.toFixed(3)}`;
  if (!force && key === lastDentRenderKey) return;
  const imprintsChanged = force || lastDentRenderImprints !== coreDent.imprints;
  lastDentRenderKey = key;
  lastDentRenderImprints = coreDent.imprints;

  const deformed = deformCoreContour(coreDent);
  const pathD = coreDeformedPath(coreDent);
  for (const p of coreBodyPaths) p.setAttribute('d', pathD);

  if (remnantLayer) {
    for (const g of remnantLayer.querySelectorAll('.shell-remnant')) {
      if (g._detaching || !g._plate) continue;
      const dp = deformed[g._plate.contourIndex % deformed.length];
      g.setAttribute('transform', `translate(${dp.dx.toFixed(2)} ${dp.dy.toFixed(2)})`);
    }
  }

  if (imprintsChanged && coreCreaseLayer) {
    coreCreaseLayer.replaceChildren();
    for (const crease of buildDentCreases(coreDent)) {
      coreCreaseLayer.append(
        svgNode('path', { d: crease.shadowD, fill: 'none', stroke: '#C8426B', 'stroke-opacity': '0.3', 'stroke-width': '2.3', 'stroke-linecap': 'round' }),
        svgNode('path', { d: crease.lightD, fill: 'none', stroke: '#FFEAD6', 'stroke-opacity': '0.55', 'stroke-width': '1.5', 'stroke-linecap': 'round' }),
      );
    }
  }

  if (coreFaceEl) {
    let fx = 0;
    let fy = 0;
    for (const d of coreDent.dents) {
      const w = d.depth / (Math.hypot(d.x - 160, d.y - 176) + 35);
      fx += (d.x - 160) * w * 0.045;
      fy += (d.y - 176) * w * 0.045;
    }
    fx = Math.max(-7, Math.min(7, fx));
    fy = Math.max(-5, Math.min(6, fy));
    const rot = Math.max(-4, Math.min(4, fx * 0.5));
    coreFaceEl.setAttribute('transform', `translate(${fx.toFixed(2)} ${fy.toFixed(2)}) rotate(${rot.toFixed(2)})`);
  }
}

/** 揉软芯时把离按压点最近的残壳震落：只改 transform / opacity，落完移除 DOM。 */
function detachRemnantsNear(point, maxCount = 1) {
  if (!remnantLayer || maxCount <= 0) return 0;
  const candidates = [...remnantLayer.querySelectorAll('.shell-remnant')]
    .filter((g) => !g._detaching && g._plate)
    .map((g) => ({ g, dist: Math.hypot(g._plate.anchor.x - point.x, g._plate.anchor.y - point.y) }))
    .sort((a, b) => a.dist - b.dist)
    .slice(0, maxCount);

  let landedSound = false;
  for (const { g } of candidates) {
    g._detaching = true;
    const plate = g._plate;
    if (reducedMotion) {
      g.remove();
      landedSound = true;
      continue;
    }
    const dx = plate.outward.x * (82 + Math.random() * 55);
    const liftY = -24 - Math.random() * 22;
    const dropY = 128 + Math.random() * 46;
    const rot = (plate.outward.x >= 0 ? 1 : -1) * (55 + Math.random() * 75);
    g.style.transformBox = 'fill-box';
    g.style.transformOrigin = '50% 50%';
    const anim = g.animate([
      { transform: 'translate(0px, 0px) rotate(0deg) scale(1)', opacity: 1 },
      { transform: `translate(${(dx * 0.55).toFixed(1)}px, ${liftY.toFixed(1)}px) rotate(${(rot * 0.45).toFixed(1)}deg) scale(1.04)`, opacity: 1, offset: 0.3 },
      { transform: `translate(${dx.toFixed(1)}px, ${dropY.toFixed(1)}px) rotate(${rot.toFixed(1)}deg) scale(0.88)`, opacity: 0 },
    ], { duration: 620 + Math.random() * 140, easing: 'cubic-bezier(0.25, 0.55, 0.35, 1)', fill: 'both' });
    anim.onfinish = () => g.remove();
    const timer = setTimeout(() => { crumbTimers.delete(timer); g.remove(); }, 1100);
    crumbTimers.add(timer);
    landedSound = true;
  }
  if (landedSound && profile.sound) sound.crispFlake?.(Math.max(-0.75, Math.min(0.75, (point.x - 160) / 105)));
  return candidates.length;
}

function imprintCoreAt(point, strength, detachCount = 1) {
  const p = clampPointToBody(point, { insetPx: 6 });
  coreLastPoint.x = p.x;
  coreLastPoint.y = p.y;
  imprintCoreDent(coreDent, { x: p.x, y: p.y, strength });
  detachRemnantsNear(p, detachCount);
  renderCoreDents();
}

function shatterCrisp() {
  if (profile.sound) sound.crispShatter();
  haptic('break');
  const core = squishyById(current.coreId ?? 'peach');
  clearCrumbTimers();
  els.squishy.innerHTML = core.art;
  els.squishy.classList.remove('is-straining');
  els.squishy.classList.add('is-core');
  els.squishy.style.translate = '';
  els.squishy.style.rotate = '';
  dimpleGroup = null;
  resetCoreVisualMemory();
  remnantLayer = mountCoreRemnants();
  setupCoreDentDom();
  nextCrackleAt = Infinity;
  els.stage.classList.remove('is-straining');
  els.stage.classList.add('is-crunching', 'is-revealed');
  clearTimeout(crunchTimer);
  crunchTimer = setTimeout(() => els.stage.classList.remove('is-crunching'), 380);
  spawnCrispShards();
  spawnCrispChips(54, crispOrigin, 1.5, true);
  if (!reducedMotion) spawnStressRing(crackOrigins[crackOrigins.length - 1] || { x: 160, y: 160 }, 3);
  spawnRise('咔嚓！', { left: 27, top: 20 });
  addCrispBreak(profile, current.id);
  persist();
  renderStats();
  bumpCount();
  showGain(1);
  lastPhrase = '';
  setReaction('咔嚓——糖壳碎啦！', { phrase: true, pop: true });
  els.hint.hidden = true;
  els.recoat.hidden = false;
  els.stage.setAttribute('aria-label', `糖壳已碎，可以按住揉${core.name}软芯；点「再来一只」或按 R 重新裹壳`);
  squish.amount = Math.max(squish.amount, 0.32);
  squish.velocity = Math.min(squish.velocity, -1.5);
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
  crackOrigins = [];
  crackInstanceSeed += 1;
  remnantLayer = null;
  dimpleGroup = null;
  resetCoreVisualMemory();
  nextCrackleAt = Infinity;
  clearCrumbTimers();
  lastGaugePercent = -1;
  lastGaugeLevel = -1;
  lastGaugeCrispLevel = -1;
  els.shard.replaceChildren();
  els.fx.replaceChildren();
  els.squishy.innerHTML = current.art;
  els.squishy.classList.remove('is-core', 'is-squeezing', 'is-straining');
  els.squishy.style.translate = '';
  els.squishy.style.rotate = '';
  els.stage.classList.remove('is-squeezing', 'is-crunching', 'is-straining', 'is-revealed');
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
      const pan = Math.max(-0.75, Math.min(0.75, (crispOrigin.x - 160) / 120));
      const result = addCrispPressure(crisp, crispTap());
      nextCrackleAt = performance.now() + 95;
      if (result.newLevels.length && !result.justBroke) {
        for (const level of result.newLevels) drawCrackLayer(level);
        // 跨级时只响这一下（按新的裂纹等级），不再叠加「按下的小咔」。
        if (profile.sound) sound.crispTick(result.level, pan);
        haptic('tick');
      } else {
        // 没跨级：按下的一声小咔。
        if (profile.sound) sound.crispTick(Math.min(CRISP_MAX_LEVEL, crisp.level + 1), pan);
      }
      if (result.justBroke) {
        shatterCrisp();
        return;
      }
      lastPhrase = '';
      setReaction(`“${choosePhrase()}”`, { phrase: true, pop: true });
      if (!result.newLevels.length) spawnCrispChips(8, crispOrigin, 0.65);
      if (result.newLevels.length || crisp.pressure > 0) spawnStressRing(crispOrigin, result.newLevels.length ? result.level : 0);
      syncCrispGauge();
      updateHint();
      return;
    }
    // 糖壳已碎：现在按的是桃气包软芯，不计脆响，也不计软模式的次数；会留下凹痕并震落附近残壳。
    let point = { ...coreLastPoint };
    if (gesture && gesture.pointerId !== 'keyboard') {
      point = crispOriginFromPoint(gesture.startX, gesture.startY);
    } else {
      const ring = [{ x: 0, y: 0 }, { x: -50, y: -24 }, { x: 52, y: -14 }, { x: -28, y: 38 }, { x: 34, y: 36 }][coreDent.imprints % 5];
      point = { x: 160 + ring.x, y: 168 + ring.y };
    }
    imprintCoreAt(point, 14 + (activePointers.size >= 2 ? 5 : 0), 1);
    if (profile.sound) sound.press(current.coreId ?? 'peach');
    lastPhrase = '';
    setReaction(`“${chooseFrom(corePhrases())}”`, { phrase: true, pop: true });
    spawnBurst({ count: 4 });
    updateHint();
    wake();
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
  const wasCoreKnead = isCrispyMode() && crisp.broken;
  gesture = null;
  keyboardHeld = false;
  nextCrackleAt = Infinity;
  if (wasCoreKnead) kickCoreDentRelease(coreDent, 0.7 + Math.min(1.1, squish.amount), reducedMotion);
  drag.targetX = 0;
  drag.targetY = 0;
  els.stage.classList.remove('is-pressing');
  if (!silent && profile.sound) {
    if (isCrispyMode()) {
      if (crisp.broken) sound.release(current.coreId ?? 'peach');
      // 未碎糖壳松手不再重复播一次 crispTick(1)，避免每次轻点变成“按下+松手”双咔。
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
  nextCrackleAt = Infinity;
  if (gesture && isCrispyMode() && crisp.broken) kickCoreDentRelease(coreDent, 0.55, reducedMotion);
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
    // 硬糖壳整体不易弯，只随压力轻微下压；局部凹感交给 surface dimple 与裂纹。
    return 0.06 + Math.min(1, crisp.pressure / 100) * 0.16;
  }
  if (activePointers.size >= 2) return 1.08;
  const held = Math.max(0, now - gesture.startT);
  if (held < DEEP_HOLD_MS) return 0.34 + (held / DEEP_HOLD_MS) * 0.42;
  return 0.76 + Math.min((held - DEEP_HOLD_MS) / 1200, 1) * 0.16;
}

function applyPose() {
  const intactShell = isCrispyMode() && !crisp.broken;
  // 硬糖壳不像软团子那样整只摇头晃脑：削减横向拖动位移与倾角。
  const dragScaleX = intactShell ? 0.28 : 1;
  const dragScaleY = intactShell ? 0.36 : 1;
  els.squishy.style.transform = squishTransform(squish.amount, drag.x * dragScaleX, drag.y * dragScaleY, reducedMotion);
  const amount = Math.min(1, squish.amount);
  els.squishy.style.setProperty('--sq', amount.toFixed(3));
  els.squishy.dataset.squish = squish.amount.toFixed(3);
  const squeezing = squish.amount > 0.24;
  if (squeezing !== isSqueezing) {
    isSqueezing = squeezing;
    els.squishy.classList.toggle('is-squeezing', squeezing);
    els.stage.classList.toggle('is-squeezing', squeezing);
  }

  // 临碎前的脆壳高频微颤：走 CSS 独立 translate / rotate 属性，不污染主 transform 字符串（settle 检查保持干净）。
  let trembleKey = '';
  if (gesture && intactShell && !reducedMotion && crisp.pressure > 32) {
    const heat = Math.min(1, (crisp.pressure - 32) / 68);
    const tx = (Math.random() - 0.5) * 3.4 * heat;
    const ty = (Math.random() - 0.5) * 2.6 * heat;
    const tr = (Math.random() - 0.5) * 1.4 * heat;
    trembleKey = `${tx.toFixed(2)},${ty.toFixed(2)},${tr.toFixed(2)}`;
  }
  if (trembleKey !== lastTrembleKey) {
    lastTrembleKey = trembleKey;
    if (trembleKey) {
      const [tx, ty, tr] = trembleKey.split(',');
      els.squishy.style.translate = `${tx}px ${ty}px`;
      els.squishy.style.rotate = `${tr}deg`;
    } else {
      els.squishy.style.translate = '';
      els.squishy.style.rotate = '';
    }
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
      if (profile.sound) sound.crispTick(crisp.level, Math.max(-0.75, Math.min(0.75, (crispOrigin.x - 160) / 120)));
      haptic('tick');
      nextCrackleAt = now + 110;
      updateHint();
    }
    if (result.justBroke) shatterCrisp();
    else {
      if (now >= nextCrackleAt) {
        const heat = Math.min(1, crisp.pressure / 100);
        const interval = Math.max(88, 195 - heat * 110 + Math.random() * 45);
        nextCrackleAt = now + interval;
        if (profile.sound) sound.crispMicro(crisp.level + 1, (crispOrigin.x - 160) / 115);
      }
      syncCrispGauge();
    }
  }

  // 软芯下半场：持续按住/拖动每 0.32s 揉出一个新凹痕，并间歇震落边缘残壳。
  if (gesture && isCrispyMode() && crisp.broken) {
    gesture.kneadElapsed = (gesture.kneadElapsed || 0) + Math.min(Math.max(rawDt, 0), 0.1);
    if (gesture.kneadElapsed >= 0.32) {
      gesture.kneadElapsed = 0;
      let point;
      if (gesture.pointerId === 'keyboard') {
        const cycle = [{ x: -38, y: -26 }, { x: 42, y: -18 }, { x: -24, y: 34 }, { x: 30, y: 32 }][coreDent.imprints % 4];
        point = { x: 160 + cycle.x, y: 168 + cycle.y };
      } else {
        point = crispOriginFromPoint(gesture.currentX ?? gesture.startX, gesture.currentY ?? gesture.startY);
      }
      const rubStrength = 8.2 + Math.min(6, (Math.abs(drag.x) + Math.abs(drag.y)) * 0.06);
      imprintCoreAt(point, rubStrength, coreDent.imprints % 2 === 1 ? 1 : 0);
      if (profile.sound) sound.coreRub?.(Math.min(1, rubStrength / 13));
    }
  }
  if (gesture && !isCrispyMode() && !gesture.deepDone && now - gesture.startT >= DEEP_HOLD_MS) deepen();

  stepSquish(squish, dt, pressTarget(now), { reduced: reducedMotion });
  const dentSettled = isCrispyMode() && crisp.broken
    ? stepCoreDentSpring(coreDent, dt, { reduced: reducedMotion })
    : true;
  if (isCrispyMode() && crisp.broken) renderCoreDents();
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
  if (gesture || dragging || !isSquishSettled(squish, 0) || !dentSettled) {
    rafId = requestAnimationFrame(frame);
  } else {
    drag.x = 0;
    drag.y = 0;
    squish.amount = 0;
    squish.velocity = 0;
    applyPose();
    if (isCrispyMode() && crisp.broken) renderCoreDents(true);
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
      kneadElapsed: 0,
      currentX: event.clientX,
      currentY: event.clientY,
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
    gesture.currentX = event.clientX;
    gesture.currentY = event.clientY;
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
    kneadElapsed: 0,
    currentX: 0,
    currentY: 0,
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
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'r' && event.key !== 'R') return;
    if (event.metaKey || event.ctrlKey || event.altKey || event.repeat) return;
    if (els.helpDialog.open || els.shareDialog.open) return;
    const tag = event.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (isCrispyMode() && crisp.broken && !els.recoat.hidden) {
      event.preventDefault();
      recoatCrisp();
    }
  });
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
