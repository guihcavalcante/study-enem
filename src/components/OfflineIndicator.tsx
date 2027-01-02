import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { shouldShowOfflineBanner } from '../utils/pwaEngine';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (!shouldShowOfflineBanner(isOnline)) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="offline-indicator"
      className="fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-xl border border-amber-300/80 bg-amber-50/95 px-3.5 py-2 text-xs font-medium text-amber-950 shadow-lg backdrop-blur-md dark:border-amber-500/40 dark:bg-[#1A1610]/95 dark:text-amber-200"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
      <span>Modo offline — usando dados salvos no dispositivo.</span>
    </div>
  );
}
