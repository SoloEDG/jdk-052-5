import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ScanLine, Wind } from 'lucide-react';
import { createSampleClip } from '../features/skeleton';
import { TailDesk } from '../features/tail';
import type { MotionClip } from '../shared/motion';
import { Workspace } from './Workspace';
import './styles.css';

type DeskMode = 'capture' | 'tail';

function App() {
  const [take, setTake] = useState(() => ({ clip: createSampleClip(), serial: 0 }));
  const [mode, setMode] = useState<DeskMode>('tail');
  function load(clip: MotionClip) {
    setTake(current => ({ clip, serial: current.serial + 1 }));
  }
  return <div className="desk">
    <header className="masthead">
      <div className="brand"><ScanLine size={26} /><strong>Motion Desk</strong></div>
      <h1>{mode === 'tail' ? '尾链二级运动制作台' : '动作捕捉数据修整台'}</h1>
      <nav className="desk-switch" aria-label="工作台切换">
        <button aria-pressed={mode === 'capture'} onClick={() => setMode('capture')}><ScanLine size={14} /> 动作修整</button>
        <button aria-pressed={mode === 'tail'} onClick={() => setMode('tail')}><Wind size={14} /> 尾链二级运动</button>
      </nav>
      <span className="clip-summary data">
        {mode === 'tail' ? 'PHYSICS · CCD · IMPULSE' : <>{take.clip.fps} FPS <i /> {take.clip.frames.length} FR</>}
      </span>
    </header>
    {mode === 'tail'
      ? <TailDesk />
      : <Workspace key={take.serial} clip={take.clip} onLoad={load} />}
  </div>;
}

createRoot(document.getElementById('root')!).render(<App />);
