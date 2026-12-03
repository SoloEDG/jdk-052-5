import { useRef } from 'react';
import type { ConvergenceReport } from '../lib/convergence';
import type { TailSolveResult } from '../lib/types';

export function TailTimeline({ total, frame, report, active, seek, locateUnstable }: {
  total: number; frame: number; report: ConvergenceReport; active: TailSolveResult;
  seek: (frame: number) => void; locateUnstable: (frame: number) => void;
}) {
  const drag = useRef(false);
  const denominator = Math.max(1, total - 1);
  const percent = (index: number) => (index / denominator * 100) + '%';
  const pick = (clientX: number, element: HTMLDivElement) => {
    const box = element.getBoundingClientRect();
    return Math.round((clientX - box.left) / box.width * denominator);
  };
  const contactFrames = new Map<number, number>();
  for (const contact of active.contacts) {
    contactFrames.set(contact.frame, (contactFrames.get(contact.frame) ?? 0) + 1);
  }
  return <div className="tail-timeline">
    <div className="track-label">
      <span>尾链时间线</span>
      <span className="data">未稳定区间 {report.unstableSpans.length} · 接触 {active.contacts.length} 次</span>
    </div>
    <div className="track">
      <div className="lane tail-lane"
        onPointerDown={event => {
          if (event.button !== 0) return;
          drag.current = true;
          event.currentTarget.setPointerCapture(event.pointerId);
          seek(pick(event.clientX, event.currentTarget));
        }}
        onPointerMove={event => { if (drag.current) seek(pick(event.clientX, event.currentTarget)); }}
        onLostPointerCapture={() => { drag.current = false; }}>
        {report.unstableSpans.map((span, i) => <div key={'u' + i} className="tail-band unstable"
          title={span.reason + ' F' + span.start + (span.end > span.start ? '–F' + span.end : '')}
          style={{ left: percent(span.start), width: 'max(4px,' + percent(Math.max(1, span.end - span.start + 1)) + ')' }}
          onClick={event => { event.stopPropagation(); locateUnstable(span.start); }} />)}
        {[...contactFrames.entries()].map(([contactFrame, count]) => <div key={'c' + contactFrame}
          className={'tail-band contact' + (contactFrame === active.firstContactFrame ? ' first' : '')}
          title={'撞板 ×' + count + ' @F' + contactFrame}
          style={{ left: percent(contactFrame), width: 'max(4px,' + percent(1) + ')' }}
          onClick={event => { event.stopPropagation(); seek(contactFrame); }} />)}
        <div className="playhead" style={{ left: percent(frame) }} />
      </div>
      <input className="seek" type="range" aria-label="尾链播放帧" min={0} max={total - 1} value={frame}
        onChange={event => seek(Number(event.target.value))} />
    </div>
  </div>;
}
