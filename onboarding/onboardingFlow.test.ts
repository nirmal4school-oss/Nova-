import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceOnboarding,
  createOnboardingState,
  previousOnboarding,
  skipWifiAndAdvance,
} from './onboardingFlow';
import { evaluateLedCapabilities } from '../core/led/ledPolicy';

test('createOnboardingState hides LED test step when joystick LED hardware is not verified', () => {
  const led = evaluateLedCapabilities(['status:blue']);
  assert.equal(led.joystickLedProfilesEnabled, false);

  const state = createOnboardingState({ ledHardwareVerified: led.joystickLedProfilesEnabled });
  assert.equal(state.steps.some((s) => s.id === 'led-test'), false);
});

test('onboarding can complete 100% offline by skipping Wi-Fi', () => {
  let state = createOnboardingState({ ledHardwareVerified: false });
  state = advanceOnboarding(state); // language
  state = advanceOnboarding(state); // wifi
  assert.equal(state.steps[state.currentIndex].id, 'wifi');

  state = skipWifiAndAdvance(state);
  assert.equal(state.wifiSkipped, true);
  assert.equal(state.steps[state.currentIndex].id, 'datetime');

  state = previousOnboarding(state);
  assert.equal(state.steps[state.currentIndex].id, 'wifi');

  for (let i = 0; i < 20; i++) {
    state = advanceOnboarding(state);
  }
  assert.equal(state.completed, true);
  assert.equal(state.steps[state.currentIndex].id, 'complete');
});
