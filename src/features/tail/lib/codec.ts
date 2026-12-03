import type {
  Barrier, ContactRecord, HeadingKey, RootKey, SolveStartState, TailExport, TailFrameState,
  TailSolveResult, TailSpec, TailStage, Vec2,
} from './types';

const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function vec2(value: unknown, label: string): Vec2 {
  if (!Array.isArray(value) || value.length !== 2 ||
      !value.every(n => typeof n === 'number' && Number.isFinite(n))) {
    throw new Error(label + ' 需要是两个有限数');
  }
  const pair = value as [number, number];
  return [pair[0], pair[1]];
}

function finiteNumber(value: unknown, label: string, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) {
    throw new Error(label + ' 超出允许范围');
  }
  return value;
}

function integer(value: unknown, label: string, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
    throw new Error(label + ' 需为范围内整数');
  }
  return value;
}

function barrier(value: unknown, index: number): Barrier {
  if (!record(value)) throw new Error('挡板 ' + index + ' 格式错误');
  if (typeof value.id !== 'string' || !/^[a-zA-Z0-9_-]{1,40}$/.test(value.id)) {
    throw new Error('挡板 ' + index + ' 标识无效');
  }
  const point = vec2(value.point, '挡板 ' + index + ' 位置');
  const normalInput = vec2(value.normal, '挡板 ' + index + ' 法线');
  const length = Math.hypot(normalInput[0], normalInput[1]);
  if (length < 1e-9) throw new Error('挡板 ' + index + ' 法线不能为零向量');
  const normal: Vec2 = [normalInput[0] / length, normalInput[1] / length];
  const restitution = value.restitution === undefined
    ? undefined
    : finiteNumber(value.restitution, '挡板 ' + index + ' 回弹系数', 0, 1);
  return { id: value.id, point, normal, restitution };
}

function rootKey(value: unknown, index: number): RootKey {
  if (!record(value)) throw new Error('尾根关键帧 ' + index + ' 格式错误');
  return { frame: integer(value.frame, '尾根关键帧帧号', 0, 1_000_000), position: vec2(value.position, '尾根关键帧位置') };
}

function headingKey(value: unknown, index: number): HeadingKey {
  if (!record(value)) throw new Error('朝向关键帧 ' + index + ' 格式错误');
  return {
    frame: integer(value.frame, '朝向关键帧帧号', 0, 1_000_000),
    angle: finiteNumber(value.angle, '朝向角', -Math.PI * 4, Math.PI * 4),
  };
}

export function validateStage(payload: unknown): TailStage {
  if (!record(payload)) throw new Error('舞台文件格式不符');
  if (!record(payload.spec)) throw new Error('缺少尾链参数');
  const specInput = payload.spec;
  const spec: TailSpec = {
    segmentCount: integer(specInput.segmentCount, '段数', 1, 64),
    segmentLength: finiteNumber(specInput.segmentLength, '段长', 1e-4, 50),
    segmentMass: finiteNumber(specInput.segmentMass, '段质量', 1e-6, 1e4),
    hingeLimit: finiteNumber(specInput.hingeLimit, '铰节活动范围', 0, Math.PI),
    angularDamping: finiteNumber(specInput.angularDamping, '角阻尼', 0, 1e4),
    restitution: finiteNumber(specInput.restitution, '回弹系数', 0, 1),
    linearDamping: finiteNumber(specInput.linearDamping, '线性阻尼', 0, 1e3),
    gravity: finiteNumber(specInput.gravity, '重力', -100, 100),
  };
  if (!Array.isArray(payload.barriers) || payload.barriers.length > 16) throw new Error('挡板数量无效');
  const barriers = payload.barriers.map(barrier);
  const ids = new Set<string>();
  for (const item of barriers) {
    if (ids.has(item.id)) throw new Error('挡板标识重复：' + item.id);
    ids.add(item.id);
  }
  if (!Array.isArray(payload.rootTrack) || payload.rootTrack.length < 2) throw new Error('尾根轨迹至少需要两个关键帧');
  const rootTrack = payload.rootTrack.map(rootKey);
  for (let i = 1; i < rootTrack.length; i += 1) {
    if (rootTrack[i].frame <= rootTrack[i - 1].frame) throw new Error('尾根关键帧必须按帧号严格递增');
  }
  if (!Array.isArray(payload.headingTrack) || payload.headingTrack.length < 2) throw new Error('朝向轨迹至少需要两个关键帧');
  const headingTrack = payload.headingTrack.map(headingKey);
  for (let i = 1; i < headingTrack.length; i += 1) {
    if (headingTrack[i].frame <= headingTrack[i - 1].frame) throw new Error('朝向关键帧必须按帧号严格递增');
  }
  const fps = integer(payload.fps, '帧率', 1, 240);
  const frameCount = integer(payload.frameCount, '帧数', 2, 100_000);
  if (rootTrack[0].frame !== 0 || rootTrack.at(-1)!.frame > frameCount - 1) {
    throw new Error('尾根轨迹需从第 0 帧开始且不超过末帧');
  }
  if (!record(payload.initial) || !Array.isArray(payload.initial.points) ||
      payload.initial.points.length !== spec.segmentCount + 1) {
    throw new Error('初始尾链点数需为段数 + 1');
  }
  const points = payload.initial.points.map((p: unknown) => vec2(p, '初始尾链点'));
  const root = vec2(payload.initial.root, '尾根初始位置');
  if (Math.hypot(points[0][0] - root[0], points[0][1] - root[1]) > 1e-6) {
    throw new Error('初始尾链首点必须等于尾根位置');
  }
  const rootVelocity = vec2(payload.initial.rootVelocity, '尾根初速度');
  return { spec, barriers, rootTrack, headingTrack, fps, frameCount, initial: { root, rootVelocity, points } };
}

