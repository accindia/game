import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  runTransaction,
  setDoc,
} from 'firebase/firestore';
import { db } from '../services/firebase';
import {
  handleFirestoreError,
  isFirestorePermissionError,
  isFirestoreQuotaError,
  markFirestoreWritePaused,
  OperationType,
} from '../services/firestore';
import {
  CustomGameRoomDesign,
  GameRoomVariant,
  MatchChatMessage,
  MultiplayerGameMatch,
  MultiplayerGamePlayer,
  MultiplayerGameType,
} from '../types';
import { DrawStrokeSegment } from '../components/RealTimeGameBoards';

const GAME_MATCHES_COL = 'game_matches';
export const BOT_ACC_ID = 'ACC_BOT_AI';

export const QUIZ_ANSWER_INDICES = [1, 2, 1, 0, 1, 2, 1, 2, 1, 1, 0, 2];

export const GAME_META: Record<
  MultiplayerGameType,
  { title: string; maxPlayers: number; prizeXp: number; prizeCoins: number }
> = {
  whos_spy: {
    title: "Who's the Spy? (कौन है जासूस)",
    maxPlayers: 4,
    prizeXp: 90,
    prizeCoins: 75,
  },
  draw_guess: {
    title: 'Guess My Drawing (लाइव ड्रॉ & गेस)',
    maxPlayers: 4,
    prizeXp: 95,
    prizeCoins: 80,
  },
  mic_grab: {
    title: 'Mic Grab Showdown (माइक बज़र रेस)',
    maxPlayers: 4,
    prizeXp: 85,
    prizeCoins: 75,
  },
  ludo_sprint: {
    title: 'लूडो स्प्रिंट रेस',
    maxPlayers: 4,
    prizeXp: 100,
    prizeCoins: 80,
  },
  quiz_battle: {
    title: 'GK & टेक क्विज़ बैटल',
    maxPlayers: 4,
    prizeXp: 80,
    prizeCoins: 70,
  },
  lucky_bingo: {
    title: 'लकी बिंगो 5×5 पार्टी',
    maxPlayers: 4,
    prizeXp: 85,
    prizeCoins: 70,
  },
  tictactoe: {
    title: 'टिक-टैक-टो ब्लिट्ज़',
    maxPlayers: 2,
    prizeXp: 60,
    prizeCoins: 50,
  },
  number_clash: {
    title: 'Oh My Card · नंबर क्लैश ड्यूल',
    maxPlayers: 2,
    prizeXp: 70,
    prizeCoins: 60,
  },
};

export const DRAW_WORD_BANK: { id: string; label: string; aliases: string[]; hint: string }[] = [
  { id: 'sun', label: 'Sun / सूरज', aliases: ['sun', 'suraj', 'surya', 'सूरज'], hint: 'आसमान में चमकता है (3 letters)' },
  { id: 'house', label: 'House / घर', aliases: ['house', 'home', 'ghar', 'घर'], hint: 'जहाँ हम रहते हैं (5 letters)' },
  { id: 'tree', label: 'Tree / पेड़', aliases: ['tree', 'ped', 'plant', 'पेड़'], hint: 'हरा और छाया देता है (4 letters)' },
  { id: 'apple', label: 'Apple / सेब', aliases: ['apple', 'seb', 'सेब'], hint: 'लाल मीठा फल (5 letters)' },
  { id: 'star', label: 'Star / तारा', aliases: ['star', 'tara', 'तारा'], hint: 'रात में चमकता है (4 letters)' },
  { id: 'heart', label: 'Heart / दिल', aliases: ['heart', 'dil', 'love', 'दिल'], hint: 'प्यार का प्रतीक (5 letters)' },
  { id: 'car', label: 'Car / कार', aliases: ['car', 'gaadi', 'कार'], hint: '4 पहियों पर चलती है (3 letters)' },
  { id: 'fish', label: 'Fish / मछली', aliases: ['fish', 'machli', 'मछली'], hint: 'पानी में तैरती है (4 letters)' },
  { id: 'kite', label: 'Kite / पतंग', aliases: ['kite', 'patang', 'पतंग'], hint: 'हवा में उड़ती है (4 letters)' },
  { id: 'cup', label: 'Cup / चाय कप', aliases: ['cup', 'tea', 'mug', 'कप'], hint: 'चाय पीने के काम आता है (3 letters)' },
  { id: 'moon', label: 'Moon / चाँद', aliases: ['moon', 'chand', 'चाँद'], hint: 'रात में दिखता है (4 letters)' },
  { id: 'crown', label: 'Crown / ताज', aliases: ['crown', 'taj', 'king', 'ताज'], hint: 'राजा पहनता है (5 letters)' },
];

