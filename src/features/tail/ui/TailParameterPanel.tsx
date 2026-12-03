import { useId } from 'react';
import type { Barrier, HeadingKey, RootKey, TailSpec, TailStage, Vec2 } from '../lib/types';

function NumberField({ label, value, min, max, step, onChange, suffix }: {
  label: string; value: number; min: number; max: number; step: number;
  onChange: (value: number) => void; suffix?: string;
}) {
  const id = useId();
  return <label className="tail-field" htmlFor={id}>
    <span>{label}</span>
    <span className="tail-input-wrap">
      <input id={id} type="number" value={Number.isFinite(value) ? value : ''}
        min={min} max={max} step={step}
        onChange={event => {
          const next = Number(event.target.value);
          if (Number.isFinite(next)) onChange(next);
        }} />
      {suffix && <em>{suffix}</em>}
    </span>
  </label>;
}

const specRows: { key: keyof TailSpec; label: string; min: number; max: number; step: number; suffix: string }[] = [
  { key: 'segmentCount', label: '尾链段数', min: 1, max: 24, step: 1, suffix: '段' },
  { key: 'segmentLength', label: '段长', min: 0.02, max: 2, step: 0.01, suffix: 'm' },
  { key: 'segmentMass', label: '段质量', min: 0.01, max: 10, step: 0.01, suffix: 'kg' },
  { key: 'hingeLimit', label: '铰节活动范围', min: 0.05, max: Math.PI, step: 0.01, suffix: 'rad' },
  { key: 'angularDamping', label: '角阻尼', min: 0, max: 1, step: 0.001, suffix: 'N·m·s' },
  { key: 'restitution', label: '回弹系数', min: 0, max: 1, step: 0.01, suffix: '' },
  { key: 'linearDamping', label: '线性阻尼', min: 0, max: 10, step: 0.1, suffix: '/s' },
  { key: 'gravity', label: '重力', min: -30, max: 30, step: 0.01, suffix: 'm/s²' },
];

