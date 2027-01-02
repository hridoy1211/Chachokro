// @ts-nocheck
'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { playDiceRollSound, playSlideSound } from './gameSounds';

const DICE_ROLL_DURATION_MS = 1400;

const SEAT_STYLES = {
  1: {
    nameBn: 'লাল', nameEn: 'Red',
    bg: 'bg-[#dc2626]',
    grad: 'radial-gradient(circle at 32% 30%, #ff7b7b 0%, #dc2626 55%, #7f1d1d 100%)',
    tile: '#c83e37',
    lightTile: '#f3d1ce',
    ring: 'ring-[#f87171]',
    text: 'text-[#f87171]'
  },
  2: {
    nameBn: 'সবুজ', nameEn: 'Green',
    bg: 'bg-[#16a34a]',
    grad: 'radial-gradient(circle at 32% 30%, #6ee7b7 0%, #16a34a 55%, #14532d 100%)',
    tile: '#2e8b57',
    lightTile: '#cde8d8',
    ring: 'ring-[#4ade80]',
    text: 'text-[#4ade80]'
  },
  3: {
    nameBn: 'নীল', nameEn: 'Blue',
    bg: 'bg-[#2563eb]',
    grad: 'radial-gradient(circle at 32% 30%, #93c5fd 0%, #2563eb 55%, #1e3a8a 100%)',
    tile: '#2f65a8',
    lightTile: '#cedff2',
    ring: 'ring-[#60a5fa]',
    text: 'text-[#60a5fa]'
  },
  4: {
    nameBn: 'হলুদ', nameEn: 'Yellow',
    bg: 'bg-[#ca8a04]',
    grad: 'radial-gradient(circle at 32% 30%, #fef08a 0%, #eab308 55%, #854d0e 100%)',
    tile: '#c9971d',
    lightTile: '#f5e8bf',
    ring: 'ring-[#facc15]',
    text: 'text-[#facc15]'
  }
};

// স্ট্যান্ডার্ড ১৫×১৫ লুডু বোর্ডের ৫২ ঘরের গ্লোবাল লুপ [row, col]
const MAIN_PATH = [
  [6, 1], [6, 2], [6, 3], [6, 4], [6, 5],
  [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6],
  [0, 7],
  [0, 8], [1, 8], [2, 8], [3, 8], [4, 8], [5, 8],
  [6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14],
  [7, 14],
  [8, 14], [8, 13], [8, 12], [8, 11], [8, 10], [8, 9],
  [9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8],
  [14, 7],
  [14, 6], [13, 6], [12, 6], [11, 6], [10, 6], [9, 6],
  [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0],
  [7, 0],
  [6, 0]
];

const START_OFFSET = { 1: 0, 2: 13, 3: 26, 4: 39 };
const SAFE_GLOBAL_INDICES = new Set([0, 8, 13, 21, 26, 34, 39, 47]);

const HOME_PATHS = {
  1: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5]],
  2: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7]],
  3: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9]],
  4: [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7]]
};

const BASE_SLOTS = {
  1: [[1.5, 1.5], [1.5, 3.5], [3.5, 1.5], [3.5, 3.5]],
  2: [[1.5, 10.5], [1.5, 12.5], [3.5, 10.5], [3.5, 12.5]],
  3: [[10.5, 10.5], [10.5, 12.5], [12.5, 10.5], [12.5, 12.5]],
  4: [[10.5, 1.5], [10.5, 3.5], [12.5, 1.5], [12.5, 3.5]]
};

const HOME_FINISH_SLOTS = {
  1: [[6.6, 6.2], [7.0, 6.2], [7.4, 6.2], [7.0, 6.6]],
  2: [[6.2, 6.6], [6.2, 7.0], [6.2, 7.4], [6.6, 7.0]],
  3: [[6.6, 7.8], [7.0, 7.8], [7.4, 7.8], [7.0, 7.4]],
  4: [[7.8, 6.6], [7.8, 7.0], [7.8, 7.4], [7.4, 7.0]]
};

function getTokenGridCoord(seat, tokenIdx, relPos) {
  if (relPos === -1) {
    const [r, c] = BASE_SLOTS[seat][tokenIdx];
    return { r: r + 0.5, c: c + 0.5 };
  }
  if (relPos === 56) {
    const [r, c] = HOME_FINISH_SLOTS[seat][tokenIdx];
    return { r: r + 0.5, c: c + 0.5 };
  }
  if (relPos >= 51 && relPos <= 55) {
    const [r, c] = HOME_PATHS[seat][relPos - 51];
    return { r: r + 0.5, c: c + 0.5 };
  }
  const globalIdx = (START_OFFSET[seat] + relPos) % 52;
  const [r, c] = MAIN_PATH[globalIdx];
  return { r: r + 0.5, c: c + 0.5 };
}

