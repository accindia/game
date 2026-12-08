import React, { useState, useEffect } from 'react';
import {
  Radio,
  Gamepad2,
  Trophy,
  Lock,
  Unlock,
  Power,
  RefreshCw,
  Search,
  Edit3,
  Save,
  X,
  Trash2,
  Coins,
  Zap,
  Server,
  CheckCircle2,
  Users,
} from 'lucide-react';
import { MultiplayerGameMatch, PartyRoom, PlayerProfile, SiteConfig } from '../types';
import { ClubService } from '../services/clubService';
import { StorageService } from '../services/storage';
import { FirestoreService } from '../services/firestore';
import { apiUrl, isJsonResponse, probeBackendHealth } from '../utils/apiBase';

interface AdminClubModerationTabProps {
  onActionSuccess: (msg: string) => void;
}

export const AdminClubModerationTab: React.FC<AdminClubModerationTabProps> = ({ onActionSuccess }) => {
  const [matches, setMatches] = useState<MultiplayerGameMatch[]>([]);
  const [players, setPlayers] = useState<PlayerProfile[]>([]);
  const [subTab, setSubTab] = useState<'rooms' | 'matches' | 'players' | 'webrtc'>('rooms');
  const [searchQuery, setSearchQuery] = useState('');
  const [roomStatusFilter, setRoomStatusFilter] = useState<'all' | 'active' | 'closed'>('all');
  const [cleaningUp, setCleaningUp] = useState(false);

  // Player inline editor state
  const [editingPlayerAccId, setEditingPlayerAccId] = useState<string | null>(null);
  const [editCoins, setEditCoins] = useState<number>(0);
  const [editXp, setEditXp] = useState<number>(0);
  const [editWins, setEditWins] = useState<number>(0);
  const [editStreak, setEditStreak] = useState<number>(1);
  const [savingPlayer, setSavingPlayer] = useState(false);

  // WebRTC TURN Relay config state
  const [siteConfig, setSiteConfig] = useState<SiteConfig>(() => StorageService.getSiteConfig());
  const [turnUrl, setTurnUrl] = useState<string>(siteConfig.webrtcTurnUrl || '');
  const [turnUser, setTurnUser] = useState<string>(siteConfig.webrtcTurnUsername || '');
  const [turnCred, setTurnCred] = useState<string>(siteConfig.webrtcTurnCredential || '');

  const [wsRooms, setWsRooms] = useState<PartyRoom[]>([]);
  const [fsRooms, setFsRooms] = useState<PartyRoom[]>([]);
  const rooms = React.useMemo(() => {
    const map = new Map<string, PartyRoom>();
    wsRooms.forEach((r) => map.set(r.id, r));
    fsRooms.forEach((r) => {
      if (!map.has(r.id)) map.set(r.id, r);
    });
    return Array.from(map.values()).sort((a, b) =>
      (b.updatedAt || b.createdAt).localeCompare(a.updatedAt || a.createdAt)
    );
  }, [wsRooms, fsRooms]);

  useEffect(() => {
    let closed = false;
    let timer: ReturnType<typeof setInterval> | null = null;
    const fetchLiveWsRooms = async () => {
      try {
        const resp = await fetch(apiUrl('/api/voice/rooms?all=1'));
        if (resp.ok && isJsonResponse(resp)) {
          const data = await resp.json();
          if (!closed && data?.ok && Array.isArray(data.rooms)) {
            setWsRooms(data.rooms);
          }
        }
      } catch {
        // fallback to Firestore rooms only
      }
    };
    probeBackendHealth().then((available) => {
      if (closed || !available) return;
      void fetchLiveWsRooms();
      timer = setInterval(fetchLiveWsRooms, 5000);
    });
    const unsubRooms = ClubService.subscribeToAllPartyRooms(setFsRooms);
    const unsubMatches = ClubService.subscribeToGameMatches(setMatches);
    const unsubPlayers = ClubService.subscribeToAllPlayerProfiles(setPlayers);
    return () => {
      closed = true;
      if (timer) clearInterval(timer);
      unsubRooms();
      unsubMatches();
      unsubPlayers();
    };
  }, []);

  const handleCleanupStale = async () => {
    setCleaningUp(true);
    try {
      const res = await ClubService.cleanupStaleClubData(24);
      onActionSuccess(
        `क्लब क्लीनअप पूर्ण: ${res.closedRooms} निष्क्रिय वॉइस रूम्स व ${res.finishedMatches} पुराने मैच बंद किए गए।`
      );
    } finally {
      setCleaningUp(false);
    }
  };

  const handleToggleRoomLock = async (room: PartyRoom) => {
    const isWsRoom = room.id.startsWith('room_') && wsRooms.some((r) => r.id === room.id);
    if (isWsRoom) {
      try {
        const resp = await fetch(apiUrl(`/api/voice/rooms/${encodeURIComponent(room.id)}/settings`), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ adminOverride: true, patch: { isLocked: !room.isLocked } }),
        });
        if (resp.ok && isJsonResponse(resp)) {
          const data = await resp.json();
          if (data?.room) setWsRooms((prev) => prev.map((r) => (r.id === room.id ? data.room : r)));
          onActionSuccess(`रूम "${room.title}" को ${!room.isLocked ? 'लॉक' : 'अनलॉक'} किया गया।`);
          return;
        }
      } catch {}
    }
    const ok = await ClubService.adminToggleRoomLock(room, !room.isLocked);
    if (ok) {
      onActionSuccess(`रूम "${room.title}" को ${!room.isLocked ? 'लॉक' : 'अनलॉक'} किया गया।`);
    }
  };

  const handleToggleRoomActive = async (room: PartyRoom) => {
    const isWsRoom = room.id.startsWith('room_') && wsRooms.some((r) => r.id === room.id);
    if (isWsRoom) {
      try {
        const resp = await fetch(apiUrl(`/api/voice/rooms/${encodeURIComponent(room.id)}/settings`), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ adminOverride: true, patch: { isActive: !room.isActive } }),
        });
        if (resp.ok && isJsonResponse(resp)) {
          const data = await resp.json();
          if (data?.room) setWsRooms((prev) => prev.map((r) => (r.id === room.id ? data.room : r)));
          onActionSuccess(`रूम "${room.title}" ${room.isActive ? 'बंद' : 'पुनः सक्रिय'} किया गया।`);
          return;
        }
      } catch {}
    }
    const ok = room.isActive
      ? await ClubService.adminClosePartyRoom(room)
      : await ClubService.adminReopenPartyRoom(room);
    if (ok) {
      onActionSuccess(`रूम "${room.title}" ${room.isActive ? 'बंद' : 'पुनः सक्रिय'} किया गया।`);
    }
  };

  const handleFinishMatch = async (match: MultiplayerGameMatch) => {
    const ok = await ClubService.adminFinishGameMatch(match);
    if (ok) {
      onActionSuccess(`मैच "${match.title}" सफलतापूर्वक समाप्त किया गया।`);
    }
  };

  const startEditPlayer = (p: PlayerProfile) => {
    setEditingPlayerAccId(p.accId);
    setEditCoins(p.coins);
    setEditXp(p.xp);
    setEditWins(p.wins || 0);
    setEditStreak(p.streakDays || 1);
  };

  const handleSavePlayer = async (p: PlayerProfile) => {
    setSavingPlayer(true);
    try {
      await ClubService.adminUpdatePlayerProfile(p, {
        coins: editCoins,
        xp: editXp,
        wins: editWins,
        streakDays: editStreak,
      });
      setEditingPlayerAccId(null);
      onActionSuccess(`खिलाड़ी ${p.fullName} (${p.accId}) की प्रोफ़ाइल अपडेट हो गई!`);
    } finally {
      setSavingPlayer(false);
    }
  };

  const handleSaveTurnConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    const updated = StorageService.updateSiteConfig({
      webrtcTurnUrl: turnUrl.trim(),
      webrtcTurnUsername: turnUser.trim(),
      webrtcTurnCredential: turnCred.trim(),
    });
    setSiteConfig(updated);
    await FirestoreService.saveSiteConfig(updated).catch(() => false);
    onActionSuccess('WebRTC TURN सर्वर सेटिंग्स सफलतापूर्वक सहेजी गईं!');
  };

  const q = searchQuery.trim().toLowerCase();
  const filteredRooms = rooms.filter((r) => {
    if (roomStatusFilter === 'active' && !r.isActive) return false;
    if (roomStatusFilter === 'closed' && r.isActive) return false;
    if (!q) return true;
    return (
      r.title.toLowerCase().includes(q) ||
      r.hostName.toLowerCase().includes(q) ||
      r.hostAccId.toLowerCase().includes(q)
    );
  });

  const filteredMatches = matches.filter((m) => {
    if (!q) return true;
    return (
      m.title.toLowerCase().includes(q) ||
      m.hostName.toLowerCase().includes(q) ||
      m.gameType.toLowerCase().includes(q)
    );
  });

  const filteredPlayers = players.filter((p) => {
    if (!q) return true;
    return p.fullName.toLowerCase().includes(q) || p.accId.toLowerCase().includes(q);
  });

  const activeRoomsCount = rooms.filter((r) => r.isActive).length;
  const openMatchesCount = matches.filter((m) => m.status !== 'finished').length;

  return (
    <div className="space-y-5 animate-fadeIn">
      {/* Header Summary + Cleanup Action */}
      <div className="bg-gradient-to-r from-indigo-900 via-violet-900 to-slate-900 text-white rounded-2xl p-4 sm:p-5 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded bg-amber-400/20 text-amber-300 border border-amber-300/30">
            WePlay Party Club & Games Moderation
          </span>
          <h3 className="text-lg sm:text-xl font-black font-display">
            क्लब, लाइव वॉइस रूम्स, गेम्स व प्लेयर ग्रोथ नियंत्रण
          </h3>
          <p className="text-xs text-indigo-200">
            लाइव वॉइस रूम लॉक/बंद करें, अटके हुए गेम मैच खत्म करें, प्लेयर Coins/XP एडिट करें और TURN रिले सेट करें।
          </p>
        </div>

        <button
          type="button"
          onClick={handleCleanupStale}
          disabled={cleaningUp}
          className="px-4 py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs rounded-xl shadow-md flex items-center gap-2 shrink-0 cursor-pointer disabled:opacity-60 transition"
        >
          <Trash2 className="w-4 h-4" />
          <span>{cleaningUp ? 'साफ़ हो रहा है...' : '24h पुराने निष्क्रिय रूम/मैच साफ़ करें'}</span>
        </button>
      </div>

      {/* Quick Counters */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white border border-gray-200 rounded-xl p-3.5 shadow-xs">
          <span className="text-[11px] text-slate-500 font-bold block">सक्रिय वॉइस रूम्स</span>
          <strong className="text-xl font-black text-indigo-700 font-mono tabular-nums">{activeRoomsCount}</strong>
          <span className="text-[10px] text-slate-400 block">कुल {rooms.length} रूम रिकॉर्ड</span>
        </div>
        <div className="bg-white border border-gray-200 rounded-xl p-3.5 shadow-xs">
          <span className="text-[11px] text-slate-500 font-bold block">ओपन / लाइव गेम मैच</span>
          <strong className="text-xl font-black text-emerald-700 font-mono tabular-nums">{openMatchesCount}</strong>
          <span className="text-[10px] text-slate-400 block">कुल {matches.length} मैच लॉग्स</span>
        </div>
        <div className="bg-white border border-gray-200 rounded-xl p-3.5 shadow-xs">
          <span className="text-[11px] text-slate-500 font-bold block">रजिस्टर्ड गेमर्स</span>
          <strong className="text-xl font-black text-amber-600 font-mono tabular-nums">{players.length}</strong>
          <span className="text-[10px] text-slate-400 block">XP व लेवल लीडरबोर्ड</span>
        </div>
        <div className="bg-white border border-gray-200 rounded-xl p-3.5 shadow-xs">
          <span className="text-[11px] text-slate-500 font-bold block">WebRTC रिले मोड</span>
          <strong className="text-sm font-black text-slate-800 block mt-1">
            {siteConfig.webrtcTurnUrl ? 'Multi-STUN + TURN' : '5x Google STUN'}
          </strong>
          <span className="text-[10px] text-slate-400 block">लाइव ऑडियो कॉल नेटवर्क</span>
        </div>
      </div>

      {/* Sub-Tabs & Search */}
      <div className="bg-white border border-gray-200 rounded-xl p-3 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'rooms', label: `🎙️ वॉइस रूम्स (${rooms.length})`, icon: <Radio className="w-3.5 h-3.5" /> },
            { id: 'matches', label: `🎮 गेम मैच (${matches.length})`, icon: <Gamepad2 className="w-3.5 h-3.5" /> },
            { id: 'players', label: `🏆 प्लेयर Coins/XP (${players.length})`, icon: <Trophy className="w-3.5 h-3.5" /> },
            { id: 'webrtc', label: '🌐 TURN रिले सेटिंग', icon: <Server className="w-3.5 h-3.5" /> },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id as typeof subTab)}
              className={`px-3 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition ${
                subTab === t.id
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          ))}
        </div>

        {subTab !== 'webrtc' && (
          <div className="relative min-w-[220px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="रूम, गेम या ACC ID खोजें..."
              className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-gray-200 rounded-lg text-xs text-slate-900 focus:outline-none focus:border-indigo-500"
            />
          </div>
        )}
      </div>

      {/* SUBTAB 1: VOICE ROOMS MODERATION */}
      {subTab === 'rooms' && (
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-xs">
            {(['all', 'active', 'closed'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setRoomStatusFilter(st)}
                className={`px-3 py-1 rounded-lg font-bold cursor-pointer ${
                  roomStatusFilter === st
                    ? 'bg-slate-900 text-white'
                    : 'bg-white border border-gray-200 text-slate-600'
                }`}
              >
                {st === 'all' ? 'सभी रूम्स' : st === 'active' ? 'केवल सक्रिय' : 'बंद रूम्स'}
              </button>
            ))}
          </div>

          {filteredRooms.length === 0 ? (
            <div className="bg-white border border-gray-200 rounded-xl p-10 text-center text-xs text-slate-500">
              कोई पार्टी वॉइस रूम रिकॉर्ड नहीं मिला।
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredRooms.map((room) => {
                const occupiedSeats = (room.seats || []).filter((s) => Boolean(s.accId)).length;
                return (
                  <div
                    key={room.id}
                    className={`bg-white border rounded-xl p-4 shadow-xs space-y-3 ${
                      room.isActive ? 'border-emerald-300' : 'border-gray-200 opacity-75'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className={`text-[10px] font-black px-2 py-0.5 rounded ${
                              room.isActive
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-200 text-slate-600'
                            }`}
                          >
                            {room.isActive ? '● LIVE' : 'CLOSED'}
                          </span>
                          {room.isLocked && (
                            <span className="text-[10px] font-black px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                              🔒 LOCKED
                            </span>
                          )}
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 uppercase">
                            {room.category} · {room.roomMode || 'stage'}
                          </span>
                        </div>
                        <h4 className="text-sm font-black text-slate-900 mt-1.5">{room.title}</h4>
                        <p className="text-xs text-slate-500">
                          होस्ट: <strong>{room.hostName}</strong> ({room.hostAccId})
                        </p>
                      </div>
                      <span className="text-xs font-mono font-bold text-amber-700 bg-amber-50 px-2 py-1 rounded">
                        🎁 {room.totalGiftsCoins || 0} 🪙
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
                      <span>🎙️ सीट्स: {occupiedSeats}/8</span>
                      <span>🎧 श्रोता: {(room.listeners || []).length}</span>
                      <span>🕒 अपडेट: {new Date(room.updatedAt || room.createdAt).toLocaleString('hi-IN')}</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-gray-100">
                      <button
                        type="button"
                        onClick={() => handleToggleRoomLock(room)}
                        className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center gap-1 cursor-pointer"
                      >
                        {room.isLocked ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                        <span>{room.isLocked ? 'अनलॉक करें' : 'सीट लॉक करें'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleToggleRoomActive(room)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer ${
                          room.isActive
                            ? 'bg-rose-600 hover:bg-rose-700 text-white'
                            : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        }`}
                      >
                        <Power className="w-3.5 h-3.5" />
                        <span>{room.isActive ? 'रूम बंद करें' : 'पुनः चालू करें'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 2: MULTIPLAYER GAME MATCHES MODERATION */}
      {subTab === 'matches' && (
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-xs">
          {filteredMatches.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">कोई गेम मैच रिकॉर्ड उपलब्ध नहीं है।</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-gray-200 text-slate-600 font-bold">
                  <tr>
                    <th className="p-3">मैच / गेम</th>
                    <th className="p-3">होस्ट व खिलाड़ी</th>
                    <th className="p-3">स्थिति</th>
                    <th className="p-3">इनाम</th>
                    <th className="p-3 text-right">कार्रवाई</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredMatches.map((m) => (
                    <tr key={m.id} className="hover:bg-slate-50">
                      <td className="p-3">
                        <div className="font-bold text-slate-900">{m.title}</div>
                        <div className="text-[11px] text-slate-500 uppercase">{m.gameType} · Round {m.round || 1}</div>
                      </td>
                      <td className="p-3">
                        <div className="font-semibold text-slate-800">{m.hostName}</div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-1">
                          <Users className="w-3 h-3" />
                          <span>
                            {m.players.length}/{m.maxPlayers} खिलाड़ी
                          </span>
                        </div>
                      </td>
                      <td className="p-3">
                        <span
                          className={`px-2 py-0.5 rounded font-bold text-[10px] uppercase ${
                            m.status === 'playing'
                              ? 'bg-blue-100 text-blue-800'
                              : m.status === 'waiting'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {m.status}
                        </span>
                      </td>
                      <td className="p-3 font-mono text-slate-700">
                        +{m.prizeXp} XP · +{m.prizeCoins} 🪙
                      </td>
                      <td className="p-3 text-right">
                        {m.status !== 'finished' ? (
                          <button
                            type="button"
                            onClick={() => handleFinishMatch(m)}
                            className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-[11px] cursor-pointer"
                          >
                            मैच समाप्त करें
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-400">पूर्ण</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 3: PLAYER GROWTH COINS & XP EDITOR */}
      {subTab === 'players' && (
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-xs">
          {filteredPlayers.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">कोई प्लेयर प्रोफ़ाइल नहीं मिली।</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-gray-200 text-slate-600 font-bold">
                  <tr>
                    <th className="p-3">खिलाड़ी (ACC ID)</th>
                    <th className="p-3">लेवल व रैंक</th>
                    <th className="p-3">कॉइन्स 🪙</th>
                    <th className="p-3">XP ⚡</th>
                    <th className="p-3">जीत / स्ट्रीक</th>
                    <th className="p-3 text-right">एडिट</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredPlayers.map((p) => {
                    const isEditing = editingPlayerAccId === p.accId;
                    return (
                      <tr key={p.accId} className="hover:bg-slate-50">
                        <td className="p-3">
                          <div className="font-bold text-slate-900">{p.fullName}</div>
                          <div className="text-[11px] font-mono text-slate-500">{p.accId}</div>
                        </td>
                        <td className="p-3">
                          <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 font-black">
                            LV.{p.level}
                          </span>
                          <div className="text-[10px] text-slate-500 mt-0.5">{p.rankTitle}</div>
                        </td>
                        <td className="p-3 font-mono font-bold text-amber-700">
                          {isEditing ? (
                            <input
                              type="number"
                              min={0}
                              value={editCoins}
                              onChange={(e) => setEditCoins(Number(e.target.value) || 0)}
                              className="w-24 px-2 py-1 border border-indigo-300 rounded text-slate-900"
                            />
                          ) : (
                            <span>
                              <Coins className="w-3.5 h-3.5 inline mr-1 text-amber-500" />
                              {p.coins}
                            </span>
                          )}
                        </td>
                        <td className="p-3 font-mono font-bold text-blue-700">
                          {isEditing ? (
                            <input
                              type="number"
                              min={0}
                              value={editXp}
                              onChange={(e) => setEditXp(Number(e.target.value) || 0)}
                              className="w-24 px-2 py-1 border border-indigo-300 rounded text-slate-900"
                            />
                          ) : (
                            <span>
                              <Zap className="w-3.5 h-3.5 inline mr-1 text-blue-500" />
                              {p.xp}
                            </span>
                          )}
                        </td>
                        <td className="p-3">
                          {isEditing ? (
                            <div className="flex items-center gap-1.5">
                              <input
                                type="number"
                                min={0}
                                value={editWins}
                                onChange={(e) => setEditWins(Number(e.target.value) || 0)}
                                className="w-16 px-2 py-1 border border-indigo-300 rounded text-slate-900"
                                title="Wins"
                              />
                              <input
                                type="number"
                                min={1}
                                value={editStreak}
                                onChange={(e) => setEditStreak(Number(e.target.value) || 1)}
                                className="w-16 px-2 py-1 border border-indigo-300 rounded text-slate-900"
                                title="Streak Days"
                              />
                            </div>
                          ) : (
                            <span>
                              🏆 {p.wins || 0} जीत · 🔥 {p.streakDays || 1} दिन
                            </span>
                          )}
                        </td>
                        <td className="p-3 text-right">
                          {isEditing ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={savingPlayer}
                                onClick={() => handleSavePlayer(p)}
                                className="px-2.5 py-1 rounded bg-emerald-600 text-white font-bold flex items-center gap-1 cursor-pointer"
                              >
                                <Save className="w-3 h-3" />
                                <span>सहेजें</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingPlayerAccId(null)}
                                className="px-2 py-1 rounded bg-slate-200 text-slate-700 font-bold cursor-pointer"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => startEditPlayer(p)}
                              className="px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Edit3 className="w-3 h-3" />
                              <span>एडिट</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 4: WEBRTC TURN RELAY CONFIGURATION */}
      {subTab === 'webrtc' && (
        <form
          onSubmit={handleSaveTurnConfig}
          className="bg-white border border-gray-200 rounded-xl p-5 space-y-4 shadow-xs"
        >
          <div>
            <h4 className="text-sm font-black text-slate-900 flex items-center gap-2">
              <Server className="w-4 h-4 text-indigo-600" />
              <span>WebRTC वॉइस कॉल TURN रिले सर्वर कॉन्फ़िगरेशन (वैकल्पिक)</span>
            </h4>
            <p className="text-xs text-slate-500 mt-1">
              डिफ़ॉल्ट रूप से 5 Google STUN सर्वर सक्रिय हैं। यदि सख़्त मोबाइल/कॉर्पोरेट नेटवर्क (Symmetric NAT) के लिए आपके पास अपना TURN सर्वर (जैसे Metered / Twilio / Coturn) हो, तो नीचे विवरण दर्ज करें।
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="sm:col-span-3">
              <label className="block font-bold text-slate-700 mb-1">TURN Server URL (turn:... या turns:...)</label>
              <input
                type="text"
                value={turnUrl}
                onChange={(e) => setTurnUrl(e.target.value)}
                placeholder="उदा. turn:global.relay.example.com:3478?transport=tcp"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">TURN Username</label>
              <input
                type="text"
                value={turnUser}
                onChange={(e) => setTurnUser(e.target.value)}
                placeholder="वैकल्पिक यूज़रनेम"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-indigo-500"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-bold text-slate-700 mb-1">TURN Credential / Password</label>
              <input
                type="password"
                value={turnCred}
                onChange={(e) => setTurnCred(e.target.value)}
                placeholder="वैकल्पिक क्रेडेंशियल"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <span className="text-[11px] text-slate-500 flex items-center gap-1.5">
              <RefreshCw className="w-3.5 h-3.5 text-emerald-600" />
              बदलाव तुरंत सभी लाइव वॉइस रूम कनेक्शन पर लागू होंगे।
            </span>
            <button
              type="submit"
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs rounded-xl shadow flex items-center gap-1.5 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>TURN सेटिंग सहेजें</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
