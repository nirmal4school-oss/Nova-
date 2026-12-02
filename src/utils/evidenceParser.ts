export type BoardClassification =
  | 'exact-target'
  | 'mismatch-r36-ultra-x'
  | 'mismatch-older-gr36'
  | 'mismatch-other-board'
  | 'unverified';

export type GateStatus = 'verified' | 'warning' | 'missing';

export interface GateCheckItem {
  id: string;
  label: string;
  status: GateStatus;
  detail: string;
  requiredForPhase2: boolean;
}

export interface ParsedHardwareEvidence {
  boardString: string | null;
  boardClassification: BoardClassification;
  boardNotes: string;
  kernelRelease: string | null;
  architecture: string | null;
  ramMiB: number | null;
  ramWarning: string | null;
  displayMode: string | null;
  gpuDriver: string | null;
  wifiDetected: string | null;
  audioCodec: string | null;
  inputDevice: string | null;
  ledNodes: string[];
  joystickLedSupported: boolean | null;
  rootFsType: string | null;
  emmcDetected: boolean;
  gateChecks: GateCheckItem[];
  verifiedCount: number;
  totalRequiredCount: number;
  readyForPhase2: boolean;
}

export interface ManualArtifactConfirmations {
  hasStockDtbArchive: boolean;
  hasSilkscreenCheck: boolean;
  hasSeparateTestSdCard: boolean;
  hasLinuxBuildHost: boolean;
}

const KNOWN_USB_WIFI: Record<string, string> = {
  '0bda:f179': 'Realtek RTL8188FTV (USB 0bda:f179)',
  '0bda:8179': 'Realtek RTL8188EU (USB 0bda:8179)',
  '0bda:c811': 'Realtek RTL8811CU / RTL8821CU (USB 0bda:c811)',
  '0bda:b720': 'Realtek RTL8723BU (USB 0bda:b720)',
  'a69c:88dc': 'AICsemi AIC8800 (USB a69c:88dc)',
  '148f:7601': 'MediaTek MT7601U (USB 148f:7601)',
};

export function classifyBoardString(raw: string | null): {
  classification: BoardClassification;
  notes: string;
} {
  if (!raw || !raw.trim()) {
    return {
      classification: 'unverified',
      notes: 'No Hardware or device-tree model string found in probe output.',
    };
  }

  const normalized = raw.trim().toLowerCase();

  if (normalized.includes('ultra x') || normalized.includes('ultra-x') || normalized.includes('r36ux')) {
    return {
      classification: 'mismatch-r36-ultra-x',
      notes: 'Detected R36 Ultra X identifier. Do NOT apply R36 Ultra (GR36S-MB V1.4) DTBs or boot images to R36 Ultra X hardware.',
    };
  }

  if (normalized.includes('gr36s-mb') && normalized.includes('v1.4')) {
    return {
      classification: 'exact-target',
      notes: 'Matches target candidate GR36S-MB V1.4 R36 Ultra motherboard.',
    };
  }

  if (normalized.includes('gr36-mb') && normalized.includes('v1.1')) {
    return {
      classification: 'mismatch-older-gr36',
      notes: 'Detected GR36-MB V1.1 (present in git main), not GR36S-MB V1.4-2025-07-30. Verify PCB revision before sharing DTBs.',
    };
  }

  return {
    classification: 'mismatch-other-board',
    notes: `Board string "${raw.trim()}" does not match GR36S-MB V1.4-2025-07-30. Confirm silkscreen and stock DTB before continuing.`,
  };
}

