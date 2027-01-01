// @ts-nocheck
'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';

// ছবির (images_2.jpg) সাথে মিলিয়ে মই (ছোট → বড়)
const LADDERS = {
  2: 38,
  4: 14,
  9: 31,
  33: 85,
  52: 88,
  80: 99
};

// ছবির (images_2.jpg) সাথে মিলিয়ে সাপ (বড় মাথা → ছোট লেজ)
const SNAKES = {
  51: { tail: 11, body: '#3f6212', stripe: '#bef264', head: '#4d7c0f', cobra: false },
  56: { tail: 15, body: '#0f766e', stripe: '#99f6e4', head: '#115e59', cobra: false },
  62: { tail: 57, body: '#1f2937', stripe: '#9ca3af', head: '#111827', cobra: false },
  92: { tail: 53, body: '#b45309', stripe: '#fde68a', head: '#c2410c', cobra: true },
  98: { tail: 8,  body: '#7f1d1d', stripe: '#fca5a5', head: '#991b1b', cobra: true }
};

// সিট অনুযায়ী স্থায়ী (Fixed) 3D গুটির রঙ
const FIXED_SEAT_STYLES = {
  1: {
    nameBn: 'লাল', nameEn: 'Red',
    bg: 'bg-[#dc2626]',
    grad: 'radial-gradient(circle at 32% 30%, #ff7b7b 0%, #dc2626 55%, #7f1d1d 100%)',
    ring: 'ring-[#f87171]',
    text: 'text-[#f87171]'
  },
  2: {
    nameBn: 'সবুজ', nameEn: 'Green',
    bg: 'bg-[#16a34a]',
    grad: 'radial-gradient(circle at 32% 30%, #6ee7b7 0%, #16a34a 55%, #14532d 100%)',
    ring: 'ring-[#4ade80]',
    text: 'text-[#4ade80]'
  },
  3: {
    nameBn: 'নীল', nameEn: 'Blue',
    bg: 'bg-[#2563eb]',
    grad: 'radial-gradient(circle at 32% 30%, #93c5fd 0%, #2563eb 55%, #1e3a8a 100%)',
    ring: 'ring-[#60a5fa]',
    text: 'text-[#60a5fa]'
  },
  4: {
    nameBn: 'হলুদ', nameEn: 'Yellow',
    bg: 'bg-[#ca8a04]',
    grad: 'radial-gradient(circle at 32% 30%, #fef08a 0%, #eab308 55%, #854d0e 100%)',
    ring: 'ring-[#facc15]',
    text: 'text-[#facc15]'
  }
};

const DICE_FACES = { 1: '⚀', 2: '⚁', 3: '⚂', 4: '⚃', 5: '⚄', 6: '⚅' };

