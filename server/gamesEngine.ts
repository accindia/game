import express from 'express';
import type { Request, Response } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

export type MultiplayerGameType =
  | 'tictactoe'
  | 'ludo_sprint'
  | 'quiz_battle'
  | 'number_clash'
  | 'whos_spy'
  | 'lucky_bingo';

export interface GamePlayerState {
  accId: string;
  fullName: string;
  level: number;
  score: number;
  position: number;
  ready: boolean;
  avatarUrl?: string;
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
  createdAt: string;
  updatedAt: string;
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
    title: 'नंबर क्लैश ड्यूल',
    maxPlayers: 2,
    prizeXp: 70,
    prizeCoins: 60,
  },
};

// Matches QUIZ_QUESTIONS in MultiplayerGamesArena.tsx (12 questions)
const QUIZ_ANSWER_INDICES = [1, 2, 1, 0, 1, 2, 1, 2, 1, 1, 0, 2];
const BOT_ACC_ID = 'ACC_BOT_AI';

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

function broadcastMatches(): void {
  const sorted = [...matchesStore]
    .sort((a, b) => Date.parse(b.updatedAt || b.createdAt) - Date.parse(a.updatedAt || a.createdAt))
    .slice(0, 40);
  const frame = `data: ${JSON.stringify({ type: 'matches', matches: sorted })}\n\n`;
  for (const client of sseClients) {
    try {
      client.write(frame);
    } catch {
      sseClients.delete(client);
    }
  }
}

function buildInitialBoardState(gameType: MultiplayerGameType): string {
  if (gameType === 'tictactoe') {
    return JSON.stringify({ cells: Array(9).fill(null), winLine: null, isDraw: false });
  }
  if (gameType === 'ludo_sprint') {
    return JSON.stringify({ lastDice: null, log: 'सभी खिलाड़ियों के तैयार होने का इंतज़ार...' });
  }
  if (gameType === 'quiz_battle') {
    return JSON.stringify({ answers: {} });
  }
  if (gameType === 'whos_spy') {
    const pairIdx = Math.floor(Math.random() * 10);
    return JSON.stringify({ pairIdx, spySlot: 1, clues: [], votes: {}, phase: 'clue' });
  }
  if (gameType === 'lucky_bingo') {
    return JSON.stringify({ called: [], log: 'नंबर चुनकर B-I-N-G-O शुरू करें!' });
  }
  return JSON.stringify({ picks: {}, history: [] });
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

function applyMatchAction(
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
        ? { ...p, score: 1 }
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
        boardState: JSON.stringify({ cells: nextCells, winLine: line, isDraw }),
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
        boardState: JSON.stringify({ lastDice: dice, log: logMsg }),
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
        boardState: JSON.stringify({ answers: nextAnswers }),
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
    };
    const myPicks = state.picks[accId] || [];
    const currentRound = match.round || 1;
    if (myPicks.includes(num) || myPicks.length >= 5 || myPicks.length >= currentRound) {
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

      if (currentRound >= 5) {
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
        boardState: JSON.stringify({ picks: nextPicks, history: nextHistory }),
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
      phase: 'clue' | 'vote';
    };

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
          boardState: JSON.stringify({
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
            if (p.accId !== spyAccId) updatedPlayers[idx] = { ...p, score: 100 };
          });
        } else {
          winnerAccId = spyAccId;
          const spyIdx = updatedPlayers.findIndex((p) => p.accId === spyAccId);
          if (spyIdx !== -1) updatedPlayers[spyIdx] = { ...updatedPlayers[spyIdx], score: 100 };
        }
      }

      return {
        updated: {
          ...match,
          players: updatedPlayers,
          status,
          winnerAccId,
          boardState: JSON.stringify({ ...state, votes: nextVotes }),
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
        boardState: JSON.stringify({
          called: nextCalled,
          log: isFinished
            ? `🎉 B-I-N-G-O! नंबर ${num} पर 2 लाइनें पूरी हुईं!`
            : `${match.players[myIdx].fullName} ने नंबर ${num} मार्क किया`,
        }),
        updatedAt: now,
      },
    };
  }

  return { error: 'असमर्थित गेम एक्शन।' };
}

