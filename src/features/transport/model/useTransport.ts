import { useEffect, useState } from 'react';

export function useTransport(frameCount: number, fps: number) {
  const [frame, setFrame] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [rate, setRate] = useState(1);
  useEffect(() => {
    if (!playing) return;
    let from = performance.now();
    let carry = 0;
    let request = 0;
    const tick = (now: number) => {
      carry += Math.max(0, now - from) * fps * rate / 1000;
      from = now;
      const advance = Math.floor(carry);
      if (advance > 0) {
        carry -= advance;
        setFrame(current => (current + advance) % frameCount);
      }
      request = requestAnimationFrame(tick);
    };
    request = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(request);
  }, [playing, fps, rate, frameCount]);

  function seek(next: number) {
    setPlaying(false);
    setFrame(Math.min(frameCount - 1, Math.max(0, Math.round(next))));
  }

  return { frame, playing, rate, seek, setPlaying, setRate };
}
