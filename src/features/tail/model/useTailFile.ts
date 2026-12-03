import { useRef, useState } from 'react';
import { decodeTailExport } from '../lib/codec';
import { verifyImport, type ImportVerification } from '../lib/replay';
import type { TailExport } from '../lib/types';

export type TailFileLoad = { data: TailExport; verification: ImportVerification };

export function useTailFile(onLoad: (load: TailFileLoad) => void) {
  const request = useRef(0);
  const [error, setError] = useState('');

  async function open(file: File) {
    const version = ++request.current;
    try {
      if (file.size > 20 * 1024 * 1024) throw new Error('文件超过 20 MB');
      const data = decodeTailExport(await file.text());
      // 读回即用两档精度重算核对，校验导出文件中的接触证据是否可信
      const verification = verifyImport(data);
      if (version !== request.current) return;
      onLoad({ data, verification });
      setError(verification.ok ? '' : '接触证据核对未通过，请查看面板');
    } catch (cause) {
      if (version === request.current) {
        setError(cause instanceof SyntaxError ? '文件不是有效的 JSON' : String((cause as Error).message));
      }
    }
  }

  return { open, error };
}
