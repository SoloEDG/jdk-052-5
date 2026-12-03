import type { MotionClip, Vec3 } from '../../../shared/motion';
import { sampleJoints } from '../model/anatomy';

function stagedPose(frame: number): Record<string, Vec3 | null> {
  const stride = frame * Math.PI / 24;
  const reach = Math.exp(-(((frame - 48) / 12) ** 2));
  const dip = Math.exp(-(((frame - 95) / 13) ** 2));
  const x = 0.33 * Math.sin(stride / 2 - 0.3);
  const y = 0.94 - dip * 0.16 + Math.sin(stride * 2) * 0.03;
  const pose: Record<string, Vec3 | null> = {
    pelvis: [x, y, 0],
    spine: [x - 0.02, y + 0.21, 0.02],
    chest: [x - 0.06, y + 0.43, 0.035],
    neck: [x - 0.07, y + 0.55, 0.065],
    head: [x - 0.07, y + 0.75, 0.06],
  };
  for (const [side, sign] of [['l', -1], ['r', 1]] as const) {
    const phase = stride + (sign === 1 ? Math.PI : 0);
    const swing = Math.sin(phase);
    const lift = Math.max(0, swing) * 0.18;
    const z = Math.cos(phase) * 0.34;
    pose['shoulder_' + side] = [x + sign * 0.22 - 0.06, y + 0.43, 0.025];
    pose['elbow_' + side] = [x + sign * (0.33 + 0.09 * reach), y + 0.17 + reach * 0.19, -z * 0.5 + 0.12 * reach];
    pose['wrist_' + side] = [x + sign * (0.39 + 0.16 * reach), y + 0.01 + reach * 0.54, -z + 0.2 * reach];
    pose['hip_' + side] = [x + sign * 0.15, y - 0.035, 0];
    pose['knee_' + side] = [x + sign * 0.19, 0.49 + lift * 0.8 - dip * 0.07, z * 0.55 + 0.14];
    const planted = sign === -1 ? 0.29 : -0.29;
    pose['foot_' + side] = [sign * 0.21 + lift * Math.sin(stride), 0.06 + lift, planted + lift * Math.cos(phase)];
  }
  if (frame === 47 || frame === 48) {
    const wrist = pose.wrist_l!;
    pose.wrist_l = [wrist[0] - 0.45, wrist[1] + 0.35, wrist[2] - 0.06];
  }
  if (frame >= 72 && frame <= 80) pose.foot_r = [0.21 + (4 - Math.abs(frame - 76)) * 0.047, 0.06, -0.29];
  if (frame >= 109 && frame <= 114) pose.elbow_r = null;
  return pose;
}

export function createSampleClip(): MotionClip {
  return { name: '转身与探步', fps: 30, joints: sampleJoints, frames: Array.from({ length: 144 }, (_, frame) => stagedPose(frame)) };
}
