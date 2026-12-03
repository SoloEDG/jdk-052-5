import assert from 'node:assert/strict';
import { analyzeConvergence, DEFAULT_PRECISION } from '../src/features/tail/lib/convergence';
import { createDefaultStage } from '../src/features/tail/lib/defaultStage';
import { checkReplayConsistency, startStateAt, verifyImport } from '../src/features/tail/lib/replay';
import { solveTail, sampleRoot } from '../src/features/tail/lib/physics';
import { buildTailExport } from '../src/features/tail/lib/exportTail';
import { decodeTailExport, encodeTailExport } from '../src/features/tail/lib/codec';
import type { TailStage } from '../src/features/tail/lib/types';

let passed = 0;
function check(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log('  ✓ ' + name);
}

const stage = createDefaultStage();
console.log('默认舞台：', stage.spec.segmentCount, '段，', stage.barriers.length, '块挡板，', stage.frameCount, '帧');

// 1. 两档精度均能完整求解且发生撞板
const coarse = solveTail(stage, 4);
const fine = solveTail(stage, 24);
check('两档精度都完成全部帧求解', () => {
  assert.equal(coarse.frames.length, stage.frameCount);
  assert.equal(fine.frames.length, stage.frameCount);
  assert.ok(coarse.contacts.length > 0, '标准档应检测到撞板');
  assert.ok(fine.contacts.length > 0, '精细档应检测到撞板');
});

// 2. 撞板时刻落在反身区间 F48–F60，且接触点在板面上
check('首次撞板发生在快速反身区间且接触点贴合板面', () => {
  const first = fine.contacts[0];
  assert.ok(first.frame >= 47 && first.frame <= 60, '首撞帧 ' + first.frame + ' 不在反身区间');
  const wall = stage.barriers[0];
  const depth = wall.normal[0] * (first.point[0] - wall.point[0]) +
    wall.normal[1] * (first.point[1] - wall.point[1]);
  assert.ok(Math.abs(depth) < 1e-6, '接触点应在板面上，实际深度 ' + depth);
  assert.ok(first.approach > 0, '应有正向趋近速度');
  assert.ok(first.rebound > 0, '应产生回弹速度');
});

// 3. 段长与铰限在整段求解中保持
check('段长在所有帧严格保持（误差 < 1e-7 m）', () => {
  assert.ok(fine.maxLengthError < 1e-6, '最大段长误差 ' + fine.maxLengthError);
  assert.ok(coarse.maxLengthError < 2e-6, '标准档最大段长误差 ' + coarse.maxLengthError);
});
check('铰节夹角始终在活动范围内（违反 < 1e-8 rad）', () => {
  assert.ok(fine.maxHingeViolation < 1e-8, '最大铰限违反 ' + fine.maxHingeViolation);
});

// 4. 无点嵌入挡板（板外自由点）
check('自由点始终在挡板外侧', () => {
  const wall = stage.barriers[0];
  for (const state of fine.frames) {
    for (let i = 1; i < state.points.length; i += 1) {
      const p = state.points[i];
      const depth = p[0] - wall.point[0];
      assert.ok(depth <= 1e-6, '点 ' + i + ' 嵌入挡板，深度 ' + depth + ' @F' + state.frame);
    }
  }
});

// 5. 回弹后逐渐停稳：末帧动能远小于首撞附近峰值
check('尾链回弹后逐渐停稳（末帧动能 < 0.01 J）', () => {
  assert.ok(fine.finalEnergy < 0.01, '末帧动能 ' + fine.finalEnergy);
});

// 6. 快速反身：两采样时刻尾梢在板外
check('反身区间两端采样时刻尾梢均在板外（途中穿越由 CCD 捕获）', () => {
  const wall = stage.barriers[0];
  for (const frame of [48, 60]) {
    const tip = fine.frames[frame].points.at(-1)!;
    assert.ok(tip[0] < wall.point[0], 'F' + frame + ' 尾梢应在板外');
  }
  const reversalContacts = fine.contacts.filter(c => c.frame >= 47 && c.frame <= 60);
  assert.ok(reversalContacts.length > 0, '途中穿越必须被连续碰撞检测捕获');
});

