import { useMemo, useRef, useState } from 'react';
import { ChevronFirst, ChevronLast, Download, FileUp, Pause, Play, RotateCcw } from 'lucide-react';
import { downloadTail } from '../lib/exportTail';
import { DEFAULT_PRECISION } from '../lib/convergence';
import { useTailDesk } from '../model/useTailDesk';
import { useTailFile } from '../model/useTailFile';
import { TailViewport } from './TailViewport';
import { TailTimeline } from './TailTimeline';
import { TailParameterPanel } from './TailParameterPanel';
import { ContactEvidenceTable, TailAnalysisPanel } from './TailAnalysisPanel';
import { frameLabel } from '../../transport/lib/timecode';

export function TailDesk() {
  const desk = useTailDesk();
  const { stage, report, activeResult, frame, seek, playing, setPlaying } = desk;
  const [showBothPaths, setShowBothPaths] = useState(true);
  const fileInput = useRef<HTMLInputElement>(null);
  const { open, error } = useTailFile(({ data, verification }) => {
    desk.replaceStage(data.stage, verification);
  });

  const contactsAtFrame = useMemo(() =>
    activeResult.contacts.filter(contact => contact.frame === frame), [activeResult.contacts, frame]);

  return <div className="tail-desk">
    <main className="tail-workspace">
      <aside className="tail-left-panel">
        <div className="panel-heading"><span>二级运动制作台 · 尾链</span></div>
        <TailParameterPanel stage={stage} onSpec={desk.updateSpec} onBarrier={desk.updateBarrier}
          onRootTrack={desk.setRootTrack} onHeadingTrack={desk.setHeadingTrack} />
      </aside>

      <section className="tail-center">
        <div className="tail-toolbar">
          <div className="precision-switch" role="group" aria-label="细分精度">
            <button aria-pressed={desk.precision === 'coarse'}
              onClick={() => desk.setPrecision('coarse')}>{DEFAULT_PRECISION.coarse.label}</button>
            <button aria-pressed={desk.precision === 'fine'}
              onClick={() => desk.setPrecision('fine')}>{DEFAULT_PRECISION.fine.label}</button>
          </div>
          <label className="tail-toggle">
            <input type="checkbox" checked={showBothPaths} onChange={e => setShowBothPaths(e.target.checked)} />
            叠加两档尾梢路径
          </label>
          <span className="data tail-frame-readout">{frameLabel(frame)} · {activeResult.subdivision}× 细分</span>
          <div className="tail-tool-actions">
            <button className="button quiet" onClick={() => fileInput.current?.click()}><FileUp size={14} /> 导入</button>
            <input ref={fileInput} type="file" accept=".json,application/json" hidden onChange={event => {
              const file = event.currentTarget.files?.[0];
              if (file) void open(file);
              event.currentTarget.value = '';
            }} />
            <button className="button quiet" onClick={desk.resetStage}><RotateCcw size={14} /> 重置舞台</button>
            <button className="button export" onClick={() => downloadTail(stage)}><Download size={14} /> 导出 JSON</button>
          </div>
        </div>
        {error && <p role="alert" className="error tail-error">{error}</p>}
        <TailViewport stage={stage} report={report} frame={frame} precision={desk.precision}
          showBothPaths={showBothPaths} />
        <div className="tail-contact-strip">
          {contactsAtFrame.length === 0
            ? <span className="data">本帧无接触</span>
            : contactsAtFrame.map((contact, i) => <span key={i} className="tail-contact-chip">
              {contact.barrierId} · 段{contact.segment} · 趋近 {contact.approach.toFixed(2)} m/s ·
              e={contact.restitution.toFixed(2)} · 回弹 {contact.rebound.toFixed(2)}
            </span>)}
        </div>
        <ContactEvidenceTable result={activeResult} />
      </section>

      <aside className="tail-right-panel">
        <TailAnalysisPanel report={report} replay={desk.replay} verification={desk.importVerification}
          onRunReplay={() => desk.runReplay()}
          onJumpFirstContact={() => seek(report.unstableSpans[0]?.start ?? report.fine.firstContactFrame ?? 0)} />
      </aside>
    </main>

    <footer className="tail-bottom">
      <TailTimeline total={stage.frameCount} frame={frame} report={report} active={activeResult}
        seek={seek} locateUnstable={seek} />
      <div className="tail-transport">
        <button className="icon-button" aria-label="上一帧" onClick={() => seek(frame - 1)}><ChevronFirst size={19} /></button>
        <button className="play-button" aria-label={playing ? '暂停' : '播放'}
          onClick={() => setPlaying(!playing)}>
          {playing ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}
        </button>
        <button className="icon-button" aria-label="下一帧" onClick={() => seek(frame + 1)}><ChevronLast size={19} /></button>
        <span className="data">撞板时铰限与段长保持：段长误差 {activeResult.maxLengthError.toExponential(1)} m ·
          铰限违反 {activeResult.maxHingeViolation.toExponential(1)} rad</span>
      </div>
    </footer>
  </div>;
}
