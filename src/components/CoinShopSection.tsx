import React, { useState } from 'react';
import confetti from 'canvas-confetti';
import {
  ShoppingBag,
  Coins,
  Crown,
  Sparkles,
  Award,
  Check,
  Lock,
} from 'lucide-react';
import { AvatarFrameType, Member, PlayerProfile } from '../types';
import { ClubService, COIN_SHOP_ITEMS, CoinShopItem } from '../services/clubService';
import { StorageService } from '../services/storage';
import { FirestoreService } from '../services/firestore';
import { SoundFX } from '../utils/soundFx';
import { showToast } from '../utils/appFeedback';

interface CoinShopSectionProps {
  currentUser: Member | null;
  playerProfile: PlayerProfile | null;
  onRequireLogin: () => void;
  onProfileUpdated: (profile: PlayerProfile) => void;
}

export const CoinShopSection: React.FC<CoinShopSectionProps> = ({
  currentUser,
  playerProfile,
  onRequireLogin,
  onProfileUpdated,
}) => {
  const [filterCat, setFilterCat] = useState<'all' | 'frame' | 'badge' | 'effect'>('all');
  const [processingId, setProcessingId] = useState<string | null>(null);

  const visibleItems =
    filterCat === 'all' ? COIN_SHOP_ITEMS : COIN_SHOP_ITEMS.filter((i) => i.category === filterCat);

  const unlockedSet = new Set<string>(playerProfile?.unlockedItems || []);
  const myBadges = playerProfile?.badges || [];
  const currentCoins = playerProfile?.coins ?? 0;

  const isOwned = (item: CoinShopItem): boolean => {
    if (unlockedSet.has(item.id)) return true;
    if (item.category === 'badge' && myBadges.includes(item.value)) return true;
    return false;
  };

  const isEquipped = (item: CoinShopItem): boolean => {
    if (item.category === 'frame') {
      return (playerProfile?.avatarFrame || currentUser?.avatarFrame) === item.value;
    }
    if (item.category === 'effect') {
      return playerProfile?.activeEntryEffect === item.value;
    }
    return isOwned(item);
  };

  const handleAction = async (item: CoinShopItem) => {
    if (!currentUser) {
      onRequireLogin();
      return;
    }
    if (processingId) return;

    setProcessingId(item.id);
    try {
      const res = await ClubService.purchaseCoinShopItem(currentUser, item.id);
      if (!res.ok) {
        if (res.insufficientCoins) {
          showToast(
            `पर्याप्त कॉइन्स नहीं हैं! ${item.name} के लिए ${item.price} 🪙 चाहिए। स्पिन या गेम्स खेलकर कॉइन्स जीतें।`,
            'warning'
          );
        }
        return;
      }

      onProfileUpdated(res.profile);

      if (res.equippedFrame) {
        const framePatch: Partial<Member> = {
          avatarFrame: res.equippedFrame as AvatarFrameType,
          avatarFrameActive: true,
        };
        StorageService.updateMember(currentUser.accId, framePatch);
        await FirestoreService.updateMember(currentUser.accId, framePatch).catch(() => {});
      }

      if (res.alreadyOwned) {
        SoundFX.tap();
        showToast(`${item.name} सफलतापूर्वक सक्रिय (Equip) किया गया!`, 'success');
      } else {
        SoundFX.win();
        showToast(`बधाई हो! ${item.name} अनलॉक व सक्रिय हो गया (-${item.price} 🪙)`, 'success');
        try {
          confetti({ particleCount: 55, spread: 60, origin: { y: 0.7 } });
        } catch {}
      }
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-4 shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <div>
          <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
            <ShoppingBag className="w-4 h-4 text-amber-600" />
            <span>WePlay कॉइन यूटिलिटी स्टोर (VIP फ्रेम्स & इफ़ेक्ट्स)</span>
          </h3>
          <p className="text-xs text-slate-500">
            गेम्स, डेली अटेंडेंस और स्पिन व्हील से जीते हुए कॉइन्स (🪙) से VIP अवतार फ्रेम, बैज और रूम एंट्री इफ़ेक्ट अनलॉक करें
          </p>
        </div>
        <div className="flex items-center gap-1.5 bg-amber-50 border border-amber-200 rounded-2xl px-3.5 py-2 shrink-0">
          <Coins className="w-4 h-4 text-amber-500" />
          <span className="text-xs font-black text-amber-900 tabular-nums">
            {currentUser ? `${currentCoins} कॉइन्स` : '0 🪙 · डेली क्लेम करें'}
          </span>
        </div>
      </div>

      {/* Category Filter */}
      <div className="flex items-center gap-2 flex-wrap">
        {[
          { id: 'all', label: 'सभी आइटम', icon: Sparkles },
          { id: 'frame', label: '3D अवतार फ्रेम्स', icon: Crown },
          { id: 'badge', label: 'VIP बैज', icon: Award },
          { id: 'effect', label: 'रूम एंट्री इफ़ेक्ट्स', icon: Sparkles },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = filterCat === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterCat(tab.id as typeof filterCat)}
              className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer transition border ${
                active
                  ? 'bg-slate-900 text-amber-300 border-slate-900 shadow-xs'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Shop Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {visibleItems.map((item) => {
          const owned = isOwned(item);
          const equipped = isEquipped(item);
          const canAfford = currentCoins >= item.price;
          const busy = processingId === item.id;

          return (
            <div
              key={item.id}
              className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 transition ${
                equipped
                  ? 'border-emerald-300 bg-emerald-50/40'
                  : owned
                  ? 'border-indigo-200 bg-indigo-50/30'
                  : 'border-slate-200 bg-white hover:border-amber-300'
              }`}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`w-11 h-11 rounded-2xl bg-gradient-to-br ${item.gradient} text-white flex items-center justify-center text-xl shadow shrink-0`}
                >
                  {item.emoji}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <h4 className="text-xs sm:text-sm font-black text-slate-900 truncate">{item.name}</h4>
                  </div>
                  <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">{item.desc}</p>
                  <span className="inline-block mt-1.5 text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                    {item.category === 'frame'
                      ? '3D अवतार फ्रेम'
                      : item.category === 'badge'
                      ? 'VIP प्रोफ़ाइल बैज'
                      : 'रूम एंट्री इफ़ेक्ट'}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                <span className="inline-flex items-center gap-1 text-xs font-black text-amber-700 tabular-nums">
                  <Coins className="w-3.5 h-3.5 text-amber-500" />
                  <span>{owned ? 'अनलॉक्ड' : `${item.price} 🪙`}</span>
                </span>

                <button
                  type="button"
                  disabled={busy || (owned && equipped)}
                  onClick={() => handleAction(item)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1 cursor-pointer transition ${
                    equipped
                      ? 'bg-emerald-600 text-white opacity-90 cursor-default'
                      : owned
                      ? 'bg-indigo-600 hover:bg-indigo-700 text-white'
                      : !currentUser || canAfford
                      ? 'bg-gradient-to-r from-amber-500 to-orange-500 hover:brightness-110 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-500 border border-slate-200 hover:bg-slate-200'
                  }`}
                >
                  {equipped ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>सक्रिय (Equipped)</span>
                    </>
                  ) : owned ? (
                    <span>लगाएं (Equip)</span>
                  ) : !currentUser || canAfford ? (
                    <span>{busy ? 'खरीद रहे हैं...' : 'अनलॉक करें'}</span>
                  ) : (
                    <>
                      <Lock className="w-3 h-3" />
                      <span>कम कॉइन्स</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
