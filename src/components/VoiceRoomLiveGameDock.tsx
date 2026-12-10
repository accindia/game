import React, { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  Gamepad2,
  X,
  Bot,
  Users,
  RotateCcw,
  Dices,
  Brush,
  Mic,
  Search,
  Brain,
  Sparkles,
  Grid3X3,
  Zap,
  ChevronDown,
  ChevronUp,
  Trophy,
  Vote,
  CheckCircle2,
} from 'lucide-react';
import {
  Member,
  MultiplayerGameMatch,
  MultiplayerGameType,
  PartyRoom,
  PlayerProfile,
} from '../types';
import { ClubService } from '../services/clubService';
import { SoundFX } from '../utils/soundFx';
import { showToast } from '../utils/appFeedback';
import { apiUrl, wsUrl, isJsonResponse, probeBackendHealth, getCachedBackendAvailability } from '../utils/apiBase';
import {
  addBotFirestore,
  applyActionFirestore,
  BOT_ACC_ID,
  DRAW_WORD_BANK,
  getBotShapeStrokes,
  joinMatchFirestore,
  openMicGrabBuzzerFirestore,
  QUIZ_ANSWER_INDICES,
  rematchFirestore,
  runBotStepFirestore,
} from '../utils/firestoreGamesEngine';
import {
  DrawGuessBoard,
  MicGrabBoard,
  DiceFace3D,
  DrawStrokeSegment,
} from './RealTimeGameBoards';

const ROOM_MINI_GAMES: {
  id: MultiplayerGameType;
  label: string;
  accent: string;
  icon: React.ReactNode;
}[] = [
  { id: 'whos_spy', label: "Who's Spy", accent: 'from-sky-500 to-blue-600', icon: <Search className="w-3.5 h-3.5" /> },
  { id: 'draw_guess', label: 'Draw & Guess', accent: 'from-emerald-500 to-teal-600', icon: <Brush className="w-3.5 h-3.5" /> },
  { id: 'mic_grab', label: 'Mic Grab', accent: 'from-rose-500 to-pink-600', icon: <Mic className="w-3.5 h-3.5" /> },
  { id: 'ludo_sprint', label: 'Ludo Race', accent: 'from-purple-600 to-violet-700', icon: <Dices className="w-3.5 h-3.5" /> },
  { id: 'quiz_battle', label: 'Quiz Battle', accent: 'from-violet-600 to-fuchsia-600', icon: <Brain className="w-3.5 h-3.5" /> },
  { id: 'lucky_bingo', label: 'Bingo 5×5', accent: 'from-amber-500 to-orange-600', icon: <Sparkles className="w-3.5 h-3.5" /> },
  { id: 'tictactoe', label: 'Tic-Tac-Toe', accent: 'from-blue-600 to-indigo-700', icon: <Grid3X3 className="w-3.5 h-3.5" /> },
  { id: 'number_clash', label: 'Oh My Card', accent: 'from-lime-600 to-emerald-700', icon: <Zap className="w-3.5 h-3.5" /> },
];

