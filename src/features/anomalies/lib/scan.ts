import type { MotionClip, Pose } from '../../../shared/motion';
import { distance } from '../../../shared/vector';
import type { Flag, FlagKind } from '../model/flag';

export function findFlags(clip: MotionClip, read: (frame: number) => Pose): Flag[] {
  const frames = clip.frames.map((_, index) => read(index));
  const flags: Flag[] = [];
  for (const joint of clip.joints) {
    const samples = frames.map(pose => pose[joint.id]);
    const marks = new Map<number, FlagKind>();
    const timeScale = 30 / clip.fps;
    const jump = Math.max(0.20, 0.25 * timeScale);
    let lastJump = -1;
    for (const [index, point] of samples.entries()) {
      if (!point) {
        marks.set(index, 'missing');
        continue;
      }
      const next = samples[index + 1];
      if (next && distance(point, next) > jump) {
        const anchor = samples[lastJump - 1];
        if (lastJump >= 1 && index - lastJump < Math.max(1, Math.round(3 / timeScale)) &&
            anchor && distance(anchor, next) < jump / 2) {
          for (let outlier = lastJump; outlier <= index; outlier += 1) {
            if (samples[outlier]) marks.set(outlier, 'spike');
          }
          lastJump = -1;
        } else {
          lastJump = index + 1;
          marks.set(lastJump, 'spike');
        }
        continue;
      }
      if (joint.id.toLowerCase().includes('foot') && next && point[1] < 0.085 && next[1] < 0.085 &&
          Math.hypot(next[0] - point[0], next[2] - point[2]) > 0.028 * timeScale &&
          marks.get(index + 1) !== 'spike') {
        if (!marks.has(index)) marks.set(index, 'slide');
        marks.set(index + 1, 'slide');
      }
    }
    const steps = [...marks].sort(([a], [b]) => a - b);
    for (const [index, kind] of steps) {
      const previous = flags.at(-1);
      if (previous?.joint === joint.id && previous.kind === kind && previous.end + 1 === index) {
        previous.end = index;
      } else {
        flags.push({ id: joint.id + ':' + kind + ':' + index, joint: joint.id, kind, start: index, end: index });
      }
    }
  }
  return flags.sort((a, b) => a.start - b.start || a.joint.localeCompare(b.joint));
}

export function overlaps(flag: Flag, candidate: Flag) {
  return flag.joint === candidate.joint && flag.kind === candidate.kind &&
    flag.start <= candidate.end && candidate.start <= flag.end;
}
