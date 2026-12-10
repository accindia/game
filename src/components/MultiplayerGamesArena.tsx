import React, { useState, useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import {
  Gamepad2,
  Plus,
  Users,
  Dices,
  Brain,
  Grid3X3,
  Zap,
  ArrowLeft,
  Bot,
  CheckCircle2,
  Eye,
  EyeOff,
  Search,
  Sparkles,
  Vote,
  Brush,
  Mic,
  RotateCcw,
  Copy,
  Wifi,
} from 'lucide-react';
import {
  Member,
  MultiplayerGameMatch,
  MultiplayerGameType,
  PlayerProfile,
} from '../types';
import { ClubService } from '../services/clubService';
import { SoundFX } from '../utils/soundFx';
import { showToast } from '../utils/appFeedback';
import { apiUrl, wsUrl, isJsonResponse, probeBackendHealth } from '../utils/apiBase';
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
  DiceFace3D,
  MatchLiveChatBar,
  DrawStrokeSegment,
} from './RealTimeGameBoards';
import spyPartyArt from '../assets/images/weplay_spy_party_art_1796290468855.jpg';
import ludoQuizArt from '../assets/images/weplay_ludo_quiz_art_1796290468079.jpg';

interface MultiplayerGamesArenaProps {
  currentUser: Member | null;
  playerProfile: PlayerProfile | null;
  initialGame?: MultiplayerGameType | null;
  onRequireLogin: () => void;
  onProfileUpdated: (profile: PlayerProfile) => void;
}

const GAME_CATALOG: {
  id: MultiplayerGameType;
  title: string;
  subtitle: string;
  badge: string;
  maxPlayers: number;
  prizeXp: number;
  prizeCoins: number;
  accent: string;
  cardBg: string;
  icon: React.ReactNode;
}[] = [
  {
    id: 'whos_spy',
    title: "Who's the Spy? (कौन है जासूस)",
    subtitle: 'पहचान छुपाकर सुराग दें और जासूस पकड़ें',
    badge: 'POPULAR',
    maxPlayers: 4,
    prizeXp: 90,
    prizeCoins: 75,
    accent: 'from-sky-500 to-blue-600',
    cardBg: 'from-sky-50 via-white to-blue-50 border-sky-200',
    icon: <Search className="w-5 h-5" />,
  },
  {
    id: 'draw_guess',
    title: 'Guess My Drawing (लाइव ड्रॉ & गेस)',
    subtitle: 'लाइव कैनवास पर चित्र बनाएं व शब्द पहचानें',
    badge: 'LIVE DRAW',
    maxPlayers: 4,
    prizeXp: 95,
    prizeCoins: 80,
    accent: 'from-emerald-500 to-green-600',
    cardBg: 'from-emerald-50 via-white to-lime-50 border-emerald-200',
    icon: <Brush className="w-5 h-5" />,
  },
  {
    id: 'mic_grab',
    title: 'Mic Grab Showdown (माइक बज़र रेस)',
    subtitle: 'सबसे तेज़ बज़र दबाएं (ms) और जवाब जीतें',
    badge: 'BUZZER',
    maxPlayers: 4,
    prizeXp: 85,
    prizeCoins: 75,
    accent: 'from-rose-500 to-pink-600',
    cardBg: 'from-rose-50 via-white to-pink-50 border-rose-200',
    icon: <Mic className="w-5 h-5" />,
  },
  {
    id: 'ludo_sprint',
    title: 'लूडो स्प्रिंट रेस',
    subtitle: '2 से 4 खिलाड़ी डाइस रेस व कैप्चर',
    badge: 'HOT',
    maxPlayers: 4,
    prizeXp: 100,
    prizeCoins: 80,
    accent: 'from-purple-600 to-violet-700',
    cardBg: 'from-purple-50 via-white to-violet-50 border-purple-200',
    icon: <Dices className="w-5 h-5" />,
  },
  {
    id: 'quiz_battle',
    title: 'GK & टेक क्विज़ बैटल',
    subtitle: '12 सवालों का तेज़ ज्ञान लाइव मुकाबला',
    badge: 'TRIVIA',
    maxPlayers: 4,
    prizeXp: 80,
    prizeCoins: 70,
    accent: 'from-violet-600 to-fuchsia-600',
    cardBg: 'from-violet-50 via-white to-fuchsia-50 border-violet-200',
    icon: <Brain className="w-5 h-5" />,
  },
  {
    id: 'lucky_bingo',
    title: 'लकी बिंगो 5×5 पार्टी',
    subtitle: '2 लाइन पूरी करके B-I-N-G-O जीतें',
    badge: 'PARTY',
    maxPlayers: 4,
    prizeXp: 85,
    prizeCoins: 70,
    accent: 'from-amber-500 to-orange-600',
    cardBg: 'from-amber-50 via-white to-orange-50 border-amber-200',
    icon: <Sparkles className="w-5 h-5" />,
  },
  {
    id: 'tictactoe',
    title: 'टिक-टैक-टो ब्लिट्ज़',
    subtitle: '2-प्लेयर तेज़ रणनीति मुकाबला',
    badge: 'QUICK',
    maxPlayers: 2,
    prizeXp: 60,
    prizeCoins: 50,
    accent: 'from-blue-600 to-indigo-700',
    cardBg: 'from-indigo-50 via-white to-blue-50 border-indigo-200',
    icon: <Grid3X3 className="w-5 h-5" />,
  },
  {
    id: 'number_clash',
    title: 'Oh My Card · नंबर क्लैश ड्यूल',
    subtitle: '5-राउंड माइंड कार्ड नंबर लड़ाई',
    badge: 'DUEL',
    maxPlayers: 2,
    prizeXp: 70,
    prizeCoins: 60,
    accent: 'from-lime-600 to-emerald-700',
    cardBg: 'from-lime-50 via-white to-emerald-50 border-lime-200',
    icon: <Zap className="w-5 h-5" />,
  },
];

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

const SPY_WORD_PAIRS = [
  {
    civilian: 'आम (Mango)',
    spy: 'पपीता (Papaya)',
    civilianClues: ['यह गर्मियों का सबसे मशहूर फल है', 'यह पीले रंग का बहुत मीठा फल है', 'इसका जूस और अचार दोनों बनता है'],
    spyClues: ['यह स्वास्थ्य और पेट के लिए अच्छा फल है', 'यह पकने पर पीला-नारंगी दिखता है', 'इसे सुबह नाश्ते में खाना पसंद करते हैं'],
  },
  {
    civilian: 'चाय (Tea)',
    spy: 'कॉफ़ी (Coffee)',
    civilianClues: ['भारत में हर घर की सुबह इससे शुरू होती है', 'अदरक और इलायची के साथ इसका स्वाद बढ़ता है', 'इसे कुल्हड़ में पीने का मज़ा अलग है'],
    spyClues: ['यह थकान दूर करने वाला गर्म पेय है', 'पढ़ाई करते समय नींद भगाने के लिए पीते हैं', 'कैफ़े में दोस्तों के साथ इसे ऑर्डर करते हैं'],
  },
  {
    civilian: 'क्रिकेट (Cricket)',
    spy: 'फ़ुटबॉल (Football)',
    civilianClues: ['भारत में यह सबसे लोकप्रिय टीम खेल है', 'इसमें बल्ले और गेंद का उपयोग होता है', 'इसमें 11 खिलाड़ी एक टीम में खेलते हैं'],
    spyClues: ['यह दुनिया भर में बड़े मैदान पर खेला जाता है', 'इसमें दोनों तरफ़ गोल और 11 खिलाड़ी होते हैं', 'इसका विश्व कप करोड़ों लोग देखते हैं'],
  },
  {
    civilian: 'ताजमहल (Taj Mahal)',
    spy: 'लाल क़िला (Red Fort)',
    civilianClues: ['यह सफ़ेद संगमरमर से बनी विश्व धरोहर है', 'यह उत्तर प्रदेश के आगरा में स्थित है', 'दुनिया के सात अजूबों में इसका नाम है'],
    spyClues: ['यह भारत की ऐतिहासिक मुग़लकालीन इमारत है', 'हर साल लाखों पर्यटक इसे देखने आते हैं', 'यह यूनेस्को विश्व धरोहर स्थल में शामिल है'],
  },
  {
    civilian: 'मोबाइल फ़ोन (Smartphone)',
    spy: 'टैबलेट (Tablet)',
    civilianClues: ['यह हर किसी की जेब में आसानी से आ जाता है', 'इसमें कॉलिंग, WhatsApp और UPI हमेशा साथ रहते हैं', 'इसकी स्क्रीन लगभग 6 इंच की होती है'],
    spyClues: ['यह टचस्क्रीन डिजिटल डिवाइस है', 'इस पर वीडियो क्लास और गेम्स बढ़िया चलते हैं', 'इसमें Wi-Fi और बैटरी दोनों होते हैं'],
  },
  {
    civilian: 'ट्रेन (Train)',
    spy: 'मेट्रो (Metro)',
    civilianClues: ['यह पटरियों पर चलती है और लंबी दूरी तय करती है', 'इसमें स्लीपर और एसी कोच होते हैं', 'इसे भारतीय रेलवे संचालित करती है'],
    spyClues: ['यह शहर में पटरियों पर तेज़ गति से चलती है', 'इसमें सफ़र करने के लिए टोकन या कार्ड लगता है', 'इसके स्टेशन भूमिगत या एलिवेटेड होते हैं'],
  },
  {
    civilian: 'समोसा (Samosa)',
    spy: 'कचौड़ी (Kachori)',
    civilianClues: ['इसका आकार तिकोना होता है', 'इसके अंदर मसालेदार आलू की स्टफिंग होती है', 'बारिश के मौसम में चटनी के साथ खाते हैं'],
    spyClues: ['यह भारतीय स्ट्रीट फ़ूड का मशहूर नमकीन स्नैक है', 'इसे गरमा-गरम तेल में तला जाता है', 'हर हलवाई की दुकान पर शाम को मिलता है'],
  },
  {
    civilian: 'दिवाली (Diwali)',
    spy: 'होली (Holi)',
    civilianClues: ['इसे रोशनी और दीपों का त्योहार कहते हैं', 'इस दिन घर में रंगोली और लक्ष्मी पूजन होता है', 'मिठाइयाँ और पटाखे इसकी पहचान हैं'],
    spyClues: ['यह भारत का सबसे बड़ा पारिवारिक त्योहार है', 'सभी दोस्त और परिवार मिलकर गले लगते हैं', 'घर-घर में गुजिया और पकवान बनते हैं'],
  },
  {
    civilian: 'लैपटॉप (Laptop)',
    spy: 'डेस्कटॉप (Desktop)',
    civilianClues: ['इसे बैग में रखकर कहीं भी ले जा सकते हैं', 'इसमें इन-बिल्ट बैटरी और टचपैड होता है', 'कॉलेज प्रोजेक्ट और कोडिंग के लिए काम आता है'],
    spyClues: ['यह कंप्यूटर है जिस पर कीबोर्ड से काम होता है', 'ऑफ़िस और पढ़ाई दोनों में उपयोग होता है', 'इसमें विंडोज़ या लिनक्स चलता है'],
  },
  {
    civilian: 'गंगा नदी (Ganga)',
    spy: 'यमुना नदी (Yamuna)',
    civilianClues: ['यह भारत की सबसे पवित्र नदी मानी जाती है', 'हरिद्वार और काशी इसके तट पर बसे हैं', 'यह हिमालय के गंगोत्री से निकलती है'],
    spyClues: ['यह उत्तर भारत की प्रमुख हिमालयी नदी है', 'प्रयागराज संगम में इसका मिलन होता है', 'लाखों लोग इसके घाट पर स्नान करते हैं'],
  },
];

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

