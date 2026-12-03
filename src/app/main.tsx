import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ScanLine } from 'lucide-react';
import { createSampleClip } from '../features/skeleton';
import type { MotionClip } from '../shared/motion';
import { Workspace } from './Workspace';
import './styles.css';

function App() {
  const [take, setTake] = useState(() => ({ clip: createSampleClip(), serial: 0 }));
  function load(clip: MotionClip) {
    setTake(current => ({ clip, serial: current.serial + 1 }));
  }
  return <div className="desk">
    <header className="masthead">
      <div className="brand"><ScanLine size={26} /><strong>Motion Desk</strong></div>
      <h1>动作捕捉数据修整台</h1>
      <span className="clip-summary data">{take.clip.fps} FPS <i /> {take.clip.frames.length} FR</span>
    </header>
    <Workspace key={take.serial} clip={take.clip} onLoad={load} />
  </div>;
}

createRoot(document.getElementById('root')!).render(<App />);
