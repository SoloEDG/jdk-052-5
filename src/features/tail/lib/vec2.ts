import type { Vec2 } from './types';

export function add(a: Vec2, b: Vec2): Vec2 {
  return [a[0] + b[0], a[1] + b[1]];
}

export function sub(a: Vec2, b: Vec2): Vec2 {
  return [a[0] - b[0], a[1] - b[1]];
}

export function scale(a: Vec2, k: number): Vec2 {
  return [a[0] * k, a[1] * k];
}

export function dot(a: Vec2, b: Vec2): number {
  return a[0] * b[0] + a[1] * b[1];
}

export function len(a: Vec2): number {
  return Math.hypot(a[0], a[1]);
}

export function norm(a: Vec2): Vec2 {
  const length = Math.hypot(a[0], a[1]);
  return length < 1e-12 ? [0, 0] : [a[0] / length, a[1] / length];
}

/** 逆时针 90 度 */
export function perp(a: Vec2): Vec2 {
  return [-a[1], a[0]];
}

export function lerp(a: Vec2, b: Vec2, t: number): Vec2 {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

export function rotate(a: Vec2, pivot: Vec2, angle: number): Vec2 {
  const dx = a[0] - pivot[0];
  const dy = a[1] - pivot[1];
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return [pivot[0] + dx * cos - dy * sin, pivot[1] + dx * sin + dy * cos];
}

export function distance(a: Vec2, b: Vec2): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

/** 归一到 (-pi, pi] */
export function wrapAngle(angle: number): number {
  let result = angle % (Math.PI * 2);
  if (result <= -Math.PI) result += Math.PI * 2;
  if (result > Math.PI) result -= Math.PI * 2;
  return result;
}

export function maxNorm(points: readonly Vec2[]): number {
  let result = 0;
  for (const point of points) result = Math.max(result, Math.abs(point[0]), Math.abs(point[1]));
  return result;
}
