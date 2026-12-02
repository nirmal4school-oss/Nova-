import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { compareDtbSummaries, extractDtbHardwareSummary } from './fdtParser';

function buildMinimalFdt(model: string, memMiB: number, ledLabel?: string): Uint8Array {
  const enc = new TextEncoder();
  const strings: string[] = [];
  const stringOffsets = new Map<string, number>();
  let strCursor = 0;

  const addString = (s: string): number => {
    const existing = stringOffsets.get(s);
    if (existing !== undefined) return existing;
    const off = strCursor;
    stringOffsets.set(s, off);
    strings.push(s);
    strCursor += enc.encode(s).length + 1;
    return off;
  };

  const structChunks: number[] = [];
  const pushU32 = (v: number) => {
    structChunks.push((v >>> 24) & 0xff, (v >>> 16) & 0xff, (v >>> 8) & 0xff, v & 0xff);
  };
  const pushBytesAligned = (b: Uint8Array) => {
    for (const byte of b) structChunks.push(byte);
    while (structChunks.length % 4 !== 0) structChunks.push(0);
  };
  const beginNode = (name: string) => {
    pushU32(1);
    const b = enc.encode(name + '\0');
    pushBytesAligned(b);
  };
  const endNode = () => pushU32(2);
  const addProp = (name: string, val: Uint8Array) => {
    pushU32(3);
    pushU32(val.length);
    pushU32(addString(name));
    pushBytesAligned(val);
  };
  const u32Bytes = (vals: number[]) => {
    const buf = new Uint8Array(vals.length * 4);
    const dv = new DataView(buf.buffer);
    vals.forEach((v, i) => dv.setUint32(i * 4, v, false));
    return buf;
  };

  beginNode('');
  addProp('model', enc.encode(model + '\0'));
  addProp('compatible', enc.encode('rockchip,rk3326-r36s-linux\0'));
  addProp('#address-cells', u32Bytes([2]));
  addProp('#size-cells', u32Bytes([2]));

  beginNode('memory@0');
  const bytesTotal = memMiB * 1024 * 1024;
  addProp('reg', u32Bytes([0, 0, 0, bytesTotal]));
  endNode();

  beginNode('panel@0');
  addProp('compatible', enc.encode('simple-panel-dsi\0'));
  addProp('status', enc.encode('okay\0'));
  endNode();

  if (ledLabel) {
    beginNode('gpio-leds');
    addProp('compatible', enc.encode('gpio-leds\0'));
    beginNode('status-led');
    addProp('label', enc.encode(ledLabel + '\0'));
    endNode();
    endNode();
  }

  endNode();
  pushU32(9); // FDT_END

  const stringsBuf = new Uint8Array(strCursor);
  let pos = 0;
  for (const s of strings) {
    const b = enc.encode(s + '\0');
    stringsBuf.set(b, pos);
    pos += b.length;
  }

  const headerSize = 40;
  const rsvMapSize = 16; // empty mem reserve map terminator
  const offDtStruct = headerSize + rsvMapSize;
  const offDtStrings = offDtStruct + structChunks.length;
  const totalSize = offDtStrings + stringsBuf.length;

  const out = new Uint8Array(totalSize);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, 0xd00dfeed, false);
  dv.setUint32(4, totalSize, false);
  dv.setUint32(8, offDtStruct, false);
  dv.setUint32(12, offDtStrings, false);
  dv.setUint32(16, headerSize, false);
  dv.setUint32(20, 17, false);
  dv.setUint32(24, 16, false);
  dv.setUint32(28, 0, false);
  dv.setUint32(32, stringsBuf.length, false);
  dv.setUint32(36, structChunks.length, false);
  out.set(structChunks, offDtStruct);
  out.set(stringsBuf, offDtStrings);
  return out;
}

test('extractDtbHardwareSummary rejects invalid magic headers', () => {
  const bad = new Uint8Array(64);
  const res = extractDtbHardwareSummary(bad);
  assert.equal(res.valid, false);
  assert.match(res.error ?? '', /Invalid FDT magic/);
});

test('extractDtbHardwareSummary parses synthetic FDT v17 binary and diffs accurately', () => {
  const dtbA = buildMinimalFdt('rk3326-evb-lp3-v12-linux', 1024);
  const dtbB = buildMinimalFdt('GR36S-MB V1.4-2025-07-30', 1024, 'status:blue');
  const sumA = extractDtbHardwareSummary(dtbA);
  const sumB = extractDtbHardwareSummary(dtbB);

  assert.equal(sumA.valid, true);
  assert.equal(sumA.model, 'rk3326-evb-lp3-v12-linux');
  assert.equal(sumA.memoryMiB, 1024);
  assert.equal(sumA.displayPanels.length, 1);

  assert.equal(sumB.valid, true);
  assert.equal(sumB.ledNodes.some((l) => l.label === 'status:blue'), true);

  const diff = compareDtbSummaries(sumA, sumB);
  const modelRow = diff.find((d) => d.label === 'DTB Model');
  const ramRow = diff.find((d) => d.label === 'Declared RAM');
  assert.equal(modelRow?.matches, false);
  assert.equal(ramRow?.matches, true);
});

test('extractDtbHardwareSummary parses real upstream GR36-MB V1.1 DTB if cached in /tmp', () => {
  if (!fs.existsSync('/tmp/gr36_v11.dtb')) {
    return;
  }
  const realBytes = fs.readFileSync('/tmp/gr36_v11.dtb');
  const sum = extractDtbHardwareSummary(new Uint8Array(realBytes));
  assert.equal(sum.valid, true);
  assert.equal(sum.model, 'GR36-MB V1.1-20250422');
  assert.ok(sum.cpuNodes.length >= 4);
  assert.ok(sum.gpuNodes.length >= 1);
  assert.ok(sum.inputDevices.some((i) => i.deviceName === 'GO-Super Gamepad'));
  assert.ok(sum.audioNodes.some((a) => a.compatible.includes('rockchip,rk817-codec')));
  assert.ok(sum.ledNodes.some((l) => l.label === 'green:joy'));
});
