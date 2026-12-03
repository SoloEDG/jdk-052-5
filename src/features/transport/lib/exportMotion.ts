import { sample, type FrameSpan, type MotionClip, type PoseEdits } from '../../../shared/motion';

export function downloadMotion(clip: MotionClip, edits: PoseEdits, span?: FrameSpan) {
  const start = span?.start ?? 0;
  const end = span?.end ?? clip.frames.length - 1;
  const payload = {
    format: 'motion-desk/1',
    name: clip.name.slice(0, 115) + ' · 修整',
    fps: clip.fps,
    joints: clip.joints,
    frames: Array.from({ length: end - start + 1 }, (_, index) => sample(clip, edits, start + index)),
  };
  const url = URL.createObjectURL(new Blob([JSON.stringify(payload)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = clip.name.replace(/[\\/:*?"<>|]/g, '_') + (span ? '-F' + start + '-F' + end : '-clean') + '.json';
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 3000);
}