export const AI_BOT_SHAPES: Record<string, DrawStrokeSegment[]> = {
  sun: [
    { x0: 0.4, y0: 0.4, x1: 0.5, y1: 0.32, color: '#f59e0b', width: 5 },
    { x0: 0.5, y0: 0.32, x1: 0.6, y1: 0.4, color: '#f59e0b', width: 5 },
    { x0: 0.6, y0: 0.4, x1: 0.6, y1: 0.56, color: '#f59e0b', width: 5 },
    { x0: 0.6, y0: 0.56, x1: 0.5, y1: 0.64, color: '#f59e0b', width: 5 },
    { x0: 0.5, y0: 0.64, x1: 0.4, y1: 0.56, color: '#f59e0b', width: 5 },
    { x0: 0.4, y0: 0.56, x1: 0.4, y1: 0.4, color: '#f59e0b', width: 5 },
    { x0: 0.5, y0: 0.16, x1: 0.5, y1: 0.27, color: '#ea580c', width: 4 },
    { x0: 0.5, y0: 0.7, x1: 0.5, y1: 0.82, color: '#ea580c', width: 4 },
    { x0: 0.25, y0: 0.48, x1: 0.35, y1: 0.48, color: '#ea580c', width: 4 },
    { x0: 0.65, y0: 0.48, x1: 0.75, y1: 0.48, color: '#ea580c', width: 4 },
  ],
  house: [
    { x0: 0.3, y0: 0.48, x1: 0.5, y1: 0.22, color: '#dc2626', width: 5 },
    { x0: 0.5, y0: 0.22, x1: 0.7, y1: 0.48, color: '#dc2626', width: 5 },
    { x0: 0.3, y0: 0.48, x1: 0.7, y1: 0.48, color: '#dc2626', width: 5 },
    { x0: 0.34, y0: 0.48, x1: 0.34, y1: 0.8, color: '#2563eb', width: 5 },
    { x0: 0.66, y0: 0.48, x1: 0.66, y1: 0.8, color: '#2563eb', width: 5 },
    { x0: 0.34, y0: 0.8, x1: 0.66, y1: 0.8, color: '#2563eb', width: 5 },
    { x0: 0.46, y0: 0.6, x1: 0.46, y1: 0.8, color: '#78350f', width: 4 },
    { x0: 0.46, y0: 0.6, x1: 0.54, y1: 0.6, color: '#78350f', width: 4 },
    { x0: 0.54, y0: 0.6, x1: 0.54, y1: 0.8, color: '#78350f', width: 4 },
  ],
  tree: [
    { x0: 0.46, y0: 0.55, x1: 0.46, y1: 0.85, color: '#78350f', width: 8 },
    { x0: 0.54, y0: 0.55, x1: 0.54, y1: 0.85, color: '#78350f', width: 8 },
    { x0: 0.32, y0: 0.55, x1: 0.68, y1: 0.55, color: '#16a34a', width: 6 },
    { x0: 0.32, y0: 0.55, x1: 0.5, y1: 0.2, color: '#16a34a', width: 6 },
    { x0: 0.68, y0: 0.55, x1: 0.5, y1: 0.2, color: '#16a34a', width: 6 },
  ],
  apple: [
    { x0: 0.5, y0: 0.28, x1: 0.36, y1: 0.34, color: '#ef4444', width: 6 },
    { x0: 0.36, y0: 0.34, x1: 0.34, y1: 0.64, color: '#ef4444', width: 6 },
    { x0: 0.34, y0: 0.64, x1: 0.5, y1: 0.78, color: '#ef4444', width: 6 },
    { x0: 0.5, y0: 0.78, x1: 0.66, y1: 0.64, color: '#ef4444', width: 6 },
    { x0: 0.66, y0: 0.64, x1: 0.64, y1: 0.34, color: '#ef4444', width: 6 },
    { x0: 0.64, y0: 0.34, x1: 0.5, y1: 0.28, color: '#ef4444', width: 6 },
    { x0: 0.5, y0: 0.28, x1: 0.52, y1: 0.16, color: '#78350f', width: 4 },
    { x0: 0.52, y0: 0.2, x1: 0.62, y1: 0.17, color: '#16a34a', width: 5 },
  ],
  star: [
    { x0: 0.5, y0: 0.16, x1: 0.62, y1: 0.78, color: '#eab308', width: 5 },
    { x0: 0.62, y0: 0.78, x1: 0.24, y1: 0.38, color: '#eab308', width: 5 },
    { x0: 0.24, y0: 0.38, x1: 0.76, y1: 0.38, color: '#eab308', width: 5 },
    { x0: 0.76, y0: 0.38, x1: 0.38, y1: 0.78, color: '#eab308', width: 5 },
    { x0: 0.38, y0: 0.78, x1: 0.5, y1: 0.16, color: '#eab308', width: 5 },
  ],
  heart: [
    { x0: 0.5, y0: 0.38, x1: 0.38, y1: 0.24, color: '#e11d48', width: 6 },
    { x0: 0.38, y0: 0.24, x1: 0.26, y1: 0.38, color: '#e11d48', width: 6 },
    { x0: 0.26, y0: 0.38, x1: 0.5, y1: 0.78, color: '#e11d48', width: 6 },
    { x0: 0.5, y0: 0.78, x1: 0.74, y1: 0.38, color: '#e11d48', width: 6 },
    { x0: 0.74, y0: 0.38, x1: 0.62, y1: 0.24, color: '#e11d48', width: 6 },
    { x0: 0.62, y0: 0.24, x1: 0.5, y1: 0.38, color: '#e11d48', width: 6 },
  ],
  car: [
    { x0: 0.22, y0: 0.62, x1: 0.78, y1: 0.62, color: '#2563eb', width: 5 },
    { x0: 0.22, y0: 0.62, x1: 0.24, y1: 0.48, color: '#2563eb', width: 5 },
    { x0: 0.24, y0: 0.48, x1: 0.36, y1: 0.34, color: '#2563eb', width: 5 },
    { x0: 0.36, y0: 0.34, x1: 0.62, y1: 0.34, color: '#2563eb', width: 5 },
    { x0: 0.62, y0: 0.34, x1: 0.74, y1: 0.48, color: '#2563eb', width: 5 },
    { x0: 0.74, y0: 0.48, x1: 0.78, y1: 0.62, color: '#2563eb', width: 5 },
    { x0: 0.34, y0: 0.68, x1: 0.36, y1: 0.68, color: '#0f172a', width: 12 },
    { x0: 0.66, y0: 0.68, x1: 0.68, y1: 0.68, color: '#0f172a', width: 12 },
  ],
  fish: [
    { x0: 0.28, y0: 0.5, x1: 0.48, y1: 0.3, color: '#0284c7', width: 5 },
    { x0: 0.48, y0: 0.3, x1: 0.68, y1: 0.5, color: '#0284c7', width: 5 },
    { x0: 0.68, y0: 0.5, x1: 0.48, y1: 0.7, color: '#0284c7', width: 5 },
    { x0: 0.48, y0: 0.7, x1: 0.28, y1: 0.5, color: '#0284c7', width: 5 },
    { x0: 0.68, y0: 0.5, x1: 0.82, y1: 0.34, color: '#f59e0b', width: 5 },
    { x0: 0.82, y0: 0.34, x1: 0.82, y1: 0.66, color: '#f59e0b', width: 5 },
    { x0: 0.82, y0: 0.66, x1: 0.68, y1: 0.5, color: '#f59e0b', width: 5 },
    { x0: 0.37, y0: 0.47, x1: 0.39, y1: 0.47, color: '#0f172a', width: 6 },
  ],
  kite: [
    { x0: 0.5, y0: 0.16, x1: 0.68, y1: 0.42, color: '#9333ea', width: 5 },
    { x0: 0.68, y0: 0.42, x1: 0.5, y1: 0.68, color: '#9333ea', width: 5 },
    { x0: 0.5, y0: 0.68, x1: 0.32, y1: 0.42, color: '#9333ea', width: 5 },
    { x0: 0.32, y0: 0.42, x1: 0.5, y1: 0.16, color: '#9333ea', width: 5 },
    { x0: 0.5, y0: 0.16, x1: 0.5, y1: 0.68, color: '#ef4444', width: 3 },
    { x0: 0.32, y0: 0.42, x1: 0.68, y1: 0.42, color: '#ef4444', width: 3 },
    { x0: 0.5, y0: 0.68, x1: 0.56, y1: 0.84, color: '#f59e0b', width: 4 },
  ],
  cup: [
    { x0: 0.34, y0: 0.38, x1: 0.38, y1: 0.76, color: '#0f172a', width: 5 },
    { x0: 0.38, y0: 0.76, x1: 0.62, y1: 0.76, color: '#0f172a', width: 5 },
    { x0: 0.62, y0: 0.76, x1: 0.66, y1: 0.38, color: '#0f172a', width: 5 },
    { x0: 0.34, y0: 0.38, x1: 0.66, y1: 0.38, color: '#0f172a', width: 5 },
    { x0: 0.65, y0: 0.46, x1: 0.74, y1: 0.52, color: '#9333ea', width: 5 },
    { x0: 0.74, y0: 0.52, x1: 0.64, y1: 0.64, color: '#9333ea', width: 5 },
    { x0: 0.45, y0: 0.22, x1: 0.47, y1: 0.32, color: '#f59e0b', width: 3 },
    { x0: 0.55, y0: 0.2, x1: 0.53, y1: 0.32, color: '#f59e0b', width: 3 },
  ],
  moon: [
    { x0: 0.58, y0: 0.22, x1: 0.4, y1: 0.36, color: '#f59e0b', width: 6 },
    { x0: 0.4, y0: 0.36, x1: 0.4, y1: 0.64, color: '#f59e0b', width: 6 },
    { x0: 0.4, y0: 0.64, x1: 0.58, y1: 0.78, color: '#f59e0b', width: 6 },
    { x0: 0.58, y0: 0.78, x1: 0.48, y1: 0.58, color: '#eab308', width: 5 },
    { x0: 0.48, y0: 0.58, x1: 0.48, y1: 0.42, color: '#eab308', width: 5 },
    { x0: 0.48, y0: 0.42, x1: 0.58, y1: 0.22, color: '#eab308', width: 5 },
  ],
  crown: [
    { x0: 0.26, y0: 0.72, x1: 0.74, y1: 0.72, color: '#d97706', width: 6 },
    { x0: 0.26, y0: 0.72, x1: 0.26, y1: 0.34, color: '#f59e0b', width: 5 },
    { x0: 0.26, y0: 0.34, x1: 0.4, y1: 0.52, color: '#f59e0b', width: 5 },
    { x0: 0.4, y0: 0.52, x1: 0.5, y1: 0.24, color: '#f59e0b', width: 5 },
    { x0: 0.5, y0: 0.24, x1: 0.6, y1: 0.52, color: '#f59e0b', width: 5 },
    { x0: 0.6, y0: 0.52, x1: 0.74, y1: 0.34, color: '#f59e0b', width: 5 },
    { x0: 0.74, y0: 0.34, x1: 0.74, y1: 0.72, color: '#f59e0b', width: 5 },
  ],
};

export function getBotShapeStrokes(wordId: string): DrawStrokeSegment[] {
  return AI_BOT_SHAPES[wordId] || AI_BOT_SHAPES.star;
}

function sanitizeId(raw: string): string {
  const cleaned = String(raw || 'item').trim().replace(/[^a-zA-Z0-9_\-]/g, '_');
  return cleaned.length >= 2 ? cleaned.slice(0, 128) : `id_${cleaned}`;
}

function sanitizePlayer(p: MultiplayerGamePlayer): MultiplayerGamePlayer {
  return {
    accId: sanitizeId(p.accId).slice(0, 64),
    fullName: (p.fullName || 'Player').slice(0, 120),
    level: Number.isFinite(p.level) && p.level > 0 ? p.level : 1,
    score: Number.isFinite(p.score) ? p.score : 0,
    position: Number.isFinite(p.position) ? p.position : 0,
    ready: Boolean(p.ready),
    avatarUrl: p.avatarUrl && p.avatarUrl.length > 90000 ? '' : p.avatarUrl || '',
  };
}

function sanitizeMatchForFirestore(match: MultiplayerGameMatch): MultiplayerGameMatch {
  return JSON.parse(
    JSON.stringify({
      ...match,
      id: sanitizeId(match.id),
      title: (match.title || 'ACC Match').slice(0, 120),
      hostAccId: sanitizeId(match.hostAccId).slice(0, 64),
      hostName: (match.hostName || 'Host').slice(0, 120),
      players: (match.players || []).slice(0, 4).map(sanitizePlayer),
      currentTurnAccId: match.currentTurnAccId ? sanitizeId(match.currentTurnAccId).slice(0, 64) : '',
      winnerAccId: match.winnerAccId ? sanitizeId(match.winnerAccId).slice(0, 64) : '',
      boardState: (match.boardState || '{}').slice(0, 14500),
      chat: (match.chat || []).slice(-24),
      updatedAt: new Date().toISOString(),
    })
  ) as MultiplayerGameMatch;
}

const JACKAROO_CARD_DECK = [1, 2, 3, 4, 6, 8];

function drawJackarooHand(): number[] {
  return Array.from({ length: 4 }, () => JACKAROO_CARD_DECK[Math.floor(Math.random() * JACKAROO_CARD_DECK.length)]);
}

function getVariantTitle(gameType: MultiplayerGameType, variant?: GameRoomVariant): string {
  if (variant === 'space_werewolf') return 'Space Werewolf (स्पेस वेयरवुल्फ़)';
  if (variant === 'crazy_alpaca') return 'Crazy Alpaca (अल्पाका डैश)';
  if (variant === 'jackaroo') return 'Jackaroo Royal (जैकरू मार्बल्स)';
  return GAME_META[gameType].title;
}

function parseMetaFromBoardState(boardState: string): {
  variant?: GameRoomVariant;
  roomDesign?: CustomGameRoomDesign;
} {
  try {
    const parsed = JSON.parse(boardState || '{}') as {
      variant?: GameRoomVariant;
      roomDesign?: CustomGameRoomDesign;
    };
    return {
      ...(parsed.variant ? { variant: parsed.variant } : {}),
      ...(parsed.roomDesign ? { roomDesign: parsed.roomDesign } : {}),
    };
  } catch {
    return {};
  }
}

function withPreservedMeta(prevBoardState: string, nextState: Record<string, unknown>): string {
  const meta = parseMetaFromBoardState(prevBoardState);
  return JSON.stringify({ ...meta, ...nextState });
}

