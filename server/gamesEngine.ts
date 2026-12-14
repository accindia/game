import express from 'express';
import type { Request, Response } from 'express';
import type http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';

export type MultiplayerGameType =
  | 'tictactoe'
  | 'ludo_sprint'
  | 'quiz_battle'
  | 'number_clash'
  | 'whos_spy'
  | 'lucky_bingo'
  | 'draw_guess'
  | 'mic_grab';

export type GameRoomVariant =
  | MultiplayerGameType
  | 'space_werewolf'
  | 'crazy_alpaca'
  | 'jackaroo';

export interface CustomGameRoomDesign {
  roomTitle?: string;
  themeId?: string;
  privacy?: 'public' | 'private';
  inviteCode?: string;
  maxPlayers?: number;
  entryCoins?: number;
  rounds?: number;
  allowBots?: boolean;
  customRuleTag?: string;
}

export interface GamePlayerState {
  accId: string;
  fullName: string;
  level: number;
  score: number;
  position: number;
  ready: boolean;
  avatarUrl?: string;
}

export interface MatchChatMessage {
  id: string;
  accId: string;
  name: string;
  text: string;
  timestamp: string;
}

export interface MultiplayerGameMatch {
  id: string;
  gameType: MultiplayerGameType;
  title: string;
  hostAccId: string;
  hostName: string;
  status: 'waiting' | 'playing' | 'finished';
  maxPlayers: number;
  entryCoins: number;
  prizeXp: number;
  prizeCoins: number;
  players: GamePlayerState[];
  currentTurnAccId?: string;
  winnerAccId?: string;
  boardState: string;
  round: number;
  chat?: MatchChatMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface DrawStrokeSegment {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  color: string;
  width: number;
}

const GAME_META: Record<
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

// Matches QUIZ_QUESTIONS in MultiplayerGamesArena.tsx (12 questions)
const QUIZ_ANSWER_INDICES = [1, 2, 1, 0, 1, 2, 1, 2, 1, 1, 0, 2];
const BOT_ACC_ID = 'ACC_BOT_AI';

const DRAW_WORD_BANK: { id: string; label: string; aliases: string[]; hint: string }[] = [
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

// Simple vector strokes (normalized 0..1) so AI Bot can genuinely draw live!
const AI_BOT_SHAPES: Record<string, DrawStrokeSegment[]> = {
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
  star: [
    { x0: 0.5, y0: 0.16, x1: 0.62, y1: 0.78, color: '#eab308', width: 5 },
    { x0: 0.62, y0: 0.78, x1: 0.24, y1: 0.38, color: '#eab308', width: 5 },
    { x0: 0.24, y0: 0.38, x1: 0.76, y1: 0.38, color: '#eab308', width: 5 },
    { x0: 0.76, y0: 0.38, x1: 0.38, y1: 0.78, color: '#eab308', width: 5 },
    { x0: 0.38, y0: 0.78, x1: 0.5, y1: 0.16, color: '#eab308', width: 5 },
  ],
};

function getBotShapeStrokes(wordId: string): DrawStrokeSegment[] {
  return (
    AI_BOT_SHAPES[wordId] || [
      { x0: 0.32, y0: 0.34, x1: 0.68, y1: 0.34, color: '#7c3aed', width: 5 },
      { x0: 0.68, y0: 0.34, x1: 0.68, y1: 0.68, color: '#7c3aed', width: 5 },
      { x0: 0.68, y0: 0.68, x1: 0.32, y1: 0.68, color: '#7c3aed', width: 5 },
      { x0: 0.32, y0: 0.68, x1: 0.32, y1: 0.34, color: '#7c3aed', width: 5 },
      { x0: 0.42, y0: 0.46, x1: 0.58, y1: 0.46, color: '#f59e0b', width: 4 },
      { x0: 0.42, y0: 0.58, x1: 0.58, y1: 0.58, color: '#ec4899', width: 4 },
    ]
  );
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BASE_DIR = path.resolve(__dirname, '..');
const GAMES_STATE_FILE = path.resolve(BASE_DIR, '.acc-games-state.json');

if (!GAMES_STATE_FILE.startsWith(BASE_DIR + path.sep)) {
  throw new Error('Invalid games state file path');
}

function loadInitialMatches(): MultiplayerGameMatch[] {
  try {
    if (fs.existsSync(GAMES_STATE_FILE)) {
      const raw = fs.readFileSync(GAMES_STATE_FILE, 'utf-8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.slice(0, 60) as MultiplayerGameMatch[];
      }
    }
  } catch {
    // ignore corrupt state
  }
  return [];
}

let matchesStore: MultiplayerGameMatch[] = loadInitialMatches();
let persistTimer: NodeJS.Timeout | null = null;
let persistInFlight = false;
let persistPending = false;

async function flushGamesState(): Promise<void> {
  if (persistInFlight) {
    persistPending = true;
    return;
  }
  persistInFlight = true;
  try {
    const tmp = `${GAMES_STATE_FILE}.tmp`;
    const payload = JSON.stringify(matchesStore.slice(0, 60));
    await fs.promises.writeFile(tmp, payload, { mode: 0o600 });
    await fs.promises.rename(tmp, GAMES_STATE_FILE);
  } catch {
    // ignore on read-only containers
  } finally {
    persistInFlight = false;
    if (persistPending) {
      persistPending = false;
      schedulePersist();
    }
  }
}

function schedulePersist(): void {
  if (persistTimer) return;
  persistTimer = setTimeout(() => {
    persistTimer = null;
    void flushGamesState();
  }, 150);
}

const sseClients = new Set<Response>();
const wsClients = new Set<WebSocket>();
const scheduledMicTimers = new Set<string>();

function getSortedMatches(): MultiplayerGameMatch[] {
  return [...matchesStore]
    .sort((a, b) => Date.parse(b.updatedAt || b.createdAt) - Date.parse(a.updatedAt || a.createdAt))
    .slice(0, 40);
}

function broadcastWsEvent(payload: Record<string, unknown>): void {
  const raw = JSON.stringify(payload);
  for (const ws of wsClients) {
    if (ws.readyState === WebSocket.OPEN) {
      try {
        ws.send(raw);
      } catch {
        wsClients.delete(ws);
      }
    }
  }
}

function broadcastPresence(): void {
  broadcastWsEvent({ type: 'presence:count', onlineCount: Math.max(1, wsClients.size) });
}

function broadcastMatches(updatedMatch?: MultiplayerGameMatch): void {
  const sorted = getSortedMatches();
  const frame = `data: ${JSON.stringify({ type: 'matches', matches: sorted })}\n\n`;
  for (const client of sseClients) {
    try {
      client.write(frame);
    } catch {
      sseClients.delete(client);
    }
  }
  if (updatedMatch) {
    broadcastWsEvent({ type: 'match:update', match: updatedMatch });
  }
  broadcastWsEvent({ type: 'matches:sync', matches: sorted, onlineCount: Math.max(1, wsClients.size) });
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

function withPreservedMeta(
  prevBoardState: string,
  nextState: Record<string, unknown>
): string {
  const meta = parseMetaFromBoardState(prevBoardState);
  return JSON.stringify({
    ...meta,
    ...nextState,
  });
}

function buildInitialBoardState(
  gameType: MultiplayerGameType,
  variant?: GameRoomVariant,
  roomDesign?: CustomGameRoomDesign,
  players: GamePlayerState[] = []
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
  // 1. Immediate win
  for (const idx of empties) {
    const copy = [...cells];
    copy[idx] = botSymbol;
    if (checkTicTacToeWinner(copy).winnerSymbol === botSymbol) return idx;
  }
  // 2. Immediate block
  for (const idx of empties) {
    const copy = [...cells];
    copy[idx] = oppSymbol;
    if (checkTicTacToeWinner(copy).winnerSymbol === oppSymbol) return idx;
  }
  // 3. Center or strategic corner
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

function scheduleMicRoundOpen(matchId: string): void {
  const key = `${matchId}:${Date.now()}`;
  if (scheduledMicTimers.has(matchId)) return;
  scheduledMicTimers.add(matchId);

  setTimeout(() => {
    scheduledMicTimers.delete(matchId);
    const current = matchesStore.find((m) => m.id === matchId);
    if (!current || current.status !== 'playing' || current.gameType !== 'mic_grab') return;
    try {
      const state = JSON.parse(current.boardState) as {
        phase: string;
        qIdx: number;
      };
      if (state.phase !== 'ready') return;
      const updated: MultiplayerGameMatch = {
        ...current,
        boardState: withPreservedMeta(current.boardState, {
          ...state,
          phase: 'open',
          openedAt: Date.now(),
          grabbedByAccId: '',
          grabbedByName: '',
          grabReactionMs: 0,
          log: '🎤 बज़र लाइव है! सबसे तेज़ माइक पकड़ें!',
        }),
        updatedAt: new Date().toISOString(),
      };
      matchesStore = matchesStore.map((m) => (m.id === matchId ? updated : m));
      schedulePersist();
      broadcastMatches(updated);
      maybeScheduleBotTurn(matchId);
    } catch {
      void key;
    }
  }, 1500);
}

function applyMatchAction(
  match: MultiplayerGameMatch,
  accId: string,
  actionType: string,
  payload: Record<string, unknown>
): { updated?: MultiplayerGameMatch; error?: string; skipBotDelay?: boolean } {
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
    const winnerAccId = winnerSymbol
      ? match.players[winnerSymbol === 'X' ? 0 : 1]?.accId || ''
      : '';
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
    const nextTurnAccId = keepTurn
      ? accId
      : match.players[(myIdx + 1) % match.players.length].accId;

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
      p.accId === accId
        ? { ...p, score: p.score + (isCorrect ? 20 : 0), position: myAnswers.length + 1 }
        : p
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
    const allPickedThisRound = match.players.every(
      (p) => (nextPicks[p.accId] || []).length >= currentRound
    );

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
        skipBotDelay: true,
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
      const nextClues = [
        ...state.clues,
        { accId, name: match.players[myIdx].fullName, text: clueText },
      ];
      const allSubmitted = nextClues.length >= match.players.length;
      return {
        updated: {
          ...match,
          boardState: withPreservedMeta(match.boardState, {
            ...state,
            clues: nextClues,
            phase: allSubmitted ? 'vote' : 'clue',
          }),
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

  // =========================================================================
  // REAL-TIME GUESS MY DRAWING (Interactive Canvas + Guess Word)
  // =========================================================================
  if (match.gameType === 'draw_guess') {
    const state = JSON.parse(match.boardState) as {
      wordIdx: number;
      drawerSlot: number;
      strokes: DrawStrokeSegment[];
      guesses: { accId: string; name: string; text: string; correct: boolean }[];
      log: string;
    };
    const drawerAccId = match.players[state.drawerSlot % match.players.length]?.accId;

    if (actionType === 'draw_stroke') {
      if (drawerAccId !== accId) {
        return { error: 'अभी आपकी ड्रॉ करने की बारी नहीं है।' };
      }
      const rawSeg = payload.segment as Partial<DrawStrokeSegment> | undefined;
      if (!rawSeg) return { error: 'अमान्य स्ट्रोक।' };
      const seg: DrawStrokeSegment = {
        x0: Math.max(0, Math.min(1, Number(rawSeg.x0 || 0))),
        y0: Math.max(0, Math.min(1, Number(rawSeg.y0 || 0))),
        x1: Math.max(0, Math.min(1, Number(rawSeg.x1 || 0))),
        y1: Math.max(0, Math.min(1, Number(rawSeg.y1 || 0))),
        color: typeof rawSeg.color === 'string' ? rawSeg.color.slice(0, 24) : '#1e293b',
        width: Math.max(2, Math.min(14, Number(rawSeg.width || 4))),
      };
      const nextStrokes = [...(state.strokes || []), seg].slice(-420);
      broadcastWsEvent({ type: 'draw:stroke', matchId: match.id, segment: seg });
      return {
        skipBotDelay: true,
        updated: {
          ...match,
          boardState: withPreservedMeta(match.boardState, { ...state, strokes: nextStrokes }),
          updatedAt: now,
        },
      };
    }

    if (actionType === 'draw_clear') {
      if (drawerAccId !== accId) {
        return { error: 'केवल कलाकार कैनवास साफ़ कर सकता है।' };
      }
      return {
        skipBotDelay: true,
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
        ...(state.guesses || []).slice(-18),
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

      // Correct guess! Award drawer + guesser and advance round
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

  // =========================================================================
  // REAL-TIME MIC GRAB SHOWDOWN (Live Reaction Buzzer + Answer)
  // =========================================================================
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
      const updatedPlayers = match.players.map((p) =>
        p.accId === accId ? { ...p, score: p.score + 10 } : p
      );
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

function maybeScheduleBotTurn(matchId: string): void {
  const match = matchesStore.find((m) => m.id === matchId);
  if (!match || match.status !== 'playing') return;

  if (match.gameType === 'mic_grab') {
    const state = JSON.parse(match.boardState) as { phase: string; grabbedByAccId: string };
    if (state.phase === 'ready') {
      scheduleMicRoundOpen(matchId);
      return;
    }
  }

  const hasBot = match.players.some((p) => p.accId === BOT_ACC_ID);
  if (!hasBot) return;

  let delayMs = 600;
  if (match.gameType === 'mic_grab') {
    const state = JSON.parse(match.boardState) as { phase: string; grabbedByAccId: string };
    delayMs = state.phase === 'open' ? 1900 : 850;
  } else if (match.gameType === 'draw_guess') {
    const state = JSON.parse(match.boardState) as { drawerSlot: number };
    const drawerAccId = match.players[state.drawerSlot % match.players.length]?.accId;
    delayMs = drawerAccId === BOT_ACC_ID ? 650 : 2800;
  }

  setTimeout(() => {
    const current = matchesStore.find((m) => m.id === matchId);
    if (!current || current.status !== 'playing') return;

    let botResult: { updated?: MultiplayerGameMatch; error?: string; skipBotDelay?: boolean } | null = null;
    if (current.gameType === 'tictactoe' && current.currentTurnAccId === BOT_ACC_ID) {
      const state = JSON.parse(current.boardState) as { cells: (string | null)[] };
      const botIdx = current.players.findIndex((p) => p.accId === BOT_ACC_ID);
      const botSym = botIdx === 0 ? 'X' : 'O';
      const oppSym = botSym === 'X' ? 'O' : 'X';
      const pick = pickSmartTttCell(state.cells, botSym, oppSym);
      if (pick >= 0) {
        botResult = applyMatchAction(current, BOT_ACC_ID, 'ttt_move', { cellIndex: pick });
      }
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
        botResult = applyMatchAction(current, BOT_ACC_ID, 'jackaroo_play', { cardIndex: pickIdx });
      } else if (meta.variant === 'crazy_alpaca') {
        const st = JSON.parse(current.boardState) as { stamina?: Record<string, number> };
        const stam = st.stamina?.[BOT_ACC_ID] ?? 100;
        const moveType = stam >= 25 && Math.random() < 0.65 ? 'dash' : stam >= 15 && Math.random() < 0.4 ? 'hop' : 'trot';
        botResult = applyMatchAction(current, BOT_ACC_ID, 'alpaca_move', { moveType });
      } else {
        botResult = applyMatchAction(current, BOT_ACC_ID, 'ludo_roll', {});
      }
    } else if (current.gameType === 'lucky_bingo' && current.currentTurnAccId === BOT_ACC_ID) {
      const state = JSON.parse(current.boardState) as { called: number[] };
      const remaining = Array.from({ length: 25 }, (_, i) => i + 1).filter((n) => !state.called.includes(n));
      if (remaining.length > 0) {
        const pick = remaining[Math.floor(Math.random() * remaining.length)];
        botResult = applyMatchAction(current, BOT_ACC_ID, 'bingo_call', { number: pick });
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
          botResult = applyMatchAction(current, BOT_ACC_ID, 'clash_pick', { number: pick });
        }
      }
    } else if (current.gameType === 'quiz_battle') {
      const state = JSON.parse(current.boardState) as { answers: Record<string, number[]> };
      const botAns = state.answers[BOT_ACC_ID] || [];
      if (botAns.length < QUIZ_ANSWER_INDICES.length) {
        const qIdx = botAns.length;
        const guess = Math.random() < 0.72 ? QUIZ_ANSWER_INDICES[qIdx] : Math.floor(Math.random() * 4);
        botResult = applyMatchAction(current, BOT_ACC_ID, 'quiz_answer', { optionIndex: guess });
      }
    } else if (current.gameType === 'whos_spy') {
      const state = JSON.parse(current.boardState) as {
        clues: { accId: string }[];
        votes: Record<string, string>;
        phase: 'clue' | 'vote';
      };
      if (state.phase === 'clue' && !state.clues.some((c) => c.accId === BOT_ACC_ID)) {
        botResult = applyMatchAction(current, BOT_ACC_ID, 'spy_clue', {
          clue: 'यह रोज़मर्रा में बहुत लोकप्रिय है।',
        });
      } else if (state.phase === 'vote' && !state.votes[BOT_ACC_ID]) {
        const candidates = current.players.filter((p) => p.accId !== BOT_ACC_ID);
        if (candidates.length > 0) {
          const target = candidates[Math.floor(Math.random() * candidates.length)];
          botResult = applyMatchAction(current, BOT_ACC_ID, 'spy_vote', { targetAccId: target.accId });
        }
      }
    } else if (current.gameType === 'draw_guess') {
      const state = JSON.parse(current.boardState) as {
        wordIdx: number;
        drawerSlot: number;
        strokes: DrawStrokeSegment[];
        guesses: { accId: string }[];
      };
      const drawerAccId = current.players[state.drawerSlot % current.players.length]?.accId;
      const word = DRAW_WORD_BANK[state.wordIdx % DRAW_WORD_BANK.length];
      if (drawerAccId === BOT_ACC_ID) {
        const template = getBotShapeStrokes(word.id);
        const curLen = (state.strokes || []).length;
        if (curLen < template.length) {
          botResult = applyMatchAction(current, BOT_ACC_ID, 'draw_stroke', {
            segment: template[curLen],
          });
        }
      } else if ((state.strokes || []).length >= 5) {
        // When human drew enough strokes, AI tries guessing (small chance correct so human gets drawer points!)
        const sampleGuesses = ['Star', 'House', 'Sun', 'Tree', 'Car', word.aliases[0]];
        const pickGuess = Math.random() < 0.35 ? word.aliases[0] : sampleGuesses[Math.floor(Math.random() * sampleGuesses.length)];
        botResult = applyMatchAction(current, BOT_ACC_ID, 'draw_guess', { guess: pickGuess });
      }
    } else if (current.gameType === 'mic_grab') {
      const state = JSON.parse(current.boardState) as {
        phase: 'ready' | 'open' | 'answering';
        grabbedByAccId: string;
        qIdx: number;
      };
      if (state.phase === 'open') {
        botResult = applyMatchAction(current, BOT_ACC_ID, 'mic_grab_press', {});
      } else if (state.phase === 'answering' && state.grabbedByAccId === BOT_ACC_ID) {
        const qAns = QUIZ_ANSWER_INDICES[state.qIdx % QUIZ_ANSWER_INDICES.length];
        const opt = Math.random() < 0.68 ? qAns : Math.floor(Math.random() * 4);
        botResult = applyMatchAction(current, BOT_ACC_ID, 'mic_answer', { optionIndex: opt });
      }
    }

    if (botResult?.updated) {
      matchesStore = matchesStore.map((m) => (m.id === matchId ? botResult!.updated! : m));
      schedulePersist();
      broadcastMatches(botResult.updated);
      if (botResult.updated.status === 'playing') {
        maybeScheduleBotTurn(matchId);
      }
    }
  }, delayMs);
}

function createFreshMatch(
  gameType: MultiplayerGameType,
  accId: string,
  fullName: string,
  level: number,
  avatarUrl: string,
  withBot = false,
  variant?: GameRoomVariant,
  roomDesign?: CustomGameRoomDesign
): MultiplayerGameMatch {
  const meta = GAME_META[gameType];
  const matchId = `gm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const now = new Date().toISOString();

  const players: GamePlayerState[] = [
    {
      accId,
      fullName,
      level: Number.isFinite(level) && level > 0 ? level : 1,
      score: 0,
      position: 0,
      ready: true,
      avatarUrl,
    },
  ];

  const shouldAddBot = Boolean(withBot || roomDesign?.allowBots);
  if (shouldAddBot) {
    players.push({
      accId: BOT_ACC_ID,
      fullName: 'ACC Live Bot 🤖',
      level: 5,
      score: 0,
      position: 0,
      ready: true,
      avatarUrl: '',
    });
  }

  let boardState = buildInitialBoardState(gameType, variant, roomDesign, players);
  if (gameType === 'whos_spy' && players.length >= 2) {
    const parsed = JSON.parse(boardState);
    parsed.spySlot = Math.floor(Math.random() * players.length);
    boardState = JSON.stringify(parsed);
  }

  const safeTitle =
    roomDesign?.roomTitle && roomDesign.roomTitle.trim()
      ? roomDesign.roomTitle.trim().slice(0, 120)
      : `${getVariantTitle(gameType, variant)} #${matchId.slice(-4).toUpperCase()}`;
  const safeMaxPlayers = Math.max(2, Math.min(4, Number(roomDesign?.maxPlayers || meta.maxPlayers)));
  const safeEntryCoins = Math.max(0, Math.min(1000, Number(roomDesign?.entryCoins || 0)));

  return {
    id: matchId,
    gameType,
    title: safeTitle,
    hostAccId: accId,
    hostName: fullName,
    status: players.length >= 2 ? 'playing' : 'waiting',
    maxPlayers: safeMaxPlayers,
    entryCoins: safeEntryCoins,
    prizeXp: meta.prizeXp,
    prizeCoins: meta.prizeCoins + Math.round(safeEntryCoins * 0.5),
    players,
    currentTurnAccId: accId,
    boardState,
    round: 1,
    chat: [],
    createdAt: now,
    updatedAt: now,
  };
}

export function attachGamesWebSocket(httpServer: http.Server): WebSocketServer {
  const wss = new WebSocketServer({ noServer: true });

  httpServer.on('upgrade', (req, socket, head) => {
    const reqUrl = req.url || '';
    if (!reqUrl.startsWith('/ws/games')) {
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req);
    });
  });

  wss.on('connection', (ws) => {
    wsClients.add(ws);
    try {
      ws.send(
        JSON.stringify({
          type: 'matches:sync',
          matches: getSortedMatches(),
          onlineCount: Math.max(1, wsClients.size),
        })
      );
      broadcastPresence();
    } catch {
      // ignore closed socket
    }

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as {
          type?: string;
          matchId?: string;
          accId?: string;
          actionType?: string;
          payload?: Record<string, unknown>;
          text?: string;
          name?: string;
        };
        if (msg.type === 'ping') {
          ws.send(JSON.stringify({ type: 'pong', ts: Date.now() }));
          return;
        }
        if (msg.type === 'match:action' && msg.matchId && msg.accId && msg.actionType) {
          const match = matchesStore.find((m) => m.id === msg.matchId);
          if (!match) return;
          const result = applyMatchAction(match, msg.accId, msg.actionType, msg.payload || {});
          if (result.updated) {
            matchesStore = matchesStore.map((m) => (m.id === msg.matchId ? result.updated! : m));
            schedulePersist();
            broadcastMatches(result.updated);
            if (result.updated.status === 'playing' && !result.skipBotDelay) {
              maybeScheduleBotTurn(msg.matchId);
            }
          }
          return;
        }
        if (msg.type === 'match:chat' && msg.matchId && msg.accId && msg.text) {
          const match = matchesStore.find((m) => m.id === msg.matchId);
          if (!match) return;
          const chatItem: MatchChatMessage = {
            id: `mc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            accId: msg.accId.slice(0, 64),
            name: (msg.name || 'Player').slice(0, 80),
            text: msg.text.trim().slice(0, 140),
            timestamp: new Date().toISOString(),
          };
          if (!chatItem.text) return;
          const updated: MultiplayerGameMatch = {
            ...match,
            chat: [...(match.chat || []).slice(-24), chatItem],
            updatedAt: new Date().toISOString(),
          };
          matchesStore = matchesStore.map((m) => (m.id === msg.matchId ? updated : m));
          schedulePersist();
          broadcastMatches(updated);
        }
      } catch {
        // ignore malformed ws frame
      }
    });

    ws.on('close', () => {
      wsClients.delete(ws);
      broadcastPresence();
    });
    ws.on('error', () => {
      wsClients.delete(ws);
    });
  });

  return wss;
}

export function createGamesRouter(): express.Router {
  const router = express.Router();

  // Keep stale (> 4 hours) finished/waiting matches tidy
  setInterval(() => {
    const cutoff = Date.now() - 4 * 3600 * 1000;
    const before = matchesStore.length;
    matchesStore = matchesStore.filter((m) => {
      const ts = Date.parse(m.updatedAt || m.createdAt || '');
      return !Number.isFinite(ts) || ts >= cutoff || m.status === 'playing';
    });
    if (matchesStore.length !== before) {
      schedulePersist();
      broadcastMatches();
    }
  }, 10 * 60 * 1000).unref?.();

  router.get('/matches', (_req: Request, res: Response) => {
    res.json({ ok: true, matches: getSortedMatches(), onlineCount: Math.max(1, wsClients.size) });
  });

  router.get('/stream', (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    sseClients.add(res);
    res.write(`data: ${JSON.stringify({ type: 'matches', matches: getSortedMatches() })}\n\n`);

    const keepAlive = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(keepAlive);
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(keepAlive);
      sseClients.delete(res);
    });
  });

  router.post('/quick-match', (req: Request, res: Response) => {
    const gameType = req.body?.gameType as MultiplayerGameType;
    const variant = (req.body?.variant as GameRoomVariant) || gameType;
    const roomDesign =
      req.body?.roomDesign && typeof req.body.roomDesign === 'object'
        ? (req.body.roomDesign as CustomGameRoomDesign)
        : undefined;
    const accId = typeof req.body?.accId === 'string' ? req.body.accId.trim().slice(0, 64) : '';
    const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim().slice(0, 120) : 'Player';
    const level = Number(req.body?.level || 1);
    const avatarUrl = typeof req.body?.avatarUrl === 'string' ? req.body.avatarUrl.slice(0, 100000) : '';
    const withBot = Boolean(req.body?.withBot);

    if (!gameType || !GAME_META[gameType] || !accId) {
      res.status(400).json({ ok: false, error: 'अमान्य गेम प्रकार या खिलाड़ी ID।' });
      return;
    }

    if (!withBot) {
      // Try pairing into an existing public waiting room for this exact gameType + variant
      const openIdx = matchesStore.findIndex((m) => {
        if (m.gameType !== gameType || m.status !== 'waiting' || m.players.length >= m.maxPlayers) return false;
        if (m.players.some((p) => p.accId === accId)) return false;
        const meta = parseMetaFromBoardState(m.boardState);
        if (meta.roomDesign?.privacy === 'private') return false;
        const matchVariant = meta.variant || m.gameType;
        return matchVariant === variant;
      });
      if (openIdx !== -1) {
        const target = matchesStore[openIdx];
        const nextPlayers: GamePlayerState[] = [
          ...target.players,
          {
            accId,
            fullName,
            level: Number.isFinite(level) && level > 0 ? level : 1,
            score: 0,
            position: 0,
            ready: true,
            avatarUrl,
          },
        ];
        let nextBoardState = target.boardState;
        const parsed = JSON.parse(target.boardState);
        if (target.gameType === 'whos_spy') {
          parsed.spySlot = Math.floor(Math.random() * nextPlayers.length);
          nextBoardState = JSON.stringify(parsed);
        } else if (parsed.variant === 'jackaroo') {
          parsed.hands = { ...(parsed.hands || {}), [accId]: drawJackarooHand() };
          nextBoardState = JSON.stringify(parsed);
        } else if (parsed.variant === 'crazy_alpaca') {
          parsed.stamina = { ...(parsed.stamina || {}), [accId]: 100 };
          nextBoardState = JSON.stringify(parsed);
        }
        const updated: MultiplayerGameMatch = {
          ...target,
          players: nextPlayers,
          status: 'playing',
          currentTurnAccId: target.players[0].accId,
          boardState: nextBoardState,
          updatedAt: new Date().toISOString(),
        };
        matchesStore = matchesStore.map((m) => (m.id === updated.id ? updated : m));
        schedulePersist();
        broadcastMatches(updated);
        maybeScheduleBotTurn(updated.id);
        res.json({ ok: true, match: updated, paired: true });
        return;
      }
    }

    const newMatch = createFreshMatch(gameType, accId, fullName, level, avatarUrl, withBot, variant, roomDesign);
    matchesStore = [newMatch, ...matchesStore].slice(0, 60);
    schedulePersist();
    broadcastMatches(newMatch);
    if (newMatch.status === 'playing') {
      maybeScheduleBotTurn(newMatch.id);
    }
    res.json({ ok: true, match: newMatch, paired: false });
  });

  router.post('/create', (req: Request, res: Response) => {
    const gameType = req.body?.gameType as MultiplayerGameType;
    const variant = (req.body?.variant as GameRoomVariant) || gameType;
    const roomDesign =
      req.body?.roomDesign && typeof req.body.roomDesign === 'object'
        ? (req.body.roomDesign as CustomGameRoomDesign)
        : undefined;
    const accId = typeof req.body?.accId === 'string' ? req.body.accId.trim().slice(0, 64) : '';
    const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim().slice(0, 120) : 'Player';
    const level = Number(req.body?.level || 1);
    const avatarUrl = typeof req.body?.avatarUrl === 'string' ? req.body.avatarUrl.slice(0, 100000) : '';
    const withBot = Boolean(req.body?.withBot || roomDesign?.allowBots);

    if (!gameType || !GAME_META[gameType] || !accId) {
      res.status(400).json({ ok: false, error: 'अमान्य गेम प्रकार या खिलाड़ी ID।' });
      return;
    }

    const newMatch = createFreshMatch(gameType, accId, fullName, level, avatarUrl, withBot, variant, roomDesign);
    matchesStore = [newMatch, ...matchesStore].slice(0, 60);
    schedulePersist();
    broadcastMatches(newMatch);
    if (newMatch.status === 'playing') {
      maybeScheduleBotTurn(newMatch.id);
    }
    res.json({ ok: true, match: newMatch });
  });

  router.post('/:id/join', (req: Request, res: Response) => {
    const matchId = String(req.params.id || '').trim();
    const accId = typeof req.body?.accId === 'string' ? req.body.accId.trim().slice(0, 64) : '';
    const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim().slice(0, 120) : 'Player';
    const level = Number(req.body?.level || 1);
    const avatarUrl = typeof req.body?.avatarUrl === 'string' ? req.body.avatarUrl.slice(0, 100000) : '';

    const match = matchesStore.find((m) => m.id === matchId);
    if (!match) {
      res.status(404).json({ ok: false, error: 'मैच नहीं मिला।' });
      return;
    }
    if (!accId) {
      res.status(400).json({ ok: false, error: 'अमान्य खिलाड़ी ID।' });
      return;
    }

    const alreadyIn = match.players.some((p) => p.accId === accId);
    if (alreadyIn || match.players.length >= match.maxPlayers || match.status !== 'waiting') {
      res.json({ ok: true, match });
      return;
    }

    const nextPlayers: GamePlayerState[] = [
      ...match.players,
      {
        accId,
        fullName,
        level: Number.isFinite(level) && level > 0 ? level : 1,
        score: 0,
        position: 0,
        ready: true,
        avatarUrl,
      },
    ];
    const shouldStart = nextPlayers.length >= 2;
    let nextBoardState = match.boardState;
    const parsed = JSON.parse(match.boardState);
    if (match.gameType === 'whos_spy' && shouldStart) {
      parsed.spySlot = Math.floor(Math.random() * nextPlayers.length);
      nextBoardState = JSON.stringify(parsed);
    } else if (parsed.variant === 'jackaroo') {
      parsed.hands = { ...(parsed.hands || {}), [accId]: drawJackarooHand() };
      nextBoardState = JSON.stringify(parsed);
    } else if (parsed.variant === 'crazy_alpaca') {
      parsed.stamina = { ...(parsed.stamina || {}), [accId]: 100 };
      nextBoardState = JSON.stringify(parsed);
    }

    const updated: MultiplayerGameMatch = {
      ...match,
      players: nextPlayers,
      status: shouldStart ? 'playing' : 'waiting',
      currentTurnAccId: match.players[0].accId,
      boardState: nextBoardState,
      updatedAt: new Date().toISOString(),
    };

    matchesStore = matchesStore.map((m) => (m.id === matchId ? updated : m));
    schedulePersist();
    broadcastMatches(updated);
    if (updated.status === 'playing') {
      maybeScheduleBotTurn(matchId);
    }
    res.json({ ok: true, match: updated });
  });

  router.post('/:id/bot', (req: Request, res: Response) => {
    const matchId = String(req.params.id || '').trim();
    const accId = typeof req.body?.accId === 'string' ? req.body.accId.trim().slice(0, 64) : '';
    const match = matchesStore.find((m) => m.id === matchId);
    if (!match) {
      res.status(404).json({ ok: false, error: 'मैच नहीं मिला।' });
      return;
    }
    if (match.hostAccId !== accId) {
      res.status(403).json({ ok: false, error: 'केवल मैच होस्ट AI बॉट जोड़ सकता है।' });
      return;
    }
    if (match.players.some((p) => p.accId === BOT_ACC_ID) || match.players.length >= match.maxPlayers) {
      res.json({ ok: true, match });
      return;
    }

    const nextPlayers: GamePlayerState[] = [
      ...match.players,
      {
        accId: BOT_ACC_ID,
        fullName: 'ACC Live Bot 🤖',
        level: 5,
        score: 0,
        position: 0,
        ready: true,
        avatarUrl: '',
      },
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

    const updated: MultiplayerGameMatch = {
      ...match,
      players: nextPlayers,
      status: shouldStart ? 'playing' : 'waiting',
      currentTurnAccId: match.players[0].accId,
      boardState: nextBoardState,
      updatedAt: new Date().toISOString(),
    };
    matchesStore = matchesStore.map((m) => (m.id === matchId ? updated : m));
    schedulePersist();
    broadcastMatches(updated);
    maybeScheduleBotTurn(matchId);
    res.json({ ok: true, match: updated });
  });

  router.post('/:id/start', (req: Request, res: Response) => {
    const matchId = String(req.params.id || '').trim();
    const accId = typeof req.body?.accId === 'string' ? req.body.accId.trim().slice(0, 64) : '';
    const match = matchesStore.find((m) => m.id === matchId);
    if (!match) {
      res.status(404).json({ ok: false, error: 'मैच नहीं मिला।' });
      return;
    }
    if (match.hostAccId !== accId || match.players.length < 2) {
      res.status(400).json({ ok: false, error: 'शुरू करने के लिए कम से कम 2 खिलाड़ी आवश्यक हैं।' });
      return;
    }
    const updated: MultiplayerGameMatch = {
      ...match,
      status: 'playing',
      updatedAt: new Date().toISOString(),
    };
    matchesStore = matchesStore.map((m) => (m.id === matchId ? updated : m));
    schedulePersist();
    broadcastMatches(updated);
    maybeScheduleBotTurn(matchId);
    res.json({ ok: true, match: updated });
  });

  router.post('/:id/rematch', (req: Request, res: Response) => {
    const matchId = String(req.params.id || '').trim();
    const accId = typeof req.body?.accId === 'string' ? req.body.accId.trim().slice(0, 64) : '';
    const match = matchesStore.find((m) => m.id === matchId);
    if (!match) {
      res.status(404).json({ ok: false, error: 'मैच नहीं मिला।' });
      return;
    }
    if (!match.players.some((p) => p.accId === accId)) {
      res.status(403).json({ ok: false, error: 'आप इस मैच में नहीं हैं।' });
      return;
    }
    const prevMeta = parseMetaFromBoardState(match.boardState);
    const resetPlayers = match.players.map((p) => ({ ...p, score: 0, position: 0 }));
    const freshBoard = buildInitialBoardState(match.gameType, prevMeta.variant, prevMeta.roomDesign, resetPlayers);
    const nextStarter = resetPlayers[Math.floor(Math.random() * resetPlayers.length)]?.accId || resetPlayers[0].accId;

    let finalBoard = freshBoard;
    if (match.gameType === 'whos_spy') {
      const parsed = JSON.parse(freshBoard);
      parsed.spySlot = Math.floor(Math.random() * resetPlayers.length);
      finalBoard = JSON.stringify(parsed);
    }

    const updated: MultiplayerGameMatch = {
      ...match,
      status: resetPlayers.length >= 2 ? 'playing' : 'waiting',
      players: resetPlayers,
      currentTurnAccId: nextStarter,
      winnerAccId: '',
      boardState: finalBoard,
      round: 1,
      updatedAt: new Date().toISOString(),
    };
    matchesStore = matchesStore.map((m) => (m.id === matchId ? updated : m));
    schedulePersist();
    broadcastMatches(updated);
    if (updated.status === 'playing') {
      maybeScheduleBotTurn(matchId);
    }
    res.json({ ok: true, match: updated });
  });

  router.post('/:id/chat', (req: Request, res: Response) => {
    const matchId = String(req.params.id || '').trim();
    const accId = typeof req.body?.accId === 'string' ? req.body.accId.trim().slice(0, 64) : '';
    const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 80) : 'Player';
    const text = typeof req.body?.text === 'string' ? req.body.text.trim().slice(0, 140) : '';
    const match = matchesStore.find((m) => m.id === matchId);
    if (!match || !text || !accId) {
      res.status(400).json({ ok: false, error: 'अमान्य चैट संदेश।' });
      return;
    }
    const chatItem: MatchChatMessage = {
      id: `mc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      accId,
      name,
      text,
      timestamp: new Date().toISOString(),
    };
    const updated: MultiplayerGameMatch = {
      ...match,
      chat: [...(match.chat || []).slice(-24), chatItem],
      updatedAt: new Date().toISOString(),
    };
    matchesStore = matchesStore.map((m) => (m.id === matchId ? updated : m));
    schedulePersist();
    broadcastMatches(updated);
    res.json({ ok: true, match: updated });
  });

  router.post('/:id/action', (req: Request, res: Response) => {
    const matchId = String(req.params.id || '').trim();
    const accId = typeof req.body?.accId === 'string' ? req.body.accId.trim().slice(0, 64) : '';
    const actionType = typeof req.body?.actionType === 'string' ? req.body.actionType : '';
    const payload =
      req.body?.payload && typeof req.body.payload === 'object'
        ? (req.body.payload as Record<string, unknown>)
        : {};

    const match = matchesStore.find((m) => m.id === matchId);
    if (!match) {
      res.status(404).json({ ok: false, error: 'मैच नहीं मिला।' });
      return;
    }

    const result = applyMatchAction(match, accId, actionType, payload);
    if (result.error || !result.updated) {
      res.status(400).json({ ok: false, error: result.error || 'अमान्य चाल।' });
      return;
    }

    matchesStore = matchesStore.map((m) => (m.id === matchId ? result.updated! : m));
    schedulePersist();
    broadcastMatches(result.updated);
    if (result.updated.status === 'playing' && !result.skipBotDelay) {
      maybeScheduleBotTurn(matchId);
    }
    res.json({ ok: true, match: result.updated });
  });

  return router;
}

export function createRoomLinkedMatch(params: {
  gameType: MultiplayerGameType;
  accId: string;
  fullName: string;
  level: number;
  avatarUrl?: string;
  withBot?: boolean;
}): MultiplayerGameMatch | null {
  if (!params.gameType || !GAME_META[params.gameType] || !params.accId) return null;
  const newMatch = createFreshMatch(
    params.gameType,
    params.accId,
    params.fullName || 'Player',
    params.level || 1,
    params.avatarUrl || '',
    Boolean(params.withBot)
  );
  matchesStore = [newMatch, ...matchesStore].slice(0, 60);
  schedulePersist();
  broadcastMatches(newMatch);
  if (newMatch.status === 'playing') {
    maybeScheduleBotTurn(newMatch.id);
  }
  return newMatch;
}

