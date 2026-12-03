import { AnomalyPanel } from '../features/anomalies';
import { ComparePanel } from '../features/compare';
import { RepairPanel } from '../features/repair';
import { SkeletonPanel } from '../features/skeleton';
import { Timeline, TransportBar } from '../features/transport';
import type { MotionClip } from '../shared/motion';
import { useWorkspace } from './useWorkspace';

export function Workspace({ clip, onLoad }: { clip: MotionClip; onLoad: (clip: MotionClip) => void }) {
  const state = useWorkspace(clip);
  const { transport, repairs, jointId, span } = state;
  return <>
    <main className="workspace">
      <SkeletonPanel clip={clip} pose={state.pose} jointId={jointId} onSelect={state.selectJoint} onLoad={onLoad} />
      <ComparePanel clip={clip} edits={repairs.edits} frame={transport.frame} jointId={jointId} />
      <aside className="inspector">
        <AnomalyPanel flags={state.flags} resolved={state.resolved} active={state.active} joints={clip.joints} onLocate={state.locate} />
        <RepairPanel clip={clip} jointId={jointId} frame={transport.frame} repairs={repairs}
          span={span} mode={state.mode} onMode={state.setMode} pause={() => transport.setPlaying(false)} />
      </aside>
    </main>
    <footer className="bottom">
      <Timeline total={clip.frames.length} frame={transport.frame} span={span} markers={state.markers} seek={state.seek} select={state.select} />
      <TransportBar clip={clip} transport={transport} edits={repairs.edits} span={span} />
    </footer>
  </>;
}
