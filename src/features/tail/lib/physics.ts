import type {
  Barrier, ContactRecord, RootKey, SolveStartState, TailFrameState, TailSolveResult,
  TailStage, Vec2,
} from './types';
import { lerp, norm, perp, sub, wrapAngle } from './vec2';

const CONSTRAINT_ITERS = 80;
const CONSTRAINT_TOLERANCE = 1e-12;
/** 墙面法向投影松弛：每轮只消除部分穿透，让刚性段长可沿板面切向滑开 */
const WALL_PROJECTION_RELAX = 0.35;
const CONTACT_BETA_STEPS = 12;
/** 法向趋近低于该速度（米/秒）视为静接触，不再施加回弹，避免静止抖动 */
const REST_VELOCITY = 0.02;
const PENETRATION_TOL = 1e-7;

type MVec = [number, number];

type Candidate = {
  alpha: number;
  segment: number;
  beta: number;
  barrier: Barrier;
  barrierIndex: number;
  point: Vec2;
};

/** 尾根轨迹采样：关键帧之间线性插值，速度由相邻关键帧差分得到（常数段速度） */
export function sampleRoot(stage: TailStage, t: number): { position: Vec2; velocity: Vec2 } {
  const track: readonly RootKey[] = stage.rootTrack;
  const x = t * stage.fps;
  if (x <= track[0].frame) {
    return { position: track[0].position, velocity: [0, 0] };
  }
  const last = track.at(-1)!;
  if (x >= last.frame) return { position: last.position, velocity: [0, 0] };
  let lo = 0;
  let hi = track.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (track[mid].frame <= x) lo = mid;
    else hi = mid;
  }
  const a = track[lo];
  const b = track[lo + 1];
  const span = (b.frame - a.frame) / stage.fps;
  const blend = (x - a.frame) / (b.frame - a.frame);
  return {
    position: lerp(a.position, b.position, blend),
    velocity: [(b.position[0] - a.position[0]) / span, (b.position[1] - a.position[1]) / span],
  };
}

/** 角色身体朝向采样：朝向关键角之间线性插值（处理 -π/π 跨越） */
export function sampleHeading(stage: TailStage, t: number): { angle: number; rate: number } {
  const track = stage.headingTrack;
  const x = t * stage.fps;
  if (x <= track[0].frame) return { angle: track[0].angle, rate: 0 };
  const last = track.at(-1)!;
  if (x >= last.frame) return { angle: last.angle, rate: 0 };
  let lo = 0;
  let hi = track.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (track[mid].frame <= x) lo = mid;
    else hi = mid;
  }
  const a = track[lo];
  const b = track[lo + 1];
  const spanSeconds = (b.frame - a.frame) / stage.fps;
  const blend = (x - a.frame) / (b.frame - a.frame);
  const delta = wrapAngle(b.angle - a.angle);
  return { angle: wrapAngle(a.angle + delta * blend), rate: delta / spanSeconds };
}

function clone(points: readonly MVec[]): MVec[] {
  return points.map(p => [p[0], p[1]]);
}

function signed(barrier: Barrier, p: Vec2): number {
  const d = sub(p, barrier.point);
  return barrier.normal[0] * d[0] + barrier.normal[1] * d[1];
}

/**
 * 尾链二级运动求解器。
 * 段长由位置投影严格保持，铰节夹角在每次迭代中夹回活动范围；
 * 撞板使用扫掠连续碰撞检测定位首次接触时刻，再施加质量加权冲量，
 * 因此快速反身时不会因逐帧推回而凭空制造反弹。
 */
export class TailSolver {
  private readonly stage: TailStage;
  private readonly spec: TailStage['spec'];
  private readonly n: number;
  private readonly subdivision: number;
  private p: MVec[] = [];
  private v: MVec[] = [];
  private t = 0;
  private projectionCount = 0;

  constructor(stage: TailStage, subdivision: number) {
    if (!Number.isInteger(subdivision) || subdivision < 1) throw new Error('细分数需为正整数');
    this.stage = stage;
    this.spec = stage.spec;
    this.n = stage.spec.segmentCount;
    this.subdivision = subdivision;
  }

  private massWeight(index: number): number {
    return index === 0 ? 0 : 1 / this.spec.segmentMass;
  }