function contact(value: unknown): ContactRecord {
  if (!record(value)) throw new Error('接触证据格式错误');
  return {
    segment: integer(value.segment, '接触段索引', 0, 10_000),
    barrierId: typeof value.barrierId === 'string' ? value.barrierId : '',
    time: finiteNumber(value.time, '接触时刻', 0, 1e9),
    point: vec2(value.point, '接触点'),
    approach: finiteNumber(value.approach, '撞前法向速度', 0, 1e6),
    restitution: finiteNumber(value.restitution, '接触回弹系数', 0, 1),
    rebound: finiteNumber(value.rebound, '撞后法向速度', 0, 1e6),
    frame: integer(value.frame, '接触帧区间', 0, 1_000_000),
    subdivision: integer(value.subdivision, '细分数', 1, 1_000_000),
  };
}

function frameState(value: unknown, segmentCount: number): TailFrameState {
  if (!record(value)) throw new Error('帧状态格式错误');
  const points = Array.isArray(value.points) && value.points.length === segmentCount + 1
    ? value.points.map((p: unknown) => vec2(p, '帧状态点')) : null;
  const velocities = Array.isArray(value.velocities) && value.velocities.length === segmentCount + 1
    ? value.velocities.map((p: unknown) => vec2(p, '帧状态速度')) : null;
  if (!points || !velocities) throw new Error('帧状态点数需为段数 + 1');
  return {
    frame: integer(value.frame, '帧号', 0, 1_000_000),
    time: finiteNumber(value.time, '帧时间', 0, 1e9),
    root: vec2(value.root, '帧尾根'),
    points, velocities,
  };
}

function solveResult(value: unknown, segmentCount: number, frameCount: number): TailSolveResult {
  if (!record(value) || !Array.isArray(value.frames) || value.frames.length !== frameCount) {
    throw new Error('求解结果帧数不符');
  }
  return {
    frames: value.frames.map((f: unknown) => frameState(f, segmentCount)),
    tipPath: Array.isArray(value.tipPath) ? value.tipPath.map((p: unknown) => vec2(p, '尾梢路径点')) : [],
    contacts: Array.isArray(value.contacts) ? value.contacts.map(contact) : [],
    firstContactTime: value.firstContactTime === null ? null : finiteNumber(value.firstContactTime, '首次接触时刻', 0, 1e9),
    firstContactFrame: value.firstContactFrame === null ? null : integer(value.firstContactFrame, '首次接触帧', 0, 1_000_000),
    subdivision: integer(value.subdivision, '细分数', 1, 1_000_000),
    finalEnergy: finiteNumber(value.finalEnergy, '末帧动能', 0, 1e12),
    maxLengthError: finiteNumber(value.maxLengthError, '段长误差', 0, 1e6),
    maxHingeViolation: finiteNumber(value.maxHingeViolation, '铰限违反', 0, Math.PI),
    projectionCount: integer(value.projectionCount, '投影次数', 0, 1e9),
  };
}

function startState(value: unknown, segmentCount: number): SolveStartState {
  if (!record(value) || !Array.isArray(value.points) || value.points.length !== segmentCount + 1 ||
      !Array.isArray(value.velocities) || value.velocities.length !== segmentCount + 1) {
    throw new Error('求解起始状态点数需为段数 + 1');
  }
  return {
    frame: integer(value.frame, '起始帧', 0, 1_000_000),
    time: finiteNumber(value.time, '起始时间', 0, 1e9),
    root: vec2(value.root, '起始尾根'),
    rootVelocity: vec2(value.rootVelocity, '起始尾根速度'),
    points: value.points.map((p: unknown) => vec2(p, '起始点')),
    velocities: value.velocities.map((p: unknown) => vec2(p, '起始速度')),
  };
}

export function decodeTailExport(text: string): TailExport {
  const payload: unknown = JSON.parse(text);
  if (!record(payload) || payload.format !== 'motion-desk/tail/1') throw new Error('文件规格不符');
  const stage = validateStage(payload.stage);
  if (!record(payload.evidence)) throw new Error('缺少接触证据');
  const coarse = solveResult(payload.evidence.coarse, stage.spec.segmentCount, stage.frameCount);
  const fine = solveResult(payload.evidence.fine, stage.spec.segmentCount, stage.frameCount);
  const start = startState(payload.start, stage.spec.segmentCount);
  return {
    format: 'motion-desk/tail/1',
    stage, start,
    evidence: { coarse, fine },
    exportedAt: typeof payload.exportedAt === 'string' ? payload.exportedAt : '',
  };
}

export function encodeTailExport(data: Omit<TailExport, 'format' | 'exportedAt'>): string {
  const payload: TailExport = { format: 'motion-desk/tail/1', exportedAt: new Date().toISOString(), ...data };
  return JSON.stringify(payload, null, 2);
}
