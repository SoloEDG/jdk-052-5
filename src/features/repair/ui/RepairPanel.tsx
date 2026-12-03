import { Redo2, SlidersHorizontal, Undo2, WandSparkles } from 'lucide-react';
import type { FrameSpan, MotionClip } from '../../../shared/motion';
import { interpolateSpan, lockFoot, nudgeKey } from '../lib/repairMath';
import type { useRepairs } from '../model/useRepairs';
import { PoseNudge } from './PoseNudge';

export function RepairPanel({ clip, jointId, frame, span, mode, onMode, repairs, pause }: {
  clip: MotionClip; jointId: string; frame: number; span: FrameSpan;
  mode: 'interpolate' | 'lock'; onMode: (mode: 'interpolate' | 'lock') => void;
  repairs: ReturnType<typeof useRepairs>; pause: () => void;
}) {
  const joint = clip.joints.find(item => item.id === jointId);
  return <section className="repair-panel" aria-label="动作修整">
    <div className="panel-heading"><SlidersHorizontal size={15} /><h2>动作修整</h2>
      <div className="tools">
        <button className="icon-button" aria-label="撤销" title="撤销" disabled={!repairs.past.length} onClick={repairs.undo}><Undo2 size={15} /></button>
        <button className="icon-button" aria-label="重做" title="重做" disabled={!repairs.future.length} onClick={repairs.redo}><Redo2 size={15} /></button>
      </div>
    </div>
    <div className="repair-content">
      <div className="scope"><span>{joint?.name}</span><span className="data">F{span.start} – F{span.end}</span></div>
      <select className="selector" aria-label="修整方式" value={mode} onChange={event => onMode(event.target.value as typeof mode)}>
        <option value="interpolate">邻帧插值</option><option value="lock">锁定脚底</option>
      </select>
      <button className="button primary" onClick={() => {
        pause();
        const fix = mode === 'lock' ? lockFoot : interpolateSpan;
        repairs.commit(edits => fix(clip, edits, jointId, span));
      }}><WandSparkles size={15} /> 应用区间修整</button>
      <PoseNudge onApply={(delta, radius) => {
        pause();
        repairs.commit(edits => nudgeKey(clip, edits, jointId, frame, radius, delta));
      }} />
      <div className="repair-status" role="status">{repairs.message || (repairs.edits.size + ' 帧已修改')}</div>
    </div>
  </section>;
}
