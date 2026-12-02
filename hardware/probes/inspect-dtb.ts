#!/usr/bin/env npx tsx
/**
 * NOVA OS — Read-Only CLI Device Tree Blob (.dtb) Inspector & Comparator
 *
 * Usage:
 *   npx tsx hardware/probes/inspect-dtb.ts <path/to/rk3326-evb-lp3-v12-linux.dtb>
 *   npx tsx hardware/probes/inspect-dtb.ts <emuelec.dtb> <arkos.dtb>
 */

import fs from 'node:fs';
import { compareDtbSummaries, extractDtbHardwareSummary } from '../../src/utils/fdtParser';

const args = process.argv.slice(2);
if (args.length === 0) {
  console.error('Usage: npx tsx hardware/probes/inspect-dtb.ts <dtb-file> [second-dtb-file]');
  process.exit(1);
}

const loadDtb = (filePath: string) => {
  if (!fs.existsSync(filePath)) {
    console.error(`Error: file not found: ${filePath}`);
    process.exit(2);
  }
  const raw = fs.readFileSync(filePath);
  const summary = extractDtbHardwareSummary(new Uint8Array(raw));
  if (!summary.valid) {
    console.error(`Error parsing ${filePath}: ${summary.error}`);
    process.exit(3);
  }
  return summary;
};

const left = loadDtb(args[0]);
console.log(JSON.stringify({ file: args[0], summary: left }, null, 2));

if (args[1]) {
  const right = loadDtb(args[1]);
  const diff = compareDtbSummaries(left, right);
  console.log('\n=== DTB COMPARISON ===');
  console.log(JSON.stringify({ left: args[0], right: args[1], diff }, null, 2));
}
