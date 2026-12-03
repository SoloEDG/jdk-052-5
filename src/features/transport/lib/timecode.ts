export function timecode(frame: number, fps: number) {
  const seconds = Math.floor(frame / fps);
  return [Math.floor(seconds / 60), seconds % 60, frame % fps]
    .map(value => String(value).padStart(2, '0')).join(':');
}

export function frameLabel(frame: number) {
  return 'F' + String(frame).padStart(3, '0');
}
