// @ts-nocheck
'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  playDiceRollSound,
  playLudoStepSound,
  playLudoCaptureSound,
  playLudoHomeSound
} from './gameSounds';

const DICE_ROLL_DURATION_MS = 1400;
const STEP_DELAY_MS = 210;
const RETURN_STEP_DELAY_MS = 45;

// বোর্ডের মূল ভিনটেজ রঙ অক্ষত রাখা হয়েছে
const SEAT_STYLES = {
  1: {
    nameBn: 'লাল', nameEn: 'Red',
    bg: 'bg-[#c83e37]',
    grad: 'radial-gradient(circle at 32% 28%, #f2847e 0%, #c83e37 58%, #7d1f1a 100%)',
    ring: 'ring-[#f87171]',
    text: 'text-[#f87171]'
  },
  2: {
    nameBn: 'সবুজ', nameEn: 'Green',
    bg: 'bg-[#2e8b57]',
    grad: 'radial-gradient(circle at 32% 28%, #78c99a 0%, #2e8b57 58%, #185231 100%)',
    ring: 'ring-[#4ade80]',
    text: 'text-[#4ade80]'
  },
  3: {
    nameBn: 'নীল', nameEn: 'Blue',
    bg: 'bg-[#2f65a8]',
    grad: 'radial-gradient(circle at 32% 28%, #8bb4e6 0%, #2f65a8 58%, #193961 100%)',
    ring: 'ring-[#60a5fa]',
    text: 'text-[#60a5fa]'
  },
  4: {
    nameBn: 'হলুদ', nameEn: 'Yellow',
    bg: 'bg-[#c9971d]',
    grad: 'radial-gradient(circle at 32% 28%, #f6db79 0%, #d4a424 58%, #8a640b 100%)',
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

const HOME_PATHS = {
  1: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5]],
  2: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7]],
  3: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9]],
  4: [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7]]
};

// খালি ভিনটেজ বোর্ডের (ghorludo.webp) ৪টি কোণার গোল বেস স্লটের কেন্দ্র
const BASE_SLOTS_PCT = {
  1: [[15.6, 17.2], [28.4, 17.2], [15.6, 30.0], [28.4, 30.0]], // লাল (টপ-লেফট)
  2: [[71.6, 17.2], [84.4, 17.2], [71.6, 30.0], [84.4, 30.0]], // সবুজ (টপ-রাইট)
  3: [[71.6, 72.4], [84.4, 72.4], [71.6, 85.2], [84.4, 85.2]], // নীল (বটম-রাইট)
  4: [[15.6, 72.4], [28.4, 72.4], [15.6, 85.2], [28.4, 85.2]]  // হলুদ (বটম-লেফট)
};

// মাঝখানের হোম ট্রায়াঙ্গেল (শতাংশভিত্তিক)
const HOME_FINISH_PCT = {
  1: [[43.5, 47.0], [43.5, 53.0], [46.5, 50.0], [42.0, 50.0]],
  2: [[47.0, 43.5], [53.0, 43.5], [50.0, 46.5], [50.0, 42.0]],
  3: [[56.5, 47.0], [56.5, 53.0], [53.5, 50.0], [58.0, 50.0]],
  4: [[47.0, 56.5], [53.0, 56.5], [50.0, 53.5], [50.0, 58.0]]
};

const BOARD_PAD_PCT = 3.2;
const BOARD_INNER_PCT = 100 - BOARD_PAD_PCT * 2;

function gridToPct(row, col) {
  const x = BOARD_PAD_PCT + ((col + 0.5) / 15) * BOARD_INNER_PCT;
  const y = BOARD_PAD_PCT + ((row + 0.5) / 15) * BOARD_INNER_PCT;
  return { x, y };
}

