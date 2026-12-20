// @ts-nocheck
'use client';

import React, { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { Hind_Siliguri } from 'next/font/google';

const hindSiliguri = Hind_Siliguri({
  subsets: ['bengali', 'latin'],
  weight: ['400', '500', '600', '700'],
  display: 'swap'
});

const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:4000';
const TEA_OPTIONS = ['দুধ চা', 'রং চা', 'মালাই চা', 'লেবু চা'];

const SEAT_COLORS = {
  1: { border: 'border-sky-400', text: 'text-sky-400', bg: 'bg-sky-500/10', glow: 'shadow-[0_0_14px_rgba(56,189,248,0.28)]' },
  2: { border: 'border-emerald-400', text: 'text-emerald-400', bg: 'bg-emerald-500/10', glow: 'shadow-[0_0_14px_rgba(52,211,153,0.28)]' },
  3: { border: 'border-amber-400', text: 'text-amber-400', bg: 'bg-amber-500/10', glow: 'shadow-[0_0_14px_rgba(251,191,36,0.28)]' },
  4: { border: 'border-purple-400', text: 'text-purple-400', bg: 'bg-purple-500/10', glow: 'shadow-[0_0_14px_rgba(192,132,252,0.28)]' }
};

// মিনিমাল ভেক্টর SVG আইকনসমূহ (মকআপের মতো)
const TeaCupIcon = ({ className = 'h-6 w-6', empty = false }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
    {!empty && (
      <>
        <path d="M8 3.5c0 1.2 1 1.2 1 2.4" />
        <path d="M12 3c0 1.2 1 1.2 1 2.4" />
        <path d="M16 3.5c0 1.2 1 1.2 1 2.4" />
      </>
    )}
    <path d="M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5V9Z" />
    <path d="M16 10h2a2.5 2.5 0 0 1 0 5h-2" />
    <path d="M4 21h14" />
  </svg>
);

const LeaveIcon = ({ className = 'h-3.5 w-3.5' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
    <polyline points="16 17 21 12 16 7" />
    <line x1="21" y1="12" x2="9" y2="12" />
  </svg>
);

const SendIcon = ({ className = 'h-4 w-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="m22 2-7 20-4-9-9-4Z" />
    <path d="M22 2 11 13" />
  </svg>
);

const PlusIcon = ({ className = 'h-5 w-5' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M12 5v14M5 12h14" />
  </svg>
);

const CloseIcon = ({ className = 'h-3.5 w-3.5' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M18 6 6 18M6 6l12 12" />
  </svg>
);

export default function ChayerAddaPage() {
  const socketRef = useRef(null);
  const chatEndRef = useRef(null);

  const [connected, setConnected] = useState(false);
  const [me, setMe] = useState(null);
  const [members, setMembers] = useState([]);
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [replyTo, setReplyTo] = useState(null);
  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [hasLeft, setHasLeft] = useState(false);
  const [teaFinished, setTeaFinished] = useState(false);
  const [showTeaPicker, setShowTeaPicker] = useState(false);

  useEffect(() => {
    const socket = io(SOCKET_URL);
    socketRef.current = socket;

    socket.on('connect', () => {
      setConnected(true);
      socket.emit('join_table', { tea: 'দুধ চা' });
    });

    socket.on('joined', ({ me, members }) => {
      setMe(me);
      setMembers(members);
      setHasLeft(false);
      setTeaFinished(false);
    });

    socket.on('members_updated', ({ members }) => {
      setMembers(members);
    });

    socket.on('system_message', (sysMsg) => {
      setMessages((prev) => [...prev, { ...sysMsg, type: 'system' }]);
    });

    socket.on('receive_message', (msg) => {
      setMessages((prev) => [...prev, { ...msg, type: 'chat' }]);
    });

    socket.on('disconnect', () => {
      setConnected(false);
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    if (!me || hasLeft) return;
    setTeaFinished(false);
    const timer = setTimeout(() => {
      setTeaFinished(true);
    }, 180000);
    return () => clearTimeout(timer);
  }, [me?.tea, hasLeft]);

  const handleSend = (e) => {
    e.preventDefault();
    if (!inputText.trim() || !socketRef.current || hasLeft) return;

    socketRef.current.emit('send_message', {
      text: inputText,
      replyTo: replyTo
        ? { id: replyTo.id, seat: replyTo.seat, text: replyTo.text }
        : null
    });

    setInputText('');
    setReplyTo(null);
  };

  const handleRefillTea = (teaName) => {
    if (!socketRef.current) return;
    socketRef.current.emit('refill_tea', { tea: teaName });
    setMe((prev) => (prev ? { ...prev, tea: teaName } : prev));
    setTeaFinished(false);
    setShowTeaPicker(false);
  };

  const confirmLeave = () => {
    if (socketRef.current) {
      socketRef.current.emit('leave_table');
    }
    setShowLeaveModal(false);
    setHasLeft(true);
    setMembers([]);
    setMessages([]);
    setReplyTo(null);
  };

  const rejoinTable = () => {
    if (socketRef.current) {
      socketRef.current.emit('join_table', { tea: me?.tea || 'দুধ চা' });
    }
  };

  const seats = [1, 2, 3, 4].map((seatNum) =>
    members.find((m) => m.seat === seatNum) || null
  );

  // চা-থিমড মিনিমাল SVG ডুডল প্যাটার্ন (৬% অপাসিটি — পড়তে ডিস্টার্ব করবে না কিন্তু স্পষ্ট সুন্দর লাগবে)
  const doodlePattern = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120' viewBox='0 0 120 120'%3E%3Cg fill='none' stroke='%23d99b52' stroke-width='1.1' stroke-opacity='0.065' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M22 24h14v7a7 7 0 0 1-7 7h0a7 7 0 0 1-7-7v-7Z'/%3E%3Cpath d='M36 26h2.5a3 3 0 0 1 0 6H36'/%3E%3Cpath d='M20 40h18'/%3E%3Cpath d='M26 18c0 1.5 1 1.5 1 3M31 17c0 1.5 1 1.5 1 3'/%3E%3Ccircle cx='85' cy='30' r='1.5' fill='%23d99b52' fill-opacity='0.07'/%3E%3Cpath d='M82 78h14v7a7 7 0 0 1-7 7h0a7 7 0 0 1-7-7v-7Z'/%3E%3Cpath d='M96 80h2.5a3 3 0 0 1 0 6H96'/%3E%3Cpath d='M80 94h18'/%3E%3Cpath d='M86 72c0 1.5 1 1.5 1 3M91 71c0 1.5 1 1.5 1 3'/%3E%3Cpath d='M26 88c5-5 12-5 12-5s0 7-5 12c-3 3-7 0-7-7Z'/%3E%3Ccircle cx='60' cy='58' r='1.2' fill='%23d99b52' fill-opacity='0.07'/%3E%3Cpath d='M86 24c4-4 10-4 10-4s0 6-4 10c-2.5 2.5-6 0-6-6Z'/%3E%3C/g%3E%3C/svg%3E")`;

  if (hasLeft) {
    return (
      <div className={`${hindSiliguri.className} flex min-h-[100dvh] items-center justify-center bg-[#0f0a07] p-4 text-amber-50`}>
        <div className="w-full max-w-sm rounded-2xl border border-amber-500/20 bg-[#1a120c] p-6 text-center shadow-2xl">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full border border-amber-400/40 bg-amber-500/10 text-amber-400">
            <TeaCupIcon className="h-7 w-7" />
          </div>
          <h2 className="mb-1.5 text-lg font-bold tracking-wide text-amber-50">You left the table</h2>
          <p className="mb-5 text-sm text-amber-100/60">
            Ready for another cup? Jump right back into a table anytime.
          </p>
          <button
            onClick={rejoinTable}
            className="w-full rounded-xl bg-amber-500 py-2.5 text-sm font-semibold text-[#120c08] transition hover:bg-amber-400"
          >
            Join a Table
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`${hindSiliguri.className} flex h-[100dvh] w-full justify-center bg-[#0d0906] text-amber-50 md:py-4`}>
      <div className="flex h-full w-full flex-col overflow-hidden bg-[#150f0a] md:max-w-[440px] md:rounded-[26px] md:border md:border-amber-500/15 md:shadow-2xl">
        
        {/* টপ হেডার */}
        <header className="flex items-center justify-between border-b border-amber-500/12 bg-[#1c140e]/95 px-4 py-3 backdrop-blur-sm">
          <div className="flex items-center gap-2.5">
            <TeaCupIcon className="h-6 w-6 text-amber-400" />
            <h1 className="text-lg font-bold tracking-wide text-amber-50">
              চায়ের আড্ডা
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <span className="rounded-full border border-amber-500/20 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-200">
              {members.length}/4 Seats
            </span>
            <button
              onClick={() => setShowLeaveModal(true)}
              className="flex items-center gap-1.5 rounded-full border border-amber-500/20 bg-[#251a12] px-3 py-1 text-xs font-medium text-amber-100/90 transition hover:border-red-400/40 hover:bg-red-500/15 hover:text-red-200"
            >
              <LeaveIcon />
              <span>Leave</span>
            </button>
          </div>
        </header>

        {/* ৪টি সিটের স্লিম স্ট্রিপ (মকআপের মতো গ্লোয়িং রিং ও SVG কাপ) */}
        <section className="border-b border-amber-500/12 bg-[#18110c] px-3 py-3.5">
          <div className="grid grid-cols-4 gap-2">
            {seats.map((user, idx) => {
              const seatNum = idx + 1;
              const isMe = user && me && user.seat === me.seat;
              const color = SEAT_COLORS[seatNum];

              if (!user) {
                return (
                  <div key={seatNum} className="flex flex-col items-center gap-1.5">
                    <div className="flex h-13 w-13 items-center justify-center rounded-full border-2 border-dashed border-amber-200/25 bg-[#120c08] text-amber-100/40">
                      <PlusIcon />
                    </div>
                    <span className="text-xs font-medium text-amber-100/50">খালি</span>
                  </div>
                );
              }

              return (
                <button
                  key={seatNum}
                  onClick={() => isMe && setShowTeaPicker((prev) => !prev)}
                  className="flex flex-col items-center gap-1 transition active:scale-95 focus:outline-none"
                  title={isMe ? 'Click to change or refill tea' : `সদস্য ${seatNum}`}
                >
                  <div
                    className={`flex h-13 w-13 items-center justify-center rounded-full border-2 transition ${color.border} ${color.bg} ${color.glow} ${color.text}`}
                  >
                    <TeaCupIcon className="h-6 w-6" empty={teaFinished && isMe} />
                  </div>
                  <span className="mt-0.5 text-xs font-semibold text-amber-50">
                    {isMe ? 'তুমি' : `সদস্য ${seatNum}`}
                  </span>
                  <span className="text-[10px] leading-none text-amber-100/55">
                    {user.tea}
                  </span>
                </button>
              );
            })}
          </div>

          {(teaFinished || showTeaPicker) && (
            <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5 rounded-xl border border-amber-500/20 bg-[#120c08] p-2">
              <span className="mr-1 text-xs font-medium text-amber-300">
                {teaFinished ? 'তোমার চা শেষ!' : 'চা বেছে নাও:'}
              </span>
              {TEA_OPTIONS.map((teaName) => (
                <button
                  key={teaName}
                  onClick={() => handleRefillTea(teaName)}
                  className="rounded-lg border border-amber-500/20 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-200 transition hover:bg-amber-500/25"
                >
                  + {teaName}
                </button>
              ))}
            </div>
          )}
        </section>

        {/* মূল চ্যাট এরিয়া (হালকা ডুডল প্যাটার্ন ব্যাকগ্রাউন্ডসহ) */}
        <main
          className="flex-1 space-y-3 overflow-y-auto px-3 py-4"
          style={{
            backgroundColor: '#150f0a',
            backgroundImage: doodlePattern,
            backgroundRepeat: 'repeat'
          }}
        >
          {!connected && (
            <div className="py-6 text-center text-xs text-amber-200/50">
              Connecting to table...
            </div>
          )}

          {connected && members.length === 1 && (
            <div className="mx-auto max-w-[260px] rounded-full border border-amber-500/15 bg-[#1f1610]/85 px-3 py-1.5 text-center text-xs text-amber-200/75 backdrop-blur-xs">
              আরও কেউ এসে বসলেই আড্ডা শুরু হবে...
            </div>
          )}

          {messages.map((msg) => {
            if (msg.type === 'system') {
              return (
                <div key={msg.id} className="flex justify-center">
                  <span className="rounded-full border border-amber-500/15 bg-[#221811]/90 px-3.5 py-1 text-[11px] text-amber-100/75 shadow-xs">
                    {msg.text}
                  </span>
                </div>
              );
            }

            const isMe = me && msg.seat === me.seat;
            const color = SEAT_COLORS[msg.seat] || SEAT_COLORS[1];

            return (
              <div
                key={msg.id}
                onClick={() => setReplyTo(msg)}
                className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[85%] cursor-pointer border px-3.5 py-2.5 shadow-sm transition hover:brightness-110 ${
                    isMe
                      ? 'rounded-2xl rounded-br-xs border-sky-400/20 bg-[#1a2835]/95'
                      : 'rounded-2xl rounded-bl-xs border-amber-500/12 bg-[#231912]/95'
                  }`}
                >
                  {msg.replyTo && (
                    <div className="mb-2 rounded-lg border-l-2 border-sky-400/80 bg-white/5 px-2.5 py-1.5 text-[11px] text-amber-100/75">
                      <span className="font-semibold text-sky-300">
                        {me && msg.replyTo.seat === me.seat
                          ? 'You'
                          : `Member ${msg.replyTo.seat}`}
                      </span>
                      <p className="line-clamp-1 text-amber-100/70">{msg.replyTo.text}</p>
                    </div>
                  )}

                  {!isMe && (
                    <div className={`mb-0.5 text-[11px] font-semibold ${color.text}`}>
                      Member {msg.seat}
                    </div>
                  )}

                  <p className="whitespace-pre-wrap break-words text-[14.5px] leading-relaxed text-amber-50/95">
                    {msg.text}
                  </p>

                  <div className="mt-1 flex justify-end">
                    <span className="text-[10px] text-amber-100/40">{msg.time}</span>
                  </div>
                </div>
              </div>
            );
          })}
          <div ref={chatEndRef} />
        </main>

        {/* রিপ্লাই প্রিভিউ বার */}
        {replyTo && (
          <div className="flex items-center justify-between border-t border-amber-500/12 bg-[#1e150f] px-3.5 py-2 text-xs">
            <div className="truncate text-amber-200/80">
              <span className="font-semibold text-amber-400">
                Replying to ({me && replyTo.seat === me.seat ? 'You' : `Member ${replyTo.seat}`}):
              </span>{' '}
              {replyTo.text}
            </div>
            <button
              onClick={() => setReplyTo(null)}
              className="ml-2 text-amber-200/50 transition hover:text-amber-100"
              aria-label="Cancel reply"
            >
              <CloseIcon />
            </button>
          </div>
        )}

        {/* ফ্লোটিং ফ্রস্টেড-গ্লাস ইনপুট বার */}
        <footer className="border-t border-amber-500/12 bg-[#18110c]/95 px-3 py-2.5 backdrop-blur-md">
          <form onSubmit={handleSend} className="flex items-center gap-2 rounded-full border border-amber-500/20 bg-[#231912]/90 py-1.5 pl-4 pr-1.5">
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Type a message..."
              className="flex-1 bg-transparent text-sm text-amber-50 placeholder-amber-100/40 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!inputText.trim()}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-amber-400 text-[#140e0a] transition hover:bg-amber-300 disabled:opacity-35 active:scale-95"
              aria-label="Send"
            >
              <SendIcon />
            </button>
          </form>
        </footer>
      </div>

      {/* লিভ কনফার্মেশন পপ-আপ */}
      {showLeaveModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
          <div className="w-full max-w-xs rounded-2xl border border-amber-500/25 bg-[#1e150f] p-5 text-center shadow-2xl">
            <div className="mx-auto mb-2.5 flex h-12 w-12 items-center justify-center rounded-full border border-amber-400/30 bg-amber-500/10 text-amber-400">
              <TeaCupIcon className="h-6 w-6" />
            </div>
            <h3 className="mb-1 text-base font-bold text-amber-50">
              Leave Table?
            </h3>
            <p className="mb-5 text-xs text-amber-100/65">
              Are you sure you want to leave this conversation?
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setShowLeaveModal(false)}
                className="flex-1 rounded-xl border border-amber-500/20 bg-[#140e0a] py-2 text-xs font-semibold text-amber-100 transition hover:bg-[#2a1d14]"
              >
                Stay
              </button>
              <button
                onClick={confirmLeave}
                className="flex-1 rounded-xl bg-red-500 py-2 text-xs font-semibold text-white transition hover:bg-red-400"
              >
                Yes, Leave
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}