  /**
   * 位置级约束：联立铰节夹角、刚性段长与挡板不穿透。
   * 墙面采用带松弛的法向投影（每轮只消除部分穿透），刚性段长可把贴面邻居沿板面
   * 切向滑开，三者在足够迭代下协同收敛，不会在法向上互相弹射。
   * 返回每个自由点被墙面累计移走的法向位移。
   */
  private constrain(points: MVec[], headingVec: Vec2): MVec[] {
    const { segmentLength: L, hingeLimit, segmentCount } = this.spec;
    const wallCorrection: MVec[] = points.map(() => [0, 0]);
    let residual = Infinity;
    for (let iter = 0; iter < CONSTRAINT_ITERS && residual > CONSTRAINT_TOLERANCE; iter += 1) {
      residual = 0;
      // 铰节活动范围
      for (let i = 0; i < segmentCount; i += 1) {
        const e = sub(points[i + 1], points[i]);
        const eLength = Math.hypot(e[0], e[1]);
        if (eLength < 1e-12) continue;
        const ehat: Vec2 = [e[0] / eLength, e[1] / eLength];
        const ref: Vec2 = i === 0
          ? headingVec
          : norm(sub(points[i], points[i - 1]));
        const angle = Math.atan2(ref[0] * ehat[1] - ref[1] * ehat[0], ref[0] * ehat[0] + ref[1] * ehat[1]);
        if (Math.abs(angle) > hingeLimit) {
          const target = Math.max(-hingeLimit, Math.min(hingeLimit, angle));
          const delta = target - angle;
          const cos = Math.cos(delta);
          const sin = Math.sin(delta);
          const dx = points[i + 1][0] - points[i][0];
          const dy = points[i + 1][1] - points[i][1];
          points[i + 1] = [
            points[i][0] + dx * cos - dy * sin,
            points[i][1] + dx * sin + dy * cos,
          ];
          residual = Math.max(residual, Math.abs(delta));
        }
      }
      // 段长约束：全方向高斯-塞德尔投影（尾根 p0 驱动，不参与移动）
      for (let i = 0; i < segmentCount; i += 1) {
        const e = sub(points[i + 1], points[i]);
        const eLength = Math.hypot(e[0], e[1]);
        if (eLength < 1e-12) continue;
        const excess = eLength - L;
        if (Math.abs(excess) < 1e-10) continue;
        residual = Math.max(residual, Math.abs(excess) / L);
        const nx = e[0] / eLength;
        const ny = e[1] / eLength;
        if (i === 0) {
          points[i + 1] = [points[i + 1][0] - excess * nx, points[i + 1][1] - excess * ny];
        } else {
          points[i] = [points[i][0] + 0.5 * excess * nx, points[i][1] + 0.5 * excess * ny];
          points[i + 1] = [points[i + 1][0] - 0.5 * excess * nx, points[i + 1][1] - 0.5 * excess * ny];
        }
      }
      // 挡板不穿透：带松弛法向投影，切向位置保持不变
      for (const barrier of this.stage.barriers) {
        for (let i = 1; i <= segmentCount; i += 1) {
          const depth = signed(barrier, points[i]);
          if (depth > 0) {
            residual = Math.max(residual, depth / Math.max(L, 1e-9));
            const move = depth * WALL_PROJECTION_RELAX;
            const shift: MVec = [move * barrier.normal[0], move * barrier.normal[1]];
            points[i] = [points[i][0] - shift[0], points[i][1] - shift[1]];
            wallCorrection[i] = [wallCorrection[i][0] + shift[0], wallCorrection[i][1] + shift[1]];
          }
        }
      }
    }
    return wallCorrection;
  }

