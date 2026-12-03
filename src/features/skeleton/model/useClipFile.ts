import { useRef, useState } from 'react';
import type { MotionClip } from '../../../shared/motion';
import { decodeClip } from '../lib/decodeClip';

export function useClipFile(onLoad: (clip: MotionClip) => void) {
  const request = useRef(0);
  const [error, setError] = useState('');

  async function open(file: File) {
    const version = ++request.current;
    try {
      if (file.size > 40 * 1024 * 1024) throw new Error('文件超过 40 MB');
      const clip = decodeClip(await file.text());
      if (version !== request.current) return;
      onLoad(clip);
      setError('');
    } catch (cause) {
      if (version === request.current) {
        setError(cause instanceof SyntaxError ? '文件不是有效的 JSON' : String((cause as Error).message));
      }
    }
  }

  return { open, error };
}
