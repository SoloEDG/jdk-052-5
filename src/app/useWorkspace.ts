import { useState } from 'react';
import { useFlags, type FlagKind } from '../features/anomalies';
import { useRepairs } from '../features/repair';
import { useTransport } from '../features/transport';
import { orderedSpan, sample, type MotionClip } from '../shared/motion';
import type { Locate } from '../shared/navigation';

export function useWorkspace(clip: MotionClip) {
  const [jointId, setJointId] = useState(clip.joints[0].id);
  const [fixedSpan, setFixedSpan] = useState<ReturnType<typeof orderedSpan> | null>(null);
  const [active, setActive] = useState<string | null>(null);
  const [mode, setMode] = useState<'interpolate' | 'lock'>('interpolate');
  const transport = useTransport(clip.frames.length, clip.fps);
  const repairs = useRepairs();
  const { flags, resolved } = useFlags(clip, repairs.edits);
  const span = fixedSpan ?? orderedSpan(transport.frame, transport.frame);

  function seek(next: number) {
    setActive(null);
    setFixedSpan(null);
    transport.seek(next);
  }

  function locate(target: Locate, id: string, kind: FlagKind) {
    transport.seek(target.frame);
    if (target.joint) setJointId(target.joint);
    setActive(id);
    setFixedSpan(target.span ?? null);
    setMode(kind === 'slide' ? 'lock' : 'interpolate');
  }

  function select(start: number, end: number) {
    seek(start);
    if (start !== end) setFixedSpan(orderedSpan(start, end));
  }

  function selectJoint(id: string) {
    setJointId(id);
    setActive(null);
    setMode('interpolate');
  }

  return {
    jointId, selectJoint, span, active, mode, setMode, transport: { ...transport, seek }, repairs,
    flags, resolved, locate, seek, select,
    pose: sample(clip, repairs.edits, transport.frame),
    markers: flags.map(flag => ({ ...flag, state: resolved.has(flag.id) ? 'resolved' as const : flag.kind })),
  };
}
