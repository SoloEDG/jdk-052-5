export type Vec3 = readonly [number, number, number];
export type Joint = { id: string; name: string; parent: string | null };
export type Pose = Readonly<Record<string, Vec3 | null>>;
export type MotionClip = { name: string; fps: number; joints: readonly Joint[]; frames: readonly Pose[] };
export type FrameSpan = { start: number; end: number };
export type PoseEdits = ReadonlyMap<number, Pose>;

export function sample(clip: MotionClip, edits: PoseEdits, frame: number): Pose {
  const original = clip.frames[frame];
  const patch = edits.get(frame);
  return patch ? { ...original, ...patch } : original;
}

export function orderedSpan(first: number, last: number): FrameSpan {
  return { start: Math.min(first, last), end: Math.max(first, last) };
}
