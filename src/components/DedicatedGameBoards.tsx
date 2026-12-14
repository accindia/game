import React, { useState } from 'react';
import {
  Eye,
  EyeOff,
  Rocket,
  ShieldCheck,
  Vote,
  Crown,
  Dices,
  Zap,
  Sparkles,
  CheckCircle2,
  Cpu,
  Wind,
  Activity,
} from 'lucide-react';
import { MultiplayerGameMatch } from '../types';
import { GameRoomThemeSpec } from '../utils/gameCatalog';
import { DiceFace3D } from './RealTimeGameBoards';

const SUITS = ['♠', '♥', '♦', '♣'] as const;

function cardDisplayLabel(num: number): { rank: string; suit: string; isRed: boolean } {
  const suit = SUITS[num % 4];
  const isRed = suit === '♥' || suit === '♦';
  let rank = String(num);
  if (num === 1) rank = 'A';
  else if (num === 11) rank = 'J';
  else if (num === 12) rank = 'Q';
  else if (num === 13) rank = 'K';
  else if (num === 14) rank = '14★';
  else if (num === 15) rank = '15👑';
  return { rank, suit, isRed };
}

/* ============================================================================
 * 1. OH MY CARD (NUMBER CLASH) — CASINO CARD TABLE WITH PLAYABLE HAND
 * ==========================================================================*/
interface OhMyCardBoardProps {
  match: MultiplayerGameMatch;
  currentUserAccId: string;
  theme: GameRoomThemeSpec;
  totalRounds: number;
  onPickCard: (num: number) => void;
}