export function buildInitialBoardState(
  gameType: MultiplayerGameType,
  variant?: GameRoomVariant,
  roomDesign?: CustomGameRoomDesign,
  players: MultiplayerGamePlayer[] = []
): string {
  const metaPrefix: Record<string, unknown> = {
    ...(variant ? { variant } : {}),
    ...(roomDesign ? { roomDesign } : {}),
  };

  if (variant === 'jackaroo') {
    const hands: Record<string, number[]> = {};
    players.forEach((p) => {
      hands[p.accId] = drawJackarooHand();
    });
    return JSON.stringify({
      ...metaPrefix,
      hands,
      lastCard: null,
      log: '💎 जैकरू मार्बल टेबल तैयार! कार्ड खेलकर मार्बल आगे बढ़ाएं।',
    });
  }

  if (variant === 'crazy_alpaca') {
    const stamina: Record<string, number> = {};
    players.forEach((p) => {
      stamina[p.accId] = 100;
    });
    return JSON.stringify({
      ...metaPrefix,
      stamina,
      lastMove: '',
      log: '🦙 अल्पाका रेस ट्रैक तैयार! ट्रॉट, टर्बो डैश या हॉप चुनें!',
    });
  }

  if (gameType === 'tictactoe') {
    return JSON.stringify({ ...metaPrefix, cells: Array(9).fill(null), winLine: null, isDraw: false });
  }
  if (gameType === 'ludo_sprint') {
    return JSON.stringify({ ...metaPrefix, lastDice: null, log: 'सभी खिलाड़ियों के तैयार होने का इंतज़ार...' });
  }
  if (gameType === 'quiz_battle') {
    return JSON.stringify({ ...metaPrefix, answers: {} });
  }
  if (gameType === 'whos_spy') {
    const pairIdx = Math.floor(Math.random() * 10);
    return JSON.stringify({
      ...metaPrefix,
      pairIdx,
      spySlot: 1,
      clues: [],
      votes: {},
      tasks: {},
      phase: 'clue',
      log: variant === 'space_werewolf' ? '🚀 स्टारशिप मिशन शुरू! टास्क जांचें और वेयरवुल्फ़ पकड़ें!' : '',
    });
  }
  if (gameType === 'lucky_bingo') {
    return JSON.stringify({ ...metaPrefix, called: [], log: 'नंबर चुनकर B-I-N-G-O शुरू करें!' });
  }
  if (gameType === 'draw_guess') {
    const wordIdx = Math.floor(Math.random() * DRAW_WORD_BANK.length);
    return JSON.stringify({
      ...metaPrefix,
      wordIdx,
      drawerSlot: 0,
      strokes: [],
      guesses: [],
      log: 'ड्राइंग बोर्ड तैयार है! कलाकार चित्र बना रहे हैं...',
    });
  }
  if (gameType === 'mic_grab') {
    const qIdx = Math.floor(Math.random() * QUIZ_ANSWER_INDICES.length);
    return JSON.stringify({
      ...metaPrefix,
      phase: 'ready',
      openedAt: 0,
      grabbedByAccId: '',
      grabbedByName: '',
      grabReactionMs: 0,
      qIdx,
      log: 'माइक बज़र राउंड शुरू हो रहा है — तैयार रहें!',
    });
  }
  return JSON.stringify({ ...metaPrefix, picks: {}, history: [] });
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

function pickSmartTttCell(cells: (string | null)[], botSymbol: string, oppSymbol: string): number {
  const empties = cells.map((v, i) => (v === null ? i : -1)).filter((i) => i !== -1);
  if (empties.length === 0) return -1;
  for (const idx of empties) {
    const copy = [...cells];
    copy[idx] = botSymbol;
    if (checkTicTacToeWinner(copy).winnerSymbol === botSymbol) return idx;
  }
  for (const idx of empties) {
    const copy = [...cells];
    copy[idx] = oppSymbol;
    if (checkTicTacToeWinner(copy).winnerSymbol === oppSymbol) return idx;
  }
  if (cells[4] === null) return 4;
  const corners = [0, 2, 6, 8].filter((c) => cells[c] === null);
  if (corners.length > 0) return corners[Math.floor(Math.random() * corners.length)];
  return empties[Math.floor(Math.random() * empties.length)];
}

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

function sanitizeStroke(rawSeg: Partial<DrawStrokeSegment>): DrawStrokeSegment {
  const round3 = (n: number) => Math.round(Math.max(0, Math.min(1, n)) * 1000) / 1000;
  return {
    x0: round3(Number(rawSeg.x0 || 0)),
    y0: round3(Number(rawSeg.y0 || 0)),
    x1: round3(Number(rawSeg.x1 || 0)),
    y1: round3(Number(rawSeg.y1 || 0)),
    color: typeof rawSeg.color === 'string' ? rawSeg.color.slice(0, 24) : '#0f172a',
    width: Math.max(2, Math.min(14, Math.round(Number(rawSeg.width || 4)))),
  };
}

export function applyMatchActionPure(
  match: MultiplayerGameMatch,
  accId: string,
  actionType: string,
  payload: Record<string, unknown>
): { updated?: MultiplayerGameMatch; error?: string } {
  if (match.status !== 'playing') {
    return { error: 'मैच अभी खेल अवस्था (playing) में नहीं है।' };
  }
  const myIdx = match.players.findIndex((p) => p.accId === accId);
  if (myIdx === -1) {
    return { error: 'आप इस मैच के खिलाड़ी नहीं हैं।' };
  }
  const now = new Date().toISOString();

  if (match.gameType === 'tictactoe' || actionType === 'ttt_move') {
    if (match.currentTurnAccId !== accId) {
      return { error: 'अभी दूसरे खिलाड़ी की बारी है।' };
    }
    const idx = Number(payload.cellIndex);
    if (!Number.isInteger(idx) || idx < 0 || idx > 8) {
      return { error: 'अमान्य सेल चयन।' };
    }
    const state = JSON.parse(match.boardState) as {
      cells: (string | null)[];
      winLine: number[] | null;
      isDraw: boolean;
    };
    if (state.cells[idx] !== null) {
      return { error: 'यह खाना पहले ही भरा हुआ है।' };
    }
    const symbol = myIdx === 0 ? 'X' : 'O';
    const nextCells = [...state.cells];
    nextCells[idx] = symbol;
    const { winnerSymbol, line, isDraw } = checkTicTacToeWinner(nextCells);
    const nextTurnAccId = match.players[(myIdx + 1) % match.players.length]?.accId || accId;
    const updatedPlayers = match.players.map((p, i) =>
      winnerSymbol && ((winnerSymbol === 'X' && i === 0) || (winnerSymbol === 'O' && i === 1))
        ? { ...p, score: p.score + 1 }
        : p
    );
    const winnerAccId = winnerSymbol ? match.players[winnerSymbol === 'X' ? 0 : 1]?.accId || '' : '';
    return {
      updated: {
        ...match,
        players: updatedPlayers,
        status: winnerSymbol || isDraw ? 'finished' : 'playing',
        currentTurnAccId: nextTurnAccId,
        winnerAccId,
        boardState: withPreservedMeta(match.boardState, { cells: nextCells, winLine: line, isDraw }),
        updatedAt: now,
      },
    };
  }

  if (actionType === 'jackaroo_play') {
    if (match.currentTurnAccId !== accId) {
      return { error: 'अभी दूसरे खिलाड़ी की बारी है।' };
    }
    const state = JSON.parse(match.boardState) as {
      hands?: Record<string, number[]>;
      lastCard?: number | null;
      log?: string;
    };
    const hands = { ...(state.hands || {}) };
    const myHand = hands[accId] && hands[accId].length > 0 ? [...hands[accId]] : drawJackarooHand();
    const cardIdx = Number(payload.cardIndex);
    if (!Number.isInteger(cardIdx) || cardIdx < 0 || cardIdx >= myHand.length) {
      return { error: 'अमान्य जैकरू कार्ड।' };
    }
    const cardVal = myHand[cardIdx];
    const replacement = JACKAROO_CARD_DECK[Math.floor(Math.random() * JACKAROO_CARD_DECK.length)];
    myHand[cardIdx] = replacement;
    hands[accId] = myHand;

    const myPlayer = match.players[myIdx];
    let nextPos = myPlayer.position + cardVal;
    if (nextPos > 24) nextPos = myPlayer.position;

    const safeTiles = new Set([4, 10, 16, 22]);
    let capturedName = '';
    const updatedPlayers = match.players.map((p, idx) => {
      if (idx === myIdx) return { ...p, position: nextPos, score: nextPos };
      if (nextPos < 24 && !safeTiles.has(nextPos) && p.position === nextPos && nextPos > 0) {
        capturedName = p.fullName;
        return { ...p, position: 0, score: 0 };
      }
      return p;
    });

    const reachedFinish = nextPos === 24;
    const keepTurn = (cardVal === 6 || Boolean(capturedName)) && !reachedFinish;
    const nextTurnAccId = keepTurn ? accId : match.players[(myIdx + 1) % match.players.length].accId;
    const logMsg = reachedFinish
      ? `👑 ${myPlayer.fullName} ने कार्ड ${cardVal} से मार्बल होम पहुंचाया!`
      : capturedName
      ? `💥 ${myPlayer.fullName} ने कार्ड ${cardVal} चला और ${capturedName} की गोटी कैप्चर की (बोनस बारी)!`
      : `🃏 ${myPlayer.fullName} ने कार्ड ${cardVal} चला (टाइल ${nextPos}/24)${keepTurn ? ' — बोनस चांस!' : ''}`;

    return {
      updated: {
        ...match,
        players: updatedPlayers,
        status: reachedFinish ? 'finished' : 'playing',
        winnerAccId: reachedFinish ? accId : '',
        currentTurnAccId: nextTurnAccId,
        boardState: withPreservedMeta(match.boardState, {
          hands,
          lastCard: cardVal,
          log: logMsg,
        }),
        updatedAt: now,
      },
    };
  }

  if (actionType === 'alpaca_move') {
    if (match.currentTurnAccId !== accId) {
      return { error: 'अभी दूसरे अल्पाका की बारी है।' };
    }
    const moveType = String(payload.moveType || 'trot') as 'trot' | 'dash' | 'hop';
    const state = JSON.parse(match.boardState) as {
      stamina?: Record<string, number>;
      lastMove?: string;
      log?: string;
    };
    const staminaMap = { ...(state.stamina || {}) };
    const myStamina = typeof staminaMap[accId] === 'number' ? staminaMap[accId] : 100;
    const myPlayer = match.players[myIdx];

    let step = 2;
    let nextStamina = myStamina;
    let bumpedName = '';

    if (moveType === 'dash') {
      if (myStamina < 25) return { error: 'टर्बो डैश के लिए कम से कम 25 स्टैमिना चाहिए!' };
      step = 3 + Math.floor(Math.random() * 4);
      nextStamina = Math.max(0, myStamina - 25);
    } else if (moveType === 'hop') {
      if (myStamina < 15) return { error: 'हॉप-पुश के लिए 15 स्टैमिना चाहिए!' };
      step = 2 + Math.floor(Math.random() * 3);
      nextStamina = Math.max(0, myStamina - 15);
    } else {
      step = 1 + Math.floor(Math.random() * 3);
      nextStamina = Math.min(100, myStamina + 20);
    }
    staminaMap[accId] = nextStamina;

    const nextPos = Math.min(24, myPlayer.position + step);
    const updatedPlayers = match.players.map((p, idx) => {
      if (idx === myIdx) return { ...p, position: nextPos, score: nextPos };
      if (moveType === 'hop' && nextPos < 24 && Math.abs(p.position - nextPos) <= 2 && p.position > 1) {
        bumpedName = p.fullName;
        const pushedPos = Math.max(0, p.position - 2);
        return { ...p, position: pushedPos, score: pushedPos };
      }
      return p;
    });

    const reachedFinish = nextPos >= 24;
    const nextTurnAccId = match.players[(myIdx + 1) % match.players.length].accId;
    const logMsg = reachedFinish
      ? `🏆 ${myPlayer.fullName} का अल्पाका सबसे पहले फिनिश लाइन पार कर गया!`
      : bumpedName
      ? `🦙 ${myPlayer.fullName} ने Hop & Push किया (+${step}) और ${bumpedName} को पीछे धकेला!`
      : `🦙 ${myPlayer.fullName}: ${moveType === 'dash' ? 'टर्बो डैश' : moveType === 'hop' ? 'क्रेज़ी हॉप' : 'सेफ़ ट्रॉट'} (+${step} टाइल · ⚡${nextStamina}%)`;

    return {
      updated: {
        ...match,
        players: updatedPlayers,
        status: reachedFinish ? 'finished' : 'playing',
        winnerAccId: reachedFinish ? accId : '',
        currentTurnAccId: nextTurnAccId,
        boardState: withPreservedMeta(match.boardState, {
          stamina: staminaMap,
          lastMove: moveType,
          log: logMsg,
        }),
        updatedAt: now,
      },
    };
  }

  if (match.gameType === 'ludo_sprint' || actionType === 'ludo_roll') {
    if (match.currentTurnAccId !== accId) {
      return { error: 'अभी दूसरे खिलाड़ी की बारी है।' };
    }
    const dice = Math.floor(Math.random() * 6) + 1;
    const myPlayer = match.players[myIdx];
    let nextPos = myPlayer.position + dice;
    if (nextPos > 24) nextPos = myPlayer.position;

    const safeTiles = new Set([4, 10, 16, 22]);
    let capturedName = '';
    const updatedPlayers = match.players.map((p, idx) => {
      if (idx === myIdx) {
        return { ...p, position: nextPos, score: nextPos };
      }
      if (nextPos < 24 && !safeTiles.has(nextPos) && p.position === nextPos && nextPos > 0) {
        capturedName = p.fullName;
        return { ...p, position: 0, score: 0 };
      }
      return p;
    });

    const reachedFinish = nextPos === 24;
    const keepTurn = dice === 6 && !reachedFinish;
    const nextTurnAccId = keepTurn ? accId : match.players[(myIdx + 1) % match.players.length].accId;

    const logMsg = reachedFinish
      ? `🏆 ${myPlayer.fullName} ने ${dice} लाकर फिनिश लाइन पार की!`
      : capturedName
      ? `💥 ${myPlayer.fullName} ने ${dice} फेंका और ${capturedName} को शुरुआत में भेजा!`
      : `🎲 ${myPlayer.fullName} ने ${dice} फेंका (टाइल ${nextPos}/24)${keepTurn ? ' — बोनस चांस!' : ''}`;

    return {
      updated: {
        ...match,
        players: updatedPlayers,
        status: reachedFinish ? 'finished' : 'playing',
        winnerAccId: reachedFinish ? accId : '',
        currentTurnAccId: nextTurnAccId,
        boardState: withPreservedMeta(match.boardState, { lastDice: dice, log: logMsg }),
        updatedAt: now,
      },
    };
  }

  if (match.gameType === 'quiz_battle' || actionType === 'quiz_answer') {
    const optIndex = Number(payload.optionIndex);
    if (!Number.isInteger(optIndex) || optIndex < 0 || optIndex > 3) {
      return { error: 'अमान्य विकल्प।' };
    }
    const state = JSON.parse(match.boardState) as { answers: Record<string, number[]> };
    const myAnswers = state.answers[accId] || [];
    if (myAnswers.length >= QUIZ_ANSWER_INDICES.length) {
      return { error: 'सभी सवाल पूरे हो चुके हैं।' };
    }
    const qIdx = myAnswers.length;
    const isCorrect = QUIZ_ANSWER_INDICES[qIdx] === optIndex;
    const nextAnswers = { ...state.answers, [accId]: [...myAnswers, optIndex] };

    const updatedPlayers = match.players.map((p) =>
      p.accId === accId ? { ...p, score: p.score + (isCorrect ? 20 : 0), position: myAnswers.length + 1 } : p
    );
    const allDone = updatedPlayers.every((p) => (nextAnswers[p.accId] || []).length >= QUIZ_ANSWER_INDICES.length);
    let winnerAccId = '';
    if (allDone) {
      const sorted = [...updatedPlayers].sort((a, b) => b.score - a.score);
      winnerAccId = sorted[0]?.accId || '';
    }
    return {
      updated: {
        ...match,
        players: updatedPlayers,
        status: allDone ? 'finished' : 'playing',
        winnerAccId,
        boardState: withPreservedMeta(match.boardState, { answers: nextAnswers }),
        updatedAt: now,
      },
    };
  }

  if (match.gameType === 'number_clash' || actionType === 'clash_pick') {
    const num = Number(payload.number);
    if (!Number.isInteger(num) || num < 1 || num > 15) {
      return { error: '1 से 15 के बीच नंबर चुनें।' };
    }
    const state = JSON.parse(match.boardState) as {
      picks: Record<string, number[]>;
      history: string[];
      roomDesign?: CustomGameRoomDesign;
    };
    const totalRounds = Math.max(3, Math.min(7, Number(state.roomDesign?.rounds || 5)));
    const myPicks = state.picks[accId] || [];
    const currentRound = match.round || 1;
    if (myPicks.includes(num) || myPicks.length >= totalRounds || myPicks.length >= currentRound) {
      return { error: 'इस राउंड का नंबर पहले ही चुना जा चुका है।' };
    }

    const nextPicks = { ...state.picks, [accId]: [...myPicks, num] };
    const allPickedThisRound = match.players.every((p) => (nextPicks[p.accId] || []).length >= currentRound);

    const updatedPlayers = [...match.players];
    const nextHistory = [...(state.history || [])];
    let nextRound = currentRound;
    let status: 'playing' | 'finished' = 'playing';
    let winnerAccId = '';

    if (allPickedThisRound && updatedPlayers.length >= 2) {
      const roundIdx = currentRound - 1;
      const p0 = updatedPlayers[0];
      const p1 = updatedPlayers[1];
      const v0 = nextPicks[p0.accId][roundIdx];
      const v1 = nextPicks[p1.accId][roundIdx];
      if (v0 > v1) {
        updatedPlayers[0] = { ...p0, score: p0.score + 1 };
        nextHistory.push(`राउंड ${currentRound}: ${p0.fullName} (${v0}) ने ${p1.fullName} (${v1}) को हराया`);
      } else if (v1 > v0) {
        updatedPlayers[1] = { ...p1, score: p1.score + 1 };
        nextHistory.push(`राउंड ${currentRound}: ${p1.fullName} (${v1}) ने ${p0.fullName} (${v0}) को हराया`);
      } else {
        nextHistory.push(`राउंड ${currentRound}: बराबरी (${v0} = ${v1})`);
      }

      if (currentRound >= totalRounds) {
        status = 'finished';
        if (updatedPlayers[0].score > updatedPlayers[1].score) winnerAccId = updatedPlayers[0].accId;
        else if (updatedPlayers[1].score > updatedPlayers[0].score) winnerAccId = updatedPlayers[1].accId;
      } else {
        nextRound = currentRound + 1;
      }
    }

    return {
      updated: {
        ...match,
        players: updatedPlayers,
        round: nextRound,
        status,
        winnerAccId,
        boardState: withPreservedMeta(match.boardState, { picks: nextPicks, history: nextHistory }),
        updatedAt: now,
      },
    };
  }

  if (match.gameType === 'whos_spy') {
    const state = JSON.parse(match.boardState) as {
      pairIdx: number;
      spySlot: number;
      clues: { accId: string; name: string; text: string }[];
      votes: Record<string, string>;
      tasks?: Record<string, string[]>;
      phase: 'clue' | 'vote';
      log?: string;
    };

    if (actionType === 'space_task') {
      const taskId = typeof payload.taskId === 'string' ? payload.taskId.trim().slice(0, 32) : '';
      if (!taskId) return { error: 'अमान्य स्टारशिप टास्क।' };
      const tasks = { ...(state.tasks || {}) };
      const mine = new Set(tasks[accId] || []);
      if (mine.has(taskId)) return { error: 'यह सिस्टम पहले ही ठीक किया जा चुका है।' };
      mine.add(taskId);
      tasks[accId] = Array.from(mine);
      const updatedPlayers = match.players.map((p) =>
        p.accId === accId ? { ...p, score: p.score + 15 } : p
      );
      return {
        updated: {
          ...match,
          players: updatedPlayers,
          boardState: withPreservedMeta(match.boardState, {
            ...state,
            tasks,
            log: `🚀 ${match.players[myIdx].fullName} ने ${taskId} सिस्टम चेक पूरा किया (+15)!`,
          }),
          updatedAt: now,
        },
      };
    }

    if (actionType === 'spy_clue') {
      const clueText = typeof payload.clue === 'string' ? payload.clue.trim().slice(0, 120) : '';
      if (!clueText) return { error: 'सुराग लिखें।' };
      if (state.clues.some((c) => c.accId === accId)) {
        return { error: 'आपका सुराग पहले ही दर्ज है।' };
      }
      const nextClues = [...state.clues, { accId, name: match.players[myIdx].fullName, text: clueText }];
      const allSubmitted = nextClues.length >= match.players.length;
      return {
        updated: {
          ...match,
          boardState: withPreservedMeta(match.boardState, { ...state, clues: nextClues, phase: allSubmitted ? 'vote' : 'clue' }),
          updatedAt: now,
        },
      };
    }

    if (actionType === 'spy_vote') {
      const targetAccId = typeof payload.targetAccId === 'string' ? payload.targetAccId : '';
      if (!targetAccId) return { error: 'खिलाड़ी चुनें।' };
      if (state.votes[accId]) return { error: 'आप पहले ही वोट कर चुके हैं।' };

      const nextVotes = { ...state.votes, [accId]: targetAccId };
      const allVoted = match.players.every((p) => Boolean(nextVotes[p.accId]));
      let status: 'playing' | 'finished' = 'playing';
      let winnerAccId = '';
      const updatedPlayers = [...match.players];

      if (allVoted) {
        status = 'finished';
        const spyAccId = match.players[state.spySlot % match.players.length]?.accId || match.players[0].accId;
        const tally: Record<string, number> = {};
        Object.values(nextVotes).forEach((v) => {
          tally[v] = (tally[v] || 0) + 1;
        });
        const mostVotedAccId = Object.entries(tally).sort((a, b) => b[1] - a[1])[0]?.[0];
        if (mostVotedAccId === spyAccId) {
          const firstCiv = match.players.find((p) => p.accId !== spyAccId);
          winnerAccId = firstCiv?.accId || '';
          updatedPlayers.forEach((p, idx) => {
            if (p.accId !== spyAccId) updatedPlayers[idx] = { ...p, score: p.score + 100 };
          });
        } else {
          winnerAccId = spyAccId;
          const spyIdx = updatedPlayers.findIndex((p) => p.accId === spyAccId);
          if (spyIdx !== -1) updatedPlayers[spyIdx] = { ...updatedPlayers[spyIdx], score: updatedPlayers[spyIdx].score + 100 };
        }
      }

      return {
        updated: {
          ...match,
          players: updatedPlayers,
          status,
          winnerAccId,
          boardState: withPreservedMeta(match.boardState, { ...state, votes: nextVotes }),
          updatedAt: now,
        },
      };
    }
  }

  if (match.gameType === 'lucky_bingo' || actionType === 'bingo_call') {
    if (match.currentTurnAccId !== accId) {
      return { error: 'अभी दूसरे खिलाड़ी की बारी है।' };
    }
    const num = Number(payload.number);
    if (!Number.isInteger(num) || num < 1 || num > 25) {
      return { error: '1 से 25 के बीच नंबर चुनें।' };
    }
    const state = JSON.parse(match.boardState) as { called: number[]; log: string };
    if (state.called.includes(num)) {
      return { error: 'यह नंबर पहले ही बुलाया जा चुका है।' };
    }
    const nextCalled = [...state.called, num];
    const markedSet = new Set(nextCalled);
    let winnerAccId = '';
    const updatedPlayers = match.players.map((p) => {
      const board = buildSeededBingoBoard(p.accId);
      const lines = countBingoLines(board, markedSet);
      if (lines >= 2 && !winnerAccId) {
        winnerAccId = p.accId;
      }
      return { ...p, score: lines };
    });

    const nextTurnAccId = match.players[(myIdx + 1) % match.players.length].accId;
    const isFinished = Boolean(winnerAccId);

    return {
      updated: {
        ...match,
        players: updatedPlayers,
        status: isFinished ? 'finished' : 'playing',
        winnerAccId,
        currentTurnAccId: nextTurnAccId,
        boardState: withPreservedMeta(match.boardState, {
          called: nextCalled,
          log: isFinished
            ? `🎉 B-I-N-G-O! नंबर ${num} पर 2 लाइनें पूरी हुईं!`
            : `${match.players[myIdx].fullName} ने नंबर ${num} मार्क किया`,
        }),
        updatedAt: now,
      },
    };
  }

  if (match.gameType === 'draw_guess') {
    const state = JSON.parse(match.boardState) as {
      wordIdx: number;
      drawerSlot: number;
      strokes: DrawStrokeSegment[];
      guesses: { accId: string; name: string; text: string; correct: boolean }[];
      log: string;
    };
    const drawerAccId = match.players[state.drawerSlot % match.players.length]?.accId;

    if (actionType === 'draw_stroke' || actionType === 'draw_stroke_batch') {
      if (drawerAccId !== accId) {
        return { error: 'अभी आपकी ड्रॉ करने की बारी नहीं है।' };
      }
      const incomingSegments: DrawStrokeSegment[] = [];
      if (Array.isArray(payload.segments)) {
        for (const item of payload.segments) {
          if (item && typeof item === 'object') {
            incomingSegments.push(sanitizeStroke(item as Partial<DrawStrokeSegment>));
          }
        }
      } else if (payload.segment && typeof payload.segment === 'object') {
        incomingSegments.push(sanitizeStroke(payload.segment as Partial<DrawStrokeSegment>));
      }
      if (incomingSegments.length === 0) return { error: 'अमान्य स्ट्रोक।' };

      const nextStrokes = [...(state.strokes || []), ...incomingSegments].slice(-140);
      let nextBoard = withPreservedMeta(match.boardState, { ...state, strokes: nextStrokes });
      if (nextBoard.length > 14000) {
        nextBoard = withPreservedMeta(match.boardState, { ...state, strokes: nextStrokes.slice(-90) });
      }
      return {
        updated: {
          ...match,
          boardState: nextBoard,
          updatedAt: now,
        },
      };
    }

    if (actionType === 'draw_clear') {
      if (drawerAccId !== accId) {
        return { error: 'केवल कलाकार कैनवास साफ़ कर सकता है।' };
      }
      return {
        updated: {
          ...match,
          boardState: withPreservedMeta(match.boardState, { ...state, strokes: [] }),
          updatedAt: now,
        },
      };
    }

    if (actionType === 'draw_guess') {
      if (drawerAccId === accId) {
        return { error: 'कलाकार खुद अनुमान नहीं लगा सकता!' };
      }
      const guessRaw = typeof payload.guess === 'string' ? payload.guess.trim().slice(0, 60) : '';
      if (!guessRaw) return { error: 'कृपया शब्द लिखें।' };
      const word = DRAW_WORD_BANK[state.wordIdx % DRAW_WORD_BANK.length];
      const norm = guessRaw.toLowerCase();
      const isCorrect = word.aliases.some((a) => norm === a.toLowerCase() || norm.includes(a.toLowerCase()));

      const nextGuesses = [
        ...(state.guesses || []).slice(-14),
        { accId, name: match.players[myIdx].fullName, text: guessRaw, correct: isCorrect },
      ];

      if (!isCorrect) {
        return {
          updated: {
            ...match,
            boardState: withPreservedMeta(match.boardState, {
              ...state,
              guesses: nextGuesses,
              log: `${match.players[myIdx].fullName}: "${guessRaw}"`,
            }),
            updatedAt: now,
          },
        };
      }

      const updatedPlayers = match.players.map((p) => {
        if (p.accId === accId) return { ...p, score: p.score + 50 };
        if (p.accId === drawerAccId) return { ...p, score: p.score + 30 };
        return p;
      });
      const maxRounds = 3;
      const curRound = match.round || 1;
      if (curRound >= maxRounds) {
        const sorted = [...updatedPlayers].sort((a, b) => b.score - a.score);
        return {
          updated: {
            ...match,
            players: updatedPlayers,
            status: 'finished',
            winnerAccId: sorted[0]?.accId || accId,
            boardState: withPreservedMeta(match.boardState, {
              ...state,
              guesses: nextGuesses,
              log: `🏆 ${match.players[myIdx].fullName} ने सही शब्द "${word.label}" पहचाना! मैच पूरा हुआ!`,
            }),
            updatedAt: now,
          },
        };
      }

      const nextWordIdx = (state.wordIdx + 1 + Math.floor(Math.random() * 5)) % DRAW_WORD_BANK.length;
      const nextDrawerSlot = (state.drawerSlot + 1) % match.players.length;
      return {
        updated: {
          ...match,
          players: updatedPlayers,
          round: curRound + 1,
          currentTurnAccId: match.players[nextDrawerSlot].accId,
          boardState: withPreservedMeta(match.boardState, {
            wordIdx: nextWordIdx,
            drawerSlot: nextDrawerSlot,
            strokes: [],
            guesses: [
              {
                accId,
                name: match.players[myIdx].fullName,
                text: `✅ सही जवाब "${word.label}" (+50 अंक)!`,
                correct: true,
              },
            ],
            log: `🎨 राउंड ${curRound + 1}: अब ${match.players[nextDrawerSlot].fullName} चित्र बनाएंगे!`,
          }),
          updatedAt: now,
        },
      };
    }
  }

  if (match.gameType === 'mic_grab') {
    const state = JSON.parse(match.boardState) as {
      phase: 'ready' | 'open' | 'answering';
      openedAt: number;
      grabbedByAccId: string;
      grabbedByName: string;
      grabReactionMs: number;
      qIdx: number;
      log: string;
    };

    if (actionType === 'mic_grab_press') {
      if (state.phase !== 'open') {
        return { error: 'अभी माइक बज़र खुला नहीं है!' };
      }
      const reactionMs = state.openedAt > 0 ? Math.max(45, Date.now() - state.openedAt) : 450;
      const updatedPlayers = match.players.map((p) => (p.accId === accId ? { ...p, score: p.score + 10 } : p));
      return {
        updated: {
          ...match,
          players: updatedPlayers,
          currentTurnAccId: accId,
          boardState: withPreservedMeta(match.boardState, {
            ...state,
            phase: 'answering',
            grabbedByAccId: accId,
            grabbedByName: match.players[myIdx].fullName,
            grabReactionMs: reactionMs,
            log: `⚡ ${match.players[myIdx].fullName} ने ${reactionMs}ms में माइक पकड़ा (+10)! जवाब दें...`,
          }),
          updatedAt: now,
        },
      };
    }

    if (actionType === 'mic_answer') {
      if (state.phase !== 'answering' || state.grabbedByAccId !== accId) {
        return { error: 'केवल माइक पकड़ने वाला खिलाड़ी जवाब दे सकता है।' };
      }
      const optIndex = Number(payload.optionIndex);
      if (!Number.isInteger(optIndex) || optIndex < 0 || optIndex > 3) {
        return { error: 'अमान्य विकल्प।' };
      }
      const isCorrect = QUIZ_ANSWER_INDICES[state.qIdx % QUIZ_ANSWER_INDICES.length] === optIndex;
      const updatedPlayers = match.players.map((p) =>
        p.accId === accId ? { ...p, score: p.score + (isCorrect ? 30 : 0) } : p
      );

      const curRound = match.round || 1;
      const maxRounds = 4;
      if (curRound >= maxRounds) {
        const sorted = [...updatedPlayers].sort((a, b) => b.score - a.score);
        return {
          updated: {
            ...match,
            players: updatedPlayers,
            status: 'finished',
            winnerAccId: sorted[0]?.accId || accId,
            boardState: withPreservedMeta(match.boardState, {
              ...state,
              phase: 'ready',
              log: isCorrect
                ? `🏆 ${match.players[myIdx].fullName} ने सही जवाब देकर (+30) शोडाउन जीता!`
                : `🎤 अंतिम राउंड समाप्त! विजेता: ${sorted[0]?.fullName}`,
            }),
            updatedAt: now,
          },
        };
      }

      const nextQIdx = (state.qIdx + 1) % QUIZ_ANSWER_INDICES.length;
      return {
        updated: {
          ...match,
          players: updatedPlayers,
          round: curRound + 1,
          boardState: withPreservedMeta(match.boardState, {
            phase: 'ready',
            openedAt: 0,
            grabbedByAccId: '',
            grabbedByName: '',
            grabReactionMs: 0,
            qIdx: nextQIdx,
            log: isCorrect
              ? `✅ ${match.players[myIdx].fullName} ने सही जवाब दिया (+30)! राउंड ${curRound + 1} तैयार...`
              : `❌ गलत जवाब! राउंड ${curRound + 1} बज़र तैयार हो रहा है...`,
          }),
          updatedAt: now,
        },
      };
    }
  }

  return { error: 'असमर्थित गेम एक्शन।' };
}

export function buildFreshMatchObject(params: {
  gameType: MultiplayerGameType;
  variant?: GameRoomVariant;
  roomDesign?: CustomGameRoomDesign;
  accId: string;
  fullName: string;
  level: number;
  avatarUrl?: string;
  withBot?: boolean;
}): MultiplayerGameMatch {
  const meta = GAME_META[params.gameType];
  const matchId = `gm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const now = new Date().toISOString();
  const safeAccId = sanitizeId(params.accId);
  const variant = params.variant || params.gameType;

  const players: MultiplayerGamePlayer[] = [
    sanitizePlayer({
      accId: safeAccId,
      fullName: params.fullName,
      level: params.level || 1,
      score: 0,
      position: 0,
      ready: true,
      avatarUrl: params.avatarUrl || '',
    }),
  ];

  const shouldAddBot = Boolean(params.withBot || params.roomDesign?.allowBots);
  if (shouldAddBot) {
    players.push(
      sanitizePlayer({
        accId: BOT_ACC_ID,
        fullName: 'ACC Live Bot 🤖',
        level: 5,
        score: 0,
        position: 0,
        ready: true,
        avatarUrl: '',
      })
    );
  }

  let boardState = buildInitialBoardState(params.gameType, variant, params.roomDesign, players);
  if (params.gameType === 'whos_spy' && players.length >= 2) {
    const parsed = JSON.parse(boardState);
    parsed.spySlot = Math.floor(Math.random() * players.length);
    boardState = JSON.stringify(parsed);
  }

  const safeTitle =
    params.roomDesign?.roomTitle && params.roomDesign.roomTitle.trim()
      ? params.roomDesign.roomTitle.trim().slice(0, 120)
      : `${getVariantTitle(params.gameType, variant)} #${matchId.slice(-4).toUpperCase()}`;
  const safeMaxPlayers = Math.max(2, Math.min(4, Number(params.roomDesign?.maxPlayers || meta.maxPlayers)));
  const safeEntryCoins = Math.max(0, Math.min(1000, Number(params.roomDesign?.entryCoins || 0)));

  return sanitizeMatchForFirestore({
    id: matchId,
    gameType: params.gameType,
    title: safeTitle,
    hostAccId: safeAccId,
    hostName: params.fullName || 'Host',
    status: players.length >= 2 ? 'playing' : 'waiting',
    maxPlayers: safeMaxPlayers,
    entryCoins: safeEntryCoins,
    prizeXp: meta.prizeXp,
    prizeCoins: meta.prizeCoins + Math.round(safeEntryCoins * 0.5),
    players,
    currentTurnAccId: safeAccId,
    winnerAccId: '',
    boardState,
    round: 1,
    chat: [],
    createdAt: now,
    updatedAt: now,
  });
}

export async function createMatchFirestore(params: {
  gameType: MultiplayerGameType;
  variant?: GameRoomVariant;
  roomDesign?: CustomGameRoomDesign;
  accId: string;
  fullName: string;
  level: number;
  avatarUrl?: string;
  withBot?: boolean;
}): Promise<MultiplayerGameMatch | null> {
  const match = buildFreshMatchObject(params);
  try {
    await setDoc(doc(db, GAME_MATCHES_COL, match.id), match);
    return match;
  } catch (err) {
    if (isFirestoreQuotaError(err)) markFirestoreWritePaused(err);
    else if (isFirestorePermissionError(err)) handleFirestoreError(err, OperationType.CREATE, `${GAME_MATCHES_COL}/${match.id}`);
    return null;
  }
}

export async function quickMatchFirestore(params: {
  gameType: MultiplayerGameType;
  variant?: GameRoomVariant;
  roomDesign?: CustomGameRoomDesign;
  accId: string;
  fullName: string;
  level: number;
  avatarUrl?: string;
  withBot?: boolean;
}): Promise<{ match: MultiplayerGameMatch | null; paired: boolean }> {
  const safeAccId = sanitizeId(params.accId);
  const targetVariant = params.variant || params.gameType;
  if (!params.withBot) {
    try {
      const snap = await getDocs(query(collection(db, GAME_MATCHES_COL), limit(60)));
      const cutoffMs = Date.now() - 3 * 3600 * 1000;
      const waitingCandidate = snap.docs
        .map((d) => d.data() as MultiplayerGameMatch)
        .filter((m) => {
          const ts = Date.parse(m.updatedAt || m.createdAt || '');
          const meta = parseMetaFromBoardState(m.boardState);
          const matchVariant = meta.variant || m.gameType;
          return (
            m.gameType === params.gameType &&
            matchVariant === targetVariant &&
            meta.roomDesign?.privacy !== 'private' &&
            m.status === 'waiting' &&
            (m.players || []).length < (m.maxPlayers || 4) &&
            !(m.players || []).some((p) => p.accId === safeAccId) &&
            (!Number.isFinite(ts) || ts >= cutoffMs)
          );
        })
        .sort((a, b) => Date.parse(b.updatedAt || b.createdAt) - Date.parse(a.updatedAt || a.createdAt))[0];

      if (waitingCandidate) {
        const joined = await joinMatchFirestore(waitingCandidate.id, {
          accId: safeAccId,
          fullName: params.fullName,
          level: params.level,
          avatarUrl: params.avatarUrl,
        });
        if (joined.match) {
          return { match: joined.match, paired: true };
        }
      }
    } catch (err) {
      if (isFirestoreQuotaError(err)) markFirestoreWritePaused(err);
      else if (isFirestorePermissionError(err)) handleFirestoreError(err, OperationType.LIST, GAME_MATCHES_COL);
    }
  }

  const created = await createMatchFirestore(params);
  return { match: created, paired: false };
}

export async function joinMatchFirestore(
  matchId: string,
  player: { accId: string; fullName: string; level: number; avatarUrl?: string }
): Promise<{ match?: MultiplayerGameMatch; error?: string }> {
  const safeMatchId = sanitizeId(matchId);
  const safeAccId = sanitizeId(player.accId);
  const ref = doc(db, GAME_MATCHES_COL, safeMatchId);

  try {
    const result = await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return { error: 'मैच नहीं मिला।' };
      const match = snap.data() as MultiplayerGameMatch;
      if (match.players.some((p) => p.accId === safeAccId)) {
        return { match };
      }
      if (match.status !== 'waiting' || match.players.length >= match.maxPlayers) {
        return { error: 'यह रूम पहले ही भर चुका है या शुरू हो चुका है।' };
      }
      const nextPlayers = [
        ...match.players,
        sanitizePlayer({
          accId: safeAccId,
          fullName: player.fullName,
          level: player.level,
          score: 0,
          position: 0,
          ready: true,
          avatarUrl: player.avatarUrl || '',
        }),
      ];
      const shouldStart = nextPlayers.length >= 2;
      let nextBoardState = match.boardState;
      const parsed = JSON.parse(match.boardState);
      if (match.gameType === 'whos_spy' && shouldStart) {
        parsed.spySlot = Math.floor(Math.random() * nextPlayers.length);
        nextBoardState = JSON.stringify(parsed);
      } else if (parsed.variant === 'jackaroo') {
        parsed.hands = { ...(parsed.hands || {}), [safeAccId]: drawJackarooHand() };
        nextBoardState = JSON.stringify(parsed);
      } else if (parsed.variant === 'crazy_alpaca') {
        parsed.stamina = { ...(parsed.stamina || {}), [safeAccId]: 100 };
        nextBoardState = JSON.stringify(parsed);
      }
      const updated = sanitizeMatchForFirestore({
        ...match,
        players: nextPlayers,
        status: shouldStart ? 'playing' : 'waiting',
        currentTurnAccId: match.players[0]?.accId || safeAccId,
        boardState: nextBoardState,
      });
      tx.set(ref, updated);
      return { match: updated };
    });
    return result;
  } catch (err) {
    if (isFirestoreQuotaError(err)) markFirestoreWritePaused(err);
    else if (isFirestorePermissionError(err)) handleFirestoreError(err, OperationType.UPDATE, `${GAME_MATCHES_COL}/${safeMatchId}`);
    return { error: 'मैच जॉइन नहीं हो सका।' };
  }
}

