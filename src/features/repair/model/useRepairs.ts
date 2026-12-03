import { useState } from 'react';
import type { PoseEdits } from '../../../shared/motion';

export function useRepairs() {
  const [edits, setEdits] = useState<PoseEdits>(() => new Map());
  const [past, setPast] = useState<readonly PoseEdits[]>([]);
  const [future, setFuture] = useState<readonly PoseEdits[]>([]);
  const [message, setMessage] = useState('');
  function commit(change: (current: PoseEdits) => PoseEdits) {
    try {
      const next = change(edits);
      setPast(previous => [...previous.slice(-29), edits]);
      setEdits(next);
      setFuture([]);
      setMessage('已应用至修整结果');
    } catch (error) {
      setMessage((error as Error).message);
    }
  }
  function undo() {
    const previous = past.at(-1);
    if (!previous) return;
    setFuture(list => [...list, edits]);
    setEdits(previous);
    setPast(past.slice(0, -1));
    setMessage('已撤销');
  }
  function redo() {
    const next = future.at(-1);
    if (!next) return;
    setPast(list => [...list, edits]);
    setEdits(next);
    setFuture(future.slice(0, -1));
    setMessage('已重做');
  }
  return { edits, past, future, message, commit, undo, redo };
}
