import test from 'node:test';
import assert from 'node:assert/strict';
import { createSquishSound } from '../src/sound.js';

class FakeParam {
  constructor(value = 0) {
    this.value = value;
    this.events = [];
  }
  setValueAtTime(v, t) {
    this.value = v;
    this.events.push({ type: 'set', v, t });
  }
  exponentialRampToValueAtTime(v, t) {
    this.value = v;
    this.events.push({ type: 'exp', v, t });
  }
}

class FakeNode {
  constructor(kind) {
    this.kind = kind;
    this.connections = [];
    this.disconnected = false;
    this.listeners = {};
  }
  connect(target) {
    this.connections.push(target);
    return target;
  }
  disconnect() {
    this.disconnected = true;
  }
  addEventListener(type, fn) {
    (this.listeners[type] ||= []).push(fn);
  }
  emit(type) {
    for (const fn of this.listeners[type] ?? []) fn();
  }
  start(t = 0, offset) {
    this.startTime = t;
    this.startOffset = offset;
  }
  stop(t) {
    this.stopTime = t;
  }
}

class FakeAudioContext {
  constructor() {
    FakeAudioContext.instances.push(this);
    this.currentTime = 0;
    this.sampleRate = 48000;
    this.state = 'running';
    this.destination = { kind: 'destination' };
    this.oscillators = [];
    this.sources = [];
    this.gains = [];
    this.filters = [];
    this.panners = [];
  }
  createGain() {
    const n = new FakeNode('gain');
    n.gain = new FakeParam(1);
    this.gains.push(n);
    return n;
  }
  createOscillator() {
    const n = new FakeNode('osc');
    n.type = 'sine';
    n.frequency = new FakeParam(440);
    this.oscillators.push(n);
    return n;
  }
  createBufferSource() {
    const n = new FakeNode('source');
    this.sources.push(n);
    return n;
  }
  createBiquadFilter() {
    const n = new FakeNode('filter');
    n.type = 'lowpass';
    n.Q = new FakeParam(1);
    n.frequency = new FakeParam(350);
    this.filters.push(n);
    return n;
  }
  createStereoPanner() {
    const n = new FakeNode('panner');
    n.pan = new FakeParam(0);
    this.panners.push(n);
    return n;
  }
  createBuffer(channels, length, sampleRate) {
    const data = new Float32Array(length);
    return { duration: length / sampleRate, getChannelData: () => data };
  }
  resume() {
    this.state = 'running';
    return Promise.resolve();
  }
}
FakeAudioContext.instances = [];

function withAudioContext(Ctor, fn) {
  const prevAC = globalThis.AudioContext;
  const prevWebkit = globalThis.webkitAudioContext;
  FakeAudioContext.instances = [];
  globalThis.AudioContext = Ctor;
  globalThis.webkitAudioContext = undefined;
  try {
    return fn();
  } finally {
    if (prevAC === undefined) delete globalThis.AudioContext;
    else globalThis.AudioContext = prevAC;
    if (prevWebkit === undefined) delete globalThis.webkitAudioContext;
    else globalThis.webkitAudioContext = prevWebkit;
  }
}

/** 取非 master 的音量包络节点，计算每个包络从起始静默到峰值之间的起音时间（秒）。 */
function attackDurations(ctx) {
  return ctx.gains.slice(1).map((g) => {
    const setIdx = g.gain.events.findIndex((e) => e.type === 'set');
    const peakIdx = g.gain.events.findIndex((e, i) => i > setIdx && e.type === 'exp' && e.v > 0.0005);
    assert.ok(setIdx >= 0 && peakIdx > setIdx, '每个包络都应有起始值与峰值包络');
    return g.gain.events[peakIdx].t - g.gain.events[setIdx].t;
  });
}

test('音频：首次调用前不创建 AudioContext；crispTick 全部包络起音 ≤2.5ms（脆而非闷）', () => {
  withAudioContext(FakeAudioContext, () => {
    const s = createSquishSound();
    assert.equal(FakeAudioContext.instances.length, 0, '未发声前不创建上下文');
    s.crispTick(2, 0.25);
    assert.equal(FakeAudioContext.instances.length, 1);
    const ctx = FakeAudioContext.instances[0];
    const attacks = attackDurations(ctx);
    assert.ok(attacks.length >= 4);
    for (const a of attacks) assert.ok(a >= 0.0005 && a <= 0.0025, `瞬态起音应 0.5–2.5ms，实测 ${(a * 1000).toFixed(2)}ms`);
    assert.ok(ctx.oscillators.every((o) => o.stopTime > o.startTime), '所有振荡器都有停止时间，不会泄漏长鸣');
    assert.ok(ctx.sources.every((n) => n.stopTime > n.startTime && n.startOffset >= 0));
    assert.ok(ctx.panners.length >= 1, '声像参数生效时创建 StereoPanner');
  });
});

