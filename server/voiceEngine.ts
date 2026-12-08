import express from 'express';
import type { Request, Response } from 'express';
import type http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';
import { createRoomLinkedMatch, type MultiplayerGameType } from './gamesEngine.js';

export type PartyRoomCategory = 'party' | 'music' | 'gaming' | 'study' | 'comedy';

export interface PartySeatState {
  seatIndex: number;
  accId: string | null;
  fullName: string | null;
  avatarUrl?: string | null;
  avatarFrame?: string;
  level?: number;
  isMuted: boolean;
  isSpeaking?: boolean;
  joinedAt?: string;
}

export interface PartyListenerState {
  accId: string;
  fullName: string;
  level: number;
  joinedAt: string;
}

export interface PartyRoomState {
  id: string;
  title: string;
  topic: string;
  category: PartyRoomCategory;
  hostAccId: string;
  hostName: string;
  hostAvatar?: string;
  themeGradient: string;
  wallpaperId?: string;
  cinemaVideoUrl?: string;
  cinemaPlaying?: boolean;
  cinemaSeconds?: number;
  cinemaUpdatedAt?: string;
  roomMode?: 'stage' | 'heart' | 'celebration' | 'cinema';
  seats: PartySeatState[];
  listeners: PartyListenerState[];
  isActive: boolean;
  isLocked?: boolean;
  activeMusicMood?: 'chill' | 'bollywood' | 'lofi' | 'party' | 'none';
  activeGameMatchId?: string | null;
  activeGameType?: MultiplayerGameType | null;
  micRequests?: { accId: string; fullName: string }[];
  totalGiftsCoins: number;
  createdAt: string;
  updatedAt: string;
}

export interface PartyRoomMessageState {
  id: string;
  roomId: string;
  senderAccId: string;
  senderName: string;
  senderLevel: number;
  type: 'chat' | 'gift' | 'system' | 'reaction';
  text: string;
  giftName?: string;
  giftEmoji?: string;
  giftCoins?: number;
  targetAccId?: string;
  timestamp: string;
}

interface DailyVoiceUserRecord {
  dateKey: string;
  seconds: number;
  claimedDate: string | null;
  lastTickMs: number;
}

interface VoiceClientMeta {
  ws: WebSocket;
  accId: string;
  fullName: string;
  roomId: string | null;
  joinedRoomAtMs: number;
}

interface PersistedVoiceState {
  rooms: PartyRoomState[];
  messagesByRoom: Record<string, PartyRoomMessageState[]>;
  dailyVoiceByUser?: Record<string, DailyVoiceUserRecord>;
}

const DAILY_VOICE_GOAL_SECONDS = 30 * 60; // 30 minutes
const DAILY_VOICE_BONUS_COINS = 50;
const DAILY_VOICE_BONUS_XP = 60;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BASE_DIR = path.resolve(__dirname, '..');
const VOICE_STATE_FILE = path.resolve(BASE_DIR, '.acc-voice-state.json');

if (!VOICE_STATE_FILE.startsWith(BASE_DIR + path.sep)) {
  throw new Error('Invalid voice state file path');
}

function loadInitialVoiceState(): PersistedVoiceState {
  try {
    if (fs.existsSync(VOICE_STATE_FILE)) {
      const raw = fs.readFileSync(VOICE_STATE_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<PersistedVoiceState>;
      return {
        rooms: Array.isArray(parsed.rooms) ? parsed.rooms.slice(0, 60) : [],
        messagesByRoom:
          parsed.messagesByRoom && typeof parsed.messagesByRoom === 'object'
            ? parsed.messagesByRoom
            : {},
        dailyVoiceByUser:
          parsed.dailyVoiceByUser && typeof parsed.dailyVoiceByUser === 'object'
            ? parsed.dailyVoiceByUser
            : {},
      };
    }
  } catch {
    // ignore corrupt local state
  }
  return { rooms: [], messagesByRoom: {}, dailyVoiceByUser: {} };
}

const initialVoice = loadInitialVoiceState();
let roomsStore: PartyRoomState[] = initialVoice.rooms;
const messagesStore = new Map<string, PartyRoomMessageState[]>(
  Object.entries(initialVoice.messagesByRoom)
);
const dailyVoiceStore = new Map<string, DailyVoiceUserRecord>(
  Object.entries(initialVoice.dailyVoiceByUser || {})
);

let persistTimer: NodeJS.Timeout | null = null;
let persistInFlight = false;
let persistPending = false;

async function flushVoiceState(): Promise<void> {
  if (persistInFlight) {
    persistPending = true;
    return;
  }
  persistInFlight = true;
  try {
    const messagesObj: Record<string, PartyRoomMessageState[]> = {};
    for (const [rid, list] of messagesStore.entries()) {
      if (roomsStore.some((r) => r.id === rid)) {
        messagesObj[rid] = list.slice(-80);
      }
    }
    const dailyVoiceObj: Record<string, DailyVoiceUserRecord> = {};
    for (const [uid, rec] of dailyVoiceStore.entries()) {
      dailyVoiceObj[uid] = rec;
    }
    const tmp = `${VOICE_STATE_FILE}.tmp`;
    const payload = JSON.stringify({
      rooms: roomsStore.slice(0, 60),
      messagesByRoom: messagesObj,
      dailyVoiceByUser: dailyVoiceObj,
    });
    await fs.promises.writeFile(tmp, payload, { mode: 0o600 });
    await fs.promises.rename(tmp, VOICE_STATE_FILE);
  } catch {
    // ignore read-only containers
  } finally {
    persistInFlight = false;
    if (persistPending) {
      persistPending = false;
      scheduleVoicePersist();
    }
  }
}

function scheduleVoicePersist(): void {
  if (persistTimer) return;
  persistTimer = setTimeout(() => {
    persistTimer = null;
    void flushVoiceState();
  }, 150);
}

const voiceClients = new Map<WebSocket, VoiceClientMeta>();

function getActiveRooms(): PartyRoomState[] {
  return [...roomsStore]
    .filter((r) => r.isActive)
    .sort((a, b) => Date.parse(b.updatedAt || b.createdAt) - Date.parse(a.updatedAt || a.createdAt))
    .slice(0, 50);
}

function getAllRooms(): PartyRoomState[] {
  return [...roomsStore]
    .sort((a, b) => Date.parse(b.updatedAt || b.createdAt) - Date.parse(a.updatedAt || a.createdAt))
    .slice(0, 60);
}

function getRoomMessages(roomId: string): PartyRoomMessageState[] {
  return (messagesStore.get(roomId) || []).slice(-80);
}

function resolveVoiceDateKey(raw?: unknown): string {
  if (typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.trim())) {
    return raw.trim();
  }
  return new Date().toISOString().slice(0, 10);
}

