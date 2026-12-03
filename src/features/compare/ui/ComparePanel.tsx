import { useMemo, useState } from 'react';
import { Box, Link2 } from 'lucide-react';
import type { MotionClip, PoseEdits, Vec3 } from '../../../shared/motion';
import { compareFrame, stageCenter } from '../model/comparison';
import type { View } from '../lib/stage';
import { RigViewport } from './RigViewport';

const views = { angle: '斜视', front: '正视', side: '侧视' };

export function ComparePanel({ clip, edits, frame, jointId }: {
  clip: MotionClip; edits: PoseEdits; frame: number; jointId: string;
}) {
  const [view, setView] = useState<View>('angle');
  const comparison = compareFrame(clip, edits, frame, jointId);
  const center = useMemo(() => stageCenter(clip), [clip]);
  const joint = clip.joints.find(item => item.id === jointId);
  const coords = (point: Vec3 | null) => point ? point.map(value => value.toFixed(3)).join(' / ') : '缺测';
  return <section className="compare" aria-label="双角色对比">
    <div className="panel-heading"><Box size={15} /><h2>双角色对比</h2>
      <span className="sync"><Link2 size={13} /> 同步</span>
      <div className="view-modes" role="group" aria-label="观察方向">
        {Object.entries(views).map(([key, label]) => <button key={key} aria-pressed={key === view}
          onClick={() => setView(key as View)}>{label}</button>)}
      </div>
    </div>
    <div className="viewport-pair">
      <RigViewport title="原始动作" marker="A" tint={0xf0a38f} pose={comparison.original} joints={clip.joints} selected={jointId} center={center} view={view} />
      <RigViewport title="修整结果" marker="B" tint={0xa5e9d4} pose={comparison.result} joints={clip.joints} selected={jointId} center={center} view={view} />
    </div>
    <div className="readout">
      <b>{joint?.name}</b>
      <span className="data" aria-label="原始坐标"><i className="raw-dot" />{coords(comparison.before)}</span>
      <span className="data" aria-label="修整坐标"><i className="result-dot" />{coords(comparison.after)}</span>
      <span className="data diff">Δ {comparison.delta === null ? '—' : (comparison.delta * 100).toFixed(1) + ' cm'}</span>
    </div>
  </section>;
}
