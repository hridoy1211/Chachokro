// @ts-nocheck
'use client';

import React, { useEffect, useMemo, useState } from 'react';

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
  51: 11,
  56: 15,
  62: 57,
  92: 53,
  98: 8
};

// সিট অনুযায়ী স্থায়ী (Fixed) রঙ — সবার স্ক্রিনেই একই দেখাবে
const FIXED_SEAT_STYLES = {
  1: { nameBn: 'লাল', nameEn: 'Red', bg: 'bg-[#d94343]', ring: 'ring-[#f87171]', text: 'text-[#f87171]' },
  2: { nameBn: 'সবুজ', nameEn: 'Green', bg: 'bg-[#2ea055]', ring: 'ring-[#4ade80]', text: 'text-[#4ade80]' },
  3: { nameBn: 'নীল', nameEn: 'Blue', bg: 'bg-[#2e78d9]', ring: 'ring-[#60a5fa]', text: 'text-[#60a5fa]' },
  4: { nameBn: 'হলুদ', nameEn: 'Yellow', bg: 'bg-[#d9a62e]', ring: 'ring-[#facc15]', text: 'text-[#facc15]' }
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

const TILE_COLORS = ['#f8f3e8', '#fde68a', '#bbf7d0', '#bfdbfe', '#fecaca'];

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
  const [secondsLeft, setSecondsLeft] = useState(15);
  const [isRollingAnim, setIsRollingAnim] = useState(false);

  const isEn = lang === 'en';
  const title = isEn ? 'Snakes & Ladders' : 'সাপ লুডু';
  const currentTurnSeat = game?.currentTurnSeat;
  const isMyTurn = game?.status === 'playing' && currentTurnSeat === mySeat;
  const players = game?.players || [];
  const positions = game?.positions || {};

  // ১৫ সেকেন্ডের টার্ন টাইমার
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

  // ডাইস রোল হলে হালকা অ্যানিমেশন
  useEffect(() => {
    if (!game?.lastEvent?.ts) return;
    setIsRollingAnim(true);
    const id = setTimeout(() => setIsRollingAnim(false), 380);
    return () => clearTimeout(id);
  }, [game?.lastEvent?.ts]);

  // ১০×১০ ঘরের লিস্ট (100 উপরে বাম থেকে শুরু)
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
      const pos = positions[s] || 1;
      if (!map[pos]) map[pos] = [];
      map[pos].push(s);
    });
    return map;
  }, [players, positions]);

  const seatLabel = (seat) => {
    if (seat === mySeat) return isEn ? 'You' : 'তুমি';
    return isEn ? `Guest ${seat}` : `অতিথি ${seat}`;
  };

  const eventBanner = (() => {
    const ev = game?.lastEvent;
    if (!ev) return null;
    const who = seatLabel(ev.seat);
    if (ev.kind === 'ladder') {
      return isEn
        ? `🪜 ${who} climbed ${ev.mid} → ${ev.to}!`
        : `🪜 ${who} মই বেয়ে ${ev.mid} থেকে ${ev.to}-এ উঠলেন!`;
    }
    if (ev.kind === 'snake') {
      return isEn
        ? `🐍 ${who} hit a snake ${ev.mid} → ${ev.to}!`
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
    return null;
  })();

  const isLight = theme === 'light';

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
                <span className={`ml-1 ${secondsLeft <= 5 ? 'text-red-400 font-bold' : t.muted}`}>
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
          className={`relative aspect-square w-full max-w-[392px] overflow-hidden rounded-2xl border-2 shadow-xl ${
            isLight ? 'border-[#8b5e34]/60 bg-[#fdf8ee]' : 'border-[#d98b3c]/40 bg-[#2a1f16]'
          }`}
        >
          {/* ১০×১০ গ্রিড */}
          <div className="grid h-full w-full grid-cols-10 grid-rows-10">
            {gridCells.map((num, idx) => {
              const bg = TILE_COLORS[(Math.floor(idx / 10) + (idx % 10)) % TILE_COLORS.length];
              const pawnsHere = pawnsBySquare[num] || [];
              const multi = pawnsHere.length > 1;
              return (
                <div
                  key={num}
                  style={{ backgroundColor: bg }}
                  className="relative flex items-center justify-center overflow-hidden border-[0.5px] border-black/15"
                >
                  <span className="pointer-events-none absolute top-[1px] left-[2px] text-[8.5px] sm:text-[9.5px] font-bold leading-none text-black/65">
                    {num}
                  </span>

                  {pawnsHere.length > 0 && (
                    <div
                      className={`relative z-20 ${
                        multi
                          ? 'grid h-[76%] w-[76%] grid-cols-2 place-items-center gap-[1px]'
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
                            className={`${st.bg} ${
                              multi ? 'h-3 w-3 text-[7px]' : 'h-4.5 w-4.5 sm:h-5 sm:w-5 text-[9px]'
                            } flex items-center justify-center rounded-full border border-white/90 font-bold text-white shadow-[0_2px_4px_rgba(0,0,0,0.45)] transition-transform duration-300 ${
                              isMine ? 'ring-2 ring-white/90' : ''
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

          {/* SVG ওভারলে: মই ও সাপ */}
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
              const nx = (-dy / len) * 1.4;
              const ny = (dx / len) * 1.4;
              const steps = Math.max(3, Math.floor(len / 5));

              return (
                <g key={`lad_${fromStr}`} opacity="0.9">
                  <line x1={a.x + nx} y1={a.y + ny} x2={b.x + nx} y2={b.y + ny} stroke="#6b3e1b" strokeWidth="1.05" strokeLinecap="round" />
                  <line x1={a.x - nx} y1={a.y - ny} x2={b.x - nx} y2={b.y - ny} stroke="#6b3e1b" strokeWidth="1.05" strokeLinecap="round" />
                  {Array.from({ length: steps - 1 }).map((_, i) => {
                    const r = (i + 1) / steps;
                    const sx = a.x + dx * r;
                    const sy = a.y + dy * r;
                    return (
                      <line
                        key={i}
                        x1={sx + nx}
                        y1={sy + ny}
                        x2={sx - nx}
                        y2={sy - ny}
                        stroke="#8c5327"
                        strokeWidth="0.7"
                      />
                    );
                  })}
                </g>
              );
            })}

            {/* সাপ (Snakes) */}
            {Object.entries(SNAKES).map(([headStr, tailNum]) => {
              const h = getCellCenterPct(Number(headStr));
              const tl = getCellCenterPct(tailNum);
              const midX = (h.x + tl.x) / 2;
              const midY = (h.y + tl.y) / 2;
              const curve = Number(headStr) % 2 === 0 ? 7 : -7;
              const d = `M ${h.x} ${h.y} Q ${midX + curve} ${(h.y + midY) / 2}, ${midX} ${midY} T ${tl.x} ${tl.y}`;

              return (
                <g key={`snk_${headStr}`} opacity="0.88">
                  <path d={d} fill="none" stroke="#14532d" strokeWidth="2.4" strokeLinecap="round" />
                  <path d={d} fill="none" stroke="#22c55e" strokeWidth="1.3" strokeLinecap="round" strokeDasharray="2.2 1.8" />
                  <circle cx={h.x} cy={h.y} r="2.2" fill="#dc2626" stroke="#450a0a" strokeWidth="0.45" />
                  <circle cx={h.x - 0.7} cy={h.y - 0.5} r="0.42" fill="#ffffff" />
                  <circle cx={h.x + 0.7} cy={h.y - 0.5} r="0.42" fill="#ffffff" />
                </g>
              );
            })}
          </svg>

          {/* লবি ওভারলে (শুরু হওয়ার আগে) */}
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
          {game?.status === 'ended' && (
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

        {/* ৪ খেলোয়াড়ের স্ট্যাটাস পিল (স্থায়ী রঙসহ) */}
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
                <span className={`h-2.5 w-2.5 rounded-full ${st.bg}`} />
                <span>{seatLabel(seat)}</span>
                <span className={t.muted}>· {positions[seat] || 1}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* নিচের কন্ট্রোল বার: + (চা/টা), ডাইস/রোল বাটন, চ্যাট আইকন */}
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
          onClick={onRoll}
          className={`flex h-11 flex-1 items-center justify-center gap-2 rounded-full px-4 text-sm font-bold transition active:scale-[0.98] ${
            isMyTurn
              ? 'bg-[#d98b3c] text-[#110d0a] shadow-[0_4px_18px_rgba(217,139,60,0.4)] hover:bg-[#e59a4d]'
              : `${t.inputBg} ${t.muted} opacity-75 cursor-not-allowed`
          }`}
        >
          <span className={`text-xl leading-none ${isRollingAnim ? 'animate-spin' : ''}`}>
            {game?.lastRoll ? DICE_FACES[game.lastRoll] : '🎲'}
          </span>
          <span>
            {isMyTurn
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