const PIP_POSITIONS = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8]
};

const FACE_ROTATION = {
  1: 'rotateX(0deg) rotateY(0deg)',
  2: 'rotateX(0deg) rotateY(-90deg)',
  3: 'rotateX(-90deg) rotateY(0deg)',
  4: 'rotateX(90deg) rotateY(0deg)',
  5: 'rotateX(0deg) rotateY(90deg)',
  6: 'rotateX(0deg) rotateY(180deg)'
};

function DiceFace({ value, transform }) {
  const pips = PIP_POSITIONS[value] || [];
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        transform,
        backfaceVisibility: 'hidden',
        background: 'linear-gradient(145deg, #fffdf9 0%, #efe2cb 100%)',
        border: '1px solid rgba(102, 68, 35, 0.42)',
        borderRadius: '6px',
        boxShadow: 'inset 0 1px 2px rgba(255,255,255,0.85), inset 0 -2px 4px rgba(80,50,20,0.16)',
        display: 'grid',
        gridTemplateColumns: 'repeat(3, 1fr)',
        gridTemplateRows: 'repeat(3, 1fr)',
        padding: '3.5px',
        placeItems: 'center'
      }}
    >
      {Array.from({ length: 9 }).map((_, idx) => (
        <span
          key={idx}
          style={{
            width: value === 1 ? '6px' : '4.5px',
            height: value === 1 ? '6px' : '4.5px',
            borderRadius: '9999px',
            backgroundColor: pips.includes(idx)
              ? value === 1
                ? '#dc2626'
                : '#1f160e'
              : 'transparent',
            boxShadow: pips.includes(idx)
              ? 'inset 0 1px 1px rgba(0,0,0,0.5)'
              : 'none'
          }}
        />
      ))}
    </div>
  );
}

function Dice3D({ value = 1, rolling = false }) {
  const safeVal = value >= 1 && value <= 6 ? value : 1;
  const half = 15;
  return (
    <div style={{ width: '30px', height: '30px', perspective: '220px', flexShrink: 0 }}>
      <div
        className={rolling ? 'sl-dice-tumble' : ''}
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          transformStyle: 'preserve-3d',
          willChange: 'transform',
          transition: rolling ? 'none' : 'transform 0.5s cubic-bezier(0.22, 1, 0.36, 1)',
          transform: rolling ? undefined : FACE_ROTATION[safeVal]
        }}
      >
        <DiceFace value={1} transform={`translateZ(${half}px)`} />
        <DiceFace value={6} transform={`rotateY(180deg) translateZ(${half}px)`} />
        <DiceFace value={2} transform={`rotateY(90deg) translateZ(${half}px)`} />
        <DiceFace value={5} transform={`rotateY(-90deg) translateZ(${half}px)`} />
        <DiceFace value={3} transform={`rotateX(90deg) translateZ(${half}px)`} />
        <DiceFace value={4} transform={`rotateX(-90deg) translateZ(${half}px)`} />
      </div>
    </div>
  );
}

const rankLabelBn = (rank) => {
  if (rank === 1) return '১ম';
  if (rank === 2) return '২য়';
  if (rank === 3) return '৩য়';
  return `${rank}র্থ`;
};

