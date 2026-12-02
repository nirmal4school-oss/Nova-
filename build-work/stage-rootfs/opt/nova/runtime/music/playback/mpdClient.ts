/**
 * NOVA OS — Real Linux MPD TCP Client & Local Music Scanner (Phase 5)
 *
 * Implements the standard Music Player Daemon (MPD) text protocol over TCP
 * (default 127.0.0.1:6600) with zero third-party dependencies, plus a real
 * filesystem music folder scanner for offline local playback.
 */

import net from 'node:net';
import { readdir } from 'node:fs/promises';
import path from 'node:path';

export const SUPPORTED_AUDIO_EXTENSIONS = new Set([
  '.flac',
  '.mp3',
  '.ogg',
  '.opus',
  '.m4a',
  '.wav',
]);

export interface LocalAudioFile {
  filePath: string;
  filename: string;
  extension: string;
  inferredArtist: string;
  inferredAlbum: string;
  inferredTitle: string;
}

export interface MpdStatus {
  state: 'play' | 'pause' | 'stop' | 'unknown';
  volume: number | null;
  elapsedSec: number | null;
  durationSec: number | null;
  repeat: boolean;
  random: boolean;
}

export async function scanLocalMusicDirectory(
  musicRoot: string,
  maxDepth = 4
): Promise<{ ok: boolean; files: LocalAudioFile[]; error?: string }> {
  const files: LocalAudioFile[] = [];

  async function walk(dir: string, depth: number): Promise<void> {
    if (depth < 0) return;
    const entries = await readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.name.startsWith('.')) continue;
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        await walk(fullPath, depth - 1);
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();
        if (!SUPPORTED_AUDIO_EXTENSIONS.has(ext)) continue;

        const rel = path.relative(musicRoot, fullPath);
        const parts = rel.split(path.sep);
        const rawTitle = entry.name.slice(0, -ext.length).replace(/^\d+[\s._-]+/, '').trim();
        const inferredAlbum = parts.length >= 2 ? parts[parts.length - 2] : 'Single Tracks';
        const inferredArtist = parts.length >= 3 ? parts[parts.length - 3] : 'Local Library';

        files.push({
          filePath: fullPath,
          filename: entry.name,
          extension: ext,
          inferredArtist,
          inferredAlbum,
          inferredTitle: rawTitle || entry.name,
        });
      }
    }
  }

  try {
    await walk(musicRoot, maxDepth);
    files.sort((a, b) => a.filePath.localeCompare(b.filePath));
    return { ok: true, files };
  } catch (err) {
    return { ok: false, files: [], error: (err as Error).message };
  }
}

export class MpdClient {
  private readonly host: string;
  private readonly port: number;
  private readonly timeoutMs: number;

  constructor(options: { host?: string; port?: number; timeoutMs?: number } = {}) {
    this.host = options.host ?? '127.0.0.1';
    this.port = options.port ?? 6600;
    this.timeoutMs = options.timeoutMs ?? 2500;
  }

  sendCommand(command: string): Promise<string[]> {
    // Prevent command injection via embedded newlines
    if (/[\r\n]/.test(command)) {
      return Promise.reject(new Error('Invalid MPD command: newline characters are forbidden.'));
    }

    return new Promise((resolve, reject) => {
      const socket = net.createConnection({ host: this.host, port: this.port });
      let buffer = '';
      let bannerSeen = false;
      let settled = false;
      const responseLines: string[] = [];

      const finish = (err: Error | null, lines?: string[]) => {
        if (settled) return;
        settled = true;
        socket.destroy();
        if (err) reject(err);
        else resolve(lines ?? []);
      };

      socket.setTimeout(this.timeoutMs, () => {
        finish(new Error(`MPD command timed out after ${this.timeoutMs}ms (${this.host}:${this.port})`));
      });

      socket.on('error', (err) => finish(err));

      socket.on('data', (chunk: Buffer) => {
        buffer += chunk.toString('utf8');
        let idx: number;
        while ((idx = buffer.indexOf('\n')) !== -1) {
          const line = buffer.slice(0, idx).replace(/\r$/, '');
          buffer = buffer.slice(idx + 1);

          if (!bannerSeen) {
            if (!line.startsWith('OK MPD')) {
              finish(new Error(`Unexpected MPD greeting: ${line}`));
              return;
            }
            bannerSeen = true;
            socket.write(`${command}\n`);
            continue;
          }

          if (line === 'OK') {
            finish(null, responseLines);
            return;
          }
          if (line.startsWith('ACK ')) {
            finish(new Error(`MPD error: ${line}`));
            return;
          }
          responseLines.push(line);
        }
      });
    });
  }

  async getStatus(): Promise<MpdStatus> {
    const lines = await this.sendCommand('status');
    const kv = new Map<string, string>();
    for (const line of lines) {
      const sep = line.indexOf(':');
      if (sep > 0) {
        kv.set(line.slice(0, sep).trim(), line.slice(sep + 1).trim());
      }
    }
    const rawState = kv.get('state');
    const state =
      rawState === 'play' || rawState === 'pause' || rawState === 'stop' ? rawState : 'unknown';
    const vol = kv.has('volume') ? Number(kv.get('volume')) : null;
    const elapsed = kv.has('elapsed') ? Number(kv.get('elapsed')) : null;
    const duration = kv.has('duration') ? Number(kv.get('duration')) : null;

    return {
      state,
      volume: vol !== null && Number.isFinite(vol) ? vol : null,
      elapsedSec: elapsed !== null && Number.isFinite(elapsed) ? elapsed : null,
      durationSec: duration !== null && Number.isFinite(duration) ? duration : null,
      repeat: kv.get('repeat') === '1',
      random: kv.get('random') === '1',
    };
  }

  async setVolume(percent: number): Promise<void> {
    const clamped = Math.round(Math.min(100, Math.max(0, percent)));
    await this.sendCommand(`setvol ${clamped}`);
  }

  async play(): Promise<void> {
    await this.sendCommand('play');
  }

  async pause(paused = true): Promise<void> {
    await this.sendCommand(`pause ${paused ? 1 : 0}`);
  }

  async next(): Promise<void> {
    await this.sendCommand('next');
  }

  async previous(): Promise<void> {
    await this.sendCommand('previous');
  }

  async seekSeconds(seconds: number): Promise<void> {
    const safe = Math.max(0, Number(seconds.toFixed(1)));
    await this.sendCommand(`seekcur ${safe}`);
  }

  async updateDatabase(): Promise<void> {
    await this.sendCommand('update');
  }
}
