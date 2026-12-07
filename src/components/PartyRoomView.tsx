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
} from 'lucide-react';
import {
  Member,
  PartyRoom,
  PartyRoomCategory,
  PartyRoomMessage,
  PartySeat,
  PlayerProfile,
  VoiceSignal,
} from '../types';
import { ClubService, PARTY_GIFTS } from '../services/clubService';
import { StorageService } from '../services/storage';
import { AvatarWith3DFrame } from './AvatarWith3DFrame';
import { SoundFX, startAmbientMusic, stopAmbientMusic } from '../utils/soundFx';
import castleNightBg from '../assets/images/weplay_castle_night_1796290467262.jpg';
import neonHeartBg from '../assets/images/weplay_neon_heart_1796290467631.jpg';
import skyPalaceBg from '../assets/images/weplay_sky_palace_1796290466855.jpg';
import moonOceanBg from '../assets/images/weplay_moon_ocean_1796290467218.jpg';

interface PartyRoomViewProps {
  currentUser: Member | null;
  playerProfile: PlayerProfile | null;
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
    { urls: 'stun:stun4.l.google.com:19302' },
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
  } catch {
    // fallback to Google STUN servers
  }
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
  onRequireLogin,
  onProfileUpdated,
}) => {
  const [rooms, setRooms] = useState<PartyRoom[]>([]);
  const [categoryFilter, setCategoryFilter] = useState<PartyRoomCategory | 'all'>('all');
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);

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

  // WebRTC Voice state
  const [micEnabled, setMicEnabled] = useState(false);
  const [micError, setMicError] = useState('');
  const [isSpeakingLocal, setIsSpeakingLocal] = useState(false);
  const [connectedPeers, setConnectedPeers] = useState<string[]>([]);
  const [speakerVolumeOn, setSpeakerVolumeOn] = useState(true);

  const localStreamRef = useRef<MediaStream | null>(null);
  const peerConnectionsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const remoteAudiosRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const analyserRafRef = useRef<number | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const cinemaIframeRef = useRef<HTMLIFrameElement | null>(null);
  const [cinemaClockSec, setCinemaClockSec] = useState(0);

  useEffect(() => {
    const unsub = ClubService.subscribeToPartyRooms((liveRooms) => {
      setRooms(liveRooms);
    });
    return () => unsub();
  }, []);

  const activeRoom = rooms.find((r) => r.id === activeRoomId) || null;

  useEffect(() => {
    if (!activeRoomId) {
      setMessages([]);
      return;
    }
    const unsub = ClubService.subscribeToPartyMessages(activeRoomId, (msgs) => {
      setMessages(msgs);
    });
    return () => unsub();
  }, [activeRoomId]);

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

  const postCinemaCommand = (func: 'playVideo' | 'pauseVideo' | 'seekTo', args: unknown[] = []) => {
    const iframe = cinemaIframeRef.current;
    if (!iframe || !iframe.contentWindow) return;
    try {
      iframe.contentWindow.postMessage(
        JSON.stringify({ event: 'command', func, args }),
        'https://www.youtube.com'
      );
    } catch {
      // ignore cross-origin postMessage fallback
    }
  };

  useEffect(() => {
    if (!activeRoom || activeRoom.roomMode !== 'cinema' || !activeRoom.cinemaVideoUrl) {
      setCinemaClockSec(0);
      return;
    }
    const syncedSec = computeSyncedCinemaSeconds(activeRoom);
    setCinemaClockSec(syncedSec);
    postCinemaCommand('seekTo', [syncedSec, true]);
    if (activeRoom.cinemaPlaying) {
      postCinemaCommand('playVideo');
    } else {
      postCinemaCommand('pauseVideo');
    }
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
  };

  useEffect(() => {
    return () => {
      cleanupWebRtc();
      stopAmbientMusic();
    };
  }, []);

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
    }

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        const sig: VoiceSignal = {
          id: `sig_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          roomId,
          fromAccId: myAccId,
          toAccId: peerAccId,
          type: 'ice',
          payload: JSON.stringify(event.candidate),
          createdAt: new Date().toISOString(),
        };
        ClubService.sendVoiceSignal(sig);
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
      audioEl.play().catch(() => {});
      setConnectedPeers(Array.from(peerConnectionsRef.current.keys()));
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') {
        setConnectedPeers((prev) => Array.from(new Set([...prev, peerAccId])));
      } else if (pc.connectionState === 'disconnected' || pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        setConnectedPeers((prev) => prev.filter((id) => id !== peerAccId));
      }
    };

    peerConnectionsRef.current.set(peerAccId, pc);
    return pc;
  };

  useEffect(() => {
    if (!activeRoomId || !currentUser) return;
    const myAccId = currentUser.accId;

    const unsub = ClubService.subscribeToVoiceSignals(activeRoomId, myAccId, async (sig) => {
      try {
        const pc = getOrCreatePeerConnection(sig.fromAccId, activeRoomId, myAccId);
        if (sig.type === 'offer') {
          const desc = JSON.parse(sig.payload) as RTCSessionDescriptionInit;
          await pc.setRemoteDescription(new RTCSessionDescription(desc));
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          await ClubService.sendVoiceSignal({
            id: `sig_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            roomId: activeRoomId,
            fromAccId: myAccId,
            toAccId: sig.fromAccId,
            type: 'answer',
            payload: JSON.stringify(answer),
            createdAt: new Date().toISOString(),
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
      } catch (err) {
        console.warn('Voice signal handling error:', err);
      }
    });

    return () => unsub();
  }, [activeRoomId, currentUser?.accId]);

  useEffect(() => {
    remoteAudiosRef.current.forEach((audio) => {
      audio.muted = !speakerVolumeOn;
    });
  }, [speakerVolumeOn]);

  const initiateVoiceMeshWithPeers = async (room: PartyRoom) => {
    if (!currentUser) return;
    const myAccId = currentUser.accId;
    const otherPeers = room.seats
      .map((s) => s.accId)
      .filter((id): id is string => Boolean(id && id !== myAccId));

    for (const peerId of otherPeers) {
      try {
        const pc = getOrCreatePeerConnection(peerId, room.id, myAccId);
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        await ClubService.sendVoiceSignal({
          id: `sig_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          roomId: room.id,
          fromAccId: myAccId,
          toAccId: peerId,
          type: 'offer',
          payload: JSON.stringify(offer),
          createdAt: new Date().toISOString(),
        });
      } catch (err) {
        console.warn('Offer creation error:', err);
      }
    }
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

      const nextSeats = activeRoom.seats.map((s) =>
        s.accId === currentUser.accId ? { ...s, isMuted: true, isSpeaking: false } : s
      );
      await ClubService.savePartyRoom({ ...activeRoom, seats: nextSeats });
      return;
    }

    try {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setMicError('इस ब्राउज़र में लाइव माइक समर्थित नहीं है, आप चैट और सुनने मोड का उपयोग कर सकते हैं।');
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
          if (!senders.find((s) => s.track?.kind === 'audio')) {
            pc.addTrack(track, stream);
          }
        });
      });

      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AudioCtx();
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        const dataArray = new Uint8Array(analyser.frequencyBinCount);
        const checkLevel = () => {
          if (!localStreamRef.current) return;
          analyser.getByteFrequencyData(dataArray);
          const avg = dataArray.reduce((a, b) => a + b, 0) / dataArray.length;
          setIsSpeakingLocal(avg > 18);
          analyserRafRef.current = requestAnimationFrame(checkLevel);
        };
        checkLevel();
      } catch {}

      const nextSeats = activeRoom.seats.map((s) =>
        s.accId === currentUser.accId ? { ...s, isMuted: false } : s
      );
      await ClubService.savePartyRoom({ ...activeRoom, seats: nextSeats });
      await initiateVoiceMeshWithPeers(activeRoom);
    } catch {
      setMicError('माइक की अनुमति नहीं मिली — आप सुनने (Listener) और चैट मोड में जुड़े हैं।');
      setMicEnabled(false);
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
    try {
      const roomId = `room_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const myLevel = playerProfile?.level || 1;
      const wp = ROOM_WALLPAPERS.find((w) => w.id === newWallpaperId) || ROOM_WALLPAPERS[0];
      const seats: PartySeat[] = Array.from({ length: 8 }, (_, idx) =>
        idx === 0
          ? {
              seatIndex: 0,
              accId: currentUser.accId,
              fullName: currentUser.fullName,
              avatarUrl: currentUser.avatarUrl || null,
              avatarFrame: currentUser.avatarFrame || 'acc_medallion',
              level: myLevel,
              isMuted: true,
              joinedAt: new Date().toISOString(),
            }
          : {
              seatIndex: idx,
              accId: null,
              fullName: null,
              avatarUrl: null,
              isMuted: true,
            }
      );

      const room: PartyRoom = {
        id: roomId,
        title: newTitle.trim().slice(0, 100),
        topic: (newTopic.trim() || 'दोस्ती, गेमिंग, म्यूज़िक और लाइव वॉइस पार्टी').slice(0, 200),
        category: newCategory,
        hostAccId: currentUser.accId,
        hostName: currentUser.fullName,
        hostAvatar: currentUser.avatarUrl || '',
        themeGradient: wp.gradient,
        wallpaperId: wp.id,
        roomMode: newRoomMode,
        cinemaVideoUrl: '',
        seats,
        listeners: [
          { accId: currentUser.accId, fullName: currentUser.fullName, level: myLevel, joinedAt: new Date().toISOString() },
        ],
        isActive: true,
        isLocked: false,
        activeMusicMood: 'none',
        totalGiftsCoins: 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      const saved = await ClubService.savePartyRoom(room);
      if (saved) {
        await ClubService.sendPartyMessage({
          id: `pmsg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          roomId,
          senderAccId: currentUser.accId,
          senderName: currentUser.fullName,
          senderLevel: myLevel,
          type: 'system',
          text: `${currentUser.fullName} ने "${wp.label}" थीम के साथ नया पार्टी रूम शुरू किया! (+30 XP)`,
          timestamp: new Date().toISOString(),
        });
        const { profile } = await ClubService.awardXpAndCoins(currentUser, 30, 10, { voiceMinutes: 1 }, 'voice_host');
        onProfileUpdated(profile);
        setShowCreateModal(false);
        setNewTitle('');
        setNewTopic('');
        setActiveRoomId(roomId);
        SoundFX.win();
      }
    } finally {
      setCreating(false);
    }
  };

  const handleJoinRoom = async (room: PartyRoom) => {
    setActiveRoomId(room.id);
    SoundFX.tap();
    if (!currentUser) return;
    const myLevel = playerProfile?.level || 1;
    const alreadyListener = room.listeners.some((l) => l.accId === currentUser.accId);
    if (!alreadyListener) {
      const nextListeners = [
        ...room.listeners.slice(-98),
        { accId: currentUser.accId, fullName: currentUser.fullName, level: myLevel, joinedAt: new Date().toISOString() },
      ];
      await ClubService.savePartyRoom({ ...room, listeners: nextListeners });
      await ClubService.sendPartyMessage({
        id: `pmsg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        roomId: room.id,
        senderAccId: currentUser.accId,
        senderName: currentUser.fullName,
        senderLevel: myLevel,
        type: 'system',
        text: `${currentUser.fullName} रूम में शामिल हुए`,
        timestamp: new Date().toISOString(),
      });
    }
  };

  const handleLeaveRoom = async () => {
    cleanupWebRtc();
    stopAmbientMusic();
    setShowThemePicker(false);
    setShowGiftTray(false);
    if (activeRoom && currentUser) {
      const nextSeats = activeRoom.seats.map((s) =>
        s.accId === currentUser.accId ? { seatIndex: s.seatIndex, accId: null, fullName: null, avatarUrl: null, isMuted: true } : s
      );
      const nextListeners = activeRoom.listeners.filter((l) => l.accId !== currentUser.accId);
      await ClubService.savePartyRoom({ ...activeRoom, seats: nextSeats, listeners: nextListeners });
    }
    setActiveRoomId(null);
  };

  const handleSeatClick = async (seat: PartySeat) => {
    if (!currentUser || !activeRoom) {
      onRequireLogin();
      return;
    }
    if (seat.accId === currentUser.accId) {
      if (micEnabled) await toggleRealMicrophone();
      const nextSeats = activeRoom.seats.map((s) =>
        s.seatIndex === seat.seatIndex
          ? { seatIndex: s.seatIndex, accId: null, fullName: null, avatarUrl: null, isMuted: true }
          : s
      );
      await ClubService.savePartyRoom({ ...activeRoom, seats: nextSeats });
      SoundFX.tap();
      return;
    }

    if (seat.accId) {
      setGiftTargetAccId(seat.accId);
      setShowGiftTray(true);
      return;
    }

    if (activeRoom.isLocked && activeRoom.hostAccId !== currentUser.accId) {
      setMicError('होस्ट ने माइक सीट्स लॉक की हुई हैं।');
      return;
    }

    const myLevel = playerProfile?.level || 1;
    const nextSeats = activeRoom.seats.map((s) => {
      if (s.accId === currentUser.accId) {
        return { seatIndex: s.seatIndex, accId: null, fullName: null, avatarUrl: null, isMuted: true };
      }
      if (s.seatIndex === seat.seatIndex) {
        return {
          seatIndex: s.seatIndex,
          accId: currentUser.accId,
          fullName: currentUser.fullName,
          avatarUrl: currentUser.avatarUrl || null,
          avatarFrame: currentUser.avatarFrame || 'acc_medallion',
          level: myLevel,
          isMuted: !micEnabled,
          joinedAt: new Date().toISOString(),
        };
      }
      return s;
    });
    await ClubService.savePartyRoom({ ...activeRoom, seats: nextSeats });
    SoundFX.tap();
    await initiateVoiceMeshWithPeers({ ...activeRoom, seats: nextSeats });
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
    await ClubService.sendPartyMessage({
      id: `pmsg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      roomId: activeRoom.id,
      senderAccId: currentUser.accId,
      senderName: currentUser.fullName,
      senderLevel: playerProfile?.level || 1,
      type: 'chat',
      text,
      timestamp: new Date().toISOString(),
    });
    SoundFX.tap();
  };

  const handleSendReaction = async (emoji: string) => {
    if (!currentUser || !activeRoom) {
      onRequireLogin();
      return;
    }
    SoundFX.tap();
    await ClubService.sendPartyMessage({
      id: `pmsg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      roomId: activeRoom.id,
      senderAccId: currentUser.accId,
      senderName: currentUser.fullName,
      senderLevel: playerProfile?.level || 1,
      type: 'reaction',
      text: emoji,
      timestamp: new Date().toISOString(),
    });
  };

  const handleSendGift = async (gift: typeof PARTY_GIFTS[number]) => {
    if (!currentUser || !activeRoom) {
      onRequireLogin();
      return;
    }
    const currentCoins = playerProfile?.coins || 0;
    if (currentCoins < gift.coins) {
      setMicError(`आपके पास पर्याप्त कॉइन्स नहीं हैं (ज़रूरत: ${gift.coins} 🪙, आपके पास: ${currentCoins} 🪙)। गेम जीतकर या डेली चेक-इन से कॉइन्स कमाएं!`);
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
      await ClubService.creditOtherPlayerGift(targetAccId, targetName, Math.round(gift.xp * 0.5), Math.round(gift.coins * 0.4));
    }

    await ClubService.savePartyRoom({
      ...activeRoom,
      totalGiftsCoins: (activeRoom.totalGiftsCoins || 0) + gift.coins,
    });

    await ClubService.sendPartyMessage({
      id: `pmsg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      roomId: activeRoom.id,
      senderAccId: currentUser.accId,
      senderName: currentUser.fullName,
      senderLevel: profile.level,
      type: 'gift',
      text: `${currentUser.fullName} ने ${targetName} को ${gift.emoji} ${gift.name} गिफ्ट भेजा!`,
      giftName: gift.name,
      giftEmoji: gift.emoji,
      giftCoins: gift.coins,
      targetAccId,
      timestamp: new Date().toISOString(),
    });

    SoundFX.gift();
    try {
      confetti({ particleCount: 55, spread: 65, origin: { y: 0.7 } });
    } catch {}
    setShowGiftTray(false);
  };

  const handleChangeMusicMood = async (mood: 'none' | 'chill' | 'lofi' | 'bollywood' | 'party') => {
    setMusicMood(mood);
    if (speakerVolumeOn && mood !== 'none') startAmbientMusic(mood);
    else stopAmbientMusic();

    if (activeRoom && currentUser && activeRoom.hostAccId === currentUser.accId) {
      await ClubService.savePartyRoom({ ...activeRoom, activeMusicMood: mood });
    }
  };

  const handleUpdateRoomTheme = async (wallpaperId: string, mode?: 'stage' | 'heart' | 'celebration' | 'cinema') => {
    if (!activeRoom || !currentUser || activeRoom.hostAccId !== currentUser.accId) return;
    const wp = ROOM_WALLPAPERS.find((w) => w.id === wallpaperId) || ROOM_WALLPAPERS[0];
    const nextMode = mode || activeRoom.roomMode || wp.defaultMode;
    await ClubService.savePartyRoom({
      ...activeRoom,
      wallpaperId: wp.id,
      themeGradient: wp.gradient,
      roomMode: nextMode,
    });
    await ClubService.sendPartyMessage({
      id: `pmsg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      roomId: activeRoom.id,
      senderAccId: currentUser.accId,
      senderName: currentUser.fullName,
      senderLevel: playerProfile?.level || 1,
      type: 'system',
      text: `🎨 होस्ट ने रूम वॉलपेपर बदलकर "${wp.label}" किया`,
      timestamp: new Date().toISOString(),
    });
    SoundFX.tap();
  };

  const handleUpdateRoomMode = async (mode: 'stage' | 'heart' | 'celebration' | 'cinema') => {
    if (!activeRoom || !currentUser || activeRoom.hostAccId !== currentUser.accId) return;
    await ClubService.savePartyRoom({ ...activeRoom, roomMode: mode });
    SoundFX.tap();
  };

  const handleSaveCinemaVideo = async (rawUrl: string) => {
    if (!activeRoom || !currentUser || activeRoom.hostAccId !== currentUser.accId) return;
    const embed = extractYouTubeEmbedUrl(rawUrl);
    if (rawUrl.trim() && !embed) {
      setMicError('कृपया मान्य YouTube वीडियो लिंक (youtube.com या youtu.be) डालें।');
      return;
    }
    await ClubService.savePartyRoom({
      ...activeRoom,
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
    await ClubService.savePartyRoom({
      ...activeRoom,
      roomMode: 'cinema',
      cinemaPlaying: playing,
      cinemaSeconds: targetSec,
      cinemaUpdatedAt: new Date().toISOString(),
    });
    postCinemaCommand('seekTo', [targetSec, true]);
    postCinemaCommand(playing ? 'playVideo' : 'pauseVideo');
    SoundFX.tap();
  };

  const handleToggleRoomLock = async () => {
    if (!activeRoom || !currentUser || activeRoom.hostAccId !== currentUser.accId) return;
    await ClubService.savePartyRoom({ ...activeRoom, isLocked: !activeRoom.isLocked });
  };

  const handleCloseRoom = async () => {
    if (!activeRoom || !currentUser || activeRoom.hostAccId !== currentUser.accId) return;
    cleanupWebRtc();
    stopAmbientMusic();
    await ClubService.savePartyRoom({ ...activeRoom, isActive: false });
    setActiveRoomId(null);
  };

  const staleCutoffMs = Date.now() - 24 * 3600 * 1000;
  const filteredRooms = rooms.filter((r) => {
    if (categoryFilter !== 'all' && r.category !== categoryFilter) return false;
    const ts = Date.parse(r.updatedAt || r.createdAt || '');
    const occupied = (r.seats || []).filter((s) => Boolean(s.accId)).length;
    if (Number.isFinite(ts) && ts < staleCutoffMs && occupied === 0 && (r.listeners || []).length === 0) {
      return false;
    }
    return true;
  });
  const mySeat = activeRoom?.seats.find((s) => s.accId && currentUser && s.accId === currentUser.accId);

  const renderSeatTile = (seat: PartySeat, compact = false, isTopCrown = false) => {
    if (!activeRoom) return null;
    const isMe = Boolean(currentUser && seat.accId === currentUser.accId);
    const isHostSeat = seat.accId === activeRoom.hostAccId || seat.seatIndex === 0;
    const isSpeaking = isMe ? isSpeakingLocal && micEnabled : Boolean(seat.accId && !seat.isMuted);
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
              ? 'bg-slate-950/55 border border-emerald-400 shadow-[0_0_24px_rgba(16,185,129,0.45)] backdrop-blur-sm'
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
              } rounded-full bg-white/15 border border-white/30 flex items-center justify-center text-white/75 group-hover:text-white group-hover:scale-105 transition`}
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

        <p className="mt-1.5 text-[11px] font-bold text-white truncate max-w-[92px] drop-shadow-sm">
          {seat.accId ? (isMe ? `${seat.fullName} (आप)` : seat.fullName) : `सीट #${seat.seatIndex + 1}`}
        </p>
        <p className="text-[10px] text-amber-200 font-semibold truncate max-w-[92px] tabular-nums">
          {seat.accId
            ? `${seat.accId === activeRoom.hostAccId ? 'Owner · ' : ''}LV.${seat.level || 1}${isPeerConnected ? ' · Live' : ''}`
            : activeRoom.isLocked
            ? 'लॉक'
            : 'माइक लें'}
        </p>
      </button>
    );
  };

  // ===========================================================================
  // RENDER ACTIVE WEPLAY VOICE PARTY ROOM WITH FULL HD WALLPAPER STAGE
  // ===========================================================================
  if (activeRoom) {
    const wp = resolveWallpaper(activeRoom);
    const roomMode = activeRoom.roomMode || wp.defaultMode || 'stage';
    const isHost = Boolean(currentUser && currentUser.accId === activeRoom.hostAccId);
    const youtubeEmbedUrl = extractYouTubeEmbedUrl(activeRoom.cinemaVideoUrl);

    return (
      <div className="space-y-3">
        {/* Main Full-Bleed Wallpaper Party Stage */}
        <div
          className={`relative rounded-3xl overflow-hidden bg-gradient-to-br ${wp.gradient} text-white shadow-2xl border border-slate-200/20`}
        >
          {/* Full HD Wallpaper Background Layer */}
          {wp.imageUrl && (
            <img
              src={wp.imageUrl}
              alt={wp.label}
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover select-none pointer-events-none"
            />
          )}
          {/* Contrast Scrim */}
          <div className={`absolute inset-0 ${wp.scrimClass} pointer-events-none`} />

          {/* Foreground Interactive Stage Content */}
          <div className="relative z-10 p-3.5 sm:p-5 flex flex-col gap-4">
            {/* Top WePlay Room Bar */}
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
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums text-white/90">{activeRoom.listeners.length} श्रोता</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums text-amber-300">🎁 {activeRoom.totalGiftsCoins || 0} 🪙</span>
                  </div>
                  <p className="text-[11px] text-slate-200/90 truncate mt-0.5">{activeRoom.topic}</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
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
                      onClick={handleToggleRoomLock}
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
                      रूम बंद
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

            {/* Live Theme, Wallpaper & Layout Switcher (Host Only) */}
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
                      onClick={() => handleUpdateRoomMode(m.id)}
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

            {/* CINEMA MODE PLAYER (WePlay Watch-Together YouTube Screen + Playback Time-Sync) */}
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
                                  <span>पॉज़ सिंक</span>
                                </>
                              ) : (
                                <>
                                  <Play className="w-3 h-3" />
                                  <span>प्ले सिंक</span>
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSyncCinemaPlayback(true, 0)}
                              className="px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white font-bold flex items-center gap-1 cursor-pointer"
                              title="शुरू से सिंक करें"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>0:00</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSyncCinemaPlayback(true, cinemaClockSec + 30)}
                              className="px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white font-bold cursor-pointer"
                            >
                              +30s
                            </button>
                            <button
                              type="button"
                              onClick={() => setShowVideoInput((v) => !v)}
                              className="px-3 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black cursor-pointer"
                            >
                              वीडियो बदलें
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
                            <span>टाइम सिंक करें</span>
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
                    <div>
                      <p className="text-sm font-black text-white">पूरे रूम के साथ एक साथ YouTube वीडियो देखें व चैट करें</p>
                      <p className="text-xs text-slate-300 mt-0.5">
                        {isHost
                          ? 'नीचे "वीडियो जोड़ें" दबाकर कोई भी YouTube लिंक लगाएं'
                          : 'होस्ट जल्द ही रूम में सिनेमा वीडियो शुरू करेंगे'}
                      </p>
                    </div>
                    {isHost && (
                      <div className="flex flex-wrap items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => setShowVideoInput(true)}
                          className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black cursor-pointer shadow"
                        >
                          + वीडियो जोड़ें (Add Video)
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
                      placeholder="YouTube लिंक पेस्ट करें (उदा. https://youtu.be/...)"
                      className="flex-1 min-w-[200px] px-3 py-2 rounded-xl bg-slate-950 border border-white/20 text-xs text-white focus:outline-none focus:border-amber-400"
                    />
                    <button
                      type="button"
                      onClick={() => handleSaveCinemaVideo(videoUrlDraft)}
                      className="px-4 py-2 rounded-xl bg-amber-400 text-slate-950 text-xs font-black cursor-pointer"
                    >
                      वीडियो चलाएं
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowVideoInput(false)}
                      className="px-3 py-2 rounded-xl bg-white/10 text-white text-xs font-bold cursor-pointer"
                    >
                      रद्द
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* 8-SEAT VOICE STAGE IN 4 WEPLAY MODES */}
            {roomMode === 'stage' && (
              <div className="space-y-3 py-1">
                {/* Top Owner Crown Seat */}
                <div className="flex justify-center">{renderSeatTile(activeRoom.seats[0], false, true)}</div>
                {/* Remaining 7 Guest Mic Seats */}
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

            {/* Translucent Floating Live Party Chat (Overlay on Wallpaper, Just Like WePlay!) */}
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

              <div className="h-44 sm:h-52 overflow-y-auto p-3 space-y-1.5">
                {messages.length === 0 ? (
                  <p className="text-center text-xs text-slate-300/80 py-10">
                    पार्टी रूम में आपका स्वागत है! बातचीत शुरू करने के लिए नीचे संदेश लिखें।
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

              {/* Bottom Chat + Controls Dock */}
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

                {/* Mic + DJ Beat + Gift Controls Bar */}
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
                          if (empty) handleSeatClick(empty);
                        }}
                        className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs flex items-center gap-2 cursor-pointer"
                      >
                        <Headphones className="w-4 h-4" />
                        <span>स्टेज सीट लें</span>
                      </button>
                    )}

                    {/* DJ Ambient Beat Selector */}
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
                    <span>गिफ्ट ({playerProfile?.coins ?? 500} 🪙)</span>
                  </button>
                </div>

                {/* Virtual Gift Tray */}
                {showGiftTray && (
                  <div className="p-3 rounded-xl bg-slate-900/95 border border-amber-300/30 space-y-2.5 animate-fadeIn">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-amber-300">🎁 वर्चुअल गिफ्ट चुनें (XP व रैंक बढ़ाएं)</span>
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
  // RENDER WEPLAY PARTY ROOM LOBBY WITH WALLPAPER PREVIEW CARDS
  // ===========================================================================
  return (
    <div className="space-y-2.5 sm:space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white p-2.5 sm:p-3.5 rounded-2xl border border-slate-200 shadow-xs">
        <div className="min-w-0">
          <h3 className="text-sm sm:text-base font-black text-slate-900 truncate">पार्टी क्लब व लाइव वॉइस रूम्स</h3>
          <p className="text-[10.5px] sm:text-xs text-slate-500 truncate">
            HD वॉलपेपर · 8-सीट लाइव वॉइस · YouTube सिनेमा & DJ
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (!currentUser) {
              onRequireLogin();
              return;
            }
            setShowCreateModal(true);
          }}
          className="px-3 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-[#2874f0] hover:brightness-110 text-white text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer shrink-0 shadow-sm"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>नया रूम बनाएं</span>
        </button>
      </div>

      {/* Category Filter Tabs */}
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-1 p-1 bg-slate-100 rounded-xl">
        {CATEGORY_OPTIONS.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setCategoryFilter(cat.id)}
            className={`px-1.5 py-1.5 rounded-lg text-[10px] sm:text-xs font-bold truncate cursor-pointer transition text-center ${
              categoryFilter === cat.id
                ? 'bg-white text-violet-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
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
            <h4 className="text-sm sm:text-base font-black text-white">अभी कोई लाइव पार्टी रूम खुला नहीं है</h4>
            <p className="text-[11px] sm:text-xs text-slate-200 max-w-md mx-auto">
              HD वॉलपेपर थीम में से चुनकर अपना लाइव पार्टी रूम शुरू करें, माइक ऑन करें और दोस्तों को बुलाएं (+30 XP बोनस)।
            </p>
            <button
              type="button"
              onClick={() => {
                if (!currentUser) onRequireLogin();
                else setShowCreateModal(true);
              }}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 text-xs font-black cursor-pointer shadow-lg hover:brightness-110"
            >
              पहला पार्टी रूम शुरू करें
            </button>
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
                onClick={() => handleJoinRoom(room)}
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
                  <h4 className="text-base font-black text-white mt-2 line-clamp-1">{room.title}</h4>
                  <p className="text-xs text-slate-200 mt-0.5 line-clamp-2">{room.topic}</p>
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
                  <span className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white font-black text-[11px] shrink-0 shadow">
                    <Users className="w-3 h-3 inline mr-1" />
                    जुड़ें
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Room Modal with Visual Wallpaper & Mode Picker */}
      {showCreateModal && (
        <div className="fixed inset-0 z-[130] bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateRoom}
            className="bg-white rounded-3xl w-full max-w-lg p-5 space-y-4 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900">नया WePlay पार्टी व वॉइस रूम बनाएं</h3>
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

              {/* Visual Wallpaper Selector */}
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
