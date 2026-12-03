import { useState } from 'react';
import { Activity, Check, ChevronRight, TriangleAlert } from 'lucide-react';
import type { Joint } from '../../../shared/motion';
import type { Locate } from '../../../shared/navigation';
import { flagLabels, type Flag, type FlagKind } from '../model/flag';

export function AnomalyPanel({ flags, resolved, active, joints, onLocate }: {
  flags: readonly Flag[]; resolved: ReadonlySet<string>; active: string | null; joints: readonly Joint[];
  onLocate: (target: Locate, flagId: string, kind: FlagKind) => void;
}) {
  const [openOnly, setOpenOnly] = useState(false);
  const visible = openOnly ? flags.filter(flag => !resolved.has(flag.id)) : flags;
  return <section className="anomaly-panel" aria-label="异常帧定位">
    <div className="panel-heading"><Activity size={16} /><h2>异常帧</h2><span className="count data">{flags.length - resolved.size}</span></div>
    <div className="flag-filter" role="group" aria-label="异常筛选">
      <button aria-pressed={!openOnly} onClick={() => setOpenOnly(false)}>全部</button>
      <button aria-pressed={openOnly} onClick={() => setOpenOnly(true)}>待处理</button>
    </div>
    <div className="flag-list">
      {visible.map(flag => <button key={flag.id} className={'flag ' + flag.kind}
        aria-pressed={flag.id === active} onClick={() => onLocate({ frame: flag.start, joint: flag.joint, span: flag }, flag.id, flag.kind)}>
        {resolved.has(flag.id) ? <Check size={15} /> : <TriangleAlert size={15} />}
        <span><b>{flagLabels[flag.kind]}</b><small>{joints.find(joint => joint.id === flag.joint)?.name}</small></span>
        <span className="data">F{String(flag.start).padStart(3, '0')}</span><ChevronRight size={13} />
      </button>)}
      {!visible.length && <p className="empty">{openOnly ? '没有待处理的异常' : '当前片段没有检测到异常'}</p>}
    </div>
  </section>;
}
