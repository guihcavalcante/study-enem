import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectInstallPlatform,
  detectIsStandalone,
  resolveInstallActionMode,
  shouldShowOfflineBanner,
} from './pwaEngine';

test('detectIsStandalone returns true for display-mode standalone or iOS navigator.standalone', () => {
  assert.equal(detectIsStandalone({ matchMediaStandalone: true, navigatorStandalone: false }), true);
  assert.equal(detectIsStandalone({ matchMediaStandalone: false, navigatorStandalone: true }), true);
  assert.equal(detectIsStandalone({ matchMediaStandalone: false, navigatorStandalone: false }), false);
});

test('detectInstallPlatform distinguishes iPhone/iPad, iPadOS desktop UA, Android, and desktop', () => {
  assert.equal(
    detectInstallPlatform('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15'),
    'ios'
  );
  assert.equal(
    detectInstallPlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15', 5),
    'ios'
  );
  assert.equal(
    detectInstallPlatform('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/120.0.0.0'),
    'android'
  );
  assert.equal(
    detectInstallPlatform('Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/124.0.0.0', 0),
    'desktop'
  );
});

test('resolveInstallActionMode hides in standalone, prioritizes native prompt, and falls back by platform', () => {
  assert.equal(
    resolveInstallActionMode({
      isInstalled: true,
      hasDeferredPrompt: true,
      platform: 'android',
      allowManualFallback: true,
    }),
    'hidden'
  );

  assert.equal(
    resolveInstallActionMode({
      isInstalled: false,
      hasDeferredPrompt: true,
      platform: 'android',
    }),
    'native-prompt'
  );

  assert.equal(
    resolveInstallActionMode({
      isInstalled: false,
      hasDeferredPrompt: false,
      platform: 'ios',
    }),
    'ios-guide'
  );

  assert.equal(
    resolveInstallActionMode({
      isInstalled: false,
      hasDeferredPrompt: false,
      platform: 'desktop',
      allowManualFallback: false,
    }),
    'hidden'
  );

  assert.equal(
    resolveInstallActionMode({
      isInstalled: false,
      hasDeferredPrompt: false,
      platform: 'desktop',
      allowManualFallback: true,
    }),
    'manual-guide'
  );
});

test('shouldShowOfflineBanner shows notice only when offline', () => {
  assert.equal(shouldShowOfflineBanner(true), false);
  assert.equal(shouldShowOfflineBanner(false), true);
});
