export { TailDesk } from './ui/TailDesk';
export { solveTail, sampleRoot } from './lib/physics';
export { analyzeConvergence, DEFAULT_PRECISION } from './lib/convergence';
export { checkReplayConsistency, verifyImport, startStateAt } from './lib/replay';
export { decodeTailExport, encodeTailExport } from './lib/codec';
export { createDefaultStage } from './lib/defaultStage';
export { buildTailExport, downloadTail } from './lib/exportTail';
export type { TailStage, TailSpec, Barrier, RootKey, TailExport, TailSolveResult, ContactRecord } from './lib/types';
