import { useRef } from 'react';
import type { FrameSpan } from '../../../shared/motion';
import { frameLabel } from '../lib/timecode';

type Marker = FrameSpan & { id: string; state: 'spike' | 'slide' | 'missing' | 'resolved' };

export function Timeline({ total, frame, span, markers, seek, select }: {
  total: number; frame: number; span: FrameSpan; markers: readonly Marker[];
  seek: (frame: number) => void; select: (start: number, end: number) => void;
}) {
  const drag = useRef<number | null>(null);
  const denominator = Math.max(1, total - 1);
  const percent = (index: number) => (index / denominator * 100) + '%';
  return <div className="timeline">
    <div className="track-label"><span>时间线</span><span className="data">范围 {frameLabel(span.start)}–{frameLabel(span.end)}</span></div>
    <div className="track">
      <div className="ruler data">{Array.from({ length: Math.min(7, total) }, (_, index) => {
        const step = Math.round(index * (total - 1) / Math.max(1, Math.min(7, total) - 1));
        return <span key={index}>{frameLabel(step)}</span>;
      })}</div>
      <div className="lane" onPointerDown={event => {
        if (event.button !== 0) return;
        const box = event.currentTarget.getBoundingClientRect();
        const next = Math.round((event.clientX - box.left) / box.width * denominator);
        drag.current = next;
        event.currentTarget.setPointerCapture(event.pointerId);
        select(next, next);
      }} onPointerMove={event => {
        if (drag.current === null) return;
        const box = event.currentTarget.getBoundingClientRect();
        const next = Math.round((event.clientX - box.left) / box.width * denominator);
        select(drag.current, Math.max(0, Math.min(total - 1, next)));
      }} onLostPointerCapture={() => { drag.current = null; }}>
        <div className="selection" style={{ left: percent(span.start), right: percent(total - 1 - span.end) }} />
        {markers.map(marker => <div key={marker.id} className={'marker ' + marker.state}
          style={{ left: percent(marker.start), width: 'max(4px, ' + percent(marker.end - marker.start) + ')' }} />)}
        <div className="playhead" style={{ left: percent(frame) }} />
      </div>
      <input className="seek" type="range" aria-label="播放帧" min="0" max={total - 1} value={frame}
        onChange={event => seek(Number(event.target.value))} />
    </div>
  </div>;
}
