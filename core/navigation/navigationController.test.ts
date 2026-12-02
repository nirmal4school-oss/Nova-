import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialNavigationState,
  reduceNavigation,
} from './navigationController.ts';

test('navigation restores per-environment focus and supports Back and Home shortcuts', () => {
  let state = createInitialNavigationState('arcade');
  state = reduceNavigation(state, { type: 'SET_FOCUS', env: 'arcade', focusId: 'gba_metroid' });
  state = reduceNavigation(state, { type: 'SWITCH_ENV', target: 'music' });
  state = reduceNavigation(state, { type: 'SET_FOCUS', env: 'music', focusId: 'track_2' });
  state = reduceNavigation(state, { type: 'SWITCH_ENV', target: 'desktop' });

  assert.equal(state.activeEnv, 'desktop');
  assert.equal(state.focusByEnv.arcade, 'gba_metroid');
  assert.equal(state.focusByEnv.music, 'track_2');

  // Back returns to music with focus intact
  state = reduceNavigation(state, { type: 'BACK' });
  assert.equal(state.activeEnv, 'music');
  assert.equal(state.focusByEnv.music, 'track_2');

  // Home returns to arcade with focus intact
  state = reduceNavigation(state, { type: 'HOME' });
  assert.equal(state.activeEnv, 'arcade');
  assert.equal(state.focusByEnv.arcade, 'gba_metroid');
});

test('gameplay input lock prevents UI input conflicts until EXIT_GAMEPLAY', () => {
  let state = createInitialNavigationState('arcade');
  state = reduceNavigation(state, { type: 'TOGGLE_QUICK_MENU' });
  assert.equal(state.quickMenuOpen, true);

  state = reduceNavigation(state, { type: 'ENTER_GAMEPLAY', emulatorLabel: 'retroarch-mgba' });
  assert.equal(state.gameplayInputLocked, true);
  assert.equal(state.quickMenuOpen, false);

  // Ignored while emulator owns input device
  state = reduceNavigation(state, { type: 'SWITCH_ENV', target: 'desktop' });
  state = reduceNavigation(state, { type: 'TOGGLE_QUICK_MENU' });
  assert.equal(state.activeEnv, 'arcade');
  assert.equal(state.quickMenuOpen, false);

  // Clean return to Arcade when emulator exits
  state = reduceNavigation(state, { type: 'EXIT_GAMEPLAY' });
  assert.equal(state.gameplayInputLocked, false);
  assert.equal(state.activeEmulatorLabel, null);
  assert.equal(state.activeEnv, 'arcade');
});
