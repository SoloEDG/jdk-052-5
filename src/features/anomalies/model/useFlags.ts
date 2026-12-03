import { useMemo } from 'react';
import { sample, type MotionClip, type PoseEdits } from '../../../shared/motion';
import { findFlags, overlaps } from '../lib/scan';

export function useFlags(clip: MotionClip, edits: PoseEdits) {
  const source = useMemo(() => findFlags(clip, frame => clip.frames[frame]), [clip]);
  const result = useMemo(() => edits.size ? findFlags(clip, frame => sample(clip, edits, frame)) : source, [clip, edits, source]);
  return useMemo(() => {
    const resolved = new Set(source.filter(flag => !result.some(current => overlaps(flag, current))).map(flag => flag.id));
    const introduced = result.filter(flag => !source.some(original => overlaps(flag, original)));
    return { flags: [...source, ...introduced].sort((a, b) => a.start - b.start), resolved };
  }, [result, source]);
}
