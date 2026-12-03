import { useEffect, useRef, useState } from 'react';
import type { Joint, Pose, Vec3 } from '../../../shared/motion';
import { createStage, type View } from '../lib/stage';

export function RigViewport({ title, marker, tint, pose, joints, selected, center, view }: {
  title: string; marker: string; tint: number; pose: Pose; joints: readonly Joint[];
  selected: string; center: Vec3; view: View;
}) {
  const host = useRef<HTMLDivElement>(null);
  const stage = useRef<ReturnType<typeof createStage> | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  useEffect(() => {
    if (!host.current) return;
    try {
      stage.current = createStage(host.current, joints, tint, center);
      setUnavailable(false);
    } catch {
      setUnavailable(true);
    }
    return () => {
      stage.current?.dispose();
      stage.current = null;
    };
  }, [joints, tint, center]);
  useEffect(() => { stage.current?.update(pose, selected, view); }, [pose, selected, view, joints, center, tint]);
  return <div className={'rig rig-' + marker.toLowerCase()}>
    <div className="scene" ref={host} aria-label={title + '三维骨架'} />
    <div className="viewport-label"><b>{marker}</b>{title}</div>
    <div className="viewport-grid data">Y ↑ <span>·</span> 0.25 M</div>
    {unavailable && <div className="viewport-error">此浏览器未启用 WebGL</div>}
  </div>;
}
