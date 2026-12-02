/**
 * NOVA OS — Safe-By-Default Hardware LED Capability Policy (Phase 7)
 *
 * Strictly enforces the safety rule: NEVER invent GPIO numbers or expose
 * joystick RGB LED controls unless verified Linux /sys/class/leds nodes exist
 * on the physical R36 Ultra target board.
 */

export interface LedCapabilityReport {
  statusLedNodes: string[];
  joystickLedNodes: string[];
  joystickLedProfilesEnabled: boolean;
  reason: string;
}

export function evaluateLedCapabilities(detectedSysfsNodes: string[]): LedCapabilityReport {
  const clean = detectedSysfsNodes.map((n) => n.trim()).filter(Boolean);
  const joystickLedNodes = clean.filter((n) => /joy/i.test(n));
  const statusLedNodes = clean.filter((n) => !/joy/i.test(n));

  if (joystickLedNodes.length > 0) {
    return {
      statusLedNodes,
      joystickLedNodes,
      joystickLedProfilesEnabled: true,
      reason: `Verified sysfs joystick LED nodes present: ${joystickLedNodes.join(', ')}.`,
    };
  }

  return {
    statusLedNodes,
    joystickLedNodes: [],
    joystickLedProfilesEnabled: false,
    reason:
      'Joystick LED hardware/driver support is not established for R36 Ultra (confirmed unsupported in upstream Beta-Testing.md). Controls remain disabled to prevent unsafe GPIO exports.',
  };
}
