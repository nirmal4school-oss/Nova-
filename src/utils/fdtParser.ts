/**
 * Pure TypeScript Flattened Device Tree (FDT v17, magic 0xd00dfeed) binary parser.
 * Parses real Linux .dtb files without external binaries so engineers can inspect
 * and compare EmuELEC (rk3326-evb-lp3-v12-linux.dtb) vs ArkOS (rk3326-r36s-linux.dtb)
 * hardware trees safely in-browser or via CLI.
 */

const FDT_MAGIC = 0xd00dfeed;
const FDT_BEGIN_NODE = 0x00000001;
const FDT_END_NODE = 0x00000002;
const FDT_PROP = 0x00000003;
const FDT_NOP = 0x00000004;
const FDT_END = 0x00000009;

export interface FdtNode {
  name: string;
  path: string;
  properties: Record<string, Uint8Array>;
  children: FdtNode[];
}

export interface DtbHardwareSummary {
  valid: boolean;
  error?: string;
  fileSizeBytes: number;
  fdtVersion?: number;
  model: string | null;
  rootCompatible: string[];
  memoryMiB: number | null;
  memoryRegHex: string | null;
  cpuNodes: string[];
  displayPanels: { path: string; compatible: string[]; status: string }[];
  gpuNodes: { path: string; compatible: string[]; status: string }[];
  inputDevices: { path: string; compatible: string[]; deviceName: string | null; status: string }[];
  audioNodes: { path: string; compatible: string[]; status: string }[];
  pmicAndBattery: { path: string; compatible: string[]; hasOtgSwitchSupply: boolean; status: string }[];
  wifiUsbSdioNodes: { path: string; compatible: string[]; status: string }[];
  ledNodes: { path: string; label: string | null; compatible: string[]; status: string }[];
  totalNodes: number;
}

export interface DtbDiffItem {
  category: string;
  label: string;
  leftValue: string;
  rightValue: string;
  matches: boolean;
}

function align4(offset: number): number {
  return (offset + 3) & ~3;
}

function readCString(bytes: Uint8Array, offset: number): { value: string; nextOffset: number } {
  let end = offset;
  while (end < bytes.length && bytes[end] !== 0) {
    end++;
  }
  const value = new TextDecoder('utf-8').decode(bytes.subarray(offset, end));
  return { value, nextOffset: end + 1 };
}

export function decodeStringList(raw: Uint8Array | undefined): string[] {
  if (!raw || raw.length === 0) return [];
  const decoder = new TextDecoder('utf-8');
  const results: string[] = [];
  let start = 0;
  for (let i = 0; i < raw.length; i++) {
    if (raw[i] === 0) {
      if (i > start) {
        results.push(decoder.decode(raw.subarray(start, i)));
      }
      start = i + 1;
    }
  }
  if (start < raw.length) {
    results.push(decoder.decode(raw.subarray(start)));
  }
  return results;
}

export function decodeFirstString(raw: Uint8Array | undefined): string | null {
  const list = decodeStringList(raw);
  return list.length > 0 ? list[0] : null;
}

export function decodeUint32List(raw: Uint8Array | undefined): number[] {
  if (!raw || raw.length < 4) return [];
  const view = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
  const count = Math.floor(raw.length / 4);
  const out: number[] = [];
  for (let i = 0; i < count; i++) {
    out.push(view.getUint32(i * 4, false));
  }
  return out;
}

