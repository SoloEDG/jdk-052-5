import { analyzeConvergence } from './convergence';
import { encodeTailExport } from './codec';
import { startStateAt } from './replay';
import type { TailExport, TailStage } from './types';

export function buildTailExport(stage: TailStage): TailExport {
  const report = analyzeConvergence(stage);
  const start = startStateAt(report.fine, 0);
  return {
    format: 'motion-desk/tail/1',
    stage,
    start,
    evidence: {
      coarse: report.coarse,
      fine: report.fine,
    },
    exportedAt: new Date().toISOString(),
  };
}

export function downloadTail(stage: TailStage) {
  const payload = encodeTailExport(buildTailExport(stage));
  const url = URL.createObjectURL(new Blob([payload], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'tail-secondary-motion.json';
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 3000);
}