  /** 扫掠检测：返回子步内所有跨面候选，按时刻（再按挡板、段）升序 */
  private detectAll(oldPoints: readonly MVec[], newPoints: readonly MVec[]): Candidate[] {
    const candidates: Candidate[] = [];
    for (let bi = 0; bi < this.stage.barriers.length; bi += 1) {
      const barrier = this.stage.barriers[bi];
      for (let i = 0; i < this.n; i += 1) {
        const sA = signed(barrier, oldPoints[i]);
        const sB = signed(barrier, oldPoints[i + 1]);
        const eA = signed(barrier, newPoints[i]);
        const eB = signed(barrier, newPoints[i + 1]);
        for (let k = 0; k <= CONTACT_BETA_STEPS; k += 1) {
          const beta = k / CONTACT_BETA_STEPS;
          if (k === 0 && i > 0) continue; // 共享节点只由上一段的 beta=1 处理
          if (k === 0 && i === 0) continue; // 尾根是驱动点，豁免挡板
          const sOld = (1 - beta) * sA + beta * sB;
          const sNew = (1 - beta) * eA + beta * eB;
          // 仅当材料点在子步内从板外（严格为负）跨入板内才计为一次新撞击；
          // 已贴在板面上（sOld≈0）的点由静接触法向清零维持，不触发冲量，
          // 从而避免 alpha=0 的零时间步上反复施加反弹。
          if (sOld < -PENETRATION_TOL && sNew > PENETRATION_TOL) {
            const alpha = Math.min(1, Math.max(0, -sOld / (sNew - sOld)));
            const a = lerp(oldPoints[i], newPoints[i], alpha);
            const b = lerp(oldPoints[i + 1], newPoints[i + 1], alpha);
            candidates.push({ alpha, segment: i, beta, barrier, barrierIndex: bi, point: lerp(a, b, beta) });
          }
        }
      }
    }
    return candidates.sort((x, y) => x.alpha - y.alpha ||
      x.barrierIndex - y.barrierIndex || x.segment - y.segment || x.beta - y.beta);
  }

  /** 质量加权法向冲量：接触材料点的法向速度撞后变为 -e 倍撞前；低速为静接触（法向清零） */
  private applyImpulse(candidate: Candidate, velocities: MVec[]): {
    approach: number; rebound: number; effective: number; resting: boolean;
  } {
    const { segment, beta, barrier } = candidate;
    const a = segment;
    const b = segment + 1;
    const wA = this.massWeight(a);
    const wB = this.massWeight(b);
    const vPoint: Vec2 = [
      (1 - beta) * velocities[a][0] + beta * velocities[b][0],
      (1 - beta) * velocities[a][1] + beta * velocities[b][1],
    ];
    const vn = barrier.normal[0] * vPoint[0] + barrier.normal[1] * vPoint[1];
    const configured = barrier.restitution ?? this.spec.restitution;
    const resting = vn < REST_VELOCITY;
    const effective = resting ? 0 : configured;
    const denom = (1 - beta) ** 2 * wA + beta ** 2 * wB;
    if (denom <= 0 || vn <= 0) {
      return { approach: Math.max(0, vn), rebound: 0, effective, resting };
    }
    const impulse = -(1 + effective) * vn / denom;
    velocities[a] = [velocities[a][0] + wA * impulse * barrier.normal[0], velocities[a][1] + wA * impulse * barrier.normal[1]];
    velocities[b] = [velocities[b][0] + wB * impulse * barrier.normal[0], velocities[b][1] + wB * impulse * barrier.normal[1]];
    const post: Vec2 = [
      (1 - beta) * velocities[a][0] + beta * velocities[b][0],
      (1 - beta) * velocities[a][1] + beta * velocities[b][1],
    ];
    const rebound = -(barrier.normal[0] * post[0] + barrier.normal[1] * post[1]);
    return { approach: vn, rebound: Math.max(0, rebound), effective, resting };
  }

  /** 铰节角阻尼：对相邻段的相对角速度施加隐式一阶过滤 τ=-cω */
  private applyAngularDamping(h: number, rootRate: number) {
    const { angularDamping: c, segmentMass: m, segmentLength: L } = this.spec;
    const inertia = m * L * L;
    // 隐式欧拉阻尼：每步保留 exp(-c·h/I) 比例的相对角速度，稳定且与步长无关地耗散
    const retain = Math.exp(-(c * h) / inertia);
    for (let i = 0; i < this.n; i += 1) {
      const e = norm(sub(this.p[i + 1], this.p[i]));
      const tangent = perp(e);
      const omegaSegment = (this.v[i + 1][0] - this.v[i][0]) * tangent[0] / L +
        (this.v[i + 1][1] - this.v[i][1]) * tangent[1] / L;
      let omegaParent: number;
      if (i === 0) {
        omegaParent = rootRate;
      } else {
        const ePrev = norm(sub(this.p[i], this.p[i - 1]));
        const tPrev = perp(ePrev);
        const lPrev = Math.hypot(this.p[i][0] - this.p[i - 1][0], this.p[i][1] - this.p[i - 1][1]);
        omegaParent = (this.v[i][0] - this.v[i - 1][0]) * tPrev[0] / lPrev +
          (this.v[i][1] - this.v[i - 1][1]) * tPrev[1] / lPrev;
      }
      const deltaOmega = (retain - 1) * (omegaSegment - omegaParent);
      const dvx = tangent[0] * deltaOmega * L;
      const dvy = tangent[1] * deltaOmega * L;
      this.v[i + 1] = [this.v[i + 1][0] + dvx, this.v[i + 1][1] + dvy];
      if (i > 0) this.v[i] = [this.v[i][0] - dvx, this.v[i][1] - dvy];
    }
  }

