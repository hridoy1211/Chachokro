// @ts-nocheck
'use client';

import React, { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';

const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:4000';
const TEA_OPTIONS = ['দুধ চা', 'রং চা', 'মালাই চা', 'লেবু চা'];
const REACTION_EMOJIS = ['👍', '❤️', '😂', '😮', '😢', '😡', '☕'];

// মিনিমাল ক্লিন আইকনসমূহ
const TeaCupEmblem = ({ className = 'h-11 w-11' }) => (
  <svg viewBox="0 0 48 48" fill="none" className={className}>
    <path
      d="M16 11c0 2.5 2 2.5 2 5M24 9c0 2.5 2 2.5 2 5M32 11c0 2.5 2 2.5 2 5"
      stroke="#d98b3c"
      strokeWidth="2.2"
      strokeLinecap="round"
      opacity="0.7"
    />
    <path
      d="M10 19h22v10c0 6.075-4.925 11-11 11s-11-4.925-11-11V19Z"
      fill="url(#cupGrad)"
      stroke="#e3a05b"
      strokeWidth="1.5"
    />
    <path
      d="M32 21h4a5 5 0 0 1 0 10h-4"
      stroke="#e3a05b"
      strokeWidth="2.4"
      strokeLinecap="round"
    />
    <ellipse cx="21" cy="19" rx="11" ry="2.6" fill="#4a2c16" stroke="#e3a05b" strokeWidth="1.2" />
    <path d="M8 42h26" stroke="#d98b3c" strokeWidth="2.2" strokeLinecap="round" opacity="0.55" />
    <defs>
      <linearGradient id="cupGrad" x1="10" y1="19" x2="32" y2="40" gradientUnits="userSpaceOnUse">
        <stop stopColor="#d98b3c" />
        <stop offset="1" stopColor="#8c4e1f" />
      </linearGradient>
    </defs>
  </svg>
);

const NextIcon = ({ className = 'h-3.5 w-3.5' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <polyline points="17 1 21 5 17 9" />
    <path d="M3 11V9a4 4 0 0 1 4-4h14" />
    <polyline points="7 23 3 19 7 15" />
    <path d="M21 13v2a4 4 0 0 1-4 4H3" />
  </svg>
);

const SoundOnIcon = ({ className = 'h-4 w-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
    <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
    <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
  </svg>
);

const SoundOffIcon = ({ className = 'h-4 w-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
    <line x1="23" y1="9" x2="17" y2="15" />
    <line x1="17" y1="9" x2="23" y2="15" />
  </svg>
);

const BulbIcon = ({ className = 'h-4 w-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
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
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="m22 2-7 20-4-9-9-4Z" />
    <path d="M22 2 11 13" />
  </svg>
);

const PlusIcon = ({ className = 'h-4 w-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M12 5v14M5 12h14" />
  </svg>
);

const CloseIcon = ({ className = 'h-3.5 w-3.5' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M18 6 6 18M6 6l12 12" />
  </svg>
);

const LockIcon = ({ className = 'h-3.5 w-3.5' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
  </svg>
);

export default function ChaChokroPage() {
  const socketRef = useRef(null);
  const chatEndRef = useRef(null);
  const textareaRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const soundEnabledRef = useRef(true);
  const prevMemberCountRef = useRef(0);

  // Swipe-to-Reply স্টেট
  const touchStartXRef = useRef(0);
  const touchStartYRef = useRef(0);
  const [swipingMsgId, setSwipingMsgId] = useState(null);
  const [swipeOffset, setSwipeOffset] = useState(0);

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

  // আসল সাউন্ড ইফেক্ট প্লেয়ার (public/sounds/ ফোল্ডার থেকে)
  const playSound = (type) => {
    if (!soundEnabledRef.current || typeof window === 'undefined') return;
    const soundMap = {
      join: '/sounds/chair-scrape.mp3',
      message: '/sounds/cup-clink.mp3',
      teaEmpty: '/sounds/cup-clink.mp3',
      refill: '/sounds/tea-pour.mp3'
    };
    const audio = new Audio(soundMap[type]);
    audio.volume = type === 'message' ? 0.35 : 0.6;
    audio.play().catch(() => {});
  };

  useEffect(() => {
    const saved = typeof window !== 'undefined' ? localStorage.getItem('chachokro_sound') : null;
    if (saved === 'off') {
      setSoundEnabled(false);
      soundEnabledRef.current = false;
    }
  }, []);

  const toggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    soundEnabledRef.current = next;
    localStorage.setItem('chachokro_sound', next ? 'on' : 'off');
    if (next) playSound('message');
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
      prevMemberCountRef.current = members.length;
      setTeaFinished(false);
      setTypingSeats([]);
    });

    socket.on('members_updated', ({ members }) => {
      if (members.length > prevMemberCountRef.current) {
        playSound('join'); // নতুন কেউ চেয়ার টেনে বসলে
      }
      prevMemberCountRef.current = members.length;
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
    });

    socket.on('receive_message', (msg) => {
      setMessages((prev) => [...prev, { ...msg, type: 'chat', reactions: msg.reactions || {} }]);
      setMe((currentMe) => {
        if (currentMe && msg.seat !== currentMe.seat) {
          playSound('message');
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
      playSound('teaEmpty');
    }, 180000);
    return () => clearTimeout(timer);
  }, [me?.tea]);

  // মোবাইল-ফার্স্ট স্মুথ Swipe-to-Reply
  const handleTouchStart = (e, msgId) => {
    touchStartXRef.current = e.touches[0].clientX;
    touchStartYRef.current = e.touches[0].clientY;
    setSwipingMsgId(msgId);
    setSwipeOffset(0);
  };

  const handleTouchMove = (e, msgId) => {
    if (swipingMsgId !== msgId) return;
    const deltaX = e.touches[0].clientX - touchStartXRef.current;
    const deltaY = Math.abs(e.touches[0].clientY - touchStartYRef.current);

    if (deltaY > 22 && deltaX < 22) {
      setSwipingMsgId(null);
      setSwipeOffset(0);
      return;
    }

    if (deltaX > 0) {
      setSwipeOffset(Math.min(deltaX, 68));
    }
  };

  const handleTouchEnd = (msg) => {
    if (swipingMsgId === msg.id && swipeOffset >= 46) {
      setReplyTo(msg);
      textareaRef.current?.focus();
    }
    setSwipingMsgId(null);
    setSwipeOffset(0);
  };

  const handleJoinTable = () => {
    setHasJoined(true);
    playSound('join');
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
    playSound('join');
    socketRef.current.emit('next_table', { tea: me?.tea || selectedTea });
  };

  const handleRefillTea = (teaName) => {
    if (!socketRef.current) return;
    socketRef.current.emit('refill_tea', { tea: teaName });
    playSound('refill');
    setMe((prev) => (prev ? { ...prev, tea: teaName } : prev));
    setSelectedTea(teaName);
    setTeaFinished(false);
    setShowTeaPicker(false);
  };

  const seats = [1, 2, 3, 4].map((seatNum) =>
    members.find((m) => m.seat === seatNum) || null
  );

  // ১. ব্যালেন্সড ও ইউনিক "চা চক্র" স্টার্ট স্ক্রিন
  if (!hasJoined) {
    return (
      <main className="min-h-[100dvh] w-full flex items-center justify-center px-4 py-6 bg-[#110d0a] text-[#f3ebe1]">
        <div className="w-full max-w-[400px] rounded-[28px] bg-[#17120e] border border-[#d98b3c]/15 px-6 py-8 sm:px-8 sm:py-9 flex flex-col items-center text-center shadow-[0_20px_60px_rgba(0,0,0,0.6)]">
          
          {/* ব্র্যান্ডিং হেডার: কাপের আইকন + ২ লাইনের নামের সমান হাইট */}
          <div className="flex items-center justify-center gap-3 mb-7">
            <TeaCupEmblem className="h-12 w-12 shrink-0" />
            <div className="flex flex-col items-start justify-center leading-none">
              <span className="text-[26px] font-bold tracking-tight text-[#f3ebe1] leading-tight">
                চা চক্র
              </span>
              <span className="text-[11px] font-medium tracking-[0.14em] uppercase text-[#d98b3c]/85 mt-0.5">
                Cha Chokro
              </span>
            </div>
          </div>

          {/* হুকলাইন টাইটেল */}
          <h1 className="text-[26px] sm:text-[29px] font-bold leading-[1.3] tracking-tight text-[#f3ebe1] mb-2.5">
            চায়ে চুমুক, অচেনা মন,
            <br />
            জমুক আড্ডা সারাক্ষণ।
          </h1>

          {/* সাবটাইটেল */}
          <p className="text-[#c2b2a3] text-sm mb-5">
            কোনো লগইন বা প্রোফাইল নেই।
          </p>

          {/* লাইভ স্ট্যাটাস */}
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#211913] border border-[#d98b3c]/15 text-xs text-[#e0d3c5] mb-5">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>{onlineCount} জন এখন আড্ডায় আছেন</span>
          </div>

          {/* সিঙ্গেল ক্লিন বাটন */}
          <button
            onClick={handleJoinTable}
            className="w-full py-3.5 rounded-full bg-[#d98b3c] hover:bg-[#e59a4d] text-[#110d0a] font-bold text-base shadow-[0_6px_24px_rgba(217,139,60,0.25)] active:scale-[0.98] transition-all cursor-pointer mb-5"
          >
            টেবিলে বসুন
          </button>

          {/* চায়ের ফ্লেভার সিলেকশন পিল */}
          <div className="w-full grid grid-cols-4 gap-1.5 mb-6">
            {TEA_OPTIONS.map((tea) => {
              const isActive = selectedTea === tea;
              return (
                <button
                  key={tea}
                  onClick={() => setSelectedTea(tea)}
                  className={`py-2 px-1 rounded-full text-xs font-medium transition-all cursor-pointer ${
                    isActive
                      ? 'bg-[#2a1f16] text-[#e5a663] border border-[#d98b3c]/70'
                      : 'bg-[#1e1712] text-[#b09f90] border border-white/[0.06] hover:text-[#f3ebe1]'
                  }`}
                >
                  {tea}
                </button>
              );
            })}
          </div>

          {/* নিচের প্রাইভেসি ব্যাজ */}
          <div className="w-full pt-4 border-t border-white/[0.06] flex items-center justify-center gap-3 text-[11px] text-[#9c8c7e]">
            <span className="inline-flex items-center gap-1">
              <LockIcon className="h-3 w-3 text-[#d98b3c]" />
              জিরো হিস্ট্রি
            </span>
            <span className="h-1 w-1 rounded-full bg-[#4a3b2e]" />
            <span>✓ সাময়িক চ্যাট</span>
          </div>
        </div>
      </main>
    );
  }

  // ২. মোবাইল-ফার্স্ট ক্লিন চ্যাট রুম ইন্টারফেস
  return (
    <div
      className="flex h-[100dvh] w-full justify-center bg-[#110d0a] text-[#f3ebe1] md:py-4"
      onClick={() => activeMsgMenu && setActiveMsgMenu(null)}
    >
      <div className="flex h-full w-full flex-col overflow-hidden bg-[#140f0c] md:max-w-[440px] md:rounded-[26px] md:border md:border-[#d98b3c]/15 md:shadow-2xl">
        
        {/* টপ হেডার */}
        <header className="flex items-center justify-between border-b border-white/[0.07] bg-[#19130f]/95 px-3.5 py-2.5 backdrop-blur-md">
          <div className="flex items-center gap-2.5">
            <TeaCupEmblem className="h-8 w-8" />
            <div className="flex flex-col leading-tight">
              <h1 className="text-[15px] font-bold text-[#f3ebe1]">
                চা চক্র
              </h1>
              <span className="flex items-center gap-1.5 text-[10px] text-[#b09f90]">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                {onlineCount} জন অনলাইনে
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="rounded-full border border-white/[0.08] bg-[#211913] px-2.5 py-1 text-[11px] font-medium text-[#d8cabd]">
              {members.length}/4
            </span>
            <button
              onClick={toggleSound}
              className={`flex h-8 w-8 items-center justify-center rounded-full border transition active:scale-95 ${
                soundEnabled
                  ? 'border-[#d98b3c]/25 bg-[#211913] text-[#e5a663]'
                  : 'border-white/[0.06] bg-transparent text-[#6e5f53]'
              }`}
              title={soundEnabled ? 'সাউন্ড বন্ধ করুন' : 'সাউন্ড চালু করুন'}
              aria-label="Toggle Sound"
            >
              {soundEnabled ? <SoundOnIcon /> : <SoundOffIcon />}
            </button>
            <button
              onClick={() => setShowNextModal(true)}
              className="flex items-center gap-1 rounded-full bg-[#d98b3c] px-3 py-1.5 text-xs font-semibold text-[#110d0a] transition hover:bg-[#e59a4d] active:scale-95"
            >
              <NextIcon />
              <span>Next</span>
            </button>
          </div>
        </header>

        {/* ৪টি সিটের মিনিমাল স্ট্রিপ */}
        <section className="border-b border-white/[0.07] bg-[#17120e] px-3 py-2.5">
          <div className="grid grid-cols-4 gap-2">
            {seats.map((user, idx) => {
              const seatNum = idx + 1;
              const isMe = user && me && user.seat === me.seat;

              if (!user) {
                return (
                  <div key={seatNum} className="flex flex-col items-center gap-1">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full border border-dashed border-white/[0.12] bg-[#120e0b] text-[#6e5f53]">
                      <PlusIcon />
                    </div>
                    <span className="text-[10px] text-[#6e5f53]">খালি</span>
                  </div>
                );
              }

              return (
                <button
                  key={seatNum}
                  onClick={() => isMe && setShowTeaPicker((prev) => !prev)}
                  className="flex flex-col items-center gap-1 transition active:scale-95 focus:outline-none"
                >
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-full text-xs font-bold border transition ${
                      isMe
                        ? 'border-[#d98b3c] bg-[#2a1f16] text-[#e5a663]'
                        : 'border-white/[0.1] bg-[#211a14] text-[#e0d3c5]'
                    }`}
                  >
                    {isMe ? 'তুমি' : seatNum}
                  </div>
                  <span className={`text-[10px] leading-none truncate max-w-full ${teaFinished && isMe ? 'font-semibold text-[#e5a663]' : 'text-[#9c8c7e]'}`}>
                    {teaFinished && isMe ? 'চা শেষ!' : user.tea}
                  </span>
                </button>
              );
            })}
          </div>

          {(teaFinished || showTeaPicker) && (
            <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-[#d98b3c]/20 bg-[#110d0a] p-2">
              <span className="mr-1 text-[11px] text-[#c2b2a3]">
                {teaFinished ? 'চা শেষ! রিফিল করুন:' : 'চা পরিবর্তন:'}
              </span>
              {TEA_OPTIONS.map((teaName) => (
                <button
                  key={teaName}
                  onClick={() => handleRefillTea(teaName)}
                  className="rounded-full border border-white/[0.08] bg-[#1e1712] px-2.5 py-1 text-[11px] font-medium text-[#f3ebe1] transition hover:bg-[#d98b3c] hover:text-[#110d0a]"
                >
                  {teaName}
                </button>
              ))}
            </div>
          )}
        </section>

        {/* মূল চ্যাট এরিয়া */}
        <main className="flex-1 space-y-2.5 overflow-y-auto px-3.5 py-3.5 bg-[#140f0c]">
          {!connected && (
            <div className="py-6 text-center text-xs text-[#9c8c7e]">
              টেবিলের সাথে সংযুক্ত হচ্ছে...
            </div>
          )}

          {connected && members.length === 1 && (
            <div className="mx-auto max-w-[260px] rounded-full border border-white/[0.06] bg-[#1c1611] px-3.5 py-1.5 text-center text-xs text-[#b09f90]">
              আরও কেউ এসে বসলেই আড্ডা শুরু হবে...
            </div>
          )}

          {messages.map((msg) => {
            if (msg.type === 'system') {
              return (
                <div key={msg.id} className="flex justify-center py-0.5">
                  <span className="rounded-full bg-[#1f1813] border border-white/[0.05] px-3 py-1 text-center text-[11px] text-[#b09f90]">
                    {msg.text}
                  </span>
                </div>
              );
            }

            const isMe = me && msg.seat === me.seat;
            const isMenuOpen = activeMsgMenu === msg.id;
            const reactionsEntries = Object.entries(msg.reactions || {});
            const isBeingSwiped = swipingMsgId === msg.id;

            return (
              <div
                key={msg.id}
                className={`relative flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                onTouchStart={(e) => handleTouchStart(e, msg.id)}
                onTouchMove={(e) => handleTouchMove(e, msg.id)}
                onTouchEnd={() => handleTouchEnd(msg)}
              >
                {/* সোয়াইপ করার সময় দেখা যাওয়া রিপ্লাই আইকন */}
                {isBeingSwiped && swipeOffset > 8 && (
                  <div
                    className="pointer-events-none absolute top-1/2 left-1 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-full bg-[#2a1f16] text-[#d98b3c]"
                    style={{ opacity: Math.min(swipeOffset / 46, 1) }}
                  >
                    <ReplyIcon />
                  </div>
                )}

                {/* ট্যাপ/ক্লিক রিঅ্যাকশন মেনু */}
                {isMenuOpen && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className={`mb-1 flex items-center gap-0.5 rounded-full border border-[#d98b3c]/25 bg-[#1f1813] px-2 py-1 shadow-xl ${
                      isMe ? 'self-end' : 'self-start'
                    }`}
                  >
                    {REACTION_EMOJIS.map((emoji) => (
                      <button
                        key={emoji}
                        onClick={() => handleReaction(msg.id, emoji)}
                        className="rounded-full p-1 text-sm transition hover:scale-125 hover:bg-white/[0.06]"
                      >
                        {emoji}
                      </button>
                    ))}
                    <div className="mx-1 h-3.5 w-[1px] bg-white/[0.1]" />
                    <button
                      onClick={() => {
                        setReplyTo(msg);
                        setActiveMsgMenu(null);
                      }}
                      className="flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium text-[#e5a663] transition hover:bg-white/[0.06]"
                    >
                      <ReplyIcon />
                      <span>Reply</span>
                    </button>
                  </div>
                )}

                {/* মেসেজ বাবল */}
                <div
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveMsgMenu(isMenuOpen ? null : msg.id);
                  }}
                  style={{
                    transform: isBeingSwiped ? `translateX(${swipeOffset}px)` : 'translateX(0px)',
                    transition: isBeingSwiped ? 'none' : 'transform 0.18s ease-out'
                  }}
                  className={`max-w-[82%] cursor-pointer px-3.5 py-2 text-[14.5px] leading-relaxed select-none ${
                    isMe
                      ? 'rounded-2xl rounded-br-sm bg-[#d98b3c] text-[#110d0a]'
                      : 'rounded-2xl rounded-bl-sm bg-[#211a14] border border-white/[0.05] text-[#f3ebe1]'
                  }`}
                >
                  {msg.replyTo && (
                    <div
                      className={`mb-1.5 rounded-lg border-l-2 px-2.5 py-1 text-[11px] ${
                        isMe
                          ? 'border-[#110d0a]/35 bg-[#110d0a]/10 text-[#110d0a]/80'
                          : 'border-[#d98b3c]/70 bg-black/20 text-[#b09f90]'
                      }`}
                    >
                      <span className="font-semibold">
                        {me && msg.replyTo.seat === me.seat
                          ? 'তুমি'
                          : `অতিথি ${msg.replyTo.seat}`}
                      </span>
                      <p className="line-clamp-1">{msg.replyTo.text}</p>
                    </div>
                  )}

                  {!isMe && (
                    <div className="mb-0.5 text-[11px] font-semibold text-[#e5a663]">
                      অতিথি {msg.seat}
                    </div>
                  )}

                  <p className="whitespace-pre-wrap break-words">
                    {msg.text}
                  </p>

                  <div className="mt-0.5 flex items-center justify-end">
                    <span className={`text-[10px] ${isMe ? 'text-[#110d0a]/60' : 'text-[#8c7c6e]'}`}>
                      {msg.time}
                    </span>
                  </div>
                </div>

                {/* রিঅ্যাকশন চিপস */}
                {reactionsEntries.length > 0 && (
                  <div className={`mt-1 flex flex-wrap gap-1 ${isMe ? 'justify-end' : 'justify-start'}`}>
                    {reactionsEntries.map(([emoji, seatsList]) => (
                      <button
                        key={emoji}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleReaction(msg.id, emoji);
                        }}
                        className={`flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] transition ${
                          me && seatsList.includes(me.seat)
                            ? 'border-[#d98b3c]/50 bg-[#2a1f16] text-[#e5a663]'
                            : 'border-white/[0.08] bg-[#1c1611] text-[#d8cabd]'
                        }`}
                      >
                        <span>{emoji}</span>
                        <span className="font-semibold">{seatsList.length}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}

          {/* টাইপিং ইন্ডিকেটর */}
          {typingSeats.length > 0 && (
            <div className="flex items-center gap-1.5 px-1 text-xs text-[#9c8c7e]">
              <span className="flex gap-0.5">
                <span className="h-1 w-1 animate-bounce rounded-full bg-[#d98b3c]" />
                <span className="h-1 w-1 animate-bounce rounded-full bg-[#d98b3c] [animation-delay:0.15s]" />
                <span className="h-1 w-1 animate-bounce rounded-full bg-[#d98b3c] [animation-delay:0.3s]" />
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
          <div className="flex items-center justify-between border-t border-white/[0.07] bg-[#19130f] px-4 py-2 text-xs">
            <div className="truncate text-[#b09f90]">
              <span className="font-semibold text-[#e5a663]">
                রিপ্লাই ({me && replyTo.seat === me.seat ? 'তুমি' : `অতিথি ${replyTo.seat}`}):
              </span>{' '}
              {replyTo.text}
            </div>
            <button
              onClick={() => setReplyTo(null)}
              className="ml-2 text-[#8c7c6e] transition hover:text-[#f3ebe1]"
              aria-label="Cancel reply"
            >
              <CloseIcon />
            </button>
          </div>
        )}

        {/* মোবাইল-ফ্রেন্ডলি ইনপুট বার */}
        <footer className="border-t border-white/[0.07] bg-[#17120e] px-3 py-2">
          <form onSubmit={handleSend} className="flex items-end gap-2 rounded-3xl border border-white/[0.08] bg-[#211a14] py-1.5 pl-2 pr-1.5">
            <button
              type="button"
              onClick={handleIcebreaker}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#b09f90] transition hover:bg-white/[0.06] hover:text-[#d98b3c] active:scale-95"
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
              className="max-h-24 flex-1 resize-none bg-transparent py-1.5 text-sm leading-snug text-[#f3ebe1] placeholder-[#8c7c6e] focus:outline-none"
            />
            <button
              type="submit"
              disabled={!inputText.trim()}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#d98b3c] text-[#110d0a] transition hover:bg-[#e59a4d] disabled:opacity-30 active:scale-95"
              aria-label="Send"
            >
              <SendIcon />
            </button>
          </form>
        </footer>
      </div>

      {/* Next Table কনফার্মেশন পপ-আপ */}
      {showNextModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <div className="w-full max-w-xs rounded-3xl border border-[#d98b3c]/20 bg-[#19130f] p-6 text-center shadow-2xl">
            <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-[#2a1f16] text-[#d98b3c]">
              <NextIcon className="h-5 w-5" />
            </div>
            <h3 className="mb-1 text-base font-bold text-[#f3ebe1]">
              অন্য টেবিলে যাবেন?
            </h3>
            <p className="mb-5 text-xs text-[#b09f90]">
              বর্তমান আড্ডা ছেড়ে আপনি নতুন অতিথিদের টেবিলে চলে যাবেন।
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setShowNextModal(false)}
                className="flex-1 rounded-full border border-white/[0.08] bg-[#211a14] py-2.5 text-xs font-semibold text-[#f3ebe1] transition hover:bg-[#2a211a]"
              >
                না, থাকব
              </button>
              <button
                onClick={confirmNextTable}
                className="flex-1 rounded-full bg-[#d98b3c] py-2.5 text-xs font-semibold text-[#110d0a] transition hover:bg-[#e59a4d]"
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