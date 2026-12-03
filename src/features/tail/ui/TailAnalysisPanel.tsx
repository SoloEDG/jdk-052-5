import { CheckCircle2, FileSearch, FlaskConical, TriangleAlert } from 'lucide-react';
import { DEFAULT_PRECISION, type ConvergenceReport } from '../lib/convergence';
import type { ImportVerification, ReplayReport } from '../lib/replay';
import { replayLabels } from '../lib/replay';
import type { TailSolveResult } from '../lib/types';

function Row({ label, value, good }: { label: string; value: string; good?: boolean }) {
  return <div className="tail-stat-row">
    <span>{label}</span>
    <b className={'data ' + (good === undefined ? '' : good ? 'ok' : 'bad')}>{value}</b>
  </div>;
}

const meters = (value: number) => value < 0.001 ? (value * 1000).toFixed(3) + ' mm' : (value * 100).toFixed(2) + ' cm';

export function TailAnalysisPanel({ report, replay, verification, onRunReplay, onJumpFirstContact }: {
  report: ConvergenceReport;
  replay: ReplayReport | null;
  verification: ImportVerification | null;
  onRunReplay: () => void;
  onJumpFirstContact: () => void;
}) {
  const coarseFirst = report.coarse.contacts[0];
  const fineFirst = report.fine.contacts[0];
  return <div className="tail-analysis">
    <div className="subheading">
      细分精度对照
      <span className={'convergence-pill ' + (report.stable ? 'ok' : 'bad')}>
        {report.stable ? <CheckCircle2 size={12} /> : <TriangleAlert size={12} />}
        {report.stable ? '结论已稳定' : '存在未稳定区间'}
      </span>
    </div>
    <div className="tail-stat-block">
      <Row label={'首次接触（' + DEFAULT_PRECISION.coarse.label + '）'}
        value={coarseFirst ? 'F' + coarseFirst.frame + ' · ' + coarseFirst.time.toFixed(4) + 's' : '无接触'} />
      <Row label={'首次接触（' + DEFAULT_PRECISION.fine.label + '）'}
        value={fineFirst ? 'F' + fineFirst.frame + ' · ' + fineFirst.time.toFixed(4) + 's' : '无接触'} />
      <Row label="首撞时刻差" good={(report.firstContactTimeGap ?? 0) <= 1 / 240}
        value={report.firstContactTimeGap === null ? '—' : (report.firstContactTimeGap * 1000).toFixed(2) + ' ms'} />
      <Row label="首撞同板同段" good={report.firstContactIdentityMatch}
        value={report.firstContactIdentityMatch ? '是' : '否'} />
      <Row label="尾梢路径最大偏差" good={report.maxTipDeviation <= 0.01}
        value={meters(report.maxTipDeviation) + ' @F' + report.maxTipDeviationFrame} />
      <Row label="接触次数（标准/精细）" good={report.contactCountGap <= 2}
        value={report.coarse.contacts.length + ' / ' + report.fine.contacts.length} />
      <Row label="段长最大误差" good={report.fine.maxLengthError < 1e-6}
        value={(report.fine.maxLengthError * 1000).toExponential(1) + ' mm'} />
      <Row label="铰限最大违反" good={report.fine.maxHingeViolation < 1e-9}
        value={report.fine.maxHingeViolation.toExponential(1) + ' rad'} />
      <Row label="末帧动能（停稳趋势）" good={report.fine.finalEnergy < 0.01}
        value={report.fine.finalEnergy.toExponential(2) + ' J'} />
      <Row label="安全投影次数" value={String(report.fine.projectionCount)} />
    </div>
    {!report.stable && <div className="tail-unstable-list">
      {report.unstableSpans.slice(0, 8).map((span, i) => <button key={i} className="tail-unstable-item"
        onClick={onJumpFirstContact}>
        <TriangleAlert size={12} />
        <span>F{span.start}{span.end > span.start ? '–F' + span.end : ''} · {span.reason}</span>
      </button>)}
    </div>}

    <div className="subheading">
      播放路径一致性
      <button className="button quiet tiny" onClick={onRunReplay}><FlaskConical size={12} /> 重跑核对</button>
    </div>
    {!replay ? <p className="empty">以首次接触帧为切点，核对三种播放路径是否重现同一条尾链。</p> :
      <div className="tail-stat-block">
        <Row label={'切点帧'} value={'F' + replay.frame} />
        <Row label="位置最大偏差" good={replay.maxPointGap <= 1e-8}
          value={replay.maxPointGap.toExponential(1) + ' m @F' + replay.worstFrame} />
        <Row label="速度最大偏差" good={replay.maxVelocityGap <= 1e-7}
          value={replay.maxVelocityGap.toExponential(1) + ' m/s'} />
        <Row label="结论" good={replay.consistent}
          value={replay.consistent ? '三路径一致' : '出现分歧'} />
        <div className="tail-path-names">
          {Object.entries(replayLabels).map(([key, label]) =>
            <span key={key}>{label} {replay.paths[key as keyof typeof replay.paths].frames.length} 帧</span>)}
        </div>
      </div>}

    <div className="subheading"><FileSearch size={13} /> 导入文件核对</div>
    {!verification ? <p className="empty">导入 motion-desk/tail/1 文件后，将用两档精度从保存的起始状态重算并核对同一次撞板。</p> :
      <div className="tail-stat-block">
        <Row label="舞台约束完整" good={verification.stageMatch} value={verification.stageMatch ? '是' : '否'} />
        <Row label="标准档首撞核对" good={verification.coarseContactMatch}
          value={verification.coarseContactMatch ? '同一撞板' : '不一致'} />
        <Row label="精细档首撞核对" good={verification.fineContactMatch}
          value={verification.fineContactMatch ? '同一撞板' : '不一致'} />
        <Row label="重算尾梢最大偏差" good={Math.max(verification.maxCoarseTipGap, verification.maxFineTipGap) <= 1e-6}
          value={meters(Math.max(verification.maxCoarseTipGap, verification.maxFineTipGap))} />
      </div>}
  </div>;
}

export function ContactEvidenceTable({ result }: { result: TailSolveResult }) {
  return <div className="tail-contact-table-wrap">
    <div className="subheading">实际接触证据 <span className="data">{result.subdivision}× 细分</span></div>
    <table className="tail-contact-table data">
      <thead><tr><th>帧</th><th>时刻(s)</th><th>挡板</th><th>段</th><th>趋近</th><th>e</th><th>回弹</th></tr></thead>
      <tbody>
        {result.contacts.length === 0 && <tr><td colSpan={7}>本档精度下未发生接触</td></tr>}
        {result.contacts.slice(0, 40).map((contact, i) => <tr key={i}>
          <td>F{contact.frame}</td>
          <td>{contact.time.toFixed(4)}</td>
          <td>{contact.barrierId}</td>
          <td>{contact.segment}</td>
          <td>{contact.approach.toFixed(3)}</td>
          <td>{contact.restitution.toFixed(2)}</td>
          <td>{contact.rebound.toFixed(3)}</td>
        </tr>)}
      </tbody>
    </table>
    {result.contacts.length > 40 && <p className="empty">仅展示前 40 条，共 {result.contacts.length} 条接触</p>}
  </div>;
}
