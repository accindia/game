import React, { useState, useEffect } from 'react';
import confetti from 'canvas-confetti';
import {
  Sparkles,
  Music,
  Volume2,
  VolumeX,
  RotateCw,
  BookOpen,
  Lightbulb,
  ChevronRight,
  Gift,
} from 'lucide-react';
import { Member, PlayerProfile } from '../types';
import { ClubService, getLocalDateKey } from '../services/clubService';
import { SoundFX, startAmbientMusic, stopAmbientMusic } from '../utils/soundFx';
import { CoinShopSection } from './CoinShopSection';

interface EntertainmentServicesTabProps {
  currentUser: Member | null;
  playerProfile: PlayerProfile | null;
  onRequireLogin: () => void;
  onProfileUpdated: (profile: PlayerProfile) => void;
}

const WHEEL_SEGMENTS = [
  { label: '+30 XP', xp: 30, coins: 25, color: '#2874f0' },
  { label: '+50 🪙', xp: 20, coins: 50, color: '#059669' },
  { label: '+75 XP', xp: 75, coins: 35, color: '#d97706' },
  { label: '+100 🪙', xp: 40, coins: 100, color: '#7c3aed' },
  { label: '+120 XP', xp: 120, coins: 60, color: '#e11d48' },
  { label: 'JACKPOT +150 🪙', xp: 100, coins: 150, color: '#0f172a' },
];

const SHAYARI_AND_QUOTES = [
  {
    type: 'मोटिवेशन',
    title: 'सफलता की शुरुआत',
    text: 'मंज़िलें उन्हें नहीं मिलती जिनके ख़्वाब बड़े होते हैं, बल्कि उन्हें मिलती हैं जो ज़िद पर अड़े होते हैं।',
  },
  {
    type: 'शायरी',
    title: 'हौसलों की उड़ान',
    text: 'रख हौसला वो मंज़र भी आएगा, प्यासे के पास चलकर समंदर भी आएगा। थक कर न बैठ ए मंज़िल के मुसाफ़िर, मंज़िल भी मिलेगी और मिलने का मज़ा भी आएगा।',
  },
  {
    type: 'स्टूडेंट टिप',
    title: 'डिजिटल स्किल्स',
    text: 'हर दिन 15 मिनट कुछ नया सीखना और अपनी टीम की मदद करना आपको साल के अंत तक बाकी 95% लोगों से आगे ले जाता है।',
  },
  {
    type: 'शायरी',
    title: 'दोस्ती और क्लब',
    text: 'अकेले चलना आसान नहीं होता, पर जब साथ हो ACC जैसा परिवार, तो हर सफ़र यादगार बन जाता है।',
  },
];

const RIDDLES = [
  { q: 'ऐसी कौन-सी चीज़ है जो बिना पैरों के चलती है और बिना मुँह के बोलती है?', a: 'मोबाइल फ़ोन / घड़ी' },
  { q: 'वह क्या है जो जितना ज़्यादा बढ़ता है, उतना ही कम दिखाई देता है?', a: 'अंधेरा' },
  { q: 'ऐसा कौन-सा बैंक है जहाँ पैसा नहीं, बल्कि ज्ञान और डेटा जमा होता है?', a: 'डेटा बैंक / मेमोरी कार्ड' },
];

const SYNTH_NOTES = [
  { label: 'सा (Do)', color: 'bg-blue-600' },
  { label: 'रे (Re)', color: 'bg-indigo-600' },
  { label: 'ग (Mi)', color: 'bg-emerald-600' },
  { label: 'म (Fa)', color: 'bg-teal-600' },
  { label: 'प (Sol)', color: 'bg-amber-600' },
  { label: 'ध (La)', color: 'bg-orange-600' },
  { label: 'नि (Ti)', color: 'bg-rose-600' },
  { label: 'सां (Do+)', color: 'bg-slate-900' },
];

