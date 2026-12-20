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
const REACTION_EMOJIS = ['👍', '❤️', '😂', '😮', '😢', '😡', '☕'];

const SEAT_COLORS = {
  1: { border: 'border-sky-400', text: 'text-sky-400', bg: 'bg-sky-500/10', glow: 'shadow-[0_0_14px_rgba(56,189,248,0.28)]' },
  2: { border: 'border-emerald-400', text: 'text-emerald-400', bg: 'bg-emerald-500/10', glow: 'shadow-[0_0_14px_rgba(52,211,153,0.28)]' },
  3: { border: 'border-amber-400', text: 'text-amber-400', bg: 'bg-amber-500/10', glow: 'shadow-[0_0_14px_rgba(251,191,36,0.28)]' },
  4: { border: 'border-purple-400', text: 'text-purple-400', bg: 'bg-purple-500/10', glow: 'shadow-[0_0_14px_rgba(192,132,252,0.28)]' }
};

// চা ভরা ও খালি কাপের ভেক্টর আইকন
const TeaCupIcon = ({ className = 'h-6 w-6', empty = false, teaType = 'দুধ চা' }) => {
  const fillColor =
    teaType === 'রং চা' ? '#9a3412' :
    teaType === 'লেবু চা' ? '#b45309' :
    teaType === 'মালাই চা' ? '#d9a066' :
    '#b07d4f';

  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
      {!empty && (
        <>
          <path d="M8 3.5c0 1.2 1 1.2 1 2.4" opacity="0.85" />
          <path d="M12 3c0 1.2 1 1.2 1 2.4" opacity="0.85" />
          <path d="M16 3.5c0 1.2 1 1.2 1 2.4" opacity="0.85" />
          <path d="M5.5 11.5h10v2.5a4.5 4.5 0 0 1-4.5 4.5h-1a4.5 4.5 0 0 1-4.5-4.5v-2.5Z" fill={fillColor} stroke="none" />
        </>
      )}
      <path d="M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5V9Z" />
      <path d="M16 10h2a2.5 2.5 0 0 1 0 5h-2" />
      <path d="M4 21h14" />
    </svg>
  );
};