export function parseFdtBinary(bytes: Uint8Array): { root: FdtNode; version: number } {
  if (bytes.length < 40) {
    throw new Error(`DTB file too small (${bytes.length} bytes; minimum FDT header is 40 bytes).`);
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const magic = view.getUint32(0, false);
  if (magic !== FDT_MAGIC) {
    throw new Error(
      `Invalid FDT magic 0x${magic.toString(16).padStart(8, '0')} (expected 0xd00dfeed).`
    );
  }

  const totalSize = view.getUint32(4, false);
  const offDtStruct = view.getUint32(8, false);
  const offDtStrings = view.getUint32(12, false);
  const version = view.getUint32(20, false);
  const sizeDtStruct = view.getUint32(36, false);

  if (totalSize > bytes.length || offDtStruct + sizeDtStruct > bytes.length) {
    throw new Error('DTB header offsets exceed file buffer bounds.');
  }

  let cursor = offDtStruct;
  const structEnd = offDtStruct + sizeDtStruct;
  const stack: FdtNode[] = [];
  let root: FdtNode | null = null;

  while (cursor + 4 <= structEnd) {
    const token = view.getUint32(cursor, false);
    cursor += 4;

    if (token === FDT_NOP) {
      continue;
    }

    if (token === FDT_END) {
      break;
    }

    if (token === FDT_BEGIN_NODE) {
      const { value: name, nextOffset } = readCString(bytes, cursor);
      cursor = align4(nextOffset);
      const parent = stack[stack.length - 1];
      const path = !parent
        ? '/'
        : parent.path === '/'
          ? `/${name}`
          : `${parent.path}/${name}`;
      const node: FdtNode = {
        name,
        path,
        properties: {},
        children: [],
      };
      if (parent) {
        parent.children.push(node);
      } else {
        root = node;
      }
      stack.push(node);
      continue;
    }

    if (token === FDT_END_NODE) {
      stack.pop();
      continue;
    }

    if (token === FDT_PROP) {
      if (cursor + 8 > structEnd) {
        throw new Error('Truncated FDT_PROP header.');
      }
      const len = view.getUint32(cursor, false);
      const nameOff = view.getUint32(cursor + 4, false);
      cursor += 8;
      if (cursor + len > structEnd) {
        throw new Error('Truncated FDT_PROP payload.');
      }
      const { value: propName } = readCString(bytes, offDtStrings + nameOff);
      const propBytes = bytes.slice(cursor, cursor + len);
      cursor = align4(cursor + len);

      const current = stack[stack.length - 1];
      if (current) {
        current.properties[propName] = propBytes;
      }
      continue;
    }

    throw new Error(`Unexpected FDT token 0x${token.toString(16)} at offset ${cursor - 4}.`);
  }

  if (!root) {
    throw new Error('No root node found in DTB.');
  }

  return { root, version };
}

function getNodeStatus(node: FdtNode): string {
  return decodeFirstString(node.properties['status']) ?? 'okay';
}

function walkNodes(node: FdtNode, visitor: (n: FdtNode) => void): void {
  visitor(node);
  for (const child of node.children) {
    walkNodes(child, visitor);
  }
}

export function extractDtbHardwareSummary(bytes: Uint8Array): DtbHardwareSummary {
  try {
    const { root, version } = parseFdtBinary(bytes);

    const model = decodeFirstString(root.properties['model']);
    const rootCompatible = decodeStringList(root.properties['compatible']);
    const rootAddrCells = decodeUint32List(root.properties['#address-cells'])[0] ?? 2;
    const rootSizeCells = decodeUint32List(root.properties['#size-cells'])[0] ?? 2;

    let memoryMiB: number | null = null;
    let memoryRegHex: string | null = null;
    const cpuNodes: string[] = [];
    const displayPanels: DtbHardwareSummary['displayPanels'] = [];
    const gpuNodes: DtbHardwareSummary['gpuNodes'] = [];
    const inputDevices: DtbHardwareSummary['inputDevices'] = [];
    const audioNodes: DtbHardwareSummary['audioNodes'] = [];
    const pmicAndBattery: DtbHardwareSummary['pmicAndBattery'] = [];
    const wifiUsbSdioNodes: DtbHardwareSummary['wifiUsbSdioNodes'] = [];
    const ledNodes: DtbHardwareSummary['ledNodes'] = [];
    let totalNodes = 0;

    walkNodes(root, (node) => {
      totalNodes++;
      const nameLower = node.name.toLowerCase();
      const compat = decodeStringList(node.properties['compatible']);
      const compatJoined = compat.join(' ').toLowerCase();
      const status = getNodeStatus(node);

      if ((nameLower === 'memory' || nameLower.startsWith('memory@')) && node.properties['reg']) {
        const regWords = decodeUint32List(node.properties['reg']);
        memoryRegHex = regWords.map((w) => '0x' + w.toString(16).padStart(8, '0')).join(' ');
        const stride = rootAddrCells + rootSizeCells;
        if (regWords.length >= stride) {
          let sizeBytes = 0;
          if (rootSizeCells === 2) {
            const hi = regWords[rootAddrCells];
            const lo = regWords[rootAddrCells + 1];
            sizeBytes = hi * 0x100000000 + lo;
          } else {
            sizeBytes = regWords[rootAddrCells];
          }
          if (sizeBytes > 0) {
            memoryMiB = Math.round(sizeBytes / (1024 * 1024));
          }
        }
      }

      if (node.path.startsWith('/cpus/cpu@')) {
        cpuNodes.push(`${node.name}${compat[0] ? ` (${compat[0]})` : ''}`);
      }

      if (
        nameLower.startsWith('panel') ||
        compatJoined.includes('panel') ||
        compatJoined.includes('dsi') ||
        compatJoined.includes('display-subsystem')
      ) {
        displayPanels.push({ path: node.path, compatible: compat, status });
      }

      if (nameLower.startsWith('gpu@') || compatJoined.includes('mali')) {
        gpuNodes.push({ path: node.path, compatible: compat, status });
      }

      if (
        compatJoined.includes('joypad') ||
        compatJoined.includes('gpio-keys') ||
        compatJoined.includes('adc-keys') ||
        nameLower.includes('joypad')
      ) {
        const deviceName = decodeFirstString(node.properties['joypad-name']);
        inputDevices.push({ path: node.path, compatible: compat, deviceName, status });
      }

      if (
        compatJoined.includes('codec') ||
        compatJoined.includes('sound') ||
        nameLower.includes('sound') ||
        nameLower.includes('audio')
      ) {
        audioNodes.push({ path: node.path, compatible: compat, status });
      }

      if (
        compatJoined.includes('rk817') ||
        compatJoined.includes('charger') ||
        compatJoined.includes('battery') ||
        nameLower.includes('pmic')
      ) {
        pmicAndBattery.push({
          path: node.path,
          compatible: compat,
          hasOtgSwitchSupply: Boolean(node.properties['otg_switch-supply']),
          status,
        });
      }

      if (
        nameLower.startsWith('dwmmc@') ||
        nameLower.startsWith('usb@') ||
        nameLower.includes('wlan') ||
        nameLower.includes('wifi') ||
        nameLower.includes('wireless') ||
        compatJoined.includes('wlan') ||
        compatJoined.includes('bluetooth')
      ) {
        wifiUsbSdioNodes.push({ path: node.path, compatible: compat, status });
      }

      if (
        compatJoined.includes('gpio-leds') ||
        compatJoined.includes('pwm-leds') ||
        node.path.includes('/gpio-leds/') ||
        node.path.includes('/leds/')
      ) {
        ledNodes.push({
          path: node.path,
          label: decodeFirstString(node.properties['label']),
          compatible: compat,
          status,
        });
      }
    });

    return {
      valid: true,
      fileSizeBytes: bytes.length,
      fdtVersion: version,
      model,
      rootCompatible,
      memoryMiB,
      memoryRegHex,
      cpuNodes,
      displayPanels,
      gpuNodes,
      inputDevices,
      audioNodes,
      pmicAndBattery,
      wifiUsbSdioNodes,
      ledNodes,
      totalNodes,
    };
  } catch (err) {
    return {
      valid: false,
      error: err instanceof Error ? err.message : 'Failed to parse DTB binary.',
      fileSizeBytes: bytes.length,
      model: null,
      rootCompatible: [],
      memoryMiB: null,
      memoryRegHex: null,
      cpuNodes: [],
      displayPanels: [],
      gpuNodes: [],
      inputDevices: [],
      audioNodes: [],
      pmicAndBattery: [],
      wifiUsbSdioNodes: [],
      ledNodes: [],
      totalNodes: 0,
    };
  }
}

export function compareDtbSummaries(
  left: DtbHardwareSummary,
  right: DtbHardwareSummary
): DtbDiffItem[] {
  const fmtList = (arr: string[]) => (arr.length > 0 ? arr.join(', ') : 'None');
  const activePanels = (s: DtbHardwareSummary) =>
    fmtList(s.displayPanels.filter((p) => p.status === 'okay').map((p) => `${p.path} [${p.compatible[0] ?? 'n/a'}]`));
  const activeGpu = (s: DtbHardwareSummary) =>
    fmtList(s.gpuNodes.filter((g) => g.status === 'okay').map((g) => g.compatible[0] ?? g.path));
  const activeInput = (s: DtbHardwareSummary) =>
    fmtList(s.inputDevices.filter((i) => i.status === 'okay').map((i) => i.deviceName ?? i.compatible[0] ?? i.path));
  const activeAudio = (s: DtbHardwareSummary) =>
    fmtList(s.audioNodes.filter((a) => a.status === 'okay').map((a) => a.compatible[0] ?? a.path));
  const otgStatus = (s: DtbHardwareSummary) =>
    s.pmicAndBattery.some((p) => p.hasOtgSwitchSupply) ? 'otg_switch-supply present' : 'otg_switch-supply absent';
  const ledSummary = (s: DtbHardwareSummary) =>
    fmtList(s.ledNodes.filter((l) => l.label).map((l) => l.label as string));

  const rows: Omit<DtbDiffItem, 'matches'>[] = [
    { category: 'Board', label: 'DTB Model', leftValue: left.model ?? 'None', rightValue: right.model ?? 'None' },
    { category: 'Board', label: 'Root Compatible', leftValue: fmtList(left.rootCompatible), rightValue: fmtList(right.rootCompatible) },
    { category: 'CPU & RAM', label: 'Declared RAM', leftValue: left.memoryMiB ? `${left.memoryMiB} MiB` : 'Unspecified', rightValue: right.memoryMiB ? `${right.memoryMiB} MiB` : 'Unspecified' },
    { category: 'CPU & RAM', label: 'CPU Cores', leftValue: String(left.cpuNodes.length), rightValue: String(right.cpuNodes.length) },
    { category: 'Display', label: 'Active Panel / DSI', leftValue: activePanels(left), rightValue: activePanels(right) },
    { category: 'Graphics', label: 'Active GPU Binding', leftValue: activeGpu(left), rightValue: activeGpu(right) },
    { category: 'Controls', label: 'Input Devices', leftValue: activeInput(left), rightValue: activeInput(right) },
    { category: 'Audio', label: 'Active Audio Nodes', leftValue: activeAudio(left), rightValue: activeAudio(right) },
    { category: 'Power / OTG', label: 'RK817 OTG Supply', leftValue: otgStatus(left), rightValue: otgStatus(right) },
    { category: 'LEDs', label: 'LED Labels', leftValue: ledSummary(left), rightValue: ledSummary(right) },
  ];

  return rows.map((r) => ({ ...r, matches: r.leftValue === r.rightValue }));
}
