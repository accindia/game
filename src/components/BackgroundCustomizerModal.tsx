import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Sparkles, Image as ImageIcon, RotateCcw, Check, Upload, Link2, Palette } from 'lucide-react';
import { Member, ScreenBackgroundConfig, ScreenKey } from '../types';
import {
  LIVE_BG_PRESETS,
  NATURAL_BG_PRESETS,
  SCREEN_DEFAULT_BACKGROUNDS,
  SCREEN_LABELS_HI,
  resolveScreenBackground,
} from './ScreenBackgroundLayer';
import { compressImage } from '../utils/imageCompressor';
import { StorageService } from '../services/storage';
import { FirestoreService } from '../services/firestore';
import { showToast } from '../utils/appFeedback';

interface BackgroundCustomizerModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeScreen: ScreenKey;
  currentUser: Member;
  onUpdateUser: (updated: Member) => void;
}

export const BackgroundCustomizerModal: React.FC<BackgroundCustomizerModalProps> = ({
  isOpen,
  onClose,
  activeScreen,
  currentUser,
  onUpdateUser,
}) => {
  const [selectedScreen, setSelectedScreen] = useState<ScreenKey>(activeScreen);
  const [urlInput, setUrlInput] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setSelectedScreen(activeScreen);
  }, [activeScreen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const currentBg = resolveScreenBackground(selectedScreen, currentUser);

  const persistBackground = async (nextConfig: ScreenBackgroundConfig | null) => {
    setIsSaving(true);
    try {
      const existingPrefs = currentUser.uiPreferences || {};
      const nextScreens = { ...(existingPrefs.screenBackgrounds || {}) };
      if (nextConfig === null) {
        delete nextScreens[selectedScreen];
      } else {
        nextScreens[selectedScreen] = nextConfig;
      }

      const nextUiPrefs = {
        ...existingPrefs,
        screenBackgrounds: nextScreens,
        updatedAt: new Date().toISOString(),
      };

      const updated = StorageService.updateMember(currentUser.accId, {
        uiPreferences: nextUiPrefs,
      });
      await FirestoreService.updateMember(currentUser.accId, {
        uiPreferences: nextUiPrefs,
      }).catch(() => {});

      const finalMember = updated || { ...currentUser, uiPreferences: nextUiPrefs };
      StorageService.setCurrentUser(finalMember);
      onUpdateUser(finalMember);
      showToast('✓ बैकग्राउंड थीम सेव हो गई — सभी डिवाइस पर दिखेगी!', 'success');
    } catch {
      showToast('बैकग्राउंड सेव करने में त्रुटि हुई।', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleUploadImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImage(file, 960, 540, 0.72);
      await persistBackground({
        mode: 'custom_image',
        value: compressed,
        overlayOpacity: 0.52,
      });
    } catch {
      showToast('इमेज प्रोसेस नहीं हो सकी। कृपया छोटी फोटो चुनें।', 'error');
    }
  };

  const handleApplyUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = urlInput.trim();
    if (!clean.startsWith('https://')) {
      showToast('सुरक्षा के लिए केवल valid HTTPS इमेज URL डालें।', 'warning');
      return;
    }
    await persistBackground({
      mode: 'custom_url',
      value: clean,
      overlayOpacity: 0.52,
    });
    setUrlInput('');
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[1300] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[88dvh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-slate-900 text-white px-4 py-3 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <Palette className="w-5 h-5 text-amber-400" />
            <div>
              <h3 className="text-sm font-black">हर स्क्रीन का लाइव व नेचुरल बैकग्राउंड कस्टमाइज़ करें</h3>
              <p className="text-[10.5px] text-slate-300">
                यहाँ से किया बदलाव किसी भी नए डिवाइस में लॉगिन करने पर हूबहू वही दिखेगा ✓
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-4 text-xs">
          {/* Screen Selector */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200">
            <label className="font-bold text-slate-800 shrink-0">किस स्क्रीन का बैकग्राउंड बदलें:</label>
            <div className="flex items-center gap-2 flex-1 sm:max-w-xs">
              <select
                value={selectedScreen}
                onChange={(e) => setSelectedScreen(e.target.value as ScreenKey)}
                className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-bold text-slate-900"
              >
                {(Object.keys(SCREEN_LABELS_HI) as ScreenKey[]).map((key) => (
                  <option key={key} value={key}>
                    {SCREEN_LABELS_HI[key]}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => persistBackground(null)}
                className="px-2.5 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-lg font-bold flex items-center gap-1 shrink-0 cursor-pointer"
                title={`डिफ़ॉल्ट (${SCREEN_DEFAULT_BACKGROUNDS[selectedScreen]}) पर रीसेट करें`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>रीसेट</span>
              </button>
            </div>
          </div>

          {/* Live Animated Backgrounds */}
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 font-black text-indigo-950">
              <Sparkles className="w-4 h-4 text-indigo-600" />
              <span>लाइव एनिमेटेड बैकग्राउंड (Live Motion Themes)</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {LIVE_BG_PRESETS.map((bg) => {
                const isSelected = currentBg.mode === 'live' && currentBg.value === bg.id;
                return (
                  <button
                    key={bg.id}
                    type="button"
                    disabled={isSaving}
                    onClick={() => persistBackground({ mode: 'live', value: bg.id, overlayOpacity: 0.45 })}
                    className={`relative rounded-xl p-2.5 text-left border-2 transition cursor-pointer overflow-hidden text-white min-h-[58px] flex flex-col justify-between ${
                      isSelected ? 'border-amber-400 ring-2 ring-amber-300' : 'border-slate-200 hover:border-indigo-400'
                    }`}
                    style={bg.previewStyle}
                  >
                    <span className="font-bold text-[11px] leading-tight drop-shadow">{bg.label}</span>
                    {isSelected && (
                      <span className="inline-flex items-center gap-0.5 text-[9.5px] bg-amber-400 text-slate-950 font-black px-1.5 py-0.5 rounded w-fit mt-1">
                        <Check className="w-2.5 h-2.5" /> सक्रिय
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Natural Static Presets */}
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 font-black text-emerald-950">
              <ImageIcon className="w-4 h-4 text-emerald-600" />
              <span>नेचुरल & क्लीन बैकग्राउंड (Natural Scenic Presets)</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {NATURAL_BG_PRESETS.map((bg) => {
                const isSelected = currentBg.mode === 'preset' && currentBg.value === bg.id;
                return (
                  <button
                    key={bg.id}
                    type="button"
                    disabled={isSaving}
                    onClick={() => persistBackground({ mode: 'preset', value: bg.id, overlayOpacity: 0.42 })}
                    className={`relative rounded-xl p-2.5 text-left border-2 transition cursor-pointer min-h-[54px] flex flex-col justify-between ${
                      bg.isDark ? 'text-white' : 'text-slate-900'
                    } ${isSelected ? 'border-amber-500 ring-2 ring-amber-300' : 'border-slate-200 hover:border-emerald-400'}`}
                    style={bg.previewStyle}
                  >
                    <span className="font-bold text-[11px] leading-tight">{bg.label}</span>
                    {isSelected && (
                      <span className="inline-flex items-center gap-0.5 text-[9.5px] bg-amber-400 text-slate-950 font-black px-1.5 py-0.5 rounded w-fit mt-1">
                        <Check className="w-2.5 h-2.5" /> सक्रिय
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom Upload / HTTPS URL */}
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2.5">
            <span className="font-black text-slate-900 block">अपना खुद का फोटो या वॉलपेपर लगाएं (Custom Photo)</span>
            <div className="flex flex-col sm:flex-row gap-2">
              <label className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-[#2874f0] hover:bg-[#1258c7] text-white font-bold rounded-lg cursor-pointer shrink-0 transition">
                <Upload className="w-3.5 h-3.5" />
                <span>गैलरी से फोटो अपलोड करें</span>
                <input type="file" accept="image/*" onChange={handleUploadImage} className="hidden" />
              </label>

              <form onSubmit={handleApplyUrl} className="flex-1 flex gap-1.5">
                <div className="relative flex-1">
                  <Link2 className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                  <input
                    type="url"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder="https://... इमेज लिंक पेस्ट करें"
                    className="w-full bg-white border border-slate-300 rounded-lg pl-8 pr-2.5 py-1.5 text-xs text-slate-900"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-lg shrink-0 cursor-pointer"
                >
                  लगाएं
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