test('音频：crispShatter 同步排程落地泛音（未来 start 时间），用 StereoPanner 散布并正确断开清理', () => {
  withAudioContext(FakeAudioContext, () => {
    const s = createSquishSound();
    s.crispShatter();
    const ctx = FakeAudioContext.instances[0];
    const delayedSine = ctx.oscillators.filter((o) => o.type === 'sine' && o.startTime >= 0.4);
    assert.ok(delayedSine.length >= 8, `应有 ≥8 个延迟落地的清脆泛音，实测 ${delayedSine.length}`);
    assert.ok(delayedSine.every((o) => o.startTime < 1.2), '延迟都在落地时间窗内（0.4–1.2s）');
    assert.ok(ctx.panners.length >= 8, '不同碎片有不同声像位置');
    assert.ok(ctx.panners.every((p) => Math.abs(p.pan.value) <= 1));
    for (const a of attackDurations(ctx)) assert.ok(a <= 0.0121, `碎壳包络起音都应干脆（≤12ms），实测 ${(a * 1000).toFixed(2)}ms`);

    // 触发 ended：源节点与它的增益都应 disconnect。
    const target = ctx.oscillators[0];
    target.emit('ended');
    assert.equal(target.disconnected, true);
  });
});

test('音频：软模式 press 仍保持原 14ms 柔和起音，不被脆壳瞬态参数污染', () => {
  withAudioContext(FakeAudioContext, () => {
    const s = createSquishSound();
    s.press('peach');
    const ctx = FakeAudioContext.instances[0];
    const attacks = attackDurations(ctx);
    assert.ok(attacks.length === 2);
    assert.ok(Math.abs(attacks[0] - 0.014) < 1e-9, `软音起音保持 14ms，实测 ${attacks[0]}`);
    assert.ok(Math.abs(attacks[1] - 0.018) < 1e-9, `软噪声起音保持 18ms，实测 ${attacks[1]}`);
  });
});

test('音频：微裂、残壳剥落、揉芯摩擦、重裹参数全部有限且节点按时停止', () => {
  withAudioContext(FakeAudioContext, () => {
    const s = createSquishSound();
    s.crispMicro(2, 0.4);
    s.crispFlake(-0.35);
    s.coreRub(0.8);
    s.crispWrap();
    const ctx = FakeAudioContext.instances[0];
    for (const o of ctx.oscillators) {
      for (const e of o.frequency.events) {
        assert.ok(Number.isFinite(e.v) && Number.isFinite(e.t) && e.v > 0);
      }
      assert.ok(o.stopTime > o.startTime);
    }
    for (const src of ctx.sources) assert.ok(src.stopTime > src.startTime);
  });
});

test('音频：无 StereoPanner 的旧浏览器静默回退直连 master；无 AudioContext 环境所有方法不抛错', () => {
  class NoPanContext extends FakeAudioContext {}
  NoPanContext.prototype.createStereoPanner = undefined;
  withAudioContext(NoPanContext, () => {
    const s = createSquishSound();
    s.crispTick(3, 0.5);
    s.crispShatter();
    s.crispFlake(0.3);
    const ctx = FakeAudioContext.instances[0];
    assert.equal(ctx.panners.length, 0);
    assert.ok(ctx.oscillators.length > 5 && ctx.sources.length > 5);
  });

  const prevAC = globalThis.AudioContext;
  const prevWebkit = globalThis.webkitAudioContext;
  delete globalThis.AudioContext;
  delete globalThis.webkitAudioContext;
  try {
    const s = createSquishSound();
    assert.doesNotThrow(() => {
      s.press('peach');
      s.crispTick(2);
      s.crispMicro(2);
      s.crispShatter();
      s.crispFlake();
      s.coreRub();
      s.crispWrap();
    });
  } finally {
    if (prevAC !== undefined) globalThis.AudioContext = prevAC;
    if (prevWebkit !== undefined) globalThis.webkitAudioContext = prevWebkit;
  }
});
