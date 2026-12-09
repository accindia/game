import { useState, useEffect, useCallback } from 'react';
import { SoundFX } from '../utils/soundFx';
import { showToast } from '../utils/appFeedback';

const PUSH_PREF_KEY = 'acc_push_notif_enabled_v1';
const SOUND_PREF_KEY = 'acc_notif_sound_enabled_v1';

export type BrowserNotifPermission = NotificationPermission | 'unsupported';

function getInitialPermission(): BrowserNotifPermission {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

function readBoolPref(key: string, defaultVal: boolean): boolean {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return defaultVal;
    return raw === '1';
  } catch {
    return defaultVal;
  }
}

export async function dispatchBrowserNotification(
  title: string,
  body: string,
  tag: string = 'acc-live-alert'
): Promise<void> {
  const pushEnabled = readBoolPref(PUSH_PREF_KEY, true);
  const soundEnabled = readBoolPref(SOUND_PREF_KEY, true);

  if (soundEnabled) {
    try {
      SoundFX.tap();
    } catch {
      // ignore audio lock
    }
  }

  if (typeof window === 'undefined' || !('Notification' in window) || !pushEnabled) {
    return;
  }
  if (Notification.permission !== 'granted') {
    return;
  }

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, {
          body,
          icon: './pwa-192x192.png',
          badge: './pwa-192x192.png',
          tag,
        });
        return;
      }
    }
    new Notification(title, {
      body,
      icon: './pwa-192x192.png',
      tag,
    });
  } catch {
    // ignore browser-specific notification restrictions
  }
}

export function useBrowserNotifications() {
  const [permission, setPermission] = useState<BrowserNotifPermission>(getInitialPermission);
  const [notificationsEnabled, setNotificationsEnabled] = useState<boolean>(() =>
    readBoolPref(PUSH_PREF_KEY, false)
  );
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => readBoolPref(SOUND_PREF_KEY, true));

  useEffect(() => {
    setPermission(getInitialPermission());
  }, []);

  const toggleNotifications = useCallback(async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      showToast('आपका ब्राउज़र डेस्कटॉप/ब्राउज़र पुश नोटिफिकेशन सपोर्ट नहीं करता।', 'warning');
      return;
    }

    if (notificationsEnabled && Notification.permission === 'granted') {
      localStorage.setItem(PUSH_PREF_KEY, '0');
      setNotificationsEnabled(false);
      showToast('ब्राउज़र पुश अलर्ट बंद किए गए।', 'info');
      return;
    }

    try {
      const result =
        Notification.permission === 'granted'
          ? 'granted'
          : await Notification.requestPermission();
      setPermission(result);
      if (result === 'granted') {
        localStorage.setItem(PUSH_PREF_KEY, '1');
        setNotificationsEnabled(true);
        showToast('🔔 लाइव पुश नोटिफिकेशन चालू हो गए हैं!', 'success');
        await dispatchBrowserNotification(
          'Achievers Club Community',
          'लाइव चैट, पेआउट व एडमिन अलर्ट अब सक्रिय हैं!',
          'acc-welcome-notif'
        );
      } else {
        localStorage.setItem(PUSH_PREF_KEY, '0');
        setNotificationsEnabled(false);
        showToast('ब्राउज़र सेटिंग्स में नोटिफिकेशन अनुमति अस्वीकृत है।', 'warning');
      }
    } catch {
      showToast('नोटिफिकेशन अनुमति प्राप्त करने में समस्या आई।', 'warning');
    }
  }, [notificationsEnabled]);

  const toggleSound = useCallback(() => {
    const next = !soundEnabled;
    localStorage.setItem(SOUND_PREF_KEY, next ? '1' : '0');
    setSoundEnabled(next);
    if (next) {
      SoundFX.tap();
      showToast('🔊 अलर्ट साउंड चालू किया गया।', 'success');
    } else {
      showToast('🔇 अलर्ट साउंड म्यूट किया गया।', 'info');
    }
  }, [soundEnabled]);

  return {
    permission,
    notificationsEnabled: permission === 'granted' && notificationsEnabled,
    soundEnabled,
    toggleNotifications,
    toggleSound,
  };
}
