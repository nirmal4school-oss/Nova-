/**
 * NOVA OS — Real Filesystem ROM Scanner & Duplicate Detector (Phase 4)
 *
 * Scans real Linux ROM directories (e.g. /roms or /roms2) without ever renaming,
 * moving, or modifying user ROM files or save states.
 */

import { readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import {
  detectSystemFromPath,
  reconcileRomScan,
  type ArcadeGameRecord,
  type DiscoveredRomFile,
  type ScanDiffResult,
} from './romScanner.ts';

export interface DuplicateGroup {
  systemId: string;
  normalizedTitle: string;
  romPaths: string[];
}

export interface FilesystemScanOutput {
  scanSucceeded: boolean;
  error?: string;
  discovered: DiscoveredRomFile[];
  diff: ScanDiffResult;
  duplicates: DuplicateGroup[];
}

async function walkDirectory(
  dirPath: string,
  maxDepth: number,
  results: DiscoveredRomFile[]
): Promise<void> {
  if (maxDepth < 0) return;
  const entries = await readdir(dirPath, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue; // Ignore hidden macOS/Linux metadata files
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      await walkDirectory(fullPath, maxDepth - 1, results);
    } else if (entry.isFile()) {
      if (!detectSystemFromPath(fullPath)) continue;
      const info = await stat(fullPath);
      results.push({
        romPath: fullPath,
        filename: entry.name,
        sizeBytes: info.size,
        mtimeMs: info.mtimeMs,
      });
    }
  }
}

export function detectDuplicates(records: ArcadeGameRecord[]): DuplicateGroup[] {
  const buckets = new Map<string, { systemId: string; normalizedTitle: string; romPaths: string[] }>();
  for (const rec of records) {
    if (!rec.isPresent) continue;
    const key = `${rec.systemId}::${rec.normalizedTitle}`;
    const existing = buckets.get(key);
    if (existing) {
      existing.romPaths.push(rec.romPath);
    } else {
      buckets.set(key, {
        systemId: rec.systemId,
        normalizedTitle: rec.normalizedTitle,
        romPaths: [rec.romPath],
      });
    }
  }
  return Array.from(buckets.values()).filter((g) => g.romPaths.length > 1);
}

export async function scanRomDirectory(
  romsRoot: string,
  existingLibrary: ArcadeGameRecord[],
  options: { maxDepth?: number; nowIso?: string } = {}
): Promise<FilesystemScanOutput> {
  const discovered: DiscoveredRomFile[] = [];
  try {
    await walkDirectory(romsRoot, options.maxDepth ?? 3, discovered);
    const diff = reconcileRomScan(existingLibrary, discovered, {
      scanSucceeded: true,
      nowIso: options.nowIso,
    });
    const activeRecords: ArcadeGameRecord[] = [
      ...existingLibrary.filter((g) => g.isPresent && !diff.markedMissing.includes(g.id)),
      ...diff.restored,
      ...diff.added,
    ];
    return {
      scanSucceeded: true,
      discovered,
      diff,
      duplicates: detectDuplicates(activeRecords),
    };
  } catch (err) {
    // Safety guarantee: preserve existing library and cached artwork if storage is unmounted/unreadable
    const diff = reconcileRomScan(existingLibrary, [], { scanSucceeded: false });
    return {
      scanSucceeded: false,
      error: (err as Error).message,
      discovered: [],
      diff,
      duplicates: [],
    };
  }
}
