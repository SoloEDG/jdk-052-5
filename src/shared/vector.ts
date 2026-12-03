import type { Vec3 } from './motion';

export function blend(a: Vec3, b: Vec3, t: number): Vec3 {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

export function offset(a: Vec3, delta: Vec3, weight = 1): Vec3 {
  return [a[0] + delta[0] * weight, a[1] + delta[1] * weight, a[2] + delta[2] * weight];
}

export function distance(a: Vec3, b: Vec3) {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}