export const EntertainmentServicesTab: React.FC<EntertainmentServicesTabProps> = ({
  currentUser,
  playerProfile,
  onRequireLogin,
  onProfileUpdated,
}) => {
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [spinResult, setSpinResult] = useState<string>('');
  const [activeMood, setActiveMood] = useState<'none' | 'chill' | 'lofi' | 'bollywood' | 'party'>('none');
  const [quoteIdx, setQuoteIdx] = useState(0);
  const [riddleIdx, setRiddleIdx] = useState(0);
  const [showRiddleAns, setShowRiddleAns] = useState(false);

  useEffect(() => {
    return () => {
      stopAmbientMusic();
    };
  }, []);

  const todayKey = getLocalDateKey();
  const alreadySpunToday = Boolean(
    playerProfile?.lastSpinAt && getLocalDateKey(new Date(playerProfile.lastSpinAt)) === todayKey
  );

  const handleSpinWheel = async () => {
    if (!currentUser) {
      onRequireLogin();
      return;
    }
    if (spinning || alreadySpunToday) return;

    setSpinning(true);
    setSpinResult('');
    SoundFX.dice();

    const winIndex = Math.floor(Math.random() * WHEEL_SEGMENTS.length);
    const segmentAngle = 360 / WHEEL_SEGMENTS.length;
    const targetAngle = 360 * 5 + (360 - winIndex * segmentAngle - segmentAngle / 2);
    setRotation((prev) => prev + targetAngle);

    setTimeout(async () => {
      const won = WHEEL_SEGMENTS[winIndex];
      const res = await ClubService.claimDailySpinReward(currentUser, won.xp, won.coins);
      onProfileUpdated(res.profile);
      if (!res.approved) {
        setSpinResult(res.error || 'आज का डेली स्पिन पहले ही उपयोग किया जा चुका है।');
        setSpinning(false);
        return;
      }
      setSpinResult(`बधाई हो! आपको मिला: ${won.label} (+${won.xp} XP, +${won.coins} 🪙)`);
      setSpinning(false);
      SoundFX.win();
      try {
        confetti({ particleCount: 70, spread: 70, origin: { y: 0.65 } });
      } catch {}
    }, 3200);
  };

  const handleRadioMood = (mood: 'none' | 'chill' | 'lofi' | 'bollywood' | 'party') => {
    setActiveMood(mood);
    if (mood === 'none') stopAmbientMusic();
    else startAmbientMusic(mood);
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* 1. Daily Spin & Win Wheel */}
        <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-4 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                <Gift className="w-4 h-4 text-violet-600" />
                <span>दैनिक स्पिन & विन व्हील</span>
              </h3>
              <p className="text-xs text-slate-500">हर दिन 1 फ़्री स्पिन — जीतें क्लब कॉइन्स और लाइव XP</p>
            </div>
            <span className="text-xs font-bold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-xl border border-amber-200 shrink-0">
              {alreadySpunToday ? 'आज का स्पिन पूर्ण' : 'फ़्री स्पिन उपलब्ध'}
            </span>
          </div>

          <div className="relative flex flex-col items-center py-2">
            {/* Pointer */}
            <div className="w-0 h-0 border-l-[10px] border-l-transparent border-r-[10px] border-r-transparent border-t-[16px] border-t-rose-600 mb-1 z-10" />
            <div
              className="w-56 h-56 rounded-full border-4 border-slate-900 shadow-lg relative overflow-hidden transition-transform duration-[3000ms] ease-out"
              style={{
                transform: `rotate(${rotation}deg)`,
                background: `conic-gradient(${WHEEL_SEGMENTS.map(
                  (s, i) => `${s.color} ${(i * 100) / 6}% ${((i + 1) * 100) / 6}%`
                ).join(', ')})`,
              }}
            >
              {WHEEL_SEGMENTS.map((seg, idx) => {
                const angle = idx * 60 + 30;
                return (
                  <div
                    key={idx}
                    className="absolute inset-0 flex items-start justify-center pt-3 pointer-events-none"
                    style={{ transform: `rotate(${angle}deg)` }}
                  >
                    <span className="text-[9.5px] font-black text-white drop-shadow-sm text-center max-w-[54px] leading-snug">
                      {seg.label}
                    </span>
                  </div>
                );
              })}
              <div className="absolute inset-0 m-auto w-12 h-12 rounded-full bg-white border-2 border-slate-900 flex items-center justify-center font-black text-xs text-slate-900 shadow">
                ACC
              </div>
            </div>
          </div>

          {spinResult && (
            <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-900 text-center">
              {spinResult}
            </div>
          )}

          <button
            type="button"
            disabled={spinning || alreadySpunToday}
            onClick={handleSpinWheel}
            className="w-full py-3 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:brightness-110 disabled:from-slate-300 disabled:to-slate-300 text-white text-xs font-black flex items-center justify-center gap-2 cursor-pointer transition shadow-sm"
          >
            <RotateCw className={`w-4 h-4 ${spinning ? 'animate-spin' : ''}`} />
            <span>
              {spinning
                ? 'व्हील घूम रहा है...'
                : alreadySpunToday
                ? 'कल फिर फ़्री स्पिन मिलेगा'
                : 'स्पिन घुमाएं और इनाम जीतें'}
            </span>
          </button>
        </div>

        {/* 2. Music Pad & Ambient Radio Lounge */}
        <div className="bg-gradient-to-br from-slate-900 via-[#1a1446] to-slate-900 text-white rounded-3xl border border-indigo-900/60 p-5 space-y-4 shadow-md">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <Music className="w-4 h-4 text-amber-400" />
                <span>ACC म्यूज़िक बीट & रेडियो लाउंज</span>
              </h3>
              <p className="text-xs text-slate-400">लाइव पियानो पैड्स बजाएं या बैकग्राउंड DJ बीट्स सुनें</p>
            </div>
            {activeMood !== 'none' ? (
              <button
                type="button"
                onClick={() => handleRadioMood('none')}
                className="p-2 rounded-xl bg-rose-600/80 hover:bg-rose-600 text-white cursor-pointer"
                title="रेडियो बंद करें"
              >
                <VolumeX className="w-4 h-4" />
              </button>
            ) : (
              <Volume2 className="w-5 h-5 text-slate-500" />
            )}
          </div>

          {/* Radio Mood Pills */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(
              [
                { id: 'chill', label: 'चिल लाउंज' },
                { id: 'lofi', label: 'स्टडी Lo-Fi' },
                { id: 'bollywood', label: 'देसी वाइब' },
                { id: 'party', label: 'पार्टी DJ' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => handleRadioMood(activeMood === m.id ? 'none' : m.id)}
                className={`py-2 px-3 rounded-xl text-xs font-bold border transition cursor-pointer ${
                  activeMood === m.id
                    ? 'bg-amber-400 text-slate-950 border-amber-300'
                    : 'bg-white/10 text-slate-200 border-white/15 hover:bg-white/15'
                }`}
              >
                {activeMood === m.id ? `▶ ${m.label}` : m.label}
              </button>
            ))}
          </div>

          {/* 8 Interactive Musical Synth Pads */}
          <div>
            <p className="text-[11px] text-slate-400 font-semibold mb-2">इंटरैक्टिव मेलोडी पैड्स (क्लिक करके बजाएं):</p>
            <div className="grid grid-cols-4 gap-2">
              {SYNTH_NOTES.map((note, idx) => (
                <button
                  key={note.label}
                  type="button"
                  onClick={() => SoundFX.pad(idx)}
                  className={`${note.color} hover:brightness-110 active:scale-95 text-white py-3.5 rounded-xl font-bold text-xs border border-white/20 shadow transition cursor-pointer`}
                >
                  {note.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 3. Shayari/Quotes & Brain Teaser Riddles */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="bg-white rounded-3xl border border-slate-200 p-5 flex flex-col justify-between gap-4 shadow-xs">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
              <span className="flex items-center gap-1.5 text-violet-600 font-bold">
                <BookOpen className="w-4 h-4" />
                {SHAYARI_AND_QUOTES[quoteIdx].type}
              </span>
              <span>
                {quoteIdx + 1} / {SHAYARI_AND_QUOTES.length}
              </span>
            </div>
            <h4 className="text-sm font-black text-slate-900">{SHAYARI_AND_QUOTES[quoteIdx].title}</h4>
            <p className="text-sm text-slate-700 leading-relaxed">{SHAYARI_AND_QUOTES[quoteIdx].text}</p>
          </div>
          <button
            type="button"
            onClick={() => {
              SoundFX.tap();
              setQuoteIdx((i) => (i + 1) % SHAYARI_AND_QUOTES.length);
            }}
            className="self-start px-4 py-2 rounded-2xl bg-violet-50 hover:bg-violet-100 text-violet-800 border border-violet-200 text-xs font-bold flex items-center gap-1 cursor-pointer transition"
          >
            <span>अगला सुविचार / शायरी</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="bg-white rounded-3xl border border-slate-200 p-5 flex flex-col justify-between gap-4 shadow-xs">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-amber-700 font-bold">
              <span className="flex items-center gap-1.5">
                <Lightbulb className="w-4 h-4" />
                दिमागी पहेली (Brain Teaser)
              </span>
              <span>
                {riddleIdx + 1} / {RIDDLES.length}
              </span>
            </div>
            <p className="text-sm font-bold text-slate-900 leading-relaxed">{RIDDLES[riddleIdx].q}</p>
            {showRiddleAns && (
              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-900">
                उत्तर: {RIDDLES[riddleIdx].a}
              </div>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                SoundFX.tap();
                setShowRiddleAns((v) => !v);
              }}
              className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold cursor-pointer"
            >
              {showRiddleAns ? 'उत्तर छिपाएं' : 'उत्तर देखें'}
            </button>
            <button
              type="button"
              onClick={() => {
                SoundFX.tap();
                setShowRiddleAns(false);
                setRiddleIdx((i) => (i + 1) % RIDDLES.length);
              }}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <span>अगली पहेली</span>
              <Sparkles className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* 4. WePlay Coin Utility Store (VIP 3D Avatar Frames, Badges & Entry Effects) */}
      <CoinShopSection
        currentUser={currentUser}
        playerProfile={playerProfile}
        onRequireLogin={onRequireLogin}
        onProfileUpdated={onProfileUpdated}
      />
    </div>
  );
};