export const OhMyCardBoard: React.FC<OhMyCardBoardProps> = ({
  match,
  currentUserAccId,
  theme,
  totalRounds,
  onPickCard,
}) => {
  const state = JSON.parse(match.boardState || '{}') as {
    picks?: Record<string, number[]>;
    history?: string[];
  };
  const picks = state.picks || {};
  const history = state.history || [];
  const myPicks = picks[currentUserAccId] || [];
  const opponent = match.players.find((p) => p.accId !== currentUserAccId) || match.players[1];
  const oppPicks = opponent ? picks[opponent.accId] || [] : [];
  const currentRound = match.round || 1;
  const alreadyPickedThisRound = myPicks.length >= currentRound;
  const myCardThisRound = alreadyPickedThisRound ? myPicks[currentRound - 1] : null;
  const oppCardReady = oppPicks.length >= currentRound;

  return (
    <div className="space-y-4">
      {/* Opponent Zone */}
      <div className={`rounded-2xl p-3 border ${theme.boardSurfaceClass} flex flex-wrap items-center justify-between gap-3`}>
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-rose-500/20 border border-rose-300/40 flex items-center justify-center text-base font-black">
            🃏
          </div>
          <div>
            <p className="text-xs font-black">{opponent?.fullName || 'प्रतिद्वंद्वी'}</p>
            <p className="text-[11px] text-white/75 tabular-nums">
              स्कोर: {opponent?.score ?? 0} · बचे कार्ड: {15 - oppPicks.length}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          {Array.from({ length: Math.min(5, Math.max(1, 5 - oppPicks.length)) }, (_, i) => (
            <div
              key={i}
              className="w-6 h-9 rounded-md bg-gradient-to-br from-rose-700 to-indigo-900 border border-white/30 shadow-xs flex items-center justify-center text-[10px] text-amber-300"
            >
              ★
            </div>
          ))}
        </div>
      </div>

      {/* Center Duel Felt Zone */}
      <div className={`rounded-2xl p-4 border ${theme.boardSurfaceClass} text-center space-y-3`}>
        <div className="flex items-center justify-between text-xs font-black">
          <span className="text-amber-300 tabular-nums">
            राउंड {Math.min(currentRound, totalRounds)} / {totalRounds}
          </span>
          <span className="text-white/80">
            {match.status === 'finished'
              ? 'मुकाबला समाप्त!'
              : alreadyPickedThisRound
              ? 'दूसरा खिलाड़ी कार्ड चुन रहा है...'
              : 'अपनी बारी का कार्ड चुनें!'}
          </span>
        </div>

        <div className="flex items-center justify-center gap-4 sm:gap-8 py-2">
          {/* My Played Card Slot */}
          <div className="flex flex-col items-center gap-1.5">
            {myCardThisRound ? (() => {
              const c = cardDisplayLabel(myCardThisRound);
              return (
                <div className="w-16 h-24 rounded-xl bg-white border-2 border-amber-400 shadow-lg flex flex-col justify-between p-1.5 text-left">
                  <span className={`text-xs font-black leading-none ${c.isRed ? 'text-rose-600' : 'text-slate-900'}`}>
                    {c.rank}
                  </span>
                  <span className={`text-2xl text-center leading-none ${c.isRed ? 'text-rose-600' : 'text-slate-900'}`}>
                    {c.suit}
                  </span>
                  <span className="text-[10px] font-mono font-black text-slate-500 text-right leading-none">
                    #{myCardThisRound}
                  </span>
                </div>
              );
            })() : (
              <div className="w-16 h-24 rounded-xl border-2 border-dashed border-white/35 bg-white/5 flex items-center justify-center text-[11px] font-bold text-white/70">
                आपका कार्ड
              </div>
            )}
            <span className="text-[11px] font-bold text-white/85">आप</span>
          </div>

          <div className="text-sm font-black text-amber-300">VS</div>

          {/* Opponent Slot */}
          <div className="flex flex-col items-center gap-1.5">
            <div
              className={`w-16 h-24 rounded-xl border-2 flex items-center justify-center text-xs font-black shadow-lg ${
                oppCardReady
                  ? 'bg-gradient-to-br from-indigo-700 to-rose-700 border-amber-300 text-amber-200'
                  : 'border-dashed border-white/35 bg-white/5 text-white/65'
              }`}
            >
              {oppCardReady ? '🔒 लॉक' : 'सोच रहा...'}
            </div>
            <span className="text-[11px] font-bold text-white/85 truncate max-w-[90px]">
              {opponent?.fullName || 'Opponent'}
            </span>
          </div>
        </div>
      </div>

      {/* Playable 1..15 Card Hand */}
      <div className="space-y-2">
        <p className="text-xs font-bold text-white/85">
          अपना कार्ड चुनें (1 से 15 — हर नंबर सिर्फ़ एक बार चल सकते हैं):
        </p>
        <div className="grid grid-cols-5 sm:grid-cols-8 gap-2">
          {Array.from({ length: 15 }, (_, i) => i + 1).map((num) => {
            const used = myPicks.includes(num);
            const c = cardDisplayLabel(num);
            return (
              <button
                key={num}
                type="button"
                disabled={used || alreadyPickedThisRound || match.status !== 'playing'}
                onClick={() => onPickCard(num)}
                className={`h-20 rounded-xl border-2 p-1.5 flex flex-col justify-between text-left transition cursor-pointer ${
                  used
                    ? 'bg-white/10 border-white/15 text-white/35 opacity-55 cursor-not-allowed'
                    : alreadyPickedThisRound || match.status !== 'playing'
                    ? 'bg-white/80 border-slate-300 text-slate-400 cursor-not-allowed'
                    : 'bg-white hover:-translate-y-1 hover:border-amber-400 border-slate-200 shadow-md active:translate-y-0'
                }`}
              >
                <span className={`text-xs font-black leading-none ${used ? 'text-white/40' : c.isRed ? 'text-rose-600' : 'text-slate-900'}`}>
                  {c.rank}
                </span>
                <span className={`text-lg text-center leading-none ${used ? 'text-white/35' : c.isRed ? 'text-rose-600' : 'text-slate-900'}`}>
                  {c.suit}
                </span>
                <span className={`text-[10px] font-mono font-bold text-right tabular-nums leading-none ${used ? 'text-white/35' : 'text-slate-500'}`}>
                  {num}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {history.length > 0 && (
        <div className={`p-3 rounded-xl border ${theme.boardSurfaceClass} space-y-1 text-xs`}>
          {history.map((h, i) => (
            <p key={i} className="text-white/90">{h}</p>
          ))}
        </div>
      )}
    </div>
  );
};

/* ============================================================================
 * 2. SPACE WEREWOLF & WHO'S THE SPY DEDICATED TABLE
 * ==========================================================================*/
export const SPY_WORD_PAIRS: {
  civilian: string;
  spy: string;
  civilianClues: string[];
  spyClues: string[];
}[] = [
  {
    civilian: 'आम (Mango)',
    spy: 'पपीता (Papaya)',
    civilianClues: ['गर्मियों का सबसे मीठा फल', 'पीले रंग का जूस बनता है', 'फलों का राजा कहा जाता है'],
    spyClues: ['सेहत के लिए बहुत बढ़िया फल', 'पकने पर नारंगी-पीला दिखता है', 'सुबह नाश्ते में खाते हैं'],
  },
  {
    civilian: 'चाय (Tea)',
    spy: 'कॉफ़ी (Coffee)',
    civilianClues: ['भारत में सुबह की शुरुआत इससे होती है', 'अदरक-इलायची का स्वाद', 'कुल्हड़ में मज़ा अलग है'],
    spyClues: ['थकान दूर करने वाला गर्म पेय', 'पढ़ाई में नींद भगाने के लिए', 'कैफ़े में दोस्तों के साथ'],
  },
  {
    civilian: 'क्रिकेट (Cricket)',
    spy: 'फ़ुटबॉल (Football)',
    civilianClues: ['बल्ले और गेंद का मशहूर खेल', '11 खिलाड़ियों की टीम', 'IPL करोड़ों लोग देखते हैं'],
    spyClues: ['दुनिया भर में बड़े मैदान पर खेल', 'दोनों तरफ़ गोल और 11 खिलाड़ी', 'विश्व कप करोड़ों देखते हैं'],
  },
  {
    civilian: 'ताजमहल (Taj Mahal)',
    spy: 'लाल क़िला (Red Fort)',
    civilianClues: ['सफ़ेद संगमरमर की विश्व धरोहर', 'आगरा में स्थित अजूबा', 'सात अजूबों में शामिल'],
    spyClues: ['ऐतिहासिक मुग़लकालीन इमारत', 'लाखों पर्यटक देखने आते हैं', 'यूनेस्को विश्व धरोहर'],
  },
  {
    civilian: 'स्मार्टफ़ोन (Phone)',
    spy: 'टैबलेट (Tablet)',
    civilianClues: ['जेब में आसानी से आता है', 'कॉलिंग और UPI साथ रहते हैं', 'लगभग 6 इंच की स्क्रीन'],
    spyClues: ['टचस्क्रीन डिजिटल डिवाइस', 'वीडियो क्लास व गेम्स बढ़िया चलते हैं', 'Wi-Fi और बैटरी'],
  },
  {
    civilian: 'ट्रेन (Train)',
    spy: 'मेट्रो (Metro)',
    civilianClues: ['पटरियों पर लंबी दूरी तय करती है', 'स्लीपर और एसी कोच', 'भारतीय रेलवे संचालित करती है'],
    spyClues: ['शहर में तेज़ गति से चलती है', 'टोकन या स्मार्ट कार्ड लगता है', 'एलिवेटेड और अंडरग्राउंड'],
  },
  {
    civilian: 'समोसा (Samosa)',
    spy: 'कचौड़ी (Kachori)',
    civilianClues: ['तिकोना आकार', 'मसालेदार आलू स्टफिंग', 'बारिश में चटनी के साथ'],
    spyClues: ['मशहूर भारतीय नमकीन स्नैक', 'गरमा-गरम तला जाता है', 'शाम की चाय के साथ'],
  },
  {
    civilian: 'दिवाली (Diwali)',
    spy: 'होली (Holi)',
    civilianClues: ['रोशनी और दीपों का त्योहार', 'रंगोली व लक्ष्मी पूजन', 'मिठाइयाँ और फुलझड़ी'],
    spyClues: ['भारत का बड़ा पारिवारिक त्योहार', 'सभी दोस्त गले मिलते हैं', 'घर-घर गुजिया व पकवान'],
  },
  {
    civilian: 'लैपटॉप (Laptop)',
    spy: 'डेस्कटॉप (Desktop)',
    civilianClues: ['बैग में रखकर कहीं भी ले जाएं', 'बैटरी और टचपैड', 'कोडिंग व कॉलेज प्रोजेक्ट'],
    spyClues: ['कीबोर्ड के साथ कंप्यूटर', 'ऑफ़िस और पढ़ाई में काम आता है', 'विंडोज़ या लिनक्स'],
  },
  {
    civilian: 'गंगा नदी (Ganga)',
    spy: 'यमुना नदी (Yamuna)',
    civilianClues: ['भारत की पवित्र नदी', 'हरिद्वार व काशी तट पर', 'गंगोत्री से निकलती है'],
    spyClues: ['उत्तर भारत की प्रमुख नदी', 'प्रयागराज संगम में मिलन', 'घाट पर स्नान'],
  },
];

const SHIP_TASKS = [
  { id: 'oxygen', label: 'ऑक्सीजन फ़िल्टर रीबूट', icon: <Wind className="w-3.5 h-3.5" /> },
  { id: 'shield', label: 'स्टारशिप शील्ड पावर', icon: <ShieldCheck className="w-3.5 h-3.5" /> },
  { id: 'reactor', label: 'रिएक्टर कोर स्कैन', icon: <Cpu className="w-3.5 h-3.5" /> },
];

interface SocialDeductionBoardProps {
  match: MultiplayerGameMatch;
  currentUserAccId: string;
  isSpaceWerewolf: boolean;
  theme: GameRoomThemeSpec;
  onCompleteTask?: (taskId: string) => void;
  onSubmitClue: (clue: string) => void;
  onVotePlayer: (targetAccId: string) => void;
}

export const SocialDeductionBoard: React.FC<SocialDeductionBoardProps> = ({
  match,
  currentUserAccId,
  isSpaceWerewolf,
  theme,
  onCompleteTask,
  onSubmitClue,
  onVotePlayer,
}) => {
  const [hideWord, setHideWord] = useState(false);
  const [clueInput, setClueInput] = useState('');

  const state = JSON.parse(match.boardState || '{}') as {
    pairIdx?: number;
    spySlot?: number;
    clues?: { accId: string; name: string; text: string }[];
    votes?: Record<string, string>;
    tasks?: Record<string, string[]>;
    phase?: 'clue' | 'vote';
    log?: string;
  };

  const myIdx = match.players.findIndex((p) => p.accId === currentUserAccId);
  const pair = SPY_WORD_PAIRS[(state.pairIdx || 0) % SPY_WORD_PAIRS.length];
  const spyIndex = (state.spySlot ?? 1) % Math.max(1, match.players.length);
  const isSpy = myIdx !== -1 && myIdx === spyIndex;
  const myWord = isSpy ? pair.spy : pair.civilian;
  const clues = state.clues || [];
  const votes = state.votes || {};
  const myDoneTasks = (state.tasks || {})[currentUserAccId] || [];
  const myClueSubmitted = clues.some((c) => c.accId === currentUserAccId);
  const myVoted = Boolean(votes[currentUserAccId]);
  const spyPlayer = match.players[spyIndex];
  const winnerPlayer = match.players.find((p) => p.accId === match.winnerAccId);

  const handleClueSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clueInput.trim() || myClueSubmitted) return;
    onSubmitClue(clueInput.trim().slice(0, 120));
    setClueInput('');
  };

  return (
    <div className="space-y-4">
      {/* Secret Role & Word Reveal Deck */}
      <div className={`rounded-2xl p-4 border ${theme.boardSurfaceClass} flex flex-wrap items-center justify-between gap-3`}>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-amber-300">
            {isSpaceWerewolf ? <Rocket className="w-3.5 h-3.5" /> : <Sparkles className="w-3.5 h-3.5" />}
            <span>{isSpaceWerewolf ? 'आपकी स्टारशिप भूमिका व कोडवर्ड' : 'आपकी गुप्त पहचान व शब्द'}</span>
          </div>
          <div className="text-lg sm:text-xl font-black mt-1 flex flex-wrap items-center gap-2">
            <span>{hideWord ? '••••••••••' : myWord}</span>
            {isSpaceWerewolf && !hideWord && (
              <span className={`px-2 py-0.5 rounded-lg text-xs font-black ${isSpy ? 'bg-rose-500 text-white' : 'bg-sky-400 text-slate-950'}`}>
                {isSpy ? '🐺 Werewolf Impostor' : '🚀 Starship Crewmate'}
              </span>
            )}
            {match.status === 'finished' && !isSpaceWerewolf && (
              <span className="px-2 py-0.5 rounded-lg bg-rose-500 text-white text-xs font-black">
                {isSpy ? 'Spy (जासूस)' : 'Civilian'}
              </span>
            )}
          </div>
          {state.log && <p className="text-xs text-white/80 mt-1">{state.log}</p>}
        </div>

        <button
          type="button"
          onClick={() => setHideWord((v) => !v)}
          className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          {hideWord ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
          <span>{hideWord ? 'दिखाएं' : 'छिपाएं'}</span>
        </button>
      </div>

      {/* Space Werewolf Starship Ship Tasks */}
      {isSpaceWerewolf && match.status === 'playing' && onCompleteTask && (
        <div className={`rounded-2xl p-3.5 border ${theme.boardSurfaceClass} space-y-2.5`}>
          <div className="flex items-center justify-between text-xs font-black">
            <span className="text-sky-300 flex items-center gap-1.5">
              <Rocket className="w-3.5 h-3.5" />
              स्टारशिप रिपेयर टास्क (+15 बोनस पॉइंट प्रति टास्क)
            </span>
            <span className="tabular-nums text-amber-300">{myDoneTasks.length}/{SHIP_TASKS.length} पूर्ण</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {SHIP_TASKS.map((t) => {
              const done = myDoneTasks.includes(t.id);
              return (
                <button
                  key={t.id}
                  type="button"
                  disabled={done}
                  onClick={() => onCompleteTask(t.id)}
                  className={`p-2.5 rounded-xl border text-xs font-bold flex items-center justify-between gap-2 transition cursor-pointer ${
                    done
                      ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200 cursor-default'
                      : 'bg-white/10 hover:bg-white/20 border-white/25 text-white'
                  }`}
                >
                  <span className="flex items-center gap-1.5 truncate">
                    {t.icon}
                    <span className="truncate">{t.label}</span>
                  </span>
                  {done && <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Clue Input */}
      {(state.phase || 'clue') === 'clue' && match.status === 'playing' && (
        <form onSubmit={handleClueSubmit} className="flex flex-wrap gap-2">
          <input
            type="text"
            disabled={myClueSubmitted}
            value={clueInput}
            onChange={(e) => setClueInput(e.target.value)}
            placeholder={
              myClueSubmitted
                ? 'आपका सुराग दर्ज हो चुका है — बाकी खिलाड़ियों का इंतज़ार...'
                : isSpaceWerewolf
                ? 'अपना 1-लाइन स्टारशिप अलीबी / सुराग लिखें...'
                : 'बिना असली शब्द बोले 1 छोटा सुराग लिखें...'
            }
            className="flex-1 min-w-[200px] px-3.5 py-2.5 rounded-xl border border-white/30 bg-white text-slate-900 text-xs font-semibold focus:outline-none"
          />
          <button
            type="submit"
            disabled={myClueSubmitted || !clueInput.trim()}
            className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-slate-950 text-xs font-black cursor-pointer"
          >
            सुराग भेजें
          </button>
        </form>
      )}

      {/* Clues List */}
      {clues.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {clues.map((c, idx) => (
            <div key={idx} className={`p-3 rounded-xl border ${theme.boardSurfaceClass} text-xs`}>
              <span className="font-black text-amber-300">{c.name}: </span>
              <span className="text-white">{c.text}</span>
            </div>
          ))}
        </div>
      )}

      {/* Voting Zone */}
      {state.phase === 'vote' && match.status === 'playing' && (
        <div className={`p-4 rounded-2xl border ${theme.boardSurfaceClass} space-y-2.5`}>
          <p className="text-xs font-black text-rose-300 flex items-center gap-1.5">
            <Vote className="w-4 h-4" />
            <span>
              {isSpaceWerewolf
                ? 'इमरजेंसी मीटिंग! किस क्रू मेंबर को एयरलॉक से बाहर वोट करें?'
                : 'सभी सुराग आ चुके हैं! बताएं इनमें से असली जासूस (Spy) कौन है?'}
            </span>
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {match.players.map((p) => (
              <button
                key={p.accId}
                type="button"
                disabled={myVoted}
                onClick={() => onVotePlayer(p.accId)}
                className="p-3 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white text-xs font-black cursor-pointer transition shadow-sm"
              >
                {myVoted && votes[currentUserAccId] === p.accId ? '✓ वोट: ' : 'वोट: '}
                {p.fullName}
              </button>
            ))}
          </div>
        </div>
      )}

      {match.status === 'finished' && (
        <div className="p-4 rounded-2xl bg-emerald-500/20 border border-emerald-300/50 text-center text-xs font-bold text-white space-y-1">
          <p>
            {isSpaceWerewolf ? '🐺 असली वेयरवुल्फ़ इम्पोस्टर थे:' : '🕵️ असली जासूस थे:'}{' '}
            <strong className="text-amber-300">{spyPlayer?.fullName}</strong> · विजेता:{' '}
            <strong className="text-emerald-300">{winnerPlayer?.fullName}</strong>
          </p>
          <p className="text-white/80">
            क्रू शब्द: {pair.civilian} · गुप्त शब्द: {pair.spy}
          </p>
        </div>
      )}
    </div>
  );
};

/* ============================================================================
 * 3. JACKAROO ROYAL — MARBLE CIRCUIT + 4-CARD ACTION HAND
 * ==========================================================================*/
const SEAT_COLORS = [
  { badge: 'bg-rose-500 border-white', label: 'लाल' },
  { badge: 'bg-sky-500 border-white', label: 'नीला' },
  { badge: 'bg-emerald-500 border-white', label: 'हरा' },
  { badge: 'bg-amber-400 border-slate-900', label: 'पीला' },
];

interface JackarooBoardProps {
  match: MultiplayerGameMatch;
  currentUserAccId: string;
  isMyTurn: boolean;
  theme: GameRoomThemeSpec;
  onPlayCard: (cardIndex: number) => void;
}

export const JackarooBoard: React.FC<JackarooBoardProps> = ({
  match,
  currentUserAccId,
  isMyTurn,
  theme,
  onPlayCard,
}) => {
  const state = JSON.parse(match.boardState || '{}') as {
    hands?: Record<string, number[]>;
    lastCard?: number | null;
    log?: string;
  };
  const myHand = state.hands?.[currentUserAccId] || [1, 2, 4, 6];
  const safeTiles = new Set([4, 10, 16, 22]);

  return (
    <div className="space-y-4">
      <div className={`p-3 rounded-2xl border ${theme.boardSurfaceClass} flex flex-wrap items-center justify-between gap-2 text-xs`}>
        <span className="font-bold text-white/95">{state.log || '💎 कार्ड खेलकर अपनी मार्बल गोटी 24 पर ले जाएं!'}</span>
        {typeof state.lastCard === 'number' && (
          <span className={`px-2.5 py-1 rounded-lg text-xs font-black ${theme.accentPillClass} tabular-nums`}>
            अंतिम कार्ड: {state.lastCard}
          </span>
        )}
      </div>

      {/* 25-tile Royal Jackaroo Circuit */}
      <div className="grid grid-cols-5 sm:grid-cols-8 gap-2">
        {Array.from({ length: 25 }, (_, tile) => {
          const isSafe = tile === 0 || safeTiles.has(tile) || tile === 24;
          const playersHere = match.players
            .map((p, idx) => ({ p, idx }))
            .filter(({ p }) => p.position === tile);
          return (
            <div
              key={tile}
              className={`p-2 rounded-xl border text-center min-h-[58px] flex flex-col justify-between ${
                tile === 24
                  ? 'bg-amber-400/25 border-amber-300'
                  : isSafe
                  ? 'bg-emerald-500/20 border-emerald-300/50'
                  : 'bg-white/10 border-white/20'
              }`}
            >
              <span className="text-[10px] font-mono font-bold text-white/80 tabular-nums">
                {tile === 0 ? 'CAMP' : tile === 24 ? '👑 24' : safeTiles.has(tile) ? `⭐ ${tile}` : tile}
              </span>
              <div className="flex items-center justify-center gap-1 flex-wrap mt-1">
                {playersHere.map(({ p, idx }) => (
                  <span
                    key={p.accId}
                    title={p.fullName}
                    className={`w-6 h-6 rounded-full border-2 shadow flex items-center justify-center text-[10px] font-black text-white ${
                      SEAT_COLORS[idx % SEAT_COLORS.length].badge
                    }`}
                  >
                    {p.fullName.slice(0, 1).toUpperCase()}
                  </span>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* 4-Card Hand */}
      {match.status === 'playing' && (
        <div className={`p-3.5 rounded-2xl border ${theme.boardSurfaceClass} space-y-2.5`}>
          <div className="flex items-center justify-between text-xs font-black">
            <span className="text-amber-300 flex items-center gap-1.5">
              <Crown className="w-4 h-4" />
              <span>आपके हाथ के जैकरू कार्ड्स ({isMyTurn ? 'आपकी बारी — कार्ड चलें!' : 'दूसरे खिलाड़ी की बारी...'})</span>
            </span>
          </div>
          <div className="grid grid-cols-4 gap-2.5">
            {myHand.map((cardVal, idx) => (
              <button
                key={`${idx}-${cardVal}`}
                type="button"
                disabled={!isMyTurn}
                onClick={() => onPlayCard(idx)}
                className={`py-3.5 px-2 rounded-2xl border-2 text-center transition cursor-pointer flex flex-col items-center justify-center gap-1 ${
                  isMyTurn
                    ? 'bg-white hover:-translate-y-1 hover:border-amber-400 border-amber-200 text-slate-950 shadow-lg'
                    : 'bg-white/20 border-white/20 text-white/50 cursor-not-allowed'
                }`}
              >
                <span className="text-xl font-black font-mono tabular-nums">{cardVal}</span>
                <span className="text-[10px] font-extrabold text-amber-700">
                  {cardVal === 6 ? '⭐ बोनस चांस' : cardVal === 8 ? '⚡ टर्बो +8' : `+${cardVal} कदम`}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

/* ============================================================================
 * 4. CRAZY ALPACA — MEADOW TRACK + STAMINA DASH CONTROLS
 * ==========================================================================*/
interface CrazyAlpacaBoardProps {
  match: MultiplayerGameMatch;
  currentUserAccId: string;
  isMyTurn: boolean;
  theme: GameRoomThemeSpec;
  onAlpacaMove: (moveType: 'trot' | 'dash' | 'hop') => void;
}

export const CrazyAlpacaBoard: React.FC<CrazyAlpacaBoardProps> = ({
  match,
  currentUserAccId,
  isMyTurn,
  theme,
  onAlpacaMove,
}) => {
  const state = JSON.parse(match.boardState || '{}') as {
    stamina?: Record<string, number>;
    log?: string;
  };
  const staminaMap = state.stamina || {};
  const myStamina = typeof staminaMap[currentUserAccId] === 'number' ? staminaMap[currentUserAccId] : 100;

  return (
    <div className="space-y-4">
      <div className={`p-3 rounded-2xl border ${theme.boardSurfaceClass} flex flex-wrap items-center justify-between gap-2 text-xs`}>
        <span className="font-bold">{state.log || '🦙 अपने अल्पाका को सबसे पहले 24/24 फिनिश लाइन पार कराएं!'}</span>
        <span className="px-2.5 py-1 rounded-lg bg-lime-400 text-slate-950 font-black tabular-nums flex items-center gap-1">
          <Activity className="w-3.5 h-3.5" />
          <span>आपका स्टैमिना: {myStamina}%</span>
        </span>
      </div>

      {/* Racing Lanes */}
      <div className={`p-3.5 rounded-2xl border ${theme.boardSurfaceClass} space-y-3`}>
        {match.players.map((p, idx) => {
          const pct = Math.min(100, Math.round((p.position / 24) * 100));
          const stam = typeof staminaMap[p.accId] === 'number' ? staminaMap[p.accId] : 100;
          const isMe = p.accId === currentUserAccId;
          return (
            <div key={p.accId} className="space-y-1">
              <div className="flex items-center justify-between text-xs font-bold tabular-nums">
                <span className="flex items-center gap-1.5 truncate">
                  <span>{idx === 0 ? '🦙' : idx === 1 ? '🦄' : '🐑'}</span>
                  <span className="truncate">{p.fullName}{isMe ? ' (आप)' : ''}</span>
                </span>
                <span className="text-amber-300 shrink-0">
                  {p.position}/24 · ⚡{stam}%
                </span>
              </div>
              <div className="h-8 rounded-xl bg-black/30 border border-white/20 relative overflow-hidden flex items-center px-2">
                <div
                  className={`absolute inset-y-0 left-0 transition-all duration-300 ${
                    isMe
                      ? 'bg-gradient-to-r from-lime-500 to-emerald-400'
                      : 'bg-gradient-to-r from-amber-500 to-orange-400'
                  }`}
                  style={{ width: `${Math.max(8, pct)}%` }}
                />
                <span className="relative z-10 text-[11px] font-black text-slate-950 bg-white/85 px-1.5 py-0.5 rounded-md ml-auto">
                  🏁 {pct}%
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Tactical Move Buttons */}
      {match.status === 'playing' && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <button
            type="button"
            disabled={!isMyTurn}
            onClick={() => onAlpacaMove('trot')}
            className="p-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-45 text-slate-950 font-black text-xs text-left cursor-pointer transition shadow"
          >
            <div className="flex items-center justify-between">
              <span>🌿 सेफ़ ट्रॉट (Trot)</span>
              <span className="font-mono">+20⚡</span>
            </div>
            <p className="text-[11px] font-bold text-slate-900/80 mt-0.5">+1 से 3 कदम + स्टैमिना रीचार्ज</p>
          </button>

          <button
            type="button"
            disabled={!isMyTurn || myStamina < 25}
            onClick={() => onAlpacaMove('dash')}
            className="p-3 rounded-2xl bg-amber-400 hover:bg-amber-300 disabled:opacity-45 text-slate-950 font-black text-xs text-left cursor-pointer transition shadow"
          >
            <div className="flex items-center justify-between">
              <span>⚡ टर्बो डैश (Dash)</span>
              <span className="font-mono">-25⚡</span>
            </div>
            <p className="text-[11px] font-bold text-slate-900/80 mt-0.5">+3 से 6 तेज़ छलांग!</p>
          </button>

          <button
            type="button"
            disabled={!isMyTurn || myStamina < 15}
            onClick={() => onAlpacaMove('hop')}
            className="p-3 rounded-2xl bg-rose-500 hover:bg-rose-400 disabled:opacity-45 text-white font-black text-xs text-left cursor-pointer transition shadow"
          >
            <div className="flex items-center justify-between">
              <span>💥 हॉप & पुश (Hop)</span>
              <span className="font-mono">-15⚡</span>
            </div>
            <p className="text-[11px] font-bold text-white/90 mt-0.5">+2..4 कदम व पास वाले को पीछे धकेलें</p>
          </button>
        </div>
      )}
    </div>
  );
};

/* ============================================================================
 * 5. LUDO CLUB SPRINT — 4-COLOR QUADRANT HEADER + 25-TILE PREMIUM TRACK
 * ==========================================================================*/
interface LudoClubBoardProps {
  match: MultiplayerGameMatch;
  isMyTurn: boolean;
  theme: GameRoomThemeSpec;
  onRollDice: () => void;
}

export const LudoClubBoard: React.FC<LudoClubBoardProps> = ({
  match,
  isMyTurn,
  theme,
  onRollDice,
}) => {
  const state = JSON.parse(match.boardState || '{}') as { lastDice?: number | null; log?: string };
  const safeTiles = new Set([0, 4, 10, 16, 22, 24]);

  return (
    <div className="space-y-4">
      <div className={`p-3 rounded-2xl border ${theme.boardSurfaceClass} flex flex-wrap items-center justify-between gap-2 text-xs`}>
        <span className="flex-1 min-w-0 font-bold">{state.log || 'पासा फेंकें (Roll Dice) और रेस जीतें!'}</span>
        {state.lastDice && <DiceFace3D value={state.lastDice} />}
      </div>

      {/* 4 Quadrant Color Home Status */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {match.players.map((p, idx) => (
          <div
            key={p.accId}
            className={`p-2.5 rounded-xl border ${theme.boardSurfaceClass} flex items-center justify-between gap-2 text-xs`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className={`w-4 h-4 rounded-full border shrink-0 ${SEAT_COLORS[idx % 4].badge}`} />
              <span className="font-black truncate">{p.fullName}</span>
            </div>
            <span className="font-mono font-black text-amber-300 tabular-nums shrink-0">{p.position}/24</span>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-5 sm:grid-cols-8 gap-2">
        {Array.from({ length: 25 }, (_, tile) => {
          const isSafe = safeTiles.has(tile);
          const playersHere = match.players
            .map((p, idx) => ({ p, idx }))
            .filter(({ p }) => p.position === tile);
          return (
            <div
              key={tile}
              className={`p-2 rounded-xl border text-center min-h-[56px] flex flex-col justify-between ${
                tile === 24
                  ? 'bg-amber-400/25 border-amber-300'
                  : isSafe
                  ? 'bg-emerald-500/20 border-emerald-300/50'
                  : 'bg-white/10 border-white/20'
              }`}
            >
              <span className="text-[10px] font-mono text-white/80 tabular-nums">
                {tile === 0 ? 'HOME' : tile === 24 ? '🏁 24' : isSafe ? `⭐ ${tile}` : tile}
              </span>
              <div className="flex items-center justify-center gap-1 flex-wrap mt-1">
                {playersHere.map(({ p, idx }) => (
                  <span
                    key={p.accId}
                    className={`w-6 h-6 rounded-full border-2 text-white text-[10px] font-black flex items-center justify-center shadow ${
                      SEAT_COLORS[idx % 4].badge
                    }`}
                    title={p.fullName}
                  >
                    {p.fullName.slice(0, 1).toUpperCase()}
                  </span>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {match.status === 'playing' && isMyTurn && (
        <button
          type="button"
          onClick={onRollDice}
          className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-500 hover:brightness-105 text-slate-950 font-black text-sm flex items-center justify-center gap-2 shadow-lg cursor-pointer transition"
        >
          <Dices className="w-5 h-5" />
          <span>पासा फेंकें (Roll Dice)</span>
        </button>
      )}
    </div>
  );
};

/* ============================================================================
 * 6. LUCKY BINGO 5x5 GLOWING PARTY GRID
 * ==========================================================================*/
function buildSeededBingoBoard(seedKey: string): number[] {
  const nums = Array.from({ length: 25 }, (_, i) => i + 1);
  let hash = 0;
  for (let i = 0; i < seedKey.length; i++) {
    hash = (hash * 31 + seedKey.charCodeAt(i)) >>> 0;
  }
  for (let i = nums.length - 1; i > 0; i--) {
    hash = (hash * 1664525 + 1013904223) >>> 0;
    const j = hash % (i + 1);
    const tmp = nums[i];
    nums[i] = nums[j];
    nums[j] = tmp;
  }
  return nums;
}

function countBingoLines(board: number[], markedSet: Set<number>): number {
  let lines = 0;
  for (let r = 0; r < 5; r++) {
    if ([0, 1, 2, 3, 4].every((c) => markedSet.has(board[r * 5 + c]))) lines++;
  }
  for (let c = 0; c < 5; c++) {
    if ([0, 1, 2, 3, 4].every((r) => markedSet.has(board[r * 5 + c]))) lines++;
  }
  if ([0, 1, 2, 3, 4].every((i) => markedSet.has(board[i * 5 + i]))) lines++;
  if ([0, 1, 2, 3, 4].every((i) => markedSet.has(board[i * 5 + (4 - i)]))) lines++;
  return lines;
}

interface LuckyBingoBoardProps {
  match: MultiplayerGameMatch;
  currentUserAccId: string;
  isMyTurn: boolean;
  theme: GameRoomThemeSpec;
  onCallNumber: (num: number) => void;
}

export const LuckyBingoBoard: React.FC<LuckyBingoBoardProps> = ({
  match,
  currentUserAccId,
  isMyTurn,
  theme,
  onCallNumber,
}) => {
  const state = JSON.parse(match.boardState || '{}') as { called?: number[]; log?: string };
  const called = state.called || [];
  const myBoard = buildSeededBingoBoard(currentUserAccId);
  const markedSet = new Set(called);
  const myLines = countBingoLines(myBoard, markedSet);
  const bingoLetters = ['B', 'I', 'N', 'G', 'O'];

  return (
    <div className="space-y-4">
      <div className={`p-3 rounded-2xl border ${theme.boardSurfaceClass} flex flex-wrap items-center justify-between gap-2 text-xs`}>
        <div className="flex items-center gap-1.5">
          {bingoLetters.map((ltr, idx) => (
            <span
              key={ltr}
              className={`w-7 h-7 rounded-lg font-black flex items-center justify-center ${
                idx < myLines ? 'bg-amber-400 text-slate-950 shadow' : 'bg-white/15 text-white/75'
              }`}
            >
              {ltr}
            </span>
          ))}
          <span className="ml-2 font-bold">{state.log || 'नंबर चुनें!'}</span>
        </div>
        <span className="font-mono font-black text-amber-300 tabular-nums">आपकी लाइनें: {myLines}/2</span>
      </div>

      <div className="max-w-sm mx-auto grid grid-cols-5 gap-2">
        {myBoard.map((num) => {
          const marked = markedSet.has(num);
          return (
            <button
              key={num}
              type="button"
              disabled={!isMyTurn || marked || match.status !== 'playing'}
              onClick={() => onCallNumber(num)}
              className={`h-13 rounded-xl font-mono font-black text-sm border-2 transition cursor-pointer tabular-nums ${
                marked
                  ? 'bg-gradient-to-br from-amber-300 to-orange-500 text-slate-950 border-amber-200 shadow-md scale-[0.98]'
                  : 'bg-white hover:bg-amber-50 border-slate-200 text-slate-900 shadow-sm'
              }`}
            >
              {num}
            </button>
          );
        })}
      </div>

      {called.length > 0 && (
        <div className="text-center text-[11px] text-white/80 font-mono tabular-nums">
          हालिया कॉल: {called.slice(-6).join(' · ')}
        </div>
      )}
    </div>
  );
};