export async function addBotFirestore(
  matchId: string,
  requesterAccId: string
): Promise<{ match?: MultiplayerGameMatch; error?: string }> {
  const safeMatchId = sanitizeId(matchId);
  const safeReqId = sanitizeId(requesterAccId);
  const ref = doc(db, GAME_MATCHES_COL, safeMatchId);

  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return { error: 'मैच नहीं मिला।' };
      const match = snap.data() as MultiplayerGameMatch;
      if (match.hostAccId !== safeReqId) return { error: 'केवल होस्ट AI बॉट जोड़ सकता है।' };
      if (match.players.some((p) => p.accId === BOT_ACC_ID) || match.players.length >= match.maxPlayers) {
        return { match };
      }
      const nextPlayers = [
        ...match.players,
        sanitizePlayer({
          accId: BOT_ACC_ID,
          fullName: 'ACC Live Bot 🤖',
          level: 5,
          score: 0,
          position: 0,
          ready: true,
          avatarUrl: '',
        }),
      ];
      const shouldStart = nextPlayers.length >= 2;
      let nextBoardState = match.boardState;
      const parsed = JSON.parse(match.boardState);
      if (match.gameType === 'whos_spy' && shouldStart) {
        parsed.spySlot = Math.floor(Math.random() * nextPlayers.length);
        nextBoardState = JSON.stringify(parsed);
      } else if (parsed.variant === 'jackaroo') {
        parsed.hands = { ...(parsed.hands || {}), [BOT_ACC_ID]: drawJackarooHand() };
        nextBoardState = JSON.stringify(parsed);
      } else if (parsed.variant === 'crazy_alpaca') {
        parsed.stamina = { ...(parsed.stamina || {}), [BOT_ACC_ID]: 100 };
        nextBoardState = JSON.stringify(parsed);
      }
      const updated = sanitizeMatchForFirestore({
        ...match,
        players: nextPlayers,
        status: shouldStart ? 'playing' : 'waiting',
        currentTurnAccId: match.players[0]?.accId || safeReqId,
        boardState: nextBoardState,
      });
      tx.set(ref, updated);
      return { match: updated };
    });
  } catch (err) {
    if (isFirestoreQuotaError(err)) markFirestoreWritePaused(err);
    else if (isFirestorePermissionError(err)) handleFirestoreError(err, OperationType.UPDATE, `${GAME_MATCHES_COL}/${safeMatchId}`);
    return { error: 'AI बॉट नहीं जोड़ा जा सका।' };
  }
}

