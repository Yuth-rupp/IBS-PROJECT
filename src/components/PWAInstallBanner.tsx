import React, { useEffect, useState } from 'react';
import { Download, Share, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface PWAInstallBannerProps {
  dismissed: boolean;
  onDismiss: () => void;
}

export const PWAInstallBanner: React.FC<PWAInstallBannerProps> = ({
  dismissed,
  onDismiss,
}) => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      Boolean((window.navigator as unknown as { standalone?: boolean }).standalone);
    setIsStandalone(standalone);

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleInstalled = () => {
      setDeferredPrompt(null);
      setIsStandalone(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  if (dismissed || isStandalone) return null;

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setDeferredPrompt(null);
        onDismiss();
      }
    } catch {
      // Ignore canceled prompt
    }
  };

  return (
    <div className="ios-card px-3.5 py-2.5 flex items-center justify-between gap-2.5 border border-[#007AFF]/18 dark:border-[#0A84FF]/24 bg-white/90 dark:bg-[#1C1C1E]/90">
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="w-8 h-8 rounded-[10px] bg-[#007AFF]/12 dark:bg-[#0A84FF]/20 flex items-center justify-center shrink-0">
          {deferredPrompt ? (
            <Download className="w-4 h-4 text-[#007AFF] dark:text-[#0A84FF]" />
          ) : (
            <Share className="w-4 h-4 text-[#007AFF] dark:text-[#0A84FF]" />
          )}
        </div>
        <div className="min-w-0">
          <div className="text-[12.5px] font-bold text-black dark:text-white truncate">
            {deferredPrompt ? 'Install PyPath App' : 'Add PyPath to Home Screen'}
          </div>
          <p className="text-[11px] text-[#6E6E73] dark:text-[#98989D] leading-snug truncate">
            {deferredPrompt
              ? 'Full-screen study mode with instant launch'
              : 'Tap Safari Share → Add to Home Screen'}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {deferredPrompt && (
          <button
            type="button"
            onClick={handleInstallClick}
            className="px-2.5 py-1 rounded-full bg-[#007AFF] dark:bg-[#0A84FF] text-white text-[11.5px] font-semibold ios-press"
          >
            Install
          </button>
        )}
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss install tip"
          className="w-7 h-7 rounded-full flex items-center justify-center text-[#8E8E93] hover:bg-black/5 dark:hover:bg-white/10"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
