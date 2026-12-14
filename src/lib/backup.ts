/**
 * Download a full JSON backup (ADR 0006/0024). Shared by Settings and the
 * dashboard backup reminder so both produce the same file.
 */
import { toJson } from '@/core/export';
import type { DataProvider } from '@/data/repositories';
import { dateStamp, downloadFile } from './download';

export async function downloadFullBackup(provider: DataProvider): Promise<void> {
  const backup = await provider.exportAll();
  downloadFile(
    `khorcha-bhag-backup-${dateStamp()}.json`,
    toJson(backup),
    'application/json',
  );
}