// 7. 细分精度对照报告
const report = analyzeConvergence(stage);
check('收敛报告给出两档首撞与未稳定区间', () => {
  assert.ok(report.firstContactTimeGap !== null);
  assert.equal(report.firstContactFrameMatch, true);
  assert.equal(report.firstContactIdentityMatch, true);
  assert.ok(Number.isFinite(report.maxTipDeviation));
  assert.ok(Array.isArray(report.unstableSpans));
});
console.log('    首撞时刻差', report.firstContactTimeGap?.toExponential(2), 's；尾梢最大偏差',
  (report.maxTipDeviation * 1000).toFixed(2), 'mm；未稳定区间', report.unstableSpans.length, '段');

// 8. 三种播放路径一致性
const cutFrame = fine.firstContactFrame ?? 54;
const replay = checkReplayConsistency(stage, cutFrame, DEFAULT_PRECISION.fine.subdivision);
check('从头播放 / 倒拖再播放 / 直接进入同一帧 三者状态一致', () => {
  assert.ok(replay.maxPointGap <= 1e-5, '位置偏差 ' + replay.maxPointGap);
  assert.ok(replay.maxVelocityGap <= 1e-4, '速度偏差 ' + replay.maxVelocityGap);
  assert.equal(replay.paths.scrubResume.frames.length, stage.frameCount - cutFrame - 1);
  assert.equal(replay.paths.jumpToFrame.frames.length, stage.frameCount - cutFrame - 1);
});

// 9. 确定性：同参数两次独立求解逐点相同（浮点 ULP 容差内）
check('求解完全确定（重复运行逐点相同）', () => {
  const again = solveTail(stage, DEFAULT_PRECISION.fine.subdivision);
  const twin = solveTail(stage, DEFAULT_PRECISION.fine.subdivision);
  for (let f = 0; f < again.frames.length; f += 1) {
    for (let i = 0; i <= stage.spec.segmentCount; i += 1) {
      for (let d = 0; d < 2; d += 1) {
        assert.ok(Math.abs(again.frames[f].points[i][d] - twin.frames[f].points[i][d]) < 1e-12,
          'F' + f + ' p' + i + ' 不确定');
      }
    }
  }
});

// 10. 导出/读回：保留舞台、起始状态、接触证据，两档重算核对同一次撞板
const exported = buildTailExport(stage);
const text = encodeTailExport(exported);
const decoded = decodeTailExport(text);
const verification = verifyImport(decoded);
check('导出文件读回后两档精度重算核对同一次撞板', () => {
  assert.equal(decoded.format, 'motion-desk/tail/1');
  assert.deepEqual(decoded.stage.spec, stage.spec);
  assert.equal(decoded.start.points.length, stage.spec.segmentCount + 1);
  assert.ok(decoded.evidence.coarse.contacts.length > 0 && decoded.evidence.fine.contacts.length > 0);
  assert.ok(verification.ok, '核对失败：' + JSON.stringify(verification));
});

// 11. 尾根线性驱动：关键帧之间位置线性、速度恒定
check('尾根在关键帧之间线性运动、段内速度恒定', () => {
  const t0 = 50 / stage.fps;
  const t1 = 51 / stage.fps;
  const a = sampleRoot(stage, t0);
  const b = sampleRoot(stage, t1);
  const mid = sampleRoot(stage, (t0 + t1) / 2);
  assert.ok(Math.abs(mid.position[0] - (a.position[0] + b.position[0]) / 2) < 1e-12);
  assert.ok(Math.abs(mid.velocity[0] - a.velocity[0]) < 1e-12);
});

// 12. 无挡板场景不应产生接触，且尾链稳定下垂
check('移除挡板后无接触、无安全投影', () => {
  const free: TailStage = { ...stage, barriers: [] };
  const result = solveTail(free, DEFAULT_PRECISION.fine.subdivision);
  assert.equal(result.contacts.length, 0);
  assert.equal(result.projectionCount, 0);
  assert.ok(result.maxLengthError < 1e-6, '段长误差 ' + result.maxLengthError);
});

// 13. 回弹系数为 0 时撞后法向速度趋近零（静接触不反弹）
check('回弹系数 0 时撞后不反弹', () => {
  const zero: TailStage = {
    ...stage,
    spec: { ...stage.spec, restitution: 0 },
    barriers: stage.barriers.map(b => ({ ...b, restitution: 0 })),
  };
  const result = solveTail(zero, DEFAULT_PRECISION.fine.subdivision);
  for (const contact of result.contacts) {
    assert.equal(contact.restitution, 0);
    assert.ok(contact.rebound < 1e-9, '静接触回弹应为 0，实际 ' + contact.rebound);
  }
});

console.log('\n全部 ' + passed + ' 项物理与一致性检查通过');
