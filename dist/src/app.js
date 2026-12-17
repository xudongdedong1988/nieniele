/** 捏捏乐 · 页面交互入口
 *  负责：角色切换与主题、指针/键盘挤压、弹簧循环、计数与目标、粒子、音效、存储、对话框与分享。 */
import { SQUISHIES, squishyById } from './squishies.js';
import {
  DAILY_GOAL, DEEP_HOLD_MS, COMBO_WINDOW_MS,
  dateKey, addSqueeze, ensureToday, goalState, favoriteId, buildShareText, formatDateChip,
} from './core.js';
import { readProfile, writeProfile, browserStorage } from './storage.js';
import { createSquishState, stepSquish, isSquishSettled, squishTransform, dragToOffset } from './squish-physics.js';
import { createSquishSound } from './sound.js';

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
  stage: $('stage'),
  squishy: $('squishy'),
  shadow: $('squishy-shadow'),
  fx: $('fx-layer'),
  hint: $('hint'),
  hintText: $('hint-text'),
  reaction: $('reaction'),
  combo: $('combo'),
  todayCount: $('today-count'),
  todayGain: $('today-gain'),
  todayDate: $('today-date'),
  meter: $('meter'),
  meterFill: $('meter-fill'),
  goalText: $('goal-text'),
  favName: $('fav-name'),
  totalCount: $('total-count'),
  statPanel: $('stat-panel'),
  squad: $('squad'),
  share: $('share'),
  toast: $('toast'),
};

const ids = SQUISHIES.map((s) => s.id);
const storage = browserStorage();
let profile = readProfile(storage, { today: dateKey(), ids });
let current = squishyById(profile.character);
if (!ids.includes(profile.character)) profile.character = current.id;

const sound = createSquishSound();
const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
let reducedMotion = motionQuery.matches;

const squish = createSquishState();
let isSqueezing = false;
const drag = { x: 0, y: 0, targetX: 0, targetY: 0 };
let rafId = 0;
let lastFrame = 0;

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
let lastPhrase = '';
let storageWarned = false;

/* ---------------- 主题与角色 ---------------- */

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

function renderSquad() {
  const frag = document.createDocumentFragment();
  for (const s of SQUISHIES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'squad-btn';
    btn.dataset.character = s.id;
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', String(s.id === current.id));
    btn.setAttribute('aria-label', `${s.name}，${s.tagline}。已捏 ${profile.byCharacter[s.id] || 0} 下`);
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
    const count = document.createElement('span');
    count.className = 'squad-count';
    count.textContent = `${profile.byCharacter[s.id] || 0} 下`;

    btn.append(thumb, name, count);
    btn.addEventListener('click', () => selectCharacter(s.id));
    frag.append(btn);
  }
  els.squad.replaceChildren(frag);
}

function syncSquad() {
  for (const btn of els.squad.querySelectorAll('.squad-btn')) {
    const selected = btn.dataset.character === current.id;
    btn.setAttribute('aria-checked', String(selected));
    btn.tabIndex = selected ? 0 : -1;
    const s = squishyById(btn.dataset.character);
    btn.setAttribute('aria-label', `${s.name}，${s.tagline}。已捏 ${profile.byCharacter[s.id] || 0} 下`);
    const count = btn.querySelector('.squad-count');
    if (count) count.textContent = `${profile.byCharacter[s.id] || 0} 下`;
  }
}

function selectCharacter(id) {
  const next = squishyById(id);
  if (next.id === current.id) return;
  hardRelease();
  current = next;
  profile.character = next.id;
  persist();
  applyTheme(next);
  els.squishy.innerHTML = next.art;
  els.stage.setAttribute('aria-label', `按住、拖动或按空格，捏一捏${next.name}`);
  els.fx.replaceChildren();
  lastPhrase = '';
  syncSquad();
  resetCombo();
  lastPressAt = -Infinity;
  drag.x = 0;
  drag.y = 0;
  drag.targetX = 0;
  drag.targetY = 0;
  squish.amount = 0.36;
  squish.velocity = 0;
  isSqueezing = false;
  els.squishy.classList.remove('is-squeezing');
  els.stage.classList.remove('is-squeezing');
  setReaction(`${next.name}来啦，捏我呀。`, { phrase: true, pop: true });
  updateHint();
  if (profile.sound) sound.blip(next.id);
  wake();
}

/* ---------------- 数字、进度与文案 ---------------- */

