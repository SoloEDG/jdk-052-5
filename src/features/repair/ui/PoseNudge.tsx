import { useState } from 'react';
import { Move3D } from 'lucide-react';
import type { Vec3 } from '../../../shared/motion';

export function PoseNudge({ onApply }: { onApply: (delta: Vec3, radius: number) => void }) {
  const [delta, setDelta] = useState<Vec3>([0, 0, 0]);
  const [radius, setRadius] = useState(6);
  return <form className="nudge" onSubmit={event => {
    event.preventDefault();
    onApply([delta[0] / 100, delta[1] / 100, delta[2] / 100], radius);
  }}>
    <div className="nudge-label"><Move3D size={14} /> 关键姿态偏移 <span>cm</span></div>
    <div className="axes">
      {(['X', 'Y', 'Z'] as const).map((axis, index) => <label key={axis}>{axis}
        <input aria-label={axis + ' 轴偏移 cm'} type="number" step="1" min="-200" max="200" value={delta[index]} onChange={event => {
          setDelta(delta.map((part, partIndex) => partIndex === index ? Number(event.target.value) : part) as unknown as Vec3);
        }} />
      </label>)}
    </div>
    <div className="nudge-action"><label>过渡帧 <input aria-label="过渡帧" type="number" min="1" max="60" value={radius}
      onChange={event => setRadius(Number(event.target.value))} /></label>
      <button className="button quiet" disabled={radius < 1 || !delta.some(Boolean)}>应用偏移</button>
    </div>
  </form>;
}
