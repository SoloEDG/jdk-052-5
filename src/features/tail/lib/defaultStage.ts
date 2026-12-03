import type { HeadingKey, RootKey, TailStage } from './types';

/**
 * 默认舞台：尾根在录制帧之间做线性关键帧运动，中段含一次快速反身，
 * 反身区间尾梢在两个采样时刻都在挡板外侧，途中却越过板面。
 * 挡板为右侧竖墙 x = 1.05，solid 在 +x 一侧。
 */
export function createDefaultStage(): TailStage {
  const fps = 30;
  const frameCount = 150;
  const segmentCount = 6;
  const segmentLength = 0.22;

  const rootTrack: RootKey[] = [
    { frame: 0, position: [0, 1.42] },
    { frame: 24, position: [0.42, 1.42] },
    // 快速反身：F48 与 F60 尾根及尾梢都在板外（x < 1.05），
    // F48 尾根先向左蓄力、F54 快速冲到 0.80（仍在板外且留出板外排布空间），
    // 长行程加速把尾梢甩向板面，撞板后回弹。
    { frame: 48, position: [0.32, 1.42] },
    { frame: 54, position: [0.8, 1.42] },
    { frame: 60, position: [0.32, 1.42] },
    { frame: 90, position: [0.18, 1.36] },
    { frame: 100, position: [0.24, 1.38] },
    { frame: 149, position: [0.24, 1.38] },
  ];

  // 角色身体朝向：初始朝下（尾链自然下垂，首铰角为 0），
  // 转身过程中平滑转向右方（0 rad），反身期间保持朝右。
  const headingTrack: HeadingKey[] = [
    { frame: 0, angle: -Math.PI / 2 },
    { frame: 20, angle: -Math.PI / 4 },
    { frame: 40, angle: 0 },
    { frame: 149, angle: 0 },
  ];

  // 初始尾链：自尾根自然下垂（竖直），铰角均为 0。
  const root: [number, number] = [rootTrack[0].position[0], rootTrack[0].position[1]];
  const points: [number, number][] = [root];
  for (let i = 1; i <= segmentCount; i += 1) {
    points.push([root[0], root[1] - segmentLength * i]);
  }

  return {
    spec: {
      segmentCount,
      segmentLength,
      segmentMass: 0.18,
      hingeLimit: 0.65,
      angularDamping: 0.04,
      restitution: 0.55,
      linearDamping: 4.5,
      gravity: -9.81,
    },
    barriers: [
      { id: 'wall-right', point: [1.05, 0], normal: [1, 0] },
    ],
    rootTrack,
    headingTrack,
    fps,
    frameCount,
    initial: { root, rootVelocity: [0, 0], points },
  };
}
