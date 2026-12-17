/**
 * 捏捏乐 · 现场合成的小声音（Web Audio）。
 * 没有音频文件、没有第三方库；首次手势时才会创建 AudioContext。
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
  const length = Math.floor(ctx.sampleRate * 0.35);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let seed = 918273;
  for (let i = 0; i < length; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    data[i] = (seed / 0xffffffff) * 2 - 1;
  }
  return buffer;
}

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

  function tone({ freq, endFreq, time = 0.16, gain = 0.08, type = 'sine', delay = 0 }) {
    const c = ready();
    if (!c) return;
    try {
      const t0 = c.currentTime + delay;
      const osc = c.createOscillator();
      const amp = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(20, freq), t0);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + time);
      amp.gain.setValueAtTime(0.0001, t0);
      amp.gain.exponentialRampToValueAtTime(Math.max(0.0001, gain), t0 + 0.014);
      amp.gain.exponentialRampToValueAtTime(0.0001, t0 + time);
      osc.connect(amp);
      amp.connect(master);
      osc.start(t0);
      osc.stop(t0 + time + 0.03);
      osc.addEventListener('ended', () => {
        try { amp.disconnect(); osc.disconnect(); } catch { /* noop */ }
      });
    } catch { /* 音效只做好事，失败不打断捏捏 */ }
  }

  function texture({ time = 0.12, gain = 0.025, from = 1000, to = 400, q = 0.9, delay = 0 }) {
    const c = ready();
    if (!c || !noise) return;
    try {
      const t0 = c.currentTime + delay;
      const src = c.createBufferSource();
      src.buffer = noise;
      const filter = c.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = q;
      filter.frequency.setValueAtTime(Math.max(40, from), t0);
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, to), t0 + time);
      const amp = c.createGain();
      amp.gain.setValueAtTime(0.0001, t0);
      amp.gain.exponentialRampToValueAtTime(gain, t0 + 0.018);
      amp.gain.exponentialRampToValueAtTime(0.0001, t0 + time);
      src.connect(filter);
      filter.connect(amp);
      amp.connect(master);
      src.start(t0);
      src.stop(t0 + time + 0.03);
      src.addEventListener('ended', () => {
        try { amp.disconnect(); filter.disconnect(); src.disconnect(); } catch { /* noop */ }
      });
    } catch { /* noop */ }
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

    /** 脆皮捏捏：按下 / 每升一级裂纹时的一小口清脆「咔」。level 1–3 越高越亮。 */
    crispTick(level = 1) {
      const lift = Math.max(0, Math.min(3, Number(level) || 1));
      texture({ time: 0.035 + lift * 0.008, gain: 0.028 + lift * 0.008, from: 2600 + lift * 650, to: 1100 + lift * 250, q: 0.62 });
      tone({ freq: 900 + lift * 260, endFreq: 620 + lift * 120, time: 0.026 + lift * 0.004, gain: 0.024 + lift * 0.004, type: 'triangle' });
    },

    /** 脆皮捏捏：糖壳碎开——几粒高低不一的脆裂 + 一下闷闷的「咔嚓」底响。 */
    crispShatter() {
      [0, 0.036, 0.078, 0.118, 0.16].forEach((delay, i) => {
        texture({
          time: 0.055 + i * 0.012, gain: 0.07 - i * 0.006,
          from: 4200 - i * 360, to: 1250 - i * 130, q: 0.72, delay,
        });
      });
      texture({ time: 0.24, gain: 0.045, from: 980, to: 260, q: 0.58, delay: 0.01 });
      tone({ freq: 185, endFreq: 62, time: 0.22, gain: 0.11, type: 'sine' });
      tone({ freq: 1280, endFreq: 560, time: 0.085, gain: 0.035, type: 'triangle', delay: 0.012 });
    },

    /** 脆皮捏捏：重新裹壳——一层轻扫的沙沙声与柔和的两音。 */
    crispWrap() {
      texture({ time: 0.27, gain: 0.024, from: 620, to: 1900, q: 0.45 });
      tone({ freq: 392, endFreq: 523.25, time: 0.2, gain: 0.052, type: 'sine' });
      tone({ freq: 523.25, endFreq: 659.25, time: 0.25, gain: 0.04, type: 'sine', delay: 0.095 });
    },
  };
}
