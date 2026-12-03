import type { TailSolveResult, TailStage } from './types';
import { distance } from './vec2';
import { solveTail } from './physics';

export type PrecisionLevel = {
  id: 'coarse' | 'fine';
  label: string;
  subdivision: number;
};

export const DEFAULT_PRECISION: Record<PrecisionLevel['id'], PrecisionLevel> = {
  coarse: { id: 'coarse', label: '标准 8×', subdivision: 8 },
  fine: { id: 'fine', label: '精细 40×', subdivision: 40 },
};

export type UnstableSpan = {
  start: number;
  end: number;
  reason: string;
};

export type ConvergenceReport = {
  coarse: TailSolveResult;
  fine: TailSolveResult;
  /** 两档精度首次接触时刻之差（秒）；无接触为 null */
  firstContactTimeGap: number | null;
  /** 首次接触是否发生在同一帧区间 */
  firstContactFrameMatch: boolean;
  /** 两档精度首次接触是否为同一块挡板、同一段 */
  firstContactIdentityMatch: boolean;
  /** 逐帧尾梢最大偏差（米） */
  maxTipDeviation: number;
  /** 尾梢偏差最大的帧 */
  maxTipDeviationFrame: number;
  /** 接触次数差 */
  contactCountGap: number;
  /** 结论未稳定的帧区间，可在时间线跳查 */
  unstableSpans: UnstableSpan[];
  /** 整体是否收敛（容差内） */
  stable: boolean;
};

const TIME_TOLERANCE = 1 / 240; // 半帧（30fps 下约 0.0042s）的一半量级
const TIP_TOLERANCE = 0.01; // 1 cm

export function analyzeConvergence(stage: TailStage): ConvergenceReport {
  const coarse = solveTail(stage, DEFAULT_PRECISION.coarse.subdivision);
  const fine = solveTail(stage, DEFAULT_PRECISION.fine.subdivision);
  const count = Math.min(coarse.tipPath.length, fine.tipPath.length);
  let maxTipDeviation = 0;
  let maxTipDeviationFrame = 0;
  const perFrame: number[] = [];
  for (let frame = 0; frame < count; frame += 1) {
    const gap = distance(coarse.tipPath[frame], fine.tipPath[frame]);
    perFrame.push(gap);
    if (gap > maxTipDeviation) {
      maxTipDeviation = gap;
      maxTipDeviationFrame = frame;
    }
  }

  const firstCoarse = coarse.contacts[0] ?? null;
  const firstFine = fine.contacts[0] ?? null;
  const firstContactTimeGap = firstCoarse && firstFine
    ? Math.abs(firstCoarse.time - firstFine.time)
    : null;
  const firstContactFrameMatch = firstCoarse?.frame === firstFine?.frame;
  const firstContactIdentityMatch = !!firstCoarse && !!firstFine &&
    firstCoarse.barrierId === firstFine.barrierId && firstCoarse.segment === firstFine.segment;
  const contactCountGap = Math.abs(coarse.contacts.length - fine.contacts.length);

  const unstableSpans: UnstableSpan[] = [];
  const mark = (frame: number, reason: string) => {
    const last = unstableSpans.at(-1);
    if (last && last.reason === reason && last.end + 1 === frame) last.end = frame;
    else unstableSpans.push({ start: frame, end: frame, reason });
  };
  for (let frame = 0; frame < count; frame += 1) {
    if (perFrame[frame] > TIP_TOLERANCE) mark(frame, '尾梢路径偏差 > 1 cm');
  }
  if (firstContactTimeGap !== null && firstContactTimeGap > TIME_TOLERANCE) {
    const frame = firstFine?.frame ?? 0;
    for (let f = Math.max(0, frame - 1); f <= Math.min(count - 1, frame + 1); f += 1) {
      mark(f, '首次接触时刻未收敛');
    }
  }
  if (!firstContactFrameMatch || !firstContactIdentityMatch) {
    const frame = (firstFine ?? firstCoarse)?.frame ?? 0;
    mark(Math.min(count - 1, frame), '首次接触对象/帧不一致');
  }

  const stable = (firstContactTimeGap === null || firstContactTimeGap <= TIME_TOLERANCE) &&
    firstContactFrameMatch && firstContactIdentityMatch &&
    maxTipDeviation <= TIP_TOLERANCE && contactCountGap <= 2;

  return {
    coarse, fine,
    firstContactTimeGap,
    firstContactFrameMatch,
    firstContactIdentityMatch,
    maxTipDeviation,
    maxTipDeviationFrame,
    contactCountGap,
    unstableSpans,
    stable,
  };
}
