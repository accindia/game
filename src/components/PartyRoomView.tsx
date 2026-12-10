import React, { useState, useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import {
  Mic,
  MicOff,
  Radio,
  Users,
  Plus,
  Send,
  Gift,
  Music,
  Volume2,
  VolumeX,
  LogOut,
  Crown,
  Sparkles,
  Headphones,
  Lock,
  Unlock,
  AlertCircle,
  Palette,
  Youtube,
  Heart,
  Star,
  Tv,
  X,
  Play,
  Pause,
  RotateCcw,
  RefreshCw,
  Wifi,
  Zap,
  Hand,
  UserMinus,
  Copy,
} from 'lucide-react';
import {
  DailyVoiceActivityStatus,
  Member,
  MultiplayerGameType,
  PartyRoom,
  PartyRoomCategory,
  PartyRoomMessage,
  PartySeat,
  PlayerProfile,
  VoiceSignal,
} from '../types';
import { ClubService, getLocalDateKey, PARTY_GIFTS } from '../services/clubService';
import { StorageService } from '../services/storage';
import { AvatarWith3DFrame } from './AvatarWith3DFrame';
import { VoiceRoomLiveGameDock } from './VoiceRoomLiveGameDock';
import { SoundFX, startAmbientMusic, stopAmbientMusic } from '../utils/soundFx';
import { showToast } from '../utils/appFeedback';
import { apiUrl, wsUrl, isJsonResponse, probeBackendHealth } from '../utils/apiBase';
import { createMatchFirestore } from '../utils/firestoreGamesEngine';
import castleNightBg from '../assets/images/weplay_castle_night_1796290467262.jpg';
import neonHeartBg from '../assets/images/weplay_neon_heart_1796290467631.jpg';
import skyPalaceBg from '../assets/images/weplay_sky_palace_1796290466855.jpg';
import moonOceanBg from '../assets/images/weplay_moon_ocean_1796290467218.jpg';

interface PartyRoomViewProps {
  currentUser: Member | null;
  playerProfile: PlayerProfile | null;
  initialChannel?: { category: PartyRoomCategory; title: string } | null;
  openCreateSignal?: number;
  onRequireLogin: () => void;
  onProfileUpdated: (profile: PlayerProfile) => void;
}

export interface RoomWallpaperOption {
  id: string;
  label: string;
  badge: string;
  gradient: string;
  imageUrl?: string;
  scrimClass: string;
  isLightBackdrop?: boolean;
  defaultMode: 'stage' | 'heart' | 'celebration' | 'cinema';
}

const ROOM_WALLPAPERS: RoomWallpaperOption[] = [
  {
    id: 'castle_night',
    label: 'स्टारी कैसल नाइट',
    badge: 'Night Fantasy',
    gradient: 'from-slate-950 via-indigo-950 to-violet-950',
    imageUrl: castleNightBg,
    scrimClass: 'bg-gradient-to-b from-slate-950/65 via-indigo-950/50 to-slate-950/88',
    defaultMode: 'stage',
  },
  {
    id: 'neon_heart',
    label: 'नियॉन हार्ट स्टेज',
    badge: 'Heart Vibe',
    gradient: 'from-violet-950 via-purple-900 to-fuchsia-950',
    imageUrl: neonHeartBg,
    scrimClass: 'bg-gradient-to-b from-violet-950/60 via-purple-950/45 to-slate-950/88',
    defaultMode: 'heart',
  },
  {
    id: 'sky_palace',
    label: 'स्काई सेलिब्रेशन पैलेस',
    badge: 'Sky Lounge',
    gradient: 'from-sky-900 via-blue-900 to-indigo-950',
    imageUrl: skyPalaceBg,
    scrimClass: 'bg-gradient-to-b from-sky-950/55 via-blue-950/50 to-slate-950/85',
    defaultMode: 'celebration',
  },
  {
    id: 'moon_ocean',
    label: 'मूनलाइट ओशन सिनेमा',
    badge: 'Watch Party',
    gradient: 'from-slate-950 via-sky-950 to-blue-950',
    imageUrl: moonOceanBg,
    scrimClass: 'bg-gradient-to-b from-slate-950/65 via-blue-950/50 to-slate-950/90',
    defaultMode: 'cinema',
  },
  {
    id: 'emerald_lounge',
    label: 'एमरल्ड क्लब लाउंज',
    badge: 'Emerald VIP',
    gradient: 'from-slate-950 via-emerald-950 to-teal-950',
    scrimClass: 'bg-gradient-to-b from-emerald-950/50 via-teal-950/40 to-slate-950/85',
    defaultMode: 'stage',
  },
  {
    id: 'sunset_club',
    label: 'गोल्डन रॉयल क्लब',
    badge: 'Royal Gold',
    gradient: 'from-stone-950 via-amber-950 to-rose-950',
    scrimClass: 'bg-gradient-to-b from-amber-950/45 via-rose-950/40 to-stone-950/88',
    defaultMode: 'stage',
  },
];

const ROOM_MODES: { id: 'stage' | 'heart' | 'celebration' | 'cinema'; label: string; desc: string }[] = [
  { id: 'stage', label: 'रॉयल स्टेज', desc: 'टॉप होस्ट + 7 माइक' },
  { id: 'heart', label: 'हार्ट सर्कल', desc: 'रोमांटिक स्टार स्टेज' },
  { id: 'celebration', label: 'सेलिब्रेशन हॉल', desc: 'होस्ट + को-होस्ट विंग्स' },
  { id: 'cinema', label: 'YouTube सिनेमा', desc: 'एक साथ वीडियो देखें' },
];

const CATEGORY_OPTIONS: { id: PartyRoomCategory | 'all'; label: string }[] = [
  { id: 'all', label: 'सभी रूम्स' },
  { id: 'party', label: '🎉 पार्टी क्लब' },
  { id: 'music', label: '🎵 म्यूज़िक जाम' },
  { id: 'gaming', label: '🎮 गेमिंग चैट' },
  { id: 'study', label: '📚 स्टडी & करियर' },
  { id: 'comedy', label: '😂 मस्ती & गपशप' },
];

const CURATED_WATCH_VIDEOS = [
  { label: '🎵 Lo-Fi Chill Study Beats', url: 'https://www.youtube.com/watch?v=jfKfPfyJRdk' },
  { label: '🎉 Non-Stop Party Mix', url: 'https://www.youtube.com/watch?v=4xDzrJKXOOY' },
  { label: '🚀 Tech & Motivation Hindi', url: 'https://www.youtube.com/watch?v=8Z1eMy2FoX4' },
];

function extractYouTubeEmbedUrl(raw: string | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const idOnly = /^[a-zA-Z0-9_-]{11}$/;
  if (idOnly.test(trimmed)) {
    return `https://www.youtube.com/embed/${trimmed}?autoplay=0&rel=0&enablejsapi=1`;
  }
  try {
    const u = new URL(trimmed);
    if (u.hostname.includes('youtu.be')) {
      const id = u.pathname.replace('/', '').slice(0, 11);
      return id ? `https://www.youtube.com/embed/${id}?rel=0&enablejsapi=1` : null;
    }
    if (u.hostname.includes('youtube.com')) {
      const v = u.searchParams.get('v');
      if (v) return `https://www.youtube.com/embed/${v.slice(0, 11)}?rel=0&enablejsapi=1`;
      const parts = u.pathname.split('/');
      const embedIdx = parts.findIndex((p) => p === 'embed' || p === 'live' || p === 'shorts');
      if (embedIdx !== -1 && parts[embedIdx + 1]) {
        return `https://www.youtube.com/embed/${parts[embedIdx + 1].slice(0, 11)}?rel=0&enablejsapi=1`;
      }
    }
  } catch {
    return null;
  }
  return null;
}

function resolveWallpaper(room: Pick<PartyRoom, 'wallpaperId' | 'themeGradient'>): RoomWallpaperOption {
  if (room.wallpaperId) {
    const found = ROOM_WALLPAPERS.find((w) => w.id === room.wallpaperId);
    if (found) return found;
  }
  const byGradient = ROOM_WALLPAPERS.find((w) => w.gradient === room.themeGradient);
  return byGradient || ROOM_WALLPAPERS[0];
}

function buildRtcConfiguration(): RTCConfiguration {
  const iceServers: RTCIceServer[] = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun3.l.google.com:19302' },
  ];
  try {
    const cfg = StorageService.getSiteConfig();
    const turnUrl = (cfg.webrtcTurnUrl || '').trim();
    if (turnUrl) {
      const turnServer: RTCIceServer = { urls: turnUrl };
      if ((cfg.webrtcTurnUsername || '').trim()) {
        turnServer.username = cfg.webrtcTurnUsername!.trim();
      }
      if ((cfg.webrtcTurnCredential || '').trim()) {
        turnServer.credential = cfg.webrtcTurnCredential!.trim();
      }
      iceServers.push(turnServer);
    }
  } catch {}
  return { iceServers, iceCandidatePoolSize: 6 };
}

function computeSyncedCinemaSeconds(room: PartyRoom | null): number {
  if (!room) return 0;
  const base = Number(room.cinemaSeconds || 0);
  if (!room.cinemaPlaying || !room.cinemaUpdatedAt) return Math.max(0, Math.floor(base));
  const updatedMs = Date.parse(room.cinemaUpdatedAt);
  if (!Number.isFinite(updatedMs)) return Math.max(0, Math.floor(base));
  const elapsed = Math.max(0, Math.floor((Date.now() - updatedMs) / 1000));
  return Math.max(0, Math.min(86400, Math.floor(base + elapsed)));
}

