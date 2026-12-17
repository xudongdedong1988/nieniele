/** 捏捏的弹簧物理与形变，不碰 DOM，方便在 Node 里验证。 */

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function createSquishState() {
  return { amount: 0, velocity: 0 };
}

/**
 * 一帧弹簧积分：欠阻尼，所以松手后会略微过冲、抖两下再停。
 * target: 0 = 松开；0~0.8 = 普通按住；1 左右 = 深捏 / 多指。
 * reduced: 尊重「减少动态效果」时抬高阻尼、不做大幅过冲。
 */
export function stepSquish(state, dt, target, { reduced = false } = {}) {
  const h = clamp(Number(dt) || 0, 0, 0.04);
  if (h === 0) return state;
  const safeTarget = clamp(Number(target) || 0, 0, 1.2);
  const stiffness = reduced ? 150 : target > state.amount ? 220 : 200;
  const damping = reduced ? 26 : 11.5;

  const accel = (safeTarget - state.amount) * stiffness - state.velocity * damping;
  state.velocity += accel * h;
  state.amount += state.velocity * h;

  // 软垫边界：压到 0 不能倒着走，给一点弹性反跳；最深也有上限。
  if (state.amount < 0) {
    state.amount = 0;
    state.velocity = Math.abs(state.velocity) * (reduced ? 0 : 0.28);
  }
  if (state.amount > 1.25) {
    state.amount = 1.25;
    state.velocity = -Math.abs(state.velocity) * 0.2;
  }
  if (!Number.isFinite(state.amount) || !Number.isFinite(state.velocity)) {
    state.amount = 0;
    state.velocity = 0;
  }
  if (Math.abs(state.velocity) < 0.0015 && Math.abs(safeTarget - state.amount) < 0.002) {
    state.amount = safeTarget;
    state.velocity = 0;
  }
  return state;
}

/** 能否停止 rAF：无按压且弹簧已经回家。 */
export function isSquishSettled(state, target = 0) {
  return Math.abs(state.amount - target) < 0.002 && Math.abs(state.velocity) < 0.003;
}

/** 根据压缩量 amount 与手势拖动 dragX/dragY（大致像素）算形变。 */
export function squishPose(amount, dragX = 0, dragY = 0, reduced = false) {
  const a = clamp(Number(amount) || 0, 0, 1.25);
  const side = clamp((Number(dragX) || 0) / 90, -1, 1);
  const lift = clamp((Number(dragY) || 0) / 90, -1, 1);
  if (reduced) {
    return {
      x: 0,
      y: 0,
      rotate: 0,
      scaleX: 1 + 0.16 * Math.min(a, 1),
      scaleY: 1 - 0.18 * Math.min(a, 1) + Math.max(0, a - 1) * 0.2,
    };
  }
  return {
    x: side * 26,
    y: a * 4 + lift * 18,
    rotate: side * 7,
    scaleX: 1 + 0.27 * a + Math.abs(side) * 0.07,
    scaleY: 1 - 0.29 * Math.min(a, 1) + Math.max(0, a - 1) * 0.3,
  };
}

export function squishTransform(amount, dragX = 0, dragY = 0, reduced = false) {
  const p = squishPose(amount, dragX, dragY, reduced);
  return `translate(${p.x.toFixed(2)}px, ${p.y.toFixed(2)}px) rotate(${p.rotate.toFixed(2)}deg) scale(${p.scaleX.toFixed(3)}, ${p.scaleY.toFixed(3)})`;
}

/** 把拖动像素换成 -1..1 的形变偏移：拖得远，倾斜更多，但有上限。 */
export function dragToOffset(dx, dy, width = 360) {
  const unit = Math.max(160, Number(width) || 360);
  return {
    x: clamp((dx / unit) * 190, -95, 95),
    y: clamp((dy / unit) * 190, -95, 95),
  };
}