export default function LudoBoard({
  game,
  mySeat,
  lang = 'bn',
  theme = 'system',
  t,
  unreadCount = 0,
  toastText = '',
  refillNeeded = false,
  onRoll,
  onMoveToken,
  onStart,
  onRematch,
  onClose,
  onOpenChat,
  onOpenTeaDrawer
}) {
  const [secondsLeft, setSecondsLeft] = useState(45);
  const [isRolling, setIsRolling] = useState(false);
  const [soundMuted, setSoundMuted] = useState(false);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [displayDice, setDisplayDice] = useState(game?.lastRoll || 1);
  const [displayEvent, setDisplayEvent] = useState(game?.lastEvent || null);
  const [hasClickedRoll, setHasClickedRoll] = useState(false);

  const lastEventTsRef = useRef(game?.lastEvent?.ts || null);
  const timersRef = useRef([]);
  const soundMutedRef = useRef(soundMuted);

  useEffect(() => {
    soundMutedRef.current = soundMuted;
  }, [soundMuted]);

  const clearScheduled = () => {
    timersRef.current.forEach((id) => clearTimeout(id));
    timersRef.current = [];
  };

  const schedule = (fn, ms) => {
    const id = setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  };

  const isEn = lang === 'en';
  const title = isEn ? 'Classic Ludo' : 'ক্লাসিক লুডু';
  const currentTurnSeat = game?.currentTurnSeat;
  const players = game?.players || [];
  const winners = game?.winners || [];
  const leftPlayers = game?.leftPlayers || [];
  const tokens = game?.tokens || {};
  const awaitingMove = Boolean(game?.awaitingMove);
  const movableTokens = game?.movableTokens || [];

  const isMyTurn =
    game?.status === 'playing' &&
    currentTurnSeat === mySeat &&
    !isRolling &&
    !awaitingMove &&
    !hasClickedRoll;

  const canSelectToken =
    game?.status === 'playing' &&
    currentTurnSeat === mySeat &&
    awaitingMove &&
    !isRolling;

  const allSeats = useMemo(() => {
    const set = new Set([...players, ...winners, ...leftPlayers]);
    return Array.from(set).sort((a, b) => a - b);
  }, [players, winners, leftPlayers]);

  useEffect(() => {
    if (!game || game.status !== 'playing' || !game.turnEndsAt) return;
    const update = () => {
      const rem = Math.max(0, Math.ceil((game.turnEndsAt - Date.now()) / 1000));
      setSecondsLeft(rem);
    };
    update();
    const id = setInterval(update, 250);
    return () => clearInterval(id);
  }, [game?.status, game?.turnEndsAt, game?.turnIdx, game?.awaitingMove]);

  useEffect(() => {
    const ev = game?.lastEvent;
    if (!ev || !ev.ts) {
      setDisplayDice(game?.lastRoll || 1);
      setDisplayEvent(null);
      setHasClickedRoll(false);
      return;
    }
    if (ev.ts === lastEventTsRef.current) return;
    lastEventTsRef.current = ev.ts;

    clearScheduled();
    setHasClickedRoll(false);

    if (
      ev.kind === 'ludo_choose' ||
      ev.kind === 'ludo_no_move' ||
      ev.kind === 'triple_six'
    ) {
      setIsRolling(true);
      playDiceRollSound(DICE_ROLL_DURATION_MS, soundMutedRef.current);
      schedule(() => {
        setDisplayDice(ev.roll);
        setDisplayEvent(ev);
        setIsRolling(false);
      }, DICE_ROLL_DURATION_MS);
    } else {
      setDisplayDice(ev.roll || game?.lastRoll || 1);
      setDisplayEvent(ev);
      playSlideSound(400, ev.kind === 'ludo_capture' ? 'down' : 'flat', soundMutedRef.current);
    }

    return () => clearScheduled();
  }, [game?.lastEvent?.ts]);

  const handleRollClick = () => {
    if (!isMyTurn) return;
    setHasClickedRoll(true);
    onRoll();
  };

  const handleCloseClick = () => {
    if (game?.status === 'playing' && players.includes(mySeat)) {
      setShowExitConfirm(true);
    } else {
      onClose();
    }
  };

  const seatLabel = (seat) => {
    if (seat === mySeat) return isEn ? 'You' : 'তুমি';
    return isEn ? `Guest ${seat}` : `অতিথি ${seat}`;
  };

  const eventBanner = (() => {
    const ev = displayEvent;
    if (!ev) return null;
    const isMe = ev.seat === mySeat;
    const who = seatLabel(ev.seat);

    if (ev.rank) {
      return isEn
        ? `🏆 ${who} finished #${ev.rank}!`
        : isMe
          ? `🏆 তুমি ${rankLabelBn(ev.rank)} হয়ে জিতেছ!`
          : `🏆 ${who} ${rankLabelBn(ev.rank)} হয়ে জিতেছেন!`;
    }
    if (ev.kind === 'triple_six') {
      return isEn ? `Three 6s! ${who}'s turn canceled` : `পরপর তিনবার ৬! ${who}-এর চাল বাতিল`;
    }
    if (ev.kind === 'ludo_no_move') {
      return isEn
        ? `${who} rolled ${ev.roll} (no move)`
        : `${who} ${ev.roll} পেলেন (চালার মতো গুটি নেই)`;
    }
    if (ev.kind === 'ludo_choose') {
      return isEn
        ? isMe ? `You rolled ${ev.roll} — tap a glowing token!` : `${who} rolled ${ev.roll}...`
        : isMe ? `তুমি ${ev.roll} পেলে — হাইলাইট করা গুটিতে ট্যাপ করো!` : `${who} ${ev.roll} পেলেন...`;
    }
    if (ev.kind === 'ludo_capture') {
      return isEn
        ? `⚔ ${who} captured Guest ${ev.captured?.seat}'s token!`
        : `⚔ ${who} অতিথি ${ev.captured?.seat}-এর গুটি কেটে দিয়েছেন!`;
    }
    if (ev.kind === 'ludo_home') {
      return isEn
        ? `🏠 ${who} brought a token home!`
        : `🏠 ${who}-এর একটি গুটি পাকা ঘরে পৌঁছেছে!`;
    }
    if (ev.kind === 'ludo_exit') {
      return isEn
        ? `${who} brought out a token!`
        : `${who} একটি গুটি বের করলেন!`;
    }
    return isEn ? `${who} moved ${ev.roll}` : `${who} ${ev.roll} ঘর এগিয়েছেন`;
  })();

  const isLight = theme === 'light';
  const showEndedOverlay = game?.status === 'ended';

  const safeCellsSet = useMemo(() => {
    const s = new Set();
    SAFE_GLOBAL_INDICES.forEach((gi) => {
      const [r, c] = MAIN_PATH[gi];
      s.add(`${r},${c}`);
    });
    return s;
  }, []);

  const homePathColorMap = useMemo(() => {
    const m = {};
    Object.entries(HOME_PATHS).forEach(([seat, coords]) => {
      coords.forEach(([r, c]) => {
        m[`${r},${c}`] = SEAT_STYLES[seat].lightTile;
      });
    });
    return m;
  }, []);

  const startTileColorMap = useMemo(() => {
    const m = {};
    Object.entries(START_OFFSET).forEach(([seat, offset]) => {
      const [r, c] = MAIN_PATH[offset];
      m[`${r},${c}`] = SEAT_STYLES[seat].tile;
    });
    return m;
  }, []);

  // সকল টোকেন লিস্ট ও একই ঘরে থাকা টোকেনগুলোর অফসেট
  const tokenRenderList = useMemo(() => {
    const raw = [];
    allSeats.forEach((seat) => {
      const arr = tokens[seat] || [-1, -1, -1, -1];
      arr.forEach((relPos, idx) => {
        const { r, c } = getTokenGridCoord(seat, idx, relPos);
        raw.push({
          seat,
          idx,
          relPos,
          keyCoord: `${r.toFixed(1)},${c.toFixed(1)}`,
          r,
          c
        });
      });
    });

    const groups = {};
    raw.forEach((item) => {
      if (!groups[item.keyCoord]) groups[item.keyCoord] = [];
      groups[item.keyCoord].push(item);
    });

    return raw.map((item) => {
      const g = groups[item.keyCoord];
      const posInGroup = g.indexOf(item);
      const total = g.length;
      let ox = 0;
      let oy = 0;
      if (total > 1 && item.relPos >= 0 && item.relPos < 56) {
        const spread = total === 2 ? 0.16 : 0.2;
        const angles = [0, 1, 2, 3].map((k) => (k * Math.PI) / 2 + Math.PI / 4);
        ox = Math.cos(angles[posInGroup % 4]) * spread;
        oy = Math.sin(angles[posInGroup % 4]) * spread;
      }
      return { ...item, r: item.r + oy, c: item.c + ox, stacked: total > 1 && item.relPos >= 0 && item.relPos < 56 };
    });
  }, [allSeats, tokens]);

  return (
    <div className={`absolute inset-0 z-30 flex flex-col ${t.shellBg}`}>
      <style jsx global>{`
        @keyframes slDiceTumble {
          0%   { transform: rotateX(0deg) rotateY(0deg) rotateZ(0deg) scale(1); }
          25%  { transform: rotateX(240deg) rotateY(180deg) rotateZ(90deg) scale(1.1); }
          55%  { transform: rotateX(540deg) rotateY(360deg) rotateZ(180deg) scale(1.05); }
          100% { transform: rotateX(1080deg) rotateY(720deg) rotateZ(360deg) scale(1); }
        }
        .sl-dice-tumble {
          animation: slDiceTumble 1.4s cubic-bezier(0.28, 0.08, 0.22, 1) forwards;
        }
        @keyframes ludoPulseToken {
          0%, 100% { transform: scale(1); box-shadow: 0 0 0 0 rgba(254, 240, 138, 0.85); }
          50%      { transform: scale(1.16); box-shadow: 0 0 0 6px rgba(254, 240, 138, 0); }
        }
        .ludo-token-movable {
          animation: ludoPulseToken 0.9s ease-in-out infinite;
          cursor: pointer;
          pointer-events: auto;
        }
        @keyframes slPulseWarn {
          0%, 100% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.55); }
          50%      { box-shadow: 0 0 0 8px rgba(239, 68, 68, 0); }
        }
        .sl-turn-urgent {
          animation: slPulseWarn 0.9s ease-in-out infinite;
        }
      `}</style>

      {/* টপ বার */}
      <div className={`flex items-center justify-between border-b px-3.5 py-2.5 ${t.headerBg}`}>
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-lg">🎯</span>
          <div className="min-w-0 leading-tight">
            <h2 className="truncate text-[14px] font-bold">{title}</h2>
            {game?.status === 'playing' && currentTurnSeat && (
              <span className={`flex items-center gap-1.5 text-[10.5px] font-medium ${SEAT_STYLES[currentTurnSeat]?.text || t.muted}`}>
                <span className={`h-2 w-2 rounded-full ${SEAT_STYLES[currentTurnSeat]?.bg || 'bg-[#d98b3c]'}`} />
                {canSelectToken
                  ? isEn ? 'Pick a token' : 'গুটি সিলেক্ট করো'
                  : isMyTurn
                    ? isEn ? 'Your Turn' : 'তোমার চাল'
                    : isEn ? `Guest ${currentTurnSeat} Turn` : `অতিথি ${currentTurnSeat}-এর চাল`}
                <span className={`ml-1 ${secondsLeft <= 5 ? 'text-red-400 font-bold animate-pulse' : t.muted}`}>
                  · {secondsLeft}s
                </span>
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowRulesModal((p) => !p)}
            className={`flex h-8 w-8 touch-manipulation items-center justify-center rounded-full border transition active:scale-95 ${
              showRulesModal ? 'border-[#e5a663] bg-[#e5a663]/20 text-[#e5a663]' : `border-current/15 ${t.muted}`
            }`}
            title={isEn ? 'Rules' : 'খেলার নিয়ম'}
          >
            i
          </button>
          <button
            type="button"
            onClick={() => setSoundMuted((m) => !m)}
            className={`flex h-8 w-8 touch-manipulation items-center justify-center rounded-full border border-current/15 transition active:scale-95 ${t.muted}`}
          >
            {soundMuted ? '🔇' : '🔊'}
          </button>
          <button
            type="button"
            onClick={handleCloseClick}
            className={`flex h-8 w-8 touch-manipulation items-center justify-center rounded-full border border-current/15 text-xs transition active:scale-95 ${t.muted}`}
          >
            ✕
          </button>
        </div>
      </div>

      {/* টোস্ট / ইভেন্ট ব্যানার */}
      <div className="relative flex min-h-[28px] items-center justify-center px-3 pt-1">
        {toastText ? (
          <div className={`rounded-full border border-[#d98b3c]/50 px-3 py-0.5 text-[11px] font-medium ${t.optionActive}`}>
            {toastText}
          </div>
        ) : eventBanner ? (
          <div className={`rounded-full px-3 py-0.5 text-[11px] font-medium ${t.sysChip}`}>
            {eventBanner}
          </div>
        ) : null}
      </div>

      {/* ভিনটেজ ১৫×১৫ ক্লাসিক লুডু বোর্ড */}
      <div className="flex flex-1 flex-col items-center justify-center px-2 py-2 overflow-hidden">
        <div
          className={`relative aspect-square w-full max-w-[392px] overflow-hidden rounded-xl border-[5px] shadow-[0_14px_35px_rgba(0,0,0,0.45)] ${
            isLight ? 'border-[#6d4526] bg-[#f4ebd9]' : 'border-[#5a3a21] bg-[#efe3cd]'
          }`}
        >
          {/* ১৫×১৫ গ্রিড */}
          <div className="grid h-full w-full grid-cols-15 grid-rows-15" style={{ gridTemplateColumns: 'repeat(15, 1fr)', gridTemplateRows: 'repeat(15, 1fr)' }}>
            {Array.from({ length: 225 }).map((_, idx) => {
              const r = Math.floor(idx / 15);
              const c = idx % 15;
              const key = `${r},${c}`;
              const isSafe = safeCellsSet.has(key);

              // ৪টি কোণার ঘর (Base)
              const inTopLeft = r < 6 && c < 6;
              const inTopRight = r < 6 && c > 8;
              const inBottomRight = r > 8 && c > 8;
              const inBottomLeft = r > 8 && c < 6;
              const inCenter = r >= 6 && r <= 8 && c >= 6 && c <= 8;

              let bg = (r + c) % 2 === 0 ? '#f7efe0' : '#eadbc2';
              let border = '0.5px solid rgba(107,79,53,0.28)';

              if (inTopLeft) { bg = SEAT_STYLES[1].tile; border = 'none'; }
              else if (inTopRight) { bg = SEAT_STYLES[2].tile; border = 'none'; }
              else if (inBottomRight) { bg = SEAT_STYLES[3].tile; border = 'none'; }
              else if (inBottomLeft) { bg = SEAT_STYLES[4].tile; border = 'none'; }
              else if (inCenter) { bg = '#d9b98c'; border = 'none'; }
              else if (startTileColorMap[key]) { bg = startTileColorMap[key]; }
              else if (homePathColorMap[key]) { bg = homePathColorMap[key]; }

              return (
                <div
                  key={key}
                  style={{ backgroundColor: bg, border }}
                  className="flex items-center justify-center text-[9px] text-[#3d2511]/70"
                >
                  {isSafe && !startTileColorMap[key] ? '★' : ''}
                </div>
              );
            })}
          </div>

          {/* ৪টি কোণার ভেতরের ভিনটেজ সাদা বক্স */}
          {[
            { seat: 1, top: '6.66%', left: '6.66%' },
            { seat: 2, top: '6.66%', left: '66.66%' },
            { seat: 3, top: '66.66%', left: '66.66%' },
            { seat: 4, top: '66.66%', left: '6.66%' }
          ].map(({ seat, top, left }) => (
            <div
              key={`yard_${seat}`}
              style={{
                position: 'absolute',
                top,
                left,
                width: '26.66%',
                height: '26.66%',
                backgroundColor: '#f7efe0',
                borderRadius: '10px',
                border: '2px solid rgba(90,58,33,0.35)',
                boxShadow: 'inset 0 2px 6px rgba(0,0,0,0.12)'
              }}
            />
          ))}

          {/* মাঝখানের হোম ট্রায়াঙ্গেল */}
          <svg
            viewBox="0 0 100 100"
            className="pointer-events-none absolute"
            style={{ top: '40%', left: '40%', width: '20%', height: '20%' }}
          >
            <polygon points="0,0 50,50 0,100" fill={SEAT_STYLES[1].tile} stroke="#5a3a21" strokeWidth="1.5" />
            <polygon points="0,0 100,0 50,50" fill={SEAT_STYLES[2].tile} stroke="#5a3a21" strokeWidth="1.5" />
            <polygon points="100,0 100,100 50,50" fill={SEAT_STYLES[3].tile} stroke="#5a3a21" strokeWidth="1.5" />
            <polygon points="0,100 100,100 50,50" fill={SEAT_STYLES[4].tile} stroke="#5a3a21" strokeWidth="1.5" />
          </svg>

          {/* গুটি (Tokens) লেয়ার — GPU translate3d */}
          <div className="pointer-events-none absolute inset-0 z-20">
            {tokenRenderList.map(({ seat, idx, relPos, r, c, stacked }) => {
              const st = SEAT_STYLES[seat] || SEAT_STYLES[1];
              const isLeft = leftPlayers.includes(seat);
              const isMovable = canSelectToken && seat === mySeat && movableTokens.includes(idx);

              return (
                <button
                  key={`tok_${seat}_${idx}`}
                  type="button"
                  disabled={!isMovable}
                  onClick={() => isMovable && onMoveToken(idx)}
                  style={{
                    position: 'absolute',
                    left: 0,
                    top: 0,
                    width: '6.66%',
                    height: '6.66%',
                    transform: `translate3d(${(c / 15) * 100 * 15 - 50}%, ${(r / 15) * 100 * 15 - 50}%, 0)`,
                    willChange: 'transform',
                    transition: 'transform 280ms cubic-bezier(0.25, 0.82, 0.25, 1)',
                    opacity: isLeft ? 0.35 : 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    zIndex: isMovable ? 30 : 20
                  }}
                >
                  <span
                    className={`${
                      isMovable ? 'ludo-token-movable ring-2 ring-[#fef08a]' : ''
                    } ${
                      stacked ? 'h-3.5 w-3.5 border' : 'h-4.5 w-4.5 sm:h-5 sm:w-5 border-[1.5px]'
                    } flex items-center justify-center rounded-full border-white/95 text-[8px] font-bold text-white shadow-[0_2px_5px_rgba(0,0,0,0.45)]`}
                    style={{
                      background: st.grad,
                      filter: isLeft ? 'grayscale(0.95)' : 'none'
                    }}
                  >
                    {relPos === 56 ? '✓' : ''}
                  </span>
                </button>
              );
            })}
          </div>

          {/* লবি ওভারলে */}
          {game?.status === 'lobby' && (
            <div className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-black/75 p-5 text-center text-white">
              <div className="mb-2 text-3xl">🎯</div>
              <h3 className="text-base font-bold">{title}</h3>
              <p className="mt-1 text-xs text-white/80">
                {isEn ? `${players.length} / 4 players joined` : `${players.length} / ৪ জন যোগ দিয়েছেন`}
              </p>
              <div className="my-3 flex flex-wrap justify-center gap-1.5">
                {players.map((s) => (
                  <span key={s} className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-white ${SEAT_STYLES[s]?.bg}`}>
                    {seatLabel(s)}
                  </span>
                ))}
              </div>
              {players.length >= 2 ? (
                <button
                  type="button"
                  onClick={onStart}
                  className="touch-manipulation rounded-full bg-[#d98b3c] px-6 py-2.5 text-xs font-bold text-[#110d0a] shadow-lg transition hover:bg-[#e59a4d] active:scale-95"
                >
                  {isEn ? 'Start Game' : 'খেলা শুরু করুন'}
                </button>
              ) : (
                <p className="text-[11px] text-amber-300">
                  {isEn ? 'Waiting for at least 1 more guest...' : 'আরও কমপক্ষে ১ জন যোগ দিলে শুরু করা যাবে...'}
                </p>
              )}
              <p className="mt-3 text-[10.5px] text-white/80">
                {isEn ? 'Roll 6 to exit base · Capture or Home gives bonus roll' : '৬ উঠলে গুটি বের হবে · কাটা বা পাকা হলে বোনাস চাল'}
              </p>
            </div>
          )}

          {/* খেলা শেষ ওভারলে */}
          {showEndedOverlay && (
            <div className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-black/82 p-5 text-center text-white">
              <div className="mb-1.5 text-4xl">🏆</div>
              <h3 className="text-lg font-bold text-[#e5a663]">
                {isEn ? 'Game Over!' : 'খেলা শেষ!'}
              </h3>
              <div className="my-3 flex w-full max-w-[230px] flex-col gap-1.5">
                {winners.map((s, idx) => (
                  <div key={s} className="flex items-center justify-between rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold">
                    <span>{isEn ? `#${idx + 1}` : rankLabelBn(idx + 1)} · {seatLabel(s)}</span>
                    <span>{idx === 0 ? '🥇' : idx === 1 ? '🥈' : '🥉'}</span>
                  </div>
                ))}
              </div>
              <div className="mt-2 flex gap-2.5">
                <button
                  type="button"
                  onClick={onRematch}
                  className="touch-manipulation rounded-full bg-[#d98b3c] px-5 py-2 text-xs font-bold text-[#110d0a] active:scale-95"
                >
                  {isEn ? 'Play Again' : 'আরেকবার খেলুন'}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="touch-manipulation rounded-full border border-white/25 bg-white/10 px-5 py-2 text-xs font-semibold text-white active:scale-95"
                >
                  {isEn ? 'Close' : 'বন্ধ করুন'}
                </button>
              </div>
            </div>
          )}

          {/* বের হওয়ার কনফার্মেশন */}
          {showExitConfirm && (
            <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/78 p-5 text-center text-white">
              <div className="rounded-2xl border border-[#6b4f35]/70 bg-[#221710] p-5 shadow-2xl">
                <h3 className="text-base font-bold">{isEn ? 'Leave the game?' : 'খেলা থেকে বের হতে চান?'}</h3>
                <div className="mt-4 flex justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setShowExitConfirm(false)}
                    className="touch-manipulation rounded-full border border-white/25 bg-white/10 px-4 py-2 text-xs font-semibold text-white"
                  >
                    {isEn ? 'Stay' : 'থাকুন'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowExitConfirm(false);
                      onClose();
                    }}
                    className="touch-manipulation rounded-full bg-red-600 px-4 py-2 text-xs font-bold text-white"
                  >
                    {isEn ? 'Leave' : 'বের হন'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* নিচের কন্ট্রোল বার */}
      <div className={`flex items-center justify-between gap-2 border-t px-3 py-2.5 ${t.footerBg}`}>
        <button
          type="button"
          onClick={onOpenTeaDrawer}
          className={`relative flex h-11 w-11 shrink-0 touch-manipulation items-center justify-center rounded-full border border-current/15 ${t.inputBg}`}
        >
          <span className="text-lg">+</span>
          {refillNeeded && (
            <span className="absolute -top-0.5 -right-0.5 h-3 w-3 rounded-full bg-[#e5a663] ring-2 ring-[#110d0a] animate-pulse" />
          )}
        </button>

        <button
          type="button"
          disabled={!isMyTurn}
          onClick={handleRollClick}
          className={`flex h-12 flex-1 touch-manipulation items-center justify-center gap-3.5 rounded-full px-4 text-sm font-bold transition active:scale-[0.98] ${
            isMyTurn
              ? `bg-[#d98b3c] text-[#110d0a] shadow-[0_4px_18px_rgba(217,139,60,0.4)] hover:bg-[#e59a4d] ${
                  secondsLeft <= 5 ? 'sl-turn-urgent ring-2 ring-red-400' : ''
                }`
              : `${t.inputBg} ${t.muted} opacity-85 cursor-not-allowed`
          }`}
        >
          <Dice3D value={displayDice} rolling={isRolling} />
          <span>
            {isRolling
              ? isEn ? 'Rolling...' : 'ডাইস ঘুরছে...'
              : canSelectToken
                ? isEn ? 'Tap a token!' : 'গুটি সিলেক্ট করো!'
                : isMyTurn
                  ? isEn ? 'Roll Dice' : 'ডাইস চালুন'
                  : game?.status === 'playing' && currentTurnSeat
                    ? isEn ? `Guest ${currentTurnSeat}...` : `অতিথি ${currentTurnSeat}...`
                    : title}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenChat}
          className={`relative flex h-11 w-11 shrink-0 touch-manipulation items-center justify-center rounded-full border border-current/15 ${t.inputBg}`}
        >
          <span>💬</span>
          {unreadCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 flex h-4.5 min-w-[18px] items-center justify-center rounded-full bg-[#e5a663] px-1 text-[9.5px] font-bold text-[#110d0a]">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </button>
      </div>

      {/* নিয়মাবলী পপ-আপ */}
      {showRulesModal && (
        <div
          className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-[#18110c] p-5 text-white"
          onClick={() => setShowRulesModal(false)}
        >
          <div className="w-full max-w-[300px] space-y-2.5 text-center" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-bold text-[#e5a663]">{isEn ? 'How to Play' : 'খেলার নিয়ম'}</h3>
            <p className="rounded-xl bg-[#241912] p-3 text-xs leading-relaxed">
              {isEn
                ? 'Roll a 6 to move a token out of base. Rolling 6, capturing an opponent, or reaching home gives a bonus roll.'
                : 'ঘর থেকে গুটি বের করতে ৬ তুলতে হবে। ৬ উঠলে, অন্যের গুটি কাটলে অথবা পাকা ঘরে পৌঁছালে বোনাস চাল পাবে।'}
            </p>
            <p className="rounded-xl bg-[#241912] p-3 text-xs leading-relaxed">
              {isEn
                ? 'Three 6s in a row cancels the turn. Star and start tiles are safe zones.'
                : 'পরপর তিনবার ৬ উঠলে চাল বাতিল হবে। স্টার ও স্টার্ট ঘরগুলো নিরাপদ।'}
            </p>
            <button
              type="button"
              onClick={() => setShowRulesModal(false)}
              className="mt-2 w-full rounded-full bg-[#d98b3c] py-2.5 text-sm font-bold text-[#110d0a]"
            >
              {isEn ? 'Got it' : 'বুঝেছি'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}