export function TailParameterPanel({ stage, onSpec, onBarrier, onRootTrack, onHeadingTrack }: {
  stage: TailStage;
  onSpec: (patch: Partial<TailSpec>) => void;
  onBarrier: (id: string, patch: Partial<Omit<Barrier, 'id'>>) => void;
  onRootTrack: (track: readonly RootKey[]) => void;
  onHeadingTrack: (track: readonly HeadingKey[]) => void;
}) {
  const updateKey = (index: number, patch: Partial<RootKey>) => {
    onRootTrack(stage.rootTrack.map((key, i) => i === index ? { ...key, ...patch } : key));
  };
  const addKey = () => {
    const last = stage.rootTrack.at(-1)!;
    const frame = Math.min(stage.frameCount - 1, last.frame + 6);
    onRootTrack([...stage.rootTrack, { frame, position: [...last.position] as Vec2 }]);
  };
  const removeKey = (index: number) => {
    if (stage.rootTrack.length <= 2) return;
    onRootTrack(stage.rootTrack.filter((_, i) => i !== index));
  };
  const updateHeading = (index: number, patch: Partial<HeadingKey>) => {
    onHeadingTrack(stage.headingTrack.map((key, i) => i === index ? { ...key, ...patch } : key));
  };
  const addHeading = () => {
    const last = stage.headingTrack.at(-1)!;
    const frame = Math.min(stage.frameCount - 1, last.frame + 6);
    onHeadingTrack([...stage.headingTrack, { frame, angle: last.angle }]);
  };
  const removeHeading = (index: number) => {
    if (stage.headingTrack.length <= 2) return;
    onHeadingTrack(stage.headingTrack.filter((_, i) => i !== index));
  };
  return <div className="tail-params">
    <div className="subheading">尾链参数</div>
    <div className="tail-field-grid">
      {specRows.map(row => <NumberField key={row.key} label={row.label}
        value={stage.spec[row.key]} min={row.min} max={row.max} step={row.step} suffix={row.suffix}
        onChange={value => onSpec({ [row.key]: value } as Partial<TailSpec>)} />)}
    </div>

    <div className="subheading">固定挡板</div>
    <div className="tail-barriers">
      {stage.barriers.map(barrier => <div key={barrier.id} className="tail-barrier-card">
        <b>{barrier.id}</b>
        <div className="tail-field-grid compact">
          <NumberField label="板上点 x" value={barrier.point[0]} min={-10} max={10} step={0.01}
            onChange={x => onBarrier(barrier.id, { point: [x, barrier.point[1]] })} />
          <NumberField label="板上点 y" value={barrier.point[1]} min={-10} max={10} step={0.01}
            onChange={y => onBarrier(barrier.id, { point: [barrier.point[0], y] })} />
          <NumberField label="法线 nx" value={barrier.normal[0]} min={-1} max={1} step={0.05}
            onChange={nx => onBarrier(barrier.id, { normal: [nx, barrier.normal[1]] })} />
          <NumberField label="法线 ny" value={barrier.normal[1]} min={-1} max={1} step={0.05}
            onChange={ny => onBarrier(barrier.id, { normal: [barrier.normal[0], ny] })} />
          <NumberField label="挡板回弹（覆盖）" value={barrier.restitution ?? stage.spec.restitution}
            min={0} max={1} step={0.01}
            onChange={value => onBarrier(barrier.id, { restitution: value })} />
        </div>
      </div>)}
    </div>

    <div className="subheading">
      尾根关键帧（帧间线性）
      <button className="button quiet tiny" onClick={addKey}>新增</button>
    </div>
    <div className="tail-key-list">
      {stage.rootTrack.map((key, index) => <div key={index} className="tail-key-row">
        <input aria-label="关键帧帧号" type="number" min={0} max={stage.frameCount - 1} value={key.frame}
          onChange={event => {
            const next = Number(event.target.value);
            if (Number.isInteger(next)) updateKey(index, { frame: next });
          }} />
        <input aria-label="尾根 x" type="number" step={0.01} value={key.position[0]}
          onChange={event => {
            const x = Number(event.target.value);
            if (Number.isFinite(x)) updateKey(index, { position: [x, key.position[1]] });
          }} />
        <input aria-label="尾根 y" type="number" step={0.01} value={key.position[1]}
          onChange={event => {
            const y = Number(event.target.value);
            if (Number.isFinite(y)) updateKey(index, { position: [key.position[0], y] });
          }} />
        <button className="icon-button tiny" aria-label="删除关键帧" disabled={stage.rootTrack.length <= 2}
          onClick={() => removeKey(index)}>×</button>
      </div>)}
    </div>

    <div className="subheading">
      身体朝向关键角（首铰参考）
      <button className="button quiet tiny" onClick={addHeading}>新增</button>
    </div>
    <div className="tail-key-list">
      {stage.headingTrack.map((key, index) => <div key={index} className="tail-key-row heading-row">
        <input aria-label="朝向帧号" type="number" min={0} max={stage.frameCount - 1} value={key.frame}
          onChange={event => {
            const next = Number(event.target.value);
            if (Number.isInteger(next)) updateHeading(index, { frame: next });
          }} />
        <input aria-label="朝向角（弧度）" type="number" step={0.05} value={Number(key.angle.toFixed(3))}
          onChange={event => {
            const angle = Number(event.target.value);
            if (Number.isFinite(angle)) updateHeading(index, { angle });
          }} />
        <span className="tail-angle-deg data">{Math.round(key.angle * 180 / Math.PI)}°</span>
        <button className="icon-button tiny" aria-label="删除朝向关键帧" disabled={stage.headingTrack.length <= 2}
          onClick={() => removeHeading(index)}>×</button>
      </div>)}
    </div>
  </div>;
}