function checkTicTacToeWinner(cells: (string | null)[]): { winnerSymbol: string | null; line: number[] | null; isDraw: boolean } {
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
  const isDraw = cells.every((c) => c !== null);
  return { winnerSymbol: null, line: null, isDraw };
}

function pickSmartSoloTttCell(cells: (string | null)[]): number {
  const empties = cells.map((v, i) => (v === null ? i : -1)).filter((i) => i !== -1);
  if (empties.length === 0) return -1;
  for (const idx of empties) {
    const c = [...cells];
    c[idx] = 'O';
    if (checkTicTacToeWinner(c).winnerSymbol === 'O') return idx;
  }
  for (const idx of empties) {
    const c = [...cells];
    c[idx] = 'X';
    if (checkTicTacToeWinner(c).winnerSymbol === 'X') return idx;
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
  const [soloModeGame, setSoloModeGame] = useState<MultiplayerGameType | null>(null);
  const [rewardedMatchIds, setRewardedMatchIds] = useState<Record<string, boolean>>({});
  const [selectedSpotlight, setSelectedSpotlight] = useState<MultiplayerGameType | null>(initialGame);
  const [onlineCount, setOnlineCount] = useState<number>(1);
  const [wsConnected, setWsConnected] = useState<boolean>(false);
  const [backendAvailable, setBackendAvailable] = useState<boolean | null>(null);
  const [liveStrokeEvent, setLiveStrokeEvent] = useState<{
    matchId: string;
    segment: DrawStrokeSegment;
    ts: number;
  } | null>(null);
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    setSelectedSpotlight(initialGame);
    setActiveMatchId(null);
    setSoloModeGame(null);
  }, [initialGame]);

  // Solo TicTacToe state
  const [soloTttCells, setSoloTttCells] = useState<(string | null)[]>(Array(9).fill(null));
  const [soloTttTurn, setSoloTttTurn] = useState<'X' | 'O'>('X');
  const [soloTttStatus, setSoloTttStatus] = useState<'playing' | 'win' | 'lose' | 'draw'>('playing');

  // Solo Ludo Sprint state
  const [soloLudoPos, setSoloLudoPos] = useState({ player: 0, bot: 0 });
  const [soloLudoDice, setSoloLudoDice] = useState<number | null>(null);
  const [soloLudoMsg, setSoloLudoMsg] = useState('पासा फेंकें (Roll Dice) और रेस शुरू करें!');
  const [soloLudoWinner, setSoloLudoWinner] = useState<'player' | 'bot' | null>(null);

  // Solo Quiz state
  const [soloQuizIdx, setSoloQuizIdx] = useState(0);
  const [soloQuizScore, setSoloQuizScore] = useState(0);
  const [soloQuizDone, setSoloQuizDone] = useState(false);

  // Solo Number Clash state
  const [soloClashUsed, setSoloClashUsed] = useState<number[]>([]);
  const [soloBotUsed, setSoloBotUsed] = useState<number[]>([]);
  const [soloClashScores, setSoloClashScores] = useState({ player: 0, bot: 0 });
  const [soloClashLast, setSoloClashLast] = useState<string>('');

  // Solo & Live Who's the Spy state
  const [hideSpyWord, setHideSpyWord] = useState(false);
  const [liveSpyClue, setLiveSpyClue] = useState('');
  const [soloSpyIdx, setSoloSpyIdx] = useState(1);
  const [soloSpyPairIdx, setSoloSpyPairIdx] = useState(0);
  const [soloSpyClueInput, setSoloSpyClueInput] = useState('');
  const [soloSpyClues, setSoloSpyClues] = useState<{ seat: number; name: string; clue: string }[]>([]);
  const [soloSpyPhase, setSoloSpyPhase] = useState<'clue' | 'vote' | 'result'>('clue');
  const [soloSpyVotedSeat, setSoloSpyVotedSeat] = useState<number | null>(null);

  // Solo Lucky Bingo state
  const [soloBingoPlayerBoard, setSoloBingoPlayerBoard] = useState<number[]>(() => buildSeededBingoBoard('player_1'));
  const [soloBingoBotBoard, setSoloBingoBotBoard] = useState<number[]>(() => buildSeededBingoBoard('bot_1'));
  const [soloBingoCalled, setSoloBingoCalled] = useState<number[]>([]);
  const [soloBingoWinner, setSoloBingoWinner] = useState<'player' | 'bot' | null>(null);

  // Solo Draw & Guess and Solo Mic Grab interactive AI match states
  const [soloDrawMatch, setSoloDrawMatch] = useState<MultiplayerGameMatch | null>(null);
  const [soloMicMatch, setSoloMicMatch] = useState<MultiplayerGameMatch | null>(null);
  const soloSyntheticRewardedRef = useRef<string | null>(null);

  const [apiBusy, setApiBusy] = useState(false);

  const upsertLocalMatch = (updated: MultiplayerGameMatch) => {
    setMatches((prev) => {
      const exists = prev.some((m) => m.id === updated.id);
      if (!exists) return [updated, ...prev];
      return prev.map((m) => (m.id === updated.id ? updated : m));
    });
  };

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
            // ignore non-json message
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
            } catch {}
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

  useEffect(() => {
    if (!activeMatch || !currentUser || activeMatch.status !== 'finished') return;
    if (rewardedMatchIds[activeMatch.id]) return;
    const isParticipant = activeMatch.players.some((p) => p.accId === currentUser.accId);
    if (!isParticipant) return;

    setRewardedMatchIds((prev) => ({ ...prev, [activeMatch.id]: true }));
    const isWinner = activeMatch.winnerAccId === currentUser.accId;
    const xpGain = isWinner ? activeMatch.prizeXp : 20;
    const coinsGain = isWinner ? activeMatch.prizeCoins : 10;

    ClubService.awardXpAndCoins(
      currentUser,
      xpGain,
      coinsGain,
      { gamesPlayed: 1, wins: isWinner ? 1 : 0 },
      isWinner ? 'first_win' : undefined
    ).then(({ profile, leveledUp }) => {
      onProfileUpdated(profile);
      if (isWinner) {
        SoundFX.win();
        try {
          confetti({ particleCount: 70, spread: 70, origin: { y: 0.6 } });
        } catch {}
      }
      if (leveledUp) SoundFX.levelUp();
    });
  }, [activeMatch?.status, activeMatch?.id, activeMatch?.winnerAccId]);

  // Host-only Firestore automation for live matches when static hosting (GitHub Pages) is active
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
          timer = setTimeout(() => {
            void openMicGrabBuzzerFirestore(activeMatch.id);
          }, 1500);
        } else if (hasBot && st.phase === 'open') {
          timer = setTimeout(() => {
            void runBotStepFirestore(activeMatch.id);
          }, 1850);
        } else if (hasBot && st.phase === 'answering' && st.grabbedByAccId === BOT_ACC_ID) {
          timer = setTimeout(() => {
            void runBotStepFirestore(activeMatch.id);
          }, 1300);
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
          const st = JSON.parse(activeMatch.boardState) as { picks?: Record<string, number[]> };
          if ((st.picks?.[BOT_ACC_ID]?.length || 0) < (activeMatch.round || 1)) delayMs = 700;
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
        timer = setTimeout(() => {
          void runBotStepFirestore(activeMatch.id);
        }, delayMs);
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

  // Solo AI Draw & Guess automation
  useEffect(() => {
    if (soloModeGame !== 'draw_guess' || !soloDrawMatch || soloDrawMatch.status !== 'playing') return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    try {
      const st = JSON.parse(soloDrawMatch.boardState) as {
        wordIdx: number;
        drawerSlot: number;
        strokes: DrawStrokeSegment[];
      };
      const drawerAccId = soloDrawMatch.players[st.drawerSlot % soloDrawMatch.players.length]?.accId;
      const word = DRAW_WORD_BANK[st.wordIdx % DRAW_WORD_BANK.length];

      if (drawerAccId === BOT_ACC_ID) {
        const template = getBotShapeStrokes(word.id);
        const curLen = (st.strokes || []).length;
        if (curLen < template.length) {
          timer = setTimeout(() => {
            const batch = template.slice(curLen, curLen + 2);
            const res = applyMatchActionPure(soloDrawMatch, BOT_ACC_ID, 'draw_stroke_batch', { segments: batch });
            if (res.updated) setSoloDrawMatch(res.updated);
          }, 520);
        }
      } else if ((st.strokes || []).length >= 5) {
        timer = setTimeout(() => {
          const samples = ['Star', 'House', 'Sun', 'Tree', 'Car', word.aliases[0]];
          const pick = Math.random() < 0.45 ? word.aliases[0] : samples[Math.floor(Math.random() * samples.length)];
          const res = applyMatchActionPure(soloDrawMatch, BOT_ACC_ID, 'draw_guess', { guess: pick });
          if (res.updated) setSoloDrawMatch(res.updated);
        }, 2100);
      }
    } catch {}
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [soloModeGame, soloDrawMatch]);

  // Solo AI Mic Grab Showdown automation
  useEffect(() => {
    if (soloModeGame !== 'mic_grab' || !soloMicMatch || soloMicMatch.status !== 'playing') return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    try {
      const st = JSON.parse(soloMicMatch.boardState) as {
        phase: 'ready' | 'open' | 'answering';
        grabbedByAccId: string;
        qIdx: number;
      };
      if (st.phase === 'ready') {
        timer = setTimeout(() => {
          setSoloMicMatch((prev) => {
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
          const res = applyMatchActionPure(soloMicMatch, BOT_ACC_ID, 'mic_grab_press', {});
          if (res.updated) setSoloMicMatch(res.updated);
        }, 1750);
      } else if (st.phase === 'answering' && st.grabbedByAccId === BOT_ACC_ID) {
        timer = setTimeout(() => {
          const correctOpt = QUIZ_ANSWER_INDICES[st.qIdx % QUIZ_ANSWER_INDICES.length];
          const opt = Math.random() < 0.68 ? correctOpt : Math.floor(Math.random() * 4);
          const res = applyMatchActionPure(soloMicMatch, BOT_ACC_ID, 'mic_answer', { optionIndex: opt });
          if (res.updated) setSoloMicMatch(res.updated);
        }, 1350);
      }
    } catch {}
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [soloModeGame, soloMicMatch]);

  // Award XP & Coins once when a synthetic Solo Draw/Mic match finishes
  useEffect(() => {
    const finishedSolo =
      soloModeGame === 'draw_guess' && soloDrawMatch?.status === 'finished'
        ? soloDrawMatch
        : soloModeGame === 'mic_grab' && soloMicMatch?.status === 'finished'
        ? soloMicMatch
        : null;
    if (!finishedSolo || !currentUser) return;
    if (soloSyntheticRewardedRef.current === finishedSolo.id) return;
    soloSyntheticRewardedRef.current = finishedSolo.id;
    const isWin = finishedSolo.winnerAccId === currentUser.accId;
    void awardSoloReward(isWin ? finishedSolo.prizeXp : 30, isWin ? finishedSolo.prizeCoins : 20, isWin);
  }, [soloModeGame, soloDrawMatch?.id, soloDrawMatch?.status, soloMicMatch?.id, soloMicMatch?.status, currentUser?.accId]);

  const launchOfflineSoloFallback = (gameId: MultiplayerGameType) => {
    const soloSupported: MultiplayerGameType[] = [
      'whos_spy',
      'draw_guess',
      'mic_grab',
      'lucky_bingo',
      'tictactoe',
      'ludo_sprint',
      'quiz_battle',
      'number_clash',
    ];
    const resolvedGame = soloSupported.includes(gameId) ? gameId : 'quiz_battle';
    startSoloGame(resolvedGame);
    showToast('🤖 Smart AI Solo बोर्ड तैयार है!', 'info');
  };

  const handleCreateLiveMatch = async (gameId: MultiplayerGameType) => {
    if (!currentUser) {
      onRequireLogin();
      return;
    }
    if (backendAvailable === false) {
      if (apiBusy) return;
      setApiBusy(true);
      try {
        const created = await createMatchFirestore({
          gameType: gameId,
          accId: currentUser.accId,
          fullName: currentUser.fullName,
          level: playerProfile?.level || 1,
          avatarUrl: currentUser.avatarUrl || '',
        });
        if (!created) {
          launchOfflineSoloFallback(gameId);
          return;
        }
        SoundFX.tap();
        upsertLocalMatch(created);
        setSoloModeGame(null);
        setActiveMatchId(created.id);
        showToast('🎮 लाइव मल्टीप्लेयर रूम तैयार है! दोस्तों को जोड़ें या AI बॉट जोड़ें।', 'success');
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
          gameType: gameId,
          accId: currentUser.accId,
          fullName: currentUser.fullName,
          level: playerProfile?.level || 1,
          avatarUrl: currentUser.avatarUrl || '',
        }),
      });
      if (res.status === 404 || !isJsonResponse(res)) {
        setBackendAvailable(false);
        const created = await createMatchFirestore({
          gameType: gameId,
          accId: currentUser.accId,
          fullName: currentUser.fullName,
          level: playerProfile?.level || 1,
          avatarUrl: currentUser.avatarUrl || '',
        });
        if (!created) {
          launchOfflineSoloFallback(gameId);
          return;
        }
        SoundFX.tap();
        upsertLocalMatch(created);
        setSoloModeGame(null);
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
      setSoloModeGame(null);
      setActiveMatchId(data.match.id);
    } catch {
      launchOfflineSoloFallback(gameId);
    } finally {
      setApiBusy(false);
    }
  };

  const handleJoinLiveMatch = async (match: MultiplayerGameMatch) => {
    if (!currentUser) {
      onRequireLogin();
      return;
    }
    const alreadyIn = match.players.some((p) => p.accId === currentUser.accId);
    if (alreadyIn) {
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
        setSoloModeGame(null);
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
          setSoloModeGame(null);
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
      setActiveMatchId(data.match.id);
    } catch {
      showToast('नेटवर्क त्रुटि: मैच जॉइन नहीं हो सका।', 'error');
    }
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

  const handleQuickMatch = async (gameId: MultiplayerGameType, withBot = false) => {
    if (!currentUser) {
      onRequireLogin();
      return;
    }
    if (backendAvailable === false) {
      if (apiBusy) return;
      setApiBusy(true);
      try {
        const res = await quickMatchFirestore({
          gameType: gameId,
          accId: currentUser.accId,
          fullName: currentUser.fullName,
          level: playerProfile?.level || 1,
          avatarUrl: currentUser.avatarUrl || '',
          withBot,
        });
        if (!res.match) {
          launchOfflineSoloFallback(gameId);
          return;
        }
        SoundFX.tap();
        upsertLocalMatch(res.match);
        setSoloModeGame(null);
        setActiveMatchId(res.match.id);
        if (res.paired) {
          showToast('⚡ लाइव प्रतिद्वंद्वी मिल गया — मैच शुरू!', 'success');
        } else if (withBot) {
          showToast('🤖 Smart AI लाइव बोर्ड तैयार है!', 'success');
        } else {
          showToast('⚡ लाइव रूम बन गया — दूसरे खिलाड़ी के जुड़ते ही शुरू होगा!', 'info');
        }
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
          gameType: gameId,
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
          gameType: gameId,
          accId: currentUser.accId,
          fullName: currentUser.fullName,
          level: playerProfile?.level || 1,
          avatarUrl: currentUser.avatarUrl || '',
          withBot,
        });
        if (!fsRes.match) {
          launchOfflineSoloFallback(gameId);
          return;
        }
        SoundFX.tap();
        upsertLocalMatch(fsRes.match);
        setSoloModeGame(null);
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
      setSoloModeGame(null);
      setActiveMatchId(data.match.id);
      if (data.paired) {
        showToast('⚡ लाइव प्रतिद्वंद्वी मिल गया — मैच शुरू!', 'success');
      } else if (withBot) {
        showToast('🤖 Smart AI लाइव बोर्ड तैयार है!', 'success');
      }
    } catch {
      launchOfflineSoloFallback(gameId);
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

  const sendLiveMatchAction = async (
    actionType: string,
    payload: Record<string, unknown>,
    preferWs = true
  ): Promise<boolean> => {
    if (!activeMatch || !currentUser) return false;
    if (preferWs && wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'match:action',
          matchId: activeMatch.id,
          accId: currentUser.accId,
          actionType,
          payload,
        })
      );
      return true;
    }
    if (backendAvailable === false) {
      const res = await applyActionFirestore(activeMatch.id, currentUser.accId, actionType, payload);
      if (res.match) {
        upsertLocalMatch(res.match);
        return true;
      }
      if (res.error) showToast(res.error, 'warning');
      return false;
    }
    try {
      const res = await fetch(apiUrl(`/api/games/${encodeURIComponent(activeMatch.id)}/action`), {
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
  // LIVE MULTIPLAYER GAME ACTIONS (SERVER AUTHORITATIVE)
  // ===========================================================================
  const handleLiveTttMove = async (idx: number) => {
    if (!activeMatch || !currentUser || activeMatch.status !== 'playing') return;
    if (activeMatch.currentTurnAccId !== currentUser.accId) return;
    SoundFX.tap();
    await sendLiveMatchAction('ttt_move', { cellIndex: idx });
  };

  const handleLiveLudoRoll = async () => {
    if (!activeMatch || !currentUser || activeMatch.status !== 'playing') return;
    if (activeMatch.currentTurnAccId !== currentUser.accId) return;
    SoundFX.dice();
    await sendLiveMatchAction('ludo_roll', {});
  };

  const handleLiveQuizAnswer = async (optIndex: number) => {
    if (!activeMatch || !currentUser || activeMatch.status !== 'playing') return;
    SoundFX.tap();
    await sendLiveMatchAction('quiz_answer', { optionIndex: optIndex });
  };

  const handleLiveNumberClashPick = async (num: number) => {
    if (!activeMatch || !currentUser || activeMatch.status !== 'playing') return;
    SoundFX.tap();
    await sendLiveMatchAction('clash_pick', { number: num });
  };

  const handleLiveSpyClue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMatch || !currentUser || activeMatch.status !== 'playing' || !liveSpyClue.trim()) return;
    const text = liveSpyClue.trim().slice(0, 120);
    setLiveSpyClue('');
    SoundFX.tap();
    await sendLiveMatchAction('spy_clue', { clue: text });
  };

  const handleLiveSpyVote = async (targetAccId: string) => {
    if (!activeMatch || !currentUser || activeMatch.status !== 'playing') return;
    SoundFX.tap();
    await sendLiveMatchAction('spy_vote', { targetAccId });
  };

  const handleLiveBingoCall = async (num: number) => {
    if (!activeMatch || !currentUser || activeMatch.status !== 'playing') return;
    if (activeMatch.currentTurnAccId !== currentUser.accId) return;
    SoundFX.tap();
    await sendLiveMatchAction('bingo_call', { number: num });
  };

  // ===========================================================================
  // SOLO PRACTICE HANDLERS
  // ===========================================================================
  const startSoloGame = (gameType: MultiplayerGameType) => {
    if (!currentUser) {
      onRequireLogin();
      return;
    }
    SoundFX.tap();
    setActiveMatchId(null);
    setSoloModeGame(gameType);
    soloSyntheticRewardedRef.current = null;
    if (gameType === 'draw_guess') {
      setSoloDrawMatch(
        buildFreshMatchObject({
          gameType: 'draw_guess',
          accId: currentUser.accId,
          fullName: currentUser.fullName,
          level: playerProfile?.level || 1,
          avatarUrl: currentUser.avatarUrl || '',
          withBot: true,
        })
      );
    } else {
      setSoloDrawMatch(null);
    }
    if (gameType === 'mic_grab') {
      setSoloMicMatch(
        buildFreshMatchObject({
          gameType: 'mic_grab',
          accId: currentUser.accId,
          fullName: currentUser.fullName,
          level: playerProfile?.level || 1,
          avatarUrl: currentUser.avatarUrl || '',
          withBot: true,
        })
      );
    } else {
      setSoloMicMatch(null);
    }
    setSoloTttCells(Array(9).fill(null));
    setSoloTttTurn('X');
    setSoloTttStatus('playing');
    setSoloLudoPos({ player: 0, bot: 0 });
    setSoloLudoDice(null);
    setSoloLudoMsg('पासा फेंकें (Roll Dice) और AI बॉट से रेस जीतें!');
    setSoloLudoWinner(null);
    setSoloQuizIdx(0);
    setSoloQuizScore(0);
    setSoloQuizDone(false);
    setSoloClashUsed([]);
    setSoloBotUsed([]);
    setSoloClashScores({ player: 0, bot: 0 });
    setSoloClashLast('');
    setHideSpyWord(false);
    setSoloSpyIdx(Math.floor(Math.random() * 4));
    setSoloSpyPairIdx(Math.floor(Math.random() * SPY_WORD_PAIRS.length));
    setSoloSpyClueInput('');
    setSoloSpyClues([]);
    setSoloSpyPhase('clue');
    setSoloSpyVotedSeat(null);
    setSoloBingoPlayerBoard(buildSeededBingoBoard(`solo_p_${Date.now()}`));
    setSoloBingoBotBoard(buildSeededBingoBoard(`solo_b_${Date.now() + 7}`));
    setSoloBingoCalled([]);
    setSoloBingoWinner(null);
  };

  const awardSoloReward = async (xp: number, coins: number, isWin: boolean) => {
    if (!currentUser) return;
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
        confetti({ particleCount: 55, spread: 65, origin: { y: 0.65 } });
      } catch {}
    }
    if (leveledUp) SoundFX.levelUp();
  };

  const handleSoloTttClick = (idx: number) => {
    if (soloTttStatus !== 'playing' || soloTttTurn !== 'X' || soloTttCells[idx] !== null) return;
    const next = [...soloTttCells];
    next[idx] = 'X';
    SoundFX.tap();
    const res1 = checkTicTacToeWinner(next);
    if (res1.winnerSymbol === 'X') {
      setSoloTttCells(next);
      setSoloTttStatus('win');
      awardSoloReward(35, 25, true);
      return;
    }
    if (res1.isDraw) {
      setSoloTttCells(next);
      setSoloTttStatus('draw');
      awardSoloReward(15, 10, false);
      return;
    }

    setSoloTttCells(next);
    setSoloTttTurn('O');

    setTimeout(() => {
      const botPick = pickSmartSoloTttCell(next);
      if (botPick === -1) return;
      next[botPick] = 'O';
      const res2 = checkTicTacToeWinner(next);
      setSoloTttCells([...next]);
      if (res2.winnerSymbol === 'O') {
        setSoloTttStatus('lose');
        awardSoloReward(10, 5, false);
      } else if (res2.isDraw) {
        setSoloTttStatus('draw');
        awardSoloReward(15, 10, false);
      } else {
        setSoloTttTurn('X');
      }
    }, 500);
  };

  const handleSoloLudoRoll = () => {
    if (soloLudoWinner) return;
    const pDice = Math.floor(Math.random() * 6) + 1;
    SoundFX.dice();
    setSoloLudoDice(pDice);
    const pNext = soloLudoPos.player + pDice <= 24 ? soloLudoPos.player + pDice : soloLudoPos.player;

    if (pNext === 24) {
      setSoloLudoPos({ ...soloLudoPos, player: 24 });
      setSoloLudoWinner('player');
      setSoloLudoMsg('🏆 शानदार जीत! आपने बॉट से पहले फिनिश लाइन पार की (+50 XP, +40 🪙)');
      awardSoloReward(50, 40, true);
      return;
    }

    setSoloLudoPos((prev) => ({ ...prev, player: pNext }));
    setSoloLudoMsg(`आपने ${pDice} फेंका (टाइल ${pNext}/24)। अब बॉट की बारी...`);

    setTimeout(() => {
      const bDice = Math.floor(Math.random() * 6) + 1;
      const bNext = soloLudoPos.bot + bDice <= 24 ? soloLudoPos.bot + bDice : soloLudoPos.bot;
      setSoloLudoPos({ player: pNext, bot: bNext });
      if (bNext === 24) {
        setSoloLudoWinner('bot');
        setSoloLudoMsg(`बॉट ने ${bDice} फेंककर रेस जीत ली! फिर से कोशिश करें (+15 XP)`);
        awardSoloReward(15, 5, false);
      } else {
        setSoloLudoMsg(`आपने ${pDice} फेंका (${pNext}/24) · बॉट ने ${bDice} फेंका (${bNext}/24)`);
      }
    }, 550);
  };

  const handleSoloSpySubmitClue = (e: React.FormEvent) => {
    e.preventDefault();
    if (!soloSpyClueInput.trim() || soloSpyPhase !== 'clue') return;
    const pair = SPY_WORD_PAIRS[soloSpyPairIdx];
    const bots = [
      { seat: 1, name: 'रिया (Bot)' },
      { seat: 2, name: 'कबीर (Bot)' },
      { seat: 3, name: 'आरव (Bot)' },
    ];
    const cluesList = [
      { seat: 0, name: currentUser?.fullName || 'आप', clue: soloSpyClueInput.trim() },
      ...bots.map((b, i) => ({
        seat: b.seat,
        name: b.name,
        clue: b.seat === soloSpyIdx ? pair.spyClues[i % pair.spyClues.length] : pair.civilianClues[i % pair.civilianClues.length],
      })),
    ];
    SoundFX.tap();
    setSoloSpyClues(cluesList);
    setSoloSpyClueInput('');
    setSoloSpyPhase('vote');
  };

  const handleSoloSpyVote = (seatIdx: number) => {
    if (soloSpyPhase !== 'vote') return;
    SoundFX.tap();
    setSoloSpyVotedSeat(seatIdx);
    setSoloSpyPhase('result');
    const caught = seatIdx === soloSpyIdx;
    awardSoloReward(caught ? 75 : 25, caught ? 60 : 15, caught);
  };

  const handleSoloBingoPick = (num: number) => {
    if (soloBingoWinner || soloBingoCalled.includes(num)) return;
    SoundFX.tap();
    const afterPlayer = [...soloBingoCalled, num];
    const pSet = new Set(afterPlayer);
    const pLines = countBingoLines(soloBingoPlayerBoard, pSet);
    setSoloBingoCalled(afterPlayer);

    if (pLines >= 2) {
      setSoloBingoWinner('player');
      awardSoloReward(85, 70, true);
      return;
    }

    setTimeout(() => {
      const remaining = Array.from({ length: 25 }, (_, i) => i + 1).filter((x) => !afterPlayer.includes(x));
      if (remaining.length === 0) return;
      const botPick = remaining[Math.floor(Math.random() * remaining.length)];
      const afterBot = [...afterPlayer, botPick];
      const bSet = new Set(afterBot);
      setSoloBingoCalled(afterBot);
      const pLines2 = countBingoLines(soloBingoPlayerBoard, bSet);
      const bLines2 = countBingoLines(soloBingoBotBoard, bSet);
      if (pLines2 >= 2) {
        setSoloBingoWinner('player');
        awardSoloReward(85, 70, true);
      } else if (bLines2 >= 2) {
        setSoloBingoWinner('bot');
        awardSoloReward(20, 10, false);
      }
    }, 450);
  };

  // ===========================================================================
  // RENDER ACTIVE LIVE MULTIPLAYER MATCH
  // ===========================================================================
  if (activeMatch && currentUser) {
    const myIdx = activeMatch.players.findIndex((p) => currentUser && p.accId === currentUser.accId);
    const isMyTurn = Boolean(currentUser && activeMatch.currentTurnAccId === currentUser.accId);
    const winnerPlayer = activeMatch.players.find((p) => p.accId === activeMatch.winnerAccId);

    return (
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-4 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
          <div>
            <button
              type="button"
              onClick={() => setActiveMatchId(null)}
              className="text-xs font-bold text-[#2874f0] hover:underline flex items-center gap-1 mb-1 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>गेम लॉबी में वापस जाएं</span>
            </button>
            <h3 className="text-lg font-black text-slate-900">{activeMatch.title}</h3>
            <p className="text-xs text-slate-500 tabular-nums">
              इनाम: +{activeMatch.prizeXp} XP · +{activeMatch.prizeCoins} 🪙 · खिलाड़ी {activeMatch.players.length}/{activeMatch.maxPlayers}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(activeMatch.id).catch(() => {});
                showToast(`रूम ID कॉपी: ${activeMatch.id}`, 'success');
              }}
              className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
            >
              <Copy className="w-3 h-3" />
              <span>#{activeMatch.id.slice(-4).toUpperCase()}</span>
            </button>
            {activeMatch.status === 'finished' && (
              <button
                type="button"
                onClick={() => handleRematch(activeMatch.id)}
                className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-[#2874f0] hover:brightness-110 text-white text-xs font-black flex items-center gap-1 cursor-pointer shadow"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>रीमैच (Rematch)</span>
              </button>
            )}
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black ${
                activeMatch.status === 'finished'
                  ? 'bg-emerald-100 text-emerald-800'
                  : activeMatch.status === 'waiting'
                  ? 'bg-amber-100 text-amber-800'
                  : 'bg-blue-100 text-[#2874f0]'
              }`}
            >
              {activeMatch.status === 'waiting'
                ? 'दूसरे खिलाड़ी का इंतज़ार...'
                : activeMatch.status === 'playing'
                ? isMyTurn
                  ? 'आपकी बारी है!'
                  : 'मैच चालू है!'
                : winnerPlayer
                ? `🏆 विजेता: ${winnerPlayer.fullName}`
                : 'मैच बराबरी पर समाप्त'}
            </span>
          </div>
        </div>

        {/* Players Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {activeMatch.players.map((p, idx) => (
            <div
              key={p.accId}
              className={`p-3 rounded-2xl border text-xs ${
                activeMatch.currentTurnAccId === p.accId && activeMatch.status === 'playing'
                  ? 'bg-blue-50 border-[#2874f0]'
                  : 'bg-slate-50 border-slate-200'
              }`}
            >
              <p className="font-bold text-slate-900 truncate">
                #{idx + 1} {p.fullName} {activeMatch.gameType === 'tictactoe' ? (idx === 0 ? '(X)' : '(O)') : ''}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                LV.{p.level} · स्कोर: <strong className="text-slate-900">{p.score}</strong>
              </p>
            </div>
          ))}
        </div>

        {activeMatch.status === 'waiting' && (
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-3">
            <span>किसी दूसरे सदस्य के जॉइन करते ही मैच अपने आप शुरू हो जाएगा (अधिकतम {activeMatch.maxPlayers} खिलाड़ी)।</span>
            <div className="flex flex-wrap items-center gap-2">
              {activeMatch.hostAccId === currentUser?.accId && activeMatch.players.length < activeMatch.maxPlayers && (
                <button
                  type="button"
                  onClick={() => handleAddBotToLiveMatch(activeMatch.id)}
                  className="px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white font-bold cursor-pointer flex items-center gap-1.5"
                >
                  <Bot className="w-3.5 h-3.5" />
                  <span>AI बॉट जोड़ें</span>
                </button>
              )}
              {activeMatch.players.length >= 2 && activeMatch.hostAccId === currentUser?.accId && (
                <button
                  type="button"
                  onClick={() => handleStartWaitingMatch(activeMatch.id)}
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold cursor-pointer"
                >
                  अभी शुरू करें
                </button>
              )}
            </div>
          </div>
        )}

        {/* LIVE GAME 1: WHO'S THE SPY */}
        {activeMatch.gameType === 'whos_spy' && activeMatch.status !== 'waiting' && (() => {
          const state = JSON.parse(activeMatch.boardState) as {
            pairIdx: number;
            spySlot: number;
            clues: { accId: string; name: string; text: string }[];
            votes: Record<string, string>;
            phase: 'clue' | 'vote';
          };
          const pair = SPY_WORD_PAIRS[state.pairIdx % SPY_WORD_PAIRS.length];
          const isSpy = myIdx !== -1 && myIdx === state.spySlot % activeMatch.players.length;
          const myWord = isSpy ? pair.spy : pair.civilian;
          const myClueSubmitted = Boolean(currentUser && state.clues.some((c) => c.accId === currentUser.accId));
          const myVoted = Boolean(currentUser && state.votes[currentUser.accId]);
          const spyPlayer = activeMatch.players[state.spySlot % activeMatch.players.length];

          return (
            <div className="space-y-4">
              {/* WePlay Identity Banner */}
              <div className="rounded-2xl bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="text-[11px] font-bold text-amber-300 uppercase">आपकी गुप्त पहचान व शब्द</span>
                  <div className="text-lg font-black mt-0.5 flex items-center gap-2">
                    <span>{hideSpyWord ? '••••••••••' : myWord}</span>
                    {activeMatch.status === 'finished' && (
                      <span className="text-xs px-2 py-0.5 rounded bg-rose-500 text-white">
                        {isSpy ? 'Spy (जासूस)' : 'Civilian'}
                      </span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setHideSpyWord((v) => !v)}
                  className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  {hideSpyWord ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  <span>{hideSpyWord ? 'शब्द दिखाएं' : 'शब्द छिपाएं'}</span>
                </button>
              </div>

              {state.phase === 'clue' && activeMatch.status === 'playing' && (
                <form onSubmit={handleLiveSpyClue} className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    disabled={myClueSubmitted}
                    value={liveSpyClue}
                    onChange={(e) => setLiveSpyClue(e.target.value)}
                    placeholder={myClueSubmitted ? 'आपका सुराग दर्ज हो चुका है...' : 'अपने शब्द के बिना नाम लिए 1 छोटा सुराग लिखें...'}
                    className="flex-1 min-w-[200px] px-3 py-2.5 rounded-xl border border-slate-300 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={myClueSubmitted}
                    className="px-4 py-2.5 rounded-xl bg-[#2874f0] hover:bg-blue-700 disabled:bg-slate-300 text-white text-xs font-black cursor-pointer"
                  >
                    सुराग भेजें
                  </button>
                </form>
              )}

              {/* Clues Stage */}
              {state.clues.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {state.clues.map((c, idx) => (
                    <div key={idx} className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                      <span className="font-black text-[#2874f0]">{c.name}: </span>
                      <span className="text-slate-800">{c.text}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Voting Grid */}
              {state.phase === 'vote' && activeMatch.status === 'playing' && (
                <div className="space-y-2">
                  <p className="text-xs font-black text-rose-700 flex items-center gap-1.5">
                    <Vote className="w-4 h-4" />
                    सभी सुराग आ गए! बताएं इनमें से जासूस (Spy) कौन है?
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {activeMatch.players.map((p) => (
                      <button
                        key={p.accId}
                        type="button"
                        disabled={myVoted}
                        onClick={() => handleLiveSpyVote(p.accId)}
                        className="p-3 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-xs font-bold text-rose-950 cursor-pointer disabled:opacity-60"
                      >
                        वोट: {p.fullName}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {activeMatch.status === 'finished' && (
                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-center text-xs font-bold text-emerald-950">
                  🕵️ असली जासूस थे: <strong>{spyPlayer?.fullName}</strong> · विजेता: <strong>{winnerPlayer?.fullName}</strong>
                </div>
              )}
            </div>
          );
        })()}

        {/* LIVE GAME 2: LUCKY BINGO */}
        {activeMatch.gameType === 'lucky_bingo' && currentUser && (() => {
          const state = JSON.parse(activeMatch.boardState) as { called: number[]; log: string };
          const myBoard = buildSeededBingoBoard(currentUser.accId);
          const markedSet = new Set(state.called || []);
          const myLines = countBingoLines(myBoard, markedSet);

          return (
            <div className="space-y-4">
              <div className="p-3 rounded-xl bg-slate-900 text-white text-xs flex flex-wrap items-center justify-between gap-2">
                <span>{state.log}</span>
                <span className="font-mono font-black text-amber-300 tabular-nums">आपकी लाइनें: {myLines}/2</span>
              </div>
              <div className="max-w-sm mx-auto grid grid-cols-5 gap-2">
                {myBoard.map((num) => {
                  const marked = markedSet.has(num);
                  return (
                    <button
                      key={num}
                      type="button"
                      disabled={!isMyTurn || marked || activeMatch.status !== 'playing'}
                      onClick={() => handleLiveBingoCall(num)}
                      className={`h-12 rounded-xl font-mono font-black text-sm border transition cursor-pointer ${
                        marked
                          ? 'bg-gradient-to-br from-amber-400 to-orange-500 text-slate-950 border-amber-300 shadow'
                          : 'bg-slate-50 hover:bg-violet-50 border-slate-200 text-slate-900'
                      }`}
                    >
                      {num}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })()}

        {/* LIVE GAME 3: TIC-TAC-TOE */}
        {activeMatch.gameType === 'tictactoe' && (() => {
          const state = JSON.parse(activeMatch.boardState) as {
            cells: (string | null)[];
            winLine: number[] | null;
          };
          return (
            <div className="max-w-xs mx-auto grid grid-cols-3 gap-2.5">
              {state.cells.map((cell, idx) => {
                const isWinCell = state.winLine?.includes(idx);
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={!isMyTurn || cell !== null || activeMatch.status !== 'playing' || myIdx === -1}
                    onClick={() => handleLiveTttMove(idx)}
                    className={`h-24 rounded-2xl text-3xl font-black border-2 transition cursor-pointer flex items-center justify-center ${
                      isWinCell
                        ? 'bg-emerald-100 border-emerald-500 text-emerald-700'
                        : cell === 'X'
                        ? 'bg-blue-50 border-blue-200 text-[#2874f0]'
                        : cell === 'O'
                        ? 'bg-rose-50 border-rose-200 text-rose-600'
                        : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {cell || ''}
                  </button>
                );
              })}
            </div>
          );
        })()}

        {/* LIVE GAME 4: LUDO SPRINT */}
        {activeMatch.gameType === 'ludo_sprint' && (() => {
          const state = JSON.parse(activeMatch.boardState) as { lastDice: number | null; log: string };
          return (
            <div className="space-y-4">
              <div className="p-3 rounded-xl bg-slate-900 text-white text-xs flex flex-wrap items-center justify-between gap-2">
                <span className="flex-1 min-w-0">{state.log}</span>
                {state.lastDice && <DiceFace3D value={state.lastDice} />}
              </div>

              <div className="grid grid-cols-6 sm:grid-cols-8 gap-2">
                {Array.from({ length: 25 }, (_, tile) => {
                  const isSafe = tile === 0 || tile === 4 || tile === 10 || tile === 16 || tile === 22 || tile === 24;
                  const playersHere = activeMatch.players.filter((p) => p.position === tile);
                  return (
                    <div
                      key={tile}
                      className={`p-2 rounded-xl border text-center min-h-[54px] flex flex-col justify-between ${
                        tile === 24
                          ? 'bg-amber-100 border-amber-400'
                          : isSafe
                          ? 'bg-emerald-50 border-emerald-200'
                          : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <span className="text-[10px] font-mono text-slate-500">
                        {tile === 0 ? 'START' : tile === 24 ? '🏁 24' : isSafe ? `⭐ ${tile}` : tile}
                      </span>
                      <div className="flex items-center justify-center gap-1 flex-wrap mt-1">
                        {playersHere.map((p) => (
                          <span
                            key={p.accId}
                            className="px-1.5 py-0.5 rounded bg-[#2874f0] text-white text-[9px] font-black"
                            title={p.fullName}
                          >
                            {p.fullName.substring(0, 2).toUpperCase()}
                          </span>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              {activeMatch.status === 'playing' && isMyTurn && (
                <button
                  type="button"
                  onClick={handleLiveLudoRoll}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-700 text-white font-black text-sm flex items-center justify-center gap-2 shadow-md cursor-pointer hover:brightness-110"
                >
                  <Dices className="w-5 h-5" />
                  <span>पासा फेंकें (Roll Dice)</span>
                </button>
              )}
            </div>
          );
        })()}

        {/* LIVE GAME 5: QUIZ BATTLE */}
        {activeMatch.gameType === 'quiz_battle' && (() => {
          const state = JSON.parse(activeMatch.boardState) as { answers: Record<string, number[]> };
          const myAnswers = currentUser ? state.answers[currentUser.accId] || [] : [];
          const qIdx = myAnswers.length;
          const q = QUIZ_QUESTIONS[qIdx];

          return q && activeMatch.status === 'playing' ? (
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="text-xs font-bold text-[#2874f0]">
                सवाल {qIdx + 1} / {QUIZ_QUESTIONS.length}
              </div>
              <h4 className="text-base font-bold text-slate-900">{q.q}</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {q.options.map((opt, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleLiveQuizAnswer(idx)}
                    className="p-3 rounded-xl bg-white hover:bg-blue-50 border border-slate-200 hover:border-[#2874f0] text-left text-xs font-bold text-slate-800 cursor-pointer transition"
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="p-6 rounded-2xl bg-emerald-50 border border-emerald-200 text-center space-y-2">
              <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
              <p className="text-sm font-bold text-emerald-950">
                {activeMatch.status === 'finished'
                  ? `मैच समाप्त! विजेता: ${winnerPlayer?.fullName || 'टाई'}`
                  : `आपने सभी ${QUIZ_QUESTIONS.length} सवाल पूरे कर लिए! अन्य खिलाड़ियों के पूरा होने का इंतज़ार करें...`}
              </p>
            </div>
          );
        })()}

        {/* LIVE GAME 6: NUMBER CLASH */}
        {activeMatch.gameType === 'number_clash' && (() => {
          const state = JSON.parse(activeMatch.boardState) as {
            picks: Record<string, number[]>;
            history: string[];
          };
          const myPicks = currentUser ? state.picks[currentUser.accId] || [] : [];
          const alreadyPickedThisRound = myPicks.length >= (activeMatch.round || 1);

          return (
            <div className="space-y-4">
              <div className="text-xs font-bold text-slate-700">
                राउंड {activeMatch.round || 1} / 5 — अपनी रणनीतिक संख्या चुनें (प्रत्येक संख्या केवल 1 बार उपयोग होगी):
              </div>
              <div className="grid grid-cols-5 gap-2">
                {Array.from({ length: 15 }, (_, i) => i + 1).map((num) => {
                  const used = myPicks.includes(num);
                  return (
                    <button
                      key={num}
                      type="button"
                      disabled={used || alreadyPickedThisRound || activeMatch.status !== 'playing'}
                      onClick={() => handleLiveNumberClashPick(num)}
                      className={`py-3 rounded-xl font-mono font-black text-sm border transition cursor-pointer ${
                        used
                          ? 'bg-slate-100 text-slate-400 border-slate-200 line-through'
                          : alreadyPickedThisRound
                          ? 'bg-slate-50 text-slate-400 border-slate-200'
                          : 'bg-white hover:bg-rose-50 border-slate-300 hover:border-rose-500 text-slate-900'
                      }`}
                    >
                      {num}
                    </button>
                  );
                })}
              </div>

              {state.history.length > 0 && (
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1 text-xs text-slate-700">
                  {state.history.map((h, i) => (
                    <p key={i}>{h}</p>
                  ))}
                </div>
              )}
            </div>
          );
        })()}

        {/* LIVE GAME 7: GUESS MY DRAWING (REAL-TIME CANVAS + WEBSOCKET / FIRESTORE BATCH) */}
        {activeMatch.gameType === 'draw_guess' && currentUser && activeMatch.status !== 'waiting' && (
          <DrawGuessBoard
            match={activeMatch}
            currentUserAccId={currentUser.accId}
            liveExtraStroke={liveStrokeEvent}
            batchFirestoreMode={backendAvailable === false}
            onSendStroke={(segment) => {
              void sendLiveMatchAction('draw_stroke', { segment }, true);
            }}
            onSendStrokeBatch={(segments) => {
              void sendLiveMatchAction('draw_stroke_batch', { segments }, false);
            }}
            onClearCanvas={() => {
              SoundFX.tap();
              void sendLiveMatchAction('draw_clear', {}, true);
            }}
            onSubmitGuess={(guess) => {
              SoundFX.tap();
              void sendLiveMatchAction('draw_guess', { guess }, true);
            }}
          />
        )}

        {/* LIVE GAME 8: MIC GRAB SHOWDOWN (LIVE MS REACTION BUZZER) */}
        {activeMatch.gameType === 'mic_grab' && currentUser && activeMatch.status !== 'waiting' && (
          <MicGrabBoard
            match={activeMatch}
            currentUserAccId={currentUser.accId}
            questions={QUIZ_QUESTIONS}
            onGrabMic={() => {
              SoundFX.tap();
              void sendLiveMatchAction('mic_grab_press', {}, true);
            }}
            onAnswerQuestion={(optionIndex) => {
              SoundFX.tap();
              void sendLiveMatchAction('mic_answer', { optionIndex }, true);
            }}
          />
        )}

        {/* REAL-TIME MATCH CHAT & QUICK EMOJI REACTIONS */}
        <MatchLiveChatBar
          messages={activeMatch.chat || []}
          currentUserAccId={currentUser.accId}
          onSendChat={(text) => {
            void handleSendMatchChat(activeMatch.id, text);
          }}
        />
      </div>
    );
  }

  // ===========================================================================
  // RENDER SOLO PRACTICE VIEW (ALL 6 GAMES PLAYABLE VS SMART AI)
  // ===========================================================================
  if (soloModeGame && currentUser) {
    const soloMeta = GAME_CATALOG.find((g) => g.id === soloModeGame);
    return (
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-4 sm:p-6 space-y-5">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div>
            <button
              type="button"
              onClick={() => setSoloModeGame(null)}
              className="text-xs font-bold text-[#2874f0] hover:underline flex items-center gap-1 mb-1 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>WePlay गेम अरीना पर वापस जाएं</span>
            </button>
            <h3 className="text-base font-black text-slate-900">
              {soloMeta?.title} · सोलो प्रैक्टिस (AI बॉट)
            </h3>
          </div>
          <Bot className="w-6 h-6 text-violet-600" />
        </div>

        {/* SOLO WHO'S THE SPY (WePlay Character Lineup & Identity Style) */}
        {soloModeGame === 'whos_spy' && (() => {
          const pair = SPY_WORD_PAIRS[soloSpyPairIdx];
          const isPlayerSpy = soloSpyIdx === 0;
          const myWord = isPlayerSpy ? pair.spy : pair.civilian;
          const stagePlayers = [
            { seat: 0, name: currentUser?.fullName || 'आप', color: 'from-blue-500 to-indigo-600', emoji: '🕵️' },
            { seat: 1, name: 'रिया', color: 'from-pink-500 to-rose-600', emoji: '🎩' },
            { seat: 2, name: 'कबीर', color: 'from-amber-500 to-orange-600', emoji: '🕶️' },
            { seat: 3, name: 'आरव', color: 'from-emerald-500 to-teal-600', emoji: '🎧' },
          ];

          return (
            <div className="space-y-4">
              {/* WePlay Role & Word Banner */}
              <div className="rounded-2xl bg-gradient-to-r from-slate-900 via-sky-950 to-indigo-950 text-white p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="text-[11px] font-bold text-amber-300">आपकी पहचान & गुप्त शब्द</span>
                  <div className="text-lg font-black mt-0.5 flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-lg bg-rose-500 text-xs font-black">
                      {soloSpyPhase === 'result' ? (isPlayerSpy ? 'Identity: Spy' : 'Identity: Civilian') : 'गुप्त कार्ड'}
                    </span>
                    <span>{hideSpyWord ? '••••••••' : myWord}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setHideSpyWord((v) => !v)}
                  className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  {hideSpyWord ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  <span>{hideSpyWord ? 'दिखाएं' : 'छिपाएं'}</span>
                </button>
              </div>

              {/* Character Lineup Stage */}
              <div className="grid grid-cols-4 gap-2.5">
                {stagePlayers.map((sp) => (
                  <div
                    key={sp.seat}
                    className={`p-3 rounded-2xl border text-center transition ${
                      soloSpyPhase === 'result' && sp.seat === soloSpyIdx
                        ? 'bg-rose-50 border-rose-500 ring-2 ring-rose-300'
                        : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className={`w-12 h-12 mx-auto rounded-2xl bg-gradient-to-br ${sp.color} text-white flex items-center justify-center text-2xl shadow`}>
                      {sp.emoji}
                    </div>
                    <p className="text-xs font-black text-slate-900 mt-2 truncate">{sp.name}</p>
                    <span className="text-[10px] font-mono text-slate-500">सीट #{sp.seat + 1}</span>
                  </div>
                ))}
              </div>

              {soloSpyPhase === 'clue' && (
                <form onSubmit={handleSoloSpySubmitClue} className="space-y-2.5">
                  <label className="block text-xs font-bold text-slate-700">
                    अपना 1-लाइन का सुराग लिखें (बिना शब्द का नाम लिखे):
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      required
                      value={soloSpyClueInput}
                      onChange={(e) => setSoloSpyClueInput(e.target.value)}
                      placeholder="उदा. यह हर किसी को बहुत पसंद है..."
                      className="flex-1 min-w-[200px] px-3 py-2.5 rounded-xl border border-slate-300 text-xs"
                    />
                    <button
                      type="submit"
                      className="px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-black cursor-pointer"
                    >
                      सुराग लॉक करें
                    </button>
                  </div>
                </form>
              )}

              {soloSpyClues.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-black text-slate-800">सभी खिलाड़ियों के सुराग:</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {soloSpyClues.map((c) => (
                      <div key={c.seat} className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                        <span className="font-black text-[#2874f0]">#{c.seat + 1} {c.name}: </span>
                        <span>{c.clue}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {soloSpyPhase === 'vote' && (
                <div className="space-y-2">
                  <p className="text-xs font-black text-rose-700">वोट करें — जासूस (Spy) किस सीट पर है?</p>
                  <div className="grid grid-cols-3 gap-2.5">
                    {stagePlayers.slice(1).map((sp) => (
                      <button
                        key={sp.seat}
                        type="button"
                        onClick={() => handleSoloSpyVote(sp.seat)}
                        className="py-2.5 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black cursor-pointer"
                      >
                        वोट #{sp.seat + 1} ({sp.name})
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {soloSpyPhase === 'result' && (
                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-center space-y-2.5">
                  <p className="text-sm font-black text-slate-900">
                    {soloSpyVotedSeat === soloSpyIdx
                      ? '🏆 सही पकड़ा! आपने जासूस को पहचान लिया (+75 XP, +60 🪙)'
                      : `🕵️ असली जासूस थे: ${stagePlayers[soloSpyIdx].name} (सीट #${soloSpyIdx + 1})! (+25 XP)`}
                  </p>
                  <p className="text-xs text-slate-600">
                    नागरिक शब्द: <strong>{pair.civilian}</strong> · जासूस शब्द: <strong>{pair.spy}</strong>
                  </p>
                  <button
                    type="button"
                    onClick={() => startSoloGame('whos_spy')}
                    className="px-5 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer"
                  >
                    नया राउंड खेलें
                  </button>
                </div>
              )}
            </div>
          );
        })()}

        {/* SOLO LUCKY BINGO 5x5 */}
        {soloModeGame === 'lucky_bingo' && (() => {
          const markedSet = new Set(soloBingoCalled);
          const playerLines = countBingoLines(soloBingoPlayerBoard, markedSet);
          const botLines = countBingoLines(soloBingoBotBoard, markedSet);
          const bingoLetters = ['B', 'I', 'N', 'G', 'O'];

          return (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-2xl bg-slate-900 text-white text-xs">
                <div className="flex items-center gap-1.5">
                  {bingoLetters.map((ltr, idx) => (
                    <span
                      key={ltr}
                      className={`w-7 h-7 rounded-lg font-black flex items-center justify-center ${
                        idx < playerLines ? 'bg-amber-400 text-slate-950' : 'bg-white/15 text-slate-300'
                      }`}
                    >
                      {ltr}
                    </span>
                  ))}
                  <span className="ml-2 font-bold">लक्ष्य: 2 लाइन</span>
                </div>
                <span className="tabular-nums text-amber-300 font-bold">आप: {playerLines} · AI: {botLines}</span>
              </div>

              <div className="max-w-sm mx-auto grid grid-cols-5 gap-2">
                {soloBingoPlayerBoard.map((n) => {
                  const isCalled = markedSet.has(n);
                  return (
                    <button
                      key={n}
                      type="button"
                      disabled={isCalled || Boolean(soloBingoWinner)}
                      onClick={() => handleSoloBingoPick(n)}
                      className={`h-12 rounded-xl font-mono font-black text-sm border transition cursor-pointer ${
                        isCalled
                          ? 'bg-gradient-to-br from-amber-400 to-orange-500 text-slate-950 border-amber-300 shadow'
                          : 'bg-slate-50 hover:bg-violet-50 border-slate-200 text-slate-900'
                      }`}
                    >
                      {n}
                    </button>
                  );
                })}
              </div>

              {soloBingoWinner && (
                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-center space-y-2.5">
                  <p className="text-sm font-black text-emerald-950">
                    {soloBingoWinner === 'player'
                      ? '🏆 B-I-N-G-O! आप जीत गए! (+85 XP, +70 🪙)'
                      : 'AI बॉट ने पहले 2 लाइनें पूरी कर लीं! फिर से कोशिश करें (+20 XP)'}
                  </p>
                  <button
                    type="button"
                    onClick={() => startSoloGame('lucky_bingo')}
                    className="px-5 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer"
                  >
                    नया बिंगो कार्ड खेलें
                  </button>
                </div>
              )}
            </div>
          );
        })()}

        {soloModeGame === 'tictactoe' && (
          <div className="space-y-4 text-center">
            <p className="text-xs font-bold text-slate-700">
              {soloTttStatus === 'playing'
                ? soloTttTurn === 'X'
                  ? 'आपकी बारी (X)'
                  : 'AI सोच रहा है (O)...'
                : soloTttStatus === 'win'
                ? '🏆 आप जीत गए! (+35 XP, +25 🪙)'
                : soloTttStatus === 'lose'
                ? 'AI जीत गया! (+10 XP)'
                : 'मैच ड्रॉ! (+15 XP)'}
            </p>
            <div className="max-w-xs mx-auto grid grid-cols-3 gap-2.5">
              {soloTttCells.map((cell, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => handleSoloTttClick(i)}
                  className={`h-24 rounded-2xl text-3xl font-black border-2 cursor-pointer ${
                    cell === 'X'
                      ? 'bg-blue-50 border-blue-300 text-[#2874f0]'
                      : cell === 'O'
                      ? 'bg-rose-50 border-rose-300 text-rose-600'
                      : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {cell || ''}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => startSoloGame('tictactoe')}
              className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer"
            >
              फिर से खेलें
            </button>
          </div>
        )}

        {soloModeGame === 'ludo_sprint' && (
          <div className="space-y-4">
            <div className="p-3 rounded-xl bg-slate-900 text-white text-xs flex items-center justify-between">
              <span>{soloLudoMsg}</span>
              {soloLudoDice && <span className="font-mono text-amber-300 font-black">🎲 {soloLudoDice}</span>}
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-blue-50 border border-blue-200">
                <p className="font-bold text-[#2874f0]">आप: टाइल {soloLudoPos.player}/24</p>
                <div className="h-2.5 bg-blue-200 rounded-full mt-2 overflow-hidden">
                  <div className="h-full bg-[#2874f0]" style={{ width: `${(soloLudoPos.player / 24) * 100}%` }} />
                </div>
              </div>
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200">
                <p className="font-bold text-rose-700">AI बॉट: टाइल {soloLudoPos.bot}/24</p>
                <div className="h-2.5 bg-rose-200 rounded-full mt-2 overflow-hidden">
                  <div className="h-full bg-rose-600" style={{ width: `${(soloLudoPos.bot / 24) * 100}%` }} />
                </div>
              </div>
            </div>
            {soloLudoWinner ? (
              <button
                type="button"
                onClick={() => startSoloGame('ludo_sprint')}
                className="w-full py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer"
              >
                नई रेस शुरू करें
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSoloLudoRoll}
                className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer"
              >
                🎲 पासा फेंकें (Roll Dice)
              </button>
            )}
          </div>
        )}

        {soloModeGame === 'quiz_battle' && (
          <div className="space-y-4">
            {soloQuizDone ? (
              <div className="p-6 rounded-2xl bg-emerald-50 border border-emerald-200 text-center space-y-3">
                <h4 className="text-lg font-black text-emerald-950">क्विज़ पूरा हुआ! स्कोर: {soloQuizScore}/100</h4>
                <button
                  type="button"
                  onClick={() => startSoloGame('quiz_battle')}
                  className="px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                >
                  दोबारा खेलें
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs font-bold text-[#2874f0]">
                  सवाल {soloQuizIdx + 1} / {QUIZ_QUESTIONS.length} · स्कोर: {soloQuizScore}
                </p>
                <h4 className="text-base font-bold text-slate-900">{QUIZ_QUESTIONS[soloQuizIdx].q}</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {QUIZ_QUESTIONS[soloQuizIdx].options.map((opt, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        const correct = QUIZ_QUESTIONS[soloQuizIdx].answerIndex === idx;
                        const nextScore = soloQuizScore + (correct ? 20 : 0);
                        SoundFX.tap();
                        setSoloQuizScore(nextScore);
                        if (soloQuizIdx + 1 >= QUIZ_QUESTIONS.length) {
                          setSoloQuizDone(true);
                          awardSoloReward(nextScore >= 60 ? 50 : 20, nextScore >= 60 ? 40 : 15, nextScore >= 60);
                        } else {
                          setSoloQuizIdx(soloQuizIdx + 1);
                        }
                      }}
                      className="p-3 rounded-xl border border-slate-200 hover:border-[#2874f0] hover:bg-blue-50 text-left text-xs font-bold cursor-pointer"
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {soloModeGame === 'number_clash' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs font-bold bg-slate-50 p-3 rounded-xl border border-slate-200">
              <span className="text-[#2874f0]">आप: {soloClashScores.player}</span>
              <span>राउंड: {Math.min(5, soloClashUsed.length + 1)} / 5</span>
              <span className="text-rose-600">AI बॉट: {soloClashScores.bot}</span>
            </div>
            {soloClashLast && <p className="text-xs font-semibold text-slate-700">{soloClashLast}</p>}
            {soloClashUsed.length >= 5 ? (
              <div className="text-center space-y-3 p-4 rounded-xl bg-amber-50 border border-amber-200">
                <p className="text-sm font-black text-amber-950">
                  {soloClashScores.player > soloClashScores.bot
                    ? '🏆 आप नंबर क्लैश जीत गए!'
                    : soloClashScores.player < soloClashScores.bot
                    ? 'AI बॉट जीत गया!'
                    : 'मैच बराबरी पर रहा!'}
                </p>
                <button
                  type="button"
                  onClick={() => startSoloGame('number_clash')}
                  className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer"
                >
                  फिर खेलें
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-5 gap-2">
                {Array.from({ length: 15 }, (_, i) => i + 1).map((n) => {
                  const used = soloClashUsed.includes(n);
                  return (
                    <button
                      key={n}
                      type="button"
                      disabled={used}
                      onClick={() => {
                        const availBot = Array.from({ length: 15 }, (_, i) => i + 1).filter(
                          (x) => !soloBotUsed.includes(x)
                        );
                        const botNum = availBot[Math.floor(Math.random() * availBot.length)];
                        SoundFX.tap();
                        const nextP = soloClashScores.player + (n > botNum ? 1 : 0);
                        const nextB = soloClashScores.bot + (botNum > n ? 1 : 0);
                        const nextUsed = [...soloClashUsed, n];
                        setSoloClashUsed(nextUsed);
                        setSoloBotUsed([...soloBotUsed, botNum]);
                        setSoloClashScores({ player: nextP, bot: nextB });
                        setSoloClashLast(`आपने चुना ${n} बनाम बॉट ने चुना ${botNum}`);
                        if (nextUsed.length >= 5) {
                          awardSoloReward(nextP > nextB ? 45 : 20, nextP > nextB ? 35 : 10, nextP > nextB);
                        }
                      }}
                      className={`py-2.5 rounded-xl font-mono font-black text-xs border cursor-pointer ${
                        used ? 'bg-slate-100 text-slate-400 line-through' : 'bg-white hover:bg-rose-50 border-slate-300'
                      }`}
                    >
                      {n}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
        {soloModeGame === 'draw_guess' && soloDrawMatch && (() => {
          const winnerPlayer = soloDrawMatch.players.find((p) => p.accId === soloDrawMatch.winnerAccId);
          return (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                {soloDrawMatch.players.map((p) => (
                  <div key={p.accId} className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between">
                    <span className="font-black text-slate-900 truncate">{p.fullName}</span>
                    <span className="font-mono font-black text-emerald-700">{p.score} अंक</span>
                  </div>
                ))}
              </div>
              <DrawGuessBoard
                match={soloDrawMatch}
                currentUserAccId={currentUser.accId}
                batchFirestoreMode={false}
                onSendStroke={(segment) => {
                  const res = applyMatchActionPure(soloDrawMatch, currentUser.accId, 'draw_stroke', { segment });
                  if (res.updated) setSoloDrawMatch(res.updated);
                }}
                onClearCanvas={() => {
                  SoundFX.tap();
                  const res = applyMatchActionPure(soloDrawMatch, currentUser.accId, 'draw_clear', {});
                  if (res.updated) setSoloDrawMatch(res.updated);
                }}
                onSubmitGuess={(guess) => {
                  SoundFX.tap();
                  const res = applyMatchActionPure(soloDrawMatch, currentUser.accId, 'draw_guess', { guess });
                  if (res.updated) setSoloDrawMatch(res.updated);
                  else if (res.error) showToast(res.error, 'warning');
                }}
              />
              {soloDrawMatch.status === 'finished' && (
                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-center space-y-2.5">
                  <p className="text-sm font-black text-emerald-950">
                    {soloDrawMatch.winnerAccId === currentUser.accId
                      ? '🏆 शानदार जीत! आपने Draw & Guess जीत लिया!'
                      : `मैच समाप्त! विजेता: ${winnerPlayer?.fullName || 'AI बॉट'}`}
                  </p>
                  <button
                    type="button"
                    onClick={() => startSoloGame('draw_guess')}
                    className="px-5 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer"
                  >
                    फिर से खेलें
                  </button>
                </div>
              )}
            </div>
          );
        })()}

        {soloModeGame === 'mic_grab' && soloMicMatch && (() => {
          const winnerPlayer = soloMicMatch.players.find((p) => p.accId === soloMicMatch.winnerAccId);
          return (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                {soloMicMatch.players.map((p) => (
                  <div key={p.accId} className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-between">
                    <span className="font-black text-slate-900 truncate">{p.fullName}</span>
                    <span className="font-mono font-black text-rose-700">{p.score} अंक</span>
                  </div>
                ))}
              </div>
              <MicGrabBoard
                match={soloMicMatch}
                currentUserAccId={currentUser.accId}
                questions={QUIZ_QUESTIONS}
                onGrabMic={() => {
                  SoundFX.tap();
                  const res = applyMatchActionPure(soloMicMatch, currentUser.accId, 'mic_grab_press', {});
                  if (res.updated) setSoloMicMatch(res.updated);
                }}
                onAnswerQuestion={(optionIndex) => {
                  SoundFX.tap();
                  const res = applyMatchActionPure(soloMicMatch, currentUser.accId, 'mic_answer', { optionIndex });
                  if (res.updated) setSoloMicMatch(res.updated);
                }}
              />
              {soloMicMatch.status === 'finished' && (
                <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-center space-y-2.5">
                  <p className="text-sm font-black text-rose-950">
                    {soloMicMatch.winnerAccId === currentUser.accId
                      ? '🏆 माइक बज़र चैंपियन! आपने AI बॉट को हराया!'
                      : `मैच समाप्त! विजेता: ${winnerPlayer?.fullName || 'AI बॉट'}`}
                  </p>
                  <button
                    type="button"
                    onClick={() => startSoloGame('mic_grab')}
                    className="px-5 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer"
                  >
                    फिर से खेलें
                  </button>
                </div>
              )}
            </div>
          );
        })()}
      </div>
    );
  }

  // ===========================================================================
  // RENDER WEPLAY PARTY GAMES HUB + FEATURED HERO + 6 GAMES + LIVE ROOMS
  // ===========================================================================
  const staleMatchCutoffMs = Date.now() - 24 * 3600 * 1000;
  const openMatches = matches.filter((m) => {
    if (m.status === 'finished') return false;
    const ts = Date.parse(m.updatedAt || m.createdAt || '');
    if (m.status === 'waiting' && Number.isFinite(ts) && ts < staleMatchCutoffMs) return false;
    return true;
  });

  const spotlightMeta = selectedSpotlight ? GAME_CATALOG.find((g) => g.id === selectedSpotlight) : null;

  return (
    <div className="space-y-3">
      {spotlightMeta && currentUser && (
        <div className={`rounded-2xl bg-gradient-to-r ${spotlightMeta.accent} text-white p-3.5 shadow-lg border-2 border-yellow-300 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 animate-fadeIn`}>
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-white/20 border border-white/40 flex items-center justify-center shrink-0">
              {spotlightMeta.icon}
            </div>
            <div className="min-w-0">
              <span className="text-[9.5px] font-black uppercase bg-yellow-300 text-slate-950 px-2 py-0.5 rounded-full">
                ⚡ चुना गया गेम
              </span>
              <h3 className="text-sm sm:text-base font-black truncate mt-0.5">{spotlightMeta.title}</h3>
              <p className="text-[11px] text-white/90 truncate">{spotlightMeta.subtitle}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto shrink-0">
            <button
              type="button"
              onClick={() => handleQuickMatch(spotlightMeta.id, false)}
              className="flex-1 sm:flex-none px-4 py-2 rounded-xl bg-amber-300 hover:bg-amber-200 text-slate-950 text-xs font-black cursor-pointer shadow"
            >
              ⚡ तुरंत लाइव मैच
            </button>
            <button
              type="button"
              onClick={() => handleQuickMatch(spotlightMeta.id, true)}
              className="flex-1 sm:flex-none px-4 py-2 rounded-xl bg-white/20 hover:bg-white/30 text-white text-xs font-black cursor-pointer border border-white/30"
            >
              🤖 vs Smart AI
            </button>
            <button
              type="button"
              onClick={() => handleCreateLiveMatch(spotlightMeta.id)}
              className="px-3.5 py-2 rounded-xl bg-slate-950/35 hover:bg-slate-950/50 text-white text-xs font-bold cursor-pointer border border-white/20"
            >
              ➕ नया रूम
            </button>
          </div>
        </div>
      )}

      {!currentUser && (
        <button
          type="button"
          onClick={onRequireLogin}
          className="w-full p-2.5 rounded-2xl bg-gradient-to-r from-violet-600 via-fuchsia-600 to-indigo-600 hover:brightness-110 text-white text-[11px] sm:text-xs font-black flex items-center justify-between gap-2 shadow-sm cursor-pointer transition text-left"
        >
          <span className="truncate">🔒 गेम खेलने के लिए फ्री गेमिंग ID बनाएं या लॉगिन करें</span>
          <span className="px-2.5 py-1 rounded-full bg-amber-400 text-slate-950 font-black shrink-0 text-[10.5px]">
            फ्री जॉइन / लॉगिन ↗
          </span>
        </button>
      )}

      {/* 2 Featured WePlay Hero Showcase Banners */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 sm:gap-3">
        <div
          onClick={() => {
            if (!currentUser) onRequireLogin();
          }}
          className={`relative rounded-2xl overflow-hidden border border-sky-300/60 shadow-md min-h-[130px] flex flex-col justify-between p-3 sm:p-4 text-white bg-gradient-to-r from-sky-600 to-blue-700 ${
            !currentUser ? 'cursor-pointer' : ''
          }`}
        >
          <img
            src={spyPartyArt}
            alt="Who's the Spy Party Game"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-slate-950/85 via-blue-950/60 to-transparent" />
          <div className="relative z-10 max-w-xs">
            <span className="text-[9.5px] font-black text-amber-300 uppercase tracking-wider">WePlay फीचर्ड पार्टी गेम</span>
            <h3 className="text-sm sm:text-base font-black text-white mt-0.5 leading-snug">Who&apos;s the Spy? (कौन है जासूस)</h3>
            <p className="text-[11px] text-blue-100 mt-0.5">सुराग दें और जासूस पकड़ें (+90 XP · +75 🪙)</p>
          </div>
          <div className="relative z-10 flex items-center gap-2 pt-2">
            <button
              type="button"
              onClick={() => handleCreateLiveMatch('whos_spy')}
              className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-black cursor-pointer shadow"
            >
              लाइव मल्टीप्लेयर
            </button>
            <button
              type="button"
              onClick={() => startSoloGame('whos_spy')}
              className="px-3 py-1.5 rounded-xl bg-white/20 hover:bg-white/30 text-white text-[11px] font-bold backdrop-blur-xs cursor-pointer"
            >
              सोलो खेलें
            </button>
          </div>
        </div>

        <div
          onClick={() => {
            if (!currentUser) onRequireLogin();
          }}
          className={`relative rounded-2xl overflow-hidden border border-violet-300/60 shadow-md min-h-[130px] flex flex-col justify-between p-3 sm:p-4 text-white bg-gradient-to-r from-violet-700 to-fuchsia-700 ${
            !currentUser ? 'cursor-pointer' : ''
          }`}
        >
          <img
            src={ludoQuizArt}
            alt="Ludo Sprint & Quiz Party"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-slate-950/85 via-violet-950/60 to-transparent" />
          <div className="relative z-10 max-w-xs">
            <span className="text-[9.5px] font-black text-emerald-300 uppercase tracking-wider">मल्टीप्लेयर टूर्नामेंट ज़ोन</span>
            <h3 className="text-sm sm:text-base font-black text-white mt-0.5 leading-snug">लूडो स्प्रिंट & लकी बिंगो पार्टी</h3>
            <p className="text-[11px] text-violet-100 mt-0.5">2–4 खिलाड़ी एक साथ खेलें (+100 XP · +80 🪙)</p>
          </div>
          <div className="relative z-10 flex items-center gap-2 pt-2">
            <button
              type="button"
              onClick={() => handleCreateLiveMatch('ludo_sprint')}
              className="px-3 py-1.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-[11px] font-black cursor-pointer shadow"
            >
              लूडो रूम बनाएं
            </button>
            <button
              type="button"
              onClick={() => startSoloGame('lucky_bingo')}
              className="px-3 py-1.5 rounded-xl bg-white/20 hover:bg-white/30 text-white text-[11px] font-bold backdrop-blur-xs cursor-pointer"
            >
              बिंगो खेलें
            </button>
          </div>
        </div>
      </div>

      {/* All 8 Real-Time Playable Game Cards */}
      <div className="bg-white p-3 sm:p-4 rounded-2xl border border-slate-200 space-y-2.5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm sm:text-base font-black text-slate-900">सभी रियल-टाइम गेम्स (8 गेम्स)</h3>
            <p className="text-[11px] text-slate-500">1-क्लिक लाइव मैचमेकिंग या Smart AI बोर्ड पर तुरंत खेलें</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`text-[10.5px] font-black px-2.5 py-1 rounded-xl border flex items-center gap-1 ${
                wsConnected || backendAvailable === false
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-slate-100 text-slate-600 border-slate-200'
              }`}
            >
              <Wifi className="w-3 h-3" />
              <span>{backendAvailable === false ? 'लाइव PvP सिंक' : `${onlineCount} ऑनलाइन`}</span>
            </span>
            <div className="text-[11px] font-black text-amber-900 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-xl tabular-nums">
              🪙 {playerProfile?.coins ?? 0} · 🏆 {playerProfile?.wins ?? 0} जीत
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
          {GAME_CATALOG.map((g) => (
            <div
              key={g.id}
              onClick={() => {
                if (!currentUser) onRequireLogin();
              }}
              className={`rounded-2xl bg-gradient-to-br ${g.cardBg} border p-2.5 sm:p-3.5 flex flex-col justify-between gap-2 shadow-xs hover:shadow-md transition ${
                !currentUser ? 'cursor-pointer' : ''
              }`}
            >
              <div className="flex items-start gap-2 min-w-0">
                <div className={`w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br ${g.accent} text-white flex items-center justify-center shrink-0 shadow-sm`}>
                  {g.icon}
                </div>
                <div className="min-w-0 flex-1">
                  <h4 className="text-xs sm:text-sm font-black text-slate-900 leading-snug line-clamp-2">{g.title}</h4>
                  <p className="hidden sm:block text-[11px] text-slate-600 mt-0.5 truncate leading-snug">{g.subtitle}</p>
                  <p className="text-[10px] font-bold text-emerald-700 mt-0.5 tabular-nums truncate leading-snug">
                    +{g.prizeXp}XP · +{g.prizeCoins}🪙
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    void handleQuickMatch(g.id, false);
                  }}
                  className={`py-2 px-2 rounded-xl bg-gradient-to-r ${g.accent} hover:brightness-110 text-white text-[11px] font-black flex items-center justify-center gap-1 cursor-pointer shadow-xs`}
                >
                  <Zap className="w-3 h-3 shrink-0" />
                  <span className="truncate">{currentUser ? 'लाइव मैच' : 'लॉगिन'}</span>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    void handleQuickMatch(g.id, true);
                  }}
                  className="py-2 px-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-800 text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Bot className="w-3 h-3 shrink-0" />
                  <span className="truncate">vs AI</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Open Live Multiplayer Lobbies */}
      <div className="bg-white rounded-3xl border border-slate-200 p-4 space-y-3 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-sm font-black text-slate-900 flex items-center gap-2">
            <Gamepad2 className="w-4 h-4 text-violet-600" />
            <span>लाइव गेम रूम्स ({openMatches.length})</span>
          </h4>
          <button
            type="button"
            onClick={() => handleCreateLiveMatch('whos_spy')}
            className="text-[11px] font-black text-[#2874f0] hover:underline flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>कस्टम रूम बनाएं</span>
          </button>
        </div>

        {openMatches.length === 0 ? (
          <p className="text-xs text-slate-500 py-5 text-center">
            अभी कोई सक्रिय मल्टीप्लेयर मैच नहीं है। ऊपर किसी भी गेम पर &quot;लाइव रूम&quot; दबाकर नया मैच शुरू करें!
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {openMatches.map((m) => (
              <div
                key={m.id}
                className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-xs font-black text-slate-900 truncate">{m.title}</p>
                  <p className="text-[11px] text-slate-500">
                    होस्ट: {m.hostName} · खिलाड़ी {m.players.length}/{m.maxPlayers} · {m.status === 'waiting' ? 'प्रतीक्षा' : 'चल रहा है'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleJoinLiveMatch(m)}
                  className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-[#2874f0] hover:brightness-110 text-white text-xs font-black shrink-0 cursor-pointer flex items-center gap-1"
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>{m.players.some((p) => p.accId === currentUser?.accId) ? 'खोलें' : 'जॉइन करें'}</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