function formatCinemaTimestamp(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins}:${rem.toString().padStart(2, '0')}`;
}

export const PartyRoomView: React.FC<PartyRoomViewProps> = ({
  currentUser,
  playerProfile,
  initialChannel = null,
  openCreateSignal = 0,
  onRequireLogin,
  onProfileUpdated,
}) => {
  const [rooms, setRooms] = useState<PartyRoom[]>([]);
  const [categoryFilter, setCategoryFilter] = useState<PartyRoomCategory | 'all'>('all');
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);

  useEffect(() => {
    if (openCreateSignal > 0 && currentUser) {
      setShowCreateModal(true);
    }
  }, [openCreateSignal, currentUser]);

  // Real-time WebSocket connectivity
  const [wsConnected, setWsConnected] = useState(false);
  const [voiceOnlineCount, setVoiceOnlineCount] = useState(1);
  const [backendAvailable, setBackendAvailable] = useState<boolean | null>(null);
  const wsRef = useRef<WebSocket | null>(null);

  // Create room form state
  const [newTitle, setNewTitle] = useState('');
  const [newTopic, setNewTopic] = useState('');
  const [newCategory, setNewCategory] = useState<PartyRoomCategory>('party');
  const [newWallpaperId, setNewWallpaperId] = useState<string>('castle_night');
  const [newRoomMode, setNewRoomMode] = useState<'stage' | 'heart' | 'celebration' | 'cinema'>('stage');
  const [creating, setCreating] = useState(false);

  // Active room controls
  const [messages, setMessages] = useState<PartyRoomMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [showGiftTray, setShowGiftTray] = useState(false);
  const [showThemePicker, setShowThemePicker] = useState(false);
  const [showVideoInput, setShowVideoInput] = useState(false);
  const [videoUrlDraft, setVideoUrlDraft] = useState('');
  const [giftTargetAccId, setGiftTargetAccId] = useState<string>('');
  const [musicMood, setMusicMood] = useState<'none' | 'chill' | 'lofi' | 'bollywood' | 'party'>('none');
  const [hostActionSeat, setHostActionSeat] = useState<PartySeat | null>(null);

  // WebRTC Audio & Real Voice Activity state
  const [micEnabled, setMicEnabled] = useState(false);
  const [micError, setMicError] = useState('');
  const [isSpeakingLocal, setIsSpeakingLocal] = useState(false);
  const [speakingMap, setSpeakingMap] = useState<Record<string, boolean>>({});
  const [connectedPeers, setConnectedPeers] = useState<string[]>([]);
  const [speakerVolumeOn, setSpeakerVolumeOn] = useState(true);
  const [needsAudioUnlock, setNeedsAudioUnlock] = useState(false);

  const localStreamRef = useRef<MediaStream | null>(null);
  const peerConnectionsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const makingOfferRef = useRef<Map<string, boolean>>(new Map());
  const remoteAudiosRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const analyserRafRef = useRef<number | null>(null);
  const lastSpeakEmitRef = useRef<number>(0);
  const lastSpeakBoolRef = useRef<boolean>(false);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const cinemaIframeRef = useRef<HTMLIFrameElement | null>(null);
  const [cinemaClockSec, setCinemaClockSec] = useState(0);
  const autoJoinedChannelRef = useRef<string | null>(null);

  const activeRoom = rooms.find((r) => r.id === activeRoomId) || null;
  const activeRoomRef = useRef<PartyRoom | null>(null);
  activeRoomRef.current = activeRoom;

  const upsertRoom = (updated: PartyRoom) => {
    setRooms((prev) => {
      if (!updated.isActive) return prev.filter((r) => r.id !== updated.id);
      const exists = prev.some((r) => r.id === updated.id);
      return exists ? prev.map((r) => (r.id === updated.id ? updated : r)) : [updated, ...prev];
    });
  };

  // ===========================================================================
  // WEBSOCKET CONNECTION (/ws/voice) — Signaling, Rooms, Chat, Voice Activity
  // ===========================================================================
  const sendWsPayload = (payload: Record<string, unknown>): boolean => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
      return true;
    }
    if (
      payload.type === 'voice:signal' &&
      typeof payload.roomId === 'string' &&
      typeof payload.fromAccId === 'string' &&
      typeof payload.toAccId === 'string'
    ) {
      const sigType = String(payload.signalType || 'ice') as VoiceSignal['type'];
      const sig: VoiceSignal = {
        id: `sig_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        roomId: payload.roomId,
        fromAccId: payload.fromAccId,
        toAccId: payload.toAccId,
        type: sigType,
        payload: typeof payload.payload === 'string' ? payload.payload : JSON.stringify(payload.payload || {}),
        createdAt: new Date().toISOString(),
      };
      void ClubService.sendVoiceSignal(sig);
      return true;
    }
    return false;
  };

  const cleanupWebRtc = () => {
    if (analyserRafRef.current !== null) {
      cancelAnimationFrame(analyserRafRef.current);
      analyserRafRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    peerConnectionsRef.current.forEach((pc) => {
      try {
        pc.close();
      } catch {}
    });
    peerConnectionsRef.current.clear();
    makingOfferRef.current.clear();
    remoteAudiosRef.current.forEach((audio) => {
      try {
        audio.pause();
        audio.srcObject = null;
      } catch {}
    });
    remoteAudiosRef.current.clear();
    setConnectedPeers([]);
    setMicEnabled(false);
    setIsSpeakingLocal(false);
    setSpeakingMap({});
    setNeedsAudioUnlock(false);
  };

  const getOrCreatePeerConnection = (peerAccId: string, roomId: string, myAccId: string): RTCPeerConnection => {
    const existing = peerConnectionsRef.current.get(peerAccId);
    if (existing && existing.signalingState !== 'closed') {
      return existing;
    }

    const pc = new RTCPeerConnection(buildRtcConfiguration());

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => {
        pc.addTrack(track, localStreamRef.current!);
      });
    } else {
      // Listener-only: ensure transceiver exists to receive incoming voice tracks seamlessly
      try {
        pc.addTransceiver('audio', { direction: 'recvonly' });
      } catch {}
    }

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        sendWsPayload({
          type: 'voice:signal',
          roomId,
          fromAccId: myAccId,
          toAccId: peerAccId,
          signalType: 'ice',
          payload: JSON.stringify(event.candidate),
        });
      }
    };

    pc.ontrack = (event) => {
      const [stream] = event.streams;
      if (!stream) return;
      let audioEl = remoteAudiosRef.current.get(peerAccId);
      if (!audioEl) {
        audioEl = new Audio();
        audioEl.autoplay = true;
        audioEl.setAttribute('playsinline', 'true');
        remoteAudiosRef.current.set(peerAccId, audioEl);
      }
      audioEl.srcObject = stream;
      audioEl.muted = !speakerVolumeOn;
      audioEl.play().catch(() => {
        setNeedsAudioUnlock(true);
      });
      setConnectedPeers((prev) => Array.from(new Set([...prev, peerAccId])));
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') {
        setConnectedPeers((prev) => Array.from(new Set([...prev, peerAccId])));
      } else if (
        pc.connectionState === 'disconnected' ||
        pc.connectionState === 'failed' ||
        pc.connectionState === 'closed'
      ) {
        setConnectedPeers((prev) => prev.filter((id) => id !== peerAccId));
      }
    };

    peerConnectionsRef.current.set(peerAccId, pc);
    return pc;
  };

  const offerToPeer = async (peerAccId: string, roomId: string, myAccId: string) => {
    try {
      const pc = getOrCreatePeerConnection(peerAccId, roomId, myAccId);
      if (makingOfferRef.current.get(peerAccId) || pc.signalingState !== 'stable') return;
      makingOfferRef.current.set(peerAccId, true);
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      sendWsPayload({
        type: 'voice:signal',
        roomId,
        fromAccId: myAccId,
        toAccId: peerAccId,
        signalType: 'offer',
        payload: JSON.stringify(pc.localDescription),
      });
    } catch (err) {
      console.warn('Offer creation error:', err);
    } finally {
      makingOfferRef.current.set(peerAccId, false);
    }
  };

  const handleIncomingVoiceSignal = async (sig: VoiceSignal) => {
    if (!currentUser) return;
    const myAccId = currentUser.accId;
    if (sig.roomId !== activeRoomRef.current?.id || sig.fromAccId === myAccId) return;

    if (sig.type === 'peer-ready') {
      if (localStreamRef.current || myAccId > sig.fromAccId) {
        await offerToPeer(sig.fromAccId, sig.roomId, myAccId);
      }
      return;
    }

    const pc = getOrCreatePeerConnection(sig.fromAccId, sig.roomId, myAccId);
    const polite = myAccId < sig.fromAccId;

    if (sig.type === 'offer') {
      const offerCollision = makingOfferRef.current.get(sig.fromAccId) || pc.signalingState !== 'stable';
      if (offerCollision && !polite) {
        return;
      }
      const desc = JSON.parse(sig.payload) as RTCSessionDescriptionInit;
      if (offerCollision && polite) {
        await pc.setLocalDescription({ type: 'rollback' });
      }
      await pc.setRemoteDescription(new RTCSessionDescription(desc));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      sendWsPayload({
        type: 'voice:signal',
        roomId: sig.roomId,
        fromAccId: myAccId,
        toAccId: sig.fromAccId,
        signalType: 'answer',
        payload: JSON.stringify(pc.localDescription),
      });
    } else if (sig.type === 'answer') {
      const desc = JSON.parse(sig.payload) as RTCSessionDescriptionInit;
      if (pc.signalingState === 'have-local-offer') {
        await pc.setRemoteDescription(new RTCSessionDescription(desc));
      }
    } else if (sig.type === 'ice') {
      const candidate = JSON.parse(sig.payload) as RTCIceCandidateInit;
      await pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {});
    }
  };

  useEffect(() => {
    let closed = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let pingInterval: ReturnType<typeof setInterval> | null = null;
    let pollInterval: ReturnType<typeof setInterval> | null = null;

    // Always subscribe to Firestore party rooms as real-time cloud baseline (works 100% on GitHub Pages)
    const unsubFirestoreRooms = ClubService.subscribeToPartyRooms((fsList) => {
      if (closed) return;
      setRooms((prev) => {
        if (prev.length === 0) return fsList;
        const merged = new Map<string, PartyRoom>();
        fsList.forEach((r) => merged.set(r.id, r));
        prev.forEach((r) => {
          const existing = merged.get(r.id);
          if (!existing) merged.set(r.id, r);
          else if ((r.updatedAt || r.createdAt) > (existing.updatedAt || existing.createdAt)) {
            merged.set(r.id, r);
          }
        });
        return Array.from(merged.values()).filter((r) => r.isActive);
      });
    });

    const loadRooms = () => {
      fetch(apiUrl('/api/voice/rooms'))
        .then((res) => (res.ok && isJsonResponse(res) ? res.json() : null))
        .then((data: { ok?: boolean; rooms?: PartyRoom[]; onlineCount?: number } | null) => {
          if (!closed && data?.ok && Array.isArray(data.rooms)) {
            setRooms(data.rooms);
            if (typeof data.onlineCount === 'number') setVoiceOnlineCount(data.onlineCount);
          }
        })
        .catch(() => {});
    };

    const connectWs = () => {
      if (closed) return;
      const targetWs = wsUrl('/ws/voice');
      if (!targetWs) return;
      try {
        const socket = new WebSocket(targetWs);
        wsRef.current = socket;

        socket.onopen = () => {
          if (closed) return;
          setWsConnected(true);
          if (currentUser) {
            socket.send(
              JSON.stringify({
                type: 'voice:hello',
                accId: currentUser.accId,
                fullName: currentUser.fullName,
                roomId: activeRoomRef.current?.id || undefined,
              })
            );
          }
          if (pingInterval) clearInterval(pingInterval);
          pingInterval = setInterval(() => {
            if (socket.readyState === WebSocket.OPEN) {
              socket.send(JSON.stringify({ type: 'ping' }));
            }
          }, 20000);
        };

        socket.onmessage = async (event) => {
          if (closed) return;
          try {
            const data = JSON.parse(event.data) as {
              type?: string;
              rooms?: PartyRoom[];
              room?: PartyRoom;
              roomId?: string;
              messages?: PartyRoomMessage[];
              message?: PartyRoomMessage;
              signal?: VoiceSignal;
              status?: DailyVoiceActivityStatus;
              accId?: string;
              isSpeaking?: boolean;
              onlineCount?: number;
            };

            if (typeof data.onlineCount === 'number') {
              setVoiceOnlineCount(data.onlineCount);
            }

            if (data.type === 'rooms:sync' && Array.isArray(data.rooms)) {
              setRooms(data.rooms);
            } else if (data.type === 'room:update' && data.room) {
              upsertRoom(data.room);
            } else if (data.type === 'room:messages' && Array.isArray(data.messages)) {
              setMessages(data.messages);
            } else if (data.type === 'room:message' && data.message && data.roomId === activeRoomRef.current?.id) {
              const incoming = data.message;
              setMessages((prev) => (prev.some((m) => m.id === incoming.id) ? prev : [...prev.slice(-79), incoming]));
            } else if (data.type === 'voice:daily-activity' && data.status) {
              try {
                window.dispatchEvent(new CustomEvent('acc:voice-activity-updated', { detail: data.status }));
              } catch {}
            } else if (data.type === 'voice:speaking' && data.accId && data.roomId === activeRoomRef.current?.id) {
              setSpeakingMap((prev) => ({ ...prev, [data.accId!]: Boolean(data.isSpeaking) }));
            } else if (data.type === 'voice:signal' && data.signal) {
              await handleIncomingVoiceSignal(data.signal);
            }
          } catch {}
        };

        socket.onclose = () => {
          if (closed) return;
          setWsConnected(false);
          wsRef.current = null;
          reconnectTimer = setTimeout(connectWs, 3000);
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
        loadRooms();
        connectWs();
        pollInterval = setInterval(() => {
          if (wsRef.current?.readyState !== WebSocket.OPEN) {
            loadRooms();
          }
        }, 10000);
      }
    });

    return () => {
      closed = true;
      unsubFirestoreRooms();
      if (pollInterval) clearInterval(pollInterval);
      if (pingInterval) clearInterval(pingInterval);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (wsRef.current) wsRef.current.close();
    };
  }, [currentUser?.accId]);

  useEffect(() => {
    if (!activeRoomId || !currentUser) {
      try {
        window.dispatchEvent(new CustomEvent('acc:voice-room-presence', { detail: { active: false, roomId: null } }));
      } catch {}
      return;
    }

    const joinedAtMs = Date.now();
    let lastHeartbeatAtMs = joinedAtMs;
    const todayKey = getLocalDateKey();

    try {
      window.dispatchEvent(
        new CustomEvent('acc:voice-room-presence', { detail: { active: true, roomId: activeRoomId } })
      );
    } catch {}

    sendWsPayload({
      type: 'voice:join-room',
      roomId: activeRoomId,
      accId: currentUser.accId,
      fullName: currentUser.fullName,
      dateKey: todayKey,
    });

    const unsubRoomMsgs = ClubService.subscribeToPartyMessages(activeRoomId, (fsMsgs) => {
      if (fsMsgs.length > 0 || backendAvailable === false) {
        setMessages(fsMsgs);
      }
    });

    const unsubVoiceSignals = ClubService.subscribeToVoiceSignals(activeRoomId, currentUser.accId, (sig) => {
      void handleIncomingVoiceSignal(sig);
    });

    if (backendAvailable !== false) {
      fetch(apiUrl(`/api/voice/rooms/${encodeURIComponent(activeRoomId)}/messages`))
        .then((r) => (r.ok && isJsonResponse(r) ? r.json() : null))
        .then((d: { ok?: boolean; messages?: PartyRoomMessage[] } | null) => {
          if (d?.ok && Array.isArray(d.messages)) setMessages(d.messages);
        })
        .catch(() => {});
    }

    const hbTimer = setInterval(() => {
      const now = Date.now();
      const deltaSec = Math.max(1, Math.min(30, Math.round((now - lastHeartbeatAtMs) / 1000)));
      lastHeartbeatAtMs = now;
      void ClubService.recordDailyVoiceHeartbeat(currentUser.accId, activeRoomId, deltaSec);
      sendWsPayload({
        type: 'voice:heartbeat',
        roomId: activeRoomId,
        dateKey: getLocalDateKey(),
        deltaSeconds: deltaSec,
      });
    }, 15000);

    return () => {
      clearInterval(hbTimer);
      unsubRoomMsgs();
      unsubVoiceSignals();
      const remainingSec = Math.round((Date.now() - lastHeartbeatAtMs) / 1000);
      if (remainingSec >= 2) {
        void ClubService.recordDailyVoiceHeartbeat(
          currentUser.accId,
          activeRoomId,
          Math.min(30, remainingSec)
        );
      }
      sendWsPayload({ type: 'voice:leave-room', roomId: activeRoomId, dateKey: getLocalDateKey() });
      try {
        window.dispatchEvent(new CustomEvent('acc:voice-room-presence', { detail: { active: false, roomId: null } }));
      } catch {}
    };
  }, [activeRoomId, currentUser?.accId, backendAvailable]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  useEffect(() => {
    if (!activeRoom) {
      stopAmbientMusic();
      setMusicMood('none');
      return;
    }
    const roomMood = activeRoom.activeMusicMood || 'none';
    if (speakerVolumeOn && roomMood !== 'none') {
      startAmbientMusic(roomMood);
    } else {
      stopAmbientMusic();
    }
    setMusicMood(roomMood);
    return () => stopAmbientMusic();
  }, [activeRoom?.id, activeRoom?.activeMusicMood, speakerVolumeOn]);

  useEffect(() => {
    remoteAudiosRef.current.forEach((audio) => {
      audio.muted = !speakerVolumeOn;
    });
  }, [speakerVolumeOn]);

  useEffect(() => {
    return () => {
      cleanupWebRtc();
      stopAmbientMusic();
    };
  }, []);

  // Auto-join quick channel when opened from a Home featured Voice Room card
  useEffect(() => {
    if (!initialChannel || !currentUser || activeRoomId) return;
    const key = `${initialChannel.category}:${initialChannel.title}`;
    if (autoJoinedChannelRef.current === key) return;
    autoJoinedChannelRef.current = key;
    void handleQuickJoinVoiceRoom(initialChannel.category, initialChannel.title);
  }, [initialChannel?.title, currentUser?.accId]);

  const postCinemaCommand = (func: 'playVideo' | 'pauseVideo' | 'seekTo', args: unknown[] = []) => {
    const iframe = cinemaIframeRef.current;
    if (!iframe || !iframe.contentWindow) return;
    try {
      iframe.contentWindow.postMessage(
        JSON.stringify({ event: 'command', func, args }),
        'https://www.youtube.com'
      );
    } catch {}
  };

  useEffect(() => {
    if (!activeRoom || activeRoom.roomMode !== 'cinema' || !activeRoom.cinemaVideoUrl) {
      setCinemaClockSec(0);
      return;
    }
    const syncedSec = computeSyncedCinemaSeconds(activeRoom);
    setCinemaClockSec(syncedSec);
    postCinemaCommand('seekTo', [syncedSec, true]);
    if (activeRoom.cinemaPlaying) postCinemaCommand('playVideo');
    else postCinemaCommand('pauseVideo');

    if (!activeRoom.cinemaPlaying) return;
    const timer = setInterval(() => {
      setCinemaClockSec(computeSyncedCinemaSeconds(activeRoom));
    }, 1000);
    return () => clearInterval(timer);
  }, [
    activeRoom?.id,
    activeRoom?.roomMode,
    activeRoom?.cinemaVideoUrl,
    activeRoom?.cinemaPlaying,
    activeRoom?.cinemaSeconds,
    activeRoom?.cinemaUpdatedAt,
  ]);

  const initiateVoiceMeshWithPeers = async (room: PartyRoom) => {
    if (!currentUser) return;
    const myAccId = currentUser.accId;
    const peerIds = new Set<string>();
    room.seats.forEach((s) => {
      if (s.accId && s.accId !== myAccId) peerIds.add(s.accId);
    });
    room.listeners.forEach((l) => {
      if (l.accId && l.accId !== myAccId) peerIds.add(l.accId);
    });
    for (const peerId of peerIds) {
      await offerToPeer(peerId, room.id, myAccId);
    }
  };

  const handleUnlockAudioPlayback = () => {
    remoteAudiosRef.current.forEach((audio) => {
      audio.muted = !speakerVolumeOn;
      audio.play().catch(() => {});
    });
    setNeedsAudioUnlock(false);
    SoundFX.tap();
  };

  const toggleRealMicrophone = async () => {
    if (!currentUser || !activeRoom) {
      onRequireLogin();
      return;
    }
    setMicError('');

    if (micEnabled) {
      if (localStreamRef.current) {
        localStreamRef.current.getAudioTracks().forEach((t) => {
          t.enabled = false;
          t.stop();
        });
        localStreamRef.current = null;
      }
      if (analyserRafRef.current !== null) {
        cancelAnimationFrame(analyserRafRef.current);
        analyserRafRef.current = null;
      }
      setMicEnabled(false);
      setIsSpeakingLocal(false);
      sendWsPayload({ type: 'voice:speaking', roomId: activeRoom.id, accId: currentUser.accId, isSpeaking: false });

      if (backendAvailable !== false) {
        await fetch(apiUrl(`/api/voice/rooms/${encodeURIComponent(activeRoom.id)}/seat`), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ accId: currentUser.accId, action: 'mute', isMuted: true }),
        })
          .then((r) => (r.ok && isJsonResponse(r) ? r.json() : null))
          .then((d: { ok?: boolean; room?: PartyRoom } | null) => {
            if (d?.ok && d.room) upsertRoom(d.room);
          })
          .catch(() => {});
      } else {
        const nextRoom: PartyRoom = {
          ...activeRoom,
          seats: activeRoom.seats.map((s) => (s.accId === currentUser.accId ? { ...s, isMuted: true } : s)),
          updatedAt: new Date().toISOString(),
        };
        upsertRoom(nextRoom);
        void ClubService.savePartyRoom(nextRoom);
      }
      return;
    }

    try {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setMicError('इस ब्राउज़र में लाइव माइक समर्थित नहीं है, आप सुनने और चैट मोड का उपयोग कर सकते हैं।');
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      localStreamRef.current = stream;
      setMicEnabled(true);
      SoundFX.tap();

      peerConnectionsRef.current.forEach((pc) => {
        const senders = pc.getSenders();
        stream.getAudioTracks().forEach((track) => {
          const audioSender = senders.find((s) => s.track?.kind === 'audio' || s.track === null);
          if (audioSender) {
            void audioSender.replaceTrack(track);
          } else {
            pc.addTrack(track, stream);
          }
        });
      });

      try {
        const AudioCtx =
          window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AudioCtx();
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        const dataArray = new Uint8Array(analyser.frequencyBinCount);
        const roomIdSnap = activeRoom.id;
        const myIdSnap = currentUser.accId;

        const checkLevel = () => {
          if (!localStreamRef.current) return;
          analyser.getByteFrequencyData(dataArray);
          const avg = dataArray.reduce((a, b) => a + b, 0) / dataArray.length;
          const talking = avg > 14;
          setIsSpeakingLocal(talking);

          const now = Date.now();
          if (talking !== lastSpeakBoolRef.current || now - lastSpeakEmitRef.current > 240) {
            lastSpeakBoolRef.current = talking;
            lastSpeakEmitRef.current = now;
            sendWsPayload({
              type: 'voice:speaking',
              roomId: roomIdSnap,
              accId: myIdSnap,
              isSpeaking: talking,
            });
          }
          analyserRafRef.current = requestAnimationFrame(checkLevel);
        };
        checkLevel();
      } catch {}

      if (backendAvailable !== false) {
        await fetch(apiUrl(`/api/voice/rooms/${encodeURIComponent(activeRoom.id)}/seat`), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ accId: currentUser.accId, action: 'mute', isMuted: false }),
        })
          .then((r) => (r.ok && isJsonResponse(r) ? r.json() : null))
          .then((d: { ok?: boolean; room?: PartyRoom } | null) => {
            if (d?.ok && d.room) upsertRoom(d.room);
          })
          .catch(() => {});
      } else {
        const nextRoom: PartyRoom = {
          ...activeRoom,
          seats: activeRoom.seats.map((s) => (s.accId === currentUser.accId ? { ...s, isMuted: false } : s)),
          updatedAt: new Date().toISOString(),
        };
        upsertRoom(nextRoom);
        void ClubService.savePartyRoom(nextRoom);
      }

      await initiateVoiceMeshWithPeers(activeRoom);
    } catch {
      setMicError('माइक की अनुमति नहीं मिली — आप Listener और चैट मोड में जुड़े हैं।');
      setMicEnabled(false);
    }
  };

  const buildLocalPartyRoom = (
    category: PartyRoomCategory,
    title: string,
    topic: string,
    wallpaperId: string,
    themeGradient: string,
    roomMode: 'stage' | 'heart' | 'celebration' | 'cinema'
  ): PartyRoom => {
    const seats: PartySeat[] = Array.from({ length: 8 }, (_, idx) =>
      idx === 0 && currentUser
        ? {
            seatIndex: 0,
            accId: currentUser.accId,
            fullName: currentUser.fullName,
            avatarUrl: currentUser.avatarUrl || null,
            avatarFrame: currentUser.avatarFrame || 'acc_medallion',
            level: playerProfile?.level || 1,
            isMuted: true,
            isSpeaking: false,
            joinedAt: new Date().toISOString(),
          }
        : { seatIndex: idx, accId: null, fullName: null, isMuted: true }
    );
    const now = new Date().toISOString();
    return {
      id: `room_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: title || 'ACC पार्टी रूम',
      topic: topic || 'दोस्ती, गेमिंग, म्यूज़िक और लाइव वॉइस पार्टी',
      category,
      hostAccId: currentUser?.accId || 'HOST',
      hostName: currentUser?.fullName || 'Host',
      hostAvatar: currentUser?.avatarUrl || '',
      themeGradient,
      wallpaperId,
      roomMode,
      seats,
      listeners: [],
      isActive: true,
      totalGiftsCoins: 0,
      createdAt: now,
      updatedAt: now,
    };
  };

  const handleQuickJoinVoiceRoom = async (category: PartyRoomCategory = 'party', preferredTitle = '') => {
    if (!currentUser) {
      onRequireLogin();
      return;
    }
    const fallbackFirestoreQuickJoin = async () => {
      const existing = rooms.find((r) => r.isActive && !r.isLocked && r.category === category) || rooms.find((r) => r.isActive && !r.isLocked);
      if (existing) {
        const joined: PartyRoom = {
          ...existing,
          listeners: existing.listeners.some((l) => l.accId === currentUser.accId)
            ? existing.listeners
            : [...existing.listeners, { accId: currentUser.accId, fullName: currentUser.fullName, level: playerProfile?.level || 1, joinedAt: new Date().toISOString() }],
          updatedAt: new Date().toISOString(),
        };
        upsertRoom(joined);
        void ClubService.savePartyRoom(joined);
        setActiveRoomId(joined.id);
        SoundFX.roomJoin();
        showToast(`🎙️ लाइव रूम "${joined.title}" में जुड़े!`, 'success');
        return;
      }
      const wp = ROOM_WALLPAPERS[0];
      const fresh = buildLocalPartyRoom(
        category,
        preferredTitle || `${currentUser.fullName} का पार्टी रूम`,
        'दोस्ती, गेमिंग, म्यूज़िक और लाइव वॉइस पार्टी',
        wp.id,
        wp.gradient,
        wp.defaultMode
      );
      upsertRoom(fresh);
      void ClubService.savePartyRoom(fresh);
      setActiveRoomId(fresh.id);
      SoundFX.roomJoin();
      const { profile } = await ClubService.awardXpAndCoins(currentUser, 30, 10, { voiceMinutes: 1 }, 'voice_host');
      onProfileUpdated(profile);
      showToast('🎙️ नया लाइव वॉइस रूम तैयार है! (+30 XP)', 'success');
    };

    if (backendAvailable === false) {
      await fallbackFirestoreQuickJoin();
      return;
    }

    try {
      const res = await fetch(apiUrl('/api/voice/quick-join'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accId: currentUser.accId,
          fullName: currentUser.fullName,
          level: playerProfile?.level || 1,
          avatarUrl: currentUser.avatarUrl || '',
          avatarFrame: currentUser.avatarFrame || 'acc_medallion',
          category,
          preferredTitle,
        }),
      });
      if (res.status === 404 || !isJsonResponse(res)) {
        setBackendAvailable(false);
        await fallbackFirestoreQuickJoin();
        return;
      }
      const data = (await res.json()) as {
        ok?: boolean;
        room?: PartyRoom;
        createdNew?: boolean;
        messages?: PartyRoomMessage[];
        error?: string;
      };
      if (!res.ok || !data.ok || !data.room) {
        showToast(data.error || 'लाइव वॉइस रूम शुरू नहीं हो सका।', 'error');
        return;
      }
      upsertRoom(data.room);
      if (Array.isArray(data.messages)) setMessages(data.messages);
      setActiveRoomId(data.room.id);
      SoundFX.roomJoin();
      if (data.createdNew) {
        const { profile } = await ClubService.awardXpAndCoins(currentUser, 30, 10, { voiceMinutes: 1 }, 'voice_host');
        onProfileUpdated(profile);
        showToast('🎙️ नया लाइव वॉइस रूम तैयार है! (+30 XP)', 'success');
      } else {
        showToast(`🎙️ लाइव रूम "${data.room.title}" में जुड़े!`, 'success');
      }
    } catch {
      await fallbackFirestoreQuickJoin();
    }
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onRequireLogin();
      return;
    }
    if (!newTitle.trim()) return;
    setCreating(true);
    const wp = ROOM_WALLPAPERS.find((w) => w.id === newWallpaperId) || ROOM_WALLPAPERS[0];

    const createViaFirestore = async () => {
      const fresh = buildLocalPartyRoom(
        newCategory,
        newTitle.trim(),
        newTopic.trim() || 'दोस्ती, गेमिंग, म्यूज़िक और लाइव वॉइस पार्टी',
        wp.id,
        wp.gradient,
        newRoomMode
      );
      upsertRoom(fresh);
      await ClubService.savePartyRoom(fresh);
      const { profile } = await ClubService.awardXpAndCoins(currentUser, 30, 10, { voiceMinutes: 1 }, 'voice_host');
      onProfileUpdated(profile);
      setShowCreateModal(false);
      setNewTitle('');
      setNewTopic('');
      setActiveRoomId(fresh.id);
      SoundFX.roomJoin();
    };

    try {
      if (backendAvailable === false) {
        await createViaFirestore();
        return;
      }
      const res = await fetch(apiUrl('/api/voice/rooms'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accId: currentUser.accId,
          fullName: currentUser.fullName,
          level: playerProfile?.level || 1,
          avatarUrl: currentUser.avatarUrl || '',
          avatarFrame: currentUser.avatarFrame || 'acc_medallion',
          title: newTitle.trim(),
          topic: newTopic.trim() || 'दोस्ती, गेमिंग, म्यूज़िक और लाइव वॉइस पार्टी',
          category: newCategory,
          wallpaperId: wp.id,
          themeGradient: wp.gradient,
          roomMode: newRoomMode,
        }),
      });
      if (res.status === 404 || !isJsonResponse(res)) {
        setBackendAvailable(false);
        await createViaFirestore();
        return;
      }
      const data = (await res.json()) as {
        ok?: boolean;
        room?: PartyRoom;
        messages?: PartyRoomMessage[];
        error?: string;
      };
      if (!res.ok || !data.ok || !data.room) {
        showToast(data.error || 'रूम नहीं बन सका।', 'error');
        return;
      }
      upsertRoom(data.room);
      if (Array.isArray(data.messages)) setMessages(data.messages);
      const { profile } = await ClubService.awardXpAndCoins(currentUser, 30, 10, { voiceMinutes: 1 }, 'voice_host');
      onProfileUpdated(profile);
      setShowCreateModal(false);
      setNewTitle('');
      setNewTopic('');
      setActiveRoomId(data.room.id);
      SoundFX.roomJoin();
    } catch {
      await createViaFirestore();
    } finally {
      setCreating(false);
    }
  };

  const handleJoinRoom = async (room: PartyRoom) => {
    setActiveRoomId(room.id);
    SoundFX.roomJoin();
    if (!currentUser) return;
    if (backendAvailable === false) {
      const updated: PartyRoom = {
        ...room,
        listeners: room.listeners.some((l) => l.accId === currentUser.accId)
          ? room.listeners
          : [...room.listeners, { accId: currentUser.accId, fullName: currentUser.fullName, level: playerProfile?.level || 1, joinedAt: new Date().toISOString() }],
        updatedAt: new Date().toISOString(),
      };
      upsertRoom(updated);
      void ClubService.savePartyRoom(updated);
      void initiateVoiceMeshWithPeers(updated);
      return;
    }
    try {
      const res = await fetch(apiUrl(`/api/voice/rooms/${encodeURIComponent(room.id)}/join`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accId: currentUser.accId,
          fullName: currentUser.fullName,
          level: playerProfile?.level || 1,
        }),
      });
      if (res.ok && isJsonResponse(res)) {
        const data = (await res.json()) as { ok?: boolean; room?: PartyRoom; messages?: PartyRoomMessage[] };
        if (data.ok && data.room) {
          upsertRoom(data.room);
          if (Array.isArray(data.messages)) setMessages(data.messages);
          void initiateVoiceMeshWithPeers(data.room);
        }
      }
    } catch {}
  };

  const handleLeaveRoom = async () => {
    cleanupWebRtc();
    stopAmbientMusic();
    setShowThemePicker(false);
    setShowGiftTray(false);
    setHostActionSeat(null);
    if (activeRoom && currentUser) {
      if (backendAvailable === false) {
        const updated: PartyRoom = {
          ...activeRoom,
          seats: activeRoom.seats.map((s) =>
            s.accId === currentUser.accId ? { seatIndex: s.seatIndex, accId: null, fullName: null, isMuted: true } : s
          ),
          listeners: activeRoom.listeners.filter((l) => l.accId !== currentUser.accId),
          updatedAt: new Date().toISOString(),
        };
        upsertRoom(updated);
        void ClubService.savePartyRoom(updated);
      } else {
        fetch(apiUrl(`/api/voice/rooms/${encodeURIComponent(activeRoom.id)}/leave`), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ accId: currentUser.accId }),
        }).catch(() => {});
      }
    }
    setActiveRoomId(null);
  };

  const applyFirestoreSeatRoom = (nextRoom: PartyRoom) => {
    upsertRoom(nextRoom);
    void ClubService.savePartyRoom(nextRoom);
  };

  const handleSeatClick = async (seat: PartySeat) => {
    if (!currentUser || !activeRoom) {
      onRequireLogin();
      return;
    }

    // Leaving my own seat
    if (seat.accId === currentUser.accId) {
      if (micEnabled) await toggleRealMicrophone();
      if (backendAvailable === false) {
        applyFirestoreSeatRoom({
          ...activeRoom,
          seats: activeRoom.seats.map((s) => (s.accId === currentUser.accId ? { seatIndex: s.seatIndex, accId: null, fullName: null, isMuted: true } : s)),
          updatedAt: new Date().toISOString(),
        });
        SoundFX.tap();
        return;
      }
      const res = await fetch(apiUrl(`/api/voice/rooms/${encodeURIComponent(activeRoom.id)}/seat`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accId: currentUser.accId, action: 'leave' }),
      });
      if (res.ok && isJsonResponse(res)) {
        const data = (await res.json()) as { ok?: boolean; room?: PartyRoom };
        if (data.ok && data.room) upsertRoom(data.room);
      }
      SoundFX.tap();
      return;
    }

    // Clicking someone else's occupied seat
    if (seat.accId) {
      if (currentUser.accId === activeRoom.hostAccId) {
        setHostActionSeat(seat);
      } else {
        setGiftTargetAccId(seat.accId);
        setShowGiftTray(true);
      }
      return;
    }

    // Empty seat clicked
    if (activeRoom.isLocked && activeRoom.hostAccId !== currentUser.accId) {
      if (backendAvailable === false) {
        const prevReqs = activeRoom.micRequests || [];
        applyFirestoreSeatRoom({
          ...activeRoom,
          micRequests: prevReqs.some((r) => r.accId === currentUser.accId)
            ? prevReqs
            : [...prevReqs, { accId: currentUser.accId, fullName: currentUser.fullName }],
          updatedAt: new Date().toISOString(),
        });
        showToast('✋ होस्ट को माइक रिक्वेस्ट भेज दी गई!', 'info');
        return;
      }
      const res = await fetch(apiUrl(`/api/voice/rooms/${encodeURIComponent(activeRoom.id)}/seat`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accId: currentUser.accId,
          fullName: currentUser.fullName,
          action: 'request_mic',
        }),
      });
      if (res.ok && isJsonResponse(res)) {
        const data = (await res.json()) as { ok?: boolean; room?: PartyRoom };
        if (data.ok && data.room) upsertRoom(data.room);
      }
      showToast('✋ होस्ट को माइक रिक्वेस्ट भेज दी गई!', 'info');
      return;
    }

    if (backendAvailable === false) {
      const nextRoom: PartyRoom = {
        ...activeRoom,
        seats: activeRoom.seats.map((s) => {
          if (s.accId === currentUser.accId) return { seatIndex: s.seatIndex, accId: null, fullName: null, isMuted: true };
          if (s.seatIndex === seat.seatIndex) {
            return {
              seatIndex: s.seatIndex,
              accId: currentUser.accId,
              fullName: currentUser.fullName,
              avatarUrl: currentUser.avatarUrl || null,
              avatarFrame: currentUser.avatarFrame || 'acc_medallion',
              level: playerProfile?.level || 1,
              isMuted: !micEnabled,
              isSpeaking: false,
              joinedAt: new Date().toISOString(),
            };
          }
          return s;
        }),
        updatedAt: new Date().toISOString(),
      };
      applyFirestoreSeatRoom(nextRoom);
      SoundFX.tap();
      await initiateVoiceMeshWithPeers(nextRoom);
      return;
    }

    const res = await fetch(apiUrl(`/api/voice/rooms/${encodeURIComponent(activeRoom.id)}/seat`), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        accId: currentUser.accId,
        fullName: currentUser.fullName,
        level: playerProfile?.level || 1,
        avatarUrl: currentUser.avatarUrl || null,
        avatarFrame: currentUser.avatarFrame || 'acc_medallion',
        action: 'take',
        seatIndex: seat.seatIndex,
        isMuted: !micEnabled,
      }),
    });
    if (!isJsonResponse(res)) {
      setMicError('लाइव वॉइस सर्वर उपलब्ध नहीं है।');
      return;
    }
    const data = (await res.json()) as { ok?: boolean; room?: PartyRoom; error?: string };
    if (!res.ok || !data.ok || !data.room) {
      setMicError(data.error || 'सीट नहीं ली जा सकी।');
      return;
    }
    upsertRoom(data.room);
    SoundFX.tap();
    await initiateVoiceMeshWithPeers(data.room);
  };

  const handleHostSeatAction = async (
    action: 'mute' | 'kick' | 'gift',
    targetSeat: PartySeat
  ) => {
    if (!currentUser || !activeRoom || !targetSeat.accId) return;
    if (action === 'gift') {
      setGiftTargetAccId(targetSeat.accId);
      setShowGiftTray(true);
      setHostActionSeat(null);
      return;
    }
    if (backendAvailable === false) {
      applyFirestoreSeatRoom({
        ...activeRoom,
        seats: activeRoom.seats.map((s) => {
          if (s.accId !== targetSeat.accId) return s;
          return action === 'kick' ? { seatIndex: s.seatIndex, accId: null, fullName: null, isMuted: true } : { ...s, isMuted: !targetSeat.isMuted };
        }),
        updatedAt: new Date().toISOString(),
      });
      setHostActionSeat(null);
      SoundFX.tap();
      return;
    }
    const res = await fetch(apiUrl(`/api/voice/rooms/${encodeURIComponent(activeRoom.id)}/seat`), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        accId: currentUser.accId,
        action,
        targetAccId: targetSeat.accId,
        isMuted: !targetSeat.isMuted,
      }),
    });
    if (res.ok && isJsonResponse(res)) {
      const data = (await res.json()) as { ok?: boolean; room?: PartyRoom };
      if (data.ok && data.room) upsertRoom(data.room);
    }
    setHostActionSeat(null);
    SoundFX.tap();
  };

  const handleApproveMicRequest = async (reqUser: { accId: string; fullName: string }) => {
    if (!currentUser || !activeRoom) return;
    if (backendAvailable === false) {
      let placed = false;
      applyFirestoreSeatRoom({
        ...activeRoom,
        micRequests: (activeRoom.micRequests || []).filter((r) => r.accId !== reqUser.accId),
        seats: activeRoom.seats.map((s) => {
          if (!placed && !s.accId) {
            placed = true;
            return { seatIndex: s.seatIndex, accId: reqUser.accId, fullName: reqUser.fullName, isMuted: true, level: 1 };
          }
          return s;
        }),
        updatedAt: new Date().toISOString(),
      });
      SoundFX.tap();
      return;
    }
    const res = await fetch(apiUrl(`/api/voice/rooms/${encodeURIComponent(activeRoom.id)}/seat`), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        accId: currentUser.accId,
        action: 'take',
        targetAccId: reqUser.accId,
        isMuted: true,
      }),
    });
    if (res.ok && isJsonResponse(res)) {
      const data = (await res.json()) as { ok?: boolean; room?: PartyRoom };
      if (data.ok && data.room) upsertRoom(data.room);
    }
    SoundFX.tap();
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !activeRoom) {
      onRequireLogin();
      return;
    }
    if (!chatInput.trim()) return;
    const text = chatInput.trim();
    setChatInput('');
    SoundFX.tap();
    if (
      sendWsPayload({
        type: 'voice:chat',
        roomId: activeRoom.id,
        accId: currentUser.accId,
        fullName: currentUser.fullName,
        level: playerProfile?.level || 1,
        msgType: 'chat',
        text,
      })
    ) {
      return;
    }
    if (backendAvailable === false) {
      const msg: PartyRoomMessage = {
        id: `pmsg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        roomId: activeRoom.id,
        senderAccId: currentUser.accId,
        senderName: currentUser.fullName,
        senderLevel: playerProfile?.level || 1,
        type: 'chat',
        text,
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev.slice(-79), msg]);
      void ClubService.sendPartyMessage(msg);
      return;
    }
    await fetch(apiUrl(`/api/voice/rooms/${encodeURIComponent(activeRoom.id)}/message`), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        accId: currentUser.accId,
        fullName: currentUser.fullName,
        level: playerProfile?.level || 1,
        type: 'chat',
        text,
      }),
    }).catch(() => {});
  };

  const handleSendReaction = async (emoji: string) => {
    if (!currentUser || !activeRoom) {
      onRequireLogin();
      return;
    }
    SoundFX.tap();
    if (
      sendWsPayload({
        type: 'voice:chat',
        roomId: activeRoom.id,
        accId: currentUser.accId,
        fullName: currentUser.fullName,
        level: playerProfile?.level || 1,
        msgType: 'reaction',
        text: emoji,
      })
    ) {
      return;
    }
    if (backendAvailable === false) {
      const msg: PartyRoomMessage = {
        id: `pmsg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        roomId: activeRoom.id,
        senderAccId: currentUser.accId,
        senderName: currentUser.fullName,
        senderLevel: playerProfile?.level || 1,
        type: 'reaction',
        text: emoji,
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev.slice(-79), msg]);
      void ClubService.sendPartyMessage(msg);
      return;
    }
    await fetch(apiUrl(`/api/voice/rooms/${encodeURIComponent(activeRoom.id)}/message`), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        accId: currentUser.accId,
        fullName: currentUser.fullName,
        level: playerProfile?.level || 1,
        type: 'reaction',
        text: emoji,
      }),
    }).catch(() => {});
  };

  const handleSendGift = async (gift: typeof PARTY_GIFTS[number]) => {
    if (!currentUser || !activeRoom) {
      onRequireLogin();
      return;
    }
    const currentCoins = playerProfile?.coins || 0;
    if (currentCoins < gift.coins) {
      setMicError(`आपके पास पर्याप्त कॉइन्स नहीं हैं (ज़रूरत: ${gift.coins} 🪙, आपके पास: ${currentCoins} 🪙)।`);
      return;
    }

    const seatedTargets = activeRoom.seats.filter((s) => s.accId && s.accId !== currentUser.accId);
    const chosenSeat =
      seatedTargets.find((s) => s.accId === giftTargetAccId) ||
      seatedTargets.find((s) => s.accId === activeRoom.hostAccId) ||
      seatedTargets[0];

    const targetAccId = chosenSeat?.accId || activeRoom.hostAccId;
    const targetName = chosenSeat?.fullName || activeRoom.hostName;

    const { profile } = await ClubService.awardXpAndCoins(
      currentUser,
      gift.xp,
      -gift.coins,
      { giftsSent: 1 },
      'gift_giver'
    );
    onProfileUpdated(profile);

    if (targetAccId && targetAccId !== currentUser.accId) {
      void ClubService.creditOtherPlayerGift(
        targetAccId,
        targetName,
        Math.round(gift.xp * 0.5),
        Math.round(gift.coins * 0.4)
      );
    }

    if (backendAvailable === false) {
      const updated: PartyRoom = {
        ...activeRoom,
        totalGiftsCoins: (activeRoom.totalGiftsCoins || 0) + gift.coins,
        updatedAt: new Date().toISOString(),
      };
      applyFirestoreSeatRoom(updated);
      const giftMsg: PartyRoomMessage = {
        id: `pmsg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        roomId: activeRoom.id,
        senderAccId: currentUser.accId,
        senderName: currentUser.fullName,
        senderLevel: profile.level,
        type: 'gift',
        text: `${gift.emoji} ${gift.name} → ${targetName}`,
        giftName: gift.name,
        giftEmoji: gift.emoji,
        giftCoins: gift.coins,
        targetAccId,
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev.slice(-79), giftMsg]);
      void ClubService.sendPartyMessage(giftMsg);
    } else {
      const res = await fetch(apiUrl(`/api/voice/rooms/${encodeURIComponent(activeRoom.id)}/gift`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accId: currentUser.accId,
          fullName: currentUser.fullName,
          level: profile.level,
          giftName: gift.name,
          giftEmoji: gift.emoji,
          giftCoins: gift.coins,
          targetAccId,
          targetName,
        }),
      });
      if (res.ok && isJsonResponse(res)) {
        const data = (await res.json()) as { ok?: boolean; room?: PartyRoom };
        if (data.ok && data.room) upsertRoom(data.room);
      }
    }

    SoundFX.gift();
    try {
      confetti({ particleCount: 55, spread: 65, origin: { y: 0.7 } });
    } catch {}
    setShowGiftTray(false);
  };

  const updateRoomSettings = async (patch: Partial<PartyRoom>) => {
    if (!activeRoom || !currentUser || activeRoom.hostAccId !== currentUser.accId) return;
    if (backendAvailable === false) {
      applyFirestoreSeatRoom({ ...activeRoom, ...patch, updatedAt: new Date().toISOString() });
      return;
    }
    const res = await fetch(apiUrl(`/api/voice/rooms/${encodeURIComponent(activeRoom.id)}/settings`), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ accId: currentUser.accId, patch }),
    });
    if (res.ok && isJsonResponse(res)) {
      const data = (await res.json()) as { ok?: boolean; room?: PartyRoom };
      if (data.ok && data.room) upsertRoom(data.room);
    }
  };

  const handleChangeMusicMood = async (mood: 'none' | 'chill' | 'lofi' | 'bollywood' | 'party') => {
    setMusicMood(mood);
    if (speakerVolumeOn && mood !== 'none') startAmbientMusic(mood);
    else stopAmbientMusic();
    await updateRoomSettings({ activeMusicMood: mood });
  };

  const handleUpdateRoomTheme = async (wallpaperId: string, mode?: 'stage' | 'heart' | 'celebration' | 'cinema') => {
    if (!activeRoom || !currentUser || activeRoom.hostAccId !== currentUser.accId) return;
    const wp = ROOM_WALLPAPERS.find((w) => w.id === wallpaperId) || ROOM_WALLPAPERS[0];
    const nextMode = mode || activeRoom.roomMode || wp.defaultMode;
    await updateRoomSettings({ wallpaperId: wp.id, themeGradient: wp.gradient, roomMode: nextMode });
    SoundFX.tap();
  };

  const handleSaveCinemaVideo = async (rawUrl: string) => {
    if (!activeRoom || !currentUser || activeRoom.hostAccId !== currentUser.accId) return;
    const embed = extractYouTubeEmbedUrl(rawUrl);
    if (rawUrl.trim() && !embed) {
      setMicError('कृपया मान्य YouTube वीडियो लिंक डालें।');
      return;
    }
    await updateRoomSettings({
      roomMode: 'cinema',
      cinemaVideoUrl: rawUrl.trim(),
      cinemaPlaying: true,
      cinemaSeconds: 0,
      cinemaUpdatedAt: new Date().toISOString(),
    });
    setShowVideoInput(false);
    setVideoUrlDraft('');
    SoundFX.tap();
  };

  const handleSyncCinemaPlayback = async (playing: boolean, nextSeconds?: number) => {
    if (!activeRoom || !currentUser || activeRoom.hostAccId !== currentUser.accId) return;
    const targetSec =
      nextSeconds !== undefined ? Math.max(0, Math.round(nextSeconds)) : computeSyncedCinemaSeconds(activeRoom);
    await updateRoomSettings({
      roomMode: 'cinema',
      cinemaPlaying: playing,
      cinemaSeconds: targetSec,
      cinemaUpdatedAt: new Date().toISOString(),
    });
    postCinemaCommand('seekTo', [targetSec, true]);
    postCinemaCommand(playing ? 'playVideo' : 'pauseVideo');
    SoundFX.tap();
  };

  const handleCloseRoom = async () => {
    if (!activeRoom || !currentUser || activeRoom.hostAccId !== currentUser.accId) return;
    cleanupWebRtc();
    stopAmbientMusic();
    await updateRoomSettings({ isActive: false });
    setActiveRoomId(null);
  };

  const handleLaunchRoomGame = async (gameType: MultiplayerGameType | null, withBot = false) => {
    if (!activeRoom || !currentUser) return;
    if (backendAvailable === false) {
      if (gameType === null) {
        const clearedRoom: PartyRoom = {
          ...activeRoom,
          activeGameMatchId: null,
          activeGameType: null,
        };
        upsertRoom(clearedRoom);
        await ClubService.savePartyRoom(clearedRoom);
        SoundFX.tap();
        return;
      }
      const created = await createMatchFirestore({
        gameType,
        accId: currentUser.accId,
        fullName: currentUser.fullName,
        level: playerProfile?.level || 1,
        avatarUrl: currentUser.avatarUrl || '',
        withBot,
      });
      if (!created) {
        showToast('रूम गेम शुरू नहीं हो सका — कृपया दोबारा प्रयास करें।', 'error');
        return;
      }
      const nextRoom: PartyRoom = {
        ...activeRoom,
        activeGameMatchId: created.id,
        activeGameType: gameType,
      };
      upsertRoom(nextRoom);
      await ClubService.savePartyRoom(nextRoom);
      SoundFX.tap();
      return;
    }
    const res = await fetch(apiUrl(`/api/voice/rooms/${encodeURIComponent(activeRoom.id)}/game`), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        accId: currentUser.accId,
        fullName: currentUser.fullName,
        level: playerProfile?.level || 1,
        avatarUrl: currentUser.avatarUrl || '',
        gameType,
        withBot,
      }),
    });
    if (res.ok && isJsonResponse(res)) {
      const data = (await res.json()) as { ok?: boolean; room?: PartyRoom };
      if (data.ok && data.room) upsertRoom(data.room);
    }
    SoundFX.tap();
  };

  const filteredRooms = rooms.filter((r) => {
    if (!r.isActive) return false;
    if (categoryFilter !== 'all' && r.category !== categoryFilter) return false;
    return true;
  });

  const mySeat = activeRoom?.seats.find((s) => s.accId && currentUser && s.accId === currentUser.accId);

  const renderSeatTile = (seat: PartySeat, compact = false, isTopCrown = false) => {
    if (!activeRoom) return null;
    const isMe = Boolean(currentUser && seat.accId === currentUser.accId);
    const isHostSeat = seat.accId === activeRoom.hostAccId || seat.seatIndex === 0;
    const isSpeaking = isMe
      ? isSpeakingLocal && micEnabled
      : Boolean(seat.accId && !seat.isMuted && speakingMap[seat.accId]);
    const isPeerConnected = seat.accId ? connectedPeers.includes(seat.accId) : false;

    return (
      <button
        key={seat.seatIndex}
        type="button"
        onClick={() => handleSeatClick(seat)}
        className={`group flex flex-col items-center transition cursor-pointer ${
          compact ? 'p-1.5 rounded-xl' : 'p-2 sm:p-2.5 rounded-2xl'
        } ${
          seat.accId
            ? isSpeaking
              ? 'bg-emerald-950/65 border-2 border-emerald-400 shadow-[0_0_24px_rgba(16,185,129,0.55)] backdrop-blur-sm scale-[1.03]'
              : 'bg-slate-950/45 border border-white/25 hover:bg-slate-950/65 backdrop-blur-sm'
            : 'bg-slate-950/35 border border-dashed border-white/30 hover:bg-slate-950/55 backdrop-blur-xs'
        } ${isTopCrown ? 'px-5 py-2.5 ring-1 ring-amber-300/60' : ''}`}
      >
        <div className="relative">
          {seat.accId ? (
            <div className={`rounded-full p-0.5 ${isSpeaking ? 'ring-2 ring-emerald-400 animate-pulse' : ''}`}>
              <AvatarWith3DFrame
                avatarUrl={seat.avatarUrl || undefined}
                name={seat.fullName || 'Member'}
                frame={seat.avatarFrame || 'acc_medallion'}
                size="sm"
              />
            </div>
          ) : (
            <div
              className={`${
                compact ? 'w-10 h-10' : 'w-12 h-12 sm:w-14 sm:h-14'
              } rounded-full bg-white/15 border border-white/30 flex items-center justify-center text-white/75 group-hover:text-white group-hover:scale-105 transition ${
                !(activeRoom.isLocked && currentUser?.accId !== activeRoom.hostAccId) ? 'acc-voice-seat-ripple' : ''
              }`}
            >
              {activeRoom.isLocked && currentUser?.accId !== activeRoom.hostAccId ? (
                <Lock className="w-4 h-4 text-amber-300" />
              ) : (
                <Plus className="w-5 h-5" />
              )}
            </div>
          )}

          {seat.accId && (
            <div
              className={`absolute -bottom-1 -right-1 w-5 h-5 rounded-full flex items-center justify-center border border-slate-950 text-[10px] shadow ${
                seat.isMuted ? 'bg-rose-600 text-white' : 'bg-emerald-400 text-slate-950'
              }`}
            >
              {seat.isMuted ? <MicOff className="w-3 h-3" /> : <Mic className="w-3 h-3" />}
            </div>
          )}

          {(seat.accId && seat.accId === activeRoom.hostAccId) || isHostSeat ? (
            <div className="absolute -top-1.5 -left-1.5 w-5 h-5 rounded-full bg-gradient-to-b from-amber-300 to-amber-500 text-slate-950 flex items-center justify-center border border-slate-950 shadow">
              <Crown className="w-3 h-3" />
            </div>
          ) : null}
        </div>

        <p className="mt-1.5 text-[11px] font-bold text-white truncate max-w-[96px] drop-shadow-sm leading-snug">
          {seat.accId ? (isMe ? `${seat.fullName} (आप)` : seat.fullName) : `सीट #${seat.seatIndex + 1}`}
        </p>
        <p className="text-[10px] text-amber-200 font-semibold truncate max-w-[96px] tabular-nums leading-snug">
          {seat.accId
            ? isSpeaking
              ? '🎙️ बोल रहे...'
              : `${seat.accId === activeRoom.hostAccId ? 'Host · ' : ''}LV.${seat.level || 1}${isPeerConnected ? ' · Live' : ''}`
            : activeRoom.isLocked
            ? 'माइक मांगें'
            : 'माइक लें'}
        </p>
      </button>
    );
  };

  // ===========================================================================
  // RENDER ACTIVE LIVE VOICE & MULTIPLAYER ROOM STAGE
  // ===========================================================================
  if (activeRoom) {
    const wp = resolveWallpaper(activeRoom);
    const roomMode = activeRoom.roomMode || wp.defaultMode || 'stage';
    const isHost = Boolean(currentUser && currentUser.accId === activeRoom.hostAccId);
    const youtubeEmbedUrl = extractYouTubeEmbedUrl(activeRoom.cinemaVideoUrl);

    return (
      <div className="space-y-3">
        <div
          className={`relative rounded-3xl overflow-hidden bg-gradient-to-br ${wp.gradient} text-white shadow-2xl border border-slate-200/20`}
        >
          {wp.imageUrl && (
            <img
              src={wp.imageUrl}
              alt={wp.label}
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover select-none pointer-events-none"
            />
          )}
          <div className={`absolute inset-0 ${wp.scrimClass} pointer-events-none`} />

          <div className="relative z-10 p-3.5 sm:p-5 flex flex-col gap-3.5">
            {/* Top Room Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3 border-b border-white/15">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-2xl bg-slate-950/60 border border-amber-300/50 flex items-center justify-center shrink-0 overflow-hidden shadow">
                  {activeRoom.hostAvatar ? (
                    <img src={activeRoom.hostAvatar} alt={activeRoom.hostName} className="w-full h-full object-cover" />
                  ) : (
                    <Crown className="w-5 h-5 text-amber-300" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-amber-200 font-bold">
                    <Radio className="w-3.5 h-3.5 text-emerald-300 animate-pulse shrink-0" />
                    <span className="truncate max-w-[140px] sm:max-w-none">{activeRoom.title}</span>
                    <span>·</span>
                    <span className="tabular-nums text-white/90">{activeRoom.listeners.length} श्रोता</span>
                    <span>·</span>
                    <span className="tabular-nums text-amber-300">🎁 {activeRoom.totalGiftsCoins || 0} 🪙</span>
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-[9.5px] font-black flex items-center gap-1 ${
                        wsConnected ? 'bg-emerald-500/25 text-emerald-200' : 'bg-rose-500/30 text-rose-200'
                      }`}
                    >
                      <Wifi className="w-2.5 h-2.5" />
                      {connectedPeers.length > 0 ? `${connectedPeers.length} Live Audio` : wsConnected ? 'Live WS' : 'Syncing'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-200/90 truncate mt-0.5">{activeRoom.topic}</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                {needsAudioUnlock && (
                  <button
                    type="button"
                    onClick={handleUnlockAudioPlayback}
                    className="px-2.5 py-1.5 rounded-xl bg-amber-400 text-slate-950 text-xs font-black animate-pulse cursor-pointer"
                  >
                    🔊 आवाज़ ऑन करें
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(activeRoom.id).catch(() => {});
                    showToast(`रूम ID कॉपी: ${activeRoom.id}`, 'success');
                  }}
                  className="px-2.5 py-2 rounded-xl bg-slate-950/55 hover:bg-slate-950/80 border border-white/20 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                  title="रूम ID कॉपी करें"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">#{activeRoom.id.slice(-4).toUpperCase()}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSpeakerVolumeOn((v) => !v)}
                  className="p-2 rounded-xl bg-slate-950/55 hover:bg-slate-950/80 border border-white/20 text-white transition cursor-pointer"
                  title={speakerVolumeOn ? 'आवाज़ म्यूट करें' : 'आवाज़ चालू करें'}
                >
                  {speakerVolumeOn ? <Volume2 className="w-4 h-4 text-emerald-300" /> : <VolumeX className="w-4 h-4 text-rose-300" />}
                </button>

                {isHost && (
                  <>
                    <button
                      type="button"
                      onClick={() => setShowThemePicker((v) => !v)}
                      className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer transition ${
                        showThemePicker
                          ? 'bg-amber-400 text-slate-950 border-amber-200'
                          : 'bg-slate-950/55 hover:bg-slate-950/80 border-white/20 text-white'
                      }`}
                    >
                      <Palette className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">वॉलपेपर</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void updateRoomSettings({ isLocked: !activeRoom.isLocked })}
                      className="px-3 py-2 rounded-xl bg-slate-950/55 hover:bg-slate-950/80 border border-white/20 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      {activeRoom.isLocked ? <Lock className="w-3.5 h-3.5 text-amber-300" /> : <Unlock className="w-3.5 h-3.5 text-emerald-300" />}
                      <span className="hidden sm:inline">{activeRoom.isLocked ? 'लॉक' : 'ओपन'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleCloseRoom}
                      className="px-3 py-2 rounded-xl bg-rose-600/90 hover:bg-rose-600 text-white text-xs font-bold cursor-pointer"
                    >
                      बंद
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={handleLeaveRoom}
                  className="px-3 py-2 rounded-xl bg-slate-950/60 hover:bg-slate-950/85 border border-white/25 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>बाहर</span>
                </button>
              </div>
            </div>

            {/* Host Mic Queue Approval Bar */}
            {isHost && (activeRoom.micRequests || []).length > 0 && (
              <div className="p-2.5 rounded-2xl bg-amber-500/20 border border-amber-300/50 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-black text-amber-200 flex items-center gap-1.5">
                  <Hand className="w-4 h-4" />
                  माइक अनुरोध ({activeRoom.micRequests!.length}):
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {activeRoom.micRequests!.map((reqUser) => (
                    <button
                      key={reqUser.accId}
                      type="button"
                      onClick={() => handleApproveMicRequest(reqUser)}
                      className="px-2.5 py-1 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-[11px] cursor-pointer"
                    >
                      ✓ सीट दें: {reqUser.fullName}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Host Seat Moderation Bar */}
            {hostActionSeat && isHost && hostActionSeat.accId && (
              <div className="p-2.5 rounded-2xl bg-slate-950/85 border border-white/25 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-amber-300">
                  सीट #{hostActionSeat.seatIndex + 1}: {hostActionSeat.fullName}
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleHostSeatAction('mute', hostActionSeat)}
                    className="px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white font-bold cursor-pointer"
                  >
                    {hostActionSeat.isMuted ? '🔊 अनम्यूट' : '🔇 म्यूट'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleHostSeatAction('gift', hostActionSeat)}
                    className="px-2.5 py-1 rounded-lg bg-pink-500 hover:bg-pink-400 text-white font-bold cursor-pointer"
                  >
                    🎁 गिफ्ट
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleHostSeatAction('kick', hostActionSeat)}
                    className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <UserMinus className="w-3 h-3" />
                    <span>उतारें</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setHostActionSeat(null)}
                    className="px-2 py-1 text-slate-300 hover:text-white cursor-pointer"
                  >
                    ✕
                  </button>
                </div>
              </div>
            )}

            {/* Theme / Wallpaper Picker */}
            {showThemePicker && isHost && (
              <div className="p-3.5 rounded-2xl bg-slate-950/85 border border-white/20 backdrop-blur-md space-y-3 animate-fadeIn">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-amber-300 flex items-center gap-1.5">
                    <Palette className="w-4 h-4" />
                    रूम वॉलपेपर और स्टेज मोड चुनें
                  </span>
                  <button type="button" onClick={() => setShowThemePicker(false)} className="text-slate-400 hover:text-white cursor-pointer">
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
                  {ROOM_WALLPAPERS.map((opt) => {
                    const selected = wp.id === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleUpdateRoomTheme(opt.id)}
                        className={`relative h-16 rounded-xl overflow-hidden border-2 text-left transition cursor-pointer ${
                          selected ? 'border-amber-400 ring-2 ring-amber-400/40' : 'border-white/20 hover:border-white/50'
                        }`}
                      >
                        {opt.imageUrl ? (
                          <img src={opt.imageUrl} alt={opt.label} className="absolute inset-0 w-full h-full object-cover" />
                        ) : (
                          <div className={`absolute inset-0 bg-gradient-to-br ${opt.gradient}`} />
                        )}
                        <div className="absolute inset-0 bg-black/45 p-1.5 flex flex-col justify-end">
                          <span className="text-[10px] font-black text-white leading-tight truncate">{opt.label}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                  {ROOM_MODES.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => void updateRoomSettings({ roomMode: m.id })}
                      className={`p-2 rounded-xl border text-left text-xs transition cursor-pointer ${
                        roomMode === m.id
                          ? 'bg-amber-400 text-slate-950 border-amber-200 font-black'
                          : 'bg-white/10 text-white border-white/15 hover:bg-white/15'
                      }`}
                    >
                      <div className="font-bold leading-tight">{m.label}</div>
                      <div className={`text-[10px] mt-0.5 ${roomMode === m.id ? 'text-slate-900' : 'text-slate-300'}`}>{m.desc}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {micError && (
              <div className="p-2.5 rounded-xl bg-amber-500/25 border border-amber-300/50 text-amber-50 text-xs flex items-center justify-between gap-2 backdrop-blur-sm">
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-amber-300" />
                  <span>{micError}</span>
                </div>
                <button type="button" onClick={() => setMicError('')} className="text-xs underline cursor-pointer shrink-0">
                  ठीक है
                </button>
              </div>
            )}

            {/* CINEMA MODE */}
            {roomMode === 'cinema' && (
              <div className="rounded-2xl bg-slate-950/75 border border-white/20 backdrop-blur-md overflow-hidden shadow-xl">
                {youtubeEmbedUrl ? (
                  <div className="space-y-2">
                    <div className="aspect-video w-full max-h-[290px] bg-black">
                      <iframe
                        ref={cinemaIframeRef}
                        src={youtubeEmbedUrl}
                        onLoad={() => {
                          const sec = computeSyncedCinemaSeconds(activeRoom);
                          postCinemaCommand('seekTo', [sec, true]);
                          if (activeRoom.cinemaPlaying) postCinemaCommand('playVideo');
                        }}
                        title="ACC Watch Together Cinema"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                        className="w-full h-full border-0"
                      />
                    </div>
                    <div className="px-3 pb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 text-slate-200">
                        <Tv className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                        <span className="font-bold">
                          {activeRoom.cinemaPlaying ? '▶ सभी के लिए सिंक प्ले' : '⏸ सिंक पॉज़'}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-white/10 font-mono text-[11px] tabular-nums text-amber-300">
                          {formatCinemaTimestamp(cinemaClockSec)}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {isHost ? (
                          <>
                            <button
                              type="button"
                              onClick={() => handleSyncCinemaPlayback(!activeRoom.cinemaPlaying)}
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center gap-1 cursor-pointer"
                            >
                              {activeRoom.cinemaPlaying ? (
                                <>
                                  <Pause className="w-3 h-3" />
                                  <span>पॉज़</span>
                                </>
                              ) : (
                                <>
                                  <Play className="w-3 h-3" />
                                  <span>प्ले</span>
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSyncCinemaPlayback(true, 0)}
                              className="px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white font-bold flex items-center gap-1 cursor-pointer"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>0:00</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setShowVideoInput((v) => !v)}
                              className="px-3 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black cursor-pointer"
                            >
                              बदलें
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              const sec = computeSyncedCinemaSeconds(activeRoom);
                              setCinemaClockSec(sec);
                              postCinemaCommand('seekTo', [sec, true]);
                              postCinemaCommand(activeRoom.cinemaPlaying ? 'playVideo' : 'pauseVideo');
                            }}
                            className="px-3 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <RefreshCw className="w-3 h-3" />
                            <span>टाइम सिंक</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="p-5 sm:p-7 text-center space-y-3">
                    <div className="w-12 h-12 rounded-2xl bg-rose-600 text-white flex items-center justify-center mx-auto shadow-lg">
                      <Youtube className="w-6 h-6" />
                    </div>
                    <p className="text-sm font-black text-white">पूरे रूम के साथ एक साथ YouTube वीडियो देखें व चैट करें</p>
                    {isHost && (
                      <div className="flex flex-wrap items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => setShowVideoInput(true)}
                          className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black cursor-pointer shadow"
                        >
                          + वीडियो जोड़ें
                        </button>
                        {CURATED_WATCH_VIDEOS.map((cv) => (
                          <button
                            key={cv.url}
                            type="button"
                            onClick={() => handleSaveCinemaVideo(cv.url)}
                            className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold cursor-pointer"
                          >
                            {cv.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {showVideoInput && isHost && (
                  <div className="p-3 bg-slate-900/90 border-t border-white/15 flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={videoUrlDraft}
                      onChange={(e) => setVideoUrlDraft(e.target.value)}
                      placeholder="YouTube लिंक पेस्ट करें..."
                      className="flex-1 min-w-[200px] px-3 py-2 rounded-xl bg-slate-950 border border-white/20 text-xs text-white"
                    />
                    <button
                      type="button"
                      onClick={() => handleSaveCinemaVideo(videoUrlDraft)}
                      className="px-4 py-2 rounded-xl bg-amber-400 text-slate-950 text-xs font-black cursor-pointer"
                    >
                      चलाएं
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* 8-SEAT VOICE STAGE */}
            {roomMode === 'stage' && (
              <div className="space-y-3 py-1">
                <div className="flex justify-center">{renderSeatTile(activeRoom.seats[0], false, true)}</div>
                <div className="grid grid-cols-4 sm:grid-cols-7 gap-2 sm:gap-2.5">
                  {activeRoom.seats.slice(1).map((seat) => renderSeatTile(seat, false, false))}
                </div>
              </div>
            )}

            {roomMode === 'heart' && (
              <div className="space-y-3 py-1">
                <div className="flex items-center justify-center gap-4">
                  {renderSeatTile(activeRoom.seats[0], false, true)}
                  <div className="hidden sm:flex flex-col items-center justify-center px-5 py-3 rounded-2xl bg-fuchsia-500/20 border border-pink-300/40 backdrop-blur-sm">
                    <div className="flex items-center gap-1.5 text-pink-200">
                      <Heart className="w-5 h-5 fill-pink-400 text-pink-300 animate-pulse" />
                      <Star className="w-5 h-5 fill-amber-300 text-amber-200" />
                    </div>
                    <span className="text-[11px] font-black text-white mt-1">पार्टी हार्ट स्टेज</span>
                  </div>
                  {renderSeatTile(activeRoom.seats[1], false, false)}
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {activeRoom.seats.slice(2).map((seat) => renderSeatTile(seat, false, false))}
                </div>
              </div>
            )}

            {roomMode === 'celebration' && (
              <div className="space-y-3 py-1">
                <div className="flex items-center justify-center gap-3 sm:gap-6">
                  {renderSeatTile(activeRoom.seats[0], false, true)}
                  {renderSeatTile(activeRoom.seats[1], false, false)}
                </div>
                <div className="grid grid-cols-2 gap-3 sm:gap-6">
                  <div className="grid grid-cols-3 gap-2">
                    {activeRoom.seats.slice(2, 5).map((seat) => renderSeatTile(seat, true, false))}
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {activeRoom.seats.slice(5, 8).map((seat) => renderSeatTile(seat, true, false))}
                  </div>
                </div>
              </div>
            )}

            {roomMode === 'cinema' && (
              <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
                {activeRoom.seats.map((seat) => renderSeatTile(seat, true, seat.seatIndex === 0))}
              </div>
            )}

            {/* REAL IN-VOICE-ROOM MULTIPLAYER MINI-GAMES DOCK */}
            <VoiceRoomLiveGameDock
              room={activeRoom}
              currentUser={currentUser}
              playerProfile={playerProfile}
              onRequireLogin={onRequireLogin}
              onProfileUpdated={onProfileUpdated}
              onLaunchRoomGame={handleLaunchRoomGame}
            />

            {/* Floating Live Party Chat */}
            <div className="rounded-2xl bg-slate-950/60 border border-white/15 backdrop-blur-md overflow-hidden">
              <div className="px-3.5 py-2 border-b border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-amber-200">💬 लाइव पार्टी चैट & रिएक्शन</span>
                <div className="flex items-center gap-1">
                  {['🔥', '👏', '❤️', '🎉', '👑'].map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => handleSendReaction(em)}
                      className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/25 flex items-center justify-center text-sm cursor-pointer active:scale-110 transition"
                    >
                      {em}
                    </button>
                  ))}
                </div>
              </div>

              <div className="h-40 sm:h-48 overflow-y-auto p-3 space-y-1.5">
                {messages.length === 0 ? (
                  <p className="text-center text-xs text-slate-300/80 py-8">
                    वॉइस रूम में आपका स्वागत है! नीचे माइक ऑन करें या संदेश लिखें।
                  </p>
                ) : (
                  messages.map((m) => (
                    <div
                      key={m.id}
                      className={`text-xs rounded-xl px-3 py-1.5 backdrop-blur-xs ${
                        m.type === 'gift'
                          ? 'bg-gradient-to-r from-amber-500/35 to-pink-500/35 border border-amber-300/50 text-amber-100 font-bold'
                          : m.type === 'system'
                          ? 'bg-white/10 text-amber-200 text-[11px] text-center'
                          : m.type === 'reaction'
                          ? 'inline-flex items-center gap-1.5 bg-violet-500/30 border border-violet-300/40 text-white mr-2'
                          : 'bg-slate-900/65 border border-white/10 text-white'
                      }`}
                    >
                      {m.type === 'system' ? (
                        <span>🔔 {m.text}</span>
                      ) : m.type === 'gift' ? (
                        <span>
                          {m.giftEmoji} {m.text} ({m.giftCoins} 🪙)
                        </span>
                      ) : (
                        <div className="leading-relaxed">
                          <span className="inline-block px-1.5 py-0.2 rounded bg-violet-600/80 text-white text-[10px] font-black mr-1.5">
                            LV.{m.senderLevel || 1}
                          </span>
                          <span className="font-bold text-cyan-300">{m.senderName}: </span>
                          <span className="text-white/95">{m.text}</span>
                        </div>
                      )}
                    </div>
                  ))
                )}
                <div ref={chatEndRef} />
              </div>

              {/* Bottom Chat + Mic + DJ + Gift Bar */}
              <div className="p-2.5 bg-slate-950/75 border-t border-white/15 space-y-2.5">
                <form onSubmit={handleSendChat} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder={currentUser ? 'रूम में संदेश लिखें...' : 'चैट करने के लिए लॉगिन करें...'}
                    className="flex-1 px-3.5 py-2 rounded-xl bg-white/10 border border-white/20 text-xs text-white placeholder:text-slate-300 focus:outline-none focus:border-amber-400"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#2874f0] to-violet-600 hover:brightness-110 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>भेजें</span>
                  </button>
                </form>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {mySeat ? (
                      <button
                        type="button"
                        onClick={toggleRealMicrophone}
                        className={`px-3.5 py-2 rounded-xl font-black text-xs flex items-center gap-2 cursor-pointer transition ${
                          micEnabled
                            ? 'bg-emerald-400 hover:bg-emerald-300 text-slate-950 shadow-lg'
                            : 'bg-rose-600 hover:bg-rose-500 text-white'
                        }`}
                      >
                        {micEnabled ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
                        <span>{micEnabled ? 'माइक चालू है' : 'माइक ऑन करें'}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          const empty = activeRoom.seats.find((s) => !s.accId);
                          if (empty) void handleSeatClick(empty);
                        }}
                        className="acc-voice-join-ripple-gold px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-300 via-amber-400 to-orange-400 hover:brightness-105 text-slate-950 font-black text-xs flex items-center gap-2 cursor-pointer"
                      >
                        <Headphones className="w-4 h-4" />
                        <span>{activeRoom.isLocked ? '✋ माइक मांगें' : 'स्टेज सीट लें'}</span>
                      </button>
                    )}

                    <div className="flex items-center gap-1 bg-white/10 rounded-xl p-1 border border-white/15">
                      <Music className="w-3.5 h-3.5 text-amber-300 ml-1" />
                      {(['none', 'chill', 'lofi', 'bollywood', 'party'] as const).map((mood) => (
                        <button
                          key={mood}
                          type="button"
                          onClick={() => handleChangeMusicMood(mood)}
                          className={`px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer transition ${
                            musicMood === mood ? 'bg-amber-400 text-slate-950' : 'text-slate-200 hover:bg-white/10'
                          }`}
                        >
                          {mood === 'none' ? 'DJ ऑफ' : mood.toUpperCase()}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowGiftTray((v) => !v)}
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-pink-500 via-rose-500 to-amber-500 hover:brightness-110 text-white font-black text-xs flex items-center gap-1.5 shadow-lg cursor-pointer"
                  >
                    <Gift className="w-4 h-4" />
                    <span>गिफ्ट ({playerProfile?.coins ?? 0} 🪙)</span>
                  </button>
                </div>

                {showGiftTray && (
                  <div className="p-3 rounded-xl bg-slate-900/95 border border-amber-300/30 space-y-2.5 animate-fadeIn">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-amber-300">🎁 वर्चुअल गिफ्ट चुनें</span>
                      <select
                        value={giftTargetAccId || activeRoom.hostAccId}
                        onChange={(e) => setGiftTargetAccId(e.target.value)}
                        className="bg-slate-950 text-white border border-white/25 rounded-lg px-2 py-1 text-xs"
                      >
                        {activeRoom.seats
                          .filter((s) => s.accId && (!currentUser || s.accId !== currentUser.accId))
                          .map((s) => (
                            <option key={s.accId} value={s.accId!}>
                              प्राप्तकर्ता: {s.fullName}
                            </option>
                          ))}
                        <option value={activeRoom.hostAccId}>होस्ट: {activeRoom.hostName}</option>
                      </select>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                      {PARTY_GIFTS.map((gift) => (
                        <button
                          key={gift.id}
                          type="button"
                          onClick={() => handleSendGift(gift)}
                          className="p-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-center transition cursor-pointer active:scale-95"
                        >
                          <div className="text-2xl">{gift.emoji}</div>
                          <p className="text-[11px] font-bold text-white mt-1 truncate">{gift.name}</p>
                          <p className="text-[10px] text-amber-300 font-mono tabular-nums">
                            {gift.coins} 🪙 · +{gift.xp} XP
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ===========================================================================
  // RENDER LIVE VOICE & PARTY ROOMS LOBBY
  // ===========================================================================
  return (
    <div className="space-y-2.5 sm:space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white p-2.5 sm:p-3.5 rounded-2xl border border-slate-200 shadow-xs">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-sm sm:text-base font-black text-slate-900 truncate">रियल-टाइम वॉइस रूम्स & मल्टीप्लेयर</h3>
            <span
              className={`text-[10px] font-black px-2 py-0.5 rounded-full border flex items-center gap-1 ${
                wsConnected
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-slate-100 text-slate-600 border-slate-200'
              }`}
            >
              <Wifi className="w-2.5 h-2.5" />
              {voiceOnlineCount} ऑनलाइन
            </span>
          </div>
          <p className="text-[10.5px] sm:text-xs text-slate-500 truncate">
            WebRTC लाइव माइक · 8-सीट स्टेज · रूम में साथ खेलें (Spy / Draw / Ludo / Mic Grab)
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => void handleQuickJoinVoiceRoom(categoryFilter === 'all' ? 'party' : categoryFilter)}
            className="acc-voice-join-ripple-gold px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-300 via-amber-400 to-orange-500 hover:brightness-105 text-slate-950 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Zap className="w-3.5 h-3.5" />
            <span>तुरंत जुड़ें</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (!currentUser) {
                onRequireLogin();
                return;
              }
              setShowCreateModal(true);
            }}
            className="px-3 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-[#2874f0] hover:brightness-110 text-white text-xs font-black flex items-center justify-center gap-1 cursor-pointer shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>नया रूम</span>
          </button>
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-1 p-1 bg-slate-100 rounded-xl">
        {CATEGORY_OPTIONS.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setCategoryFilter(cat.id)}
            className={`px-1.5 py-1.5 rounded-lg text-[10px] sm:text-xs font-bold truncate cursor-pointer transition text-center ${
              categoryFilter === cat.id ? 'bg-white text-violet-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Live Rooms Grid */}
      {filteredRooms.length === 0 ? (
        <div className="relative rounded-2xl sm:rounded-3xl overflow-hidden border border-slate-200 shadow-sm">
          <img
            src={castleNightBg}
            alt="ACC Party Stage"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-slate-950/75 via-indigo-950/70 to-slate-950/90" />
          <div className="relative z-10 p-5 sm:p-8 text-center space-y-2.5 text-white">
            <div className="w-11 h-11 rounded-2xl bg-white/15 border border-white/25 text-amber-300 flex items-center justify-center mx-auto backdrop-blur-sm">
              <Radio className="w-6 h-6" />
            </div>
            <h4 className="text-sm sm:text-base font-black text-white">अभी कोई लाइव वॉइस रूम सक्रिय नहीं है</h4>
            <p className="text-[11px] sm:text-xs text-slate-200 max-w-md mx-auto">
              1-क्लिक में अपना लाइव WebRTC वॉइस रूम खोलें — दोस्त जुड़कर माइक पर बात करें और साथ गेम खेलें (+30 XP)!
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => void handleQuickJoinVoiceRoom(categoryFilter === 'all' ? 'party' : categoryFilter)}
                className="acc-voice-join-ripple-gold px-4 py-2 rounded-xl bg-gradient-to-r from-amber-300 via-amber-400 to-orange-500 text-slate-950 text-xs font-black cursor-pointer hover:brightness-110"
              >
                ⚡ 1-क्लिक लाइव वॉइस रूम खोलें
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!currentUser) onRequireLogin();
                  else setShowCreateModal(true);
                }}
                className="px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold cursor-pointer border border-white/25"
              >
                कस्टम थीम रूम बनाएं
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3.5">
          {filteredRooms.map((room) => {
            const occupiedSeats = room.seats.filter((s) => Boolean(s.accId)).length;
            const wp = resolveWallpaper(room);
            return (
              <div
                key={room.id}
                onClick={() => void handleJoinRoom(room)}
                className={`relative rounded-2xl overflow-hidden bg-gradient-to-br ${wp.gradient} text-white p-3.5 shadow-md hover:shadow-xl transition cursor-pointer border border-white/15 flex flex-col justify-between min-h-[145px] group`}
              >
                {wp.imageUrl && (
                  <img
                    src={wp.imageUrl}
                    alt={wp.label}
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/50 to-slate-950/55" />

                <div className="relative z-10">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                    <span className="text-amber-300 flex items-center gap-1">
                      <Sparkles className="w-3 h-3" />
                      {wp.label} · {room.category.toUpperCase()}
                    </span>
                    <span className="tabular-nums text-emerald-300 bg-slate-950/60 px-2 py-0.5 rounded-md">
                      {occupiedSeats}/8 माइक
                    </span>
                  </div>
                  <h4 className="text-base font-black text-white mt-2 truncate leading-snug">{room.title}</h4>
                  <p className="text-xs text-slate-200 mt-0.5 line-clamp-2 leading-snug">{room.topic}</p>
                  {room.activeGameMatchId && (
                    <span className="inline-block mt-1.5 text-[10px] font-black px-2 py-0.5 rounded bg-emerald-500/80 text-white">
                      🎮 लाइव गेम चालू
                    </span>
                  )}
                </div>

                <div className="relative z-10 pt-3 mt-3 border-t border-white/15 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-7 h-7 rounded-full bg-amber-400 text-slate-950 font-black flex items-center justify-center text-[10px] shrink-0 overflow-hidden border border-white/40">
                      {room.hostAvatar ? (
                        <img src={room.hostAvatar} alt={room.hostName} className="w-full h-full object-cover" />
                      ) : (
                        room.hostName.substring(0, 2).toUpperCase()
                      )}
                    </div>
                    <div className="min-w-0">
                      <span className="truncate text-white font-bold block">{room.hostName}</span>
                      <span className="text-[10px] text-slate-300 tabular-nums">{room.listeners.length} श्रोता</span>
                    </div>
                  </div>
                  <span className="acc-voice-join-ripple inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-violet-600 via-fuchsia-600 to-pink-500 text-white font-black text-[11px] shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-300 animate-ping" />
                    <Users className="w-3 h-3" />
                    <span>जुड़ें</span>
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Room Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-[130] bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateRoom}
            className="bg-white rounded-3xl w-full max-w-lg p-5 space-y-4 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900">नया लाइव वॉइस & मल्टीप्लेयर रूम</h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                बंद करें
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">रूम का नाम</label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="उदा. ACC नाइट पार्टी क्लब"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">चर्चा का विषय (Topic)</label>
                <input
                  type="text"
                  maxLength={140}
                  value={newTopic}
                  onChange={(e) => setNewTopic(e.target.value)}
                  placeholder="मस्ती, क्विज़, संगीत और गेमिंग"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">कैटेगरी</label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as PartyRoomCategory)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                  >
                    <option value="party">पार्टी क्लब</option>
                    <option value="music">म्यूज़िक जाम</option>
                    <option value="gaming">गेमिंग चैट</option>
                    <option value="study">स्टडी & करियर</option>
                    <option value="comedy">कॉमेडी & गपशप</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">स्टेज लेआउट मोड</label>
                  <select
                    value={newRoomMode}
                    onChange={(e) => setNewRoomMode(e.target.value as 'stage' | 'heart' | 'celebration' | 'cinema')}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                  >
                    {ROOM_MODES.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label} ({m.desc})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">रूम वॉलपेपर चुनें</label>
                <div className="grid grid-cols-3 gap-2">
                  {ROOM_WALLPAPERS.map((wp) => {
                    const active = newWallpaperId === wp.id;
                    return (
                      <button
                        key={wp.id}
                        type="button"
                        onClick={() => {
                          setNewWallpaperId(wp.id);
                          setNewRoomMode(wp.defaultMode);
                        }}
                        className={`relative h-16 rounded-xl overflow-hidden border-2 text-left transition cursor-pointer ${
                          active ? 'border-violet-600 ring-2 ring-violet-300' : 'border-slate-200 hover:border-slate-400'
                        }`}
                      >
                        {wp.imageUrl ? (
                          <img src={wp.imageUrl} alt={wp.label} className="absolute inset-0 w-full h-full object-cover" />
                        ) : (
                          <div className={`absolute inset-0 bg-gradient-to-br ${wp.gradient}`} />
                        )}
                        <div className="absolute inset-0 bg-black/45 p-1.5 flex flex-col justify-end">
                          <span className="text-[10px] font-black text-white leading-tight truncate">{wp.label}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-600 cursor-pointer"
              >
                रद्द करें
              </button>
              <button
                type="submit"
                disabled={creating}
                className="px-5 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-[#2874f0] hover:brightness-110 text-white text-xs font-black cursor-pointer disabled:opacity-60"
              >
                {creating ? 'बन रहा है...' : 'रूम लाइव करें'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
