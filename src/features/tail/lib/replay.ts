import { solveTail } from './physics';
import type { SolveStartState, TailExport, TailSolveResult, TailStage, Vec2 } from './types';
import { distance } from './vec2';

export type ReplayPath = 'fromHead' | 'scrubResume' | 'jumpToFrame';

export const replayLabels: Record<ReplayPath, string> = {
  fromHead: '从头播放',
  scrubResume: '接触处倒拖再播放',
  jumpToFrame: '直接进入同一帧',
};

export function startStateAt(result: TailSolveResult, frame: number): SolveStartState {
  const index = Math.min(Math.max(0, frame), result.frames.length - 1);
  const state = result.frames[index];
  return {
    frame: index,
    time: state.time,
    root: state.root,
    rootVelocity: state.velocities[0],
    points: state.points,
    velocities: state.velocities,
  };
}

export type ReplayReport = {
  frame: number;
  subdivision: number;
  maxPointGap: number;
  maxVelocityGap: number;
  worstFrame: number;
  consistent: boolean;
  paths: Record<ReplayPath, TailSolveResult>;
};

const POSITION_TOLERANCE = 1e-6;
const VELOCITY_TOLERANCE = 1e-5;

/**
 * 三种播放路径必须重现同一条尾链：
 * 分段求解仅以起始状态为输入，物理上与从头求解在时间上局部，因此逐帧状态应一致。
 */
export function checkReplayConsistency(stage: TailStage, frame: number, subdivision: number): ReplayReport {
  const full = solveTail(stage, subdivision);
  const start = startStateAt(full, frame);
  const resumed = solveTail(stage, subdivision, start);
  const jumped = solveTail(stage, subdivision, { ...start });

  const paths: Record<ReplayPath, TailSolveResult> = {
    fromHead: full,
    scrubResume: resumed,
    jumpToFrame: jumped,
  };

  let maxPointGap = 0;
  let maxVelocityGap = 0;
  let worstFrame = frame;
  // 分段求解的 frames[0] 对应完整求解的 frame+1（起始态本身不入帧序列）
  for (let index = 0; index < resumed.frames.length; index += 1) {
    const fullIndex = frame + 1 + index;
    if (fullIndex >= full.frames.length) break;
    const a = full.frames[fullIndex];
    for (const result of [resumed.frames[index], jumped.frames[index]]) {
      for (let i = 0; i < a.points.length; i += 1) {
        const pointGap = distance(a.points[i], result.points[i]);
        const velocityGap = distance(a.velocities[i], result.velocities[i] as Vec2);
        if (pointGap > maxPointGap) {
          maxPointGap = pointGap;
          worstFrame = a.frame;
        }
        maxVelocityGap = Math.max(maxVelocityGap, velocityGap);
      }
    }
  }

  return {
    frame,
    subdivision,
    maxPointGap,
    maxVelocityGap,
    worstFrame,
    consistent: maxPointGap <= POSITION_TOLERANCE && maxVelocityGap <= VELOCITY_TOLERANCE,
    paths,
  };
}

export type ImportVerification = {
  stageMatch: boolean;
  coarseContactMatch: boolean;
  fineContactMatch: boolean;
  maxCoarseTipGap: number;
  maxFineTipGap: number;
  ok: boolean;
};

/** 读回导出文件后，用两档精度从保存的起始状态重算，核对同一次撞板 */
export function verifyImport(data: TailExport): ImportVerification {
  const stage: TailStage = data.stage;
  const check = (stored: TailSolveResult, subdivision: number) => {
    const recomputed = solveTail(stage, subdivision, data.start);
    const offset = stored.frames.length - recomputed.frames.length;
    let maxTipGap = 0;
    for (let i = 0; i < recomputed.tipPath.length; i += 1) {
      maxTipGap = Math.max(maxTipGap, distance(stored.tipPath[offset + i], recomputed.tipPath[i]));
    }
    const storedFirst = stored.contacts[0];
    const newFirst = recomputed.contacts[0];
    const contactMatch = (!storedFirst && !newFirst) ||
      (!!storedFirst && !!newFirst &&
        storedFirst.barrierId === newFirst.barrierId &&
        storedFirst.segment === newFirst.segment &&
        Math.abs(storedFirst.time - newFirst.time) <= 1 / stage.fps);
    return { contactMatch, maxTipGap };
  };
  const coarse = check(data.evidence.coarse, data.evidence.coarse.subdivision);
  const fine = check(data.evidence.fine, data.evidence.fine.subdivision);
  return {
    stageMatch: stage.spec.segmentCount === data.start.points.length - 1,
    coarseContactMatch: coarse.contactMatch,
    fineContactMatch: fine.contactMatch,
    maxCoarseTipGap: coarse.maxTipGap,
    maxFineTipGap: fine.maxTipGap,
    ok: coarse.contactMatch && fine.contactMatch &&
      Math.max(coarse.maxTipGap, fine.maxTipGap) <= TIP_GAP_TOLERANCE,
  };
}

const TIP_GAP_TOLERANCE = 1e-6;
