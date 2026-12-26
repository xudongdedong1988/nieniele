/**
 * 捏捏乐 · 现场合成的小声音（Web Audio）。
 * 没有音频文件、没有第三方库；首次手势时才会创建 AudioContext。
 *
 * 音色分层：
 * - 软模式（press / release / blip / celebrate）保持原 14ms / 18ms 柔和起音。
 * - 脆壳瞬态（crispTick / crispMicro / crispShatter）使用 0.9–2ms 极快起音 + 非谐波糖晶泛音 + 声像散布；
 *   落地泛音通过 Web Audio delay 在同一调用栈内排程（不用 setTimeout 延迟建节点），静音开关与节点统计行为确定。
 */

const VOICES = {
  peach: { base: 392, wave: 'sine', texture: 1150 },
  mochi: { base: 494, wave: 'triangle', texture: 1450 },
  toast: { base: 262, wave: 'triangle', texture: 760 },
  pudding: { base: 349, wave: 'sine', texture: 920 },
  octopus: { base: 294, wave: 'sine', texture: 820 },
};
const FALLBACK = VOICES.peach;

function makeNoiseBuffer(ctx) {
  const length = Math.floor(ctx.sampleRate * 0.5);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let seed = 918273;
  for (let i = 0; i < length; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    data[i] = (seed / 0xffffffff) * 2 - 1;
  }
  return buffer;
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export function createSquishSound() {
  let ctx = null;
  let master = null;
  let noise = null;
  let unavailable = false;

  function ensureContext() {
    if (unavailable) return null;
    if (ctx) return ctx;
    try {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!AC) {
        unavailable = true;
        return null;
      }
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.8;
      master.connect(ctx.destination);
      noise = makeNoiseBuffer(ctx);
      return ctx;
    } catch {
      unavailable = true;
      return null;
    }
  }

  function ready() {
    const c = ensureContext();
    if (!c) return null;
    if (c.state === 'suspended') c.resume().catch(() => {});
    return c;
  }

  /** 按需接 StereoPanner（老 Safari / 测试桩没有该 API 时直连 master），返回断开全部节点的清理函数。 */
  function connectChain(c, nodes, pan, t0) {
    let panner = null;
    if (pan && Math.abs(pan) > 0.01 && typeof c.createStereoPanner === 'function') {
      try {
        panner = c.createStereoPanner();
        panner.pan.setValueAtTime(clamp(pan, -1, 1), t0);
      } catch {
        panner = null;
      }
    }
    for (let i = 0; i < nodes.length - 1; i++) nodes[i].connect(nodes[i + 1]);
    const tail = nodes[nodes.length - 1];
    if (panner) {
      tail.connect(panner);
      panner.connect(master);
    } else {
      tail.connect(master);
    }
    return () => {
      for (const n of nodes) {
        try { n.disconnect(); } catch { /* noop */ }
      }
      if (panner) {
        try { panner.disconnect(); } catch { /* noop */ }
      }
    };
  }

  function tone({ freq, endFreq, time = 0.16, gain = 0.08, type = 'sine', delay = 0, attack = 0.014, pan = 0 }) {
    const c = ready();
    if (!c) return;
    try {
      const t0 = c.currentTime + Math.max(0, Number(delay) || 0);
      const dur = Math.max(0.012, Number(time) || 0.16);
      const atk = Math.min(Math.max(0.0005, Number(attack) || 0.014), dur * 0.45);
      const osc = c.createOscillator();
      const amp = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(20, Number(freq) || 440), t0);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, Number(endFreq) || Number(freq) || 440), t0 + dur);
      amp.gain.setValueAtTime(0.0001, t0);
      amp.gain.exponentialRampToValueAtTime(Math.max(0.0001, gain), t0 + atk);
      amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      const cleanup = connectChain(c, [osc, amp], pan, t0);
      osc.start(t0);
      osc.stop(t0 + dur + 0.03);
      osc.addEventListener('ended', cleanup);
    } catch { /* 音效只做好事，失败不打断捏捏 */ }
  }

  function texture({ time = 0.12, gain = 0.025, from = 1000, to = 400, q = 0.9, delay = 0, attack = 0.018, pan = 0, highpass = 0 }) {
    const c = ready();
    if (!c || !noise) return;
    try {
      const t0 = c.currentTime + Math.max(0, Number(delay) || 0);
      const dur = Math.max(0.012, Number(time) || 0.12);
      const atk = Math.min(Math.max(0.0005, Number(attack) || 0.018), dur * 0.45);
      const src = c.createBufferSource();
      src.buffer = noise;
      const filter = c.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = q;
      filter.frequency.setValueAtTime(Math.max(40, from), t0);
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, to), t0 + dur);
      const amp = c.createGain();
      amp.gain.setValueAtTime(0.0001, t0);
      amp.gain.exponentialRampToValueAtTime(Math.max(0.0001, gain), t0 + atk);
      amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

      let cleanupNodes;
      if (highpass > 0) {
        const hp = c.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.setValueAtTime(highpass, t0);
        cleanupNodes = connectChain(c, [src, hp, filter, amp], pan, t0);
        src.addEventListener('ended', () => { try { hp.disconnect(); } catch { /* noop */ } });
      } else {
        cleanupNodes = connectChain(c, [src, filter, amp], pan, t0);
      }
      src.addEventListener('ended', cleanupNodes);

      // 随机选噪声片段起点，避免每次点按播放同一段噪声产生“机关枪同相感”。
      const maxOffset = Math.max(0, (noise.duration ?? 0.5) - dur - 0.05);
      const offset = maxOffset > 0 ? Math.random() * maxOffset : 0;
      src.start(t0, offset);
      src.stop(t0 + dur + 0.03);
    } catch { /* noop */ }
  }

  /** 糖壳/玻璃硬脆瞬态：1ms 高通噪声裂口 + 非谐波泛音“叮”。 */
  function snap({ from = 3800, to = 1600, time = 0.04, gain = 0.05, delay = 0, pan = 0, ringFreq = 0, ringGain = 0.016 }) {
    texture({ time, gain, from, to, q: 0.85, delay, attack: 0.0011, pan, highpass: 1300 });
    if (ringFreq > 0) {
      tone({ freq: ringFreq, endFreq: ringFreq * 0.93, time: Math.max(0.024, time * 0.95), gain: ringGain, type: 'triangle', delay, attack: 0.0012, pan });
    }
  }

  return {
    /** 按下：软软的下行「啾」。deep=true 时更低沉、更长一点。 */
    press(id, { deep = false } = {}) {
      const v = VOICES[id] ?? FALLBACK;
      if (deep) {
        tone({ freq: v.base * 1.25, endFreq: v.base * 0.42, time: 0.34, gain: 0.085, type: v.wave });
        tone({ freq: v.base * 0.63, endFreq: v.base * 0.3, time: 0.38, gain: 0.045, type: 'sine', delay: 0.02 });
        texture({ time: 0.26, gain: 0.03, from: v.texture * 0.75, to: v.texture * 0.32 });
      } else {
        tone({ freq: v.base * 1.35, endFreq: v.base * 0.62, time: 0.18, gain: 0.1, type: v.wave });
        texture({ time: 0.12, gain: 0.026, from: v.texture, to: v.texture * 0.48 });
      }
    },

    /** 松手：往上弹的小「啵」。 */
    release(id) {
      const v = VOICES[id] ?? FALLBACK;
      tone({ freq: v.base * 0.82, endFreq: v.base * 1.58, time: 0.14, gain: 0.06, type: v.wave });
      texture({ time: 0.05, gain: 0.012, from: v.texture * 1.5, to: v.texture * 0.9, q: 0.6 });
    },

    /** 打开音效 / 换角色时的轻声确认。 */
    blip(id) {
      const v = VOICES[id] ?? FALLBACK;
      tone({ freq: v.base * 1.05, endFreq: v.base * 1.34, time: 0.09, gain: 0.055, type: v.wave });
    },

    /** 今日份集满：轻柔的四音小和弦。 */
    celebrate() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, i) => {
        tone({ freq, endFreq: freq * 1.002, time: 0.42, gain: 0.06, type: 'sine', delay: i * 0.085 });
        tone({ freq: freq * 2, endFreq: freq * 2, time: 0.3, gain: 0.016, type: 'sine', delay: i * 0.085 });
      });
      texture({ time: 0.3, gain: 0.015, from: 2800, to: 900, q: 0.5, delay: 0.05 });
    },

    /** 脆壳跨级 / 单点小「咔」：1ms 起音裂响 + 两粒错落细裂 + 越裂越亮的糖晶泛音。level 1–3。 */
    crispTick(level = 1, pan = 0) {
      const lv = clamp(Number(level) || 1, 0, 3);
      const basePan = clamp(Number(pan) || 0, -0.8, 0.8);
      snap({ from: 4200 + lv * 480, to: 1650 + lv * 180, time: 0.034 + lv * 0.005, gain: 0.045 + lv * 0.008, pan: basePan, ringFreq: 1750 + lv * 390, ringGain: 0.02 + lv * 0.004 });
      // 后随两粒细裂，位置左右微散，像裂纹在表面蔓延。
      snap({ from: 5100 + lv * 320, to: 2400, time: 0.022, gain: 0.024 + lv * 0.004, delay: 0.009, pan: clamp(basePan - 0.28, -0.9, 0.9), ringFreq: 2900 + lv * 310, ringGain: 0.009 });
      if (lv >= 2) {
        snap({ from: 5600, to: 2700, time: 0.026, gain: 0.024 + lv * 0.004, delay: 0.021, pan: clamp(basePan + 0.3, -0.9, 0.9), ringFreq: 3650 + lv * 260, ringGain: 0.01 });
      }
      // 薄薄一层壳体受压低频底音，避免只有尖高频显得干刺。
      tone({ freq: 360 + lv * 40, endFreq: 165, time: 0.045, gain: 0.022, type: 'triangle', attack: 0.002, pan: basePan });
    },

    /** 按住爬坡时的细碎微裂声（由 app.js 按 90–210ms 节流调用）：短、轻、位置散。 */
    crispMicro(level = 1, pan = 0) {
      const lv = clamp(Number(level) || 1, 1, 4);
      const p = clamp((Number(pan) || 0) + (Math.random() - 0.5) * 0.35, -0.85, 0.85);
      snap({ from: 3300 + lv * 420 + Math.random() * 500, to: 1900 + lv * 150, time: 0.018 + Math.random() * 0.014, gain: 0.013 + lv * 0.0035, pan: p, ringFreq: 2400 + lv * 380 + Math.random() * 300, ringGain: 0.006 + lv * 0.0018 });
    },

    /** 糖壳碎开：瞬态爆点 + 撕裂碎裂级联 + 低频软芯闷弹 + 壳片落地弹跳时的清脆泛音（全部同步排程）。 */
    crispShatter() {
      const c = ready();
      if (!c) return;
      // 1. 第一声“咔嚓”爆点（0.9ms 起音，三频同时撕开）
      snap({ from: 5600, to: 2100, time: 0.052, gain: 0.085, delay: 0, pan: -0.12, ringFreq: 2650, ringGain: 0.03 });
      snap({ from: 4400, to: 1500, time: 0.06, gain: 0.068, delay: 0.011, pan: 0.2, ringFreq: 3420, ringGain: 0.02 });
      // 2. 撕裂级联：8 粒高低错落、声像散开的脆裂，模拟壳块接连崩开
      const grains = [
        [0.022, 4900, -0.52, 0.05], [0.046, 3850, 0.48, 0.048], [0.073, 5300, -0.28, 0.044],
        [0.108, 3200, 0.62, 0.038], [0.142, 4650, -0.62, 0.034], [0.188, 2900, 0.34, 0.03],
        [0.238, 4100, -0.36, 0.025], [0.295, 3550, 0.52, 0.021],
      ];
      for (const [delay, freq, pan, gain] of grains) {
        snap({ from: freq, to: freq * 0.42, time: 0.036 + (freq % 7) * 0.002, gain, delay, pan, ringFreq: freq * 0.72, ringGain: gain * 0.32 });
      }
      // 3. 低频壳体闷响 + 软芯露出的弹性底音
      texture({ time: 0.22, gain: 0.05, from: 900, to: 230, q: 0.55, delay: 0.004, attack: 0.002 });
      tone({ freq: 182, endFreq: 54, time: 0.24, gain: 0.115, type: 'sine', delay: 0.006, attack: 0.0025 });
      tone({ freq: 240, endFreq: 390, time: 0.14, gain: 0.028, type: 'sine', delay: 0.06, attack: 0.008 });
      // 4. 落地弹跳泛音：对齐数值弹道的首触地（约 0.48–0.55s）与两次回弹（约 0.70s / 0.88s），
      //    全部用 delay 同步创建并在未来 start(t)，静音统计在按下当下即确定，结束后自动 disconnect。
      const drops = [
        [0.48, -0.55, 3480, 0.016], [0.515, 0.42, 4120, 0.015], [0.56, -0.18, 3650, 0.013],
        [0.61, 0.62, 4520, 0.012], [0.69, -0.38, 3960, 0.01], [0.73, 0.28, 4780, 0.009],
        [0.84, 0.12, 4320, 0.008], [0.91, -0.26, 4900, 0.007],
      ];
      for (const [delay, pan, freq, gain] of drops) {
        tone({ freq, endFreq: freq * 0.97, time: 0.032, gain, type: 'sine', delay, attack: 0.001, pan });
        texture({ time: 0.016, gain: gain * 0.7, from: freq * 1.2, to: freq * 0.8, q: 1.6, delay, attack: 0.001, pan, highpass: 2200 });
      }
    },

    /** 边缘残壳剥落：短促壳裂 + 落后两声轻糖粒碰击。 */
    crispFlake(pan = 0) {
      const p = clamp(Number(pan) || 0, -0.85, 0.85);
      snap({ from: 3600, to: 1450, time: 0.042, gain: 0.032, pan: p, ringFreq: 2350, ringGain: 0.012 });
      tone({ freq: 3100, endFreq: 2950, time: 0.028, gain: 0.01, type: 'sine', delay: 0.26, attack: 0.001, pan: p * 0.8 });
      tone({ freq: 3850, endFreq: 3700, time: 0.022, gain: 0.007, type: 'sine', delay: 0.35, attack: 0.001, pan: p * 0.65 });
    },

    /** 揉软芯：低沉短促的硅胶摩擦声（不刺耳）。 */
    coreRub(intensity = 0.6) {
      const k = clamp(Number(intensity) || 0.6, 0.2, 1);
      texture({ time: 0.11, gain: 0.014 + k * 0.012, from: 780, to: 390, q: 2.4, attack: 0.012, pan: (Math.random() - 0.5) * 0.4 });
    },

    /** 重新裹壳：一层轻扫的糖霜沙沙声 + 糖粒轻落 + 柔和的两音确认。 */
    crispWrap() {
      texture({ time: 0.27, gain: 0.024, from: 620, to: 1900, q: 0.45 });
      texture({ time: 0.09, gain: 0.012, from: 3400, to: 2100, q: 1.1, delay: 0.16, attack: 0.004, pan: -0.25 });
      tone({ freq: 392, endFreq: 523.25, time: 0.2, gain: 0.052, type: 'sine' });
      tone({ freq: 523.25, endFreq: 659.25, time: 0.25, gain: 0.04, type: 'sine', delay: 0.095 });
    },
  };
}
