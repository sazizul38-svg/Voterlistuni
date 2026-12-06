import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineBanner: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 right-4 sm:right-auto sm:max-w-sm z-40 flex items-center gap-2.5 rounded-xl bg-amber-900 text-amber-50 px-3.5 py-2.5 text-xs font-medium shadow-lg border border-amber-700"
    >
      <WifiOff className="w-4 h-4 shrink-0 text-amber-200" aria-hidden="true" />
      <span>অফলাইন মোড — সংরক্ষিত ডাটা থেকে অনুসন্ধান চলছে</span>
    </div>
  );
};