function persist() {
  const ok = writeProfile(profile, storage);
  if (!ok && !storageWarned) {
    storageWarned = true;
    toast('这个浏览器不允许本地记录，本次的软乎乎只在当前页面保留');
  }
  return ok;
}

function renderStats() {
  const done = goalState(profile.daily.count);
  els.todayCount.textContent = String(profile.daily.count);
  els.totalCount.textContent = String(profile.total);
  els.todayDate.textContent = formatDateChip(profile.daily.date);
  const chip = els.todayDate.closest('.date-chip');
  if (chip) chip.title = profile.daily.date;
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

function choosePhrase() {
  const list = current.phrases;
  let i = Math.floor(Math.random() * list.length);
  if (list.length > 1 && list[i] === lastPhrase) i = (i + 1) % list.length;
  lastPhrase = list[i];
  return lastPhrase;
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
  const done = goalState(profile.daily.count);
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
  els.hintText.textContent = text;
  els.hint.classList.toggle('is-deep', Boolean(gesture && gesture.deepDone));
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

/* ---------------- 粒子 ---------------- */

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

/* ---------------- 连捏 ---------------- */

function renderCombo() {
  const on = comboCount >= 2;
  els.combo.textContent = on ? `连捏 ×${comboCount}` : '';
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

/* ---------------- 一次按压 ---------------- */

function beginPress() {
  const now = performance.now();
  registerCombo(now);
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
  els.stage.classList.add('is-pressing');
  updateHint();
}

function deepen() {
  if (!gesture || gesture.deepDone) return;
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
  if (!silent && profile.sound) sound.release(current.id);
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
  const dt = Math.min(Math.max((now - lastFrame) / 1000, 0.001), 0.04);
  lastFrame = now;

  if (gesture && !gesture.deepDone && now - gesture.startT >= DEEP_HOLD_MS) deepen();

  stepSquish(squish, dt, pressTarget(now), { reduced: reducedMotion });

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
    sound.blip(current.id);
    toast('音效打开啦，捏起来更 Q 弹');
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

async function shareToday() {
  if (shareBusy) return;
  shareBusy = true;
  try {
    const url = shareUrl();
    const text = buildShareText(profile, { characterName: current.name, url });
    const coarse = window.matchMedia('(pointer: coarse)').matches;
    if (coarse && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: '捏捏乐 · 软乎乎解压屋', text, url });
        toast('分享成功，谢谢你把软乎乎递出去～');
        return;
      } catch (error) {
        if (error && error.name === 'AbortError') return;
      }
    }
    let copied = false;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
        copied = true;
      }
    } catch { copied = false; }
    if (!copied) copied = fallbackCopy(text);
    if (copied) {
      toast('分享文案已复制，去黏给朋友吧～');
      return;
    }
    els.shareText.value = text;
    openDialog(els.shareDialog);
    setTimeout(() => { try { els.shareText.focus(); els.shareText.select(); } catch { /* noop */ } }, 30);
  } finally {
    shareBusy = false;
  }
}

/* ---------------- 日期切换 ---------------- */

function refreshDay({ announce = false } = {}) {
  const today = dateKey();
  if (profile.daily.date === today) return false;
  ensureToday(profile, today);
  persist();
  resetCombo();
  lastPhrase = '';
  renderStats();
  updateHint();
  setReaction(`${current.name}，新的一天也要软乎乎。`, { pop: false });
  if (announce) toast('新的一天，今日软乎乎从 0 开始');
  return true;
}

/* ---------------- 初始化 ---------------- */

function init() {
  applyTheme(current);
  els.squishy.innerHTML = current.art;
  els.stage.setAttribute('aria-label', `按住、拖动或按空格，捏一捏${current.name}`);
  renderSquad();
  syncSound();
  renderStats();
  updateHint();
  setReaction(`${current.name}，准备好了。`, { pop: false });
  applyPose();

  els.stage.addEventListener('pointerdown', onPointerDown);
  els.stage.addEventListener('pointermove', onPointerMove);
  els.stage.addEventListener('pointerup', onPointerEnd);
  els.stage.addEventListener('pointercancel', onPointerEnd);
  els.stage.addEventListener('contextmenu', (event) => event.preventDefault());
  els.stage.addEventListener('keydown', onKeyDown);
  els.stage.addEventListener('keyup', onKeyUp);
  els.stage.addEventListener('blur', onStageBlur);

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