export function parseHardwareProbe(
  rawText: string,
  artifacts: ManualArtifactConfirmations = {
    hasStockDtbArchive: false,
    hasSilkscreenCheck: false,
    hasSeparateTestSdCard: false,
    hasLinuxBuildHost: false,
  }
): ParsedHardwareEvidence {
  const text = rawText || '';

  // 1. Board identity
  let boardString: string | null = null;
  const hwMatch = text.match(/^\s*Hardware\s*:\s*(.+)$/im);
  const dtModelMatch = text.match(/---\s*\/proc\/device-tree\/model\s*---\s*\n([^\n\r]+)/i);
  const genericModelMatch = text.match(/^\s*Model\s*:\s*(.+)$/im);

  if (hwMatch?.[1]?.trim()) {
    boardString = hwMatch[1].trim();
  } else if (dtModelMatch?.[1]?.trim()) {
    boardString = dtModelMatch[1].trim();
  } else if (genericModelMatch?.[1]?.trim()) {
    boardString = genericModelMatch[1].trim();
  }

  const { classification: boardClassification, notes: boardNotes } = classifyBoardString(boardString);

  // 2. Kernel & architecture
  let kernelRelease: string | null = null;
  let architecture: string | null = null;
  const unameMatch = text.match(/Linux\s+\S+\s+(\d+\.\d+\.\d+[^\s]*)\s+.*?\b(aarch64|armv7l|armv8l|x86_64)\b/i);
  if (unameMatch) {
    kernelRelease = unameMatch[1];
    architecture = unameMatch[2];
  } else {
    const bareKernel = text.match(/Linux version (\d+\.\d+\.\d+[^\s]*)/i);
    if (bareKernel) kernelRelease = bareKernel[1];
  }

  // 3. RAM
  let ramMiB: number | null = null;
  let ramWarning: string | null = null;
  const memMatch = text.match(/MemTotal:\s*(\d+)\s*kB/i);
  if (memMatch) {
    ramMiB = Math.round(Number(memMatch[1]) / 1024);
    if (ramMiB < 768) {
      ramWarning = `Only ${ramMiB} MiB detected (possible 512 MB board or truncated DTB memory@0 node).`;
    }
  }

  // 4. Display mode
  let displayMode: string | null = null;
  const resMatch = text.match(/\b(720x720|640x480|854x480|1280x720|480x320)(?:p\d+|@\d+)?\b/i);
  if (resMatch) {
    displayMode = resMatch[1].toLowerCase();
  }

  // 5. GPU driver stack
  let gpuDriver: string | null = null;
  if (/libmali/i.test(text)) {
    gpuDriver = 'Vendor libmali (RK3326 BSP GLES/EGL)';
  } else if (/panfrost/i.test(text)) {
    gpuDriver = 'Mesa Panfrost (open-source Mali DRM/KMS)';
  } else if (/mali[-_ ]?(midgard|bifrost|g31|kbase)/i.test(text)) {
    gpuDriver = 'Mali kernel module detected (userspace EGL/GLES still needs verification)';
  }

  // 6. Wi-Fi detection
  let wifiDetected: string | null = null;
  const usbIdMatches = [...text.matchAll(/\bID\s+([0-9a-f]{4}:[0-9a-f]{4})\b/gi)];
  for (const m of usbIdMatches) {
    const id = m[1].toLowerCase();
    if (KNOWN_USB_WIFI[id]) {
      wifiDetected = KNOWN_USB_WIFI[id];
      break;
    }
  }
  if (!wifiDetected) {
    const modMatch = text.match(/\b(8188fu|8188eu|8723ds|8821cu|8821cs|aic8800\w*|rtl8\w+|esp8089|brcmfmac)\b/i);
    if (modMatch) {
      wifiDetected = `Kernel module / driver: ${modMatch[1]}`;
    }
  }

  // 7. Audio codec
  let audioCodec: string | null = null;
  if (/rk817/i.test(text) && /(sound|codec|card\s+\d|aplay)/i.test(text)) {
    audioCodec = 'Rockchip RK817 ALSA codec';
  } else {
    const cardMatch = text.match(/card\s+\d+:\s*([^\n\r]+)/i);
    if (cardMatch) audioCodec = cardMatch[1].trim();
  }

  // 8. Input device
  let inputDevice: string | null = null;
  const inputNameMatch = text.match(/N:\s*Name="([^"]*(?:Gamepad|Joypad|odroidgo|r36)[^"]*)"/i);
  if (inputNameMatch) {
    inputDevice = inputNameMatch[1].trim();
  } else if (/GO-Super Gamepad/i.test(text)) {
    inputDevice = 'GO-Super Gamepad';
  } else if (/odroidgo3-joypad/i.test(text)) {
    inputDevice = 'odroidgo3-joypad';
  }

  // 9. LED sysfs nodes
  const ledSet = new Set<string>();
  for (const m of text.matchAll(/LED\s+([^\s]+?):\s+brightness=/g)) {
    ledSet.add(m[1]);
  }
  for (const m of text.matchAll(/\/sys\/class\/leds\/([a-zA-Z0-9:_-]+)/g)) {
    ledSet.add(m[1]);
  }
  for (const m of text.matchAll(/\b((?:red|green|blue|amber|joy|status|charge)[:_-][a-zA-Z0-9:_-]+)\b/gi)) {
    if (text.toLowerCase().includes('leds')) {
      ledSet.add(m[1]);
    }
  }
  const ledNodes = Array.from(ledSet);
  const joystickLedSupported =
    ledNodes.length === 0
      ? null
      : ledNodes.some((n) => /joy/i.test(n));

  // 10. Storage & eMMC safety check
  let rootFsType: string | null = null;
  const fsMatch = text.match(/(?:LABEL=ROOTFS|mmcblk\dp2)\s+.*?\b(btrfs|ext4|f2fs|xfs)\b/i);
  if (fsMatch) {
    rootFsType = fsMatch[1].toLowerCase();
  }
  const emmcDetected = /mmcblk\dboot[01]/i.test(text);

  // Build Phase 1 -> Phase 2 Gate Checklist
  const gateChecks: GateCheckItem[] = [
    {
      id: 'board-id',
      label: 'Board & SoC Identity',
      status:
        boardClassification === 'exact-target'
          ? 'verified'
          : boardClassification === 'unverified'
            ? 'missing'
            : 'warning',
      detail: boardString ? `${boardString} — ${boardNotes}` : boardNotes,
      requiredForPhase2: true,
    },
    {
      id: 'stock-dtb',
      label: 'Stock / Beta V1.4 DTB & boot.ini Archive',
      status: artifacts.hasStockDtbArchive ? 'verified' : 'missing',
      detail: artifacts.hasStockDtbArchive
        ? 'Original microSD DTBs and boot.ini backed up and ready for inspection.'
        : 'Required: GR36S-MB V1.4-2025-07-30 DTBs are not committed to dArkOSRE-R36 main git branch.',
      requiredForPhase2: true,
    },
    {
      id: 'memory-display',
      label: 'RAM & 720x720 Display Confirmation',
      status:
        ramMiB !== null && displayMode !== null
          ? ramWarning
            ? 'warning'
            : 'verified'
          : 'missing',
      detail:
        ramMiB !== null || displayMode !== null
          ? `RAM: ${ramMiB !== null ? `${ramMiB} MiB` : 'unverified'} · Display: ${displayMode ?? 'unverified'}${ramWarning ? ` (${ramWarning})` : ''}`
          : 'Need /proc/meminfo MemTotal and /sys/class/drm/*/modes output.',
      requiredForPhase2: true,
    },
    {
      id: 'kernel-gpu',
      label: 'Kernel Version & GPU Driver Stack',
      status: kernelRelease && gpuDriver ? 'verified' : kernelRelease || gpuDriver ? 'warning' : 'missing',
      detail:
        kernelRelease || gpuDriver
          ? `Kernel: ${kernelRelease ?? 'unknown'} (${architecture ?? 'arch unknown'}) · GPU: ${gpuDriver ?? 'userspace lib unverified'}`
          : 'Need uname -a and libmali/Panfrost library inventory before picking NOVA UI renderer.',
      requiredForPhase2: true,
    },
    {
      id: 'wifi-chipset',
      label: 'Wi-Fi Chipset & Driver Binding',
      status: wifiDetected ? 'verified' : 'missing',
      detail: wifiDetected
        ? wifiDetected
        : 'Need lsusb / SDIO uevent / lsmod to verify built-in Wi-Fi chipset.',
      requiredForPhase2: true,
    },
    {
      id: 'audio-input',
      label: 'Audio Codec & Controller Mapping',
      status: audioCodec && inputDevice ? 'verified' : audioCodec || inputDevice ? 'warning' : 'missing',
      detail:
        audioCodec || inputDevice
          ? `Audio: ${audioCodec ?? 'unverified'} · Input: ${inputDevice ?? 'unverified'}`
          : 'Need aplay -l and /proc/bus/input/devices output.',
      requiredForPhase2: true,
    },
    {
      id: 'led-hardware',
      label: 'LED Sysfs Inventory (Optional / Safe-Off Default)',
      status: ledNodes.length > 0 ? 'verified' : 'warning',
      detail:
        ledNodes.length > 0
          ? `Found sysfs LEDs: ${ledNodes.join(', ')}. Joystick RGB: ${joystickLedSupported ? 'present in sysfs' : 'not detected (keep disabled)'}.`
          : 'No LED sysfs nodes verified yet; NOVA OS will keep joystick LED profiles disabled by default.',
      requiredForPhase2: false,
    },
    {
      id: 'safety-prereqs',
      label: 'Safety & x86_64 Linux Build Host Readiness',
      status:
        artifacts.hasSilkscreenCheck && artifacts.hasSeparateTestSdCard && artifacts.hasLinuxBuildHost
          ? 'verified'
          : 'missing',
      detail:
        artifacts.hasSilkscreenCheck && artifacts.hasSeparateTestSdCard && artifacts.hasLinuxBuildHost
          ? 'PCB silkscreen confirmed, separate test microSD reserved, and x86_64 Linux host confirmed.'
          : 'Confirm PCB silkscreen, separate test microSD card (never overwrite stock card), and x86_64 Linux build host.',
      requiredForPhase2: true,
    },
  ];

  const requiredGates = gateChecks.filter((g) => g.requiredForPhase2);
  const verifiedCount = requiredGates.filter((g) => g.status === 'verified').length;
  const readyForPhase2 = verifiedCount === requiredGates.length;

  return {
    boardString,
    boardClassification,
    boardNotes,
    kernelRelease,
    architecture,
    ramMiB,
    ramWarning,
    displayMode,
    gpuDriver,
    wifiDetected,
    audioCodec,
    inputDevice,
    ledNodes,
    joystickLedSupported,
    rootFsType,
    emmcDetected,
    gateChecks,
    verifiedCount,
    totalRequiredCount: requiredGates.length,
    readyForPhase2,
  };
}
