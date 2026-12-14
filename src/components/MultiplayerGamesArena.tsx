import React, { useState, useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import {
  Gamepad2,
  Users,
  Dices,
  Brain,
  Grid3X3,
  Zap,
  ArrowLeft,
  Bot,
  CheckCircle2,
  Search,
  Sparkles,
  Brush,
  Mic,
  RotateCcw,
  Copy,
  Wifi,
  Palette,
  Rocket,
  Crown,
  KeyRound,
  Lock,
  Layers,
} from 'lucide-react';
import {
  CustomGameRoomDesign,
  GameRoomVariant,
  Member,
  MultiplayerGameMatch,
  PlayerProfile,
} from '../types';
import { ClubService } from '../services/clubService';
import { SoundFX } from '../utils/soundFx';
import { showToast } from '../utils/appFeedback';
import { apiUrl, wsUrl, isJsonResponse, probeBackendHealth } from '../utils/apiBase';
import {
  DEDICATED_GAMES,
  GAME_ROOM_THEMES,
  getDedicatedGameSpec,
  getMatchRoomDesign,
  getMatchVariant,
  loadSavedRoomDesign,
  resolveBaseGameType,
} from '../utils/gameCatalog';
import {
  applyActionFirestore,
  applyMatchActionPure,
  addBotFirestore,
  BOT_ACC_ID,
  buildFreshMatchObject,
  createMatchFirestore,
  DRAW_WORD_BANK,
  getBotShapeStrokes,
  joinMatchFirestore,
  openMicGrabBuzzerFirestore,
  quickMatchFirestore,
  QUIZ_ANSWER_INDICES,
  rematchFirestore,
  runBotStepFirestore,
  sendChatFirestore,
  startWaitingMatchFirestore,
} from '../utils/firestoreGamesEngine';
import {
  DrawGuessBoard,
  MicGrabBoard,
  MatchLiveChatBar,
  DrawStrokeSegment,
} from './RealTimeGameBoards';
import {
  CrazyAlpacaBoard,
  JackarooBoard,
  LudoClubBoard,
  LuckyBingoBoard,
  OhMyCardBoard,
  SocialDeductionBoard,
  SPY_WORD_PAIRS,
} from './DedicatedGameBoards';
import { GameRoomDesignerModal } from './GameRoomDesignerModal';

interface MultiplayerGamesArenaProps {
  currentUser: Member | null;
  playerProfile: PlayerProfile | null;
  initialGame?: GameRoomVariant | null;
  onRequireLogin: () => void;
  onProfileUpdated: (profile: PlayerProfile) => void;
}

const QUIZ_QUESTIONS = [
  {
    q: 'भारत में UPI (Unified Payments Interface) किस संस्था द्वारा लॉन्च किया गया था?',
    options: ['RBI', 'NPCI', 'SEBI', 'SBI'],
    answerIndex: 1,
  },
  {
    q: 'कंप्यूटर मेमोरी की सबसे छोटी इकाई क्या होती है?',
    options: ['बाइट (Byte)', 'निबल (Nibble)', 'बिट (Bit)', 'किलोबाइट'],
    answerIndex: 2,
  },
  {
    q: 'भारत का पहला सूर्य मिशन कौन-सा है?',
    options: ['चंद्रयान-3', 'आदित्य-L1', 'गगनयान', 'मंगलयान'],
    answerIndex: 1,
  },
  {
    q: 'HTML का पूरा नाम क्या है?',
    options: [
      'Hyper Text Markup Language',
      'High Tech Modern Language',
      'Home Tool Markup Link',
      'Hyperlink Text Mode',
    ],
    answerIndex: 0,
  },
  {
    q: 'भारत का राष्ट्रीय खेल दिवस किसकी याद में मनाया जाता है?',
    options: ['सचिन तेंदुलकर', 'मेजर ध्यानचंद', 'मिल्खा सिंह', 'कपिल देव'],
    answerIndex: 1,
  },
  {
    q: 'सौरमंडल का सबसे बड़ा ग्रह कौन-सा है?',
    options: ['शनि (Saturn)', 'मंगल (Mars)', 'बृहस्पति (Jupiter)', 'शुक्र (Venus)'],
    answerIndex: 2,
  },
  {
    q: 'ISRO (भारतीय अंतरिक्ष अनुसंधान संगठन) का मुख्यालय किस शहर में है?',
    options: ['श्रीहरिकोटा', 'बेंगलुरु', 'हैदराबाद', 'अहमदाबाद'],
    answerIndex: 1,
  },
  {
    q: '1 गीगाबाइट (GB) कितने मेगाबाइट (MB) के बराबर होता है?',
    options: ['512 MB', '1000 MB', '1024 MB', '2048 MB'],
    answerIndex: 2,
  },
  {
    q: 'HTTPS में अक्षर "S" का क्या अर्थ है?',
    options: ['Speed', 'Secure', 'Server', 'System'],
    answerIndex: 1,
  },
  {
    q: 'विटामिन C की कमी से मुख्य रूप से कौन-सा रोग होता है?',
    options: ['बेरी-बेरी', 'स्कर्वी (Scurvy)', 'रिकेट्स', 'रतौंधी'],
    answerIndex: 1,
  },
  {
    q: 'भारत में डिजिटल भुगतान के लिए QR कोड का पूरा नाम क्या है?',
    options: ['Quick Response', 'Quality Rate', 'Quick Register', 'Query Read'],
    answerIndex: 0,
  },
  {
    q: 'शतरंज (Chess) के बोर्ड में कुल कितने वर्ग (Squares) होते हैं?',
    options: ['48', '56', '64', '72'],
    answerIndex: 2,
  },
];

function getVariantIcon(variant: GameRoomVariant): React.ReactNode {
  switch (variant) {
    case 'whos_spy':
      return <Search className="w-5 h-5" />;
    case 'space_werewolf':
      return <Rocket className="w-5 h-5" />;
    case 'number_clash':
      return <Layers className="w-5 h-5" />;
    case 'ludo_sprint':
      return <Dices className="w-5 h-5" />;
    case 'draw_guess':
      return <Brush className="w-5 h-5" />;
    case 'lucky_bingo':
      return <Sparkles className="w-5 h-5" />;
    case 'mic_grab':
      return <Mic className="w-5 h-5" />;
    case 'crazy_alpaca':
      return <Zap className="w-5 h-5" />;
    case 'jackaroo':
      return <Crown className="w-5 h-5" />;
    case 'quiz_battle':
      return <Brain className="w-5 h-5" />;
    case 'tictactoe':
    default:
      return <Grid3X3 className="w-5 h-5" />;
  }
}

function checkTicTacToeWinner(cells: (string | null)[]): {
  winnerSymbol: string | null;
  line: number[] | null;
  isDraw: boolean;
} {
  const lines = [
    [0, 1, 2],
    [3, 4, 5],
    [6, 7, 8],
    [0, 3, 6],
    [1, 4, 7],
    [2, 5, 8],
    [0, 4, 8],
    [2, 4, 6],
  ];
  for (const l of lines) {
    const [a, b, c] = l;
    if (cells[a] && cells[a] === cells[b] && cells[a] === cells[c]) {
      return { winnerSymbol: cells[a], line: l, isDraw: false };
    }
  }
  return { winnerSymbol: null, line: null, isDraw: cells.every((c) => c !== null) };
}

function pickSmartSoloTttCell(cells: (string | null)[], botSym: string, oppSym: string): number {
  const empties = cells.map((v, i) => (v === null ? i : -1)).filter((i) => i !== -1);
  if (empties.length === 0) return -1;
  for (const idx of empties) {
    const c = [...cells];
    c[idx] = botSym;
    if (checkTicTacToeWinner(c).winnerSymbol === botSym) return idx;
  }
  for (const idx of empties) {
    const c = [...cells];
    c[idx] = oppSym;
    if (checkTicTacToeWinner(c).winnerSymbol === oppSym) return idx;
  }
  if (cells[4] === null) return 4;
  const corners = [0, 2, 6, 8].filter((i) => cells[i] === null);
  if (corners.length > 0) return corners[Math.floor(Math.random() * corners.length)];
  return empties[Math.floor(Math.random() * empties.length)];
}

export const MultiplayerGamesArena: React.FC<MultiplayerGamesArenaProps> = ({
  currentUser,
  playerProfile,
  initialGame = null,
  onRequireLogin,
  onProfileUpdated,
}) => {
  const [matches, setMatches] = useState<MultiplayerGameMatch[]>([]);
  const [activeMatchId, setActiveMatchId] = useState<string | null>(null);
  const [activeRoomVariant, setActiveRoomVariant] = useState<GameRoomVariant | null>(initialGame);
  const [soloMatch, setSoloMatch] = useState<MultiplayerGameMatch | null>(null);
  const [roomDesignerOpen, setRoomDesignerOpen] = useState(false);
  const [designerVariant, setDesignerVariant] = useState<GameRoomVariant>(initialGame || 'whos_spy');
  const [inviteCodeInput, setInviteCodeInput] = useState('');
  const [rewardedMatchIds, setRewardedMatchIds] = useState<Record<string, boolean>>({});
  const [onlineCount, setOnlineCount] = useState<number>(1);
  const [wsConnected, setWsConnected] = useState<boolean>(false);
  const [backendAvailable, setBackendAvailable] = useState<boolean | null>(null);
  const [apiBusy, setApiBusy] = useState(false);
  const [liveStrokeEvent, setLiveStrokeEvent] = useState<{
    matchId: string;
    segment: DrawStrokeSegment;
    ts: number;
  } | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const soloRewardedRef = useRef<string | null>(null);

  useEffect(() => {
    setActiveRoomVariant(initialGame);
    if (initialGame) setDesignerVariant(initialGame);
    setActiveMatchId(null);
    setSoloMatch(null);
  }, [initialGame]);

  const upsertLocalMatch = (updated: MultiplayerGameMatch) => {
    setMatches((prev) => {
      const exists = prev.some((m) => m.id === updated.id);
      if (!exists) return [updated, ...prev];
      return prev.map((m) => (m.id === updated.id ? updated : m));
    });
  };

  // Real-time WebSocket + SSE + Firestore sync
  useEffect(() => {
    let closed = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let pingInterval: ReturnType<typeof setInterval> | null = null;
    let fallbackPoll: ReturnType<typeof setInterval> | null = null;
    let evtSource: EventSource | null = null;

    const unsubFirestore = ClubService.subscribeToGameMatches((fsMatches) => {
      if (closed) return;
      if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
        setMatches(fsMatches);
      }
    });

    const loadInitialMatches = () => {
      fetch(apiUrl('/api/games/matches'))
        .then((res) => (res.ok && isJsonResponse(res) ? res.json() : null))
        .then((data: { ok?: boolean; matches?: MultiplayerGameMatch[]; onlineCount?: number } | null) => {
          if (!closed && data?.ok && Array.isArray(data.matches)) {
            setMatches(data.matches);
            if (typeof data.onlineCount === 'number') setOnlineCount(data.onlineCount);
          }
        })
        .catch(() => {});
    };

    const connectWebSocket = () => {
      if (closed) return;
      const targetWs = wsUrl('/ws/games');
      if (!targetWs) return;
      try {
        const socket = new WebSocket(targetWs);
        wsRef.current = socket;

        socket.onopen = () => {
          if (closed) return;
          setWsConnected(true);
          if (pingInterval) clearInterval(pingInterval);
          pingInterval = setInterval(() => {
            if (socket.readyState === WebSocket.OPEN) {
              socket.send(JSON.stringify({ type: 'ping' }));
            }
          }, 20000);
        };

        socket.onmessage = (event) => {
          if (closed) return;
          try {
            const msg = JSON.parse(event.data) as {
              type?: string;
              matches?: MultiplayerGameMatch[];
              match?: MultiplayerGameMatch;
              matchId?: string;
              segment?: DrawStrokeSegment;
              onlineCount?: number;
            };
            if (typeof msg.onlineCount === 'number') {
              setOnlineCount(msg.onlineCount);
            }
            if (msg.type === 'matches:sync' && Array.isArray(msg.matches)) {
              setMatches(msg.matches);
            } else if (msg.type === 'match:update' && msg.match) {
              upsertLocalMatch(msg.match);
            } else if (msg.type === 'draw:stroke' && msg.matchId && msg.segment) {
              setLiveStrokeEvent({ matchId: msg.matchId, segment: msg.segment, ts: Date.now() });
            }
          } catch {
            // ignore malformed websocket packet
          }
        };

        socket.onclose = () => {
          if (closed) return;
          setWsConnected(false);
          wsRef.current = null;
          reconnectTimer = setTimeout(connectWebSocket, 3000);
        };

        socket.onerror = () => {
          socket.close();
        };
      } catch {
        setWsConnected(false);
      }
    };

    probeBackendHealth().then((available) => {
      if (closed) return;
      setBackendAvailable(available);
      if (available) {
        loadInitialMatches();
        connectWebSocket();
        if (typeof EventSource !== 'undefined') {
          evtSource = new EventSource(apiUrl('/api/games/stream'));
          evtSource.onmessage = (event) => {
            if (closed) return;
            try {
              const parsed = JSON.parse(event.data) as { type?: string; matches?: MultiplayerGameMatch[] };
              if (parsed?.type === 'matches' && Array.isArray(parsed.matches)) {
                setMatches(parsed.matches);
              }
            } catch {
              // ignore
            }
          };
        }
        fallbackPoll = setInterval(() => {
          if (wsRef.current?.readyState !== WebSocket.OPEN) {
            loadInitialMatches();
          }
        }, 10000);
      }
    });

    return () => {
      closed = true;
      unsubFirestore();
      if (fallbackPoll) clearInterval(fallbackPoll);
      if (pingInterval) clearInterval(pingInterval);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (wsRef.current) wsRef.current.close();
      if (evtSource) evtSource.close();
    };
  }, []);

  const activeMatch = matches.find((m) => m.id === activeMatchId) || null;

  const grantProfileReward = async (xp: number, coins: number, isWin: boolean) => {
    if (!currentUser) return;
    try {
      const { profile, leveledUp } = await ClubService.awardXpAndCoins(
        currentUser,
        xp,
        coins,
        { gamesPlayed: 1, wins: isWin ? 1 : 0 },
        isWin ? 'first_win' : undefined
      );
      onProfileUpdated(profile);
      if (isWin) {
        SoundFX.win();
        try {
          confetti({ particleCount: 70, spread: 70, origin: { y: 0.6 } });
        } catch {}
      }
      if (leveledUp) SoundFX.levelUp();
    } catch {
      // ignore offline reward sync errors
    }
  };

  // Reward XP & Coins once when a live match finishes
  useEffect(() => {
    if (!activeMatch || !currentUser || activeMatch.status !== 'finished') return;
    if (rewardedMatchIds[activeMatch.id]) return;
    const isParticipant = activeMatch.players.some((p) => p.accId === currentUser.accId);
    if (!isParticipant) return;

    setRewardedMatchIds((prev) => ({ ...prev, [activeMatch.id]: true }));
    const isWinner = activeMatch.winnerAccId === currentUser.accId;
    const xpGain = isWinner ? activeMatch.prizeXp : 20;
    const coinsGain = isWinner ? activeMatch.prizeCoins : 10;
    void grantProfileReward(xpGain, coinsGain, isWinner);
  }, [activeMatch?.status, activeMatch?.id, activeMatch?.winnerAccId]);

  // Reward XP & Coins once when a Solo AI match finishes
  useEffect(() => {
    if (!soloMatch || !currentUser || soloMatch.status !== 'finished') return;
    if (soloRewardedRef.current === soloMatch.id) return;
    soloRewardedRef.current = soloMatch.id;
    const isWinner = soloMatch.winnerAccId === currentUser.accId;
    const xpGain = isWinner ? soloMatch.prizeXp : 25;
    const coinsGain = isWinner ? soloMatch.prizeCoins : 15;
    void grantProfileReward(xpGain, coinsGain, isWinner);
  }, [soloMatch?.id, soloMatch?.status, soloMatch?.winnerAccId, currentUser?.accId]);

  // Host-only Firestore automation for live matches when backend is unavailable
  useEffect(() => {
    if (backendAvailable !== false || !activeMatch || !currentUser) return;
    if (activeMatch.status !== 'playing') return;
    if (activeMatch.hostAccId !== currentUser.accId) return;

    const hasBot = activeMatch.players.some((p) => p.accId === BOT_ACC_ID);
    let timer: ReturnType<typeof setTimeout> | null = null;

    if (activeMatch.gameType === 'mic_grab') {
      try {
        const st = JSON.parse(activeMatch.boardState) as { phase?: string; grabbedByAccId?: string };
        if (st.phase === 'ready') {
          timer = setTimeout(() => void openMicGrabBuzzerFirestore(activeMatch.id), 1500);
        } else if (hasBot && st.phase === 'open') {
          timer = setTimeout(() => void runBotStepFirestore(activeMatch.id), 1850);
        } else if (hasBot && st.phase === 'answering' && st.grabbedByAccId === BOT_ACC_ID) {
          timer = setTimeout(() => void runBotStepFirestore(activeMatch.id), 1300);
        }
      } catch {}
    } else if (hasBot) {
      let delayMs: number | null = null;
      try {
        if (
          (activeMatch.gameType === 'tictactoe' ||
            activeMatch.gameType === 'ludo_sprint' ||
            activeMatch.gameType === 'lucky_bingo') &&
          activeMatch.currentTurnAccId === BOT_ACC_ID
        ) {
          delayMs = 650;
        } else if (activeMatch.gameType === 'number_clash') {
          const st = JSON.parse(activeMatch.boardState) as {
            picks?: Record<string, number[]>;
            roomDesign?: CustomGameRoomDesign;
          };
          const maxRounds = Math.max(3, Math.min(7, Number(st.roomDesign?.rounds || 5)));
          if ((st.picks?.[BOT_ACC_ID]?.length || 0) < (activeMatch.round || 1) && (st.picks?.[BOT_ACC_ID]?.length || 0) < maxRounds) {
            delayMs = 700;
          }
        } else if (activeMatch.gameType === 'quiz_battle') {
          const st = JSON.parse(activeMatch.boardState) as { answers?: Record<string, number[]> };
          if ((st.answers?.[BOT_ACC_ID]?.length || 0) < QUIZ_ANSWER_INDICES.length) delayMs = 950;
        } else if (activeMatch.gameType === 'whos_spy') {
          const st = JSON.parse(activeMatch.boardState) as {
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
        } else if (activeMatch.gameType === 'draw_guess') {
          const st = JSON.parse(activeMatch.boardState) as {
            wordIdx: number;
            drawerSlot: number;
            strokes: DrawStrokeSegment[];
          };
          const drawerAccId = activeMatch.players[st.drawerSlot % activeMatch.players.length]?.accId;
          const word = DRAW_WORD_BANK[st.wordIdx % DRAW_WORD_BANK.length];
          if (drawerAccId === BOT_ACC_ID) {
            if ((st.strokes || []).length < getBotShapeStrokes(word.id).length) delayMs = 650;
          } else if ((st.strokes || []).length >= 5) {
            delayMs = 2600;
          }
        }
      } catch {}

      if (delayMs !== null) {
        timer = setTimeout(() => void runBotStepFirestore(activeMatch.id), delayMs);
      }
    }

    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [
    backendAvailable,
    activeMatch?.id,
    activeMatch?.status,
    activeMatch?.updatedAt,
    activeMatch?.boardState,
    activeMatch?.currentTurnAccId,
    activeMatch?.round,
    currentUser?.accId,
  ]);

  // Unified Solo AI Smart Bot Engine (supports ALL 11 Dedicated Variants!)
  useEffect(() => {
    if (!soloMatch || soloMatch.status !== 'playing') return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const variant = getMatchVariant(soloMatch);

    try {
      if (soloMatch.gameType === 'tictactoe' && soloMatch.currentTurnAccId === BOT_ACC_ID) {
        const st = JSON.parse(soloMatch.boardState) as { cells: (string | null)[] };
        const botIdx = soloMatch.players.findIndex((p) => p.accId === BOT_ACC_ID);
        const botSym = botIdx === 0 ? 'X' : 'O';
        const oppSym = botSym === 'X' ? 'O' : 'X';
        const pick = pickSmartSoloTttCell(st.cells, botSym, oppSym);
        if (pick >= 0) {
          timer = setTimeout(() => {
            const res = applyMatchActionPure(soloMatch, BOT_ACC_ID, 'ttt_move', { cellIndex: pick });
            if (res.updated) setSoloMatch(res.updated);
          }, 520);
        }
      } else if (soloMatch.gameType === 'ludo_sprint' && soloMatch.currentTurnAccId === BOT_ACC_ID) {
        timer = setTimeout(() => {
          if (variant === 'jackaroo') {
            const st = JSON.parse(soloMatch.boardState) as { hands?: Record<string, number[]> };
            const hand = st.hands?.[BOT_ACC_ID] || [1, 2, 4, 6];
            const botPos = soloMatch.players.find((p) => p.accId === BOT_ACC_ID)?.position || 0;
            let pickIdx = hand.findIndex((c) => botPos + c === 24);
            if (pickIdx === -1) {
              let bestVal = -1;
              hand.forEach((v, idx) => {
                if (botPos + v <= 24 && v > bestVal) {
                  bestVal = v;
                  pickIdx = idx;
                }
              });
            }
            if (pickIdx === -1) pickIdx = 0;
            const res = applyMatchActionPure(soloMatch, BOT_ACC_ID, 'jackaroo_play', { cardIndex: pickIdx });
            if (res.updated) setSoloMatch(res.updated);
          } else if (variant === 'crazy_alpaca') {
            const st = JSON.parse(soloMatch.boardState) as { stamina?: Record<string, number> };
            const stam = st.stamina?.[BOT_ACC_ID] ?? 100;
            const moveType = stam >= 25 && Math.random() < 0.65 ? 'dash' : stam >= 15 && Math.random() < 0.4 ? 'hop' : 'trot';
            const res = applyMatchActionPure(soloMatch, BOT_ACC_ID, 'alpaca_move', { moveType });
            if (res.updated) setSoloMatch(res.updated);
          } else {
            const res = applyMatchActionPure(soloMatch, BOT_ACC_ID, 'ludo_roll', {});
            if (res.updated) setSoloMatch(res.updated);
          }
        }, 620);
      } else if (soloMatch.gameType === 'lucky_bingo' && soloMatch.currentTurnAccId === BOT_ACC_ID) {
        const st = JSON.parse(soloMatch.boardState) as { called: number[] };
        const rem = Array.from({ length: 25 }, (_, i) => i + 1).filter((n) => !(st.called || []).includes(n));
        if (rem.length > 0) {
          timer = setTimeout(() => {
            const pick = rem[Math.floor(Math.random() * rem.length)];
            const res = applyMatchActionPure(soloMatch, BOT_ACC_ID, 'bingo_call', { number: pick });
            if (res.updated) setSoloMatch(res.updated);
          }, 560);
        }
      } else if (soloMatch.gameType === 'number_clash') {
        const st = JSON.parse(soloMatch.boardState) as {
          picks?: Record<string, number[]>;
          roomDesign?: CustomGameRoomDesign;
        };
        const maxRounds = Math.max(3, Math.min(7, Number(st.roomDesign?.rounds || 5)));
        const botPicks = st.picks?.[BOT_ACC_ID] || [];
        if (botPicks.length < (soloMatch.round || 1) && botPicks.length < maxRounds) {
          const avail = Array.from({ length: 15 }, (_, i) => i + 1).filter((n) => !botPicks.includes(n));
          if (avail.length > 0) {
            timer = setTimeout(() => {
              const pick = avail[Math.floor(Math.random() * avail.length)];
              const res = applyMatchActionPure(soloMatch, BOT_ACC_ID, 'clash_pick', { number: pick });
              if (res.updated) setSoloMatch(res.updated);
            }, 520);
          }
        }
      } else if (soloMatch.gameType === 'quiz_battle') {
        const st = JSON.parse(soloMatch.boardState) as { answers?: Record<string, number[]> };
        const botAns = st.answers?.[BOT_ACC_ID] || [];
        const myPlayer = soloMatch.players.find((p) => p.accId !== BOT_ACC_ID);
        const humanAnsCount = myPlayer ? (st.answers?.[myPlayer.accId] || []).length : 0;
        if (botAns.length < QUIZ_ANSWER_INDICES.length && (botAns.length < humanAnsCount || humanAnsCount >= QUIZ_ANSWER_INDICES.length)) {
          timer = setTimeout(() => {
            const qIdx = botAns.length;
            const guess = Math.random() < 0.72 ? QUIZ_ANSWER_INDICES[qIdx] : Math.floor(Math.random() * 4);
            const res = applyMatchActionPure(soloMatch, BOT_ACC_ID, 'quiz_answer', { optionIndex: guess });
            if (res.updated) setSoloMatch(res.updated);
          }, 680);
        }
      } else if (soloMatch.gameType === 'whos_spy') {
        const st = JSON.parse(soloMatch.boardState) as {
          pairIdx: number;
          spySlot: number;
          clues: { accId: string }[];
          votes: Record<string, string>;
          phase: 'clue' | 'vote';
        };
        if (st.phase === 'clue' && !(st.clues || []).some((c) => c.accId === BOT_ACC_ID)) {
          timer = setTimeout(() => {
            const pair = SPY_WORD_PAIRS[(st.pairIdx || 0) % SPY_WORD_PAIRS.length];
            const botIdx = soloMatch.players.findIndex((p) => p.accId === BOT_ACC_ID);
            const isBotSpy = botIdx === (st.spySlot % soloMatch.players.length);
            const clueList = isBotSpy ? pair.spyClues : pair.civilianClues;
            const clueText = clueList[Math.floor(Math.random() * clueList.length)];
            const res = applyMatchActionPure(soloMatch, BOT_ACC_ID, 'spy_clue', { clue: clueText });
            if (res.updated) setSoloMatch(res.updated);
          }, 720);
        } else if (st.phase === 'vote' && !st.votes?.[BOT_ACC_ID]) {
          const candidates = soloMatch.players.filter((p) => p.accId !== BOT_ACC_ID);
          if (candidates.length > 0) {
            timer = setTimeout(() => {
              const target = candidates[Math.floor(Math.random() * candidates.length)];
              const res = applyMatchActionPure(soloMatch, BOT_ACC_ID, 'spy_vote', { targetAccId: target.accId });
              if (res.updated) setSoloMatch(res.updated);
            }, 720);
          }
        }
      } else if (soloMatch.gameType === 'draw_guess') {
        const st = JSON.parse(soloMatch.boardState) as {
          wordIdx: number;
          drawerSlot: number;
          strokes: DrawStrokeSegment[];
        };
        const drawerAccId = soloMatch.players[st.drawerSlot % soloMatch.players.length]?.accId;
        const word = DRAW_WORD_BANK[st.wordIdx % DRAW_WORD_BANK.length];
        if (drawerAccId === BOT_ACC_ID) {
          const template = getBotShapeStrokes(word.id);
          const curLen = (st.strokes || []).length;
          if (curLen < template.length) {
            timer = setTimeout(() => {
              const batch = template.slice(curLen, curLen + 2);
              const res = applyMatchActionPure(soloMatch, BOT_ACC_ID, 'draw_stroke_batch', { segments: batch });
              if (res.updated) setSoloMatch(res.updated);
            }, 520);
          }
        } else if ((st.strokes || []).length >= 5) {
          timer = setTimeout(() => {
            const samples = ['Star', 'House', 'Sun', 'Tree', 'Car', word.aliases[0]];
            const pick = Math.random() < 0.45 ? word.aliases[0] : samples[Math.floor(Math.random() * samples.length)];
            const res = applyMatchActionPure(soloMatch, BOT_ACC_ID, 'draw_guess', { guess: pick });
            if (res.updated) setSoloMatch(res.updated);
          }, 2100);
        }
      } else if (soloMatch.gameType === 'mic_grab') {
        const st = JSON.parse(soloMatch.boardState) as {
          phase: 'ready' | 'open' | 'answering';
          grabbedByAccId: string;
          qIdx: number;
        };
        if (st.phase === 'ready') {
          timer = setTimeout(() => {
            setSoloMatch((prev) => {
              if (!prev || prev.status !== 'playing') return prev;
              const parsed = JSON.parse(prev.boardState);
              if (parsed.phase !== 'ready') return prev;
              return {
                ...prev,
                boardState: JSON.stringify({
                  ...parsed,
                  phase: 'open',
                  openedAt: Date.now(),
                  grabbedByAccId: '',
                  grabbedByName: '',
                  grabReactionMs: 0,
                  log: '🎤 बज़र लाइव है! सबसे तेज़ माइक पकड़ें!',
                }),
                updatedAt: new Date().toISOString(),
              };
            });
          }, 1500);
        } else if (st.phase === 'open') {
          timer = setTimeout(() => {
            const res = applyMatchActionPure(soloMatch, BOT_ACC_ID, 'mic_grab_press', {});
            if (res.updated) setSoloMatch(res.updated);
          }, 1750);
        } else if (st.phase === 'answering' && st.grabbedByAccId === BOT_ACC_ID) {
          timer = setTimeout(() => {
            const correctOpt = QUIZ_ANSWER_INDICES[st.qIdx % QUIZ_ANSWER_INDICES.length];
            const opt = Math.random() < 0.68 ? correctOpt : Math.floor(Math.random() * 4);
            const res = applyMatchActionPure(soloMatch, BOT_ACC_ID, 'mic_answer', { optionIndex: opt });
            if (res.updated) setSoloMatch(res.updated);
          }, 1350);
        }
      }
    } catch {
      // ignore bot parse error
    }

    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [soloMatch]);

  const startSoloMatch = (variant: GameRoomVariant, roomDesign?: CustomGameRoomDesign) => {
    if (!currentUser) {
      onRequireLogin();
      return;
    }
    SoundFX.tap();
    setActiveMatchId(null);
    soloRewardedRef.current = null;
    const baseGameType = resolveBaseGameType(variant);
    const design = roomDesign || loadSavedRoomDesign(variant);
    const fresh = buildFreshMatchObject({
      gameType: baseGameType,
      variant,
      roomDesign: design,
      accId: currentUser.accId,
      fullName: currentUser.fullName,
      level: playerProfile?.level || 1,
      avatarUrl: currentUser.avatarUrl || '',
      withBot: true,
    });
    setSoloMatch(fresh);
  };

  const handleCreateLiveMatch = async (variant: GameRoomVariant, roomDesign?: CustomGameRoomDesign) => {
    if (!currentUser) {
      onRequireLogin();
      return;
    }
    const baseGameType = resolveBaseGameType(variant);
    const design = roomDesign || loadSavedRoomDesign(variant);

    if (backendAvailable === false) {
      if (apiBusy) return;
      setApiBusy(true);
      try {
        const created = await createMatchFirestore({
          gameType: baseGameType,
          variant,
          roomDesign: design,
          accId: currentUser.accId,
          fullName: currentUser.fullName,
          level: playerProfile?.level || 1,
          avatarUrl: currentUser.avatarUrl || '',
          withBot: Boolean(design.allowBots),
        });
        if (!created) {
          startSoloMatch(variant, design);
          showToast('🤖 Smart AI रूम तैयार है!', 'info');
          return;
        }
        SoundFX.tap();
        upsertLocalMatch(created);
        setSoloMatch(null);
        setActiveMatchId(created.id);
        showToast('🎨 आपका कस्टम गेमिंग रूम लाइव है!', 'success');
      } finally {
        setApiBusy(false);
      }
      return;
    }

    if (apiBusy) return;
    setApiBusy(true);
    try {
      const res = await fetch(apiUrl('/api/games/create'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          gameType: baseGameType,
          variant,
          roomDesign: design,
          accId: currentUser.accId,
          fullName: currentUser.fullName,
          level: playerProfile?.level || 1,
          avatarUrl: currentUser.avatarUrl || '',
          withBot: Boolean(design.allowBots),
        }),
      });
      if (res.status === 404 || !isJsonResponse(res)) {
        setBackendAvailable(false);
        const created = await createMatchFirestore({
          gameType: baseGameType,
          variant,
          roomDesign: design,
          accId: currentUser.accId,
          fullName: currentUser.fullName,
          level: playerProfile?.level || 1,
          avatarUrl: currentUser.avatarUrl || '',
          withBot: Boolean(design.allowBots),
        });
        if (!created) {
          startSoloMatch(variant, design);
          return;
        }
        SoundFX.tap();
        upsertLocalMatch(created);
        setSoloMatch(null);
        setActiveMatchId(created.id);
        return;
      }
      const data = (await res.json()) as { ok?: boolean; match?: MultiplayerGameMatch; error?: string };
      if (!res.ok || !data.ok || !data.match) {
        showToast(data.error || 'लाइव गेम रूम बनाने में त्रुटि आई।', 'error');
        return;
      }
      SoundFX.tap();
      upsertLocalMatch(data.match);
      setSoloMatch(null);
      setActiveMatchId(data.match.id);
      showToast('🎨 कस्टम रूम तैयार है!', 'success');
    } catch {
      startSoloMatch(variant, design);
    } finally {
      setApiBusy(false);
    }
  };

  const handleJoinLiveMatch = async (match: MultiplayerGameMatch) => {
    if (!currentUser) {
      onRequireLogin();
      return;
    }
    if (match.players.some((p) => p.accId === currentUser.accId)) {
      setSoloMatch(null);
      setActiveMatchId(match.id);
      return;
    }
    if (backendAvailable === false) {
      const res = await joinMatchFirestore(match.id, {
        accId: currentUser.accId,
        fullName: currentUser.fullName,
        level: playerProfile?.level || 1,
        avatarUrl: currentUser.avatarUrl || '',
      });
      if (res.match) {
        SoundFX.tap();
        upsertLocalMatch(res.match);
        setSoloMatch(null);
        setActiveMatchId(res.match.id);
      } else {
        showToast(res.error || 'मैच जॉइन नहीं हो सका।', 'error');
      }
      return;
    }
    try {
      const res = await fetch(apiUrl(`/api/games/${encodeURIComponent(match.id)}/join`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accId: currentUser.accId,
          fullName: currentUser.fullName,
          level: playerProfile?.level || 1,
          avatarUrl: currentUser.avatarUrl || '',
        }),
      });
      if (res.status === 404 || !isJsonResponse(res)) {
        setBackendAvailable(false);
        const fsRes = await joinMatchFirestore(match.id, {
          accId: currentUser.accId,
          fullName: currentUser.fullName,
          level: playerProfile?.level || 1,
          avatarUrl: currentUser.avatarUrl || '',
        });
        if (fsRes.match) {
          SoundFX.tap();
          upsertLocalMatch(fsRes.match);
          setSoloMatch(null);
          setActiveMatchId(fsRes.match.id);
        } else {
          showToast(fsRes.error || 'मैच जॉइन नहीं हो सका।', 'error');
        }
        return;
      }
      const data = (await res.json()) as { ok?: boolean; match?: MultiplayerGameMatch; error?: string };
      if (!res.ok || !data.ok || !data.match) {
        showToast(data.error || 'मैच जॉइन नहीं हो सका।', 'error');
        return;
      }
      SoundFX.tap();
      upsertLocalMatch(data.match);
      setSoloMatch(null);
      setActiveMatchId(data.match.id);
    } catch {
      showToast('नेटवर्क त्रुटि: मैच जॉइन नहीं हो सका।', 'error');
    }
  };

  const handleJoinByInviteCode = (e: React.FormEvent) => {
    e.preventDefault();
    const q = inviteCodeInput.trim().toUpperCase().replace(/^#/, '');
    if (!q) return;
    const found = matches.find((m) => {
      const design = getMatchRoomDesign(m);
      const code = (design.inviteCode || '').toUpperCase();
      const shortId = m.id.slice(-4).toUpperCase();
      return (code && code === q) || m.id.toUpperCase() === q || shortId === q;
    });
    if (!found) {
      showToast('यह रूम कोड नहीं मिला या मैच समाप्त हो चुका है।', 'warning');
      return;
    }
    setInviteCodeInput('');
    void handleJoinLiveMatch(found);
  };

  const handleAddBotToLiveMatch = async (matchId: string) => {
    if (!currentUser) return;
    if (backendAvailable === false) {
      const res = await addBotFirestore(matchId, currentUser.accId);
      if (res.match) {
        SoundFX.tap();
        upsertLocalMatch(res.match);
      } else {
        showToast(res.error || 'AI बॉट नहीं जोड़ा जा सका।', 'warning');
      }
      return;
    }
    try {
      const res = await fetch(apiUrl(`/api/games/${encodeURIComponent(matchId)}/bot`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accId: currentUser.accId }),
      });
      if (!isJsonResponse(res)) return;
      const data = (await res.json()) as { ok?: boolean; match?: MultiplayerGameMatch; error?: string };
      if (!res.ok || !data.ok || !data.match) {
        showToast(data.error || 'AI बॉट नहीं जोड़ा जा सका।', 'warning');
        return;
      }
      SoundFX.tap();
      upsertLocalMatch(data.match);
    } catch {
      showToast('नेटवर्क त्रुटि।', 'error');
    }
  };

  const handleStartWaitingMatch = async (matchId: string) => {
    if (!currentUser) return;
    if (backendAvailable === false) {
      const res = await startWaitingMatchFirestore(matchId, currentUser.accId);
      if (res.match) {
        SoundFX.tap();
        upsertLocalMatch(res.match);
      } else {
        showToast(res.error || 'मैच शुरू नहीं हो सका।', 'warning');
      }
      return;
    }
    try {
      const res = await fetch(apiUrl(`/api/games/${encodeURIComponent(matchId)}/start`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accId: currentUser.accId }),
      });
      if (!isJsonResponse(res)) return;
      const data = (await res.json()) as { ok?: boolean; match?: MultiplayerGameMatch; error?: string };
      if (!res.ok || !data.ok || !data.match) {
        showToast(data.error || 'मैच शुरू नहीं हो सका।', 'warning');
        return;
      }
      SoundFX.tap();
      upsertLocalMatch(data.match);
    } catch {
      showToast('नेटवर्क त्रुटि।', 'error');
    }
  };

  const handleQuickMatch = async (
    variant: GameRoomVariant,
    withBot = false,
    roomDesign?: CustomGameRoomDesign
  ) => {
    if (!currentUser) {
      onRequireLogin();
      return;
    }
    const baseGameType = resolveBaseGameType(variant);
    const design = roomDesign || loadSavedRoomDesign(variant);

    if (backendAvailable === false) {
      if (apiBusy) return;
      setApiBusy(true);
      try {
        const res = await quickMatchFirestore({
          gameType: baseGameType,
          variant,
          roomDesign: withBot ? { ...design, allowBots: true } : design,
          accId: currentUser.accId,
          fullName: currentUser.fullName,
          level: playerProfile?.level || 1,
          avatarUrl: currentUser.avatarUrl || '',
          withBot,
        });
        if (!res.match) {
          startSoloMatch(variant, design);
          showToast('🤖 Smart AI बोर्ड तैयार है!', 'info');
          return;
        }
        SoundFX.tap();
        upsertLocalMatch(res.match);
        setSoloMatch(null);
        setActiveMatchId(res.match.id);
        if (res.paired) showToast('⚡ लाइव प्रतिद्वंद्वी मिल गया — मैच शुरू!', 'success');
        else if (withBot) showToast('🤖 Smart AI लाइव टेबल तैयार!', 'success');
      } finally {
        setApiBusy(false);
      }
      return;
    }

    if (apiBusy) return;
    setApiBusy(true);
    try {
      const res = await fetch(apiUrl('/api/games/quick-match'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          gameType: baseGameType,
          variant,
          roomDesign: withBot ? { ...design, allowBots: true } : design,
          accId: currentUser.accId,
          fullName: currentUser.fullName,
          level: playerProfile?.level || 1,
          avatarUrl: currentUser.avatarUrl || '',
          withBot,
        }),
      });
      if (res.status === 404 || !isJsonResponse(res)) {
        setBackendAvailable(false);
        const fsRes = await quickMatchFirestore({
          gameType: baseGameType,
          variant,
          roomDesign: withBot ? { ...design, allowBots: true } : design,
          accId: currentUser.accId,
          fullName: currentUser.fullName,
          level: playerProfile?.level || 1,
          avatarUrl: currentUser.avatarUrl || '',
          withBot,
        });
        if (!fsRes.match) {
          startSoloMatch(variant, design);
          return;
        }
        SoundFX.tap();
        upsertLocalMatch(fsRes.match);
        setSoloMatch(null);
        setActiveMatchId(fsRes.match.id);
        return;
      }
      const data = (await res.json()) as {
        ok?: boolean;
        match?: MultiplayerGameMatch;
        paired?: boolean;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.match) {
        showToast(data.error || 'त्वरित मैच शुरू नहीं हो सका।', 'error');
        return;
      }
      SoundFX.tap();
      upsertLocalMatch(data.match);
      setSoloMatch(null);
      setActiveMatchId(data.match.id);
    } catch {
      startSoloMatch(variant, design);
    } finally {
      setApiBusy(false);
    }
  };

  const handleRematch = async (matchId: string) => {
    if (!currentUser) return;
    if (backendAvailable === false) {
      const res = await rematchFirestore(matchId, currentUser.accId);
      if (res.match) {
        SoundFX.tap();
        setRewardedMatchIds((prev) => {
          const copy = { ...prev };
          delete copy[matchId];
          return copy;
        });
        upsertLocalMatch(res.match);
      } else {
        showToast(res.error || 'रीमैच शुरू नहीं हो सका।', 'warning');
      }
      return;
    }
    try {
      const res = await fetch(apiUrl(`/api/games/${encodeURIComponent(matchId)}/rematch`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accId: currentUser.accId }),
      });
      if (!isJsonResponse(res)) return;
      const data = (await res.json()) as { ok?: boolean; match?: MultiplayerGameMatch; error?: string };
      if (!res.ok || !data.ok || !data.match) {
        showToast(data.error || 'रीमैच शुरू नहीं हो सका।', 'warning');
        return;
      }
      SoundFX.tap();
      setRewardedMatchIds((prev) => {
        const copy = { ...prev };
        delete copy[matchId];
        return copy;
      });
      upsertLocalMatch(data.match);
    } catch {
      showToast('रीमैच नेटवर्क त्रुटि।', 'error');
    }
  };

  const handleSendMatchChat = async (matchId: string, text: string) => {
    if (!currentUser || !text.trim()) return;
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'match:chat',
          matchId,
          accId: currentUser.accId,
          name: currentUser.fullName,
          text,
        })
      );
      return;
    }
    if (backendAvailable === false) {
      const updated = await sendChatFirestore(matchId, {
        accId: currentUser.accId,
        name: currentUser.fullName,
        text,
      });
      if (updated) upsertLocalMatch(updated);
      return;
    }
    try {
      const res = await fetch(apiUrl(`/api/games/${encodeURIComponent(matchId)}/chat`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accId: currentUser.accId,
          name: currentUser.fullName,
          text,
        }),
      });
      if (res.ok && isJsonResponse(res)) {
        const data = (await res.json()) as { ok?: boolean; match?: MultiplayerGameMatch };
        if (data.ok && data.match) upsertLocalMatch(data.match);
      }
    } catch {}
  };

  const dispatchMatchAction = async (
    targetMatch: MultiplayerGameMatch,
    isSoloLocal: boolean,
    actionType: string,
    payload: Record<string, unknown>,
    preferWs = true
  ): Promise<boolean> => {
    if (!currentUser) return false;
    if (isSoloLocal) {
      const res = applyMatchActionPure(targetMatch, currentUser.accId, actionType, payload);
      if (res.error || !res.updated) {
        if (res.error) showToast(res.error, 'warning');
        return false;
      }
      setSoloMatch(res.updated);
      return true;
    }
    if (preferWs && wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'match:action',
          matchId: targetMatch.id,
          accId: currentUser.accId,
          actionType,
          payload,
        })
      );
      return true;
    }
    if (backendAvailable === false) {
      const res = await applyActionFirestore(targetMatch.id, currentUser.accId, actionType, payload);
      if (res.match) {
        upsertLocalMatch(res.match);
        return true;
      }
      if (res.error) showToast(res.error, 'warning');
      return false;
    }
    try {
      const res = await fetch(apiUrl(`/api/games/${encodeURIComponent(targetMatch.id)}/action`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accId: currentUser.accId,
          actionType,
          payload,
        }),
      });
      if (!isJsonResponse(res)) return false;
      const data = (await res.json()) as { ok?: boolean; match?: MultiplayerGameMatch; error?: string };
      if (!res.ok || !data.ok || !data.match) {
        if (data.error) showToast(data.error, 'warning');
        return false;
      }
      upsertLocalMatch(data.match);
      return true;
    } catch {
      showToast('चाल भेजने में नेटवर्क त्रुटि।', 'error');
      return false;
    }
  };

  // ===========================================================================
  // SHARED RENDERER FOR ANY ACTIVE MATCH (LIVE MULTIPLAYER OR SOLO AI)
  // ===========================================================================
  const playingMatch = activeMatch || soloMatch;
  const isSoloView = Boolean(!activeMatch && soloMatch);

  if (playingMatch && currentUser) {
    const variant = getMatchVariant(playingMatch);
    const spec = getDedicatedGameSpec(variant);
    const roomDesign = getMatchRoomDesign(playingMatch);
    const theme = GAME_ROOM_THEMES[roomDesign.themeId] || GAME_ROOM_THEMES[spec.defaultTheme];
    const myIdx = playingMatch.players.findIndex((p) => p.accId === currentUser.accId);
    const isMyTurn = playingMatch.currentTurnAccId === currentUser.accId;
    const winnerPlayer = playingMatch.players.find((p) => p.accId === playingMatch.winnerAccId);

    const exitTable = () => {
      setActiveMatchId(null);
      setSoloMatch(null);
    };

    const sendAction = (actionType: string, payload: Record<string, unknown>, preferWs = true) =>
      dispatchMatchAction(playingMatch, isSoloView, actionType, payload, preferWs);

    return (
      <div className={`rounded-3xl border shadow-xl p-4 sm:p-6 space-y-5 ${theme.tableShellClass}`}>
        {/* Table Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/15">
          <div className="min-w-0">
            <button
              type="button"
              onClick={exitTable}
              className="text-xs font-bold text-amber-300 hover:underline flex items-center gap-1 mb-1 cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
              <span>{spec.shortTitle} रूम लॉबी में वापस जाएं</span>
            </button>
            <h3 className="text-lg sm:text-xl font-black truncate">
              {roomDesign.roomTitle || playingMatch.title}
            </h3>
            <p className="text-xs text-white/80 tabular-nums mt-0.5">
              {spec.hindiTitle} · {theme.labelHi} · इनाम +{playingMatch.prizeXp} XP / +{playingMatch.prizeCoins} 🪙 · खिलाड़ी {playingMatch.players.length}/{playingMatch.maxPlayers}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            {!isSoloView && (
              <button
                type="button"
                onClick={() => {
                  const copyVal = roomDesign.privacy === 'private' && roomDesign.inviteCode ? roomDesign.inviteCode : playingMatch.id;
                  navigator.clipboard?.writeText(copyVal).catch(() => {});
                  showToast(`रूम कोड कॉपी: ${copyVal}`, 'success');
                }}
                className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                {roomDesign.privacy === 'private' ? <Lock className="w-3 h-3 text-amber-300" /> : <Copy className="w-3 h-3" />}
                <span className="font-mono">
                  {roomDesign.privacy === 'private' && roomDesign.inviteCode
                    ? `कोड: ${roomDesign.inviteCode}`
                    : `#${playingMatch.id.slice(-4).toUpperCase()}`}
                </span>
              </button>
            )}

            {playingMatch.status === 'finished' && (
              <button
                type="button"
                onClick={() => {
                  if (isSoloView) startSoloMatch(variant, roomDesign);
                  else void handleRematch(playingMatch.id);
                }}
                className="px-4 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black flex items-center gap-1.5 cursor-pointer shadow whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                <span>रीमैच (Play Again)</span>
              </button>
            )}

            <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black whitespace-nowrap ${theme.accentPillClass}`}>
              {playingMatch.status === 'waiting'
                ? 'खिलाड़ी का इंतज़ार...'
                : playingMatch.status === 'playing'
                ? isMyTurn
                  ? 'आपकी बारी!'
                  : 'मैच चालू है!'
                : winnerPlayer
                ? `🏆 विजेता: ${winnerPlayer.fullName}`
                : 'मैच बराबरी पर समाप्त'}
            </span>
          </div>
        </div>

        {/* Players Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {playingMatch.players.map((p, idx) => (
            <div
              key={p.accId}
              className={`p-3 rounded-2xl border text-xs transition ${
                playingMatch.currentTurnAccId === p.accId && playingMatch.status === 'playing'
                  ? 'bg-white/20 border-amber-300 ring-2 ring-amber-300/35'
                  : theme.boardSurfaceClass
              }`}
            >
              <p className="font-black truncate">
                #{idx + 1} {p.fullName} {playingMatch.gameType === 'tictactoe' ? (idx === 0 ? '(X)' : '(O)') : ''}
              </p>
              <p className="text-[11px] text-white/80 mt-0.5 tabular-nums">
                LV.{p.level} · स्कोर: <strong className="text-amber-300">{p.score}</strong>
              </p>
            </div>
          ))}
        </div>

        {/* Waiting Room Host Actions */}
        {!isSoloView && playingMatch.status === 'waiting' && (
          <div className={`p-4 rounded-2xl border ${theme.boardSurfaceClass} text-xs flex flex-wrap items-center justify-between gap-3`}>
            <span className="text-white/90">
              {roomDesign.privacy === 'private' && roomDesign.inviteCode
                ? `🔒 प्राइवेट रूम! अपने दोस्तों को कोड ${roomDesign.inviteCode} भेजें या AI बॉट जोड़ें।`
                : `दूसरे खिलाड़ी के जुड़ते ही मैच शुरू होगा (अधिकतम ${playingMatch.maxPlayers} खिलाड़ी)।`}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {playingMatch.hostAccId === currentUser.accId && playingMatch.players.length < playingMatch.maxPlayers && (
                <button
                  type="button"
                  onClick={() => void handleAddBotToLiveMatch(playingMatch.id)}
                  className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Bot className="w-3.5 h-3.5" />
                  <span>AI बॉट जोड़ें</span>
                </button>
              )}
              {playingMatch.players.length >= 2 && playingMatch.hostAccId === currentUser.accId && (
                <button
                  type="button"
                  onClick={() => void handleStartWaitingMatch(playingMatch.id)}
                  className="px-4 py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black cursor-pointer whitespace-nowrap"
                >
                  अभी शुरू करें
                </button>
              )}
            </div>
          </div>
        )}

        {/* Dedicated Boards Based on Variant */}
        {playingMatch.status !== 'waiting' && (variant === 'whos_spy' || variant === 'space_werewolf') && (
          <SocialDeductionBoard
            match={playingMatch}
            currentUserAccId={currentUser.accId}
            isSpaceWerewolf={variant === 'space_werewolf'}
            theme={theme}
            onCompleteTask={
              variant === 'space_werewolf'
                ? (taskId) => {
                    SoundFX.tap();
                    void sendAction('space_task', { taskId });
                  }
                : undefined
            }
            onSubmitClue={(clue) => {
              SoundFX.tap();
              void sendAction('spy_clue', { clue });
            }}
            onVotePlayer={(targetAccId) => {
              SoundFX.tap();
              void sendAction('spy_vote', { targetAccId });
            }}
          />
        )}

        {variant === 'number_clash' && (
          <OhMyCardBoard
            match={playingMatch}
            currentUserAccId={currentUser.accId}
            theme={theme}
            totalRounds={Math.max(3, Math.min(7, Number(roomDesign.rounds || 5)))}
            onPickCard={(num) => {
              SoundFX.tap();
              void sendAction('clash_pick', { number: num });
            }}
          />
        )}

        {variant === 'jackaroo' && (
          <JackarooBoard
            match={playingMatch}
            currentUserAccId={currentUser.accId}
            isMyTurn={isMyTurn}
            theme={theme}
            onPlayCard={(cardIndex) => {
              SoundFX.tap();
              void sendAction('jackaroo_play', { cardIndex });
            }}
          />
        )}

        {variant === 'crazy_alpaca' && (
          <CrazyAlpacaBoard
            match={playingMatch}
            currentUserAccId={currentUser.accId}
            isMyTurn={isMyTurn}
            theme={theme}
            onAlpacaMove={(moveType) => {
              SoundFX.tap();
              void sendAction('alpaca_move', { moveType });
            }}
          />
        )}

        {variant === 'ludo_sprint' && (
          <LudoClubBoard
            match={playingMatch}
            isMyTurn={isMyTurn}
            theme={theme}
            onRollDice={() => {
              SoundFX.dice();
              void sendAction('ludo_roll', {});
            }}
          />
        )}

        {variant === 'lucky_bingo' && (
          <LuckyBingoBoard
            match={playingMatch}
            currentUserAccId={currentUser.accId}
            isMyTurn={isMyTurn}
            theme={theme}
            onCallNumber={(number) => {
              SoundFX.tap();
              void sendAction('bingo_call', { number });
            }}
          />
        )}

        {variant === 'tictactoe' && (() => {
          const st = JSON.parse(playingMatch.boardState || '{}') as {
            cells?: (string | null)[];
            winLine?: number[] | null;
          };
          return (
            <div className="max-w-xs mx-auto grid grid-cols-3 gap-2.5">
              {(st.cells || Array(9).fill(null)).map((cell, idx) => {
                const isWinCell = st.winLine?.includes(idx);
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={!isMyTurn || cell !== null || playingMatch.status !== 'playing' || myIdx === -1}
                    onClick={() => {
                      SoundFX.tap();
                      void sendAction('ttt_move', { cellIndex: idx });
                    }}
                    className={`h-24 rounded-2xl text-3xl font-black border-2 transition cursor-pointer flex items-center justify-center ${
                      isWinCell
                        ? 'bg-emerald-400 border-emerald-200 text-slate-950 shadow-lg'
                        : cell === 'X'
                        ? 'bg-white border-sky-300 text-sky-600 shadow'
                        : cell === 'O'
                        ? 'bg-white border-rose-300 text-rose-600 shadow'
                        : 'bg-white/15 border-white/25 hover:bg-white/25 text-white'
                    }`}
                  >
                    {cell || ''}
                  </button>
                );
              })}
            </div>
          );
        })()}

        {variant === 'quiz_battle' && (() => {
          const st = JSON.parse(playingMatch.boardState || '{}') as { answers?: Record<string, number[]> };
          const myAnswers = (st.answers || {})[currentUser.accId] || [];
          const qIdx = myAnswers.length;
          const q = QUIZ_QUESTIONS[qIdx];

          return q && playingMatch.status === 'playing' ? (
            <div className={`p-4 rounded-2xl border ${theme.boardSurfaceClass} space-y-3`}>
              <div className="text-xs font-black text-amber-300 tabular-nums">
                सवाल {qIdx + 1} / {QUIZ_QUESTIONS.length}
              </div>
              <h4 className="text-base font-bold text-white">{q.q}</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {q.options.map((opt, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      SoundFX.tap();
                      void sendAction('quiz_answer', { optionIndex: idx });
                    }}
                    className="p-3 rounded-xl bg-white hover:bg-amber-300 text-slate-900 border border-white/30 text-left text-xs font-bold cursor-pointer transition"
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className={`p-6 rounded-2xl border ${theme.boardSurfaceClass} text-center space-y-2`}>
              <CheckCircle2 className="w-8 h-8 text-emerald-300 mx-auto" />
              <p className="text-sm font-bold text-white">
                {playingMatch.status === 'finished'
                  ? `मैच समाप्त! विजेता: ${winnerPlayer?.fullName || 'टाई'}`
                  : `आपने सभी ${QUIZ_QUESTIONS.length} सवाल पूरे कर लिए! अन्य खिलाड़ियों के पूरा होने का इंतज़ार करें...`}
              </p>
            </div>
          );
        })()}

        {variant === 'draw_guess' && playingMatch.status !== 'waiting' && (
          <DrawGuessBoard
            match={playingMatch}
            currentUserAccId={currentUser.accId}
            liveExtraStroke={liveStrokeEvent}
            batchFirestoreMode={!isSoloView && backendAvailable === false}
            onSendStroke={(segment) => {
              void sendAction('draw_stroke', { segment }, true);
            }}
            onSendStrokeBatch={(segments) => {
              void sendAction('draw_stroke_batch', { segments }, false);
            }}
            onClearCanvas={() => {
              SoundFX.tap();
              void sendAction('draw_clear', {}, true);
            }}
            onSubmitGuess={(guess) => {
              SoundFX.tap();
              void sendAction('draw_guess', { guess }, true);
            }}
          />
        )}

        {variant === 'mic_grab' && playingMatch.status !== 'waiting' && (
          <MicGrabBoard
            match={playingMatch}
            currentUserAccId={currentUser.accId}
            questions={QUIZ_QUESTIONS}
            onGrabMic={() => {
              SoundFX.tap();
              void sendAction('mic_grab_press', {}, true);
            }}
            onAnswerQuestion={(optionIndex) => {
              SoundFX.tap();
              void sendAction('mic_answer', { optionIndex }, true);
            }}
          />
        )}

        {!isSoloView && (
          <MatchLiveChatBar
            messages={playingMatch.chat || []}
            currentUserAccId={currentUser.accId}
            onSendChat={(text) => {
              void handleSendMatchChat(playingMatch.id, text);
            }}
          />
        )}
      </div>
    );
  }

  // Filter live open rooms
  const staleMatchCutoffMs = Date.now() - 24 * 3600 * 1000;
  const allOpenMatches = matches.filter((m) => {
    if (m.status === 'finished') return false;
    const ts = Date.parse(m.updatedAt || m.createdAt || '');
    if (m.status === 'waiting' && Number.isFinite(ts) && ts < staleMatchCutoffMs) return false;
    const design = getMatchRoomDesign(m);
    const isParticipant = currentUser ? m.players.some((p) => p.accId === currentUser.accId) : false;
    if (design.privacy === 'private' && !isParticipant) return false;
    return true;
  });

  // ===========================================================================
  // DEDICATED PER-GAME ROOM VIEW (`activeRoomVariant !== null`)
  // ===========================================================================
  if (activeRoomVariant) {
    const spec = getDedicatedGameSpec(activeRoomVariant);
    const savedPreset = loadSavedRoomDesign(activeRoomVariant);
    const roomTheme = GAME_ROOM_THEMES[savedPreset.themeId] || GAME_ROOM_THEMES[spec.defaultTheme];
    const roomMatches = allOpenMatches.filter((m) => getMatchVariant(m) === activeRoomVariant);

    return (
      <div className="space-y-4">
        {/* Dedicated Game Room Banner */}
        <section className={`rounded-3xl p-4 sm:p-6 border shadow-lg ${roomTheme.tableShellClass} space-y-4`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setActiveRoomVariant(null)}
              className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
              <span>सभी गेम्स ({DEDICATED_GAMES.length})</span>
            </button>
            <div className="flex items-center gap-2 text-xs font-bold tabular-nums text-white/85">
              <span>{spec.minPlayers === spec.maxPlayers ? `${spec.maxPlayers} Players` : `${spec.minPlayers}–${spec.maxPlayers} Players`}</span>
              <span aria-hidden="true">·</span>
              <span className="text-amber-300">+{spec.prizeXp} XP · +{spec.prizeCoins} 🪙</span>
            </div>
          </div>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5 min-w-0">
              <div className="w-14 h-14 rounded-2xl bg-white/15 border border-white/30 flex items-center justify-center shrink-0 shadow-md text-amber-300">
                {getVariantIcon(spec.variant)}
              </div>
              <div className="min-w-0 space-y-1">
                <p className="text-[11px] font-bold text-amber-300 uppercase tracking-wider">
                  Dedicated Game Room · {spec.hindiTitle}
                </p>
                <h2 className="text-xl sm:text-2xl font-black tracking-tight">{spec.title}</h2>
                <p className="text-xs sm:text-sm text-white/85 max-w-2xl leading-relaxed">
                  {spec.rulesHi}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void handleQuickMatch(spec.variant, false, savedPreset)}
                className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black flex items-center gap-1.5 cursor-pointer shadow whitespace-nowrap shrink-0"
              >
                <Zap className="w-4 h-4 shrink-0" />
                <span>तुरंत लाइव मैच</span>
              </button>

              <button
                type="button"
                onClick={() => void handleQuickMatch(spec.variant, true, savedPreset)}
                className="px-4 py-2.5 rounded-xl bg-white/18 hover:bg-white/28 border border-white/30 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Bot className="w-4 h-4 shrink-0" />
                <span>vs Smart AI</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!currentUser) {
                    onRequireLogin();
                    return;
                  }
                  setDesignerVariant(spec.variant);
                  setRoomDesignerOpen(true);
                }}
                className="px-4 py-2.5 rounded-xl bg-slate-950/50 hover:bg-slate-950/70 border border-amber-300/60 text-amber-300 text-xs font-black flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Palette className="w-4 h-4 shrink-0" />
                <span>कस्टम रूम डिज़ाइन करें</span>
              </button>
            </div>
          </div>
        </section>

        {/* Invite Code Join + Open Live Rooms for THIS Game */}
        <section className="bg-white rounded-3xl border border-slate-200 p-4 space-y-3 shadow-xs text-slate-900">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-black text-slate-900">
                {spec.shortTitle} लाइव रूम्स ({roomMatches.length})
              </h3>
              <p className="text-[11px] text-slate-500">
                पब्लिक टेबल जॉइन करें या मित्र का 6-अंकीय इनवाइट कोड डालें
              </p>
            </div>

            <form onSubmit={handleJoinByInviteCode} className="flex items-center gap-1.5">
              <div className="relative">
                <KeyRound className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={inviteCodeInput}
                  onChange={(e) => setInviteCodeInput(e.target.value)}
                  placeholder="रूम कोड (उदा. X8K2M1)"
                  className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-300 bg-slate-50 text-xs font-mono uppercase w-44 focus:outline-none focus:border-violet-600"
                />
              </div>
              <button
                type="submit"
                className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
              >
                कोड जॉइन
              </button>
            </form>
          </div>

          {roomMatches.length === 0 ? (
            <div className="py-6 text-center space-y-2.5">
              <p className="text-xs text-slate-500">
                अभी {spec.shortTitle} का कोई खुला पब्लिक टेबल नहीं है — ऊपर &quot;कस्टम रूम डिज़ाइन करें&quot; या &quot;तुरंत लाइव मैच&quot; दबाएं!
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {roomMatches.map((m) => {
                const d = getMatchRoomDesign(m);
                const t = GAME_ROOM_THEMES[d.themeId] || GAME_ROOM_THEMES.royal_navy;
                const joined = currentUser ? m.players.some((p) => p.accId === currentUser.accId) : false;
                return (
                  <div
                    key={m.id}
                    className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className={`w-9 h-9 rounded-xl bg-gradient-to-br ${t.swatch} shrink-0`} />
                      <div className="min-w-0">
                        <p className="text-xs font-black text-slate-900 truncate">{d.roomTitle || m.title}</p>
                        <p className="text-[11px] text-slate-500 tabular-nums">
                          {t.labelHi} · {m.players.length}/{m.maxPlayers} खिलाड़ी · {m.status === 'waiting' ? 'प्रतीक्षा' : 'लाइव'}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleJoinLiveMatch(m)}
                      className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:brightness-110 text-white text-xs font-black shrink-0 cursor-pointer flex items-center gap-1 whitespace-nowrap"
                    >
                      <Users className="w-3.5 h-3.5 shrink-0" />
                      <span>{joined ? 'टेबल खोलें' : 'जॉइन करें'}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <GameRoomDesignerModal
          isOpen={roomDesignerOpen}
          variant={designerVariant}
          currentUserName={currentUser?.fullName || 'VIP Player'}
          onClose={() => setRoomDesignerOpen(false)}
          onCreateRoom={(design) => {
            void handleCreateLiveMatch(designerVariant, design);
          }}
        />
      </div>
    );
  }

  // ===========================================================================
  // ALL 11 DEDICATED GAMES DIRECTORY VIEW (`activeRoomVariant === null`)
  // ===========================================================================
  return (
    <div className="space-y-4">
      {!currentUser && (
        <button
          type="button"
          onClick={onRequireLogin}
          className="w-full p-2.5 rounded-2xl bg-gradient-to-r from-violet-600 via-fuchsia-600 to-indigo-600 hover:brightness-110 text-white text-xs font-black flex items-center justify-between gap-2 shadow-sm cursor-pointer transition text-left"
        >
          <span className="truncate">🔒 गेम खेलने व अपना कस्टम रूम बनाने के लिए लॉगिन करें</span>
          <span className="px-2.5 py-1 rounded-full bg-amber-400 text-slate-950 font-black shrink-0 text-[10.5px] whitespace-nowrap">
            फ्री जॉइन / लॉगिन ↗
          </span>
        </button>
      )}

      {/* Header + Stats */}
      <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200 space-y-3 shadow-xs text-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-sm sm:text-base font-black text-slate-900">
              सभी रियल-टाइम गेम्स ({DEDICATED_GAMES.length} अलग गेमिंग रूम्स)
            </h3>
            <p className="text-[11px] text-slate-500">
              किसी भी गेम को चुनें — उसका अपना अलग लॉबी, नियम, कस्टम रूम डिज़ाइनर और AI मोड खुलेगा
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`text-[10.5px] font-black px-2.5 py-1 rounded-xl border flex items-center gap-1 whitespace-nowrap ${
                wsConnected || backendAvailable === false
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-slate-100 text-slate-600 border-slate-200'
              }`}
            >
              <Wifi className="w-3 h-3 shrink-0" />
              <span>{backendAvailable === false ? 'लाइव PvP सिंक' : `${onlineCount} ऑनलाइन`}</span>
            </span>
            <div className="text-[11px] font-black text-amber-900 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-xl tabular-nums whitespace-nowrap">
              🪙 {playerProfile?.coins ?? 0} · 🏆 {playerProfile?.wins ?? 0} जीत
            </div>
          </div>
        </div>

        {/* 11 Dedicated Game Room Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3">
          {DEDICATED_GAMES.map((spec) => (
            <div
              key={spec.variant}
              onClick={() => {
                if (!currentUser) {
                  onRequireLogin();
                  return;
                }
                setActiveRoomVariant(spec.variant);
                setDesignerVariant(spec.variant);
              }}
              className="rounded-2xl bg-slate-50 hover:bg-white border border-slate-200 hover:border-violet-400 p-3.5 flex flex-col justify-between gap-3 shadow-xs hover:shadow-md transition cursor-pointer"
            >
              <div className="flex items-start gap-3 min-w-0">
                <div
                  className={`w-11 h-11 rounded-xl bg-gradient-to-br ${spec.homeGradient} text-white flex items-center justify-center shrink-0 shadow-sm`}
                >
                  {getVariantIcon(spec.variant)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <h4 className="text-xs sm:text-sm font-black text-slate-900 truncate">{spec.title}</h4>
                  </div>
                  <p className="text-[11px] text-slate-600 truncate mt-0.5">{spec.hindiTitle} · {spec.tagline}</p>
                  <p className="text-[10.5px] font-bold text-emerald-700 mt-0.5 tabular-nums">
                    +{spec.prizeXp} XP · +{spec.prizeCoins} 🪙 · {spec.minPlayers}-{spec.maxPlayers}P
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!currentUser) {
                      onRequireLogin();
                      return;
                    }
                    setActiveRoomVariant(spec.variant);
                    setDesignerVariant(spec.variant);
                  }}
                  className={`py-2 px-2.5 rounded-xl bg-gradient-to-r ${spec.homeGradient} hover:brightness-110 text-white text-[11px] font-black flex items-center justify-center gap-1 cursor-pointer shadow-xs whitespace-nowrap`}
                >
                  <Gamepad2 className="w-3.5 h-3.5 shrink-0" />
                  <span>रूम खोलें</span>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!currentUser) {
                      onRequireLogin();
                      return;
                    }
                    setDesignerVariant(spec.variant);
                    setRoomDesignerOpen(true);
                  }}
                  className="py-2 px-2.5 rounded-xl bg-white hover:bg-violet-50 border border-slate-200 hover:border-violet-300 text-slate-800 text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <Palette className="w-3.5 h-3.5 text-violet-600 shrink-0" />
                  <span>डिज़ाइन करें</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Live Public Lobbies + Private Invite Join */}
      <div className="bg-white rounded-3xl border border-slate-200 p-4 space-y-3 shadow-xs text-slate-900">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <h4 className="text-sm font-black text-slate-900 flex items-center gap-2">
            <Gamepad2 className="w-4 h-4 text-violet-600" />
            <span>लाइव मल्टीप्लेयर लॉबी ({allOpenMatches.length})</span>
          </h4>
          <form onSubmit={handleJoinByInviteCode} className="flex items-center gap-1.5">
            <div className="relative">
              <KeyRound className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={inviteCodeInput}
                onChange={(e) => setInviteCodeInput(e.target.value)}
                placeholder="प्राइवेट रूम कोड..."
                className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-300 bg-slate-50 text-xs font-mono uppercase w-40 focus:outline-none focus:border-violet-600"
              />
            </div>
            <button
              type="submit"
              className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
            >
              कोड से जुड़ें
            </button>
          </form>
        </div>

        {allOpenMatches.length === 0 ? (
          <p className="text-xs text-slate-500 py-4 text-center">
            अभी कोई सक्रिय लाइव रूम नहीं है। ऊपर किसी भी गेम का रूम खोलकर तुरंत शुरू करें!
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {allOpenMatches.map((m) => {
              const v = getMatchVariant(m);
              const spec = getDedicatedGameSpec(v);
              const d = getMatchRoomDesign(m);
              const t = GAME_ROOM_THEMES[d.themeId] || GAME_ROOM_THEMES[spec.defaultTheme];
              const joined = currentUser ? m.players.some((p) => p.accId === currentUser.accId) : false;
              return (
                <div
                  key={m.id}
                  className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={`w-9 h-9 rounded-xl bg-gradient-to-br ${t.swatch} shrink-0`} />
                    <div className="min-w-0">
                      <p className="text-xs font-black text-slate-900 truncate">{d.roomTitle || m.title}</p>
                      <p className="text-[11px] text-slate-500 truncate tabular-nums">
                        {spec.shortTitle} · {t.labelHi} · {m.players.length}/{m.maxPlayers} खिलाड़ी
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleJoinLiveMatch(m)}
                    className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:brightness-110 text-white text-xs font-black shrink-0 cursor-pointer flex items-center gap-1 whitespace-nowrap"
                  >
                    <Users className="w-3.5 h-3.5 shrink-0" />
                    <span>{joined ? 'खोलें' : 'जॉइन करें'}</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <GameRoomDesignerModal
        isOpen={roomDesignerOpen}
        variant={designerVariant}
        currentUserName={currentUser?.fullName || 'VIP Player'}
        onClose={() => setRoomDesignerOpen(false)}
        onCreateRoom={(design) => {
          setActiveRoomVariant(designerVariant);
          void handleCreateLiveMatch(designerVariant, design);
        }}
      />
    </div>
  );
};
