import React, { useEffect, useRef, useState } from 'react';
import {
  Brush,
  Eraser,
  Mic,
  Send,
  Sparkles,
  Timer,
  Zap,
  MessageCircle,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { MatchChatMessage, MultiplayerGameMatch } from '../types';

export interface DrawStrokeSegment {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  color: string;
  width: number;
}

export const DRAW_WORD_HINTS: { id: string; label: string; hint: string }[] = [
  { id: 'sun', label: 'Sun / सूरज', hint: 'आसमान में चमकता है (3 letters)' },
  { id: 'house', label: 'House / घर', hint: 'जहाँ हम रहते हैं (5 letters)' },
  { id: 'tree', label: 'Tree / पेड़', hint: 'हरा और छाया देता है (4 letters)' },
  { id: 'apple', label: 'Apple / सेब', hint: 'लाल मीठा फल (5 letters)' },
  { id: 'star', label: 'Star / तारा', hint: 'रात में चमकता है (4 letters)' },
  { id: 'heart', label: 'Heart / दिल', hint: 'प्यार का प्रतीक (5 letters)' },
  { id: 'car', label: 'Car / कार', hint: '4 पहियों पर चलती है (3 letters)' },
  { id: 'fish', label: 'Fish / मछली', hint: 'पानी में तैरती है (4 letters)' },
  { id: 'kite', label: 'Kite / पतंग', hint: 'हवा में उड़ती है (4 letters)' },
  { id: 'cup', label: 'Cup / चाय कप', hint: 'चाय पीने के काम आता है (3 letters)' },
  { id: 'moon', label: 'Moon / चाँद', hint: 'रात में दिखता है (4 letters)' },
  { id: 'crown', label: 'Crown / ताज', hint: 'राजा पहनता है (5 letters)' },
];

const BRUSH_COLORS = ['#0f172a', '#ef4444', '#2563eb', '#16a34a', '#f59e0b', '#9333ea'];
const QUICK_REACTIONS = ['🔥', '😂', '👏', '😎', 'GG!'];

export interface DrawGuessBoardState {
  wordIdx: number;
  drawerSlot: number;
  strokes: DrawStrokeSegment[];
  guesses: { accId: string; name: string; text: string; correct: boolean }[];
  log: string;
}

interface DrawGuessBoardProps {
  match: MultiplayerGameMatch;
  currentUserAccId: string;
  liveExtraStroke?: { matchId: string; segment: DrawStrokeSegment } | null;
  batchFirestoreMode?: boolean;
  onSendStroke: (segment: DrawStrokeSegment) => void;
  onSendStrokeBatch?: (segments: DrawStrokeSegment[]) => void;
  onClearCanvas: () => void;
  onSubmitGuess: (guess: string) => void;
}

export const DrawGuessBoard: React.FC<DrawGuessBoardProps> = ({
  match,
  currentUserAccId,
  liveExtraStroke,
  batchFirestoreMode = false,
  onSendStroke,
  onSendStrokeBatch,
  onClearCanvas,
  onSubmitGuess,
}) => {
  const state = JSON.parse(match.boardState) as DrawGuessBoardState;
  const drawer = match.players[state.drawerSlot % match.players.length];
  const isDrawer = drawer?.accId === currentUserAccId;
  const wordMeta = DRAW_WORD_HINTS[state.wordIdx % DRAW_WORD_HINTS.length];

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastPtRef = useRef<{ x: number; y: number } | null>(null);
  const lastEmitAtRef = useRef(0);
  const pendingBatchRef = useRef<DrawStrokeSegment[]>([]);
  const batchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [color, setColor] = useState('#0f172a');
  const [brushSize, setBrushSize] = useState(5);
  const [guessText, setGuessText] = useState('');

  const flushBatchNow = () => {
    if (batchTimerRef.current) {
      clearTimeout(batchTimerRef.current);
      batchTimerRef.current = null;
    }
    if (pendingBatchRef.current.length === 0) return;
    const toSend = [...pendingBatchRef.current];
    pendingBatchRef.current = [];
    if (onSendStrokeBatch) {
      onSendStrokeBatch(toSend);
    } else if (toSend.length > 0) {
      toSend.forEach((seg) => onSendStroke(seg));
    }
  };

  useEffect(() => {
    return () => {
      if (batchTimerRef.current) clearTimeout(batchTimerRef.current);
    };
  }, []);

  // Reset buffered strokes when round or drawer changes
  useEffect(() => {
    pendingBatchRef.current = [];
    if (batchTimerRef.current) {
      clearTimeout(batchTimerRef.current);
      batchTimerRef.current = null;
    }
  }, [match.id, match.round, state.drawerSlot]);

  // Render full persisted strokes (+ any unflushed local strokes) whenever boardState changes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle paper grid
    ctx.strokeStyle = '#f1f5f9';
    ctx.lineWidth = 1;
    for (let x = 40; x < canvas.width; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, canvas.height);
      ctx.stroke();
    }
    for (let y = 40; y < canvas.height; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(canvas.width, y);
      ctx.stroke();
    }

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const seg of state.strokes || []) {
      ctx.strokeStyle = seg.color || '#0f172a';
      ctx.lineWidth = seg.width || 4;
      ctx.beginPath();
      ctx.moveTo(seg.x0 * canvas.width, seg.y0 * canvas.height);
      ctx.lineTo(seg.x1 * canvas.width, seg.y1 * canvas.height);
      ctx.stroke();
    }
    for (const seg of pendingBatchRef.current) {
      ctx.strokeStyle = seg.color || '#0f172a';
      ctx.lineWidth = seg.width || 4;
      ctx.beginPath();
      ctx.moveTo(seg.x0 * canvas.width, seg.y0 * canvas.height);
      ctx.lineTo(seg.x1 * canvas.width, seg.y1 * canvas.height);
      ctx.stroke();
    }
  }, [match.boardState]);

  // Incremental live stroke painting over WebSocket
  useEffect(() => {
    if (!liveExtraStroke || liveExtraStroke.matchId !== match.id) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const seg = liveExtraStroke.segment;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = seg.color || '#0f172a';
    ctx.lineWidth = seg.width || 4;
    ctx.beginPath();
    ctx.moveTo(seg.x0 * canvas.width, seg.y0 * canvas.height);
    ctx.lineTo(seg.x1 * canvas.width, seg.y1 * canvas.height);
    ctx.stroke();
  }, [liveExtraStroke, match.id]);

  const getNormPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width))),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height))),
    };
  };

  const paintLocalSegment = (seg: DrawStrokeSegment) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = seg.color;
    ctx.lineWidth = seg.width;
    ctx.beginPath();
    ctx.moveTo(seg.x0 * canvas.width, seg.y0 * canvas.height);
    ctx.lineTo(seg.x1 * canvas.width, seg.y1 * canvas.height);
    ctx.stroke();
  };

  const queueOrSendSegment = (seg: DrawStrokeSegment) => {
    if (batchFirestoreMode && onSendStrokeBatch) {
      pendingBatchRef.current.push(seg);
      if (pendingBatchRef.current.length >= 16) {
        flushBatchNow();
      } else if (!batchTimerRef.current) {
        batchTimerRef.current = setTimeout(flushBatchNow, 1100);
      }
      return;
    }
    const now = Date.now();
    if (now - lastEmitAtRef.current >= 32) {
      lastEmitAtRef.current = now;
      onSendStroke(seg);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawer || match.status !== 'playing') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const pt = getNormPoint(e);
    lastPtRef.current = pt;
    const dotSeg: DrawStrokeSegment = {
      x0: pt.x,
      y0: pt.y,
      x1: Math.min(1, pt.x + 0.002),
      y1: Math.min(1, pt.y + 0.002),
      color,
      width: brushSize,
    };
    paintLocalSegment(dotSeg);
    if (batchFirestoreMode && onSendStrokeBatch) {
      queueOrSendSegment(dotSeg);
    } else {
      onSendStroke(dotSeg);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !isDrawer || match.status !== 'playing') return;
    const prev = lastPtRef.current;
    const pt = getNormPoint(e);
    if (!prev) {
      lastPtRef.current = pt;
      return;
    }
    const dist = Math.hypot(pt.x - prev.x, pt.y - prev.y);
    if (dist < (batchFirestoreMode ? 0.015 : 0.008)) return;

    const seg: DrawStrokeSegment = {
      x0: prev.x,
      y0: prev.y,
      x1: pt.x,
      y1: pt.y,
      color,
      width: brushSize,
    };
    paintLocalSegment(seg);
    lastPtRef.current = pt;
    queueOrSendSegment(seg);
  };

  const handlePointerUp = () => {
    drawingRef.current = false;
    lastPtRef.current = null;
    if (batchFirestoreMode && onSendStrokeBatch) {
      flushBatchNow();
    }
  };

  const handleGuessForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!guessText.trim() || isDrawer || match.status !== 'playing') return;
    onSubmitGuess(guessText.trim());
    setGuessText('');
  };

  return (
    <div className="space-y-3">
      {/* Top Role & Word Banner */}
      <div className="p-3.5 rounded-2xl bg-gradient-to-r from-emerald-950 via-teal-900 to-slate-900 text-white flex flex-wrap items-center justify-between gap-2.5 shadow">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-[10.5px] font-black uppercase text-emerald-300">
            <Brush className="w-3.5 h-3.5" />
            <span>राउंड {match.round || 1}/3 · कलाकार: {drawer?.fullName || 'Player'}</span>
          </div>
          {isDrawer ? (
            <p className="text-sm sm:text-base font-black text-amber-300 mt-0.5">
              आपको बनाना है: {wordMeta.label}
            </p>
          ) : (
            <p className="text-xs sm:text-sm font-bold text-white mt-0.5">
              सुराग: <span className="text-amber-300">{wordMeta.hint}</span>
            </p>
          )}
        </div>
        <span className="px-2.5 py-1 rounded-xl bg-white/10 border border-white/20 text-[11px] font-bold text-emerald-100">
          {state.log}
        </span>
      </div>

      {/* Live Canvas Stage */}
      <div className="rounded-2xl border-2 border-emerald-300 bg-white overflow-hidden shadow-inner">
        <canvas
          ref={canvasRef}
          width={640}
          height={340}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className={`w-full h-[220px] sm:h-[260px] touch-none block ${
            isDrawer && match.status === 'playing' ? 'cursor-crosshair' : 'cursor-default'
          }`}
        />

        {/* Drawer Controls */}
        {isDrawer && match.status === 'playing' && (
          <div className="px-3 py-2 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {BRUSH_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  style={{ backgroundColor: c }}
                  className={`w-6 h-6 rounded-full border-2 cursor-pointer transition ${
                    color === c ? 'border-slate-950 scale-115 shadow' : 'border-white'
                  }`}
                  aria-label={`Color ${c}`}
                />
              ))}
              <div className="h-4 w-px bg-slate-300 mx-1" />
              {[4, 8].map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setBrushSize(sz)}
                  className={`px-2 py-0.5 rounded-lg text-[10px] font-black border cursor-pointer ${
                    brushSize === sz
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-300'
                  }`}
                >
                  {sz === 4 ? 'पतला' : 'मोटा'}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                pendingBatchRef.current = [];
                if (batchTimerRef.current) {
                  clearTimeout(batchTimerRef.current);
                  batchTimerRef.current = null;
                }
                onClearCanvas();
              }}
              className="px-3 py-1 rounded-xl bg-rose-100 hover:bg-rose-200 text-rose-800 text-[11px] font-black flex items-center gap-1 cursor-pointer"
            >
              <Eraser className="w-3.5 h-3.5" />
              <span>साफ़ करें</span>
            </button>
          </div>
        )}
      </div>

      {/* Live Guesses Feed & Input */}
      {!isDrawer && match.status === 'playing' && (
        <form onSubmit={handleGuessForm} className="flex gap-2">
          <input
            type="text"
            value={guessText}
            onChange={(e) => setGuessText(e.target.value)}
            placeholder="चित्र देखकर सही शब्द लिखें (जैसे Sun, House, Tree)..."
            className="flex-1 px-3 py-2.5 rounded-xl border border-emerald-300 bg-emerald-50/40 text-xs font-semibold focus:outline-none focus:border-emerald-600"
          />
          <button
            type="submit"
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:brightness-110 text-white text-xs font-black flex items-center gap-1 cursor-pointer shadow"
          >
            <Send className="w-3.5 h-3.5" />
            <span>जवाब भेजें</span>
          </button>
        </form>
      )}

      {(state.guesses || []).length > 0 && (
        <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 max-h-28 overflow-y-auto space-y-1">
          {(state.guesses || []).slice(-6).map((g, i) => (
            <div key={i} className="text-xs flex items-center gap-1.5">
              {g.correct ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              ) : (
                <XCircle className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              )}
              <span className="font-black text-slate-800">{g.name}:</span>
              <span className={g.correct ? 'text-emerald-700 font-bold' : 'text-slate-600'}>{g.text}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export interface MicGrabBoardState {
  phase: 'ready' | 'open' | 'answering';
  openedAt: number;
  grabbedByAccId: string;
  grabbedByName: string;
  grabReactionMs: number;
  qIdx: number;
  log: string;
}

interface MicGrabBoardProps {
  match: MultiplayerGameMatch;
  currentUserAccId: string;
  questions: { q: string; options: string[]; answerIndex: number }[];
  onGrabMic: () => void;
  onAnswerQuestion: (optionIndex: number) => void;
}

export const MicGrabBoard: React.FC<MicGrabBoardProps> = ({
  match,
  currentUserAccId,
  questions,
  onGrabMic,
  onAnswerQuestion,
}) => {
  const state = JSON.parse(match.boardState) as MicGrabBoardState;
  const q = questions[state.qIdx % questions.length];
  const isGrabber = state.grabbedByAccId === currentUserAccId;
  const [liveTimerMs, setLiveTimerMs] = useState(0);

  useEffect(() => {
    if (state.phase !== 'open' || !state.openedAt) {
      setLiveTimerMs(0);
      return;
    }
    const iv = setInterval(() => {
      setLiveTimerMs(Math.max(0, Date.now() - state.openedAt));
    }, 50);
    return () => clearInterval(iv);
  }, [state.phase, state.openedAt]);

  return (
    <div className="space-y-4">
      <div className="p-3.5 rounded-2xl bg-gradient-to-r from-rose-950 via-pink-900 to-slate-900 text-white flex flex-wrap items-center justify-between gap-2 shadow">
        <div className="flex items-center gap-2 text-xs font-black text-amber-300">
          <Mic className="w-4 h-4" />
          <span>राउंड {match.round || 1}/4 · {state.log}</span>
        </div>
        {state.phase === 'open' && (
          <span className="px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 font-mono font-black text-xs tabular-nums flex items-center gap-1">
            <Timer className="w-3 h-3" />
            {liveTimerMs}ms
          </span>
        )}
      </div>

      {match.status === 'playing' && state.phase === 'ready' && (
        <div className="py-10 px-4 rounded-3xl bg-gradient-to-br from-slate-900 to-rose-950 border border-rose-500/30 text-center text-white space-y-2">
          <div className="w-16 h-16 mx-auto rounded-full bg-amber-400/20 border-2 border-amber-300 flex items-center justify-center animate-pulse">
            <Mic className="w-8 h-8 text-amber-300" />
          </div>
          <p className="text-sm sm:text-base font-black text-amber-200">बज़र अभी खुलने वाला है...</p>
          <p className="text-xs text-rose-200">हरा बटन दिखते ही सबसे पहले टैप करें!</p>
        </div>
      )}

      {match.status === 'playing' && state.phase === 'open' && (
        <div className="py-6 px-4 rounded-3xl bg-gradient-to-br from-rose-600 via-pink-600 to-amber-500 text-center shadow-xl">
          <button
            type="button"
            onClick={onGrabMic}
            className="w-full max-w-xs mx-auto py-5 px-6 rounded-2xl bg-white hover:bg-amber-50 active:scale-95 text-rose-700 font-black text-lg sm:text-xl flex items-center justify-center gap-2.5 shadow-[0_6px_0_#9f1239] cursor-pointer transition"
          >
            <Zap className="w-6 h-6 fill-amber-400 text-amber-500 animate-bounce" />
            <span>🎤 माइक पकड़ें! (GRAB)</span>
          </button>
          <p className="text-xs font-bold text-white mt-3">सबसे तेज़ क्लिक करने वाले को +10 बोनस और जवाब देने का मौका मिलेगा!</p>
        </div>
      )}

      {match.status === 'playing' && state.phase === 'answering' && q && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-black">
            <span className="text-rose-700">
              🎤 माइक होल्डर: {state.grabbedByName}
            </span>
            <span className="px-2 py-0.5 rounded-lg bg-amber-200 text-amber-950 font-mono">
              ⚡ {state.grabReactionMs}ms रिएक्शन
            </span>
          </div>
          <h4 className="text-sm sm:text-base font-black text-slate-900">{q.q}</h4>
          {isGrabber ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {q.options.map((opt, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onAnswerQuestion(idx)}
                  className="p-3 rounded-xl bg-white hover:bg-rose-600 hover:text-white border border-rose-200 text-left text-xs font-bold text-slate-900 cursor-pointer transition"
                >
                  {opt}
                </button>
              ))}
            </div>
          ) : (
            <p className="text-xs font-bold text-slate-600 py-2">
              {state.grabbedByName} सवाल का जवाब दे रहे हैं...
            </p>
          )}
        </div>
      )}
    </div>
  );
};

export const DiceFace3D: React.FC<{ value: number }> = ({ value }) => {
  const pipsMap: Record<number, number[]> = {
    1: [4],
    2: [0, 8],
    3: [0, 4, 8],
    4: [0, 2, 6, 8],
    5: [0, 2, 4, 6, 8],
    6: [0, 2, 3, 5, 6, 8],
  };
  const active = new Set(pipsMap[value] || [4]);

  return (
    <div className="w-10 h-10 rounded-xl bg-white border-2 border-amber-300 shadow-[0_3px_0_#d97706] p-1.5 grid grid-cols-3 grid-rows-3 gap-0.5 shrink-0">
      {Array.from({ length: 9 }, (_, i) => (
        <span
          key={i}
          className={`rounded-full w-1.5 h-1.5 m-auto ${
            active.has(i) ? (value === 1 || value === 6 ? 'bg-rose-600' : 'bg-slate-900') : 'bg-transparent'
          }`}
        />
      ))}
    </div>
  );
};

interface MatchLiveChatBarProps {
  messages: MatchChatMessage[];
  currentUserAccId?: string;
  onSendChat: (text: string) => void;
}

export const MatchLiveChatBar: React.FC<MatchLiveChatBarProps> = ({
  messages,
  currentUserAccId,
  onSendChat,
}) => {
  const [text, setText] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    onSendChat(text.trim());
    setText('');
  };

  return (
    <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-black text-slate-700 flex items-center gap-1">
          <MessageCircle className="w-3.5 h-3.5 text-[#2874f0]" />
          <span>लाइव मैच चैट & रिएक्शन</span>
        </span>
        <div className="flex items-center gap-1">
          {QUICK_REACTIONS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => onSendChat(emoji)}
              className="px-2 py-0.5 rounded-lg bg-white hover:bg-amber-50 border border-slate-200 text-xs font-bold cursor-pointer transition"
            >
              {emoji}
            </button>
          ))}
        </div>
      </div>

      {messages.length > 0 && (
        <div className="max-h-24 overflow-y-auto space-y-1 text-[11px] bg-white rounded-xl p-2 border border-slate-100">
          {messages.slice(-5).map((m) => (
            <div key={m.id} className="flex items-baseline gap-1.5">
              <span
                className={`font-black shrink-0 ${
                  m.accId === currentUserAccId ? 'text-[#2874f0]' : 'text-violet-700'
                }`}
              >
                {m.name}:
              </span>
              <span className="text-slate-800 break-words">{m.text}</span>
            </div>
          ))}
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex gap-2">
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="लाइव मैसेज या चीयर लिखें..."
          className="flex-1 px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs"
        />
        <button
          type="submit"
          className="px-3 py-1.5 rounded-xl bg-[#2874f0] hover:bg-blue-700 text-white text-xs font-black cursor-pointer flex items-center gap-1"
        >
          <Sparkles className="w-3 h-3" />
          <span>भेजें</span>
        </button>
      </form>
    </div>
  );
};