// ১–১০০ ঘরের (row, col) পজিশন (0..9)
function getCellCoords(num) {
  const idx = num - 1;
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

// ভিন্টেজ কার্ডবোর্ড নিরপেক্ষ রঙ — লাল/সবুজ/নীল/হলুদ গুটি স্পষ্ট দেখা যাবে
const VINTAGE_TILES = ['#f7efe0', '#eadbc2', '#e4d0b2', '#efe4cf'];

export default function SnakeLaddersBoard({
  game,
  mySeat,
  lang = 'bn',
  theme = 'system',
  t,
  unreadCount = 0,
  toastText = '',
  onRoll,
  onStart,
  onRematch,
  onClose,
  onOpenChat,
  onOpenTeaDrawer
}) {
  const [secondsLeft, setSecondsLeft] = useState(30);
  const [isRolling, setIsRolling] = useState(false);
  const [displayDice, setDisplayDice] = useState(game?.lastRoll || null);
  const [displayPositions, setDisplayPositions] = useState(game?.positions || {});
  const [displayEvent, setDisplayEvent] = useState(game?.lastEvent || null);
  const [hasClickedRoll, setHasClickedRoll] = useState(false);
  const lastEventTsRef = useRef(game?.lastEvent?.ts || null);
  const rollIntervalRef = useRef(null);
  const revealTimeoutRef = useRef(null);

  const isEn = lang === 'en';
  const title = isEn ? 'Snakes & Ladders' : 'সাপ লুডু';
  const currentTurnSeat = game?.currentTurnSeat;
  const isMyTurn = game?.status === 'playing' && currentTurnSeat === mySeat && !isRolling && !hasClickedRoll;
  const players = game?.players || [];

  // ৩০ সেকেন্ডের টার্ন টাইমার
  useEffect(() => {
    if (!game || game.status !== 'playing' || !game.turnEndsAt) return;
    const update = () => {
      const rem = Math.max(0, Math.ceil((game.turnEndsAt - Date.now()) / 1000));
      setSecondsLeft(rem);
    };
    update();
    const id = setInterval(update, 250);
    return () => clearInterval(id);
  }, [game?.status, game?.turnEndsAt, game?.turnIdx]);

  // রোল আসলে ~৭৫০ms সাসপেন্স ডাইস অ্যানিমেশন চালিয়ে তারপর গুটি ও ইভেন্ট আপডেট করা
  useEffect(() => {
    const ev = game?.lastEvent;
    if (!ev || !ev.ts) {
      setDisplayPositions(game?.positions || {});
      setDisplayDice(game?.lastRoll || null);
      setDisplayEvent(null);
      setHasClickedRoll(false);
      return;
    }

    if (ev.ts === lastEventTsRef.current) return;
    lastEventTsRef.current = ev.ts;

    if (rollIntervalRef.current) clearInterval(rollIntervalRef.current);
    if (revealTimeoutRef.current) clearTimeout(revealTimeoutRef.current);

    setIsRolling(true);
    setHasClickedRoll(false);
    rollIntervalRef.current = setInterval(() => {
      setDisplayDice(Math.floor(Math.random() * 6) + 1);
    }, 85);

    revealTimeoutRef.current = setTimeout(() => {
      if (rollIntervalRef.current) clearInterval(rollIntervalRef.current);
      setDisplayDice(ev.roll);
      setDisplayPositions(game?.positions || {});
      setDisplayEvent(ev);
      setIsRolling(false);
    }, 750);

    return () => {
      if (rollIntervalRef.current) clearInterval(rollIntervalRef.current);
      if (revealTimeoutRef.current) clearTimeout(revealTimeoutRef.current);
    };
  }, [game?.lastEvent?.ts]);

  // রিম্যাচ বা লবি রিসেট সিঙ্ক
  useEffect(() => {
    if (game?.status === 'lobby' || (game?.status === 'playing' && !game?.lastEvent)) {
      setDisplayPositions(game?.positions || {});
      setDisplayDice(null);
      setDisplayEvent(null);
      setIsRolling(false);
      setHasClickedRoll(false);
      lastEventTsRef.current = null;
    }
  }, [game?.status, game?.lastEvent]);

  const handleRollClick = () => {
    if (!isMyTurn) return;
    setHasClickedRoll(true);
    onRoll();
  };

  // ১০×১০ গ্রিড (১০০ ওপরে বাম থেকে শুরু)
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

  // কোন ঘরে কোন কোন গুটি আছে
  const pawnsBySquare = useMemo(() => {
    const map = {};
    players.forEach((s) => {
      const pos = displayPositions[s] || 1;
      if (!map[pos]) map[pos] = [];
      map[pos].push(s);
    });
    return map;
  }, [players, displayPositions]);

  const seatLabel = (seat) => {
    if (seat === mySeat) return isEn ? 'You' : 'তুমি';
    return isEn ? `Guest ${seat}` : `অতিথি ${seat}`;
  };

  const eventBanner = (() => {
    const ev = displayEvent;
    if (!ev) return null;
    const who = seatLabel(ev.seat);
    if (ev.kind === 'ladder') {
      return isEn
        ? `🪜 ${who} climbed ${ev.mid} → ${ev.to}!`
        : `🪜 ${who} মই বেয়ে ${ev.mid} থেকে ${ev.to}-এ উঠলেন!`;
    }
    if (ev.kind === 'snake') {
      return isEn
        ? `🐍 ${who} bit by snake ${ev.mid} → ${ev.to}!`
        : `🐍 ${who}-কে সাপে কাটল! ${ev.mid} থেকে ${ev.to}-এ নামলেন!`;
    }
    if (ev.kind === 'overshoot') {
      return isEn
        ? `${who} rolled ${ev.roll} (needs exact 100)`
        : `${who} ${ev.roll} পেলেন (ঠিক ১০০ লাগবে)`;
    }
    if (ev.kind === 'timeout') {
      return isEn
        ? `⏱ Auto-roll: ${who} rolled ${ev.roll}`
        : `⏱ অটো-চাল: ${who} ${ev.roll} পেলেন`;
    }
    return isEn
      ? `${who} rolled ${ev.roll} → ${ev.to}`
      : `${who} ${ev.roll} পেয়ে ${ev.to}-এ গেলেন`;
  })();

  const isLight = theme === 'light';
  const showEndedOverlay = game?.status === 'ended' && !isRolling;

  return (
    <div className={`absolute inset-0 z-30 flex flex-col ${t.shellBg}`}>
      {/* টপ বার */}
      <div className={`flex items-center justify-between border-b px-3.5 py-2.5 ${t.headerBg}`}>
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-lg">🎲</span>
          <div className="min-w-0 leading-tight">
            <h2 className="truncate text-[14px] font-bold">{title}</h2>
            {game?.status === 'playing' && (
              <span className={`flex items-center gap-1.5 text-[10.5px] font-medium ${FIXED_SEAT_STYLES[currentTurnSeat]?.text || t.muted}`}>
                <span className={`h-2 w-2 rounded-full ${FIXED_SEAT_STYLES[currentTurnSeat]?.bg || 'bg-[#d98b3c]'}`} />
                {isMyTurn
                  ? isEn ? 'Your Turn' : 'তোমার চাল'
                  : isEn ? `Guest ${currentTurnSeat} Turn` : `অতিথি ${currentTurnSeat}-এর চাল`}
                <span className={`ml-1 ${secondsLeft <= 6 ? 'text-red-400 font-bold animate-pulse' : t.muted}`}>
                  · {secondsLeft}s
                </span>
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-current/15 text-xs transition hover:bg-black/15 active:scale-95 ${t.muted}`}
          aria-label="Close game"
        >
          ✕
        </button>
      </div>

      {/* অস্থায়ী টোস্ট (চা / নাস্তা বা সাপ-মই ইভেন্ট) */}
      <div className="relative flex min-h-[30px] items-center justify-center px-3 pt-1.5">
        {toastText ? (
          <div className={`rounded-full border border-[#d98b3c]/50 px-3 py-0.5 text-[11px] font-medium shadow-md ${t.optionActive}`}>
            {toastText}
          </div>
        ) : eventBanner ? (
          <div className={`rounded-full px-3 py-0.5 text-[11px] font-medium ${t.sysChip}`}>
            {eventBanner}
          </div>
        ) : null}
      </div>

      {/* মূল বোর্ড এরিয়া */}
      <div className="flex flex-1 flex-col items-center justify-center px-2.5 py-2 overflow-hidden">
        <div
          className={`relative aspect-square w-full max-w-[392px] overflow-hidden rounded-xl border-[5px] shadow-[0_14px_35px_rgba(0,0,0,0.45)] ${
            isLight
              ? 'border-[#6d4526] bg-[#eadbc2]'
              : 'border-[#5a3a21] bg-[#2a1f16]'
          }`}
        >
          {/* ১০×১০ গ্রিড — নিরপেক্ষ ভিন্টেজ কার্ডবোর্ড রঙ */}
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
              const pawnsHere = pawnsBySquare[num] || [];
              const multi = pawnsHere.length > 1;

              return (
                <div
                  key={num}
                  style={{ backgroundColor: bg }}
                  className="relative flex items-center justify-center overflow-hidden border-[0.5px] border-[#6b4f35]/30"
                >
                  <span
                    className={`pointer-events-none absolute top-[1px] left-[2.5px] text-[8.5px] sm:text-[9.5px] font-bold leading-none ${
                      isFinish ? 'text-[#451a03]' : 'text-[#4a3520]/80'
                    }`}
                  >
                    {isFinish ? '★100' : num}
                  </span>

                  {/* 3D গ্লসি গুটি (এক ঘরে একাধিক এলে ২×২ মিনি গ্রিড) */}
                  {pawnsHere.length > 0 && (
                    <div
                      className={`relative z-20 ${
                        multi
                          ? 'grid h-[78%] w-[78%] grid-cols-2 place-items-center gap-[1px]'
                          : 'flex items-center justify-center'
                      }`}
                    >
                      {pawnsHere.map((seat) => {
                        const st = FIXED_SEAT_STYLES[seat] || FIXED_SEAT_STYLES[1];
                        const isMine = seat === mySeat;
                        return (
                          <span
                            key={seat}
                            title={seatLabel(seat)}
                            style={{ background: st.grad }}
                            className={`${
                              multi
                                ? 'h-3.5 w-3.5 text-[7px] border'
                                : 'h-5 w-5 sm:h-5.5 sm:w-5.5 text-[9.5px] border-[1.5px]'
                            } flex items-center justify-center rounded-full border-white/95 font-bold text-white shadow-[0_3px_6px_rgba(0,0,0,0.55),inset_0_1px_1px_rgba(255,255,255,0.55)] transition-all duration-300 ${
                              isMine ? 'ring-2 ring-[#fef08a]/90 scale-105' : ''
                            }`}
                          >
                            {isMine ? '★' : seat}
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* হাই-ডিটেইল SVG ওভারলে: কাঠের মই ও কোবরা সাপ */}
          <svg
            viewBox="0 0 100 100"
            className="pointer-events-none absolute inset-0 z-10 h-full w-full"
            preserveAspectRatio="none"
          >
            {/* মই (Ladders) */}
            {Object.entries(LADDERS).map(([fromStr, toNum]) => {
              const a = getCellCenterPct(Number(fromStr));
              const b = getCellCenterPct(toNum);
              const dx = b.x - a.x;
              const dy = b.y - a.y;
              const len = Math.hypot(dx, dy) || 1;
              const nx = (-dy / len) * 1.65;
              const ny = (dx / len) * 1.65;
              const steps = Math.max(4, Math.floor(len / 4.2));

              return (
                <g key={`lad_${fromStr}`}>
                  {/* শ্যাডো */}
                  <line x1={a.x + nx + 0.55} y1={a.y + ny + 0.55} x2={b.x + nx + 0.55} y2={b.y + ny + 0.55} stroke="rgba(0,0,0,0.28)" strokeWidth="1.4" strokeLinecap="round" />
                  <line x1={a.x - nx + 0.55} y1={a.y - ny + 0.55} x2={b.x - nx + 0.55} y2={b.y - ny + 0.55} stroke="rgba(0,0,0,0.28)" strokeWidth="1.4" strokeLinecap="round" />

                  {/* কাঠের ধাপ */}
                  {Array.from({ length: steps - 1 }).map((_, i) => {
                    const r = (i + 1) / steps;
                    const sx = a.x + dx * r;
                    const sy = a.y + dy * r;
                    return (
                      <g key={i}>
                        <line x1={sx + nx} y1={sy + ny + 0.35} x2={sx - nx} y2={sy - ny + 0.35} stroke="rgba(0,0,0,0.25)" strokeWidth="0.95" />
                        <line x1={sx + nx} y1={sy + ny} x2={sx - nx} y2={sy - ny} stroke="#9c5f2c" strokeWidth="0.9" strokeLinecap="round" />
                        <line x1={sx + nx} y1={sy + ny - 0.15} x2={sx - nx} y2={sy - ny - 0.15} stroke="#d49a63" strokeWidth="0.3" />
                      </g>
                    );
                  })}

                  {/* দুই পাশের বাঁশ/কাঠ */}
                  <line x1={a.x + nx} y1={a.y + ny} x2={b.x + nx} y2={b.y + ny} stroke="#5c3314" strokeWidth="1.3" strokeLinecap="round" />
                  <line x1={a.x - nx} y1={a.y - ny} x2={b.x - nx} y2={b.y - ny} stroke="#5c3314" strokeWidth="1.3" strokeLinecap="round" />
                  <line x1={a.x + nx - 0.18} y1={a.y + ny - 0.18} x2={b.x + nx - 0.18} y2={b.y + ny - 0.18} stroke="#b8763e" strokeWidth="0.4" strokeLinecap="round" />
                  <line x1={a.x - nx - 0.18} y1={a.y - ny - 0.18} x2={b.x - nx - 0.18} y2={b.y - ny - 0.18} stroke="#b8763e" strokeWidth="0.4" strokeLinecap="round" />
                </g>
              );
            })}

            {/* সাপ (Snakes) */}
            {Object.entries(SNAKES).map(([headStr, cfg]) => {
              const h = getCellCenterPct(Number(headStr));
              const tl = getCellCenterPct(cfg.tail);
              const dx = tl.x - h.x;
              const dy = tl.y - h.y;
              const len = Math.hypot(dx, dy) || 1;
              const nx = -dy / len;
              const ny = dx / len;
              const amp = Math.min(8, Math.max(4, len * 0.12));

              const p1x = h.x + dx * 0.25 + nx * amp;
              const p1y = h.y + dy * 0.25 + ny * amp;
              const p2x = h.x + dx * 0.55 - nx * amp * 0.85;
              const p2y = h.y + dy * 0.55 - ny * amp * 0.85;
              const p3x = h.x + dx * 0.8 + nx * amp * 0.5;
              const p3y = h.y + dy * 0.8 + ny * amp * 0.5;

              const d = `M ${h.x} ${h.y} C ${p1x} ${p1y}, ${p2x} ${p2y}, ${p3x} ${p3y} S ${tl.x - nx * 1.5} ${tl.y - ny * 1.5}, ${tl.x} ${tl.y}`;

              return (
                <g key={`snk_${headStr}`}>
                  {/* ড্রপ শ্যাডো */}
                  <path d={d} fill="none" stroke="rgba(0,0,0,0.3)" strokeWidth="3.3" strokeLinecap="round" transform="translate(0.6, 0.7)" />
                  {/* বাইরের বর্ডার */}
                  <path d={d} fill="none" stroke="#1b140d" strokeWidth="3.0" strokeLinecap="round" />
                  {/* শরীরের মূল রঙ */}
                  <path d={d} fill="none" stroke={cfg.body} strokeWidth="2.2" strokeLinecap="round" />
                  {/* পিঠের ডোরা/আঁশ */}
                  <path d={d} fill="none" stroke={cfg.stripe} strokeWidth="0.95" strokeLinecap="round" strokeDasharray="1.8 2.1" />

                  {/* কোবরা ফণা (বড় সাপ ৯৮ ও ৯২-এর জন্য) */}
                  {cfg.cobra && (
                    <ellipse
                      cx={h.x}
                      cy={h.y + 0.5}
                      rx="3.4"
                      ry="2.6"
                      fill={cfg.head}
                      stroke="#1b140d"
                      strokeWidth="0.45"
                    />
                  )}

                  {/* মাথা */}
                  <circle cx={h.x} cy={h.y} r="2.1" fill={cfg.head} stroke="#1b140d" strokeWidth="0.45" />
                  {/* চেরা জিহ্বা */}
                  <path
                    d={`M ${h.x} ${h.y - 1.9} L ${h.x} ${h.y - 3.3} M ${h.x} ${h.y - 3.3} L ${h.x - 0.7} ${h.y - 4.0} M ${h.x} ${h.y - 3.3} L ${h.x + 0.7} ${h.y - 4.0}`}
                    stroke="#ef4444"
                    strokeWidth="0.42"
                    strokeLinecap="round"
                  />
                  {/* চোখ */}
                  <circle cx={h.x - 0.75} cy={h.y - 0.4} r="0.55" fill="#fef08a" stroke="#111" strokeWidth="0.18" />
                  <circle cx={h.x + 0.75} cy={h.y - 0.4} r="0.55" fill="#fef08a" stroke="#111" strokeWidth="0.18" />
                  <circle cx={h.x - 0.75} cy={h.y - 0.4} r="0.22" fill="#111" />
                  <circle cx={h.x + 0.75} cy={h.y - 0.4} r="0.22" fill="#111" />
                </g>
              );
            })}
          </svg>

          {/* লবি ওভারলে */}
          {game?.status === 'lobby' && (
            <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-black/65 p-5 text-center text-white backdrop-blur-[2px]">
              <div className="mb-2 text-3xl">🎲</div>
              <h3 className="text-base font-bold">{title}</h3>
              <p className="mt-1 text-xs text-white/80">
                {isEn
                  ? `${players.length} / 4 players joined`
                  : `${players.length} / ৪ জন যোগ দিয়েছেন`}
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
                  className="rounded-full bg-[#d98b3c] px-6 py-2.5 text-xs font-bold text-[#110d0a] shadow-lg transition hover:bg-[#e59a4d] active:scale-95"
                >
                  {isEn ? 'Start Game' : 'খেলা শুরু করুন'}
                </button>
              ) : (
                <p className="text-[11px] text-amber-300">
                  {isEn ? 'Waiting for at least 1 more guest...' : 'আরও কমপক্ষে ১ জন যোগ দিলে শুরু করা যাবে...'}
                </p>
              )}
            </div>
          )}

          {/* খেলা শেষ ওভারলে */}
          {showEndedOverlay && (
            <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-black/75 p-5 text-center text-white backdrop-blur-[2px]">
              <div className="mb-2 text-4xl">🏆</div>
              <h3 className="text-lg font-bold text-[#e5a663]">
                {game.winnerSeat === mySeat
                  ? isEn ? 'You Won!' : 'তুমি জিতেছ!'
                  : isEn ? `Guest ${game.winnerSeat} Won!` : `অতিথি ${game.winnerSeat} জিতেছেন!`}
              </h3>
              <div className="mt-5 flex gap-2.5">
                <button
                  type="button"
                  onClick={onRematch}
                  className="rounded-full bg-[#d98b3c] px-5 py-2.5 text-xs font-bold text-[#110d0a] transition hover:bg-[#e59a4d] active:scale-95"
                >
                  {isEn ? 'Play Again' : 'আরেকবার খেলুন'}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-full border border-white/25 bg-white/10 px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-white/20 active:scale-95"
                >
                  {isEn ? 'Close' : 'বন্ধ করুন'}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* ৪ খেলোয়াড়ের স্ট্যাটাস পিল */}
        <div className="mt-2.5 flex w-full max-w-[392px] flex-wrap items-center justify-center gap-1.5">
          {players.map((seat) => {
            const st = FIXED_SEAT_STYLES[seat] || FIXED_SEAT_STYLES[1];
            const active = game?.status === 'playing' && currentTurnSeat === seat;
            return (
              <div
                key={seat}
                className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                  active ? `${st.ring} border-transparent ring-2 shadow-sm` : 'border-current/12 opacity-85'
                } ${t.inputBg}`}
              >
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: st.grad }} />
                <span>{seatLabel(seat)}</span>
                <span className={t.muted}>· {displayPositions[seat] || 1}</span>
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
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-current/15 text-lg font-bold transition hover:text-[#d98b3c] active:scale-95 ${t.inputBg}`}
          title={isEn ? 'Tea & Snacks' : 'চা ও টা'}
        >
          +
        </button>

        <button
          type="button"
          disabled={!isMyTurn}
          onClick={handleRollClick}
          className={`flex h-11 flex-1 items-center justify-center gap-2 rounded-full px-4 text-sm font-bold transition active:scale-[0.98] ${
            isMyTurn
              ? 'bg-[#d98b3c] text-[#110d0a] shadow-[0_4px_18px_rgba(217,139,60,0.4)] hover:bg-[#e59a4d]'
              : `${t.inputBg} ${t.muted} opacity-80 cursor-not-allowed`
          }`}
        >
          <span
            className={`inline-block text-2xl leading-none transition-transform ${
              isRolling ? 'animate-spin scale-110' : ''
            }`}
          >
            {displayDice ? DICE_FACES[displayDice] : '🎲'}
          </span>
          <span>
            {isRolling
              ? isEn ? 'Rolling...' : 'ডাইস ঘুরছে...'
              : isMyTurn
                ? isEn ? 'Roll Dice' : 'ডাইস চালুন'
                : game?.status === 'playing'
                  ? isEn ? `Guest ${currentTurnSeat}...` : `অতিথি ${currentTurnSeat}...`
                  : title}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenChat}
          className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-current/15 transition hover:text-[#d98b3c] active:scale-95 ${t.inputBg}`}
          title={isEn ? 'Chat' : 'চ্যাট'}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4.5 w-4.5">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
          </svg>
          {unreadCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 flex h-4.5 min-w-[18px] items-center justify-center rounded-full bg-red-500 px-1 text-[9.5px] font-bold text-white">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </button>
      </div>
    </div>
  );
}