function maybeScheduleBotTurn(matchId: string): void {
  const match = matchesStore.find((m) => m.id === matchId);
  if (!match || match.status !== 'playing') return;
  const hasBot = match.players.some((p) => p.accId === BOT_ACC_ID);
  if (!hasBot) return;

  setTimeout(() => {
    const current = matchesStore.find((m) => m.id === matchId);
    if (!current || current.status !== 'playing') return;

    let botResult: { updated?: MultiplayerGameMatch; error?: string } | null = null;
    if (current.gameType === 'tictactoe' && current.currentTurnAccId === BOT_ACC_ID) {
      const state = JSON.parse(current.boardState) as { cells: (string | null)[] };
      const empties = state.cells.map((v, i) => (v === null ? i : -1)).filter((i) => i !== -1);
      if (empties.length > 0) {
        const pick = empties[Math.floor(Math.random() * empties.length)];
        botResult = applyMatchAction(current, BOT_ACC_ID, 'ttt_move', { cellIndex: pick });
      }
    } else if (current.gameType === 'ludo_sprint' && current.currentTurnAccId === BOT_ACC_ID) {
      botResult = applyMatchAction(current, BOT_ACC_ID, 'ludo_roll', {});
    } else if (current.gameType === 'lucky_bingo' && current.currentTurnAccId === BOT_ACC_ID) {
      const state = JSON.parse(current.boardState) as { called: number[] };
      const remaining = Array.from({ length: 25 }, (_, i) => i + 1).filter((n) => !state.called.includes(n));
      if (remaining.length > 0) {
        const pick = remaining[Math.floor(Math.random() * remaining.length)];
        botResult = applyMatchAction(current, BOT_ACC_ID, 'bingo_call', { number: pick });
      }
    } else if (current.gameType === 'number_clash') {
      const state = JSON.parse(current.boardState) as { picks: Record<string, number[]> };
      const botPicks = state.picks[BOT_ACC_ID] || [];
      if (botPicks.length < (current.round || 1) && botPicks.length < 5) {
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
        const guess = Math.random() < 0.7 ? QUIZ_ANSWER_INDICES[qIdx] : Math.floor(Math.random() * 4);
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
    }

    if (botResult?.updated) {
      matchesStore = matchesStore.map((m) => (m.id === matchId ? botResult!.updated! : m));
      schedulePersist();
      broadcastMatches();
      if (botResult.updated.status === 'playing') {
        maybeScheduleBotTurn(matchId);
      }
    }
  }, 550);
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
    const sorted = [...matchesStore]
      .sort((a, b) => Date.parse(b.updatedAt || b.createdAt) - Date.parse(a.updatedAt || a.createdAt))
      .slice(0, 40);
    res.json({ ok: true, matches: sorted });
  });

  router.get('/stream', (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    sseClients.add(res);

    const sorted = [...matchesStore]
      .sort((a, b) => Date.parse(b.updatedAt || b.createdAt) - Date.parse(a.updatedAt || a.createdAt))
      .slice(0, 40);
    res.write(`data: ${JSON.stringify({ type: 'matches', matches: sorted })}\n\n`);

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

  router.post('/create', (req: Request, res: Response) => {
    const gameType = req.body?.gameType as MultiplayerGameType;
    const accId = typeof req.body?.accId === 'string' ? req.body.accId.trim().slice(0, 64) : '';
    const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim().slice(0, 120) : 'Player';
    const level = Number(req.body?.level || 1);
    const avatarUrl = typeof req.body?.avatarUrl === 'string' ? req.body.avatarUrl.slice(0, 100000) : '';

    if (!gameType || !GAME_META[gameType] || !accId) {
      res.status(400).json({ ok: false, error: 'अमान्य गेम प्रकार या खिलाड़ी ID।' });
      return;
    }

    const meta = GAME_META[gameType];
    const matchId = `gm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const now = new Date().toISOString();

    const newMatch: MultiplayerGameMatch = {
      id: matchId,
      gameType,
      title: `${meta.title} #${matchId.slice(-4).toUpperCase()}`,
      hostAccId: accId,
      hostName: fullName,
      status: 'waiting',
      maxPlayers: meta.maxPlayers,
      entryCoins: 0,
      prizeXp: meta.prizeXp,
      prizeCoins: meta.prizeCoins,
      players: [
        {
          accId,
          fullName,
          level: Number.isFinite(level) && level > 0 ? level : 1,
          score: 0,
          position: 0,
          ready: true,
          avatarUrl,
        },
      ],
      currentTurnAccId: accId,
      boardState: buildInitialBoardState(gameType),
      round: 1,
      createdAt: now,
      updatedAt: now,
    };

    matchesStore = [newMatch, ...matchesStore].slice(0, 60);
    schedulePersist();
    broadcastMatches();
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
    if (match.gameType === 'whos_spy' && shouldStart) {
      const parsed = JSON.parse(match.boardState);
      parsed.spySlot = Math.floor(Math.random() * nextPlayers.length);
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
    broadcastMatches();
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
    if (match.gameType === 'whos_spy' && shouldStart) {
      const parsed = JSON.parse(match.boardState);
      parsed.spySlot = Math.floor(Math.random() * nextPlayers.length);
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
    broadcastMatches();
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
    broadcastMatches();
    maybeScheduleBotTurn(matchId);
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
    broadcastMatches();
    if (result.updated.status === 'playing') {
      maybeScheduleBotTurn(matchId);
    }
    res.json({ ok: true, match: result.updated });
  });

  return router;
}
