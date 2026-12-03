import { useCallback, useEffect, useMemo, useState } from 'react';
import { analyzeConvergence, DEFAULT_PRECISION, type ConvergenceReport } from '../lib/convergence';
import { createDefaultStage } from '../lib/defaultStage';
import { checkReplayConsistency, type ImportVerification, type ReplayReport } from '../lib/replay';
import type { Barrier, HeadingKey, RootKey, TailStage, Vec2 } from '../lib/types';

export function useTailDesk() {
  const [stage, setStage] = useState<TailStage>(() => createDefaultStage());
  const [frame, setFrame] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [precision, setPrecision] = useState<'coarse' | 'fine'>('fine');
  const [replay, setReplay] = useState<ReplayReport | null>(null);
  const [importVerification, setImportVerification] = useState<ImportVerification | null>(null);

  const report: ConvergenceReport = useMemo(() => analyzeConvergence(stage), [stage]);
  const activeResult = report[precision];

  useEffect(() => {
    setFrame(current => Math.min(current, stage.frameCount - 1));
  }, [stage.frameCount]);

  useEffect(() => {
    if (!playing) return;
    let from = performance.now();
    let carry = 0;
    let request = 0;
    const tick = (now: number) => {
      carry += Math.max(0, now - from) * stage.fps / 1000;
      from = now;
      const advance = Math.floor(carry);
      if (advance > 0) {
        carry -= advance;
        setFrame(current => {
          const next = current + advance;
          if (next >= stage.frameCount) {
            setPlaying(false);
            return stage.frameCount - 1;
          }
          return next;
        });
      }
      request = requestAnimationFrame(tick);
    };
    request = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(request);
  }, [playing, stage.fps, stage.frameCount]);

  const seek = useCallback((next: number) => {
    setPlaying(false);
    setFrame(Math.min(stage.frameCount - 1, Math.max(0, Math.round(next))));
  }, [stage.frameCount]);

  const updateSpec = useCallback((patch: Partial<TailStage['spec']>) => {
    setStage(current => {
      const next: TailStage = { ...current, spec: { ...current.spec, ...patch } };
      return rebuildInitial(next);
    });
    setImportVerification(null);
    setReplay(null);
  }, []);

  const updateBarrier = useCallback((id: string, patch: Partial<Omit<Barrier, 'id'>>) => {
    setStage(current => ({
      ...current,
      barriers: current.barriers.map(barrier => barrier.id === id
        ? normalizeBarrier({ ...barrier, ...patch })
        : barrier),
    }));
    setImportVerification(null);
    setReplay(null);
  }, []);

  const setRootTrack = useCallback((rootTrack: readonly RootKey[]) => {
    setStage(current => ({ ...current, rootTrack: [...rootTrack].sort((a, b) => a.frame - b.frame) }));
    setImportVerification(null);
    setReplay(null);
  }, []);

  const setHeadingTrack = useCallback((headingTrack: readonly HeadingKey[]) => {
    setStage(current => ({ ...current, headingTrack: [...headingTrack].sort((a, b) => a.frame - b.frame) }));
    setImportVerification(null);
    setReplay(null);
  }, []);

  const replaceStage = useCallback((next: TailStage, verification: ImportVerification | null) => {
    setStage(next);
    setFrame(0);
    setPlaying(false);
    setReplay(null);
    setImportVerification(verification);
  }, []);

  const resetStage = useCallback(() => {
    setStage(createDefaultStage());
    setFrame(0);
    setPlaying(false);
    setReplay(null);
    setImportVerification(null);
  }, []);

  const runReplay = useCallback((targetFrame?: number) => {
    const target = targetFrame ?? report.fine.firstContactFrame ?? Math.floor(stage.frameCount / 2);
    setReplay(checkReplayConsistency(stage, target, DEFAULT_PRECISION.fine.subdivision));
  }, [report.fine.firstContactFrame, stage]);

  return {
    stage, report, activeResult, precision, setPrecision,
    frame, seek, playing, setPlaying,
    updateSpec, updateBarrier, setRootTrack, setHeadingTrack, replaceStage, resetStage,
    replay, runReplay, importVerification,
  };
}

function normalizeBarrier(barrier: Barrier): Barrier {
  const length = Math.hypot(barrier.normal[0], barrier.normal[1]);
  if (length < 1e-9) return barrier;
  return { ...barrier, normal: [barrier.normal[0] / length, barrier.normal[1] / length] };
}

/** 段数变化后按竖直下垂重建初始尾链，保证初始态满足段长与铰限 */
function rebuildInitial(stage: TailStage): TailStage {
  const count = stage.spec.segmentCount;
  if (stage.initial.points.length === count + 1) return stage;
  const root = stage.initial.root;
  const points: Vec2[] = [root];
  for (let i = 1; i <= count; i += 1) {
    points.push([root[0], root[1] - stage.spec.segmentLength * i]);
  }
  return { ...stage, initial: { ...stage.initial, points } };
}
