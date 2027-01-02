// @ts-nocheck
'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { playDiceRollSound, playSlideSound } from './gameSounds';

const DICE_ROLL_DURATION_MS = 1500;

const LADDERS = {
  2: 38,
  4: 14,
  9: 31,
  33: 85,
  52: 88,
  80: 99
};

const SNAKES = {
  51: { tail: 11, img: '/images/snake-green.png', flip: false, wPct: 15.5, pad: 10, dxOff: -1.5, dyOff: -2 },
  56: { tail: 15, img: '/images/snake-green.png', flip: true,  wPct: 19,   pad: 11, dxOff: 0,    dyOff: -2.5 },
  62: { tail: 57, img: '/images/snake-dark.png',  flip: false, wPct: 15,   pad: 6,  dxOff: 0,    dyOff: -1 },
  92: { tail: 53, img: '/images/snake-cobra.png', flip: false, wPct: 17.5, pad: 6,  dxOff: 0,    dyOff: -1.5 },
  98: { tail: 8,  img: '/images/snake-cobra.png', flip: true,  wPct: 20,   pad: 10, dxOff: -1.8, dyOff: -2.8 }
};

const FIXED_SEAT_STYLES = {
  1: {
    bg: 'bg-[#dc2626]',
    grad: 'radial-gradient(circle at 32% 30%, #ff7b7b 0%, #dc2626 55%, #7f1d1d 100%)',
    ring: 'ring-[#f87171]',
    text: 'text-[#f87171]'
  },
  2: {
    bg: 'bg-[#16a34a]',
    grad: 'radial-gradient(circle at 32% 30%, #6ee7b7 0%, #16a34a 55%, #14532d 100%)',
    ring: 'ring-[#4ade80]',
    text: 'text-[#4ade80]'
  },
  3: {
    bg: 'bg-[#2563eb]',
    grad: 'radial-gradient(circle at 32% 30%, #93c5fd 0%, #2563eb 55%, #1e3a8a 100%)',
    ring: 'ring-[#60a5fa]',
    text: 'text-[#60a5fa]'
  },
  4: {
    bg: 'bg-[#ca8a04]',
    grad: 'radial-gradient(circle at 32% 30%, #fef08a 0%, #eab308 55%, #854d0e 100%)',
    ring: 'ring-[#facc15]',
    text: 'text-[#facc15]'
  }
};

function getCellCoords(num) {
  const idx = Math.max(1, num) - 1;
  const rowFromBottom = Math.floor(idx / 10);
  const colInRow = idx % 10;
  const col = rowFromBottom % 2 === 0 ? colInRow : 9 - colInRow;
  const row = 9 - rowFromBottom;
  return { row, col };
}

function getCellCenterPct(num) {
  const { row, col } = getCellCoords(num);
  return { x: col * 10 + 5, y: row * 10 + 5 };
}

const VINTAGE_TILES = ['#f7efe0', '#eadbc2', '#e4d0b2', '#efe4cf'];

