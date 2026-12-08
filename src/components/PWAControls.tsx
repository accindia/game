import React, { useState } from 'react';
import { Download, Smartphone, WifiOff, Share, X, Check, Bell, BellRing, Volume2, VolumeX } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { useBrowserNotifications } from '../hooks/useBrowserNotifications';

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { canInstall, isInstalled, isIOS, promptInstall } = usePWAInstall();
  const [showIosGuide, setShowIosGuide] = useState(false);

  if (isInstalled) return null;
  if (!canInstall && !isIOS) return null;

  const handleClick = async () => {
    if (canInstall) {
      await promptInstall();
    } else if (isIOS) {
      setShowIosGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`flex items-center gap-1 bg-gradient-to-b from-emerald-400 via-emerald-500 to-teal-600 hover:from-emerald-300 hover:to-teal-500 text-slate-950 font-black rounded-lg border border-emerald-200 shadow-xs active:translate-y-0.5 transition cursor-pointer shrink-0 select-none ${
          compact ? 'px-1.5 py-0.5 text-[9px]' : 'px-2.5 py-1 text-[10.5px]'
        }`}
        title="ACC Web App को मोबाइल/डेस्कटॉप पर इंस्टॉल करें"
      >
        <Download className={compact ? 'w-2.5 h-2.5' : 'w-3 h-3'} />
        <span className="whitespace-nowrap leading-none">ऐप इंस्टॉल</span>
      </button>

      {showIosGuide && (
        <div className="fixed inset-0 z-[180] bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white text-slate-900 rounded-2xl max-w-sm w-full p-5 shadow-2xl border border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-black text-sm">
                <Smartphone className="w-4 h-4 text-[#2874f0]" />
                <span>iPhone / iPad पर ACC ऐप इंस्टॉल करें</span>
              </div>
              <button
                type="button"
                onClick={() => setShowIosGuide(false)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Safari ब्राउज़र के नीचे{' '}
              <span className="inline-flex items-center gap-0.5 font-bold text-[#2874f0]">
                Share <Share className="w-3 h-3" />
              </span>{' '}
              बटन दबाएं और <strong>"Add to Home Screen"</strong> चुनें।
            </p>
            <button
              type="button"
              onClick={() => setShowIosGuide(false)}
              className="w-full py-2 bg-[#2874f0] text-white font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>समझ गया</span>
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-16 sm:bottom-20 left-1/2 -translate-x-1/2 z-[140] px-4 py-2 rounded-xl bg-amber-950/95 text-amber-100 border border-amber-400/50 shadow-xl text-xs font-bold flex items-center gap-2 backdrop-blur-md"
    >
      <WifiOff className="w-4 h-4 text-amber-300 shrink-0" />
      <span>आप अभी ऑफ़लाइन हैं — कैश्ड डेटा उपलब्ध है, नेटवर्क जुड़ते ही लाइव सिंक शुरू होगा।</span>
    </div>
  );
};

export const NotificationControlPill: React.FC<{
  compact?: boolean;
  isAuthenticated?: boolean;
  onRequireAuth?: () => void;
}> = ({ compact = false, isAuthenticated = true, onRequireAuth }) => {
  const { permission, notificationsEnabled, soundEnabled, toggleNotifications, toggleSound } =
    useBrowserNotifications();

  const handleNotifClick = () => {
    if (!isAuthenticated && onRequireAuth) {
      onRequireAuth();
      return;
    }
    toggleNotifications();
  };

  return (
    <div className="flex items-center gap-1 shrink-0">
      {(permission !== 'unsupported' || (!isAuthenticated && Boolean(onRequireAuth))) && (
        <button
          type="button"
          onClick={handleNotifClick}
          className={`flex items-center gap-1 rounded-md sm:rounded-lg font-black border active:translate-y-0.5 transition cursor-pointer select-none ${
            isAuthenticated && notificationsEnabled
              ? 'bg-emerald-500/90 hover:bg-emerald-500 text-white border-emerald-200'
              : 'bg-[#124299]/90 hover:bg-[#174fb5] text-blue-100 border-blue-300/40'
          } ${compact ? 'px-1.5 py-0.5 text-[9px]' : 'px-2 py-1 text-[10.5px]'}`}
          title={
            !isAuthenticated
              ? 'नोटिफिकेशन देखने के लिए रजिस्ट्रेशन / लॉगिन करें'
              : notificationsEnabled
              ? 'ब्राउज़र पुश नोटिफिकेशन चालू हैं (बंद करने के लिए क्लिक करें)'
              : 'नए चैट/पेआउट के लाइव ब्राउज़र पुश नोटिफिकेशन चालू करें'
          }
        >
          {isAuthenticated && notificationsEnabled ? (
            <BellRing className={compact ? 'w-2.5 h-2.5 text-yellow-200' : 'w-3 h-3 text-yellow-200'} />
          ) : (
            <Bell className={compact ? 'w-2.5 h-2.5 text-blue-200' : 'w-3 h-3 text-blue-200'} />
          )}
          {!compact && (
            <span className="whitespace-nowrap leading-none hidden lg:inline">
              {isAuthenticated && notificationsEnabled ? 'अलर्ट ON' : 'पुश अलर्ट'}
            </span>
          )}
        </button>
      )}

      <button
        type="button"
        onClick={toggleSound}
        className={`flex items-center justify-center rounded-md sm:rounded-lg border active:translate-y-0.5 transition cursor-pointer select-none ${
          soundEnabled
            ? 'bg-[#124299]/90 hover:bg-[#174fb5] text-amber-200 border-blue-300/40'
            : 'bg-slate-800/80 hover:bg-slate-800 text-slate-300 border-slate-400/40'
        } ${compact ? 'p-1' : 'p-1.5'}`}
        title={soundEnabled ? 'अलर्ट साउंड चालू है (म्यूट करने के लिए क्लिक करें)' : 'साउंड म्यूट है (चालू करने के लिए क्लिक करें)'}
        aria-label={soundEnabled ? 'अलर्ट साउंड म्यूट करें' : 'अलर्ट साउंड चालू करें'}
      >
        {soundEnabled ? (
          <Volume2 className={compact ? 'w-2.5 h-2.5' : 'w-3.5 h-3.5'} />
        ) : (
          <VolumeX className={compact ? 'w-2.5 h-2.5' : 'w-3.5 h-3.5'} />
        )}
      </button>
    </div>
  );
};