const QUIZ_QUESTIONS = [
  { q: 'भारत में UPI किस संस्था द्वारा लॉन्च किया गया था?', options: ['RBI', 'NPCI', 'SEBI', 'SBI'], answerIndex: 1 },
  { q: 'कंप्यूटर मेमोरी की सबसे छोटी इकाई क्या होती है?', options: ['Byte', 'Nibble', 'Bit', 'KB'], answerIndex: 2 },
  { q: 'भारत का पहला सूर्य मिशन कौन-सा है?', options: ['चंद्रयान-3', 'आदित्य-L1', 'गगनयान', 'मंगलयान'], answerIndex: 1 },
  { q: 'HTML का पूरा नाम क्या है?', options: ['Hyper Text Markup Language', 'High Tech Modern Language', 'Home Tool Markup Link', 'Hyperlink Text Mode'], answerIndex: 0 },
  { q: 'भारत का राष्ट्रीय खेल दिवस किसकी याद में मनाया जाता है?', options: ['सचिन तेंदुलकर', 'मेजर ध्यानचंद', 'मिल्खा सिंह', 'कपिल देव'], answerIndex: 1 },
  { q: 'सौरमंडल का सबसे बड़ा ग्रह कौन-सा है?', options: ['शनि', 'मंगल', 'बृहस्पति', 'शुक्र'], answerIndex: 2 },
  { q: 'ISRO का मुख्यालय किस शहर में है?', options: ['श्रीहरिकोटा', 'बेंगलुरु', 'हैदराबाद', 'अहमदाबाद'], answerIndex: 1 },
  { q: '1 GB कितने MB के बराबर होता है?', options: ['512 MB', '1000 MB', '1024 MB', '2048 MB'], answerIndex: 2 },
  { q: 'HTTPS में अक्षर "S" का क्या अर्थ है?', options: ['Speed', 'Secure', 'Server', 'System'], answerIndex: 1 },
  { q: 'विटामिन C की कमी से कौन-सा रोग होता है?', options: ['बेरी-बेरी', 'स्कर्वी', 'रिकेट्स', 'रतौंधी'], answerIndex: 1 },
  { q: 'QR कोड का पूरा नाम क्या है?', options: ['Quick Response', 'Quality Rate', 'Quick Register', 'Query Read'], answerIndex: 0 },
  { q: 'शतरंज बोर्ड में कुल कितने वर्ग होते हैं?', options: ['48', '56', '64', '72'], answerIndex: 2 },
];

const SPY_PAIRS = [
  { civilian: 'आम (Mango)', spy: 'पपीता (Papaya)' },
  { civilian: 'चाय (Tea)', spy: 'कॉफ़ी (Coffee)' },
  { civilian: 'क्रिकेट (Cricket)', spy: 'फ़ुटबॉल (Football)' },
  { civilian: 'ताजमहल (Taj Mahal)', spy: 'लाल क़िला (Red Fort)' },
  { civilian: 'मोबाइल फ़ोन', spy: 'टैबलेट' },
  { civilian: 'ट्रेन (Train)', spy: 'मेट्रो (Metro)' },
  { civilian: 'समोसा (Samosa)', spy: 'कचौड़ी (Kachori)' },
  { civilian: 'दिवाली (Diwali)', spy: 'होली (Holi)' },
  { civilian: 'लैपटॉप (Laptop)', spy: 'डेस्कटॉप (Desktop)' },
  { civilian: 'गंगा नदी', spy: 'यमुना नदी' },
];

function buildSeededBingoBoard(seedKey: string): number[] {
  const nums = Array.from({ length: 25 }, (_, i) => i + 1);
  let hash = 0;
  for (let i = 0; i < seedKey.length; i++) hash = (hash * 31 + seedKey.charCodeAt(i)) >>> 0;
  for (let i = nums.length - 1; i > 0; i--) {
    hash = (hash * 1664525 + 1013904223) >>> 0;
    const j = hash % (i + 1);
    const tmp = nums[i];
    nums[i] = nums[j];
    nums[j] = tmp;
  }
  return nums;
}

interface VoiceRoomLiveGameDockProps {
  room: PartyRoom;
  currentUser: Member | null;
  playerProfile: PlayerProfile | null;
  onRequireLogin: () => void;
  onProfileUpdated: (profile: PlayerProfile) => void;
  onLaunchRoomGame: (gameType: MultiplayerGameType | null, withBot?: boolean) => Promise<void>;
}