export async function startWaitingMatchFirestore(
  matchId: string,
  requesterAccId: string
): Promise<{ match?: MultiplayerGameMatch; error?: string }> {
  const safeMatchId = sanitizeId(matchId);
  const safeReqId = sanitizeId(requesterAccId);
  const ref = doc(db, GAME_MATCHES_COL, safeMatchId);

  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return { error: 'मैच नहीं मिला।' };
      const match = snap.data() as MultiplayerGameMatch;
      if (match.hostAccId !== safeReqId || match.players.length < 2) {
        return { error: 'शुरू करने के लिए कम से कम 2 खिलाड़ी आवश्यक हैं।' };
      }
      const updated = sanitizeMatchForFirestore({
        ...match,
        status: 'playing',
      });
      tx.set(ref, updated);
      return { match: updated };
    });
  } catch (err) {
    if (isFirestoreQuotaError(err)) markFirestoreWritePaused(err);
    else if (isFirestorePermissionError(err)) handleFirestoreError(err, OperationType.UPDATE, `${GAME_MATCHES_COL}/${safeMatchId}`);
    return { error: 'मैच शुरू नहीं हो सका।' };
  }
}

export async function rematchFirestore(
  matchId: string,
  requesterAccId: string
): Promise<{ match?: MultiplayerGameMatch; error?: string }> {
  const safeMatchId = sanitizeId(matchId);
  const safeReqId = sanitizeId(requesterAccId);
  const ref = doc(db, GAME_MATCHES_COL, safeMatchId);

  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return { error: 'मैच नहीं मिला।' };
      const match = snap.data() as MultiplayerGameMatch;
      if (!match.players.some((p) => p.accId === safeReqId)) {
        return { error: 'आप इस मैच में नहीं हैं।' };
      }
      const prevMeta = parseMetaFromBoardState(match.boardState);
      const resetPlayers = match.players.map((p) => ({ ...p, score: 0, position: 0 }));
      const nextStarter = resetPlayers[Math.floor(Math.random() * resetPlayers.length)]?.accId || resetPlayers[0].accId;
      let finalBoard = buildInitialBoardState(match.gameType, prevMeta.variant, prevMeta.roomDesign, resetPlayers);
      if (match.gameType === 'whos_spy') {
        const parsed = JSON.parse(finalBoard);
        parsed.spySlot = Math.floor(Math.random() * resetPlayers.length);
        finalBoard = JSON.stringify(parsed);
      }
      const updated = sanitizeMatchForFirestore({
        ...match,
        status: resetPlayers.length >= 2 ? 'playing' : 'waiting',
        players: resetPlayers,
        currentTurnAccId: nextStarter,
        winnerAccId: '',
        boardState: finalBoard,
        round: 1,
      });
      tx.set(ref, updated);
      return { match: updated };
    });
  } catch (err) {
    if (isFirestoreQuotaError(err)) markFirestoreWritePaused(err);
    else if (isFirestorePermissionError(err)) handleFirestoreError(err, OperationType.UPDATE, `${GAME_MATCHES_COL}/${safeMatchId}`);
    return { error: 'रीमैच शुरू नहीं हो सका।' };
  }
}

