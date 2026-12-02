/**
 * NOVA OS — Real Subprocess Emulator Runner & Exit Recovery (Phase 4)
 *
 * Executes LaunchPlan commands on Linux using child_process.spawn with:
 * - Strict ROM file existence check before launching.
 * - Pre-launch hooks (pause scrapers, lock UI input, perfmax).
 * - Guaranteed post-exit hooks in a `finally` block (perfnorm, return to NOVA Arcade)
 *   even if the emulator crashes or exits non-zero.
 * - Optional read-only config backup before overriding any emulator config.
 */

import { access, copyFile } from 'node:fs/promises';
import { constants as fsConstants } from 'node:fs';
import { spawn } from 'node:child_process';
import { buildEmulatorLaunchPlan, type LaunchPlan } from './launchGame.ts';

export interface CommandResult {
  command: string[];
  exitCode: number | null;
  signal: NodeJS.Signals | null;
  stderr: string;
}

export interface EmulatorExecutionResult {
  ok: boolean;
  systemId: string;
  romPath: string;
  durationMs: number;
  exitCode: number | null;
  error?: string;
  returnedToNova: boolean;
  preHookResults: CommandResult[];
  postHookResults: CommandResult[];
}

function runProcess(
  argv: string[],
  timeoutMs?: number
): Promise<CommandResult> {
  return new Promise((resolve) => {
    const [bin, ...args] = argv;
    let stderr = '';
    let settled = false;

    const child = spawn(bin, args, {
      stdio: ['ignore', 'ignore', 'pipe'],
      shell: false,
    });

    const timer =
      timeoutMs && timeoutMs > 0
        ? setTimeout(() => {
            if (!settled) {
              child.kill('SIGTERM');
            }
          }, timeoutMs)
        : null;

    child.stderr?.on('data', (chunk: Buffer) => {
      if (stderr.length < 4096) stderr += chunk.toString('utf8');
    });

    child.on('error', (err) => {
      if (timer) clearTimeout(timer);
      if (!settled) {
        settled = true;
        resolve({
          command: argv,
          exitCode: 127,
          signal: null,
          stderr: err.message,
        });
      }
    });

    child.on('close', (code, signal) => {
      if (timer) clearTimeout(timer);
      if (!settled) {
        settled = true;
        resolve({
          command: argv,
          exitCode: code,
          signal,
          stderr: stderr.trim(),
        });
      }
    });
  });
}

export async function backupEmulatorConfigIfPresent(configPath: string): Promise<string | null> {
  try {
    await access(configPath, fsConstants.R_OK);
    const backupPath = `${configPath}.nova-backup`;
    try {
      await access(backupPath, fsConstants.F_OK);
      return backupPath; // Preserve the very first original upstream backup
    } catch {
      await copyFile(configPath, backupPath);
      return backupPath;
    }
  } catch {
    return null;
  }
}

export async function executeLaunchPlan(
  plan: LaunchPlan,
  options: { skipHooks?: boolean; hookTimeoutMs?: number } = {}
): Promise<EmulatorExecutionResult> {
  const startedAt = Date.now();
  const preHookResults: CommandResult[] = [];
  const postHookResults: CommandResult[] = [];

  // 1. Verify ROM file exists and is readable before touching session state
  try {
    await access(plan.romPath, fsConstants.R_OK);
  } catch {
    return {
      ok: false,
      systemId: plan.systemId,
      romPath: plan.romPath,
      durationMs: Date.now() - startedAt,
      exitCode: null,
      error: `ROM file not accessible: ${plan.romPath}`,
      returnedToNova: true,
      preHookResults,
      postHookResults,
    };
  }

  let mainResult: CommandResult = {
    command: plan.emulatorCommand,
    exitCode: null,
    signal: null,
    stderr: '',
  };

  try {
    if (!options.skipHooks) {
      for (const cmd of plan.preLaunchCommands) {
        const parts = cmd.split(/\s+/).filter(Boolean);
        if (parts.length > 0) {
          preHookResults.push(await runProcess(parts, options.hookTimeoutMs ?? 5000));
        }
      }
    }

    mainResult = await runProcess(plan.emulatorCommand);
  } finally {
    // Guaranteed cleanup and return-to-NOVA even when emulator exits non-zero or crashes
    if (!options.skipHooks) {
      for (const cmd of plan.postExitCommands) {
        const parts = cmd.split(/\s+/).filter(Boolean);
        if (parts.length > 0) {
          postHookResults.push(await runProcess(parts, options.hookTimeoutMs ?? 5000));
        }
      }
    }
  }

  const ok = mainResult.exitCode === 0 && mainResult.signal === null;
  return {
    ok,
    systemId: plan.systemId,
    romPath: plan.romPath,
    durationMs: Date.now() - startedAt,
    exitCode: mainResult.exitCode,
    error: ok
      ? undefined
      : mainResult.stderr || `Emulator exited with code=${mainResult.exitCode} signal=${mainResult.signal}`,
    returnedToNova: true,
    preHookResults,
    postHookResults,
  };
}

export async function launchGameBySystem(
  systemId: string,
  romPath: string
): Promise<EmulatorExecutionResult> {
  const plan = buildEmulatorLaunchPlan(systemId, romPath);
  if (!plan) {
    return {
      ok: false,
      systemId,
      romPath,
      durationMs: 0,
      exitCode: null,
      error: `Unsupported system "${systemId}" — no verified emulator mapped.`,
      returnedToNova: true,
      preHookResults: [],
      postHookResults: [],
    };
  }
  return executeLaunchPlan(plan);
}
