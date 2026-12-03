import { ChevronFirst, ChevronLast, CircleDot, Download, Pause, Play } from 'lucide-react';
import type { FrameSpan, MotionClip, PoseEdits } from '../../../shared/motion';
import type { useTransport } from '../model/useTransport';
import { downloadMotion } from '../lib/exportMotion';
import { frameLabel, timecode } from '../lib/timecode';

export function TransportBar({ transport, clip, edits, span }: {
  transport: ReturnType<typeof useTransport>; clip: MotionClip; edits: PoseEdits; span: FrameSpan;
}) {
  const { frame, playing, rate, seek, setPlaying, setRate } = transport;
  return <div className="transport-bar" aria-label="播放导出">
    <div className="time-readout"><CircleDot size={13} /><b className="data">{timecode(frame, clip.fps)}</b><span className="data">{frameLabel(frame)} / {frameLabel(clip.frames.length - 1)}</span></div>
    <div className="playback">
      <button className="icon-button" title="上一帧" aria-label="上一帧" onClick={() => seek(frame - 1)}><ChevronFirst size={19} /></button>
      <button className="play-button" title={playing ? '暂停' : '播放'} aria-label={playing ? '暂停' : '播放'}
        onClick={() => setPlaying(!playing)}>{playing ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}</button>
      <button className="icon-button" title="下一帧" aria-label="下一帧" onClick={() => seek(frame + 1)}><ChevronLast size={19} /></button>
      <select className="selector speed" aria-label="播放速度" value={rate} onChange={event => setRate(Number(event.target.value))}>
        {[0.25, 0.5, 1, 1.5, 2].map(speed => <option key={speed} value={speed}>{speed}×</option>)}
      </select>
    </div>
    <div className="export-tools">
      <button className="button quiet" onClick={() => downloadMotion(clip, edits, span)}>导出选区</button>
      <button className="button export" onClick={() => downloadMotion(clip, edits)}><Download size={15} /> 导出 JSON</button>
    </div>
  </div>;
}