  private headingVector(angle: number): Vec2 {
    return [Math.cos(angle), Math.sin(angle)];
  }

  /**
   * 推进一个子步，返回该步内的接触证据。
   * 速度级单边约束 + 联立位置约束：
   *  1) 自由积分得到试探位置（对相对尾根速度施加阻尼）；
   *  2) 在自由弹道上扫掠检测跨面撞击，对所有跨面段逐一施加质量加权法向冲量（带回弹）；
   *  3) 段长、铰限、挡板不穿透在同一迭代内联立投影收敛；
   *  4) 速度由约束后位置差分得到并阻尼；贴面静接触清零法向速度，绝不把约束修正反推成高速。
   */
  private step(h: number, frame: number): ContactRecord[] {
    const records: ContactRecord[] = [];
    const oldPoints = clone(this.p);
    const rootAfter = sampleRoot(this.stage, this.t + h);
    const headingAfter = sampleHeading(this.stage, this.t + h);

    // 1) 自由积分
    const candidatePoints = clone(this.p);
    const dampFactor = Math.exp(-this.spec.linearDamping * h);
    for (let i = 1; i <= this.n; i += 1) {
      // 对相对尾根的速度做阻尼：保留对驱动尾根的跟随，耗散尾梢自身的甩动
      const rel: MVec = [
        (this.v[i][0] - rootAfter.velocity[0]) * dampFactor,
        (this.v[i][1] - rootAfter.velocity[1]) * dampFactor,
      ];
      this.v[i] = [
        rootAfter.velocity[0] + rel[0],
        rootAfter.velocity[1] + rel[1] + this.spec.gravity * h,
      ];
      candidatePoints[i] = [this.p[i][0] + h * this.v[i][0], this.p[i][1] + h * this.v[i][1]];
    }
    candidatePoints[0] = [rootAfter.position[0], rootAfter.position[1]];

    // 2) 跨面撞击：在自由弹道（约束前的真实运动轨迹）上扫掠，所有跨面段逐一施加回弹冲量
    const impacts = this.detectAll(oldPoints, candidatePoints);
    for (const impact of impacts) {
      const result = this.applyImpulse(impact, this.v);
      if (!result.resting) {
        records.push({
          segment: impact.segment,
          barrierId: impact.barrier.id,
          time: this.t + impact.alpha * h,
          point: impact.point,
          approach: result.approach,
          restitution: result.effective,
          rebound: result.rebound,
          frame,
          subdivision: this.subdivision,
        });
      }
    }

    // 3) 位置约束：段长 + 铰限 + 挡板不穿透在同一迭代内联立收敛
    this.constrain(candidatePoints, this.headingVector(headingAfter.angle));
    this.p = candidatePoints;

    // 3.5) 速度由约束后位置差分得到（PBD 速度-位置一致），再施加相对尾根的阻尼耗散甩动
    const postDamp = Math.exp(-this.spec.linearDamping * h);
    for (let i = 1; i <= this.n; i += 1) {
      const derived: MVec = [
        (this.p[i][0] - oldPoints[i][0]) / h,
        (this.p[i][1] - oldPoints[i][1]) / h,
      ];
      const rel: MVec = [
        (derived[0] - rootAfter.velocity[0]) * postDamp,
        (derived[1] - rootAfter.velocity[1]) * postDamp,
      ];
      this.v[i] = [rootAfter.velocity[0] + rel[0], rootAfter.velocity[1] + rel[1]];
    }

    // 4) 静接触：贴面且法向速度仍指向板面的点清零法向速度；统计残余穿透作为兜底证据
    for (let i = 1; i <= this.n; i += 1) {
      for (const barrier of this.stage.barriers) {
        const depth = signed(barrier, this.p[i]);
        const vn = this.v[i][0] * barrier.normal[0] + this.v[i][1] * barrier.normal[1];
        if (vn > 0 && depth > -PENETRATION_TOL) {
          this.v[i] = [this.v[i][0] - vn * barrier.normal[0], this.v[i][1] - vn * barrier.normal[1]];
        }
        if (depth > PENETRATION_TOL) this.projectionCount += 1;
      }
      if (!Number.isFinite(this.v[i][0]) || !Number.isFinite(this.v[i][1])) this.v[i] = [0, 0];
    }
    this.v[0] = [rootAfter.velocity[0], rootAfter.velocity[1]];
    this.applyAngularDamping(h, headingAfter.rate);
    this.t += h;
    return records;
  }

