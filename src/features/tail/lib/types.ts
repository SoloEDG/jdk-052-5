export type Vec2 = readonly [number, number];

/** 舞台上的固定挡板（无限长直线，solid 一侧为禁止进入的半平面） */
export type Barrier = {
  id: string;
  /** 直线上一点 */
  point: Vec2;
  /** 单位法线，指向 solid（被禁止进入）的一侧；点 p 侵入当 n·(p-point) > 0 */
  normal: Vec2;
  /** 回弹系数 0..1，覆盖全局值（可选） */
  restitution?: number;
};

/** 录制帧之间的尾根关键位置（线性插值驱动） */
export type RootKey = { frame: number; position: Vec2 };

/** 尾根（角色身体）朝向关键角（弧度），首铰相对该朝向弯曲 */
export type HeadingKey = { frame: number; angle: number };

/** 尾链物理参数 */
export type TailSpec = {
  /** 段数（铰节数 = 段数 - 1） */
  segmentCount: number;
  /** 每段长度（米） */
  segmentLength: number;
  /** 每段质量（千克） */
  segmentMass: number;
  /** 铰节活动范围：相对前一段的夹角半幅（弧度），首铰相对尾根朝向 */
  hingeLimit: number;
  /** 铰节角阻尼系数（牛·米·秒/弧度） */
  angularDamping: number;
  /** 全局回弹系数 0..1 */
  restitution: number;
  /** 平动线性阻尼（1/秒，速度指数衰减率），用于逐渐停稳 */
  linearDamping: number;
  /** 重力加速度（米/秒²，负值向下） */
  gravity: number;
};

export type TailStage = {
  spec: TailSpec;
  barriers: readonly Barrier[];
  /** 尾根关键帧（按 frame 升序、帧号唯一） */
  rootTrack: readonly RootKey[];
  /** 尾根身体朝向轨迹（按 frame 升序、帧号唯一），首铰的参考朝向 */
  headingTrack: readonly HeadingKey[];
  fps: number;
  frameCount: number;
  /** 初始尾链：尾根与各铰点（长度 segmentCount+1 个点，点 0 为尾根） */
  initial: {
    root: Vec2;
    /** 尾根初速度（米/秒），用于恢复求解起始状态 */
    rootVelocity: Vec2;
    points: readonly Vec2[];
  };
};

/** 单个细分步内的一次撞板证据 */
export type ContactRecord = {
  /** 接触点所在段索引（p_i 与 p_{i+1} 之间），尾梢为 segmentCount-1 */
  segment: number;
  barrierId: string;
  /** 接触时刻（秒） */
  time: number;
  /** 接触点位置 */
  point: Vec2;
  /** 撞前法向速度（米/秒，正数表示冲向 solid） */
  approach: number;
  /** 实际使用的回弹系数 */
  restitution: number;
  /** 撞后法向速度（米/秒，非负） */
  rebound: number;
  /** 该次接触所在的录制帧区间 [frame, frame+1] */
  frame: number;
  /** 求解使用的每帧细分数 */
  subdivision: number;
};

export type TailFrameState = {
  frame: number;
  time: number;
  root: Vec2;
  points: readonly Vec2[];
  velocities: readonly Vec2[];
};

export type TailSolveResult = {
  /** 每帧末状态（含第 0 帧初始态），长度 frameCount */
  frames: TailFrameState[];
  /** 尾梢逐帧路径（points 的最后一个） */
  tipPath: readonly Vec2[];
  contacts: ContactRecord[];
  /** 首次接触时刻，未发生为 null */
  firstContactTime: number | null;
  /** 首次接触所在帧区间 */
  firstContactFrame: number | null;
  subdivision: number;
  /** 末帧动能（焦耳），用于判断是否停稳 */
  finalEnergy: number;
  /** 求解后最大段长相对误差与最大铰限违反（弧度），应在容差内 */
  maxLengthError: number;
  maxHingeViolation: number;
  /** 求解过程中是否曾把点约束回板外（非反弹的投影修正） */
  projectionCount: number;
};

/** 导出文件中的求解起始状态 */
export type SolveStartState = {
  frame: number;
  time: number;
  root: Vec2;
  rootVelocity: Vec2;
  points: readonly Vec2[];
  velocities: readonly Vec2[];
};

export type TailExport = {
  format: 'motion-desk/tail/1';
  stage: TailStage;
  start: SolveStartState;
  /** 两档细分精度的实际接触证据与首撞结论 */
  evidence: {
    coarse: TailSolveResult;
    fine: TailSolveResult;
  };
  exportedAt: string;
};
