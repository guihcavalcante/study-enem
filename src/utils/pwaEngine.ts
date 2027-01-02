export type InstallPlatform = 'ios' | 'android' | 'desktop';

export type InstallActionMode = 'hidden' | 'native-prompt' | 'ios-guide' | 'manual-guide';

export interface StandaloneEnv {
  matchMediaStandalone?: boolean;
  navigatorStandalone?: boolean;
}

export function detectIsStandalone(env: StandaloneEnv): boolean {
  return Boolean(env.matchMediaStandalone || env.navigatorStandalone);
}

export function detectInstallPlatform(userAgent: string, maxTouchPoints = 0): InstallPlatform {
  const ua = (userAgent || '').toLowerCase();
  const isClassicIOS = /iphone|ipad|ipod/.test(ua);
  // iPadOS 13+ reports Macintosh UA with multi-touch support
  const isIPadOS = /macintosh/.test(ua) && maxTouchPoints > 1;
  if (isClassicIOS || isIPadOS) return 'ios';
  if (/android/.test(ua)) return 'android';
  return 'desktop';
}

export function resolveInstallActionMode(params: {
  isInstalled: boolean;
  hasDeferredPrompt: boolean;
  platform: InstallPlatform;
  allowManualFallback?: boolean;
}): InstallActionMode {
  if (params.isInstalled) return 'hidden';
  if (params.hasDeferredPrompt) return 'native-prompt';
  if (params.platform === 'ios') return 'ios-guide';
  if (params.allowManualFallback) return 'manual-guide';
  return 'hidden';
}

export function shouldShowOfflineBanner(isOnline: boolean): boolean {
  return !isOnline;
}
