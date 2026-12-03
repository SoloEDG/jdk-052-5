import { sample, type FrameSpan, type MotionClip, type PoseEdits, type Vec3 } from '../../../shared/motion';
import { blend, offset } from '../../../shared/vector';

function writeJoint(clip: MotionClip, edits: PoseEdits, joint: string, span: FrameSpan,
    compute: (frame: number) => Vec3 | null): PoseEdits {
  const result = new Map(edits);
  for (let frame = span.start; frame <= span.end; frame += 1) {
    if (frame < 0 || frame >= clip.frames.length) continue;
    const value = compute(frame);
    if (value) result.set(frame, { ...result.get(frame), [joint]: value });
  }
  return result;
}

export function interpolateSpan(clip: MotionClip, edits: PoseEdits, joint: string, span: FrameSpan) {
  let before = span.start - 1;
  let after = span.end + 1;
  while (before >= 0 && !sample(clip, edits, before)[joint]) before -= 1;
  while (after < clip.frames.length && !sample(clip, edits, after)[joint]) after += 1;
  if (before < 0 || after >= clip.frames.length) throw Error('所选区间两端需要有有效采样');
  const a = sample(clip, edits, before)[joint]!;
  const b = sample(clip, edits, after)[joint]!;
  return writeJoint(clip, edits, joint, span, frame => blend(a, b, (frame - before) / (after - before)));
}

export function lockFoot(clip: MotionClip, edits: PoseEdits, joint: string, span: FrameSpan) {
  if (!joint.toLowerCase().includes('foot')) throw Error('请选择脚部关节');
  const anchor = sample(clip, edits, span.start)[joint];
  if (!anchor) throw Error('选区起点需要有有效采样');
  return writeJoint(clip, edits, joint, span, frame => {
    const point = sample(clip, edits, frame)[joint];
    return point ? [anchor[0], point[1], anchor[2]] : null;
  });
}

export function nudgeKey(clip: MotionClip, edits: PoseEdits, joint: string, frame: number, radius: number, delta: Vec3) {
  if (!sample(clip, edits, frame)[joint]) throw Error('请先补齐这个关键姿态的采样');
  return writeJoint(clip, edits, joint, { start: frame - radius, end: frame + radius }, index => {
    const point = sample(clip, edits, index)[joint];
    const t = 1 - Math.abs(index - frame) / radius;
    const weight = t * t * (3 - 2 * t);
    return point && weight > 0 ? offset(point, delta, weight) : null;
  });
}
