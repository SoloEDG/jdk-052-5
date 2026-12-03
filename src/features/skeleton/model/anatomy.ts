import type { Joint } from '../../../shared/motion';

export const sampleJoints: readonly Joint[] = [
  { id: 'pelvis', name: '骨盆', parent: null },
  { id: 'spine', name: '脊柱', parent: 'pelvis' },
  { id: 'chest', name: '胸骨', parent: 'spine' },
  { id: 'neck', name: '颈部', parent: 'chest' },
  { id: 'head', name: '头部', parent: 'neck' },
  { id: 'shoulder_l', name: '左肩', parent: 'chest' },
  { id: 'elbow_l', name: '左肘', parent: 'shoulder_l' },
  { id: 'wrist_l', name: '左腕', parent: 'elbow_l' },
  { id: 'shoulder_r', name: '右肩', parent: 'chest' },
  { id: 'elbow_r', name: '右肘', parent: 'shoulder_r' },
  { id: 'wrist_r', name: '右腕', parent: 'elbow_r' },
  { id: 'hip_l', name: '左髋', parent: 'pelvis' },
  { id: 'knee_l', name: '左膝', parent: 'hip_l' },
  { id: 'foot_l', name: '左脚', parent: 'knee_l' },
  { id: 'hip_r', name: '右髋', parent: 'pelvis' },
  { id: 'knee_r', name: '右膝', parent: 'hip_r' },
  { id: 'foot_r', name: '右脚', parent: 'knee_r' },
];

export function jointDepths(joints: readonly Joint[]) {
  const lookup = new Map(joints.map(joint => [joint.id, joint]));
  return new Map(joints.map(joint => {
    let parent = joint.parent;
    let depth = 0;
    while (parent) {
      depth += 1;
      parent = lookup.get(parent)?.parent ?? null;
    }
    return [joint.id, depth];
  }));
}