function getTokenPct(seat, tokenIdx, relPos) {
  if (relPos === -1) {
    const [x, y] = BASE_SLOTS_PCT[seat][tokenIdx];
    return { x, y };
  }
  if (relPos === 56) {
    const [x, y] = HOME_FINISH_PCT[seat][tokenIdx];
    return { x, y };
  }
  if (relPos >= 51 && relPos <= 55) {
    const [r, c] = HOME_PATHS[seat][relPos - 51];
    return gridToPct(r, c);
  }
  const globalIdx = (START_OFFSET[seat] + relPos) % 52;
  const [r, c] = MAIN_PATH[globalIdx];
  return gridToPct(r, c);
}

function cloneTokensMap(tokensObj = {}) {
  const out = {};
  Object.entries(tokensObj).forEach(([s, arr]) => {
    out[s] = Array.isArray(arr) ? [...arr] : [-1, -1, -1, -1];
  });
  return out;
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
  const [isAnimatingMove, setIsAnimatingMove] = useState(false);
  const [soundMuted, setSoundMuted] = useState(false);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [displayDice, setDisplayDice] = useState(game?.lastRoll || 1);
  const [displayEvent, setDisplayEvent] = useState(game?.lastEvent || null);
  const [displayTokens, setDisplayTokens] = useState(() => cloneTokensMap(game?.tokens));
  const [hasClickedRoll, setHasClickedRoll] = useState(false);

  const lastEventTsRef = useRef(game?.lastEvent?.ts || null);
  const timersRef = useRef([]);
  const soundMutedRef = useRef(soundMuted);
  const displayTokensRef = useRef(displayTokens);

  useEffect(() => {
    soundMutedRef.current = soundMuted;
  }, [soundMuted]);

  useEffect(() => {
    displayTokensRef.current = displayTokens;
  }, [displayTokens]);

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
  const awaitingMove = Boolean(game?.awaitingMove);
  const movableTokens = game?.movableTokens || [];
  const pendingRolls = Array.isArray(game?.pendingRolls) ? game.pendingRolls : [];

  const isMyTurn =
    game?.status === 'playing' &&
    currentTurnSeat === mySeat &&
    !isRolling &&
    !isAnimatingMove &&
    !awaitingMove &&
    !hasClickedRoll;

  const canSelectToken =
    game?.status === 'playing' &&
    currentTurnSeat === mySeat &&
    awaitingMove &&
    !isRolling &&
    !isAnimatingMove;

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
    if (game?.status === 'lobby' || (game?.status === 'playing' && !game?.lastEvent)) {
      clearScheduled();
      setDisplayTokens(cloneTokensMap(game?.tokens));
      setDisplayDice(game?.lastRoll || 1);
      setDisplayEvent(null);
      setIsRolling(false);
      setIsAnimatingMove(false);
      setHasClickedRoll(false);
      lastEventTsRef.current = null;
      return;
    }

    const ev = game?.lastEvent;
    if (!ev || !ev.ts || ev.ts === lastEventTsRef.current) return;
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
        setDisplayTokens(cloneTokensMap(game?.tokens));
      }, DICE_ROLL_DURATION_MS);
      return () => clearScheduled();
    }

    // গুটি সরানোর অ্যানিমেশন (ঘর বেয়ে ধাপে ধাপে + কাটা খেলে উল্টো পথে ঘরে ফেরা)
    setDisplayDice(ev.roll || game?.lastRoll || 1);
    setDisplayEvent(ev);
    setIsAnimatingMove(true);

    const finalTokens = cloneTokensMap(game?.tokens);
    const working = cloneTokensMap(displayTokensRef.current);
    const moverSeat = ev.seat;
    const tokenIdx = ev.tokenIdx;
    const fromPos = typeof ev.from === 'number' ? ev.from : working[moverSeat]?.[tokenIdx] ?? -1;
    const toPos = typeof ev.to === 'number' ? ev.to : finalTokens[moverSeat]?.[tokenIdx] ?? -1;

    const animateCaptureAndFinish = (startDelay) => {
      if (ev.captured && typeof ev.captured.seat === 'number') {
        const capSeat = ev.captured.seat;
        const capIdx = ev.captured.tokenIdx;
        const capFrom = working[capSeat]?.[capIdx] ?? -1;

        if (capFrom >= 0) {
          schedule(() => {
            playLudoCaptureSound(soundMutedRef.current);
            let step = 0;
            for (let p = capFrom - 1; p >= -1; p--) {
              const targetStep = p;
              step += 1;
              schedule(() => {
                setDisplayTokens((prev) => {
                  const next = cloneTokensMap(prev);
                  if (!next[capSeat]) next[capSeat] = [-1, -1, -1, -1];
                  next[capSeat][capIdx] = targetStep;
                  return next;
                });
              }, step * RETURN_STEP_DELAY_MS);
            }
            schedule(() => {
              setDisplayTokens(finalTokens);
              setIsAnimatingMove(false);
            }, (step + 1) * RETURN_STEP_DELAY_MS + 60);
          }, startDelay);
          return;
        }
      }

      if (ev.kind === 'ludo_home') {
        schedule(() => {
          playLudoHomeSound(soundMutedRef.current);
        }, startDelay);
      }

      schedule(() => {
        setDisplayTokens(finalTokens);
        setIsAnimatingMove(false);
      }, startDelay + 80);
    };

    if (fromPos === -1 && toPos === 0) {
      // ছক্কা দিয়ে ঘর থেকে বের হওয়া (হালকা মুভমেন্ট)
      setDisplayTokens((prev) => {
        const next = cloneTokensMap(prev);
        if (!next[moverSeat]) next[moverSeat] = [-1, -1, -1, -1];
        next[moverSeat][tokenIdx] = 0;
        return next;
      });
      animateCaptureAndFinish(260);
    } else if (fromPos >= 0 && toPos > fromPos) {
      // প্রতিটি ঘর বেয়ে আস্তে আস্তে আগানো
      let hop = 0;
      for (let p = fromPos + 1; p <= toPos; p++) {
        const stepPos = p;
        hop += 1;
        schedule(() => {
          setDisplayTokens((prev) => {
            const next = cloneTokensMap(prev);
            if (!next[moverSeat]) next[moverSeat] = [-1, -1, -1, -1];
            next[moverSeat][tokenIdx] = stepPos;
            return next;
          });
          playLudoStepSound(soundMutedRef.current);
        }, hop * STEP_DELAY_MS);
      }
      animateCaptureAndFinish(hop * STEP_DELAY_MS + 140);
    } else {
      setDisplayTokens(finalTokens);
      setIsAnimatingMove(false);
    }

    return () => clearScheduled();
  }, [game?.lastEvent?.ts, game?.status]);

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

  // তুমি / অতিথি অনুযায়ী সঠিক বাংলা ক্রিয়াপদ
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
      return isEn
        ? `Three 6s! ${who}'s turn canceled`
        : isMe
          ? 'পরপর তিনবার ৬! তোমার চাল বাতিল'
          : `পরপর তিনবার ৬! ${who}-এর চাল বাতিল`;
    }
    if (ev.kind === 'ludo_no_move') {
      return isEn
        ? `${who} rolled ${ev.roll} (no move)`
        : isMe
          ? `তুমি ${ev.roll} পেলে (চালার মতো গুটি নেই)`
          : `${who} ${ev.roll} পেলেন (চালার মতো গুটি নেই)`;
    }
    if (ev.kind === 'ludo_choose') {
      return isEn
        ? isMe ? `You rolled ${ev.roll} — tap a glowing token!` : `${who} rolled ${ev.roll}...`
        : isMe ? `তুমি ${ev.roll} পেলে — হাইলাইট করা গুটিতে ট্যাপ করো!` : `${who} ${ev.roll} পেলেন...`;
    }
    if (ev.kind === 'ludo_capture') {
      const capSeat = ev.captured?.seat;
      const isCapMe = capSeat === mySeat;
      if (isEn) {
        return `⚔ ${who} captured ${isCapMe ? 'your' : `Guest ${capSeat}'s`} token!`;
      }
      if (isMe) return `⚔ তুমি অতিথি ${capSeat}-এর গুটি কেটে দিয়েছ!`;
      if (isCapMe) return `⚔ ${who} তোমার গুটি কেটে দিয়েছেন!`;
      return `⚔ ${who} অতিথি ${capSeat}-এর গুটি কেটে দিয়েছেন!`;
    }
    if (ev.kind === 'ludo_home') {
      return isEn
        ? `🏠 ${who} brought a token home!`
        : isMe
          ? '🏠 তোমার একটি গুটি পাকা ঘরে পৌঁছেছে!'
          : `🏠 ${who}-এর একটি গুটি পাকা ঘরে পৌঁছেছে!`;
    }
    if (ev.kind === 'ludo_exit') {
      return isEn
        ? `${who} brought out a token!`
        : isMe
          ? 'তুমি একটি গুটি বের করলে!'
          : `${who} একটি গুটি বের করলেন!`;
    }
    return isEn
      ? `${who} moved ${ev.roll}`
      : isMe
        ? `তুমি ${ev.roll} ঘর এগিয়ে গেলে`
        : `${who} ${ev.roll} ঘর এগিয়ে গেলেন`;
  })();

  const isLight = theme === 'light';
  const showEndedOverlay = game?.status === 'ended' && !isAnimatingMove;

  const tokenRenderList = useMemo(() => {
    const raw = [];
    allSeats.forEach((seat) => {
      const arr = displayTokens[seat] || [-1, -1, -1, -1];
      arr.forEach((relPos, idx) => {
        const { x, y } = getTokenPct(seat, idx, relPos);
        raw.push({
          seat,
          idx,
          relPos,
          keyCoord: `${x.toFixed(1)},${y.toFixed(1)}`,
          x,
          y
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
        const spread = total === 2 ? 1.1 : 1.35;
        const angles = [0, 1, 2, 3].map((k) => (k * Math.PI) / 2 + Math.PI / 4);
        ox = Math.cos(angles[posInGroup % 4]) * spread;
        oy = Math.sin(angles[posInGroup % 4]) * spread;
      }
      return {
        ...item,
        x: item.x + ox,
        y: item.y + oy,
        stacked: total > 1 && item.relPos >= 0 && item.relPos < 56
      };
    });
  }, [allSeats, displayTokens]);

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
          0%, 100% { transform: scale(1); box-shadow: 0 3px 6px rgba(25, 12, 4, 0.65), 0 0 0 0 rgba(254, 240, 138, 0.9); }
          50%      { transform: scale(1.2); box-shadow: 0 4px 8px rgba(25, 12, 4, 0.7), 0 0 0 5px rgba(254, 240, 138, 0); }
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
          <span className="text-lg">🎲</span>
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

      {game?.status === 'playing' && pendingRolls.length > 0 && (
        <div className="flex items-center justify-center gap-1.5 px-3 pb-1">
          <span className={`text-[10.5px] font-medium ${t.muted}`}>
            {isEn ? 'Queued:' : 'জমা চাল:'}
          </span>
          {pendingRolls.map((r, i) => (
            <span
              key={i}
              className={`flex h-5 w-5 items-center justify-center rounded-md border border-[#d98b3c]/60 text-[11px] font-bold ${
                i === 0 && awaitingMove
                  ? 'bg-[#d98b3c] text-[#110d0a]'
                  : `${t.inputBg} ${t.accentText}`
              }`}
            >
              {r}
            </span>
          ))}
        </div>
      )}

      {/* ভিনটেজ ক্লাসিক লুডু বোর্ড (ghorludo.webp) */}
      <div className="flex flex-1 flex-col items-center justify-center px-2 py-2 overflow-hidden">
        <div
          className={`relative aspect-square w-full max-w-[392px] overflow-hidden rounded-xl border-[4px] shadow-[0_14px_35px_rgba(0,0,0,0.45)] ${
            isLight ? 'border-[#6d4526] bg-[#e9dcc4]' : 'border-[#5a3a21] bg-[#2a1f16]'
          }`}
        >
          <img
            src="/images/ghorludo.webp"
            alt="Classic Ludo Board"
            draggable={false}
            style={{ filter: 'brightness(0.95) contrast(1.05)' }}
            className="h-full w-full select-none object-fill"
          />

          {/* গুটি (Tokens) লেয়ার — ১. গাঢ় পাতলা বর্ডার, ২. ৩ডি শ্যাডো, ৩. চকচকে হাইলাইট ডট */}
          <div className="pointer-events-none absolute inset-0 z-20">
            {tokenRenderList.map(({ seat, idx, relPos, x, y, stacked }) => {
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
                    width: '6.6%',
                    height: '6.6%',
                    transform: `translate3d(${(x / 6.6) * 100 - 50}%, ${(y / 6.6) * 100 - 50}%, 0)`,
                    willChange: 'transform',
                    transition: 'transform 170ms ease-out',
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
                      stacked ? 'h-3 w-3' : 'h-3.5 w-3.5 sm:h-4 sm:w-4'
                    } relative flex items-center justify-center rounded-full text-[7px] font-bold text-white`}
                    style={{
                      background: st.grad,
                      border: '1.5px solid #2b180b',
                      boxShadow:
                        '0 3px 6px rgba(25, 12, 4, 0.65), inset 0 1px 1.5px rgba(255, 255, 255, 0.55)',
                      filter: isLeft ? 'grayscale(0.95)' : 'none'
                    }}
                  >
                    {/* হালকা গ্লস হাইলাইট */}
                    {relPos !== 56 && (
                      <span
                        className="pointer-events-none absolute top-[2px] left-[2.5px] h-[3.5px] w-[3.5px] rounded-full bg-white/65"
                      />
                    )}
                    {relPos === 56 ? '✓' : ''}
                  </span>
                </button>
              );
            })}
          </div>

          {/* লবি ওভারলে */}
          {game?.status === 'lobby' && (
            <div className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-black/72 p-5 text-center text-white">
              <div className="mb-2 text-3xl">🎲</div>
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

      {/* নিয়মাবলী পপ-আপ */}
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

          <div className="w-full max-w-[300px] space-y-2.5 text-center" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-bold text-[#e5a663]">{isEn ? 'How to Play' : 'খেলার নিয়ম'}</h3>
            <p className="rounded-xl border border-[#5a3a21]/60 bg-[#241912] p-3 text-xs leading-relaxed text-[#f5ede0]">
              {isEn
                ? 'Roll a 6 to move a token out of base. Rolling 6, capturing an opponent, or reaching home gives a bonus roll.'
                : 'ঘর থেকে গুটি বের করতে ৬ তুলতে হবে। ৬ উঠলে, অন্যের গুটি কাটলে অথবা পাকা ঘরে পৌঁছালে বোনাস চাল পাবে।'}
            </p>
            <p className="rounded-xl border border-[#5a3a21]/60 bg-[#241912] p-3 text-xs leading-relaxed text-[#f5ede0]">
              {isEn
                ? 'Three 6s in a row cancels the turn. Star and start tiles are safe zones.'
                : 'পরপর তিনবার ৬ উঠলে চাল বাতিল হবে। স্টার ও স্টার্ট ঘরগুলো নিরাপদ।'}
            </p>
            <button
              type="button"
              onClick={() => setShowRulesModal(false)}
              className="touch-manipulation mt-2 w-full rounded-full bg-[#d98b3c] py-2.5 text-sm font-bold text-[#110d0a]"
            >
              {isEn ? 'Got it' : 'বুঝেছি'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}