function getDailyVoiceStatus(accIdRaw: string, dateKeyRaw?: unknown) {
  const accId = accIdRaw.trim().toUpperCase().slice(0, 64);
  const dateKey = resolveVoiceDateKey(dateKeyRaw);
  const existing = dailyVoiceStore.get(accId);
  const seconds = existing && existing.dateKey === dateKey ? Math.max(0, existing.seconds) : 0;
  const claimedToday = Boolean(existing && existing.claimedDate === dateKey);
  const progressPct = Math.min(100, Math.round((seconds / DAILY_VOICE_GOAL_SECONDS) * 100));
  return {
    accId,
    dateKey,
    voiceSeconds: seconds,
    goalSeconds: DAILY_VOICE_GOAL_SECONDS,
    goalMinutes: 30,
    progressPct,
    goalMet: seconds >= DAILY_VOICE_GOAL_SECONDS,
    claimedToday,
    bonusCoins: DAILY_VOICE_BONUS_COINS,
    bonusXp: DAILY_VOICE_BONUS_XP,
  };
}

function sendDailyActivityToUser(accIdRaw: string, status: ReturnType<typeof getDailyVoiceStatus>): void {
  const clean = accIdRaw.trim().toUpperCase();
  const raw = JSON.stringify({ type: 'voice:daily-activity', status });
  for (const [ws, meta] of voiceClients.entries()) {
    if (meta.accId.trim().toUpperCase() === clean && ws.readyState === WebSocket.OPEN) {
      try {
        ws.send(raw);
      } catch {
        voiceClients.delete(ws);
      }
    }
  }
}

function accrueVoiceActivity(accIdRaw: string, dateKeyRaw: unknown, requestedDeltaSec?: number) {
  const accId = accIdRaw.trim().toUpperCase().slice(0, 64);
  const dateKey = resolveVoiceDateKey(dateKeyRaw);
  const now = Date.now();
  const existing = dailyVoiceStore.get(accId);
  let baseSeconds = existing && existing.dateKey === dateKey ? existing.seconds : 0;
  const claimedDate = existing ? existing.claimedDate : null;
  const prevTick = existing && existing.dateKey === dateKey && existing.lastTickMs > 0 ? existing.lastTickMs : now - 1000;
  const elapsedWallSec = Math.max(0, Math.min(45, Math.round((now - prevTick) / 1000)));
  const requested = typeof requestedDeltaSec === 'number' && Number.isFinite(requestedDeltaSec)
    ? Math.max(0, Math.min(45, Math.round(requestedDeltaSec)))
    : elapsedWallSec;
  const delta = existing && existing.lastTickMs > 0 ? Math.min(Math.max(1, elapsedWallSec), Math.max(1, requested)) : Math.min(30, Math.max(0, requested));

  baseSeconds = Math.min(86400, baseSeconds + delta);
  dailyVoiceStore.set(accId, {
    dateKey,
    seconds: baseSeconds,
    claimedDate,
    lastTickMs: now,
  });
  scheduleVoicePersist();
  const status = getDailyVoiceStatus(accId, dateKey);
  sendDailyActivityToUser(accId, status);
  return status;
}

function sendJsonSafe(ws: WebSocket, payload: Record<string, unknown>): void {
  if (ws.readyState === WebSocket.OPEN) {
    try {
      ws.send(JSON.stringify(payload));
    } catch {
      voiceClients.delete(ws);
    }
  }
}

function broadcastVoiceAll(payload: Record<string, unknown>): void {
  const raw = JSON.stringify(payload);
  for (const [ws] of voiceClients.entries()) {
    if (ws.readyState === WebSocket.OPEN) {
      try {
        ws.send(raw);
      } catch {
        voiceClients.delete(ws);
      }
    }
  }
}

function broadcastToRoom(roomId: string, payload: Record<string, unknown>, excludeAccId?: string): void {
  const raw = JSON.stringify(payload);
  for (const [ws, meta] of voiceClients.entries()) {
    if (meta.roomId === roomId && (!excludeAccId || meta.accId !== excludeAccId)) {
      if (ws.readyState === WebSocket.OPEN) {
        try {
          ws.send(raw);
        } catch {
          voiceClients.delete(ws);
        }
      }
    }
  }
}

function broadcastRoomsSync(updatedRoom?: PartyRoomState): void {
  if (updatedRoom) {
    broadcastVoiceAll({
      type: 'room:update',
      room: updatedRoom,
      onlineCount: Math.max(1, voiceClients.size),
    });
  }
  broadcastVoiceAll({
    type: 'rooms:sync',
    rooms: getActiveRooms(),
    onlineCount: Math.max(1, voiceClients.size),
  });
}

function appendRoomMessage(roomId: string, msg: PartyRoomMessageState): void {
  const cur = messagesStore.get(roomId) || [];
  if (cur.some((m) => m.id === msg.id)) return;
  const next = [...cur.slice(-79), msg];
  messagesStore.set(roomId, next);
  scheduleVoicePersist();
  broadcastToRoom(roomId, { type: 'room:message', roomId, message: msg });
}