function getPawnOffset(index, total) {
  if (total <= 1) return { ox: 0, oy: 0 };
  const slots = [
    { ox: -1.8, oy: -1.6 },
    { ox: 1.8, oy: 1.6 },
    { ox: 1.8, oy: -1.6 },
    { ox: -1.8, oy: 1.6 }
  ];
  return slots[index % slots.length];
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
    <div
      style={{
        width: '30px',
        height: '30px',
        perspective: '220px',
        flexShrink: 0
      }}
    >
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

function MiniDieOne() {
  return (
    <span
      className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[5px] border border-[#664423]/50 shadow-sm"
      style={{ background: 'linear-gradient(145deg, #fffdf9 0%, #efe2cb 100%)' }}
    >
      <span className="h-2 w-2 rounded-full bg-[#dc2626]" />
    </span>
  );
}

const rankLabelBn = (rank) => {
  if (rank === 1) return '১ম';
  if (rank === 2) return '২য়';
  if (rank === 3) return '৩য়';
  return `${rank}র্থ`;
};

export default function SnakeLaddersBoard({
  game,
  mySeat,
  lang = 'bn',
  theme = 'system',
  t,
  unreadCount = 0,
  toastText = '',
  refillNeeded = false,
  onRoll,
  onStart,
  onRematch,
  onClose,
  onOpenChat,
  onOpenTeaDrawer
}) {
  const [secondsLeft, setSecondsLeft] = useState(45);
  const [isRolling, setIsRolling] = useState(false);
  const [isAnimatingMove, setIsAnimatingMove] = useState(false);
  const [soundMuted, setSoundMuted] = useState(false);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [displayDice, setDisplayDice] = useState(game?.lastRoll || 1);
  const [displayPositions, setDisplayPositions] = useState(game?.positions || {});
  const [slideDurations, setSlideDurations] = useState({});
  const [displayEvent, setDisplayEvent] = useState(game?.lastEvent || null);
  const [hasClickedRoll, setHasClickedRoll] = useState(false);
  const [showWinnerModal, setShowWinnerModal] = useState(false);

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
  const title = isEn ? 'Snakes & Ladders' : 'সাপ লুডু';
  const currentTurnSeat = game?.currentTurnSeat;
  const players = game?.players || [];
  const winners = game?.winners || [];
  const leftPlayers = game?.leftPlayers || [];

  const isMyTurn =
    game?.status === 'playing' &&
    currentTurnSeat === mySeat &&
    !isRolling &&
    !isAnimatingMove &&
    !hasClickedRoll;

  const allSeats = useMemo(() => {
    const set = new Set([...players, ...winners, ...leftPlayers]);
    return Array.from(set).sort((a, b) => a - b);
  }, [players, winners, leftPlayers]);

  const boardSeats = useMemo(() => {
    return allSeats.filter((s) => (displayPositions[s] ?? 0) >= 1);
  }, [allSeats, displayPositions]);

  useEffect(() => {
    if (!game || game.status !== 'playing' || !game.turnEndsAt) return;
    const update = () => {
      const rem = Math.max(0, Math.ceil((game.turnEndsAt - Date.now()) / 1000));
      setSecondsLeft(rem);
    };
    update();
    const id = setInterval(update, 250);
    return () => clearInterval(id);
  }, [game?.status, game?.turnEndsAt, game?.turnIdx, game?.pendingMove]);

  useEffect(() => {
    const ev = game?.lastEvent;
    if (!ev || !ev.ts) {
      setDisplayPositions(game?.positions || {});
      setDisplayDice(game?.lastRoll || 1);
      setDisplayEvent(null);
      setHasClickedRoll(false);
      setShowWinnerModal(game?.status === 'ended');
      return;
    }

    if (ev.ts === lastEventTsRef.current) return;
    lastEventTsRef.current = ev.ts;

    clearScheduled();
    setShowWinnerModal(false);
    setIsRolling(true);
    setIsAnimatingMove(true);
    setHasClickedRoll(false);

    playDiceRollSound(DICE_ROLL_DURATION_MS, soundMutedRef.current);

    schedule(() => {
      setDisplayDice(ev.roll);
      setDisplayEvent(ev);
      setIsRolling(false);

      const seat = ev.seat;
      const isSpecial = ev.kind === 'ladder' || ev.kind === 'snake';

      if (ev.kind === 'bonus_one') {
        if (ev.from === 0) {
          const targetPreview = ev.pending || 1;
          setSlideDurations((prev) => ({ ...prev, [seat]: 650 }));
          setDisplayPositions((prev) => ({ ...prev, [seat]: targetPreview }));
          playSlideSound(650, 'flat', soundMutedRef.current);
          schedule(() => {
            setIsAnimatingMove(false);
          }, 700);
          return;
        }
        setIsAnimatingMove(false);
        return;
      }

      if (ev.kind === 'triple_one') {
        if (ev.from === 0) {
          setSlideDurations((prev) => ({ ...prev, [seat]: 450 }));
          setDisplayPositions((prev) => ({ ...prev, [seat]: 0 }));
        }
        setIsAnimatingMove(false);
        return;
      }

      if (ev.kind === 'overshoot' || ev.kind === 'need_one') {
        setIsAnimatingMove(false);
        return;
      }

      if (isSpecial) {
        const firstLegMs = 700;
        const pauseMs = ev.kind === 'snake' ? 350 : 300;
        const secondLegMs = ev.kind === 'snake' ? 1250 : 1150;

        setSlideDurations((prev) => ({ ...prev, [seat]: firstLegMs }));
        setDisplayPositions((prev) => ({ ...prev, [seat]: ev.mid }));
        playSlideSound(firstLegMs, 'flat', soundMutedRef.current);

        schedule(() => {
          setSlideDurations((prev) => ({ ...prev, [seat]: secondLegMs }));
          setDisplayPositions((prev) => ({ ...prev, [seat]: ev.to }));
          playSlideSound(
            secondLegMs,
            ev.kind === 'ladder' ? 'up' : 'down',
            soundMutedRef.current
          );

          schedule(() => {
            setIsAnimatingMove(false);
            if (game?.status === 'ended') {
              setShowWinnerModal(true);
            }
          }, secondLegMs + 100);
        }, firstLegMs + pauseMs);
      } else {
        const moveMs = 950;
        setSlideDurations((prev) => ({ ...prev, [seat]: moveMs }));
        setDisplayPositions((prev) => ({ ...prev, [seat]: ev.to }));
        playSlideSound(moveMs, 'flat', soundMutedRef.current);

        schedule(() => {
          setIsAnimatingMove(false);
          if (game?.status === 'ended') {
            setShowWinnerModal(true);
          }
        }, moveMs + 100);
      }
    }, DICE_ROLL_DURATION_MS);

    return () => clearScheduled();
  }, [game?.lastEvent?.ts]);

  useEffect(() => {
    if (game?.status === 'lobby' || (game?.status === 'playing' && !game?.lastEvent)) {
      clearScheduled();
      setDisplayPositions(game?.positions || {});
      setSlideDurations({});
      setDisplayDice(1);
      setDisplayEvent(null);
      setIsRolling(false);
      setIsAnimatingMove(false);
      setHasClickedRoll(false);
      setShowWinnerModal(false);
      setShowExitConfirm(false);
      lastEventTsRef.current = null;
    }
  }, [game?.status, game?.lastEvent]);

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

  const gridCells = useMemo(() => {
    const arr = [];
    for (let r = 0; r < 10; r++) {
      const rowFromBottom = 9 - r;
      for (let c = 0; c < 10; c++) {
        const colInRow = rowFromBottom % 2 === 0 ? c : 9 - c;
        const num = rowFromBottom * 10 + colInRow + 1;
        arr.push(num);
      }
    }
    return arr;
  }, []);

  const pawnSlotMap = useMemo(() => {
    const bySquare = {};
    boardSeats.forEach((seat) => {
      const pos = displayPositions[seat];
      if (!bySquare[pos]) bySquare[pos] = [];
      bySquare[pos].push(seat);
    });
    const out = {};
    Object.values(bySquare).forEach((list) => {
      list.forEach((seat, idx) => {
        out[seat] = { idx, total: list.length };
      });
    });
    return out;
  }, [boardSeats, displayPositions]);

  const seatLabel = (seat) => {
    if (seat === mySeat) return isEn ? 'You' : 'তুমি';
    return isEn ? `Guest ${seat}` : `অতিথি ${seat}`;
  };

  const dotsText =
    displayEvent?.kind === 'triple_one'
      ? '● ● ●'
      : displayEvent?.kind === 'bonus_one'
        ? displayEvent.ones === 2
          ? '● ● ○'
          : '● ○ ○'
        : null;

  const eventBanner = (() => {
    const ev = displayEvent;
    if (!ev) return null;
    if (ev.kind === 'bonus_one' || ev.kind === 'triple_one') return null;

    const isMe = ev.seat === mySeat;
    const who = seatLabel(ev.seat);

    if (ev.rank) {
      return isEn
        ? `🏆 ${who} finished #${ev.rank}!`
        : isMe
          ? `🏆 তুমি ${rankLabelBn(ev.rank)} হয়ে জিতেছ!`
          : `🏆 ${who} ${rankLabelBn(ev.rank)} হয়ে জিতেছেন!`;
    }
    if (ev.kind === 'need_one') {
      return isEn
        ? `${who} rolled ${ev.roll} (needs 1 to start)`
        : isMe
          ? `তুমি ${ev.roll} পেলে (শুরু করতে ১ লাগবে)`
          : `${who} ${ev.roll} পেলেন (শুরু করতে ১ লাগবে)`;
    }
    if (ev.kind === 'ladder') {
      if (isEn) return `🪜 ${who} climbed ${ev.mid} → ${ev.to}!`;
      return isMe
        ? `🪜 তুমি মই বেয়ে ${ev.mid} থেকে ${ev.to}-এ উঠলে!`
        : `🪜 ${who} মই বেয়ে ${ev.mid} থেকে ${ev.to}-এ উঠলেন!`;
    }
    if (ev.kind === 'snake') {
      if (isEn) return `🐍 ${who} bit by snake ${ev.mid} → ${ev.to}!`;
      return isMe
        ? `🐍 তোমাকে সাপে কাটল! ${ev.mid} থেকে ${ev.to}-এ নামলে!`
        : `🐍 ${who}-কে সাপে কাটল! ${ev.mid} থেকে ${ev.to}-এ নামলেন!`;
    }
    if (ev.kind === 'overshoot') {
      if (isEn) return `${who} rolled ${ev.roll} (needs exact 100)`;
      return isMe
        ? `তুমি ${ev.roll} পেলে (ঠিক ১০০ লাগবে)`
        : `${who} ${ev.roll} পেলেন (ঠিক ১০০ লাগবে)`;
    }
    if (ev.kind === 'timeout') {
      if (isEn) return `⏱ Auto-roll: ${who} rolled ${ev.roll}`;
      return isMe
        ? `⏱ অটো-চাল: তুমি ${ev.roll} পেলে`
        : `⏱ অটো-চাল: ${who} ${ev.roll} পেলেন`;
    }
    const moveVal = ev.totalMove || ev.roll;
    if (isEn) return `${who} moved ${moveVal} → ${ev.to}`;
    return isMe
      ? `তুমি ${moveVal} ঘর এগিয়ে ${ev.to}-এ গেলে`
      : `${who} ${moveVal} ঘর এগিয়ে ${ev.to}-এ গেলেন`;
  })();

  const isLight = theme === 'light';
  const showEndedOverlay = game?.status === 'ended' && showWinnerModal && !isRolling && !isAnimatingMove;

  return (
    <div className={`absolute inset-0 z-30 flex flex-col ${t.shellBg}`}>
      <style jsx global>{`
        @keyframes slDiceTumble {
          0%   { transform: rotateX(0deg) rotateY(0deg) rotateZ(0deg) scale(1); }
          20%  { transform: rotateX(210deg) rotateY(150deg) rotateZ(60deg) scale(1.1); }
          45%  { transform: rotateX(480deg) rotateY(330deg) rotateZ(150deg) scale(1.05); }
          70%  { transform: rotateX(780deg) rotateY(540deg) rotateZ(240deg) scale(1.1); }
          100% { transform: rotateX(1080deg) rotateY(720deg) rotateZ(360deg) scale(1); }
        }
        .sl-dice-tumble {
          animation: slDiceTumble 1.5s cubic-bezier(0.28, 0.08, 0.22, 1) forwards;
        }
        @keyframes slPulseWarn {
          0%, 100% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.55); }
          50%      { box-shadow: 0 0 0 8px rgba(239, 68, 68, 0); }
        }
        .sl-turn-urgent {
          animation: slPulseWarn 0.9s ease-in-out infinite;
        }
        @keyframes slConfettiFall {
          0%   { transform: translateY(-10px) rotate(0deg); opacity: 1; }
          100% { transform: translateY(340px) rotate(540deg); opacity: 0; }
        }
        .sl-confetti-piece {
          position: absolute;
          top: -8px;
          width: 7px;
          height: 11px;
          border-radius: 2px;
          animation: slConfettiFall 2.2s linear forwards;
          pointer-events: none;
        }
      `}</style>

      {/* টপ বার */}
      <div className={`flex items-center justify-between border-b px-3.5 py-2.5 ${t.headerBg}`}>
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-lg">🎲</span>
          <div className="min-w-0 leading-tight">
            <h2 className="truncate text-[14px] font-bold">{title}</h2>
            {game?.status === 'playing' && currentTurnSeat && (
              <span className={`flex items-center gap-1.5 text-[10.5px] font-medium ${FIXED_SEAT_STYLES[currentTurnSeat]?.text || t.muted}`}>
                <span className={`h-2 w-2 rounded-full ${FIXED_SEAT_STYLES[currentTurnSeat]?.bg || 'bg-[#d98b3c]'}`} />
                {isMyTurn
                  ? isEn
                    ? game?.pendingMove > 0 ? 'Your Bonus Turn' : 'Your Turn'
                    : game?.pendingMove > 0 ? 'তোমার বোনাস চাল' : 'তোমার চাল'
                  : isEn
                    ? `Guest ${currentTurnSeat} Turn`
                    : `অতিথি ${currentTurnSeat}-এর চাল`}
                <span className={`ml-1 ${secondsLeft <= 6 ? 'text-red-400 font-bold animate-pulse' : t.muted}`}>
                  · {secondsLeft}s
                </span>
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowRulesModal((prev) => !prev)}
            className={`flex h-8 w-8 touch-manipulation items-center justify-center rounded-full border transition active:scale-95 ${
              showRulesModal
                ? 'border-[#e5a663] bg-[#e5a663]/20 text-[#e5a663]'
                : `border-current/15 hover:bg-black/15 ${t.muted}`
            }`}
            title={isEn ? 'Rules' : 'খেলার নিয়ম'}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="16" x2="12" y2="12" />
              <line x1="12" y1="8" x2="12.01" y2="8" />
            </svg>
          </button>
          <button
            type="button"
            onClick={() => setSoundMuted((m) => !m)}
            className={`flex h-8 w-8 touch-manipulation items-center justify-center rounded-full border border-current/15 transition hover:bg-black/15 active:scale-95 ${t.muted}`}
            title={soundMuted ? (isEn ? 'Unmute Sound' : 'সাউন্ড চালু করুন') : (isEn ? 'Mute Sound' : 'সাউন্ড বন্ধ করুন')}
          >
            {soundMuted ? (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                <line x1="23" y1="9" x2="17" y2="15" />
                <line x1="17" y1="9" x2="23" y2="15" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
              </svg>
            )}
          </button>
          <button
            type="button"
            onClick={handleCloseClick}
            className={`flex h-8 w-8 touch-manipulation items-center justify-center rounded-full border border-current/15 text-xs transition hover:bg-black/15 active:scale-95 ${t.muted}`}
            aria-label="Close game"
          >
            ✕
          </button>
        </div>
      </div>

      {/* অস্থায়ী টোস্ট (চা অর্ডার/সিস্টেম) / ● ○ ○ ডট / ইভেন্ট ব্যানার */}
      <div className="relative flex min-h-[30px] items-center justify-center px-3 pt-1.5">
        {toastText ? (
          <div className={`rounded-full border border-[#d98b3c]/50 px-3 py-0.5 text-[11px] font-medium shadow-md ${t.optionActive}`}>
            {toastText}
          </div>
        ) : dotsText ? (
          <div
            className={`rounded-full px-3.5 py-0.5 text-[12px] font-bold tracking-[0.25em] ${
              displayEvent?.kind === 'triple_one'
                ? 'bg-red-500/20 text-red-400 border border-red-400/40'
                : displayEvent?.ones === 2
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
                  : t.sysChip
            }`}
          >
            {dotsText}
          </div>
        ) : eventBanner ? (
          <div className={`rounded-full px-3 py-0.5 text-[11px] font-medium ${t.sysChip}`}>
            {eventBanner}
          </div>
        ) : null}
      </div>

      {/* মূল বোর্ড এরিয়া — সবসময় পুরো বর্গাকার (aspect-square) */}
      <div className="flex flex-1 flex-col items-center justify-center px-2.5 py-2 overflow-hidden">
        <div
          className={`relative aspect-square w-full max-w-[392px] overflow-hidden rounded-xl border-[5px] shadow-[0_14px_35px_rgba(0,0,0,0.45)] ${
            isLight
              ? 'border-[#6d4526] bg-[#eadbc2]'
              : 'border-[#5a3a21] bg-[#2a1f16]'
          }`}
        >
          {/* লেয়ার ১: ১০×১০ ভিন্টেজ ঘর */}
          <div className="grid h-full w-full grid-cols-10 grid-rows-10">
            {gridCells.map((num, idx) => {
              const row = Math.floor(idx / 10);
              const col = idx % 10;
              const isStart = num === 1;
              const isFinish = num === 100;
              const bg = isFinish
                ? '#f59e0b'
                : isStart
                  ? '#d6cbb8'
                  : VINTAGE_TILES[(row * 3 + col) % VINTAGE_TILES.length];

              return (
                <div
                  key={`tile_${num}`}
                  style={{ backgroundColor: bg }}
                  className="border-[0.5px] border-[#6b4f35]/30"
                />
              );
            })}
          </div>

          {/* লেয়ার ২: ট্রান্সপারেন্ট PNG মই ও সাপ */}
          <div className="pointer-events-none absolute inset-0 z-10 h-full w-full overflow-hidden">
            {Object.entries(LADDERS).map(([fromStr, toNum]) => {
              const a = getCellCenterPct(Number(fromStr));
              const b = getCellCenterPct(toNum);
              const dx = b.x - a.x;
              const dy = b.y - a.y;
              const len = Math.hypot(dx, dy);
              const midX = (a.x + b.x) / 2;
              const midY = (a.y + b.y) / 2;
              const angle = (Math.atan2(dy, dx) * 180) / Math.PI + 90;

              return (
                <img
                  key={`lad_${fromStr}`}
                  src="/images/ladder.png"
                  alt=""
                  draggable={false}
                  style={{
                    position: 'absolute',
                    left: `${midX}%`,
                    top: `${midY}%`,
                    height: `${len + 3.5}%`,
                    width: '7.2%',
                    objectFit: 'fill',
                    transform: `translate3d(-50%, -50%, 0) rotate(${angle}deg)`,
                    opacity: 0.92
                  }}
                />
              );
            })}

            {Object.entries(SNAKES).map(([headStr, cfg]) => {
              const h = getCellCenterPct(Number(headStr));
              const tl = getCellCenterPct(cfg.tail);
              const dx = tl.x - h.x;
              const dy = tl.y - h.y;
              const len = Math.hypot(dx, dy);
              const midX = (h.x + tl.x) / 2 + (cfg.dxOff || 0);
              const midY = (h.y + tl.y) / 2 + (cfg.dyOff || 0);
              const angle = (Math.atan2(dy, dx) * 180) / Math.PI - 90;

              return (
                <img
                  key={`snk_${headStr}`}
                  src={cfg.img}
                  alt=""
                  draggable={false}
                  style={{
                    position: 'absolute',
                    left: `${midX}%`,
                    top: `${midY}%`,
                    height: `${len + (cfg.pad || 8)}%`,
                    width: `${cfg.wPct}%`,
                    objectFit: 'fill',
                    transform: `translate3d(-50%, -50%, 0) rotate(${angle}deg)${cfg.flip ? ' scaleX(-1)' : ''}`,
                    opacity: 0.95
                  }}
                />
              );
            })}
          </div>

          {/* লেয়ার ৩: কাঠের ওপর খোদাই করা নাম্বার */}
          <div className="pointer-events-none absolute inset-0 z-20 grid h-full w-full grid-cols-10 grid-rows-10">
            {gridCells.map((num) => {
              const isFinish = num === 100;
              return (
                <div key={`num_${num}`} className="relative p-[2px]">
                  <span
                    className={`inline-block text-[8.5px] sm:text-[9px] font-extrabold leading-none ${
                      isFinish ? 'text-[#451a03]' : 'text-[#3d2511]'
                    }`}
                    style={{
                      textShadow: isFinish
                        ? '0 1px 0 rgba(255,235,175,0.65), 0 -0.5px 1px rgba(60,25,0,0.45)'
                        : '0 1px 0 rgba(255,248,235,0.55), 0 -0.5px 1px rgba(45,28,12,0.45)'
                    }}
                  >
                    {isFinish ? '★100' : num}
                  </span>
                </div>
              );
            })}
          </div>

          {/* লেয়ার ৪: বোর্ডের ভেতরের গুটি (GPU accelerated transform: translate3d) */}
          <div className="pointer-events-none absolute inset-0 z-30">
            {boardSeats.map((seat) => {
              const isLeft = leftPlayers.includes(seat);
              const pos = displayPositions[seat];
              const center = getCellCenterPct(pos);
              const slot = pawnSlotMap[seat] || { idx: 0, total: 1 };
              const { ox, oy } = getPawnOffset(slot.idx, slot.total);
              const st = FIXED_SEAT_STYLES[seat] || FIXED_SEAT_STYLES[1];
              const isMine = seat === mySeat;
              const dur = slideDurations[seat] || 800;
              const multi = slot.total > 1;
              const rankIdx = winners.indexOf(seat);
              const targetX = (center.x + ox) * 10;
              const targetY = (center.y + oy) * 10;

              return (
                <span
                  key={`pawn_${seat}`}
                  style={{
                    position: 'absolute',
                    left: 0,
                    top: 0,
                    width: '10%',
                    height: '10%',
                    transform: `translate3d(${targetX - 50}%, ${targetY - 50}%, 0)`,
                    willChange: 'transform',
                    opacity: isLeft ? 0.35 : 1,
                    transition: `transform ${dur}ms cubic-bezier(0.25, 0.82, 0.25, 1), opacity 0.3s ease`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                >
                  <span
                    style={{
                      background: st.grad,
                      filter: isLeft ? 'grayscale(0.95)' : 'none'
                    }}
                    className={`${
                      multi
                        ? 'h-4 w-4 text-[7.5px] border'
                        : 'h-5.5 w-5.5 sm:h-6 sm:w-6 text-[10px] border-[1.5px]'
                    } flex items-center justify-center rounded-full border-white/95 font-bold text-white shadow-[0_3px_7px_rgba(0,0,0,0.55),inset_0_1px_1px_rgba(255,255,255,0.55)] ${
                      isMine && !isLeft ? 'ring-2 ring-[#fef08a]/95 z-10' : ''
                    }`}
                  >
                    {rankIdx !== -1 ? '🏆' : isMine ? '★' : seat}
                  </span>
                </span>
              );
            })}
          </div>

          {/* লবি ওভারলে */}
          {game?.status === 'lobby' && (
            <div className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-black/75 p-5 text-center text-white">
              <div className="mb-2 text-3xl">🎲</div>
              <h3 className="text-base font-bold">{title}</h3>
              <p className="mt-1 text-xs text-white/80">
                {isEn
                  ? `${players.length} / 4 players joined`
                  : `${players.length} / ৪ জন যোগ দিয়েছেন`}
              </p>
              <div className="my-3 flex flex-wrap justify-center gap-1.5">
                {players.map((s) => (
                  <span key={s} className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-white ${FIXED_SEAT_STYLES[s]?.bg}`}>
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
                {isEn
                  ? 'Roll 1 to start · 1 gives a bonus roll · three 1s cancel the turn'
                  : 'শুরু করতে ১ তুলুন · ১ উঠলে বোনাস চাল · পরপর তিনবার ১ উঠলে বাতিল'}
              </p>
            </div>
          )}

          {/* খেলা শেষ ফাইনাল লিডারবোর্ড ওভারলে + কনফেটি */}
          {showEndedOverlay && (
            <div className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-black/82 p-5 text-center text-white">
              <div className="pointer-events-none absolute inset-0 overflow-hidden">
                {['#f59e0b', '#ef4444', '#22c55e', '#3b82f6', '#eab308', '#ec4899', '#a855f7', '#14b8a6'].map((color, i) => (
                  <span
                    key={i}
                    className="sl-confetti-piece"
                    style={{
                      left: `${8 + i * 11.5}%`,
                      backgroundColor: color,
                      animationDelay: `${(i % 4) * 0.18}s`
                    }}
                  />
                ))}
              </div>
              <div className="mb-1.5 text-4xl">🏆</div>
              <h3 className="text-lg font-bold text-[#e5a663]">
                {isEn ? 'Game Over!' : 'খেলা শেষ!'}
              </h3>
              <div className="my-3 flex w-full max-w-[230px] flex-col gap-1.5">
                {winners.map((s, idx) => (
                  <div
                    key={s}
                    className="flex items-center justify-between rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold"
                  >
                    <span>
                      {isEn ? `#${idx + 1}` : rankLabelBn(idx + 1)} · {seatLabel(s)}
                    </span>
                    <span>{idx === 0 ? '🥇' : idx === 1 ? '🥈' : '🥉'}</span>
                  </div>
                ))}
                {players.map((s) => (
                  <div
                    key={s}
                    className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-1.5 text-xs text-white/75"
                  >
                    <span>{seatLabel(s)}</span>
                    <span>{displayPositions[s] || 0}</span>
                  </div>
                ))}
              </div>
              <div className="mt-2 flex gap-2.5">
                <button
                  type="button"
                  onClick={onRematch}
                  className="touch-manipulation rounded-full bg-[#d98b3c] px-5 py-2 text-xs font-bold text-[#110d0a] transition hover:bg-[#e59a4d] active:scale-95"
                >
                  {isEn ? 'Play Again' : 'আরেকবার খেলুন'}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="touch-manipulation rounded-full border border-white/25 bg-white/10 px-5 py-2 text-xs font-semibold text-white transition hover:bg-white/20 active:scale-95"
                >
                  {isEn ? 'Close' : 'বন্ধ করুন'}
                </button>
              </div>
            </div>
          )}

          {/* খেলা থেকে বের হওয়ার কনফার্মেশন পপ-আপ */}
          {showExitConfirm && (
            <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-black/78 p-5 text-center text-white">
              <div className="rounded-2xl border border-[#6b4f35]/70 bg-[#221710] p-5 shadow-2xl">
                <h3 className="text-base font-bold">
                  {isEn ? 'Leave the game?' : 'খেলা থেকে বের হতে চান?'}
                </h3>
                <p className="mt-1.5 max-w-[240px] text-[11.5px] leading-relaxed text-[#f5ede0]/85">
                  {players.length <= 2
                    ? isEn
                      ? 'Only 2 players are left, so leaving will end the game.'
                      : 'মাত্র ২ জন খেলছেন, তাই বের হলে খেলা শেষ হয়ে যাবে।'
                    : isEn
                      ? 'Others will keep playing and your pawn will stay faded.'
                      : 'বাকিদের খেলা চলতে থাকবে এবং তোমার গুটি হালকা হয়ে থাকবে।'}
                </p>
                <div className="mt-4 flex justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setShowExitConfirm(false)}
                    className="touch-manipulation rounded-full border border-white/25 bg-white/10 px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/20 active:scale-95"
                  >
                    {isEn ? 'Stay' : 'খেলায় থাকুন'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowExitConfirm(false);
                      onClose();
                    }}
                    className="touch-manipulation rounded-full bg-red-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-red-500 active:scale-95"
                  >
                    {isEn ? 'Leave' : 'বের হন'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ৪ খেলোয়াড়ের স্ট্যাটাস পিল — বাইরে থাকলে '· বাইরে' দেখাবে */}
        <div className="mt-2.5 flex w-full max-w-[392px] flex-wrap items-center justify-center gap-1.5">
          {allSeats.map((seat) => {
            const isLeft = leftPlayers.includes(seat);
            const rankIdx = winners.indexOf(seat);
            const pos = displayPositions[seat] ?? 0;
            const st = FIXED_SEAT_STYLES[seat] || FIXED_SEAT_STYLES[1];
            const active = !isLeft && rankIdx === -1 && game?.status === 'playing' && currentTurnSeat === seat;

            return (
              <div
                key={seat}
                className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                  isLeft
                    ? 'border-current/10 opacity-45 line-through'
                    : active
                      ? `${st.ring} border-transparent ring-2 shadow-sm`
                      : 'border-current/12 opacity-85'
                } ${t.inputBg}`}
              >
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{
                    background: st.grad,
                    filter: isLeft ? 'grayscale(1)' : 'none'
                  }}
                />
                <span>{seatLabel(seat)}</span>
                <span className={t.muted}>
                  ·{' '}
                  {rankIdx !== -1
                    ? isEn ? `#${rankIdx + 1}🏆` : `${rankLabelBn(rankIdx + 1)}🏆`
                    : pos === 0
                      ? isEn ? 'Out' : 'বাইরে'
                      : pos}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* নিচের কন্ট্রোল বার */}
      <div className={`flex items-center justify-between gap-2 border-t px-3 py-2.5 ${t.footerBg}`}>
        <button
          type="button"
          onClick={onOpenTeaDrawer}
          className={`relative flex h-11 w-11 shrink-0 touch-manipulation items-center justify-center rounded-full border border-current/15 transition hover:text-[#d98b3c] active:scale-95 ${t.inputBg}`}
          title={isEn ? 'Tea & Snacks' : 'চা ও টা'}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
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
              : isAnimatingMove
                ? isEn ? 'Moving...' : 'গুটি চলছে...'
                : isMyTurn
                  ? isEn
                    ? game?.pendingMove > 0 ? 'Bonus Roll!' : 'Roll Dice'
                    : game?.pendingMove > 0 ? 'বোনাস চাল!' : 'ডাইস চালুন'
                  : winners.includes(mySeat)
                    ? isEn ? 'Finished!' : 'তুমি জিতেছ!'
                    : game?.status === 'playing' && currentTurnSeat
                      ? isEn ? `Guest ${currentTurnSeat}...` : `অতিথি ${currentTurnSeat}...`
                      : title}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenChat}
          className={`relative flex h-11 w-11 shrink-0 touch-manipulation items-center justify-center rounded-full border border-current/15 transition hover:text-[#d98b3c] active:scale-95 ${t.inputBg}`}
          title={isEn ? 'Chat' : 'চ্যাট'}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className="h-4.5 w-4.5">
            <line x1="22" y1="2" x2="11" y2="13" />
            <polygon points="22 2 15 22 11 13 2 9 22 2" />
          </svg>
          {unreadCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 flex h-4.5 min-w-[18px] items-center justify-center rounded-full bg-[#e5a663] px-1 text-[9.5px] font-bold text-[#110d0a] animate-pulse shadow-sm">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </button>
      </div>

      {/* খেলার নিয়ম পপ-আপ — পুরো গেম স্ক্রিন জুড়ে ও ক্লিন সলিড ডিজাইন */}
      {showRulesModal && (
        <div
          className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-[#18110c] p-5 text-white"
          onClick={() => setShowRulesModal(false)}
        >
          <button
            type="button"
            onClick={() => setShowRulesModal(false)}
            className="touch-manipulation absolute top-3.5 right-3.5 flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/5 text-sm text-white/80 transition hover:bg-white/15 hover:text-white active:scale-95"
            aria-label="Close rules"
          >
            ✕
          </button>

          <div
            className="flex w-full max-w-[320px] flex-col gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-center text-lg font-bold text-[#e5a663]">
              {isEn ? 'How to Play' : 'খেলার নিয়ম'}
            </h3>

            <div className="flex items-center gap-3 rounded-xl border border-[#5a3a21]/60 bg-[#241912] px-3.5 py-2.5 text-[12px] leading-relaxed text-[#f5ede0]">
              <MiniDieOne />
              <span>
                {isEn
                  ? 'To enter the board, roll a 1 first.'
                  : 'খেলা শুরু করে বোর্ডে ঢুকতে প্রথমে ১ তুলতে হবে।'}
              </span>
            </div>

            <div className="rounded-xl border border-[#5a3a21]/60 bg-[#241912] px-3.5 py-2.5 text-[12px] leading-relaxed text-[#f5ede0]">
              <div className="mb-1.5 flex items-center gap-2">
                <MiniDieOne />
                <span className="text-xs font-bold tracking-[0.2em] text-[#e5a663]">● ○ ○</span>
              </div>
              <p>
                {isEn
                  ? 'Whenever you roll a 1, these dots show up. It means you get a bonus roll and your 1 is saved.'
                  : 'যখনই ১ উঠবে, স্ক্রিনে এই ডটগুলো ভাসবে। এর মানে তুমি বোনাস চাল পাচ্ছো আর ১টা জমে থাকছে।'}
              </p>
            </div>

            <div className="rounded-xl border border-[#5a3a21]/60 bg-[#241912] px-3.5 py-2.5 text-[12px] leading-relaxed text-[#f5ede0]">
              <div className="mb-1.5">
                <span className="text-xs font-bold tracking-[0.2em] text-red-400">● ● ●</span>
              </div>
              <p>
                {isEn
                  ? 'If all three dots fill up with three 1s in a row, that whole turn gets canceled.'
                  : 'পরপর তিনবার ১ উঠে তিনটা ডটই ভরে গেলে ওই চালটা বাতিল হয়ে যাবে।'}
              </p>
            </div>

            <p className="px-1 text-center text-[11px] text-[#cbbca8]">
              {isEn
                ? 'With 3 or 4 players, the game goes on for 1st, 2nd, and 3rd place.'
                : '৩ বা ৪ জন খেললে ১ম, ২য় ও ৩য় হওয়া পর্যন্ত খেলা চলতে থাকবে।'}
            </p>

            <button
              type="button"
              onClick={() => setShowRulesModal(false)}
              className="touch-manipulation mt-1 w-full rounded-full bg-[#d98b3c] py-2.5 text-sm font-bold text-[#110d0a] transition hover:bg-[#e59a4d] active:scale-95"
            >
              {isEn ? 'Got it' : 'বুঝেছি'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}