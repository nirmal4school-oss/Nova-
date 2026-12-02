import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_THEME_ID,
  NOVA_THEMES,
  getThemeById,
  isValidThemeId,
  resolveEffectiveTheme,
} from './themeEngine.ts';

test('themeEngine defines all 5 required visual personalities with NOVA Classic as default', () => {
  assert.equal(DEFAULT_THEME_ID, 'nova-classic');
  assert.equal(NOVA_THEMES.length, 5);
  const ids = NOVA_THEMES.map((t) => t.id);
  assert.deepEqual(ids, ['nova-classic', 'retro-neon', 'cartoon', 'pastel', 'minimal']);

  for (const theme of NOVA_THEMES) {
    assert.ok(theme.name.length > 0);
    assert.ok(theme.tokens.viewportBg.startsWith('#'));
    assert.ok(theme.tokens.textPrimary.startsWith('#'));
    assert.ok(theme.contrastRating.includes('WCAG'));
  }

  // Cartoon and Pastel must be intentionally distinct light/playful alternatives, not default
  const cartoon = getThemeById('cartoon');
  assert.equal(cartoon.tokens.isLight, true);
  assert.equal(cartoon.iconStyle, 'playful-badge');
  assert.ok(cartoon.tokens.cardRadiusPx >= 14);
  assert.equal(cartoon.tokens.borderWidthPx, 2);

  const pastel = getThemeById('pastel');
  assert.equal(pastel.tokens.isLight, true);
});

test('getThemeById safely falls back to NOVA Classic for unknown theme IDs', () => {
  assert.equal(isValidThemeId('cartoon'), true);
  assert.equal(isValidThemeId('unknown-theme'), false);
  assert.equal(getThemeById('invalid').id, 'nova-classic');
  assert.equal(getThemeById(null).id, 'nova-classic');
});

test('resolveEffectiveTheme honors reducedMotion and auto performance fallback on low FPS / software renderer', () => {
  const normalNeon = resolveEffectiveTheme('retro-neon', {
    reducedMotion: false,
    autoPerformanceFallback: true,
    measuredFps: 60,
    isSoftwareRenderer: false,
  });
  assert.equal(normalNeon.animationsDisabled, false);
  assert.equal(normalNeon.effectsDowngraded, false);
  assert.notEqual(normalNeon.theme.tokens.cardShadow, 'none');

  const reduced = resolveEffectiveTheme('cartoon', { reducedMotion: true });
  assert.equal(reduced.animationsDisabled, true);
  assert.equal(reduced.effectiveAnimationProfile, 'instant');

  const lowFps = resolveEffectiveTheme('retro-neon', {
    autoPerformanceFallback: true,
    measuredFps: 28,
  });
  assert.equal(lowFps.effectsDowngraded, true);
  assert.equal(lowFps.theme.tokens.cardShadow, 'none');
  assert.match(lowFps.reason ?? '', /28 FPS/);

  const swRenderer = resolveEffectiveTheme('retro-neon', {
    autoPerformanceFallback: true,
    isSoftwareRenderer: true,
  });
  assert.equal(swRenderer.effectsDowngraded, true);
  assert.equal(swRenderer.effectiveAnimationProfile, 'instant');
});
