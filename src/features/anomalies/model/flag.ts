import type { FrameSpan } from '../../../shared/motion';

export type FlagKind = 'spike' | 'slide' | 'missing';
export type Flag = FrameSpan & { id: string; joint: string; kind: FlagKind };

export const flagLabels: Record<FlagKind, string> = {
  spike: '关节跳动',
  slide: '脚底滑动',
  missing: '短暂缺测',
};