function addListenerToRoom(
  room: PartyRoomState,
  accId: string,
  fullName: string,
  level: number
): { updated: PartyRoomState; addedNew: boolean } {
  const existing = room.listeners.some((l) => l.accId === accId);
  const nextListeners = existing
    ? room.listeners.map((l) => (l.accId === accId ? { ...l, fullName, level } : l))
    : [
        ...room.listeners.slice(-98),
        { accId, fullName, level: Math.max(1, level || 1), joinedAt: new Date().toISOString() },
      ];
  return {
    addedNew: !existing,
    updated: {
      ...room,
      listeners: nextListeners,
      updatedAt: new Date().toISOString(),
    },
  };
}

function removeParticipantFromRoom(room: PartyRoomState, accId: string): PartyRoomState {
  const nextSeats = room.seats.map((s) =>
    s.accId === accId
      ? { seatIndex: s.seatIndex, accId: null, fullName: null, avatarUrl: null, isMuted: true, isSpeaking: false }
      : s
  );
  const nextListeners = room.listeners.filter((l) => l.accId !== accId);
  const nextRequests = (room.micRequests || []).filter((r) => r.accId !== accId);
  return {
    ...room,
    seats: nextSeats,
    listeners: nextListeners,
    micRequests: nextRequests,
    updatedAt: new Date().toISOString(),
  };
}

function makeEmptySeats(host?: {
  accId: string;
  fullName: string;
  avatarUrl?: string;
  avatarFrame?: string;
  level?: number;
}): PartySeatState[] {
  return Array.from({ length: 8 }, (_, idx) =>
    idx === 0 && host
      ? {
          seatIndex: 0,
          accId: host.accId,
          fullName: host.fullName,
          avatarUrl: host.avatarUrl || null,
          avatarFrame: host.avatarFrame || 'acc_medallion',
          level: Math.max(1, host.level || 1),
          isMuted: true,
          isSpeaking: false,
          joinedAt: new Date().toISOString(),
        }
      : {
          seatIndex: idx,
          accId: null,
          fullName: null,
          avatarUrl: null,
          isMuted: true,
          isSpeaking: false,
        }
  );
}

