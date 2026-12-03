import { useMemo, useRef } from 'react';
import { Bone, FileUp, GitFork } from 'lucide-react';
import type { MotionClip, Pose } from '../../../shared/motion';
import { jointDepths } from '../model/anatomy';
import { useClipFile } from '../model/useClipFile';

export function SkeletonPanel({ clip, pose, jointId, onSelect, onLoad }: {
  clip: MotionClip; pose: Pose; jointId: string;
  onSelect: (id: string) => void; onLoad: (clip: MotionClip) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const { open, error } = useClipFile(onLoad);
  const depths = useMemo(() => jointDepths(clip.joints), [clip]);
  return <section className="skeleton-panel" aria-label="骨架数据">
    <div className="panel-heading"><GitFork size={15} /><h2>骨架数据</h2></div>
    <div className="take">
      <div className="take-name">{clip.name}</div>
      <div className="data toned">{clip.frames.length} FR <span>/</span> {clip.fps} FPS</div>
      <button className="button quiet" onClick={() => input.current?.click()}><FileUp size={14} /> 导入动作</button>
      <input ref={input} type="file" accept=".json,application/json" hidden onChange={event => {
        const file = event.currentTarget.files?.[0];
        if (file) void open(file);
        event.currentTarget.value = '';
      }} />
      {error && <p role="alert" className="error">{error}</p>}
    </div>
    <div className="subheading">关节层级 <span className="data">{clip.joints.length}</span></div>
    <div className="joint-list">
      {clip.joints.map(joint => <button key={joint.id} className="joint" aria-pressed={joint.id === jointId}
        style={{ paddingInlineStart: 17 + Math.min(depths.get(joint.id) ?? 0, 5) * 12 }}
        onClick={() => onSelect(joint.id)}>
        <Bone size={13} /><span>{joint.name}</span>{!pose[joint.id] && <i title="缺测" className="joint-missing" />}
      </button>)}
    </div>
  </section>;
}