  private snapshot(frame: number): TailFrameState {
    return {
      frame,
      time: this.t,
      root: [this.p[0][0], this.p[0][1]],
      points: this.p.map(point => [point[0], point[1]] satisfies MVec),
      velocities: this.v.map(point => [point[0], point[1]] satisfies MVec),
    };
  }

  run(start?: SolveStartState): TailSolveResult {
    const { fps, frameCount, spec } = this.stage;
    const startFrame = start?.frame ?? 0;
    this.t = start?.time ?? 0;
    const sourcePoints = start ? start.points : this.stage.initial.points;
    const sourceVelocities = start
      ? start.velocities
      : this.stage.initial.points.map(() => [0, 0] as MVec);
    this.p = sourcePoints.map(p => [p[0], p[1]]);
    this.v = sourceVelocities.map(p => [p[0], p[1]]);
    if (!start) this.v[0] = [this.stage.initial.rootVelocity[0], this.stage.initial.rootVelocity[1]];
    const firstRoot = sampleRoot(this.stage, this.t);
    this.p[0] = [firstRoot.position[0], firstRoot.position[1]];
    this.v[0] = [firstRoot.velocity[0], firstRoot.velocity[1]];
    this.constrain(this.p, this.headingVector(sampleHeading(this.stage, this.t).angle));
    this.projectionCount = 0;

    const frames: TailFrameState[] = [];
    const contacts: ContactRecord[] = [];
    if (startFrame === 0) frames.push(this.snapshot(0));
    const h = 1 / fps / this.subdivision;
    for (let frame = startFrame; frame < frameCount - 1; frame += 1) {
      for (let k = 0; k < this.subdivision; k += 1) {
        contacts.push(...this.step(h, frame));
      }
      frames.push(this.snapshot(frame + 1));
    }

    const tipPath = frames.map(state => state.points.at(-1)!);
    let maxLengthError = 0;
    let maxHingeViolation = 0;
    for (const state of frames) {
      for (let i = 0; i < this.n; i += 1) {
        const e = sub(state.points[i + 1], state.points[i]);
        maxLengthError = Math.max(maxLengthError, Math.abs(Math.hypot(e[0], e[1]) - spec.segmentLength));
        if (i > 0) {
          const ref = norm(sub(state.points[i], state.points[i - 1]));
          const ehat = norm(e);
          const angle = Math.abs(Math.atan2(ref[0] * ehat[1] - ref[1] * ehat[0], ref[0] * ehat[0] + ref[1] * ehat[1]));
          maxHingeViolation = Math.max(maxHingeViolation, Math.max(0, angle - spec.hingeLimit));
        }
      }
    }
    const finalState = frames.at(-1)!;
    const finalEnergy = 0.5 * spec.segmentMass *
      finalState.velocities.slice(1).reduce((sum, velocity) => sum + velocity[0] ** 2 + velocity[1] ** 2, 0);
    const first = contacts[0] ?? null;
    return {
      frames,
      tipPath,
      contacts,
      firstContactTime: first ? first.time : null,
      firstContactFrame: first ? first.frame : null,
      subdivision: this.subdivision,
      finalEnergy,
      maxLengthError,
      maxHingeViolation,
      projectionCount: this.projectionCount,
    };
  }
}

export function solveTail(stage: TailStage, subdivision: number, start?: SolveStartState): TailSolveResult {
  return new TailSolver(stage, subdivision).run(start);
}
