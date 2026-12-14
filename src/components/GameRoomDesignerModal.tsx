import React, { useEffect, useState } from 'react';
import {
  X,
  Palette,
  Lock,
  Globe,
  RefreshCw,
  Copy,
  Users,
  Coins,
  Bot,
  Sparkles,
  Check,
  Rocket,
} from 'lucide-react';
import { CustomGameRoomDesign, GameRoomThemeId, GameRoomVariant } from '../types';
import {
  GAME_ROOM_THEMES,
  getDedicatedGameSpec,
  loadSavedRoomDesign,
  saveRoomDesignPreset,
} from '../utils/gameCatalog';
import { showToast } from '../utils/appFeedback';
import { SoundFX } from '../utils/soundFx';

interface GameRoomDesignerModalProps {
  isOpen: boolean;
  variant: GameRoomVariant;
  currentUserName: string;
  onClose: () => void;
  onCreateRoom: (design: CustomGameRoomDesign) => void;
}

function generateInviteCode(): string {
  return Math.random().toString(36).slice(2, 8).toUpperCase();
}

export const GameRoomDesignerModal: React.FC<GameRoomDesignerModalProps> = ({
  isOpen,
  variant,
  currentUserName,
  onClose,
  onCreateRoom,
}) => {
  const spec = getDedicatedGameSpec(variant);
  const [design, setDesign] = useState<CustomGameRoomDesign>(() => loadSavedRoomDesign(variant));

  useEffect(() => {
    if (!isOpen) return;
    const loaded = loadSavedRoomDesign(variant);
    const boundedMax = Math.max(spec.minPlayers, Math.min(spec.maxPlayers, loaded.maxPlayers || spec.maxPlayers));
    setDesign({
      ...loaded,
      roomTitle:
        loaded.roomTitle && !loaded.roomTitle.includes('undefined')
          ? loaded.roomTitle
          : `${currentUserName.split(' ')[0] || 'VIP'} का ${spec.shortTitle} रूम`,
      inviteCode: loaded.inviteCode || generateInviteCode(),
      maxPlayers: boundedMax,
    });
  }, [isOpen, variant, spec.minPlayers, spec.maxPlayers, spec.shortTitle, currentUserName]);

  if (!isOpen) return null;

  const activeTheme = GAME_ROOM_THEMES[design.themeId] || GAME_ROOM_THEMES[spec.defaultTheme];
  const playerCountOptions: number[] = [];
  for (let n = spec.minPlayers; n <= spec.maxPlayers; n++) {
    playerCountOptions.push(n);
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    SoundFX.tap();
    const cleanedTitle = (design.roomTitle || '').trim().slice(0, 60) || `${spec.shortTitle} VIP रूम`;
    const finalDesign: CustomGameRoomDesign = {
      ...design,
      roomTitle: cleanedTitle,
      inviteCode:
        design.privacy === 'private'
          ? (design.inviteCode || generateInviteCode()).toUpperCase().slice(0, 8)
          : undefined,
    };
    saveRoomDesignPreset(variant, finalDesign);
    onCreateRoom(finalDesign);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="कस्टम गेमिंग रूम डिज़ाइनर"
    >
      <div className="w-full max-w-2xl bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden my-auto text-slate-900">
        {/* Top Modal Header */}
        <div className={`${activeTheme.headerBannerClass} px-5 py-4 flex items-center justify-between gap-3`}>
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-white/15 border border-white/30 flex items-center justify-center shrink-0">
              <Palette className="w-5 h-5 text-amber-300" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-amber-300 uppercase tracking-wider">
                Custom Gaming Room Studio
              </p>
              <h3 className="text-base sm:text-lg font-black truncate">
                {spec.title} — अपना रूम डिज़ाइन करें
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer shrink-0 transition"
            aria-label="बंद करें"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 max-h-[82vh] overflow-y-auto">
          {/* Live Visual Table Preview */}
          <div className={`rounded-2xl p-4 border ${activeTheme.tableShellClass} shadow-md space-y-2.5`}>
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-bold text-white/80">
                लाइव टेबल प्रीव्यू · {activeTheme.labelHi}
              </span>
              <span className={`px-2.5 py-0.5 rounded-lg text-[11px] font-black tabular-nums ${activeTheme.accentPillClass}`}>
                {design.privacy === 'private' ? `🔒 कोड: ${design.inviteCode}` : '🌐 पब्लिक लॉबी'}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <h4 className="text-base font-black truncate">
                  {(design.roomTitle || '').trim() || `${spec.shortTitle} VIP रूम`}
                </h4>
                <p className="text-xs text-white/80 tabular-nums">
                  {spec.hindiTitle} · {design.maxPlayers} खिलाड़ी · {design.entryCoins > 0 ? `एंट्री ${design.entryCoins} 🪙` : 'मुफ़्त एंट्री'}
                  {variant === 'number_clash' ? ` · ${design.rounds || 5} राउंड` : ''}
                </p>
              </div>
              <div className={`px-3 py-1.5 rounded-xl border ${activeTheme.boardSurfaceClass} text-xs font-bold tabular-nums`}>
                {design.allowBots ? '🤖 Smart AI सक्रिय' : '👥 रियल प्लेयर्स'}
              </div>
            </div>
          </div>

          {/* Room Name */}
          <div className="space-y-1.5">
            <label htmlFor="room-title-input" className="block text-xs font-black text-slate-800">
              रूम का नाम (Room Title)
            </label>
            <input
              id="room-title-input"
              type="text"
              maxLength={60}
              value={design.roomTitle || ''}
              onChange={(e) => setDesign((prev) => ({ ...prev, roomTitle: e.target.value }))}
              placeholder={`जैसे: ${spec.shortTitle} चैंपियंस क्लब`}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-sm font-bold text-slate-900 focus:outline-none focus:border-violet-600 focus:bg-white"
            />
          </div>

          {/* 6 Table Skins */}
          <div className="space-y-2">
            <span className="block text-xs font-black text-slate-800">
              गेमिंग टेबल थीम चुनें (6 डिज़ाइनर स्किन्स)
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {(Object.keys(GAME_ROOM_THEMES) as GameRoomThemeId[]).map((tid) => {
                const t = GAME_ROOM_THEMES[tid];
                const selected = design.themeId === tid;
                return (
                  <button
                    key={tid}
                    type="button"
                    onClick={() => {
                      SoundFX.tap();
                      setDesign((prev) => ({ ...prev, themeId: tid }));
                    }}
                    className={`p-2.5 rounded-xl border text-left cursor-pointer transition flex items-center gap-2.5 ${
                      selected
                        ? 'border-violet-600 bg-violet-50 ring-2 ring-violet-500/30'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <span
                      className={`w-8 h-8 rounded-lg bg-gradient-to-br ${t.swatch} shrink-0 flex items-center justify-center text-white border border-white/40 shadow-xs`}
                    >
                      {selected && <Check className="w-4 h-4 text-amber-300" />}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-black text-slate-900 truncate">{t.labelHi}</p>
                      <p className="text-[10.5px] font-medium text-slate-500 truncate">{t.name}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Privacy & Invite Code */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <span className="block text-xs font-black text-slate-800">रूम प्राइवेसी (Access)</span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setDesign((prev) => ({ ...prev, privacy: 'public' }))}
                  className={`py-2.5 px-3 rounded-xl border text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer transition ${
                    design.privacy === 'public'
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5 shrink-0" />
                  <span className="whitespace-nowrap">Public लॉबी</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDesign((prev) => ({
                      ...prev,
                      privacy: 'private',
                      inviteCode: prev.inviteCode || generateInviteCode(),
                    }))
                  }
                  className={`py-2.5 px-3 rounded-xl border text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer transition ${
                    design.privacy === 'private'
                      ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  <span className="whitespace-nowrap">Private कोड</span>
                </button>
              </div>
            </div>

            {design.privacy === 'private' ? (
              <div className="space-y-1.5">
                <span className="block text-xs font-black text-slate-800">प्राइवेट इनवाइट कोड</span>
                <div className="flex items-center gap-1.5">
                  <div className="flex-1 px-3 py-2 rounded-xl bg-slate-900 text-amber-300 font-mono font-black text-sm tracking-widest text-center select-all">
                    {design.inviteCode || 'ACC777'}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setDesign((prev) => ({ ...prev, inviteCode: generateInviteCode() }))
                    }
                    className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                    title="नया कोड बनाएं"
                  >
                    <RefreshCw className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(design.inviteCode || '').catch(() => {});
                      showToast(`इनवाइट कोड कॉपी: ${design.inviteCode}`, 'success');
                    }}
                    className="p-2.5 rounded-xl bg-violet-100 hover:bg-violet-200 text-violet-800 cursor-pointer"
                    title="कॉपी करें"
                  >
                    <Copy className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-1.5">
                <span className="block text-xs font-black text-slate-800">AI साथी बॉट विकल्प</span>
                <button
                  type="button"
                  onClick={() => setDesign((prev) => ({ ...prev, allowBots: !prev.allowBots }))}
                  className={`w-full py-2.5 px-3 rounded-xl border text-xs font-black flex items-center justify-between gap-2 cursor-pointer transition ${
                    design.allowBots
                      ? 'bg-violet-50 border-violet-500 text-violet-900'
                      : 'bg-slate-50 border-slate-200 text-slate-700'
                  }`}
                >
                  <span className="flex items-center gap-1.5">
                    <Bot className="w-4 h-4 text-violet-600 shrink-0" />
                    <span>{design.allowBots ? 'Smart AI Bot तुरंत जुड़ेगा' : 'केवल रियल फ्रेंड्स इंतज़ार'}</span>
                  </span>
                  <span className="font-mono text-[11px]">{design.allowBots ? 'ON' : 'OFF'}</span>
                </button>
              </div>
            )}
          </div>

          {/* Max Players + Entry Coins + Rounds */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {playerCountOptions.length > 1 && (
              <div className="space-y-1.5">
                <span className="text-xs font-black text-slate-800 flex items-center gap-1">
                  <Users className="w-3.5 h-3.5 text-slate-600" />
                  <span>अधिकतम खिलाड़ी (Seats)</span>
                </span>
                <div className="flex items-center gap-2">
                  {playerCountOptions.map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setDesign((prev) => ({ ...prev, maxPlayers: n }))}
                      className={`flex-1 py-2 rounded-xl border text-xs font-black tabular-nums cursor-pointer transition ${
                        design.maxPlayers === n
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {n}P
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <span className="text-xs font-black text-slate-800 flex items-center gap-1">
                <Coins className="w-3.5 h-3.5 text-amber-500" />
                <span>रूम एंट्री स्टेक (Bonus Pool)</span>
              </span>
              <div className="grid grid-cols-4 gap-1.5">
                {[0, 25, 50, 100].map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setDesign((prev) => ({ ...prev, entryCoins: c }))}
                    className={`py-2 rounded-xl border text-xs font-black tabular-nums cursor-pointer transition ${
                      design.entryCoins === c
                        ? 'bg-amber-400 text-slate-950 border-amber-500'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {c === 0 ? 'Free' : `${c}🪙`}
                  </button>
                ))}
              </div>
            </div>

            {variant === 'number_clash' && (
              <div className="space-y-1.5 sm:col-span-2">
                <span className="text-xs font-black text-slate-800 flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                  <span>मुकाबले के राउंड (Rounds)</span>
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {[3, 5, 7].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setDesign((prev) => ({ ...prev, rounds: r }))}
                      className={`py-2 rounded-xl border text-xs font-black tabular-nums cursor-pointer transition ${
                        (design.rounds || 5) === r
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {r} राउंड
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {design.privacy === 'private' && (
            <button
              type="button"
              onClick={() => setDesign((prev) => ({ ...prev, allowBots: !prev.allowBots }))}
              className={`w-full py-2.5 px-3.5 rounded-xl border text-xs font-black flex items-center justify-between gap-2 cursor-pointer transition ${
                design.allowBots
                  ? 'bg-violet-50 border-violet-500 text-violet-900'
                  : 'bg-slate-50 border-slate-200 text-slate-700'
              }`}
            >
              <span className="flex items-center gap-1.5">
                <Bot className="w-4 h-4 text-violet-600 shrink-0" />
                <span>{design.allowBots ? 'Smart AI Bot भी टेबल पर खेल सकता है' : 'केवल कोड वाले दोस्त जुड़ें'}</span>
              </span>
              <span className="font-mono text-[11px]">{design.allowBots ? 'AI ON' : 'AI OFF'}</span>
            </button>
          )}

          {/* Footer CTA */}
          <div className="pt-2 flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              रद्द करें
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 via-fuchsia-600 to-indigo-600 hover:brightness-110 text-white text-xs sm:text-sm font-black flex items-center gap-2 cursor-pointer shadow-md whitespace-nowrap"
            >
              <Rocket className="w-4 h-4 shrink-0" />
              <span>कस्टम रूम लॉन्च करें</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
