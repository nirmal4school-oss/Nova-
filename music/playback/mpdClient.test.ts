import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { MpdClient, scanLocalMusicDirectory } from './mpdClient.ts';

test('scanLocalMusicDirectory discovers supported audio files and infers artist/album', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'nova-music-test-'));
  try {
    await mkdir(path.join(root, 'David Wise', 'Donkey Kong Country'), { recursive: true });
    await writeFile(
      path.join(root, 'David Wise', 'Donkey Kong Country', '01 - Aquatic Ambience.flac'),
      'fake-flac'
    );
    await writeFile(
      path.join(root, 'David Wise', 'Donkey Kong Country', 'cover.jpg'),
      'ignore-image'
    );

    const scan = await scanLocalMusicDirectory(root);
    assert.equal(scan.ok, true);
    assert.equal(scan.files.length, 1);
    assert.equal(scan.files[0].inferredArtist, 'David Wise');
    assert.equal(scan.files[0].inferredAlbum, 'Donkey Kong Country');
    assert.equal(scan.files[0].inferredTitle, 'Aquatic Ambience');
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('MpdClient communicates over real TCP socket and parses status & volume commands', async () => {
  const received: string[] = [];
  const server = net.createServer((socket) => {
    socket.write('OK MPD 0.23.15\n');
    socket.on('data', (chunk) => {
      const cmd = chunk.toString('utf8').trim();
      received.push(cmd);
      if (cmd === 'status') {
        socket.write('volume: 72\nrepeat: 1\nrandom: 0\nstate: play\nelapsed: 42.5\nduration: 210.0\nOK\n');
      } else if (cmd.startsWith('setvol ')) {
        socket.write('OK\n');
      } else {
        socket.write('ACK [5@0] {} unknown command\n');
      }
    });
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address() as net.AddressInfo;

  try {
    const client = new MpdClient({ host: '127.0.0.1', port: addr.port, timeoutMs: 2000 });
    const st = await client.getStatus();
    assert.equal(st.state, 'play');
    assert.equal(st.volume, 72);
    assert.equal(st.repeat, true);
    assert.equal(st.elapsedSec, 42.5);

    await client.setVolume(135); // Should clamp to 100
    assert.ok(received.includes('setvol 100'));

    await assert.rejects(() => client.sendCommand('status\nkill'), /newline/);
  } finally {
    server.close();
  }
});