const NextIcon = ({ className = 'h-3.5 w-3.5' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <polyline points="17 1 21 5 17 9" />
    <path d="M3 11V9a4 4 0 0 1 4-4h14" />
    <polyline points="7 23 3 19 7 15" />
    <path d="M21 13v2a4 4 0 0 1-4 4H3" />
  </svg>
);

const SoundOnIcon = ({ className = 'h-4 w-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
    <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
    <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
  </svg>
);

const SoundOffIcon = ({ className = 'h-4 w-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
    <line x1="23" y1="9" x2="17" y2="15" />
    <line x1="17" y1="9" x2="23" y2="15" />
  </svg>
);

const BulbIcon = ({ className = 'h-4 w-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M9 18h6" />
    <path d="M10 22h4" />
    <path d="M12 2a7 7 0 0 0-4 12.7c.7.6 1 1.4 1 2.3h6c0-.9.3-1.7 1-2.3A7 7 0 0 0 12 2Z" />
  </svg>
);

const ReplyIcon = ({ className = 'h-3.5 w-3.5' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <polyline points="9 17 4 12 9 7" />
    <path d="M20 18v-2a4 4 0 0 0-4-4H4" />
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

// মৃদু নোটিফিকেশন সাউন্ড (কোনো অডিও ফাইল ছাড়াই Web Audio API দিয়ে)
function playSoftChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(760, ctx.currentTime + 0.08);
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.18);
  } catch (e) {}
}

export default function ChaChokroPage() {
  const socketRef = useRef(null);
  const chatEndRef = useRef(null);
  const textareaRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const soundEnabledRef = useRef(true);

  const [hasJoined, setHasJoined] = useState(false);
  const [selectedTea, setSelectedTea] = useState('দুধ চা');

  const [connected, setConnected] = useState(false);
  const [onlineCount, setOnlineCount] = useState(1);
  const [me, setMe] = useState(null);
  const [members, setMembers] = useState([]);
  const [messages, setMessages] = useState([]);
  const [typingSeats, setTypingSeats] = useState([]);
  const [inputText, setInputText] = useState('');
  const [replyTo, setReplyTo] = useState(null);
  const [activeMsgMenu, setActiveMsgMenu] = useState(null);
  const [showNextModal, setShowNextModal] = useState(false);
  const [teaFinished, setTeaFinished] = useState(false);
  const [showTeaPicker, setShowTeaPicker] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);

  useEffect(() => {
    const saved = typeof window !== 'undefined' ? localStorage.getItem('chayer_adda_sound') : null;
    if (saved === 'off') {
      setSoundEnabled(false);
      soundEnabledRef.current = false;
    }
  }, []);

  const toggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    soundEnabledRef.current = next;
    localStorage.setItem('chayer_adda_sound', next ? 'on' : 'off');
    if (next) playSoftChime();
  };

  useEffect(() => {
    const socket = io(SOCKET_URL);
    socketRef.current = socket;

    socket.on('connect', () => {
      setConnected(true);
    });

    socket.on('online_count', (count) => {
      setOnlineCount(count);
    });

    socket.on('joined', ({ me, members }) => {
      setMe(me);
      setMembers(members);
      setTeaFinished(false);
      setTypingSeats([]);
    });

    socket.on('members_updated', ({ members }) => {
      setMembers(members);
    });

    socket.on('user_typing', ({ seat, isTyping }) => {
      setTypingSeats((prev) => {
        if (isTyping) {
          return prev.includes(seat) ? prev : [...prev, seat];
        }
        return prev.filter((s) => s !== seat);
      });
    });

    socket.on('system_message', (sysMsg) => {
      setMessages((prev) => [...prev, { ...sysMsg, type: 'system' }]);
      if (soundEnabledRef.current) playSoftChime();
    });

    socket.on('receive_message', (msg) => {
      setMessages((prev) => [...prev, { ...msg, type: 'chat', reactions: msg.reactions || {} }]);
      setMe((currentMe) => {
        if (soundEnabledRef.current && currentMe && msg.seat !== currentMe.seat) {
          playSoftChime();
        }
        return currentMe;
      });
    });

    socket.on('reaction_updated', ({ messageId, emoji, seat }) => {
      setMessages((prev) =>
        prev.map((msg) => {
          if (msg.id !== messageId) return msg;
          const currentReactions = { ...(msg.reactions || {}) };
          const seatsForEmoji = currentReactions[emoji] ? [...currentReactions[emoji]] : [];

          if (seatsForEmoji.includes(seat)) {
            const filtered = seatsForEmoji.filter((s) => s !== seat);
            if (filtered.length === 0) {
              delete currentReactions[emoji];
            } else {
              currentReactions[emoji] = filtered;
            }
          } else {
            seatsForEmoji.push(seat);
            currentReactions[emoji] = seatsForEmoji;
          }

          return { ...msg, reactions: currentReactions };
        })
      );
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
  }, [messages, typingSeats]);

  useEffect(() => {
    if (!me) return;
    setTeaFinished(false);
    const timer = setTimeout(() => {
      setTeaFinished(true);
    }, 180000);
    return () => clearTimeout(timer);
  }, [me?.tea]);

  const handleJoinTable = () => {
    setHasJoined(true);
    if (socketRef.current) {
      socketRef.current.emit('join_table', { tea: selectedTea });
    }
  };

  const handleSend = (e) => {
    if (e) e.preventDefault();
    if (!inputText.trim() || !socketRef.current) return;

    socketRef.current.emit('send_message', {
      text: inputText,
      replyTo: replyTo
        ? { id: replyTo.id, seat: replyTo.seat, text: replyTo.text }
        : null
    });

    socketRef.current.emit('typing', { isTyping: false });
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);

    setInputText('');
    setReplyTo(null);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
      if (!isMobile) {
        e.preventDefault();
        handleSend();
      }
    }
  };

  const handleTextareaChange = (e) => {
    setInputText(e.target.value);
    e.target.style.height = 'auto';
    e.target.style.height = `${Math.min(e.target.scrollHeight, 100)}px`;

    if (socketRef.current) {
      socketRef.current.emit('typing', { isTyping: e.target.value.trim().length > 0 });
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => {
        socketRef.current?.emit('typing', { isTyping: false });
      }, 1500);
    }
  };

  const handleIcebreaker = () => {
    if (!socketRef.current) return;
    socketRef.current.emit('send_icebreaker');
  };

  const handleReaction = (messageId, emoji) => {
    if (!socketRef.current) return;
    socketRef.current.emit('toggle_reaction', { messageId, emoji });
    setActiveMsgMenu(null);
  };

  const confirmNextTable = () => {
    if (!socketRef.current) return;
    setShowNextModal(false);
    setMessages([]);
    setReplyTo(null);
    setActiveMsgMenu(null);
    setTypingSeats([]);
    socketRef.current.emit('next_table', { tea: me?.tea || selectedTea });
  };

  const handleRefillTea = (teaName) => {
    if (!socketRef.current) return;
    socketRef.current.emit('refill_tea', { tea: teaName });
    setMe((prev) => (prev ? { ...prev, tea: teaName } : prev));
    setSelectedTea(teaName);
    setTeaFinished(false);
    setShowTeaPicker(false);
  };

  const seats = [1, 2, 3, 4].map((seatNum) =>
    members.find((m) => m.seat === seatNum) || null
  );

  const doodlePattern = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120' viewBox='0 0 120 120'%3E%3Cg fill='none' stroke='%23d99b52' stroke-width='1.1' stroke-opacity='0.065' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M22 24h14v7a7 7 0 0 1-7 7h0a7 7 0 0 1-7-7v-7Z'/%3E%3Cpath d='M36 26h2.5a3 3 0 0 1 0 6H36'/%3E%3Cpath d='M20 40h18'/%3E%3Cpath d='M26 18c0 1.5 1 1.5 1 3M31 17c0 1.5 1 1.5 1 3'/%3E%3Ccircle cx='85' cy='30' r='1.5' fill='%23d99b52' fill-opacity='0.07'/%3E%3Cpath d='M82 78h14v7a7 7 0 0 1-7 7h0a7 7 0 0 1-7-7v-7Z'/%3E%3Cpath d='M96 80h2.5a3 3 0 0 1 0 6H96'/%3E%3Cpath d='M80 94h18'/%3E%3Cpath d='M86 72c0 1.5 1 1.5 1 3M91 71c0 1.5 1 1.5 1 3'/%3E%3Cpath d='M26 88c5-5 12-5 12-5s0 7-5 12c-3 3-7 0-7-7Z'/%3E%3Ccircle cx='60' cy='58' r='1.2' fill='%23d99b52' fill-opacity='0.07'/%3E%3Cpath d='M86 24c4-4 10-4 10-4s0 6-4 10c-2.5 2.5-6 0-6-6Z'/%3E%3C/g%3E%3C/svg%3E")`;

  // ১. নতুন স্টার্ট স্ক্রিন (টেবিলে বসার আগে)
  if (!hasJoined) {
    return (
      <main
        className={`${hindSiliguri.className} min-h-[100dvh] w-full flex items-center justify-center px-4 py-10 bg-[#0d0a07] text-amber-50`}
        style={{
          backgroundImage: 'radial-gradient(rgba(217, 155, 67, 0.14) 1px, transparent 1px)',
          backgroundSize: '24px 24px'
        }}
      >
        <div className="w-full max-w-[460px] rounded-[28px] bg-[#14100b]/95 border border-amber-500/15 shadow-[0_20px_70px_rgba(0,0,0,0.75)] px-7 py-9 sm:px-9 sm:py-10 flex flex-col">
          {/* হেডার: লোগো + নাম + ব্যাজ */}
          <div className="flex items-center gap-3 mb-9">
            <div className="flex items-center justify-center drop-shadow-[0_0_16px_rgba(245,158,11,0.45)]">
              <TeaCupIcon className="h-10 w-10 text-amber-400" teaType={selectedTea} />
            </div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="text-2xl sm:text-[26px] font-bold tracking-tight text-amber-50">
                চা চক্র
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-medium text-amber-200/65 bg-amber-500/10 border border-amber-500/20">
                Cha Chokro
              </span>
            </div>
          </div>

          {/* হুকলাইন টাইটেল */}
          <h1 className="text-[32px] sm:text-[38px] font-bold leading-[1.22] tracking-tight text-[#f8f3ea] mb-4">
            চায়ে চুমুক, অচেনা মন,
            <br />
            জমুক আড্ডা সারাক্ষণ।
          </h1>

          {/* সাবটাইটেল */}
          <p className="text-amber-100/65 text-base sm:text-[17px] mb-6">
            কোনো লগইন বা প্রোফাইল নেই।
          </p>

          {/* লাইভ স্ট্যাটাস */}
          <div className="flex items-center justify-center gap-2 text-sm text-amber-100/75 mb-6">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.7)] animate-pulse" />
            <span>{onlineCount} জন এখন আড্ডায় আছেন</span>
          </div>

          {/* সিঙ্গেল ক্লিন বাটন */}
          <button
            onClick={handleJoinTable}
            className="w-full py-4 rounded-full bg-gradient-to-r from-[#ffbf36] via-[#ffc83d] to-[#ffb72b] hover:brightness-105 text-[#14100b] font-bold text-lg shadow-[0_0_32px_rgba(255,191,54,0.35)] active:scale-[0.98] transition-all duration-200 cursor-pointer mb-7"
          >
            টেবিলে বসুন
          </button>

          {/* চায়ের ফ্লেভার সিলেকশন পিল */}
          <div className="w-full p-2 rounded-2xl bg-[#1a140d] border border-amber-500/15 grid grid-cols-2 sm:grid-cols-4 gap-2 mb-7">
            {TEA_OPTIONS.map((tea) => {
              const isActive = selectedTea === tea;
              return (
                <button
                  key={tea}
                  onClick={() => setSelectedTea(tea)}
                  className={`px-2.5 py-2 rounded-full text-xs sm:text-[13px] font-medium flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-[#261c10] text-amber-300 border border-amber-400/80 shadow-[0_0_12px_rgba(251,191,36,0.2)]'
                      : 'bg-[#1f1810] text-amber-100/75 border border-amber-500/10 hover:border-amber-500/30'
                  }`}
                >
                  <TeaCupIcon className="h-3.5 w-3.5" teaType={tea} />
                  <span>{tea}</span>
                </button>
              );
            })}
          </div>

          {/* নিচের প্রাইভেসি ব্যাজ ও টেক্সট */}
          <div className="flex flex-col items-center gap-2.5">
            <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#1e170f] border border-amber-500/15 text-amber-200/80 text-xs font-medium">
              <span>🔒</span>
              <span>জিরো হিস্ট্রি</span>
            </div>
            <div className="flex items-center gap-1.5 text-xs sm:text-sm text-amber-100/65">
              <span className="text-amber-400">✓</span>
              <span>সাময়িক চ্যাট</span>
            </div>
          </div>
        </div>
      </main>
    );
  }

  // ২. আসল চ্যাট রুম ইন্টারফেস (টেবিলে বসার পর)
  return (
    <div
      className={`${hindSiliguri.className} flex h-[100dvh] w-full justify-center bg-[#0d0906] text-amber-50 md:py-4`}
      onClick={() => activeMsgMenu && setActiveMsgMenu(null)}
    >
      <div className="flex h-full w-full flex-col overflow-hidden bg-[#150f0a] md:max-w-[440px] md:rounded-[26px] md:border md:border-amber-500/15 md:shadow-2xl">
        
        {/* টপ হেডার */}
        <header className="flex items-center justify-between border-b border-amber-500/12 bg-[#1c140e]/95 px-3.5 py-2.5 backdrop-blur-sm">
          <div className="flex items-center gap-2">
            <TeaCupIcon className="h-7 w-7 text-amber-400" teaType={me?.tea || selectedTea} />
            <div className="flex flex-col">
              <h1 className="text-[17px] leading-tight font-bold tracking-wide text-amber-50">
                চা চক্র
              </h1>
              <span className="flex items-center gap-1 text-[10px] font-medium text-emerald-400/90">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                {onlineCount} জন অনলাইনে
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="rounded-full border border-amber-500/20 bg-amber-500/10 px-2 py-1 text-[11px] font-semibold text-amber-200">
              {members.length}/4
            </span>
            <button
              onClick={toggleSound}
              className={`flex h-7 w-7 items-center justify-center rounded-full border transition active:scale-95 ${
                soundEnabled
                  ? 'border-amber-500/30 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
                  : 'border-amber-500/15 bg-[#231912] text-amber-100/40 hover:text-amber-100/70'
              }`}
              title={soundEnabled ? 'সাউন্ড বন্ধ করুন' : 'সাউন্ড চালু করুন'}
              aria-label="Toggle Sound"
            >
              {soundEnabled ? <SoundOnIcon /> : <SoundOffIcon />}
            </button>
            <button
              onClick={() => setShowNextModal(true)}
              className="flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-400 px-2.5 py-1 text-xs font-semibold text-[#140e0a] transition hover:bg-amber-300 active:scale-95"
              title="অন্য টেবিলে যান"
            >
              <NextIcon />
              <span>Next</span>
            </button>
          </div>
        </header>

        {/* ৪টি সিটের স্লিম স্ট্রিপ */}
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
                  title={isMe ? 'চা পরিবর্তন বা রিফিল করতে ক্লিক করুন' : `অতিথি ${seatNum}`}
                >
                  <div
                    className={`flex h-13 w-13 items-center justify-center rounded-full border-2 transition ${color.border} ${color.bg} ${color.glow} ${color.text}`}
                  >
                    <TeaCupIcon
                      className="h-6 w-6"
                      empty={teaFinished && isMe}
                      teaType={user.tea}
                    />
                  </div>
                  <span className="mt-0.5 text-xs font-semibold text-amber-50">
                    {isMe ? 'তুমি' : `অতিথি ${seatNum}`}
                  </span>
                  <span className={`text-[10px] leading-none ${teaFinished && isMe ? 'font-semibold text-amber-400' : 'text-amber-100/55'}`}>
                    {teaFinished && isMe ? 'চা শেষ!' : user.tea}
                  </span>
                </button>
              );
            })}
          </div>

          {(teaFinished || showTeaPicker) && (
            <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5 rounded-xl border border-amber-500/25 bg-[#120c08] p-2">
              <span className="mr-1 text-xs font-medium text-amber-300">
                {teaFinished ? '৩ মিনিট হয়ে গেছে, চা শেষ! রিফিল করুন:' : 'চা বেছে নিন:'}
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

        {/* মূল চ্যাট এরিয়া */}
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
                  <span className="rounded-full border border-amber-500/15 bg-[#221811]/90 px-3.5 py-1 text-center text-[11px] text-amber-100/80 shadow-xs">
                    {msg.text}
                  </span>
                </div>
              );
            }

            const isMe = me && msg.seat === me.seat;
            const color = SEAT_COLORS[msg.seat] || SEAT_COLORS[1];
            const isMenuOpen = activeMsgMenu === msg.id;
            const reactionsEntries = Object.entries(msg.reactions || {});

            return (
              <div
                key={msg.id}
                className={`relative flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
              >
                {isMenuOpen && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className={`mb-1 flex items-center gap-1 rounded-full border border-amber-500/30 bg-[#1f1610] px-2 py-1 shadow-xl ${
                      isMe ? 'self-end' : 'self-start'
                    }`}
                  >
                    {REACTION_EMOJIS.map((emoji) => (
                      <button
                        key={emoji}
                        onClick={() => handleReaction(msg.id, emoji)}
                        className="rounded-full p-1 text-base transition hover:scale-125 hover:bg-amber-500/20"
                      >
                        {emoji}
                      </button>
                    ))}
                    <div className="mx-0.5 h-4 w-[1px] bg-amber-500/20" />
                    <button
                      onClick={() => {
                        setReplyTo(msg);
                        setActiveMsgMenu(null);
                      }}
                      className="flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-medium text-amber-200 transition hover:bg-amber-500/20"
                    >
                      <ReplyIcon />
                      <span>Reply</span>
                    </button>
                  </div>
                )}

                <div
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveMsgMenu(isMenuOpen ? null : msg.id);
                  }}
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
                          ? 'তুমি'
                          : `অতিথি ${msg.replyTo.seat}`}
                      </span>
                      <p className="line-clamp-1 text-amber-100/70">{msg.replyTo.text}</p>
                    </div>
                  )}

                  {!isMe && (
                    <div className={`mb-0.5 text-[11px] font-semibold ${color.text}`}>
                      অতিথি {msg.seat}
                    </div>
                  )}

                  <p className="whitespace-pre-wrap break-words text-[14.5px] leading-relaxed text-amber-50/95">
                    {msg.text}
                  </p>

                  <div className="mt-1 flex items-center justify-end gap-2">
                    <span className="text-[10px] text-amber-100/40">{msg.time}</span>
                  </div>
                </div>

                {reactionsEntries.length > 0 && (
                  <div className={`mt-1 flex flex-wrap gap-1 ${isMe ? 'justify-end' : 'justify-start'}`}>
                    {reactionsEntries.map(([emoji, seatsList]) => (
                      <button
                        key={emoji}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleReaction(msg.id, emoji);
                        }}
                        className={`flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs transition ${
                          me && seatsList.includes(me.seat)
                            ? 'border-amber-400/50 bg-amber-500/20 text-amber-100'
                            : 'border-amber-500/20 bg-[#1f1610] text-amber-100/80'
                        }`}
                      >
                        <span>{emoji}</span>
                        <span className="text-[10px] font-semibold">{seatsList.length}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}

          {/* টাইপিং ইন্ডিকেটর */}
          {typingSeats.length > 0 && (
            <div className="flex items-center gap-1.5 px-1 text-xs text-amber-200/60">
              <span className="flex gap-0.5">
                <span className="h-1 w-1 animate-bounce rounded-full bg-amber-300" />
                <span className="h-1 w-1 animate-bounce rounded-full bg-amber-300 [animation-delay:0.15s]" />
                <span className="h-1 w-1 animate-bounce rounded-full bg-amber-300 [animation-delay:0.3s]" />
              </span>
              <span>
                {typingSeats.map((s) => `অতিথি ${s}`).join(', ')} লিখছেন...
              </span>
            </div>
          )}

          <div ref={chatEndRef} />
        </main>

        {/* রিপ্লাই প্রিভিউ বার */}
        {replyTo && (
          <div className="flex items-center justify-between border-t border-amber-500/12 bg-[#1e150f] px-3.5 py-2 text-xs">
            <div className="truncate text-amber-200/80">
              <span className="font-semibold text-amber-400">
                রিপ্লাই ({me && replyTo.seat === me.seat ? 'তুমি' : `অতিথি ${replyTo.seat}`}):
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

        {/* ইনপুট বার */}
        <footer className="border-t border-amber-500/12 bg-[#18110c]/95 px-3 py-2.5 backdrop-blur-md">
          <form onSubmit={handleSend} className="flex items-end gap-2 rounded-3xl border border-amber-500/20 bg-[#231912]/90 py-1.5 pl-2 pr-1.5">
            <button
              type="button"
              onClick={handleIcebreaker}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-amber-300/75 transition hover:bg-amber-500/15 hover:text-amber-300 active:scale-95"
              title="আড্ডার টপিক আনুন"
              aria-label="Icebreaker Topic"
            >
              <BulbIcon />
            </button>
            <textarea
              ref={textareaRef}
              rows={1}
              value={inputText}
              onChange={handleTextareaChange}
              onKeyDown={handleKeyDown}
              placeholder="মেসেজ লিখুন..."
              className="max-h-24 flex-1 resize-none bg-transparent py-1.5 text-sm leading-snug text-amber-50 placeholder-amber-100/40 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!inputText.trim()}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-400 text-[#140e0a] transition hover:bg-amber-300 disabled:opacity-35 active:scale-95"
              aria-label="Send"
            >
              <SendIcon />
            </button>
          </form>
        </footer>
      </div>

      {/* Next Table কনফার্মেশন পপ-আপ */}
      {showNextModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
          <div className="w-full max-w-xs rounded-2xl border border-amber-500/25 bg-[#1e150f] p-5 text-center shadow-2xl">
            <div className="mx-auto mb-2.5 flex h-12 w-12 items-center justify-center rounded-full border border-amber-400/30 bg-amber-500/10 text-amber-400">
              <NextIcon className="h-6 w-6" />
            </div>
            <h3 className="mb-1 text-base font-bold text-amber-50">
              অন্য টেবিলে যাবেন?
            </h3>
            <p className="mb-5 text-xs text-amber-100/65">
              বর্তমান আড্ডা ছেড়ে আপনি নতুন অতিথিদের টেবিলে চলে যাবেন।
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setShowNextModal(false)}
                className="flex-1 rounded-xl border border-amber-500/20 bg-[#140e0a] py-2 text-xs font-semibold text-amber-100 transition hover:bg-[#2a1d14]"
              >
                না, থাকব
              </button>
              <button
                onClick={confirmNextTable}
                className="flex-1 rounded-xl bg-amber-500 py-2 text-xs font-semibold text-[#140e0a] transition hover:bg-amber-400"
              >
                হ্যাঁ, অন্য টেবিল
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}