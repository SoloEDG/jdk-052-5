import type { Joint, MotionClip, Pose, Vec3 } from '../../../shared/motion';

const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export function decodeClip(text: string): MotionClip {
  const payload: unknown = JSON.parse(text);
  if (!record(payload) || payload.format !== 'motion-desk/1' || typeof payload.name !== 'string' ||
      !payload.name.trim() || payload.name.length > 120 || typeof payload.fps !== 'number' ||
      !Number.isInteger(payload.fps) || payload.fps < 1 || payload.fps > 120 ||
      !Array.isArray(payload.joints) || !payload.joints.length || payload.joints.length > 120 ||
      !Array.isArray(payload.frames) || !payload.frames.length || payload.frames.length > 30000) {
    throw new Error('文件规格不符');
  }
  const ids = new Set<string>();
  const joints: Joint[] = payload.joints.map((joint: unknown) => {
    if (!record(joint) || typeof joint.id !== 'string' || !/^[a-zA-Z0-9_-]{1,50}$/.test(joint.id) ||
        ids.has(joint.id) || typeof joint.name !== 'string' || joint.name.length > 80 ||
        (joint.parent !== null && (typeof joint.parent !== 'string' || !ids.has(joint.parent)))) {
      throw new Error('骨架含重复标识或无效的父关节');
    }
    ids.add(joint.id);
    return { id: joint.id, name: joint.name, parent: joint.parent };
  });
  if (joints.filter(joint => joint.parent === null).length !== 1) throw new Error('骨架需要一个根关节');

  const frames: Pose[] = payload.frames.map((frame: unknown, index: number) => {
    if (!record(frame)) throw new Error('无效帧 ' + index);
    const samples: [string, Vec3 | null][] = joints.map(({ id }) => {
      const value = Object.hasOwn(frame, id) ? frame[id] : null;
      if (value === null) return [id, null];
      if (!Array.isArray(value) || value.length !== 3 ||
          !value.every(number => typeof number === 'number' && Number.isFinite(number))) {
        throw new Error('第 ' + index + ' 帧含无效坐标');
      }
      return [id, [value[0], value[1], value[2]]];
    });
    return Object.fromEntries(samples);
  });
  return { name: payload.name, fps: payload.fps, joints, frames };
}