export const VoiceRoomLiveGameDock: React.FC<VoiceRoomLiveGameDockProps> = ({
  room,
  currentUser,
  playerProfile,
  onRequireLogin,
  onProfileUpdated,
  onLaunchRoomGame,
}) => {
  const [matches, setMatches] = useState<MultiplayerGameMatch[]>([]);
  const [expanded, setExpanded] = useState(true);
  const [showPicker, setShowPicker] = useState(false);
  const [spyClue, setSpyClue] = useState('');
  const [liveStroke, setLiveStroke] = useState<{ matchId: string; segment: DrawStrokeSegment; ts: number } | null>(null);
  const [rewardedIds, setRewardedIds] = useState<Record<string, boolean>>({});
  const [backendAvailable, setBackendAvailable] = useState<boolean | null>(() => getCachedBackendAvailability());
  const wsRef = useRef<WebSocket | null>(null);

  const upsertMatch = (updated: MultiplayerGameMatch) => {
    setMatches((prev) =>
      prev.some((m) => m.id === updated.id)
        ? prev.map((m) => (m.id === updated.id ? updated : m))
        : [updated, ...prev]
    );
  };

  useEffect(() => {
    let closed = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    const unsubFirestore = ClubService.subscribeToGameMatches((fsMatches) => {
      if (closed) return;
      if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
        setMatches(fsMatches);
      }
    });

    const connect = () => {
      if (closed) return;
      const targetWs = wsUrl('/ws/games');
      if (!targetWs) return;
      const socket = new WebSocket(targetWs);
      wsRef.current = socket;
      socket.onmessage = (ev) => {
        if (closed) return;
        try {
          const msg = JSON.parse(ev.data) as {
            type?: string;
            matches?: MultiplayerGameMatch[];
            match?: MultiplayerGameMatch;
            matchId?: string;
            segment?: DrawStrokeSegment;
          };
          if (msg.type === 'matches:sync' && Array.isArray(msg.matches)) {
            setMatches(msg.matches);
          } else if (msg.type === 'match:update' && msg.match) {
            upsertMatch(msg.match);
          } else if (msg.type === 'draw:stroke' && msg.matchId && msg.segment) {
            setLiveStroke({ matchId: msg.matchId, segment: msg.segment, ts: Date.now() });
          }
        } catch {}
      };
      socket.onclose = () => {
        if (!closed) reconnectTimer = setTimeout(connect, 3000);
      };
    };

    probeBackendHealth().then((available) => {
      if (closed) return;
      setBackendAvailable(available);
      if (!available) return;
      fetch(apiUrl('/api/games/matches'))
        .then((r) => (r.ok && isJsonResponse(r) ? r.json() : null))
        .then((d: { ok?: boolean; matches?: MultiplayerGameMatch[] } | null) => {
          if (!closed && d?.ok && Array.isArray(d.matches)) setMatches(d.matches);
        })
        .catch(() => {});
      connect();
    });

    return () => {
      closed = true;
      unsubFirestore();
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (wsRef.current) wsRef.current.close();
    };
  }, []);

  const roomMatch = room.activeGameMatchId
    ? matches.find((m) => m.id === room.activeGameMatchId) || null
    : null;

  useEffect(() => {
    if (!roomMatch || !currentUser || roomMatch.status !== 'finished') return;
    if (rewardedIds[roomMatch.id]) return;
    if (!roomMatch.players.some((p) => p.accId === currentUser.accId)) return;

    setRewardedIds((prev) => ({ ...prev, [roomMatch.id]: true }));
    const isWin = roomMatch.winnerAccId === currentUser.accId;
    ClubService.awardXpAndCoins(
      currentUser,
      isWin ? roomMatch.prizeXp : 20,
      isWin ? roomMatch.prizeCoins : 10,
      { gamesPlayed: 1, wins: isWin ? 1 : 0 },
      isWin ? 'first_win' : undefined
    ).then(({ profile, leveledUp }) => {
      onProfileUpdated(profile);
      if (isWin) {
        SoundFX.win();
        try {
          confetti({ particleCount: 60, spread: 70, origin: { y: 0.65 } });
        } catch {}
      }
      if (leveledUp) SoundFX.levelUp();
    });
  }, [roomMatch?.id, roomMatch?.status, roomMatch?.winnerAccId]);

  // Host-only Firestore automation for Voice Room live games on static hosting
  useEffect(() => {
    if (backendAvailable !== false || !roomMatch || !currentUser) return;
    if (roomMatch.status !== 'playing') return;
    if (roomMatch.hostAccId !== currentUser.accId) return;

    const hasBot = roomMatch.players.some((p) => p.accId === BOT_ACC_ID);
    let timer: ReturnType<typeof setTimeout> | null = null;

    if (roomMatch.gameType === 'mic_grab') {
      try {
        const st = JSON.parse(roomMatch.boardState) as { phase?: string; grabbedByAccId?: string };
        if (st.phase === 'ready') {
          timer = setTimeout(() => {
            void openMicGrabBuzzerFirestore(roomMatch.id);
          }, 1500);
        } else if (hasBot && st.phase === 'open') {
          timer = setTimeout(() => {
            void runBotStepFirestore(roomMatch.id);
          }, 1850);
        } else if (hasBot && st.phase === 'answering' && st.grabbedByAccId === BOT_ACC_ID) {
          timer = setTimeout(() => {
            void runBotStepFirestore(roomMatch.id);
          }, 1300);
        }
      } catch {}
    } else if (hasBot) {
      let delayMs: number | null = null;
      try {
        if (
          (roomMatch.gameType === 'tictactoe' ||
            roomMatch.gameType === 'ludo_sprint' ||
            roomMatch.gameType === 'lucky_bingo') &&
          roomMatch.currentTurnAccId === BOT_ACC_ID
        ) {
          delayMs = 650;
        } else if (roomMatch.gameType === 'number_clash') {
          const st = JSON.parse(roomMatch.boardState) as { picks?: Record<string, number[]> };
          if ((st.picks?.[BOT_ACC_ID]?.length || 0) < (roomMatch.round || 1)) delayMs = 700;
        } else if (roomMatch.gameType === 'quiz_battle') {
          const st = JSON.parse(roomMatch.boardState) as { answers?: Record<string, number[]> };
          if ((st.answers?.[BOT_ACC_ID]?.length || 0) < QUIZ_ANSWER_INDICES.length) delayMs = 950;
        } else if (roomMatch.gameType === 'whos_spy') {
          const st = JSON.parse(roomMatch.boardState) as {
            phase?: string;
            clues?: { accId: string }[];
            votes?: Record<string, string>;
          };
          if (
            (st.phase === 'clue' && !(st.clues || []).some((c) => c.accId === BOT_ACC_ID)) ||
            (st.phase === 'vote' && !st.votes?.[BOT_ACC_ID])
          ) {
            delayMs = 850;
          }
        } else if (roomMatch.gameType === 'draw_guess') {
          const st = JSON.parse(roomMatch.boardState) as {
            wordIdx: number;
            drawerSlot: number;
            strokes: DrawStrokeSegment[];
          };
          const drawerAccId = roomMatch.players[st.drawerSlot % roomMatch.players.length]?.accId;
          const word = DRAW_WORD_BANK[st.wordIdx % DRAW_WORD_BANK.length];
          if (drawerAccId === BOT_ACC_ID) {
            if ((st.strokes || []).length < getBotShapeStrokes(word.id).length) delayMs = 650;
          } else if ((st.strokes || []).length >= 5) {
            delayMs = 2600;
          }
        }
      } catch {}

      if (delayMs !== null) {
        timer = setTimeout(() => {
          void runBotStepFirestore(roomMatch.id);
        }, delayMs);
      }
    }

    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [
    backendAvailable,
    roomMatch?.id,
    roomMatch?.status,
    roomMatch?.updatedAt,
    roomMatch?.boardState,
    roomMatch?.currentTurnAccId,
    roomMatch?.round,
    currentUser?.accId,
  ]);

  const sendAction = async (actionType: string, payload: Record<string, unknown>) => {
    if (!roomMatch || !currentUser) return;
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'match:action',
          matchId: roomMatch.id,
          accId: currentUser.accId,
          actionType,
          payload,
        })
      );
      return;
    }
    if (backendAvailable === false) {
      const res = await applyActionFirestore(roomMatch.id, currentUser.accId, actionType, payload);
      if (res.match) {
        upsertMatch(res.match);
      } else if (res.error) {
        showToast(res.error, 'warning');
      }
      return;
    }
    await fetch(apiUrl(`/api/games/${encodeURIComponent(roomMatch.id)}/action`), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ accId: currentUser.accId, actionType, payload }),
    }).catch(() => {});
  };

  const joinRoomMatch = async () => {
    if (!currentUser) {
      onRequireLogin();
      return;
    }
    if (!roomMatch) return;
    if (backendAvailable === false) {
      const res = await joinMatchFirestore(roomMatch.id, {
        accId: currentUser.accId,
        fullName: currentUser.fullName,
        level: playerProfile?.level || 1,
        avatarUrl: currentUser.avatarUrl || '',
      });
      if (res.match) {
        SoundFX.tap();
        upsertMatch(res.match);
      } else if (res.error) {
        showToast(res.error, 'warning');
      }
      return;
    }
    const res = await fetch(apiUrl(`/api/games/${encodeURIComponent(roomMatch.id)}/join`), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        accId: currentUser.accId,
        fullName: currentUser.fullName,
        level: playerProfile?.level || 1,
        avatarUrl: currentUser.avatarUrl || '',
      }),
    }).catch(() => null);
    if (res?.ok && isJsonResponse(res)) SoundFX.tap();
  };

  const addBotToRoomMatch = async () => {
    if (!currentUser || !roomMatch) return;
    if (backendAvailable === false) {
      const res = await addBotFirestore(roomMatch.id, currentUser.accId);
      if (res.match) {
        SoundFX.tap();
        upsertMatch(res.match);
      } else if (res.error) {
        showToast(res.error, 'warning');
      }
      return;
    }
    await fetch(apiUrl(`/api/games/${encodeURIComponent(roomMatch.id)}/bot`), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ accId: currentUser.accId }),
    }).catch(() => {});
    SoundFX.tap();
  };

  const rematchRoomMatch = async () => {
    if (!currentUser || !roomMatch) return;
    setRewardedIds((prev) => {
      const next = { ...prev };
      delete next[roomMatch.id];
      return next;
    });
    if (backendAvailable === false) {
      const res = await rematchFirestore(roomMatch.id, currentUser.accId);
      if (res.match) {
        SoundFX.tap();
        upsertMatch(res.match);
      } else if (res.error) {
        showToast(res.error, 'warning');
      }
      return;
    }
    await fetch(apiUrl(`/api/games/${encodeURIComponent(roomMatch.id)}/rematch`), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ accId: currentUser.accId }),
    }).catch(() => {});
    SoundFX.tap();
  };

  const isHost = Boolean(currentUser && currentUser.accId === room.hostAccId);

  if (!roomMatch) {
    return (
      <div className="rounded-2xl bg-slate-950/60 border border-white/20 backdrop-blur-md p-2.5 sm:p-3 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-black text-amber-200">
            <Gamepad2 className="w-4 h-4 text-emerald-300 shrink-0" />
            <span>वॉइस रूम के साथ लाइव मल्टीप्लेयर खेलें</span>
          </div>
          <button
            type="button"
            onClick={() => {
              if (!currentUser) {
                onRequireLogin();
                return;
              }
              setShowPicker((v) => !v);
            }}
            className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-500 hover:brightness-110 text-slate-950 text-[11px] font-black cursor-pointer shadow"
          >
            {showPicker ? 'बंद करें' : '🎮 रूम में गेम शुरू करें'}
          </button>
        </div>

        {showPicker && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-1 animate-fadeIn">
            {ROOM_MINI_GAMES.map((g) => (
              <div
                key={g.id}
                className="rounded-xl bg-white/10 border border-white/15 p-2 flex flex-col justify-between gap-1.5"
              >
                <div className="flex items-center gap-1.5 text-white text-[11px] font-black">
                  <span className={`w-6 h-6 rounded-lg bg-gradient-to-br ${g.accent} flex items-center justify-center shrink-0`}>
                    {g.icon}
                  </span>
                  <span className="truncate">{g.label}</span>
                </div>
                <div className="grid grid-cols-2 gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setShowPicker(false);
                      void onLaunchRoomGame(g.id, false);
                    }}
                    className="py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-[10px] font-black cursor-pointer"
                  >
                    मल्टीप्लेयर
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowPicker(false);
                      void onLaunchRoomGame(g.id, true);
                    }}
                    className="py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white text-[10px] font-bold cursor-pointer"
                  >
                    + AI
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  const inMatch = Boolean(currentUser && roomMatch.players.some((p) => p.accId === currentUser.accId));
  const isMyTurn = Boolean(currentUser && roomMatch.currentTurnAccId === currentUser.accId);
  const myIdx = currentUser ? roomMatch.players.findIndex((p) => p.accId === currentUser.accId) : -1;
  const winner = roomMatch.players.find((p) => p.accId === roomMatch.winnerAccId);

  return (
    <div className="rounded-2xl bg-white text-slate-900 border-2 border-amber-300 shadow-2xl overflow-hidden">
      {/* Dock Header */}
      <div className="px-3.5 py-2.5 bg-gradient-to-r from-indigo-900 via-violet-900 to-fuchsia-900 text-white flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Gamepad2 className="w-4 h-4 text-amber-300 shrink-0" />
          <span className="text-xs sm:text-sm font-black truncate">{roomMatch.title}</span>
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/15 font-bold shrink-0">
            {roomMatch.players.length}/{roomMatch.maxPlayers} खिलाड़ी
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {roomMatch.status === 'finished' && inMatch && (
            <button
              type="button"
              onClick={rematchRoomMatch}
              className="px-2.5 py-1 rounded-lg bg-amber-400 text-slate-950 text-[11px] font-black flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>रीमैच</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="p-1 rounded-lg bg-white/15 hover:bg-white/25 cursor-pointer"
            title={expanded ? 'छोटा करें' : 'बड़ा करें'}
          >
            {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
          {(isHost || roomMatch.hostAccId === currentUser?.accId) && (
            <button
              type="button"
              onClick={() => void onLaunchRoomGame(null)}
              className="p-1 rounded-lg bg-rose-500/80 hover:bg-rose-500 text-white cursor-pointer"
              title="रूम गेम बंद करें"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {expanded && (
        <div className="p-3 sm:p-4 space-y-3">
          {/* Player Scores */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap gap-1.5">
              {roomMatch.players.map((p, idx) => (
                <span
                  key={p.accId}
                  className={`px-2.5 py-1 rounded-xl border font-bold ${
                    roomMatch.currentTurnAccId === p.accId && roomMatch.status === 'playing'
                      ? 'bg-blue-50 border-[#2874f0] text-[#2874f0]'
                      : 'bg-slate-50 border-slate-200 text-slate-800'
                  }`}
                >
                  #{idx + 1} {p.fullName} · <strong>{p.score}</strong>
                </span>
              ))}
            </div>
            {roomMatch.status === 'finished' && (
              <span className="px-2.5 py-1 rounded-xl bg-emerald-100 text-emerald-800 font-black flex items-center gap-1">
                <Trophy className="w-3.5 h-3.5" />
                {winner ? `विजेता: ${winner.fullName}` : 'ड्रॉ'}
              </span>
            )}
          </div>

          {!inMatch && roomMatch.status === 'waiting' && (
            <button
              type="button"
              onClick={joinRoomMatch}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer shadow"
            >
              <Users className="w-4 h-4" />
              <span>⚡ इस रूम गेम में अभी जॉइन करें (माइक चालू रहेगा)</span>
            </button>
          )}

          {roomMatch.status === 'waiting' && inMatch && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-amber-950">रूम में बैठे अन्य दोस्तों के जॉइन करने का इंतज़ार...</span>
              <button
                type="button"
                onClick={addBotToRoomMatch}
                className="px-3 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white font-black flex items-center gap-1 cursor-pointer"
              >
                <Bot className="w-3.5 h-3.5" />
                <span>AI बॉट से अभी शुरू करें</span>
              </button>
            </div>
          )}

          {roomMatch.status !== 'waiting' && inMatch && currentUser && (
            <>
              {roomMatch.gameType === 'draw_guess' && (
                <DrawGuessBoard
                  match={roomMatch}
                  currentUserAccId={currentUser.accId}
                  liveExtraStroke={liveStroke}
                  batchFirestoreMode={backendAvailable === false}
                  onSendStroke={(segment) => void sendAction('draw_stroke', { segment })}
                  onSendStrokeBatch={(segments) => void sendAction('draw_stroke_batch', { segments })}
                  onClearCanvas={() => void sendAction('draw_clear', {})}
                  onSubmitGuess={(guess) => void sendAction('draw_guess', { guess })}
                />
              )}

              {roomMatch.gameType === 'mic_grab' && (
                <MicGrabBoard
                  match={roomMatch}
                  currentUserAccId={currentUser.accId}
                  questions={QUIZ_QUESTIONS}
                  onGrabMic={() => void sendAction('mic_grab_press', {})}
                  onAnswerQuestion={(optionIndex) => void sendAction('mic_answer', { optionIndex })}
                />
              )}

              {roomMatch.gameType === 'tictactoe' && (() => {
                const st = JSON.parse(roomMatch.boardState) as { cells: (string | null)[]; winLine: number[] | null };
                return (
                  <div className="max-w-[230px] mx-auto grid grid-cols-3 gap-2">
                    {st.cells.map((c, idx) => (
                      <button
                        key={idx}
                        type="button"
                        disabled={!isMyTurn || c !== null || roomMatch.status !== 'playing'}
                        onClick={() => {
                          SoundFX.tap();
                          void sendAction('ttt_move', { cellIndex: idx });
                        }}
                        className={`h-16 rounded-xl text-2xl font-black border-2 cursor-pointer ${
                          st.winLine?.includes(idx)
                            ? 'bg-emerald-100 border-emerald-500 text-emerald-700'
                            : c === 'X'
                            ? 'bg-blue-50 border-blue-200 text-[#2874f0]'
                            : c === 'O'
                            ? 'bg-rose-50 border-rose-200 text-rose-600'
                            : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {c || ''}
                      </button>
                    ))}
                  </div>
                );
              })()}

              {roomMatch.gameType === 'ludo_sprint' && (() => {
                const st = JSON.parse(roomMatch.boardState) as { lastDice: number | null; log: string };
                return (
                  <div className="space-y-2.5">
                    <div className="p-2.5 rounded-xl bg-slate-900 text-white text-xs flex items-center justify-between gap-2">
                      <span>{st.log}</span>
                      {st.lastDice && <DiceFace3D value={st.lastDice} />}
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      {roomMatch.players.map((p) => (
                        <div key={p.accId} className="p-2 rounded-xl bg-slate-50 border border-slate-200">
                          <div className="flex justify-between font-bold">
                            <span className="truncate">{p.fullName}</span>
                            <span>{p.position}/24</span>
                          </div>
                          <div className="h-2 bg-slate-200 rounded-full mt-1 overflow-hidden">
                            <div className="h-full bg-emerald-500" style={{ width: `${(p.position / 24) * 100}%` }} />
                          </div>
                        </div>
                      ))}
                    </div>
                    {isMyTurn && roomMatch.status === 'playing' && (
                      <button
                        type="button"
                        onClick={() => {
                          SoundFX.dice();
                          void sendAction('ludo_roll', {});
                        }}
                        className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer"
                      >
                        🎲 पासा फेंकें (Roll Dice)
                      </button>
                    )}
                  </div>
                );
              })()}

              {roomMatch.gameType === 'quiz_battle' && (() => {
                const st = JSON.parse(roomMatch.boardState) as { answers: Record<string, number[]> };
                const ans = st.answers[currentUser.accId] || [];
                const q = QUIZ_QUESTIONS[ans.length];
                return q && roomMatch.status === 'playing' ? (
                  <div className="space-y-2">
                    <p className="text-xs font-bold text-[#2874f0]">सवाल {ans.length + 1}/{QUIZ_QUESTIONS.length}</p>
                    <p className="text-sm font-black">{q.q}</p>
                    <div className="grid grid-cols-2 gap-2">
                      {q.options.map((opt, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            SoundFX.tap();
                            void sendAction('quiz_answer', { optionIndex: idx });
                          }}
                          className="p-2.5 rounded-xl bg-slate-50 hover:bg-blue-50 border border-slate-200 text-left text-xs font-bold cursor-pointer"
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="p-3 rounded-xl bg-emerald-50 text-center text-xs font-bold text-emerald-900">
                    <CheckCircle2 className="w-5 h-5 mx-auto text-emerald-600 mb-1" />
                    क्विज़ पूरा हुआ!
                  </div>
                );
              })()}

              {roomMatch.gameType === 'lucky_bingo' && (() => {
                const st = JSON.parse(roomMatch.boardState) as { called: number[]; log: string };
                const board = buildSeededBingoBoard(currentUser.accId);
                const marked = new Set(st.called || []);
                return (
                  <div className="space-y-2">
                    <p className="text-xs font-bold text-slate-700">{st.log}</p>
                    <div className="max-w-[280px] mx-auto grid grid-cols-5 gap-1.5">
                      {board.map((num) => (
                        <button
                          key={num}
                          type="button"
                          disabled={!isMyTurn || marked.has(num) || roomMatch.status !== 'playing'}
                          onClick={() => {
                            SoundFX.tap();
                            void sendAction('bingo_call', { number: num });
                          }}
                          className={`h-9 rounded-lg font-mono font-black text-xs border cursor-pointer ${
                            marked.has(num)
                              ? 'bg-amber-400 text-slate-950 border-amber-300'
                              : 'bg-slate-50 hover:bg-violet-50 border-slate-200'
                          }`}
                        >
                          {num}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })()}

              {roomMatch.gameType === 'whos_spy' && (() => {
                const st = JSON.parse(roomMatch.boardState) as {
                  pairIdx: number;
                  spySlot: number;
                  clues: { accId: string; name: string; text: string }[];
                  votes: Record<string, string>;
                  phase: 'clue' | 'vote';
                };
                const pair = SPY_PAIRS[st.pairIdx % SPY_PAIRS.length];
                const isSpy = myIdx !== -1 && myIdx === st.spySlot % roomMatch.players.length;
                return (
                  <div className="space-y-2.5 text-xs">
                    <div className="p-2.5 rounded-xl bg-slate-900 text-white font-black">
                      आपका शब्द: <span className="text-amber-300">{isSpy ? pair.spy : pair.civilian}</span>
                    </div>
                    {st.phase === 'clue' && roomMatch.status === 'playing' && !st.clues.some((c) => c.accId === currentUser.accId) && (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (!spyClue.trim()) return;
                          void sendAction('spy_clue', { clue: spyClue.trim() });
                          setSpyClue('');
                        }}
                        className="flex gap-2"
                      >
                        <input
                          type="text"
                          value={spyClue}
                          onChange={(e) => setSpyClue(e.target.value)}
                          placeholder="1-लाइन सुराग लिखें..."
                          className="flex-1 px-2.5 py-1.5 rounded-xl border border-slate-300"
                        />
                        <button type="submit" className="px-3 py-1.5 rounded-xl bg-[#2874f0] text-white font-black cursor-pointer">
                          भेजें
                        </button>
                      </form>
                    )}
                    {st.clues.map((c, idx) => (
                      <p key={idx} className="bg-slate-50 p-2 rounded-lg border border-slate-200">
                        <strong>{c.name}:</strong> {c.text}
                      </p>
                    ))}
                    {st.phase === 'vote' && roomMatch.status === 'playing' && !st.votes[currentUser.accId] && (
                      <div className="flex flex-wrap gap-1.5">
                        {roomMatch.players.map((p) => (
                          <button
                            key={p.accId}
                            type="button"
                            onClick={() => void sendAction('spy_vote', { targetAccId: p.accId })}
                            className="px-3 py-1.5 rounded-xl bg-rose-600 text-white font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <Vote className="w-3.5 h-3.5" />
                            <span>{p.fullName}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}

              {roomMatch.gameType === 'number_clash' && (() => {
                const st = JSON.parse(roomMatch.boardState) as { picks: Record<string, number[]>; history: string[] };
                const mine = st.picks[currentUser.accId] || [];
                const picked = mine.length >= (roomMatch.round || 1);
                return (
                  <div className="space-y-2">
                    <p className="text-xs font-bold">राउंड {roomMatch.round || 1}/5 — कार्ड नंबर चुनें:</p>
                    <div className="grid grid-cols-5 gap-1.5">
                      {Array.from({ length: 15 }, (_, i) => i + 1).map((n) => (
                        <button
                          key={n}
                          type="button"
                          disabled={mine.includes(n) || picked || roomMatch.status !== 'playing'}
                          onClick={() => {
                            SoundFX.tap();
                            void sendAction('clash_pick', { number: n });
                          }}
                          className={`py-2 rounded-lg font-mono font-black text-xs border cursor-pointer ${
                            mine.includes(n) ? 'bg-slate-100 text-slate-400 line-through' : 'bg-white hover:bg-rose-50 border-slate-300'
                          }`}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })()}
            </>
          )}

          {roomMatch.status !== 'waiting' && !inMatch && (
            <p className="text-xs text-slate-600 text-center py-2">
              रूम में लाइव मैच चल रहा है — रीमैच में आप जुड़ सकते हैं या नया रूम गेम शुरू करें।
            </p>
          )}
        </div>
      )}
    </div>
  );
};