export async function sendChatFirestore(
  matchId: string,
  sender: { accId: string; name: string; text: string }
): Promise<MultiplayerGameMatch | null> {
  const safeMatchId = sanitizeId(matchId);
  const cleanText = sender.text.trim().slice(0, 140);
  if (!cleanText) return null;
  const ref = doc(db, GAME_MATCHES_COL, safeMatchId);

  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return null;
      const match = snap.data() as MultiplayerGameMatch;
      const item: MatchChatMessage = {
        id: `mc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        accId: sanitizeId(sender.accId),
        name: (sender.name || 'Player').slice(0, 80),
        text: cleanText,
        timestamp: new Date().toISOString(),
      };
      const updated = sanitizeMatchForFirestore({
        ...match,
        chat: [...(match.chat || []).slice(-24), item],
      });
      tx.set(ref, updated);
      return updated;
    });
  } catch (err) {
    if (isFirestoreQuotaError(err)) markFirestoreWritePaused(err);
    else if (isFirestorePermissionError(err)) handleFirestoreError(err, OperationType.UPDATE, `${GAME_MATCHES_COL}/${safeMatchId}`);
    return null;
  }
}

export async function applyActionFirestore(
  matchId: string,
  accId: string,
  actionType: string,
  payload: Record<string, unknown>
): Promise<{ match?: MultiplayerGameMatch; error?: string }> {
  const safeMatchId = sanitizeId(matchId);
  const safeAccId = sanitizeId(accId);
  const ref = doc(db, GAME_MATCHES_COL, safeMatchId);

  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return { error: 'मैच नहीं मिला।' };
      const match = snap.data() as MultiplayerGameMatch;
      const result = applyMatchActionPure(match, safeAccId, actionType, payload);
      if (result.error || !result.updated) {
        return { error: result.error || 'अमान्य चाल।' };
      }
      const sanitized = sanitizeMatchForFirestore(result.updated);
      tx.set(ref, sanitized);
      return { match: sanitized };
    });
  } catch (err) {
    if (isFirestoreQuotaError(err)) markFirestoreWritePaused(err);
    else if (isFirestorePermissionError(err)) handleFirestoreError(err, OperationType.UPDATE, `${GAME_MATCHES_COL}/${safeMatchId}`);
    return { error: 'चाल अपडेट नहीं हो सकी।' };
  }
}

export async function openMicGrabBuzzerFirestore(matchId: string): Promise<void> {
  const safeMatchId = sanitizeId(matchId);
  const ref = doc(db, GAME_MATCHES_COL, safeMatchId);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const match = snap.data() as MultiplayerGameMatch;
      if (match.status !== 'playing' || match.gameType !== 'mic_grab') return;
      const state = JSON.parse(match.boardState) as { phase?: string };
      if (state.phase !== 'ready') return;
      const updated = sanitizeMatchForFirestore({
        ...match,
        boardState: JSON.stringify({
          ...state,
          phase: 'open',
          openedAt: Date.now(),
          grabbedByAccId: '',
          grabbedByName: '',
          grabReactionMs: 0,
          log: '🎤 बज़र लाइव है! सबसे तेज़ माइक पकड़ें!',
        }),
      });
      tx.set(ref, updated);
    });
  } catch (err) {
    if (isFirestoreQuotaError(err)) markFirestoreWritePaused(err);
    else if (isFirestorePermissionError(err)) handleFirestoreError(err, OperationType.UPDATE, `${GAME_MATCHES_COL}/${safeMatchId}`);
  }
}

export async function runBotStepFirestore(matchId: string): Promise<void> {
  const safeMatchId = sanitizeId(matchId);
  const ref = doc(db, GAME_MATCHES_COL, safeMatchId);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const current = snap.data() as MultiplayerGameMatch;
      if (current.status !== 'playing') return;
      if (!current.players.some((p) => p.accId === BOT_ACC_ID)) return;

      let res: { updated?: MultiplayerGameMatch; error?: string } | null = null;
      if (current.gameType === 'tictactoe' && current.currentTurnAccId === BOT_ACC_ID) {
        const state = JSON.parse(current.boardState) as { cells: (string | null)[] };
        const botIdx = current.players.findIndex((p) => p.accId === BOT_ACC_ID);
        const botSym = botIdx === 0 ? 'X' : 'O';
        const oppSym = botSym === 'X' ? 'O' : 'X';
        const pick = pickSmartTttCell(state.cells, botSym, oppSym);
        if (pick >= 0) res = applyMatchActionPure(current, BOT_ACC_ID, 'ttt_move', { cellIndex: pick });
      } else if (current.gameType === 'ludo_sprint' && current.currentTurnAccId === BOT_ACC_ID) {
        const meta = parseMetaFromBoardState(current.boardState);
        if (meta.variant === 'jackaroo') {
          const st = JSON.parse(current.boardState) as { hands?: Record<string, number[]> };
          const hand = st.hands?.[BOT_ACC_ID] || [1, 2, 4, 6];
          const botPos = current.players.find((p) => p.accId === BOT_ACC_ID)?.position || 0;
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
          res = applyMatchActionPure(current, BOT_ACC_ID, 'jackaroo_play', { cardIndex: pickIdx });
        } else if (meta.variant === 'crazy_alpaca') {
          const st = JSON.parse(current.boardState) as { stamina?: Record<string, number> };
          const stam = st.stamina?.[BOT_ACC_ID] ?? 100;
          const moveType = stam >= 25 && Math.random() < 0.65 ? 'dash' : stam >= 15 && Math.random() < 0.4 ? 'hop' : 'trot';
          res = applyMatchActionPure(current, BOT_ACC_ID, 'alpaca_move', { moveType });
        } else {
          res = applyMatchActionPure(current, BOT_ACC_ID, 'ludo_roll', {});
        }
      } else if (current.gameType === 'lucky_bingo' && current.currentTurnAccId === BOT_ACC_ID) {
        const state = JSON.parse(current.boardState) as { called: number[] };
        const remaining = Array.from({ length: 25 }, (_, i) => i + 1).filter((n) => !state.called.includes(n));
        if (remaining.length > 0) {
          const pick = remaining[Math.floor(Math.random() * remaining.length)];
          res = applyMatchActionPure(current, BOT_ACC_ID, 'bingo_call', { number: pick });
        }
      } else if (current.gameType === 'number_clash') {
        const state = JSON.parse(current.boardState) as {
          picks: Record<string, number[]>;
          roomDesign?: CustomGameRoomDesign;
        };
        const maxRounds = Math.max(3, Math.min(7, Number(state.roomDesign?.rounds || 5)));
        const botPicks = state.picks[BOT_ACC_ID] || [];
        if (botPicks.length < (current.round || 1) && botPicks.length < maxRounds) {
          const avail = Array.from({ length: 15 }, (_, i) => i + 1).filter((n) => !botPicks.includes(n));
          if (avail.length > 0) {
            const pick = avail[Math.floor(Math.random() * avail.length)];
            res = applyMatchActionPure(current, BOT_ACC_ID, 'clash_pick', { number: pick });
          }
        }
      } else if (current.gameType === 'quiz_battle') {
        const state = JSON.parse(current.boardState) as { answers: Record<string, number[]> };
        const botAns = state.answers[BOT_ACC_ID] || [];
        if (botAns.length < QUIZ_ANSWER_INDICES.length) {
          const qIdx = botAns.length;
          const guess = Math.random() < 0.72 ? QUIZ_ANSWER_INDICES[qIdx] : Math.floor(Math.random() * 4);
          res = applyMatchActionPure(current, BOT_ACC_ID, 'quiz_answer', { optionIndex: guess });
        }
      } else if (current.gameType === 'whos_spy') {
        const state = JSON.parse(current.boardState) as {
          clues: { accId: string }[];
          votes: Record<string, string>;
          phase: 'clue' | 'vote';
        };
        if (state.phase === 'clue' && !state.clues.some((c) => c.accId === BOT_ACC_ID)) {
          res = applyMatchActionPure(current, BOT_ACC_ID, 'spy_clue', {
            clue: 'यह रोज़मर्रा में बहुत लोकप्रिय है।',
          });
        } else if (state.phase === 'vote' && !state.votes[BOT_ACC_ID]) {
          const candidates = current.players.filter((p) => p.accId !== BOT_ACC_ID);
          if (candidates.length > 0) {
            const target = candidates[Math.floor(Math.random() * candidates.length)];
            res = applyMatchActionPure(current, BOT_ACC_ID, 'spy_vote', { targetAccId: target.accId });
          }
        }
      } else if (current.gameType === 'draw_guess') {
        const state = JSON.parse(current.boardState) as {
          wordIdx: number;
          drawerSlot: number;
          strokes: DrawStrokeSegment[];
        };
        const drawerAccId = current.players[state.drawerSlot % current.players.length]?.accId;
        const word = DRAW_WORD_BANK[state.wordIdx % DRAW_WORD_BANK.length];
        if (drawerAccId === BOT_ACC_ID) {
          const template = getBotShapeStrokes(word.id);
          const curLen = (state.strokes || []).length;
          if (curLen < template.length) {
            // Draw 2 strokes at a time in Firestore mode for crisp responsiveness & lower write count
            const batch = template.slice(curLen, curLen + 2);
            res = applyMatchActionPure(current, BOT_ACC_ID, 'draw_stroke_batch', { segments: batch });
          }
        } else if ((state.strokes || []).length >= 5) {
          const sampleGuesses = ['Star', 'House', 'Sun', 'Tree', 'Car', word.aliases[0]];
          const pickGuess = Math.random() < 0.4 ? word.aliases[0] : sampleGuesses[Math.floor(Math.random() * sampleGuesses.length)];
          res = applyMatchActionPure(current, BOT_ACC_ID, 'draw_guess', { guess: pickGuess });
        }
      } else if (current.gameType === 'mic_grab') {
        const state = JSON.parse(current.boardState) as {
          phase: 'ready' | 'open' | 'answering';
          grabbedByAccId: string;
          qIdx: number;
        };
        if (state.phase === 'open') {
          res = applyMatchActionPure(current, BOT_ACC_ID, 'mic_grab_press', {});
        } else if (state.phase === 'answering' && state.grabbedByAccId === BOT_ACC_ID) {
          const qAns = QUIZ_ANSWER_INDICES[state.qIdx % QUIZ_ANSWER_INDICES.length];
          const opt = Math.random() < 0.68 ? qAns : Math.floor(Math.random() * 4);
          res = applyMatchActionPure(current, BOT_ACC_ID, 'mic_answer', { optionIndex: opt });
        }
      }

      if (res?.updated) {
        tx.set(ref, sanitizeMatchForFirestore(res.updated));
      }
    });
  } catch (err) {
    if (isFirestoreQuotaError(err)) markFirestoreWritePaused(err);
    else if (isFirestorePermissionError(err)) handleFirestoreError(err, OperationType.UPDATE, `${GAME_MATCHES_COL}/${safeMatchId}`);
  }
}