export function attachVoiceWebSocket(httpServer: http.Server): WebSocketServer {
  const wss = new WebSocketServer({ noServer: true });

  httpServer.on('upgrade', (req, socket, head) => {
    const reqUrl = req.url || '';
    if (!reqUrl.startsWith('/ws/voice')) {
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req);
    });
  });

  wss.on('connection', (ws) => {
    const clientMeta: VoiceClientMeta = { ws, accId: '', fullName: '', roomId: null, joinedRoomAtMs: 0 };
    voiceClients.set(ws, clientMeta);

    sendJsonSafe(ws, {
      type: 'rooms:sync',
      rooms: getActiveRooms(),
      onlineCount: Math.max(1, voiceClients.size),
    });
    broadcastVoiceAll({ type: 'voice:presence', onlineCount: Math.max(1, voiceClients.size) });

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as {
          type?: string;
          accId?: string;
          fullName?: string;
          level?: number;
          roomId?: string;
          dateKey?: string;
          deltaSeconds?: number;
          toAccId?: string;
          fromAccId?: string;
          signalType?: 'offer' | 'answer' | 'ice' | 'peer-ready';
          payload?: string;
          isSpeaking?: boolean;
          text?: string;
          msgType?: 'chat' | 'reaction';
        };

        if (msg.type === 'ping') {
          sendJsonSafe(ws, { type: 'pong', ts: Date.now() });
          if (clientMeta.roomId && clientMeta.accId) {
            const elapsed = clientMeta.joinedRoomAtMs > 0 ? Math.round((Date.now() - clientMeta.joinedRoomAtMs) / 1000) : 15;
            clientMeta.joinedRoomAtMs = Date.now();
            if (elapsed > 0) {
              accrueVoiceActivity(clientMeta.accId, msg.dateKey, Math.min(35, elapsed));
            }
          }
          return;
        }

        if (msg.type === 'voice:hello') {
          clientMeta.accId = typeof msg.accId === 'string' ? msg.accId.trim().slice(0, 64) : '';
          clientMeta.fullName = typeof msg.fullName === 'string' ? msg.fullName.trim().slice(0, 120) : 'Player';
          if (msg.roomId) {
            clientMeta.roomId = msg.roomId;
            clientMeta.joinedRoomAtMs = Date.now();
            sendJsonSafe(ws, { type: 'room:messages', roomId: msg.roomId, messages: getRoomMessages(msg.roomId) });
          }
          return;
        }

        if (msg.type === 'voice:join-room' && msg.roomId) {
          clientMeta.roomId = msg.roomId;
          clientMeta.joinedRoomAtMs = Date.now();
          if (msg.accId) clientMeta.accId = msg.accId.trim().slice(0, 64);
          if (msg.fullName) clientMeta.fullName = msg.fullName.trim().slice(0, 120);
          sendJsonSafe(ws, {
            type: 'room:messages',
            roomId: msg.roomId,
            messages: getRoomMessages(msg.roomId),
          });
          if (clientMeta.accId) {
            sendJsonSafe(ws, {
              type: 'voice:daily-activity',
              status: getDailyVoiceStatus(clientMeta.accId, msg.dateKey),
            });
            // Notify others in room that a peer WebSocket is ready for WebRTC audio!
            broadcastToRoom(
              msg.roomId,
              {
                type: 'voice:signal',
                signal: {
                  id: `vsig_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                  roomId: msg.roomId,
                  fromAccId: clientMeta.accId,
                  toAccId: '*',
                  type: 'peer-ready',
                  payload: '',
                  createdAt: new Date().toISOString(),
                },
              },
              clientMeta.accId
            );
          }
          return;
        }

        if (msg.type === 'voice:heartbeat' && clientMeta.accId && (msg.roomId || clientMeta.roomId)) {
          const delta = typeof msg.deltaSeconds === 'number' ? msg.deltaSeconds : 15;
          clientMeta.joinedRoomAtMs = Date.now();
          accrueVoiceActivity(clientMeta.accId, msg.dateKey, delta);
          return;
        }

        if (msg.type === 'voice:leave-room') {
          if (clientMeta.roomId && clientMeta.accId && clientMeta.joinedRoomAtMs > 0) {
            const elapsed = Math.round((Date.now() - clientMeta.joinedRoomAtMs) / 1000);
            if (elapsed >= 1) {
              accrueVoiceActivity(clientMeta.accId, msg.dateKey, Math.min(35, elapsed));
            }
          }
          clientMeta.roomId = null;
          clientMeta.joinedRoomAtMs = 0;
          return;
        }

        if (msg.type === 'voice:signal' && msg.roomId && msg.fromAccId && msg.signalType) {
          const sigObj = {
            id: `vsig_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            roomId: msg.roomId,
            fromAccId: msg.fromAccId,
            toAccId: msg.toAccId || '*',
            type: msg.signalType,
            payload: typeof msg.payload === 'string' ? msg.payload.slice(0, 24000) : '',
            createdAt: new Date().toISOString(),
          };
          for (const [peerWs, peerMeta] of voiceClients.entries()) {
            if (peerMeta.roomId !== msg.roomId || peerMeta.accId === msg.fromAccId) continue;
            if (sigObj.toAccId === '*' || peerMeta.accId === sigObj.toAccId) {
              sendJsonSafe(peerWs, { type: 'voice:signal', signal: sigObj });
            }
          }
          return;
        }

        if (msg.type === 'voice:speaking' && msg.roomId && msg.accId) {
          broadcastToRoom(
            msg.roomId,
            {
              type: 'voice:speaking',
              roomId: msg.roomId,
              accId: msg.accId,
              isSpeaking: Boolean(msg.isSpeaking),
            },
            msg.accId
          );
          return;
        }

        if (msg.type === 'voice:chat' && msg.roomId && msg.accId && msg.text) {
          const text = msg.text.trim().slice(0, 500);
          if (!text) return;
          const chatMsg: PartyRoomMessageState = {
            id: `pmsg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            roomId: msg.roomId,
            senderAccId: msg.accId.slice(0, 64),
            senderName: (msg.fullName || clientMeta.fullName || 'Member').slice(0, 120),
            senderLevel: Math.max(1, Number(msg.level || 1)),
            type: msg.msgType === 'reaction' ? 'reaction' : 'chat',
            text,
            timestamp: new Date().toISOString(),
          };
          appendRoomMessage(msg.roomId, chatMsg);
        }
      } catch {
        // ignore invalid ws payload
      }
    });

    ws.on('close', () => {
      voiceClients.delete(ws);
      broadcastVoiceAll({ type: 'voice:presence', onlineCount: Math.max(1, voiceClients.size) });
    });
    ws.on('error', () => {
      voiceClients.delete(ws);
    });
  });

  return wss;
}

export function createVoiceRouter(): express.Router {
  const router = express.Router();

  // Cleanup rooms inactive for > 12h with empty seats & listeners
  setInterval(() => {
    const cutoff = Date.now() - 12 * 3600 * 1000;
    let changed = false;
    roomsStore = roomsStore.map((r) => {
      const ts = Date.parse(r.updatedAt || r.createdAt || '');
      const occupied = r.seats.filter((s) => Boolean(s.accId)).length;
      if (r.isActive && Number.isFinite(ts) && ts < cutoff && occupied === 0 && r.listeners.length === 0) {
        changed = true;
        return { ...r, isActive: false };
      }
      return r;
    });
    if (changed) {
      scheduleVoicePersist();
      broadcastRoomsSync();
    }
  }, 15 * 60 * 1000).unref?.();

  router.get('/rooms', (req: Request, res: Response) => {
    const includeInactive = req.query.all === '1';
    res.json({
      ok: true,
      rooms: includeInactive ? getAllRooms() : getActiveRooms(),
      onlineCount: Math.max(1, voiceClients.size),
    });
  });

  router.get('/rooms/:id/messages', (req: Request, res: Response) => {
    const roomId = String(req.params.id || '').trim();
    res.json({ ok: true, messages: getRoomMessages(roomId) });
  });

  router.post('/quick-join', (req: Request, res: Response) => {
    const accId = typeof req.body?.accId === 'string' ? req.body.accId.trim().slice(0, 64) : '';
    const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim().slice(0, 120) : 'Player';
    const level = Math.max(1, Number(req.body?.level || 1));
    const avatarUrl = typeof req.body?.avatarUrl === 'string' ? req.body.avatarUrl.slice(0, 120000) : '';
    const avatarFrame = typeof req.body?.avatarFrame === 'string' ? req.body.avatarFrame.slice(0, 64) : 'acc_medallion';
    const category = (req.body?.category as PartyRoomCategory) || 'party';
    const preferredTitle = typeof req.body?.preferredTitle === 'string' ? req.body.preferredTitle.trim().slice(0, 90) : '';

    if (!accId) {
      res.status(400).json({ ok: false, error: 'अमान्य खिलाड़ी ID।' });
      return;
    }

    const active = getActiveRooms();
    let target =
      (preferredTitle
        ? active.find((r) => r.title.toLowerCase().includes(preferredTitle.toLowerCase()) || r.category === category)
        : undefined) ||
      active.find((r) => r.category === category) ||
      active[0];

    if (target) {
      const { updated, addedNew } = addListenerToRoom(target, accId, fullName, level);
      roomsStore = roomsStore.map((r) => (r.id === updated.id ? updated : r));
      scheduleVoicePersist();
      broadcastRoomsSync(updated);
      if (addedNew) {
        appendRoomMessage(updated.id, {
          id: `pmsg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          roomId: updated.id,
          senderAccId: accId,
          senderName: fullName,
          senderLevel: level,
          type: 'system',
          text: `${fullName} रूम में शामिल हुए`,
          timestamp: new Date().toISOString(),
        });
      }
      res.json({ ok: true, room: updated, createdNew: false, messages: getRoomMessages(updated.id) });
      return;
    }

    // Create a brand new live Voice Room immediately
    const roomId = `room_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const now = new Date().toISOString();
    const wpMap: Record<PartyRoomCategory, { wallpaperId: string; themeGradient: string }> = {
      party: { wallpaperId: 'castle_night', themeGradient: 'from-slate-950 via-indigo-950 to-violet-950' },
      music: { wallpaperId: 'neon_heart', themeGradient: 'from-violet-950 via-purple-900 to-fuchsia-950' },
      gaming: { wallpaperId: 'sky_palace', themeGradient: 'from-sky-900 via-blue-900 to-indigo-950' },
      study: { wallpaperId: 'moon_ocean', themeGradient: 'from-slate-950 via-sky-950 to-blue-950' },
      comedy: { wallpaperId: 'sunset_club', themeGradient: 'from-stone-950 via-amber-950 to-rose-950' },
    };
    const wp = wpMap[category] || wpMap.party;

    const newRoom: PartyRoomState = {
      id: roomId,
      title: preferredTitle || `${fullName} का लाइव वॉइस रूम`,
      topic: 'दोस्ती, लाइव वॉइस चैट, म्यूज़िक & मल्टीप्लेयर गेम्स',
      category,
      hostAccId: accId,
      hostName: fullName,
      hostAvatar: avatarUrl,
      themeGradient: wp.themeGradient,
      wallpaperId: wp.wallpaperId,
      roomMode: 'stage',
      seats: makeEmptySeats({ accId, fullName, avatarUrl, avatarFrame, level }),
      listeners: [{ accId, fullName, level, joinedAt: now }],
      isActive: true,
      isLocked: false,
      activeMusicMood: 'none',
      activeGameMatchId: null,
      activeGameType: null,
      micRequests: [],
      totalGiftsCoins: 0,
      createdAt: now,
      updatedAt: now,
    };

    roomsStore = [newRoom, ...roomsStore].slice(0, 60);
    scheduleVoicePersist();
    appendRoomMessage(roomId, {
      id: `pmsg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      roomId,
      senderAccId: accId,
      senderName: fullName,
      senderLevel: level,
      type: 'system',
      text: `${fullName} ने लाइव वॉइस रूम शुरू किया! माइक ऑन करें और दोस्तों संग खेलें।`,
      timestamp: now,
    });
    broadcastRoomsSync(newRoom);
    res.json({ ok: true, room: newRoom, createdNew: true, messages: getRoomMessages(roomId) });
  });

  router.post('/rooms', (req: Request, res: Response) => {
    const accId = typeof req.body?.accId === 'string' ? req.body.accId.trim().slice(0, 64) : '';
    const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim().slice(0, 120) : 'Player';
    const level = Math.max(1, Number(req.body?.level || 1));
    const avatarUrl = typeof req.body?.avatarUrl === 'string' ? req.body.avatarUrl.slice(0, 120000) : '';
    const avatarFrame = typeof req.body?.avatarFrame === 'string' ? req.body.avatarFrame.slice(0, 64) : 'acc_medallion';
    const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 100) : '';

    if (!accId || !title) {
      res.status(400).json({ ok: false, error: 'रूम का नाम और खिलाड़ी ID आवश्यक है।' });
      return;
    }

    const roomId = `room_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const now = new Date().toISOString();
    const room: PartyRoomState = {
      id: roomId,
      title,
      topic:
        typeof req.body?.topic === 'string' && req.body.topic.trim()
          ? req.body.topic.trim().slice(0, 200)
          : 'दोस्ती, गेमिंग, म्यूज़िक और लाइव वॉइस पार्टी',
      category: (req.body?.category as PartyRoomCategory) || 'party',
      hostAccId: accId,
      hostName: fullName,
      hostAvatar: avatarUrl,
      themeGradient: typeof req.body?.themeGradient === 'string' ? req.body.themeGradient.slice(0, 100) : 'from-slate-950 via-indigo-950 to-violet-950',
      wallpaperId: typeof req.body?.wallpaperId === 'string' ? req.body.wallpaperId.slice(0, 64) : 'castle_night',
      roomMode: (req.body?.roomMode as PartyRoomState['roomMode']) || 'stage',
      cinemaVideoUrl: '',
      seats: makeEmptySeats({ accId, fullName, avatarUrl, avatarFrame, level }),
      listeners: [{ accId, fullName, level, joinedAt: now }],
      isActive: true,
      isLocked: false,
      activeMusicMood: 'none',
      activeGameMatchId: null,
      activeGameType: null,
      micRequests: [],
      totalGiftsCoins: 0,
      createdAt: now,
      updatedAt: now,
    };

    roomsStore = [room, ...roomsStore].slice(0, 60);
    scheduleVoicePersist();
    appendRoomMessage(roomId, {
      id: `pmsg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      roomId,
      senderAccId: accId,
      senderName: fullName,
      senderLevel: level,
      type: 'system',
      text: `${fullName} ने नया लाइव वॉइस रूम "${title}" शुरू किया! (+30 XP)`,
      timestamp: now,
    });
    broadcastRoomsSync(room);
    res.json({ ok: true, room, messages: getRoomMessages(roomId) });
  });

  router.post('/rooms/:id/join', (req: Request, res: Response) => {
    const roomId = String(req.params.id || '').trim();
    const accId = typeof req.body?.accId === 'string' ? req.body.accId.trim().slice(0, 64) : '';
    const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim().slice(0, 120) : 'Player';
    const level = Math.max(1, Number(req.body?.level || 1));

    const room = roomsStore.find((r) => r.id === roomId && r.isActive);
    if (!room) {
      res.status(404).json({ ok: false, error: 'वॉइस रूम नहीं मिला या बंद हो चुका है।' });
      return;
    }
    if (!accId) {
      res.json({ ok: true, room, messages: getRoomMessages(roomId) });
      return;
    }

    const { updated, addedNew } = addListenerToRoom(room, accId, fullName, level);
    roomsStore = roomsStore.map((r) => (r.id === roomId ? updated : r));
    scheduleVoicePersist();
    broadcastRoomsSync(updated);

    if (addedNew) {
      appendRoomMessage(roomId, {
        id: `pmsg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        roomId,
        senderAccId: accId,
        senderName: fullName,
        senderLevel: level,
        type: 'system',
        text: `${fullName} रूम में शामिल हुए`,
        timestamp: new Date().toISOString(),
      });
    }
    res.json({ ok: true, room: updated, messages: getRoomMessages(roomId) });
  });

  router.post('/rooms/:id/leave', (req: Request, res: Response) => {
    const roomId = String(req.params.id || '').trim();
    const accId = typeof req.body?.accId === 'string' ? req.body.accId.trim().slice(0, 64) : '';
    const room = roomsStore.find((r) => r.id === roomId);
    if (!room) {
      res.json({ ok: true });
      return;
    }
    const updated = removeParticipantFromRoom(room, accId);
    roomsStore = roomsStore.map((r) => (r.id === roomId ? updated : r));
    scheduleVoicePersist();
    broadcastRoomsSync(updated);
    res.json({ ok: true, room: updated });
  });

  router.post('/rooms/:id/seat', (req: Request, res: Response) => {
    const roomId = String(req.params.id || '').trim();
    const accId = typeof req.body?.accId === 'string' ? req.body.accId.trim().slice(0, 64) : '';
    const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim().slice(0, 120) : 'Player';
    const level = Math.max(1, Number(req.body?.level || 1));
    const avatarUrl = typeof req.body?.avatarUrl === 'string' ? req.body.avatarUrl.slice(0, 120000) : null;
    const avatarFrame = typeof req.body?.avatarFrame === 'string' ? req.body.avatarFrame.slice(0, 64) : 'acc_medallion';
    const action = typeof req.body?.action === 'string' ? req.body.action : 'take';
    const seatIndex = Number(req.body?.seatIndex);
    const targetAccId = typeof req.body?.targetAccId === 'string' ? req.body.targetAccId.trim().slice(0, 64) : '';
    const isMuted = Boolean(req.body?.isMuted);

    const room = roomsStore.find((r) => r.id === roomId && r.isActive);
    if (!room || !accId) {
      res.status(404).json({ ok: false, error: 'रूम उपलब्ध नहीं है।' });
      return;
    }

    let nextSeats = [...room.seats];
    let nextRequests = [...(room.micRequests || [])];

    if (action === 'request_mic') {
      if (!nextRequests.some((r) => r.accId === accId)) {
        nextRequests.push({ accId, fullName });
      }
      const updated: PartyRoomState = { ...room, micRequests: nextRequests, updatedAt: new Date().toISOString() };
      roomsStore = roomsStore.map((r) => (r.id === roomId ? updated : r));
      scheduleVoicePersist();
      broadcastRoomsSync(updated);
      res.json({ ok: true, room: updated });
      return;
    }

    if (action === 'mute') {
      const targetId = targetAccId && room.hostAccId === accId ? targetAccId : accId;
      nextSeats = nextSeats.map((s) =>
        s.accId === targetId ? { ...s, isMuted, isSpeaking: isMuted ? false : s.isSpeaking } : s
      );
    } else if (action === 'leave' || action === 'kick') {
      const removeId = action === 'kick' && room.hostAccId === accId && targetAccId ? targetAccId : accId;
      nextSeats = nextSeats.map((s) =>
        s.accId === removeId
          ? { seatIndex: s.seatIndex, accId: null, fullName: null, avatarUrl: null, isMuted: true, isSpeaking: false }
          : s
      );
    } else if (action === 'take') {
      if (room.isLocked && room.hostAccId !== accId) {
        res.status(403).json({ ok: false, error: 'होस्ट ने माइक सीट्स लॉक की हुई हैं। नीचे "माइक रिक्वेस्ट" भेजें।' });
        return;
      }
      const targetSlot =
        Number.isInteger(seatIndex) && seatIndex >= 0 && seatIndex < 8
          ? seatIndex
          : nextSeats.find((s) => !s.accId)?.seatIndex ?? -1;
      if (targetSlot < 0) {
        res.status(400).json({ ok: false, error: 'सभी 8 माइक सीटें भरी हुई हैं।' });
        return;
      }
      const occupant = nextSeats[targetSlot];
      if (occupant.accId && occupant.accId !== accId) {
        res.status(409).json({ ok: false, error: 'यह सीट पहले से भरी हुई है।' });
        return;
      }
      const joinSeatAccId = targetAccId && room.hostAccId === accId ? targetAccId : accId;
      const reqUser = nextRequests.find((r) => r.accId === joinSeatAccId);
      const joinName = targetAccId && room.hostAccId === accId ? reqUser?.fullName || 'Member' : fullName;

      nextSeats = nextSeats.map((s) => {
        if (s.accId === joinSeatAccId) {
          return { seatIndex: s.seatIndex, accId: null, fullName: null, avatarUrl: null, isMuted: true, isSpeaking: false };
        }
        if (s.seatIndex === targetSlot) {
          return {
            seatIndex: s.seatIndex,
            accId: joinSeatAccId,
            fullName: joinName,
            avatarUrl,
            avatarFrame,
            level,
            isMuted,
            isSpeaking: false,
            joinedAt: new Date().toISOString(),
          };
        }
        return s;
      });
      nextRequests = nextRequests.filter((r) => r.accId !== joinSeatAccId);
    }

    const updated: PartyRoomState = {
      ...room,
      seats: nextSeats,
      micRequests: nextRequests,
      updatedAt: new Date().toISOString(),
    };
    roomsStore = roomsStore.map((r) => (r.id === roomId ? updated : r));
    scheduleVoicePersist();
    broadcastRoomsSync(updated);
    res.json({ ok: true, room: updated });
  });

  router.post('/rooms/:id/settings', (req: Request, res: Response) => {
    const roomId = String(req.params.id || '').trim();
    const accId = typeof req.body?.accId === 'string' ? req.body.accId.trim().slice(0, 64) : '';
    const isAdminOverride = Boolean(req.body?.adminOverride);
    const room = roomsStore.find((r) => r.id === roomId);
    if (!room) {
      res.status(404).json({ ok: false, error: 'रूम नहीं मिला।' });
      return;
    }
    if (!isAdminOverride && room.hostAccId !== accId) {
      res.status(403).json({ ok: false, error: 'केवल रूम होस्ट सेटिंग्स बदल सकते हैं।' });
      return;
    }

    const patch = (req.body?.patch && typeof req.body.patch === 'object' ? req.body.patch : req.body) as Partial<PartyRoomState>;
    const updated: PartyRoomState = {
      ...room,
      wallpaperId: typeof patch.wallpaperId === 'string' ? patch.wallpaperId.slice(0, 64) : room.wallpaperId,
      themeGradient: typeof patch.themeGradient === 'string' ? patch.themeGradient.slice(0, 120) : room.themeGradient,
      roomMode: patch.roomMode || room.roomMode,
      activeMusicMood: patch.activeMusicMood || room.activeMusicMood,
      cinemaVideoUrl: typeof patch.cinemaVideoUrl === 'string' ? patch.cinemaVideoUrl.slice(0, 480) : room.cinemaVideoUrl,
      cinemaPlaying: typeof patch.cinemaPlaying === 'boolean' ? patch.cinemaPlaying : room.cinemaPlaying,
      cinemaSeconds: typeof patch.cinemaSeconds === 'number' ? Math.max(0, Math.min(86400, Math.round(patch.cinemaSeconds))) : room.cinemaSeconds,
      cinemaUpdatedAt: typeof patch.cinemaUpdatedAt === 'string' ? patch.cinemaUpdatedAt : room.cinemaUpdatedAt,
      isLocked: typeof patch.isLocked === 'boolean' ? patch.isLocked : room.isLocked,
      isActive: typeof patch.isActive === 'boolean' ? patch.isActive : room.isActive,
      updatedAt: new Date().toISOString(),
    };

    roomsStore = roomsStore.map((r) => (r.id === roomId ? updated : r));
    scheduleVoicePersist();
    broadcastRoomsSync(updated);
    res.json({ ok: true, room: updated });
  });

  router.post('/rooms/:id/message', (req: Request, res: Response) => {
    const roomId = String(req.params.id || '').trim();
    const room = roomsStore.find((r) => r.id === roomId);
    if (!room) {
      res.status(404).json({ ok: false, error: 'रूम नहीं मिला।' });
      return;
    }
    const accId = typeof req.body?.accId === 'string' ? req.body.accId.trim().slice(0, 64) : '';
    const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim().slice(0, 120) : 'Member';
    const level = Math.max(1, Number(req.body?.level || 1));
    const text = typeof req.body?.text === 'string' ? req.body.text.trim().slice(0, 500) : '';
    const msgType = req.body?.type === 'reaction' ? 'reaction' : req.body?.type === 'system' ? 'system' : 'chat';

    if (!accId || !text) {
      res.status(400).json({ ok: false, error: 'अमान्य संदेश।' });
      return;
    }

    const msg: PartyRoomMessageState = {
      id: `pmsg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      roomId,
      senderAccId: accId,
      senderName: fullName,
      senderLevel: level,
      type: msgType,
      text,
      timestamp: new Date().toISOString(),
    };
    appendRoomMessage(roomId, msg);
    res.json({ ok: true, message: msg });
  });

  router.post('/rooms/:id/gift', (req: Request, res: Response) => {
    const roomId = String(req.params.id || '').trim();
    const room = roomsStore.find((r) => r.id === roomId && r.isActive);
    if (!room) {
      res.status(404).json({ ok: false, error: 'रूम नहीं मिला।' });
      return;
    }
    const accId = typeof req.body?.accId === 'string' ? req.body.accId.trim().slice(0, 64) : '';
    const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim().slice(0, 120) : 'Member';
    const level = Math.max(1, Number(req.body?.level || 1));
    const giftName = typeof req.body?.giftName === 'string' ? req.body.giftName.slice(0, 60) : 'Gift';
    const giftEmoji = typeof req.body?.giftEmoji === 'string' ? req.body.giftEmoji.slice(0, 16) : '🎁';
    const giftCoins = Math.max(1, Number(req.body?.giftCoins || 10));
    const targetAccId = typeof req.body?.targetAccId === 'string' ? req.body.targetAccId.slice(0, 64) : room.hostAccId;
    const targetName = typeof req.body?.targetName === 'string' ? req.body.targetName.slice(0, 120) : room.hostName;

    const updated: PartyRoomState = {
      ...room,
      totalGiftsCoins: (room.totalGiftsCoins || 0) + giftCoins,
      updatedAt: new Date().toISOString(),
    };
    roomsStore = roomsStore.map((r) => (r.id === roomId ? updated : r));
    scheduleVoicePersist();
    broadcastRoomsSync(updated);

    appendRoomMessage(roomId, {
      id: `pmsg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      roomId,
      senderAccId: accId,
      senderName: fullName,
      senderLevel: level,
      type: 'gift',
      text: `${fullName} ने ${targetName} को ${giftEmoji} ${giftName} गिफ्ट भेजा!`,
      giftName,
      giftEmoji,
      giftCoins,
      targetAccId,
      timestamp: new Date().toISOString(),
    });
    res.json({ ok: true, room: updated });
  });

  // Launch or clear a live Multiplayer Match linked directly to this Voice Room!
  router.post('/rooms/:id/game', (req: Request, res: Response) => {
    const roomId = String(req.params.id || '').trim();
    const room = roomsStore.find((r) => r.id === roomId && r.isActive);
    if (!room) {
      res.status(404).json({ ok: false, error: 'रूम नहीं मिला।' });
      return;
    }
    const accId = typeof req.body?.accId === 'string' ? req.body.accId.trim().slice(0, 64) : '';
    const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim().slice(0, 120) : 'Player';
    const level = Math.max(1, Number(req.body?.level || 1));
    const avatarUrl = typeof req.body?.avatarUrl === 'string' ? req.body.avatarUrl.slice(0, 120000) : '';
    const gameType = req.body?.gameType as MultiplayerGameType | null;
    const withBot = Boolean(req.body?.withBot);

    if (!gameType) {
      const updated: PartyRoomState = {
        ...room,
        activeGameMatchId: null,
        activeGameType: null,
        updatedAt: new Date().toISOString(),
      };
      roomsStore = roomsStore.map((r) => (r.id === roomId ? updated : r));
      scheduleVoicePersist();
      broadcastRoomsSync(updated);
      res.json({ ok: true, room: updated });
      return;
    }

    const match = createRoomLinkedMatch({
      gameType,
      accId,
      fullName,
      level,
      avatarUrl,
      withBot,
    });
    if (!match) {
      res.status(400).json({ ok: false, error: 'अमान्य गेम प्रकार।' });
      return;
    }

    const updated: PartyRoomState = {
      ...room,
      activeGameMatchId: match.id,
      activeGameType: match.gameType,
      updatedAt: new Date().toISOString(),
    };
    roomsStore = roomsStore.map((r) => (r.id === roomId ? updated : r));
    scheduleVoicePersist();
    broadcastRoomsSync(updated);
    appendRoomMessage(roomId, {
      id: `pmsg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      roomId,
      senderAccId: accId,
      senderName: fullName,
      senderLevel: level,
      type: 'system',
      text: `🎮 ${fullName} ने रूम में लाइव "${match.title}" गेम शुरू किया! "जॉइन करें" दबाकर साथ खेलें।`,
      timestamp: new Date().toISOString(),
    });
    res.json({ ok: true, room: updated, match });
  });

  // Daily Voice Activity (30-min Goal -> Extra Bonus Coins)
  router.get('/daily-activity', (req: Request, res: Response) => {
    const accId = typeof req.query?.accId === 'string' ? req.query.accId.trim().slice(0, 64) : '';
    if (!accId || accId.length < 3) {
      res.status(400).json({ ok: false, error: 'अमान्य ACC ID।' });
      return;
    }
    const status = getDailyVoiceStatus(accId, req.query?.dateKey);
    res.json({ ok: true, ...status });
  });

  router.post('/daily-activity/heartbeat', (req: Request, res: Response) => {
    const accId = typeof req.body?.accId === 'string' ? req.body.accId.trim().slice(0, 64) : '';
    if (!accId || accId.length < 3) {
      res.status(400).json({ ok: false, error: 'अमान्य ACC ID।' });
      return;
    }
    const roomId = typeof req.body?.roomId === 'string' ? req.body.roomId.trim() : '';
    const roomActive = !roomId || roomsStore.some((r) => r.id === roomId && r.isActive);
    if (!roomActive) {
      const status = getDailyVoiceStatus(accId, req.body?.dateKey);
      res.json({ ok: true, ...status });
      return;
    }
    const deltaSeconds = typeof req.body?.deltaSeconds === 'number' ? req.body.deltaSeconds : 15;
    const status = accrueVoiceActivity(accId, req.body?.dateKey, deltaSeconds);
    res.json({ ok: true, ...status });
  });

  router.post('/daily-activity/claim', async (req: Request, res: Response) => {
    const accIdRaw = typeof req.body?.accId === 'string' ? req.body.accId.trim().slice(0, 64) : '';
    if (!accIdRaw || accIdRaw.length < 3) {
      res.status(400).json({ ok: false, approved: false, error: 'अमान्य ACC ID।' });
      return;
    }
    const accId = accIdRaw.toUpperCase();
    const dateKey = resolveVoiceDateKey(req.body?.dateKey);
    const status = getDailyVoiceStatus(accId, dateKey);

    if (status.claimedToday) {
      res.status(409).json({
        ok: false,
        approved: false,
        alreadyClaimed: true,
        error: 'आज का Daily Voice Activity रिवॉर्ड पहले ही Claim हो चुका है!',
        status,
      });
      return;
    }
    if (!status.goalMet) {
      const remainingMin = Math.max(1, Math.ceil((status.goalSeconds - status.voiceSeconds) / 60));
      res.status(400).json({
        ok: false,
        approved: false,
        error: `30 मिनट का लक्ष्य पूरा करने में अभी लगभग ${remainingMin} मिनट शेष हैं।`,
        status,
      });
      return;
    }

    const existing = dailyVoiceStore.get(accId) || {
      dateKey,
      seconds: status.voiceSeconds,
      claimedDate: null,
      lastTickMs: Date.now(),
    };
    dailyVoiceStore.set(accId, {
      ...existing,
      dateKey,
      claimedDate: dateKey,
      lastTickMs: Date.now(),
    });
    await flushVoiceState();
    const updatedStatus = getDailyVoiceStatus(accId, dateKey);
    sendDailyActivityToUser(accId, updatedStatus);

    res.json({
      ok: true,
      approved: true,
      alreadyClaimed: false,
      coinsAwarded: DAILY_VOICE_BONUS_COINS,
      xpAwarded: DAILY_VOICE_BONUS_XP,
      status: updatedStatus,
    });
  });

  return router;
}
