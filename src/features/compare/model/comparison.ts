import { sample, type MotionClip, type PoseEdits } from '../../../shared/motion';
import { distance } from '../../../shared/vector';

export function compareFrame(clip: MotionClip, edits: PoseEdits, frame: number, jointId: string) {
  const original = clip.frames[frame];
  const result = sample(clip, edits, frame);
  const before = original[jointId];
  const after = result[jointId];
  return { original, result, before, after, delta: before && after ? distance(before, after) : null };
}

export function stageCenter(clip: MotionClip): [number, number, number] {
  const root = clip.joints.find(joint => joint.parent === null);
  const point = root ? clip.frames[0][root.id] : null;
  return point ? [point[0], point[1], point[2]] : [0, 0.9, 0];
}
