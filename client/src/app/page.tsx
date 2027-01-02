// @ts-nocheck
'use client';

import React, { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import dynamic from 'next/dynamic';

const SnakeLaddersBoard = dynamic(() => import('./components/SnakeLaddersBoard'), {
  ssr: false
});

const LudoBoard = dynamic(() => import('./components/LudoBoard'), {
  ssr: false
});

const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:4000';
const TEA_OPTIONS = ['দুধ চা', 'রং চা', 'মালাই চা', 'লেবু চা'];
const SNACK_OPTIONS = ['বিস্কুট', 'টোস্ট', 'সিঙ্গারা', 'সিগারেট', 'পাউরুটি', 'পান'];
const NO_SNACK_LABEL = 'আর কিছু না মামা';
const REACTION_EMOJIS = ['👍', '❤️', '😂', '😮', '😢'];
const EXTRA_EMOJIS = [
  // জনপ্রিয় ও কুইক রিঅ্যাকশন
  '👍', '❤️', '😂', '😮', '😢', '😡', '☕', '🔥',
  '👏', '🥳', '🤣', '😭', '🥹', '😍', '🥰', '😘',
  // হাসি ও মুখের এক্সপ্রেশন
  '😊', '😁', '😅', '😉', '😌', '😄', '😃', '😀',
  '😆', '😋', '😛', '😜', '🤪', '😝', '🤭', '🤫',
  '🤗', '🤩', '😏', '🙃', '🫠', '🫡', '🤔', '🤨',
  '😐', '😑', '😶', '🫥', '😒', '🙄', '😬', '😮‍💨',
  '😔', '😞', '😟', '😕', '🙁', '☹️', '😣', '😖',
  '😫', '😩', '🥺', '😤', '😠', '🤬', '🤯', '😱',
  '😨', '😰', '😥', '😓', '😳', '🥵', '🥶', '😶‍🌫️',
  '😴', '🤤', '😪', '🥱', '🥴', '😵', '😵‍💫', '🤢',
  '🤮', '🤧', '😷', '🤒', '🤕', '🤑', '😇', '🤠',
  '🤡', '😎', '🤓', '🧐', '🥸', '👻', '💀', '☠️',
  '👽', '🤖', '💩', '🙈', '🙉', '🙊', '😹', '😻',
  // হাতের ইশারা ও হার্ট
  '👎', '🤝', '🙏', '💪', '✌️', '🤞', '👌', '🤌',
  '🤏', '🤙', '👈', '👉', '👆', '👇', '☝️', '👋',
  '🤚', '✋', '🖐️', '🖖', '🫶', '🙌', '👐', '🤲',
  '✊', '👊', '🤛', '🤜', '🫡', '💅', '✍️', '🫂',
  '💖', '💗', '💓', '💞', '💕', '💘', '💝', '💟',
  '❣️', '💔', '❤️‍🔥', '❤️‍🩹', '🧡', '💛', '💚', '💙',
  '💜', '🖤', '🤍', '🤎', '💯', '💢', '💥', '💫',
  // চা, নাস্তা ও আড্ডার খাবার
  '🫖', '🍵', '🧋', '🥛', '🥤', '🧃', '🍪', '🍩',
  '🥐', '🥖', '🍞', '🥟', '🍿', '🍫', '🍬', '🍭',
  '🍰', '🎂', '🧁', '🍨', '🍦', '🍕', '🍔', '🍟',
  '🌮', '🌯', '🥪', '🍜', '🍲', '🍛', '🍚', '🌶️',
  // প্রকৃতি, আবহাওয়া ও ভাইব
  '☔', '🌧️', '⛈️', '🌦️', '🌤️', '☀️', '🌙', '⭐',
  '🌟', '✨', '🌈', '🔥', '❄️', '💨', '🌊', '🌻',
  '🌹', '🌸', '🌺', '🌷', '💐', '🍀', '🌿', '🦋',
  // খেলা, মিউজিক ও মজার সিম্বল
  '🎉', '🎊', '🎈', '🎁', '🏆', '🥇', '🏏', '⚽',
  '🏸', '🎮', '🎲', '🎵', '🎶', '🎧', '🎤', '🎸',
  '💡', '⚡', '👀', '🧠', '💬', '💤', '✅', '❌',
  '⚠️', '❓', '❗', '🚩', '🇧🇩', '🕌', '🏠', '🚀'
];

const TEA_LABELS_EN = {
  'দুধ চা': 'Milk Tea',
  'রং চা': 'Black Tea',
  'মালাই চা': 'Malai Tea',
  'লেবু চা': 'Lemon Tea'
};

const SNACK_LABELS_EN = {
  'বিস্কুট': 'Biscuit',
  'টোস্ট': 'Toast',
  'সিঙ্গারা': 'Singara',
  'সিগারেট': 'Cigarette',
  'পাউরুটি': 'Bread',
  'পান': 'Paan'
};

const fmtItem = (name, lang) => {
  if (!name) return name;
  if (lang !== 'en') return name;
  return TEA_LABELS_EN[name] || SNACK_LABELS_EN[name] || name;
};

const SESSION_KEY = 'chachokro_session';
const MESSAGES_KEY = 'chachokro_messages';
const TEA_STATE_KEY = 'chachokro_tea_state';
const STATS_KEY = 'chachokro_stats';
const THEME_KEY = 'chachokro_theme';
const MUTE_KEY = 'chachokro_muted';
const NOTIF_KEY = 'chachokro_notif';
const LANG_KEY = 'chachokro_lang';
const CLIENT_ID_KEY = 'chachokro_client_id';
const LAST_ACTIVE_KEY = 'chachokro_last_active';
const SESSION_TTL_MS = 4 * 60 * 1000; // ৪ মিনিট বাইরে থাকলে সেশন এক্সপায়ার হবে
const TEA_DURATION_MS = 10 * 60 * 1000; // ১০ মিনিট

const getOrCreateClientId = () => {
  if (typeof window === 'undefined') return '';
  try {
    let id = localStorage.getItem(CLIENT_ID_KEY);
    if (!id) {
      id = `u_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36)}`;
      localStorage.setItem(CLIENT_ID_KEY, id);
    }
    return id;
  } catch (e) {
    return `u_${Math.random().toString(36).slice(2, 10)}`;
  }
};

const UI_TEXT = {
  bn: {
    noLogin: 'কোনো লগইন বা প্রোফাইল নেই।',
    online: (n) => `${n} জন অনলাইনে`,
    joinBtn: 'টেবিলে বসুন',
    brandTitle: 'চা চক্র',
    heroLine1: 'চায়ে চুমুক, অচেনা মন,',
    heroLine2: 'জমুক আড্ডা সারাক্ষণ।',
    heroSub1: 'তিনজন অপরিচিত মানুষ। এক টেবিল।',
    heroSub2: 'এক কাপ চা। পরিচয় ছাড়াই জমুক গল্প।',
    maxGuests: 'সর্বোচ্চ ৪ জনের আড্ডা',
    homeFooter: 'লগইন নেই · সাময়িক চ্যাট',
    zeroHistory: 'জিরো হিস্ট্রি',
    tempChat: 'সাময়িক চ্যাট',
    nextBtn: 'অন্য টেবিল',
    backHome: 'হোমে ফিরুন',
    sound: 'সাউন্ড',
    soundOn: 'চালু',
    soundOff: 'বন্ধ',
    notifications: 'নোটিফিকেশন',
    hideGuest: (s) => `অতিথি ${s}-কে লুকান`,
    unhideGuest: (s) => `অতিথি ${s}-কে দেখুন`,
    hiddenShort: 'লুকানো',
    hiddenReply: 'লুকানো অতিথির মেসেজ',
    disconnectedWarn: 'কানেকশন নেই, একটু পর আবার চেষ্টা করুন।',
    maxLenWarn: 'মেসেজ সর্বোচ্চ ৫০০ অক্ষরের মধ্যে হতে হবে।',
    sessionTakenOver: 'আড্ডা অন্য ট্যাবে খোলা আছে।',
    endChat: 'আড্ডা শেষ',
    theme: 'থিম',
    language: 'ভাষা',
    themeLabels: { system: 'সিস্টেম', light: 'লাইট', dark: 'ডার্ক' },
    empty: 'খালি',
    you: 'তুমি',
    guest: (s) => `অতিথি ${s}`,
    refillShort: 'রিফিল',
    teaChange: 'চা পরিবর্তন:',
    snackPrompt: 'সাথে কিছু নেবেন?',
    noSnack: 'আর কিছু না মামা',
    drawerTopic: 'আড্ডার টপিক',
    drawerPoll: 'লাইভ পোল',
    drawerRefill: 'চা রিফিল ও টা',
    drawerGames: 'খেলাধুলা',
    gameSnakes: 'সাপ লুডু',
    gameLudo: 'ক্লাসিক লুডু',
    gameJoin: 'যোগ দিন',
    gameWaiting: 'গেমে আছেন',
    drawerSnackOnly: 'চা ও টা',
    snackOnlyTitle: 'সাথে কী নেবে?',
    teaStillHotNote: 'চা শেষ হলে নতুন করে রিফিল করতে পারবে।',
    refillTitle: 'আরেক কাপ চা নেবে?',
    confirmRefill: 'অর্ডার দাও',
    connecting: 'সার্ভারের সাথে সংযুক্ত হচ্ছে...',
    waiting: 'তুমি প্রথমে বসেছো। আরও ৩টা চেয়ার খালি আছে ☕',
    reply: 'রিপ্লাই',
    copyBtn: 'কপি',
    copiedToast: 'মেসেজ কপি হয়েছে',
    editBtn: 'এডিট',
    editingLabel: 'মেসেজ এডিট করা হচ্ছে',
    editedLabel: 'এডিটেড',
    unsendBtn: 'আনসেন্ড',
    unsentReply: 'মেসেজটি আনসেন্ড করা হয়েছে',
    typing: (list) => `${list} লিখছেন...`,
    unstable: (list) => `${list}-এর নেটওয়ার্কে সমস্যা হচ্ছে...`,
    greetings: ['হাই সবাই! কী নিয়ে আড্ডা চলছে?', 'আসসালামু আলাইকুম! আমিও বসলাম'],
    placeholder: 'মেসেজ লিখুন...',
    moreActionsTitle: 'আরও অপশন',
    pickReaction: 'রিঅ্যাকশন দিন',
    pollLabel: 'লাইভ পোল',
    votesCount: (n) => `${n} ভোট`,
    nextModalTitle: 'অন্য টেবিলে যাবেন?',
    nextModalDesc: 'বর্তমান আড্ডা ছেড়ে আপনি নতুন অতিথিদের টেবিলে চলে যাবেন।',
    stayBtn: 'না, থাকব',
    confirmNextBtn: 'হ্যাঁ, অন্য টেবিল',
    exitModalTitleHome: 'হোমে ফিরে যাবেন?',
    exitModalTitleEnd: 'আড্ডা শেষ করবেন?',
    exitModalDesc: 'বর্তমান আড্ডা ছেড়ে বের হয়ে গেলে এই টেবিলের চ্যাট আর দেখা যাবে না।',
    confirmExitBtn: 'হ্যাঁ',
    receiptSubtitle: 'আড্ডার হিসাব',
    receiptTime: 'আড্ডার সময়',
    receiptMin: (n) => `${n} মিনিট`,
    receiptTea: 'চা খেয়েছেন',
    receiptCups: (n) => `${n} কাপ`,
    receiptSnack: 'সাথে টা',
    receiptOnlyTea: 'শুধুই চা',
    receiptGuests: 'অপরিচিত সঙ্গী',
    receiptPeople: (n) => `${n} জন`,
    receiptTotalBill: 'মোট বিল',
    receiptZeroTaka: '০ টাকা',
    receiptQuote: 'কিছু আড্ডার মূল্য টাকা দিয়ে হয় না।',
    receiptSaveBtn: 'স্মৃতি হিসেবে রাখুন',
    receiptGoHomeBtn: 'হোমে ফিরে যান',
    homeBtn: 'হোম',
    newTableBtn: 'নতুন টেবিল',
    newTableTeaTitle: 'নতুন টেবিলে কোন চা নেবে?',
    newTableTeaDesc: 'একটা চা ও চাইলে টা সিলেক্ট করে বসে যাও।',
    phoneWarn: 'প্রাইভেসির জন্য ফোন নম্বর শেয়ার করা যাবে না।',
    linkWarn: 'প্রাইভেসির জন্য কোনো লিংক বা সোশ্যাল মিডিয়া শেয়ার করা যাবে না।',
    sysJoin: (tea, snack) =>
      snack ? `তুমি ${tea} ও ${snack} নিয়ে আড্ডায় বসলে ☕` : `তুমি ${tea} নিয়ে আড্ডায় বসলে ☕`,
    sysRefill: (tea, snack) =>
      snack
        ? `আরেক কাপ ${tea} রিফিল করলে, সাথে ${snack} ☕`
        : `আরেক কাপ ${tea} রিফিল করলে ☕`,
    sysSnack: (snack) => `সাথে ${snack} অর্ডার করলে`,
    sysOtherJoin: (seat, tea, snack) =>
      snack
        ? `অতিথি ${seat} ${tea} ও ${snack} নিয়ে আড্ডায় বসলেন`
        : `অতিথি ${seat} ${tea} নিয়ে আড্ডায় বসলেন`,
    sysOtherRefill: (seat, tea, snack) =>
      snack
        ? `অতিথি ${seat} আরেক কাপ ${tea} রিফিল করলেন, সাথে ${snack} ☕`
        : `অতিথি ${seat} আরেক কাপ ${tea} রিফিল করলেন ☕`,
    sysOtherSnack: (seat, snack) => `অতিথি ${seat} সাথে ${snack} নিলেন`,
    sysOtherLeave: (seat) => `অতিথি ${seat} আপাতত বিদায় নিলেন`,
    notifTea: '☕ তোমার চা শেষ! রিফিল করো।',
    notifMsg: 'নতুন মেসেজ এসেছে।',
    tabMsg: (n) => `${n} নতুন মেসেজ`,
    tabTea: '☕ চা শেষ!',
    seenBy: (list) => `দেখেছেন: ${list}`,
    notSeenYet: 'এখনো কেউ দেখেনি',
    plusHint: 'এখানে আড্ডার টপিক, পোল\nআর চা-টা পাবেন!'
  },
  en: {
    noLogin: 'No login or profile needed.',
    online: (n) => `${n} online`,
    joinBtn: 'Sit, Sip',
    brandTitle: 'Cha Chokro',
    heroLine1: 'Sips of tea, stranger hearts,',
    heroLine2: 'endless hangouts.',
    heroSub1: 'Three strangers, one table, a warm cup of tea',
    heroSub2: 'unfolding stories where names don’t matter.',
    maxGuests: 'Up to 4 guests per table',
    homeFooter: 'No login · Temporary chat',
    zeroHistory: 'Zero History',
    tempChat: 'Temporary Chat',
    nextBtn: 'Next',
    backHome: 'Back to Home',
    sound: 'Sound',
    soundOn: 'On',
    soundOff: 'Off',
    notifications: 'Notifications',
    hideGuest: (s) => `Hide Guest ${s}`,
    unhideGuest: (s) => `Unhide Guest ${s}`,
    hiddenShort: 'Hidden',
    hiddenReply: 'Hidden guest message',
    disconnectedWarn: 'Disconnected, please try again.',
    maxLenWarn: 'Message must be 500 characters or fewer.',
    sessionTakenOver: 'Chat is open in another tab.',
    endChat: 'End Chat',
    theme: 'Theme',
    language: 'Language',
    themeLabels: { system: 'System', light: 'Light', dark: 'Dark' },
    empty: 'Empty',
    you: 'You',
    guest: (s) => `Guest ${s}`,
    refillShort: 'Refill',
    teaChange: 'Change tea:',
    snackPrompt: 'Something on the side?',
    noSnack: 'Nothing else, Mama',
    drawerTopic: 'Adda Topic',
    drawerPoll: 'Live Poll',
    drawerRefill: 'Refill Tea & Snack',
    drawerGames: 'Games',
    gameSnakes: 'Snakes & Ladders',
    gameLudo: 'Classic Ludo',
    gameJoin: 'Join Game',
    gameWaiting: 'In Lobby',
    drawerSnackOnly: 'Tea & Snack',
    snackOnlyTitle: 'Want a snack?',
    teaStillHotNote: 'You can refill tea once your cup is empty.',
    refillTitle: 'Another cup of tea?',
    confirmRefill: 'Order Now',
    connecting: 'Connecting to server...',
    waiting: "You're the first one here. 3 seats are still free ☕",
    reply: 'Reply',
    copyBtn: 'Copy',
    copiedToast: 'Message copied',
    editBtn: 'Edit',
    editingLabel: 'Editing message',
    editedLabel: 'Edited',
    unsendBtn: 'Unsend',
    unsentReply: 'Message unsent',
    typing: (list) => `${list} typing...`,
    unstable: (list) => `${list} has unstable network...`,
    greetings: ['Hi everyone! What is the topic?', 'Assalamu Alaikum! Just joined'],
    placeholder: 'Type a message...',
    moreActionsTitle: 'More options',
    pickReaction: 'Pick a reaction',
    pollLabel: 'Live Poll',
    votesCount: (n) => `${n} vote${n === 1 ? '' : 's'}`,
    nextModalTitle: 'Switch table?',
    nextModalDesc: 'You will leave this chat and join a new group of guests.',
    stayBtn: 'Stay',
    confirmNextBtn: 'Yes, Next',
    exitModalTitleHome: 'Go back to home?',
    exitModalTitleEnd: 'End this chat?',
    exitModalDesc: 'If you leave now, the current table conversation will be cleared.',
    confirmExitBtn: 'Yes',
    receiptSubtitle: 'Adda Receipt',
    receiptTime: 'Time spent',
    receiptMin: (n) => `${n} min`,
    receiptTea: 'Tea taken',
    receiptCups: (n) => `${n} cup${n === 1 ? '' : 's'}`,
    receiptSnack: 'Snacks',
    receiptOnlyTea: 'Just tea',
    receiptGuests: 'Strangers met',
    receiptPeople: (n) => `${n}`,
    receiptTotalBill: 'Total Bill',
    receiptZeroTaka: '0 BDT',
    receiptQuote: 'Some hangouts are priceless.',
    receiptSaveBtn: 'Keep it as a memento',
    receiptGoHomeBtn: 'Back to Home',
    homeBtn: 'Home',
    newTableBtn: 'New Table',
    newTableTeaTitle: 'Which tea for the new table?',
    newTableTeaDesc: 'Select a tea and optional snack to join.',
    phoneWarn: 'Phone numbers cannot be shared for privacy.',
    linkWarn: 'Links or social media cannot be shared for privacy.',
    sysJoin: (tea, snack) =>
      snack ? `You pulled up a chair with ${tea} & ${snack} ☕` : `You pulled up a chair with ${tea} ☕`,
    sysRefill: (tea, snack) =>
      snack
        ? `You refilled ${tea} with ${snack} on the side ☕`
        : `You refilled another cup of ${tea} ☕`,
    sysSnack: (snack) => `You added ${snack} on the side`,
    sysOtherJoin: (seat, tea, snack) =>
      snack
        ? `Guest ${seat} joined the adda with ${tea} & ${snack}`
        : `Guest ${seat} joined the adda with ${tea}`,
    sysOtherRefill: (seat, tea, snack) =>
      snack
        ? `Guest ${seat} refilled ${tea} with ${snack} on the side ☕`
        : `Guest ${seat} refilled another cup of ${tea} ☕`,
    sysOtherSnack: (seat, snack) => `Guest ${seat} ordered ${snack} on the side`,
    sysOtherLeave: (seat) => `Guest ${seat} stepped away from the table`,
    notifTea: '☕ Your tea is finished! Refill now.',
    notifMsg: 'New message received.',
    tabMsg: (n) => `${n} new message`,
    tabTea: '☕ Tea finished!',
    seenBy: (list) => `Seen by: ${list}`,
    notSeenYet: 'Not seen yet',
    plusHint: 'Find topics, polls &\ntea-snacks here!'
  }
};

const SEAT_COLORS = {
  system: {
    me: { text: 'text-[#e5a663]', border: 'border-[#d98b3c]/70', dot: 'bg-[#e5a663]' },
    guests: [
      { text: 'text-[#6ea88c]', border: 'border-[#6ea88c]/60', dot: 'bg-[#6ea88c]' },
      { text: 'text-[#7a9ec2]', border: 'border-[#7a9ec2]/65', dot: 'bg-[#7a9ec2]' },
      { text: 'text-[#cf7d72]', border: 'border-[#cf7d72]/65', dot: 'bg-[#cf7d72]' }
    ]
  },
  dark: {
    me: { text: 'text-[#e5a663]', border: 'border-[#d98b3c]/70', dot: 'bg-[#e5a663]' },
    guests: [
      { text: 'text-[#6ea88c]', border: 'border-[#6ea88c]/60', dot: 'bg-[#6ea88c]' },
      { text: 'text-[#7a9ec2]', border: 'border-[#7a9ec2]/65', dot: 'bg-[#7a9ec2]' },
      { text: 'text-[#cf7d72]', border: 'border-[#cf7d72]/65', dot: 'bg-[#cf7d72]' }
    ]
  },
  light: {
    me: { text: 'text-[#b86b24]', border: 'border-[#d98b3c]/80', dot: 'bg-[#d98b3c]' },
    guests: [
      { text: 'text-[#3d7a5e]', border: 'border-[#3d7a5e]/70', dot: 'bg-[#3d7a5e]' },
      { text: 'text-[#3f6991]', border: 'border-[#3f6991]/70', dot: 'bg-[#3f6991]' },
      { text: 'text-[#a34f44]', border: 'border-[#a34f44]/70', dot: 'bg-[#a34f44]' }
    ]
  }
};

const getSeatColor = (theme, seatNum, mySeat) => {
  const palette = SEAT_COLORS[theme] || SEAT_COLORS.system;
  if (mySeat && seatNum === mySeat) return palette.me;

  const otherSeats = [1, 2, 3, 4].filter((s) => s !== mySeat);
  const idx = otherSeats.indexOf(seatNum);
  if (idx >= 0 && palette.guests[idx]) {
    return palette.guests[idx];
  }
  return palette.guests[(seatNum - 1) % palette.guests.length];
};

const THEMES = {
  system: {
    pageBg: 'bg-[#0e0a08] text-[#f3ebe1]',
    cardBg: 'bg-[#1a1410] border-[#d98b3c]/20',
    shellBg: 'bg-[#110d0a]',
    headerBg: 'bg-[#1a1410] border-white/[0.08]',
    stripBg: 'bg-[#1f1712] border-[#d98b3c]/18',
    bubbleMe: 'bg-[#332419] text-[#f3ebe1] border border-[#d98b3c]/20',
    bubbleOther: 'bg-[#221b15] text-[#f3ebe1] border border-white/[0.07]',
    replyPill: 'bg-black/25 text-[#c8b9ab]',
    footerBg: 'bg-[#1a1410] border-white/[0.08]',
    inputBg: 'bg-[#282019]',
    menuBg: 'bg-[#1c1612]/95 border-[#d98b3c]/25 text-[#f3ebe1]',
    muted: 'text-[#a39284]',
    sysChip: 'bg-[#1d1712] text-[#a39284] border border-white/[0.05]',
    modalBg: 'bg-[#19130f] text-[#f3ebe1] border border-white/[0.08]',
    optionActive: 'bg-[#2a1f16] text-[#e5a663] border border-[#d98b3c]/70',
    accentText: 'text-[#d98b3c]',
    hintBox: 'bg-[#2a1f16] text-[#e5a663] border-[#d98b3c]/65',
    hintArrow: 'bg-[#2a1f16] border-[#d98b3c]/65'
  },
  light: {
    pageBg: 'bg-[#e3dcd1] text-[#1f1914]',
    cardBg: 'bg-[#ffffff] border-[#1f1914]/12',
    shellBg: 'bg-[#f8f5f0]',
    headerBg: 'bg-[#ffffff] border-[#1f1914]/10',
    stripBg: 'bg-[#eae2d6] border-[#1f1914]/12',
    bubbleMe: 'bg-[#f1d9bc] text-[#231911] border border-[#d98b3c]/35',
    bubbleOther: 'bg-[#ffffff] text-[#1f1914] border border-[#1f1914]/10 shadow-xs',
    replyPill: 'bg-black/[0.06] text-[#5e5043]',
    footerBg: 'bg-[#ffffff] border-[#1f1914]/10',
    inputBg: 'bg-[#dcd3c5] text-[#1f1914]',
    menuBg: 'bg-[#ffffff]/95 border-[#1f1914]/12 text-[#1f1914]',
    muted: 'text-[#6a5c4f]',
    sysChip: 'bg-[#e8e0d4] text-[#55473b] border border-[#1f1914]/8',
    modalBg: 'bg-[#ffffff] text-[#1f1914] border border-[#1f1914]/12',
    optionActive: 'bg-[#f5e3cc] text-[#9a5315] border border-[#d98b3c]/80',
    accentText: 'text-[#b86b24]',
    hintBox: 'bg-[#f7ead9] text-[#8f4c12] border-[#d98b3c]/75 shadow-md',
    hintArrow: 'bg-[#f7ead9] border-[#d98b3c]/75'
  },
  dark: {
    pageBg: 'bg-[#060608] text-[#f4f1ed]',
    cardBg: 'bg-[#121217] border-[#d98b3c]/18',
    shellBg: 'bg-[#09090c]',
    headerBg: 'bg-[#121217] border-white/[0.08]',
    stripBg: 'bg-[#17171f] border-white/[0.09]',
    bubbleMe: 'bg-gradient-to-br from-[#2f2217] to-[#241a12] text-[#f5efe8] border border-[#d98b3c]/22',
    bubbleOther: 'bg-[#181820] text-[#ece8e3] border border-white/[0.07]',
    replyPill: 'bg-white/[0.06] text-[#b4b4bd]',
    footerBg: 'bg-[#121217] border-white/[0.08]',
    inputBg: 'bg-[#21212b]',
    menuBg: 'bg-[#14141a]/95 border-[#d98b3c]/22 text-[#f4f1ed]',
    muted: 'text-[#9494a0]',
    sysChip: 'bg-[#15151c] text-[#9b9ba6] border border-white/[0.06]',
    modalBg: 'bg-[#121218] text-[#f4f1ed] border border-white/[0.08]',
    optionActive: 'bg-[#261c14] text-[#e5a663] border border-[#d98b3c]/65',
    accentText: 'text-[#d98b3c]',
    hintBox: 'bg-[#1e1712] text-[#e5a663] border-[#d98b3c]/55',
    hintArrow: 'bg-[#1e1712] border-[#d98b3c]/55'
  }
};

// হালকা বিল্ট-ইন সাউন্ড ইফেক্ট
const playSoftTone = (type = 'msg') => {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (type === 'tea') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(660, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.14);
      gain.gain.setValueAtTime(0.06, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
      osc.start();
      osc.stop(ctx.currentTime + 0.35);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(680, ctx.currentTime + 0.08);
      gain.gain.setValueAtTime(0.035, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.16);
      osc.start();
      osc.stop(ctx.currentTime + 0.16);
    }
  } catch (e) {}
};

const normalizeBengaliDigits = (str = '') => {
  const bnDigits = '০১২৩৪৫৬৭৮৯';
  return str.replace(/[০-৯]/g, (d) => bnDigits.indexOf(d).toString());
};

const toBengaliDigits = (val) =>
  String(val).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[d]);

// সংখ্যা-শব্দ থেকে ডিজিট ম্যাপ (ইংরেজি + বাংলিশ + বাংলা)
const WORD_TO_DIGIT = {
  // 0
  zero: '0', jiro: '0', jero: '0', zeroo: '0', shunno: '0', shunnoo: '0', sunno: '0', oh: '0',
  'জিরো': '0', 'শূন্য': '0', 'শুন্য': '0',
  // 1
  one: '1', oan: '1', wan: '1', on: '1', ek: '1',
  'ওয়ান': '1', 'এক': '1',
  // 2
  two: '2', tu: '2', too: '2', dui: '2',
  'টু': '2', 'দুই': '2',
  // 3
  three: '3', thri: '3', tri: '3', tree: '3', tin: '3',
  'থ্রি': '3', 'তিন': '3',
  // 4
  four: '4', for: '4', fo: '4', char: '4',
  'ফোর': '4', 'চার': '4',
  // 5
  five: '5', faib: '5', faiv: '5', fibe: '5', pach: '5', paach: '5',
  'ফাইভ': '5', 'পাঁচ': '5',
  // 6
  six: '6', siks: '6', ciks: '6', choy: '6', choi: '6',
  'সিক্স': '6', 'ছয়': '6',
  // 7
  seven: '7', seben: '7', saven: '7', sebn: '7', saat: '7', sat: '7',
  'সেভেন': '7', 'সাত': '7',
  // 8
  eight: '8', eit: '8', aight: '8', ate: '8', aat: '8', at: '8',
  'এইট': '8', 'আট': '8',
  // 9
  nine: '9', nain: '9', nai: '9', noy: '9', noi: '9',
  'নাইন': '9', 'নাই': '9', 'নয়': '9'
};

const MULTIPLIER_WORDS = {
  double: 2, dabol: 2, dabl: 2, dubol: 2, 'ডাবল': 2,
  triple: 3, tripol: 3, tripl: 3, 'ট্রিপল': 3
};

const ROMAN_DIGIT_TOKENS = new Set([
  '0', 'i', 'ii', 'iii', 'iiii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x', 'xi'
]);

const containsRestrictedContact = (rawText = '', lang = 'bn') => {
  const normalized = normalizeBengaliDigits(rawText.toLowerCase());
  const strippedAll = normalized.replace(/[\s\-._()[\],/:;+]+/g, '');

  // ১. বাংলাদেশি মোবাইল (+880, 880, 01..., অথবা শুরুর 0 ছাড়া 1797942433)
  const bdMobileRegex = /(?:880?|00880?)?1[3-9]\d{8}/;
  if (bdMobileRegex.test(strippedAll)) {
    return UI_TEXT[lang].phoneWarn;
  }

  // ২. ল্যান্ডলাইন (02-xxxxxxx, 031-xxxxxx ইত্যাদি) অথবা যেকোনো ৮ বা তার বেশি লাগাতার ডিজিট
  const landlineOrLongDigits = /(?:0[2-9]\d{6,9}|\d{9,})/;
  if (landlineOrLongDigits.test(strippedAll)) {
    return UI_TEXT[lang].phoneWarn;
  }

  // ৩. ওয়ার্ড / বাংলিশ / বাংলা শব্দে লেখা নম্বর চেক (সাধারণ বাক্য আটকাবে না)
  const tokens = normalized
    .replace(/[.,!?'"()\-_/]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  let maxDigitCluster = 0;
  let currentCluster = 0;
  let gapWords = 0;
  let pendingMultiplier = 1;

  let romanRun = 0;
  let maxRomanRun = 0;

  for (const token of tokens) {
    // রোমান সংখ্যা ট্র্যাকিং (যেমন: 0 i vii ix vii xi...)
    if (ROMAN_DIGIT_TOKENS.has(token)) {
      romanRun += 1;
      if (romanRun > maxRomanRun) maxRomanRun = romanRun;
    } else {
      romanRun = 0;
    }

    // double / triple / ডাবল চেক
    if (MULTIPLIER_WORDS[token]) {
      pendingMultiplier = MULTIPLIER_WORDS[token];
      continue;
    }

    // সিঙ্গেল ডিজিট (0-9) বা শব্দ-সংখ্যা চেক
    const isSingleDigit = /^[0-9]$/.test(token);
    const isNumberWord = Boolean(WORD_TO_DIGIT[token]);

    if (isSingleDigit || isNumberWord) {
      currentCluster += pendingMultiplier;
      pendingMultiplier = 1;
      gapWords = 0;
      if (currentCluster > maxDigitCluster) maxDigitCluster = currentCluster;
    } else {
      pendingMultiplier = 1;
      gapWords += 1;
      // মাঝখানে ২টার বেশি সাধারণ শব্দ এলে নতুন করে গুনবে
      if (gapWords > 2) {
        currentCluster = 0;
      }
    }
  }

  // পরপর/কাছাকাছি ৭টি বা তার বেশি সংখ্যা-শব্দ অথবা ৬টি রোমান টোকেন থাকলে ব্লক
  if (maxDigitCluster >= 7 || maxRomanRun >= 6) {
    return UI_TEXT[lang].phoneWarn;
  }

  // ৪. লিংক ও সোশ্যাল মিডিয়া চেক (আগের মতোই)
  const linkRegex = /(https?:\/\/|www\.|fb\s*\.\s*com|facebook\s*\.\s*com|instagram\s*\.\s*com|instagr\s*\.\s*am|wa\s*\.\s*me|t\s*\.\s*me|linkedin\s*\.\s*com|youtu\s*\.\s*be|youtube\s*\.\s*com|tiktok\s*\.\s*com|twitter\s*\.\s*com|x\s*\.\s*com|\.\s*(?:com|net|org|me|io|bd|xyz|info)\b)/i;
  if (linkRegex.test(normalized)) {
    return UI_TEXT[lang].linkWarn;
  }

  return null;
};

const showSingleNotification = (title, body, tag) => {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  try {
    const n = new Notification(title, {
      body,
      tag,
      renotify: false,
      silent: true
    });
    n.onclick = () => {
      window.focus();
      n.close();
    };
  } catch (e) {}
};

// আইকনসমূহ
const SunIcon = ({ className = 'h-4 w-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className={className}>
    <circle cx="12" cy="12" r="4" fill="currentColor" stroke="none" />
    <line x1="12" y1="2.5" x2="12" y2="5.5" />
    <line x1="12" y1="18.5" x2="12" y2="21.5" />
    <line x1="2.5" y1="12" x2="5.5" y2="12" />
    <line x1="18.5" y1="12" x2="21.5" y2="12" />
    <line x1="5.3" y1="5.3" x2="7.4" y2="7.4" />
    <line x1="16.6" y1="16.6" x2="18.7" y2="18.7" />
    <line x1="18.7" y1="5.3" x2="16.6" y2="7.4" />
    <line x1="7.4" y1="16.6" x2="5.3" y2="18.7" />
  </svg>
);

const TeaCupEmblem = ({ className = 'h-10 w-10' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <line x1="7" y1="3" x2="7" y2="5.5" />
    <line x1="11" y1="2" x2="11" y2="5.5" />
    <line x1="15" y1="3" x2="15" y2="5.5" />
    <path d="M5 9h12v6.5a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5V9Z" />
    <path d="M17 10.5h1.5a2.8 2.8 0 0 1 0 5.6H17" />
  </svg>
);

const UsersIcon = ({ className = 'h-4 w-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="3.5" />
    <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
    <path d="M16 3.13a3.5 3.5 0 0 1 0 6.74" />
  </svg>
);

const MiniCupIcon = ({ className = 'h-4 w-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M17 8h1a4 4 0 1 1 0 8h-1" />
    <path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z" />
    <line x1="6" y1="2" x2="6" y2="4" />
    <line x1="10" y1="2" x2="10" y2="4" />
    <line x1="14" y1="2" x2="14" y2="4" />
  </svg>
);

const PollIcon = ({ className = 'h-4 w-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <line x1="18" y1="20" x2="18" y2="10" />
    <line x1="12" y1="20" x2="12" y2="4" />
    <line x1="6" y1="20" x2="6" y2="14" />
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

const CopyIcon = ({ className = 'h-3.5 w-3.5' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
  </svg>
);
const EditIcon = ({ className = 'h-4 w-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M12 20h9" />
    <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
  </svg>
);

const TrashIcon = ({ className = 'h-4 w-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <polyline points="3 6 5 6 21 6" />
    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
    <path d="M10 11v6" />
    <path d="M14 11v6" />
    <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
  </svg>
);

const SendIcon = ({ className = 'h-4 w-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="m22 2-7 20-4-9-9-4Z" />
    <path d="M22 2 11 13" />
  </svg>
);

const PlusIcon = ({ className = 'h-4 w-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M12 5v14M5 12h14" />
  </svg>
);

const CloseIcon = ({ className = 'h-3.5 w-3.5' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M18 6 6 18M6 6l12 12" />
  </svg>
);
const DoubleCheckIcon = ({ className = 'h-3.5 w-3.5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.1"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <path d="M18 6 7 17l-5-5" />
    <path d="m22 10-7.5 7.5L13 16" />
  </svg>
);


const DotsIcon = ({ className = 'h-4 w-4' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
    <circle cx="12" cy="5" r="2" />
    <circle cx="12" cy="12" r="2" />
    <circle cx="12" cy="19" r="2" />
  </svg>
);

const HomeIcon = ({ className = 'h-3.5 w-3.5' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
    <polyline points="9 22 9 12 15 12 15 22" />
  </svg>
);

const LeaveIcon = ({ className = 'h-3.5 w-3.5' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
    <polyline points="16 17 21 12 16 7" />
    <line x1="21" y1="12" x2="9" y2="12" />
  </svg>
);

const PaletteIcon = ({ className = 'h-3.5 w-3.5' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 3a9 9 0 0 0 0 18V3z" fill="currentColor" opacity="0.3" />
  </svg>
);

const GlobeIcon = ({ className = 'h-3.5 w-3.5' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <circle cx="12" cy="12" r="9" />
    <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
  </svg>
);

const SoundIcon = ({ muted = false, className = 'h-3.5 w-3.5' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
    {muted ? (
      <>
        <line x1="23" y1="9" x2="17" y2="15" />
        <line x1="17" y1="9" x2="23" y2="15" />
      </>
    ) : (
      <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
    )}
  </svg>
);
const DownloadIcon = ({ className = 'h-4 w-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="7 10 12 15 17 10" />
    <line x1="12" y1="15" x2="12" y2="3" />
  </svg>
);
const createInitialStats = (tea, snack, startedAt = 0) => ({
  startedAt,
  cups: 1,
  teas: { [tea]: 1 },
  snacks: snack ? { [snack]: 1 } : {},
  seenSeats: []
});

export default function ChaChokroPage() {
  const socketRef = useRef(null);
  const chatEndRef = useRef(null);
  const textareaRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const isTypingRef = useRef(false);
  const warningTimeoutRef = useRef(null);
  const longPressTimerRef = useRef(null);
  const teaTimerRef = useRef(null);
  const plusHintTimerRef = useRef(null);
  const clickTimerRef = useRef(null);
  const awayTimerRef = useRef(null);
  const isMutedRef = useRef(false);
  const notifEnabledRef = useRef(false);
  const langRef = useRef('bn');
  const currentTableIdRef = useRef(null);
  const isKeyboardOpenRef = useRef(false);

  // Swipe-to-Reply স্টেট
  const touchStartXRef = useRef(0);
  const touchStartYRef = useRef(0);
  const [swipingMsgId, setSwipingMsgId] = useState(null);
  const [swipeOffset, setSwipeOffset] = useState(0);

  const [hasJoined, setHasJoined] = useState(false);
  const [isCheckingSession, setIsCheckingSession] = useState(true);
  const [selectedTea, setSelectedTea] = useState('দুধ চা');
  const [selectedSnack, setSelectedSnack] = useState(null); // null = আর কিছু না মামা

  // রিফিল ড্রয়ারের অস্থায়ী সিলেকশন
  const [refillTea, setRefillTea] = useState('দুধ চা');
  const [refillSnack, setRefillSnack] = useState(null);

  const [connected, setConnected] = useState(false);
  const [onlineCount, setOnlineCount] = useState(1);
  const [me, setMe] = useState(null);
  const [members, setMembers] = useState([]);
  const [messages, setMessages] = useState([]);
  const [typingSeats, setTypingSeats] = useState([]);
  const [unstableSeats, setUnstableSeats] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [inputText, setInputText] = useState('');
  const [replyTo, setReplyTo] = useState(null);
  const [editingMsg, setEditingMsg] = useState(null);
  const [showMentionMenu, setShowMentionMenu] = useState(false);
  const [lastMentionBy, setLastMentionBy] = useState(null);
  const [activeMsgMenu, setActiveMsgMenu] = useState(null);
  const [emojiPickerMsgId, setEmojiPickerMsgId] = useState(null);
  const [hiddenGuestIds, setHiddenGuestIds] = useState([]);
  const [seatMenuFor, setSeatMenuFor] = useState(null);
  const [expandedSeenMsgId, setExpandedSeenMsgId] = useState(null);
  const [expandedReactionKey, setExpandedReactionKey] = useState(null);
  const [isPageVisible, setIsPageVisible] = useState(true);

  // মেনু ও ড্রয়ার স্টেট
  const [showActionDrawer, setShowActionDrawer] = useState(false);
  const [drawerView, setDrawerView] = useState('menu'); // 'menu' | 'refill'
  const [showNextModal, setShowNextModal] = useState(false);
  const [showEndChatModal, setShowEndChatModal] = useState(false);
  const [exitIntent, setExitIntent] = useState(null); // null | 'home' | 'end'
  const [showNewTableTeaModal, setShowNewTableTeaModal] = useState(false);
  const [showHeaderMenu, setShowHeaderMenu] = useState(false);
  const [showHomeThemeMenu, setShowHomeThemeMenu] = useState(false);
  const [showThemeSubmenu, setShowThemeSubmenu] = useState(false);
  const [showLangSubmenu, setShowLangSubmenu] = useState(false);
  const [showPlusHint, setShowPlusHint] = useState(false);
  const [activeGame, setActiveGame] = useState(null);
  const [showGameOverlay, setShowGameOverlay] = useState(false);
  const [gameUnreadCount, setGameUnreadCount] = useState(0);
  const [gameToast, setGameToast] = useState('');
  const gameToastTimerRef = useRef(null);

  const [theme, setTheme] = useState('system');
  const [lang, setLang] = useState('bn');
  const [isMuted, setIsMuted] = useState(false);
  const [notifEnabled, setNotifEnabled] = useState(false);
  const [teaFinished, setTeaFinished] = useState(false);
  const [teaProgress, setTeaProgress] = useState(100);
  const [hasSentFirstMsg, setHasSentFirstMsg] = useState(false);
  const [filterWarning, setFilterWarning] = useState('');
  const [copyToast, setCopyToast] = useState('');
  const copyToastTimerRef = useRef(null);
  const [sessionStats, setSessionStats] = useState(() => createInitialStats('দুধ চা', null));
  const [receiptDurationMin, setReceiptDurationMin] = useState(1);

  const t = THEMES[theme] || THEMES.system;
  const copy = UI_TEXT[lang] || UI_TEXT.bn;
  const fmtNum = (n) => (lang === 'bn' ? toBengaliDigits(n) : String(n));

  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);

  useEffect(() => {
    notifEnabledRef.current = notifEnabled;
  }, [notifEnabled]);

  useEffect(() => {
    langRef.current = lang;
  }, [lang]);
  useEffect(() => {
    if (typeof window === 'undefined' || !window.visualViewport) return;
    const handleViewportResize = () => {
      const diff = window.innerHeight - window.visualViewport.height;
      isKeyboardOpenRef.current = diff > 140;
    };
    window.visualViewport.addEventListener('resize', handleViewportResize);
    handleViewportResize();
    return () => window.visualViewport.removeEventListener('resize', handleViewportResize);
  }, []);
  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem(THEME_KEY);
      if (savedTheme && THEMES[savedTheme]) setTheme(savedTheme);

      const savedMute = localStorage.getItem(MUTE_KEY);
      if (savedMute === 'true') setIsMuted(true);

      const savedNotif = localStorage.getItem(NOTIF_KEY);
      if (savedNotif === 'true' && typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
        setNotifEnabled(true);
      }

      const savedLang = localStorage.getItem(LANG_KEY);
      if (savedLang === 'bn' || savedLang === 'en') setLang(savedLang);
    } catch (e) {}
  }, []);

  const changeTheme = (newTheme) => {
    setTheme(newTheme);
    try {
      localStorage.setItem(THEME_KEY, newTheme);
    } catch (e) {}
  };

  const changeLang = (newLang) => {
    setLang(newLang);
    try {
      localStorage.setItem(LANG_KEY, newLang);
    } catch (e) {}
  };

  const toggleMute = () => {
    setIsMuted((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(MUTE_KEY, String(next));
      } catch (e) {}
      return next;
    });
  };

  const toggleNotif = async () => {
    if (notifEnabled) {
      setNotifEnabled(false);
      try {
        localStorage.setItem(NOTIF_KEY, 'false');
      } catch (e) {}
      return;
    }

    if (typeof window === 'undefined' || !('Notification' in window)) return;
    let perm = Notification.permission;
    if (perm === 'default') {
      try {
        perm = await Notification.requestPermission();
      } catch (e) {}
    }
    const granted = perm === 'granted';
    setNotifEnabled(granted);
    try {
      localStorage.setItem(NOTIF_KEY, String(granted));
    } catch (e) {}
  };

 const touchSessionActivity = () => {
    try {
      localStorage.setItem(LAST_ACTIVE_KEY, String(Date.now()));
    } catch (e) {}
  };

  const isSessionExpired = () => {
    try {
      const last = Number(localStorage.getItem(LAST_ACTIVE_KEY) || 0);
      if (!last) return false;
      return Date.now() - last > SESSION_TTL_MS;
    } catch (e) {
      return false;
    }
  };

  const saveSession = (data) => {
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify(data));
      touchSessionActivity();
    } catch (e) {}
  };

  const getSavedSession = () => {
    try {
      if (isSessionExpired()) {
        clearSession();
        return null;
      }
      const raw = localStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  };

  const saveTeaState = (state) => {
    try {
      localStorage.setItem(TEA_STATE_KEY, JSON.stringify(state));
    } catch (e) {}
  };

  const getSavedTeaState = () => {
    try {
      const raw = localStorage.getItem(TEA_STATE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  };

  const saveStats = (stats) => {
    try {
      localStorage.setItem(STATS_KEY, JSON.stringify(stats));
    } catch (e) {}
  };

  const getSavedStats = () => {
    try {
      const raw = localStorage.getItem(STATS_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  };

  const trackSeenMembers = (memberList, mySeat) => {
    if (!mySeat) return;
    setSessionStats((prev) => {
      const existing = prev.seenSeats || [];
      const nextSet = new Set(existing);
      let changed = false;
      memberList.forEach((m) => {
        if (m.seat !== mySeat && !nextSet.has(m.seat)) {
          nextSet.add(m.seat);
          changed = true;
        }
      });
      if (!changed) return prev;
      const updated = { ...prev, seenSeats: Array.from(nextSet) };
      saveStats(updated);
      return updated;
    });
  };

  const startTeaTimer = (remainingMs = TEA_DURATION_MS) => {
    if (teaTimerRef.current) clearTimeout(teaTimerRef.current);
    teaTimerRef.current = setTimeout(() => {
      setTeaFinished(true);
      setTeaProgress(0);
      saveTeaState({ finished: true, startedAt: Date.now() - TEA_DURATION_MS });
      if (!isMutedRef.current) playSoftTone('tea');
      if (notifEnabledRef.current && typeof document !== 'undefined' && document.hidden) {
        showSingleNotification('চা চক্র', UI_TEXT[langRef.current].notifTea, 'chachokro-tea');
      }
    }, Math.max(0, remainingMs));
  };

  useEffect(() => {
    if (!hasJoined || teaFinished) {
      if (teaFinished) setTeaProgress(0);
      return;
    }
    const interval = setInterval(() => {
      const savedTea = getSavedTeaState();
      if (savedTea && savedTea.startedAt && !savedTea.finished) {
        const elapsed = Date.now() - savedTea.startedAt;
        const pct = Math.max(0, Math.min(100, ((TEA_DURATION_MS - elapsed) / TEA_DURATION_MS) * 100));
        setTeaProgress(pct);
      }
    }, 3000);
    return () => clearInterval(interval);
  }, [hasJoined, teaFinished]);

  const clearSession = () => {
    if (teaTimerRef.current) clearTimeout(teaTimerRef.current);
    try {
      localStorage.removeItem(SESSION_KEY);
      localStorage.removeItem(MESSAGES_KEY);
      localStorage.removeItem(TEA_STATE_KEY);
      localStorage.removeItem(STATS_KEY);
      localStorage.removeItem(LAST_ACTIVE_KEY);
    } catch (e) {}
  };

  const hidePlusHint = () => {
    if (plusHintTimerRef.current) {
      clearTimeout(plusHintTimerRef.current);
      plusHintTimerRef.current = null;
    }
    setShowPlusHint(false);
  };

  const triggerPlusHint = () => {
    if (plusHintTimerRef.current) clearTimeout(plusHintTimerRef.current);
    setShowPlusHint(true);
    plusHintTimerRef.current = setTimeout(() => {
      setShowPlusHint(false);
      plusHintTimerRef.current = null;
    }, 2900);
  };

  const showWarning = (msg) => {
    setFilterWarning(msg);
    if (warningTimeoutRef.current) clearTimeout(warningTimeoutRef.current);
    warningTimeoutRef.current = setTimeout(() => {
      setFilterWarning('');
    }, 3500);
  };

  useEffect(() => {
    const socket = io(SOCKET_URL, {
      auth: { clientId: getOrCreateClientId() }
    });
    socketRef.current = socket;

    const saved = getSavedSession();
    if (saved && saved.tableId) {
      setHasJoined(true);
      setSelectedTea(saved.tea || 'দুধ চা');
      setSelectedSnack(saved.snack || null);

      const savedStats = getSavedStats();
      if (savedStats) setSessionStats(savedStats);

      const savedTea = getSavedTeaState();
      if (savedTea) {
        if (savedTea.finished) {
          setTeaFinished(true);
          setTeaProgress(0);
        } else if (savedTea.startedAt) {
          const elapsed = Date.now() - savedTea.startedAt;
          if (elapsed >= TEA_DURATION_MS) {
            setTeaFinished(true);
            setTeaProgress(0);
            saveTeaState({ finished: true, startedAt: savedTea.startedAt });
          } else {
            setTeaFinished(false);
            setTeaProgress(Math.max(0, ((TEA_DURATION_MS - elapsed) / TEA_DURATION_MS) * 100));
            startTeaTimer(TEA_DURATION_MS - elapsed);
          }
        }
      }

      try {
        const savedMsgs = localStorage.getItem(MESSAGES_KEY);
        if (savedMsgs) {
          const parsed = JSON.parse(savedMsgs);
          setMessages(parsed);
          if (parsed.some((m) => m.type === 'chat' && m.seat === saved.seat)) {
            setHasSentFirstMsg(true);
          }
        }
      } catch (e) {}
    }
    setIsCheckingSession(false);

    socket.on('connect', () => {
      setConnected(true);
      const currentSession = getSavedSession();
      if (currentSession && currentSession.tableId) {
        socket.emit('reconnect_table', {
          tableId: currentSession.tableId,
          seat: currentSession.seat,
          tea: currentSession.tea || 'দুধ চা',
          snack: currentSession.snack || null
        });
      }
    });

    socket.on('online_count', (count) => {
      setConnected(true);
      setOnlineCount(count);
    });

    socket.on('joined', ({ me, members, tableId, history }) => {
      setConnected(true);
      const prevSession = getSavedSession();
      const isDifferentTable = Boolean(prevSession?.tableId && tableId && prevSession.tableId !== tableId);
      currentTableIdRef.current = tableId || me?.tableId || null;

      setMe(me);
      setMembers(members);
      setTypingSeats([]);
      setUnstableSeats([]);
      saveSession({
        tableId: tableId || me?.tableId || null,
        seat: me?.seat,
        tea: me?.tea || 'দুধ চা',
        snack: me?.snack || null
      });
      trackSeenMembers(members, me?.seat);

      if (isDifferentTable) {
        try {
          localStorage.removeItem(MESSAGES_KEY);
        } catch (e) {}
        setMessages(Array.isArray(history) ? history : []);
        setInputText('');
        if (textareaRef.current) textareaRef.current.style.height = 'auto';
        setReplyTo(null);
        setActiveMsgMenu(null);
        setEmojiPickerMsgId(null);
        setHiddenGuestIds([]);
        setSeatMenuFor(null);
        setExpandedSeenMsgId(null);
        setExpandedReactionKey(null);
        setHasSentFirstMsg(false);
      } else if (Array.isArray(history) && history.length > 0) {
        setMessages((prev) => {
          const byId = new Map(prev.map((m) => [m.id, m]));
          const next = [...prev];
          history.forEach((item) => {
            if (byId.has(item.id)) {
              const idx = next.findIndex((m) => m.id === item.id);
              if (idx !== -1) {
                next[idx] = {
                  ...next[idx],
                  reactions: item.reactions || next[idx].reactions || {},
                  votes: item.votes || next[idx].votes,
                  seenBy: item.seenBy || next[idx].seenBy || [],
                  edited: Boolean(item.edited || next[idx].edited)
                };
              }
            } else {
              next.push(item);
            }
          });
          return next;
        });
      }

      const existingTea = getSavedTeaState();
      if (!existingTea) {
        setTeaFinished(false);
        setTeaProgress(100);
        saveTeaState({ finished: false, startedAt: Date.now() });
        startTeaTimer(TEA_DURATION_MS);
      }
    });

    socket.on('members_updated', ({ members }) => {
      setMembers(members);
      const activeSeats = members.map((m) => m.seat);
      const activeGuestIds = members.map((m) => m.guestId).filter(Boolean);
      setUnstableSeats((prev) => prev.filter((s) => activeSeats.includes(s)));
      setTypingSeats((prev) => prev.filter((s) => activeSeats.includes(s)));
      setHiddenGuestIds((prev) => prev.filter((g) => activeGuestIds.includes(g)));
      setSeatMenuFor((prev) => (prev && !activeSeats.includes(prev) ? null : prev));

      const mySession = getSavedSession();
      if (mySession?.seat) trackSeenMembers(members, mySession.seat);
    });

    socket.on('user_typing', ({ seat, isTyping }) => {
      setTypingSeats((prev) => {
        if (isTyping) {
          return prev.includes(seat) ? prev : [...prev, seat];
        }
        return prev.filter((s) => s !== seat);
      });
    });

    socket.on('network_status', ({ seat, unstable }) => {
      setUnstableSeats((prev) => {
        if (unstable) return prev.includes(seat) ? prev : [...prev, seat];
        return prev.filter((s) => s !== seat);
      });
    });

    socket.on('system_message', (sysMsg) => {
      setMessages((prev) => [...prev, { ...sysMsg, type: 'system' }]);
      if (sysMsg.action === 'refill' || sysMsg.action === 'snack') {
        const curLang = langRef.current;
        const curCopy = UI_TEXT[curLang] || UI_TEXT.bn;
        const mySession = getSavedSession();
        const isMeSys = mySession?.seat && sysMsg.seat === mySession.seat;
        const teaLabel = fmtItem(sysMsg.tea || mySession?.tea || 'দুধ চা', curLang);
        const snackLabel = fmtItem(sysMsg.snack, curLang);
        const toastMsg =
          sysMsg.action === 'refill'
            ? isMeSys
              ? curCopy.sysRefill(teaLabel, snackLabel)
              : curCopy.sysOtherRefill(sysMsg.seat, teaLabel, snackLabel)
            : isMeSys
              ? curCopy.sysSnack(snackLabel)
              : curCopy.sysOtherSnack(sysMsg.seat, snackLabel);

        setGameToast(toastMsg);
        if (gameToastTimerRef.current) clearTimeout(gameToastTimerRef.current);
        gameToastTimerRef.current = setTimeout(() => setGameToast(''), 3000);
      }if (sysMsg.action === 'refill' || sysMsg.action === 'snack') {
        const toastMsg = sysMsg.text;
        setGameToast(toastMsg);
        if (gameToastTimerRef.current) clearTimeout(gameToastTimerRef.current);
        gameToastTimerRef.current = setTimeout(() => setGameToast(''), 3000);
      }
      if (sysMsg.action === 'leave' && sysMsg.seat) {
        setUnstableSeats((prev) => prev.filter((s) => s !== sysMsg.seat));
        setTypingSeats((prev) => prev.filter((s) => s !== sysMsg.seat));
        setSeatMenuFor((prev) => (prev === sysMsg.seat ? null : prev));
      }
    });

    socket.on('receive_poll', (poll) => {
      setMessages((prev) => [...prev, { ...poll, type: 'poll', votes: poll.votes || {} }]);
      const mySession = getSavedSession();
      if (!mySession || poll.seat !== mySession.seat) {
        if (!isMutedRef.current) playSoftTone('msg');
      }
    });

    socket.on('poll_updated', ({ pollId, optionIndex, seat }) => {
      setMessages((prev) =>
        prev.map((msg) => {
          if (msg.type !== 'poll' || msg.id !== pollId) return msg;
          const nextVotes = {};
          Object.entries(msg.votes || {}).forEach(([idx, voters]) => {
            nextVotes[idx] = voters.filter((s) => s !== seat);
          });
          const key = String(optionIndex);
          const currentVoters = nextVotes[key] ? [...nextVotes[key]] : [];
          const alreadyVotedSame = (msg.votes?.[key] || []).includes(seat);
          if (!alreadyVotedSame) {
            currentVoters.push(seat);
          }
          nextVotes[key] = currentVoters;
          return { ...msg, votes: nextVotes };
        })
      );
    });

    socket.on('receive_message', (msg) => {
      setMessages((prev) => [...prev, { ...msg, type: 'chat', reactions: msg.reactions || {} }]);
      const mySession = getSavedSession();
      if (!mySession || msg.seat !== mySession.seat) {
        if (!isMutedRef.current) playSoftTone('msg');
      }
      const mySeatNow = mySession?.seat;
      const isMentioned =
        mySeatNow &&
        msg.seat !== mySeatNow &&
        (msg.text.includes(`@অতিথি ${mySeatNow}`) || msg.text.includes(`@Guest ${mySeatNow}`));

      if (typeof document !== 'undefined' && document.hidden) {
        setUnreadCount((c) => c + 1);
        if (isMentioned) setLastMentionBy(msg.seat);
        if (notifEnabledRef.current) {
          const notifBody = isMentioned
            ? langRef.current === 'bn'
              ? `অতিথি ${msg.seat} তোমাকে মেনশন করেছেন!`
              : `Guest ${msg.seat} mentioned you!`
            : UI_TEXT[langRef.current].notifMsg;
          showSingleNotification('চা চক্র', notifBody, isMentioned ? 'chachokro-mention' : 'chachokro-msg');
        }
      }
    });
    socket.on('message_edited', ({ messageId, text, edited }) => {
      setMessages((prev) =>
        prev.map((msg) => {
          if (msg.id === messageId) {
            return { ...msg, text, edited: Boolean(edited) };
          }
          if (msg.type === 'chat' && msg.replyTo && msg.replyTo.id === messageId) {
            return { ...msg, replyTo: { ...msg.replyTo, text: text.slice(0, 200) } };
          }
          return msg;
        })
      );
    });

    socket.on('message_unsent', ({ messageId }) => {
      setMessages((prev) =>
        prev
          .filter((msg) => msg.id !== messageId)
          .map((msg) => {
            if (msg.type === 'chat' && msg.replyTo && msg.replyTo.id === messageId) {
              return { ...msg, replyTo: { ...msg.replyTo, unsent: true } };
            }
            return msg;
          })
      );
      setActiveMsgMenu((cur) => (cur === messageId ? null : cur));
      setEmojiPickerMsgId((cur) => (cur === messageId ? null : cur));
      setEditingMsg((cur) => (cur && cur.id === messageId ? null : cur));
      setReplyTo((cur) => (cur && cur.id === messageId ? null : cur));
    });

    socket.on('reaction_updated', ({ messageId, emoji, seat }) => {
      setMessages((prev) =>
        prev.map((msg) => {
          if (msg.id !== messageId) return msg;
          const currentReactions = { ...(msg.reactions || {}) };
          const alreadySame = (currentReactions[emoji] || []).includes(seat);

          Object.keys(currentReactions).forEach((em) => {
            const filtered = (currentReactions[em] || []).filter((s) => s !== seat);
            if (filtered.length === 0) delete currentReactions[em];
            else currentReactions[em] = filtered;
          });

          if (!alreadySame) {
            currentReactions[emoji] = [...(currentReactions[emoji] || []), seat];
          }

          return { ...msg, reactions: currentReactions };
        })
      );
    });

    socket.on('messages_seen_update', ({ messageIds, seat }) => {
      if (!Array.isArray(messageIds) || messageIds.length === 0 || !seat) return;
      setMessages((prev) =>
        prev.map((msg) => {
          if (msg.type !== 'chat' || !messageIds.includes(msg.id) || msg.seat === seat) {
            return msg;
          }
          const prevSeen = Array.isArray(msg.seenBy) ? msg.seenBy : [];
          if (prevSeen.includes(seat)) return msg;
          return { ...msg, seenBy: [...prevSeen, seat] };
        })
      );
    });

    socket.on('game_updated', (gameState) => {
      setActiveGame(gameState);
      if (!gameState) {
        setShowGameOverlay(false);
        setGameUnreadCount(0);
      } else if (gameState.status === 'playing') {
        const mySession = getSavedSession();
        const mySeatNow = mySession?.seat;
        const isInGame =
          mySeatNow &&
          ((gameState.players || []).includes(mySeatNow) ||
            (gameState.winners || []).includes(mySeatNow));
        if (isInGame) {
          setShowGameOverlay(true);
        }
      }
    });

    socket.on('disconnect', () => {
      setConnected(false);
    });

    socket.on('session_taken_over', () => {
      currentTableIdRef.current = null;
      setHasJoined(false);
      setMe(null);
      setMembers([]);
      setMessages([]);
      setInputText('');
      setReplyTo(null);
      setActiveMsgMenu(null);
      setEmojiPickerMsgId(null);
      setHiddenGuestIds([]);
      setSeatMenuFor(null);
      showWarning(UI_TEXT[langRef.current].sessionTakenOver);
    });

    return () => {
      if (teaTimerRef.current) clearTimeout(teaTimerRef.current);
      if (clickTimerRef.current) clearTimeout(clickTimerRef.current);
      if (plusHintTimerRef.current) clearTimeout(plusHintTimerRef.current);
      if (copyToastTimerRef.current) clearTimeout(copyToastTimerRef.current);
      if (awayTimerRef.current) clearTimeout(awayTimerRef.current);
      socket.disconnect();
    };
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, typingSeats, unstableSeats]);

  useEffect(() => {
    if (!hasJoined || messages.length === 0) return;
    try {
      localStorage.setItem(MESSAGES_KEY, JSON.stringify(messages));
      touchSessionActivity();
    } catch (e) {}
  }, [messages, hasJoined]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden) {
        setIsPageVisible(false);
        if (hasJoined) touchSessionActivity();
      } else {
        setIsPageVisible(true);
        setUnreadCount(0);
        setLastMentionBy(null);
        if (hasJoined) touchSessionActivity();
      }
    };
    const handlePageHide = () => {
      if (hasJoined) touchSessionActivity();
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', handlePageHide);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handlePageHide);
    };
  }, [hasJoined]);

  useEffect(() => {
    if (!hasJoined || !connected || !me?.seat || !socketRef.current) return;
    if (awayTimerRef.current) {
      clearTimeout(awayTimerRef.current);
      awayTimerRef.current = null;
    }

    if (isPageVisible) {
      socketRef.current.emit('user_away', { away: false });
    } else {
      awayTimerRef.current = setTimeout(() => {
        socketRef.current?.emit('user_away', { away: true });
      }, 800);
    }

    return () => {
      if (awayTimerRef.current) {
        clearTimeout(awayTimerRef.current);
        awayTimerRef.current = null;
      }
    };
  }, [hasJoined, connected, me?.seat, isPageVisible]);

  useEffect(() => {
    if (!hasJoined || !connected || !me?.seat || !isPageVisible || !socketRef.current) return;
    const unseenIds = messages
      .filter((m) => m.type === 'chat' && m.seat !== me.seat && !(m.seenBy || []).includes(me.seat))
      .map((m) => m.id);
    if (unseenIds.length > 0) {
      socketRef.current.emit('mark_seen', { messageIds: unseenIds });
    }
  }, [messages, hasJoined, connected, me?.seat, isPageVisible]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (lastMentionBy && unreadCount > 0) {
      document.title =
        lang === 'bn'
          ? `অতিথি ${lastMentionBy} মেনশন করেছেন • চা চক্র`
          : `Guest ${lastMentionBy} mentioned you • Cha Chokro`;
    } else if (unreadCount > 0 && teaFinished) {
      document.title = `(${fmtNum(unreadCount)}) ${copy.tabTea} • চা চক্র`;
    } else if (unreadCount > 0) {
      document.title = `(${fmtNum(unreadCount)}) ${copy.tabMsg('')} • চা চক্র`;
    } else if (teaFinished) {
      document.title = `${copy.tabTea} • চা চক্র`;
    } else {
      document.title = 'চা চক্র | Cha Chokro';
    }
  }, [unreadCount, teaFinished, lang, copy, lastMentionBy, fmtNum]);

  // ফোনের Back বাটন প্রোটেকশন (চ্যাট রুম থেকে হুট করে অন্য সাইটে না যাওয়ার জন্য)
  useEffect(() => {
    if (typeof window === 'undefined' || !hasJoined) return;

    if (!window.history.state?.chaChat) {
      window.history.pushState({ chaChat: true }, '');
    }

    const handlePopState = () => {
      if (emojiPickerMsgId) {
        setEmojiPickerMsgId(null);
        window.history.pushState({ chaChat: true }, '');
        return;
      }
      if (showEndChatModal) {
        window.history.pushState({ chaChat: true }, '');
        return;
      }
      if (showNewTableTeaModal) {
        setShowNewTableTeaModal(false);
        window.history.pushState({ chaChat: true }, '');
        return;
      }
      if (showNextModal) {
        setShowNextModal(false);
        window.history.pushState({ chaChat: true }, '');
        return;
      }
      if (exitIntent) {
        setExitIntent(null);
        window.history.pushState({ chaChat: true }, '');
        return;
      }
      setShowActionDrawer(false);
      setShowHeaderMenu(false);
      setActiveMsgMenu(null);
      setExitIntent('end');
      window.history.pushState({ chaChat: true }, '');
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [hasJoined, emojiPickerMsgId, showEndChatModal, showNewTableTeaModal, showNextModal, exitIntent]);

  // মোবাইল Swipe-to-Reply + Long Press Reaction
  const handleTouchStart = (e, msgId) => {
    if (e.touches.length > 1) {
      if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
      setSwipingMsgId(null);
      setSwipeOffset(0);
      return;
    }

    touchStartXRef.current = e.touches[0].clientX;
    touchStartYRef.current = e.touches[0].clientY;
    setSwipingMsgId(msgId);
    setSwipeOffset(0);

    if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
    longPressTimerRef.current = setTimeout(() => {
      setActiveMsgMenu(msgId);
      setSwipingMsgId(null);
      setSwipeOffset(0);
    }, 580);
  };

  const handleTouchMove = (e, msgId, isMe) => {
    if (e.touches.length > 1) {
      if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
      setSwipingMsgId(null);
      setSwipeOffset(0);
      return;
    }

    const deltaX = e.touches[0].clientX - touchStartXRef.current;
    const deltaY = Math.abs(e.touches[0].clientY - touchStartYRef.current);

    if (Math.abs(deltaX) > 10 || deltaY > 10) {
      if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
    }

    if (swipingMsgId !== msgId) return;
    if (deltaY > 22 && Math.abs(deltaX) < 22) {
      setSwipingMsgId(null);
      setSwipeOffset(0);
      return;
    }

    // নিজের মেসেজ হলে বাম পাশে (-), অন্যের মেসেজ হলে ডান পাশে (+)
    if (isMe && deltaX < 0) {
      setSwipeOffset(Math.max(deltaX, -68));
    } else if (!isMe && deltaX > 0) {
      setSwipeOffset(Math.min(deltaX, 68));
    }
  };

  const focusInputForReply = () => {
    const el = textareaRef.current;
    if (!el) return;
    if (typeof document !== 'undefined' && document.activeElement === el) {
      el.blur();
    }
    el.focus();
  };

  const handleTouchEnd = (msg) => {
    if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
    if (swipingMsgId === msg.id && Math.abs(swipeOffset) >= 46) {
      setReplyTo(msg);
      focusInputForReply();
    }
    setSwipingMsgId(null);
    setSwipeOffset(0);
  };

  const handleMessageClick = (e, msg, isMenuOpen, isMe) => {
    e.stopPropagation();
    const isDesktop = typeof window !== 'undefined' && window.innerWidth >= 768;
    if (!isDesktop) {
      if (isMe) {
        setExpandedSeenMsgId((prev) => (prev === msg.id ? null : msg.id));
      }
      return;
    }

    if (clickTimerRef.current) {
      clearTimeout(clickTimerRef.current);
      clickTimerRef.current = null;
      setActiveMsgMenu(null);
      setReplyTo(msg);
      textareaRef.current?.focus();
    } else {
      clickTimerRef.current = setTimeout(() => {
        setActiveMsgMenu(isMenuOpen ? null : msg.id);
        clickTimerRef.current = null;
      }, 240);
    }
  };

  const handleJoinTable = () => {
    clearSession();
    const freshStats = createInitialStats(selectedTea, null, Date.now());
    setSessionStats(freshStats);
    saveStats(freshStats);

    setSelectedSnack(null);
    setHasJoined(true);
    setHasSentFirstMsg(false);
    setTeaFinished(false);
    setTeaProgress(100);
    setShowActionDrawer(false);
    setDrawerView('menu');
    triggerPlusHint();
    saveTeaState({ finished: false, startedAt: Date.now() });
    startTeaTimer(TEA_DURATION_MS);

    if (socketRef.current) {
      socketRef.current.emit('join_table', { tea: selectedTea, snack: null });
    }
  };

  const handleBackToHomeDirect = () => {
    setShowHeaderMenu(false);
    setShowThemeSubmenu(false);
    setShowLangSubmenu(false);
    setShowActionDrawer(false);
    hidePlusHint();
    if (socketRef.current) {
      socketRef.current.emit('leave_table');
    }
    clearSession();
    currentTableIdRef.current = null;

    setHasJoined(false);
    setMe(null);
    setMembers([]);
    setMessages([]);
    setInputText('');
    if (textareaRef.current) textareaRef.current.style.height = 'auto';
    setReplyTo(null);
    setActiveMsgMenu(null);
    setEmojiPickerMsgId(null);
    setHiddenGuestIds([]);
    setSeatMenuFor(null);
    setTypingSeats([]);
    setUnstableSeats([]);
    setUnreadCount(0);
    setHasSentFirstMsg(false);
    setTeaFinished(false);
    setTeaProgress(100);
    setSelectedSnack(null);
    setDrawerView('menu');
  };

  const stopTyping = () => {
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    if (isTypingRef.current && socketRef.current) {
      socketRef.current.emit('typing', { isTyping: false });
      isTypingRef.current = false;
    }
  };

  const sendMessageText = (textToSend) => {
    const trimmed = textToSend.trim();
    if (!trimmed || !socketRef.current) return;

    if (!connected || !socketRef.current.connected) {
      showWarning(copy.disconnectedWarn);
      return;
    }

    if (trimmed.length > 500) {
      showWarning(copy.maxLenWarn);
      return;
    }

    const restrictedMsg = containsRestrictedContact(textToSend, lang);
    if (restrictedMsg) {
      showWarning(restrictedMsg);
      return;
    }
    if (editingMsg) {
      const targetId = editingMsg.id;
      const originalText = editingMsg.text;
      socketRef.current.emit(
        'edit_message',
        { messageId: targetId, text: textToSend },
        (res) => {
          if (res && res.ok === false) {
            setInputText(originalText);
            showWarning(copy.disconnectedWarn);
          }
        }
      );
      stopTyping();
      setEditingMsg(null);
      setInputText('');
      setFilterWarning('');
      setShowActionDrawer(false);
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
        textareaRef.current.focus();
      }
      return;
    }

    const sendTableId = currentTableIdRef.current;
    const prevReply = replyTo;
    let settled = false;
    const fallbackTimer = setTimeout(() => {
      if (settled) return;
      settled = true;
      if (currentTableIdRef.current === sendTableId) {
        setInputText((cur) => (cur ? cur : textToSend));
        if (prevReply) setReplyTo((cur) => cur || prevReply);
        showWarning(copy.disconnectedWarn);
      }
    }, 3000);

    socketRef.current.emit(
      'send_message',
      {
        text: textToSend,
        replyTo: prevReply
          ? { id: prevReply.id, seat: prevReply.seat, guestId: prevReply.guestId || null, text: prevReply.text }
          : null
      },
      (res) => {
        if (settled) return;
        settled = true;
        clearTimeout(fallbackTimer);
        if (res && res.ok === false && currentTableIdRef.current === sendTableId) {
          setInputText((cur) => (cur ? cur : textToSend));
          if (prevReply) setReplyTo((cur) => cur || prevReply);
        }
      }
    );

    setHasSentFirstMsg(true);
    stopTyping();
    setInputText('');
    setReplyTo(null);
    setFilterWarning('');
    setShowActionDrawer(false);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.focus();
    }
  };

  const handleSend = (e) => {
    if (e) e.preventDefault();
    sendMessageText(inputText);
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
    const val = e.target.value;
    setInputText(val);if (/(?:^|\s)@$/.test(val)) {
      setShowMentionMenu(true);
    } else if (showMentionMenu && !/(?:^|\s)@[^\s]*$/.test(val)) {
      setShowMentionMenu(false);
    }

    if (filterWarning) setFilterWarning('');
    e.target.style.height = 'auto';
    e.target.style.height = `${Math.min(e.target.scrollHeight, 100)}px`;

    if (!socketRef.current) return;

    const hasText = val.trim().length > 0;
    if (hasText) {
      if (!isTypingRef.current) {
        socketRef.current.emit('typing', { isTyping: true });
        isTypingRef.current = true;
      }
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => {
        socketRef.current?.emit('typing', { isTyping: false });
        isTypingRef.current = false;
      }, 12000);
    } else {
      stopTyping();
    }
  };

  const handleIcebreaker = (kind = 'topic') => {
    if (!socketRef.current) return;
    socketRef.current.emit('send_icebreaker', { kind });
    setShowActionDrawer(false);
    setDrawerView('menu');
  };

  const handleVotePoll = (pollId, optionIndex) => {
    if (!socketRef.current) return;
    socketRef.current.emit('vote_poll', { pollId, optionIndex });
  };
  const handleInviteOrJoinGame = (gameType = 'snakes') => {
    if (!socketRef.current) return;
    socketRef.current.emit('game_invite_or_join', { gameType });
    setShowActionDrawer(false);
    setDrawerView('menu');
    setShowGameOverlay(true);
    setGameUnreadCount(0);
  };

  const handleReaction = (messageId, emoji) => {
    if (!socketRef.current) return;
    socketRef.current.emit('toggle_reaction', { messageId, emoji });
    setActiveMsgMenu(null);
    setEmojiPickerMsgId(null);
  };

  const handleCopyMessage = async (text) => {
    if (!text) return;
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopyToast(copy.copiedToast);
      if (copyToastTimerRef.current) clearTimeout(copyToastTimerRef.current);
      copyToastTimerRef.current = setTimeout(() => setCopyToast(''), 1800);
    } catch (e) {}
    setActiveMsgMenu(null);
    setEmojiPickerMsgId(null);
  };

  const handleStartEdit = (msg) => {
    setReplyTo(null);
    setEditingMsg(msg);
    setInputText(msg.text);
    setActiveMsgMenu(null);
    setEmojiPickerMsgId(null);
    setTimeout(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        textareaRef.current.style.height = 'auto';
        textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 100)}px`;
      }
    }, 30);
  };

  const handleUnsendMessage = (messageId) => {
    if (!socketRef.current) return;
    socketRef.current.emit('unsend_message', { messageId });
    setActiveMsgMenu(null);
    setEmojiPickerMsgId(null);
  };

  const toggleHideGuest = (guestId, seatNum) => {
    if (!guestId) return;
    setHiddenGuestIds((prev) => {
      const next = prev.includes(guestId) ? prev.filter((g) => g !== guestId) : [...prev, guestId];
      if (next.includes(guestId) && (replyTo?.guestId === guestId || replyTo?.seat === seatNum)) {
        setReplyTo(null);
      }
      return next;
    });
    setSeatMenuFor(null);
  };

  const openRefillDrawer = () => {
    setRefillTea(me?.tea || selectedTea || 'দুধ চা');
    setRefillSnack(null);
    setDrawerView('refill');
    setShowActionDrawer(true);
  };

 const handleTogglePlusDrawer = (e) => {
    if (e) e.stopPropagation();
    hidePlusHint();

    if (!isKeyboardOpenRef.current && document.activeElement === textareaRef.current) {
      textareaRef.current?.blur();
    }

    if (showActionDrawer) {
      setShowActionDrawer(false);
      setDrawerView('menu');
    } else {
      setRefillTea(me?.tea || selectedTea || 'দুধ চা');
      setRefillSnack(null);
      setDrawerView('menu');
      setShowActionDrawer(true);
    }
  };

  const openExitConfirm = (intent) => {
    setShowHeaderMenu(false);
    setShowThemeSubmenu(false);
    setShowLangSubmenu(false);
    setExitIntent(intent);
  };

  const confirmExitToReceipt = () => {
    setExitIntent(null);
    currentTableIdRef.current = null;
    setReceiptDurationMin(
      sessionStats.startedAt
        ? Math.max(1, Math.round((Date.now() - sessionStats.startedAt) / 60000))
        : 1
    );
    if (socketRef.current) {
      socketRef.current.emit('leave_table');
    }
    clearSession();
    setShowEndChatModal(true);
  };

  const handleDownloadReceipt = () => {
    const scale = 2;
    const width = 380;
    const snackEntries = Object.entries(sessionStats.snacks || {});
    const snackRows = snackEntries.length > 0 ? snackEntries : null;
    const extraHeight = snackRows ? (snackRows.length - 1) * 34 : 0;
    const height = 470 + extraHeight;

    const canvas = document.createElement('canvas');
    canvas.width = width * scale;
    canvas.height = height * scale;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(scale, scale);

    // থিম অনুযায়ী কালার প্যালেট
    const palette =
      theme === 'light'
        ? {
            bg: '#ffffff',
            border: 'rgba(217, 139, 60, 0.45)',
            divider: 'rgba(31, 25, 20, 0.12)',
            title: '#1f1914',
            subtitle: '#6a5c4f',
            label: '#5e5043',
            value: '#1f1914',
            accent: '#b86b24',
            link: '#6a5c4f'
          }
        : theme === 'dark'
          ? {
              bg: '#121217',
              border: 'rgba(217, 139, 60, 0.30)',
              divider: 'rgba(255, 255, 255, 0.10)',
              title: '#f4f1ed',
              subtitle: '#9494a0',
              label: '#b4b4bd',
              value: '#f4f1ed',
              accent: '#e5a663',
              link: '#9494a0'
            }
          : {
              bg: '#1a1410',
              border: 'rgba(217, 139, 60, 0.35)',
              divider: 'rgba(217, 139, 60, 0.22)',
              title: '#f3ebe1',
              subtitle: '#a39284',
              label: '#c9b8a9',
              value: '#f3ebe1',
              accent: '#e5a663',
              link: '#c9b8a9'
            };

    ctx.fillStyle = palette.bg;
    ctx.beginPath();
    ctx.roundRect(0, 0, width, height, 24);
    ctx.fill();

    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(12, 12, width - 24, height - 24, 18);
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = palette.title;
    ctx.font = 'bold 28px "Noto Sans Bengali", sans-serif';
    ctx.fillText(lang === 'bn' ? '☕ চা চক্র' : '☕ Cha Chokro', width / 2, 74);

    ctx.fillStyle = palette.subtitle;
    ctx.font = '15px "Noto Sans Bengali", sans-serif';
    ctx.fillText(copy.receiptSubtitle, width / 2, 102);

    ctx.strokeStyle = palette.divider;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(36, 128);
    ctx.lineTo(width - 36, 128);
    ctx.stroke();

    const drawRow = (label, value, y, isBold = false, valColor = palette.value) => {
      ctx.textAlign = 'left';
      ctx.fillStyle = isBold ? palette.title : palette.label;
      ctx.font = `${isBold ? 'bold ' : ''}16px "Noto Sans Bengali", sans-serif`;
      ctx.fillText(label, 38, y);

      ctx.textAlign = 'right';
      ctx.fillStyle = valColor;
      ctx.font = `${isBold ? 'bold ' : '600 '}16px "Noto Sans Bengali", sans-serif`;
      ctx.fillText(value, width - 38, y);
    };

    let y = 168;
    drawRow(copy.receiptTime, copy.receiptMin(fmtNum(receiptDurationMin)), y);
    y += 38;
    drawRow(copy.receiptTea, copy.receiptCups(fmtNum(sessionStats.cups || 1)), y);
    y += 38;

    if (snackRows) {
      snackRows.forEach(([name, count]) => {
        drawRow(fmtItem(name, lang), `${fmtNum(count)}${lang === 'bn' ? 'টি' : 'x'}`, y);
        y += 34;
      });
    } else {
      drawRow(copy.receiptSnack, copy.receiptOnlyTea, y);
      y += 34;
    }

    y += 4;
    drawRow(copy.receiptGuests, copy.receiptPeople(fmtNum(receiptGuestsCount)), y);

    y += 34;
    ctx.strokeStyle = palette.divider;
    ctx.beginPath();
    ctx.moveTo(36, y);
    ctx.lineTo(width - 36, y);
    ctx.stroke();

    y += 38;
    drawRow(copy.receiptTotalBill, copy.receiptZeroTaka, y, true, palette.accent);

    y += 50;
    ctx.textAlign = 'center';
    ctx.fillStyle = palette.accent;
    ctx.font = 'italic 16px "Noto Sans Bengali", sans-serif';
    ctx.fillText(copy.receiptQuote, width / 2, y);

    y += 34;
    ctx.fillStyle = palette.link;
    ctx.font = '14px sans-serif';
    ctx.fillText('chachokro.vercel.app', width / 2, y);

    const link = document.createElement('a');
    link.download = `cha-chokro-receipt-${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const confirmNextTable = (chosenTea = null, chosenSnack = null) => {
    if (!socketRef.current) return;
    const teaToUse = chosenTea || me?.tea || selectedTea;
    const snackToUse = chosenTea ? chosenSnack : selectedSnack;

    setShowNextModal(false);
    setShowNewTableTeaModal(false);
    setShowActionDrawer(false);
    setDrawerView('menu');
    setSelectedTea(teaToUse);
    setSelectedSnack(snackToUse);
    setMessages([]);
    setInputText('');
    if (textareaRef.current) textareaRef.current.style.height = 'auto';
    setReplyTo(null);
    setActiveMsgMenu(null);
    setEmojiPickerMsgId(null);
    setHiddenGuestIds([]);
    setSeatMenuFor(null);
    setTypingSeats([]);
    setUnstableSeats([]);
    setUnreadCount(0);
    setHasSentFirstMsg(false);
    setTeaFinished(false);
    setTeaProgress(100);
    clearSession();

    const freshStats = createInitialStats(teaToUse, snackToUse, Date.now());
    setSessionStats(freshStats);
    saveStats(freshStats);
    saveTeaState({ finished: false, startedAt: Date.now() });
    startTeaTimer(TEA_DURATION_MS);
    socketRef.current.emit('next_table', { tea: teaToUse, snack: snackToUse });
  };

  const handleRefillTea = (teaName, snackName = null) => {
    if (!socketRef.current) return;
    const cleanSnack = snackName && snackName !== NO_SNACK_LABEL ? snackName : null;

    socketRef.current.emit('refill_tea', { tea: teaName, snack: cleanSnack });
    setMe((prev) => (prev ? { ...prev, tea: teaName, snack: cleanSnack } : prev));
    setSelectedTea(teaName);
    setSelectedSnack(cleanSnack);

    const saved = getSavedSession();
    if (saved) saveSession({ ...saved, tea: teaName, snack: cleanSnack });

    setSessionStats((prev) => {
      const nextTeas = { ...(prev.teas || {}) };
      nextTeas[teaName] = (nextTeas[teaName] || 0) + 1;
      const nextSnacks = { ...(prev.snacks || {}) };
      if (cleanSnack) {
        nextSnacks[cleanSnack] = (nextSnacks[cleanSnack] || 0) + 1;
      }
      const updated = {
        ...prev,
        cups: (prev.cups || 1) + 1,
        teas: nextTeas,
        snacks: nextSnacks
      };
      saveStats(updated);
      return updated;
    });

    setTeaFinished(false);
    setTeaProgress(100);
    setShowActionDrawer(false);
    setDrawerView('menu');
    saveTeaState({ finished: false, startedAt: Date.now() });
    startTeaTimer(TEA_DURATION_MS);
  };

  const handleOrderSnack = (snackName) => {
    if (!socketRef.current) return;
    const cleanSnack = snackName && snackName !== NO_SNACK_LABEL ? snackName : null;
    if (!cleanSnack) {
      setShowActionDrawer(false);
      setDrawerView('menu');
      return;
    }

    socketRef.current.emit('order_snack', { snack: cleanSnack });
    setMe((prev) => (prev ? { ...prev, snack: cleanSnack } : prev));
    setSelectedSnack(cleanSnack);

    const saved = getSavedSession();
    if (saved) saveSession({ ...saved, snack: cleanSnack });

    setSessionStats((prev) => {
      const nextSnacks = { ...(prev.snacks || {}) };
      nextSnacks[cleanSnack] = (nextSnacks[cleanSnack] || 0) + 1;
      const updated = { ...prev, snacks: nextSnacks };
      saveStats(updated);
      return updated;
    });

    setShowActionDrawer(false);
    setDrawerView('menu');
  };

  const seats = [1, 2, 3, 4].map((seatNum) =>
    members.find((m) => m.seat === seatNum) || null
  );

  const activeTypingSeats = typingSeats.filter((s) => {
    const member = members.find((m) => m.seat === s);
    return member && (!member.guestId || !hiddenGuestIds.includes(member.guestId));
  });
  const activeUnstableSeats = unstableSeats.filter((s) => members.some((m) => m.seat === s));

  const receiptGuestsCount = (sessionStats.seenSeats || []).length;

  // ১. স্টার্ট স্ক্রিন
  if (isCheckingSession) {
    return <main className={`min-h-[100dvh] w-full ${t.pageBg}`} />;
  }
  if (!hasJoined) {
    return (
      <main
        className={`min-h-[100dvh] w-full flex items-center justify-center px-4 py-3 ${t.pageBg}`}
        onClick={() => showHomeThemeMenu && setShowHomeThemeMenu(false)}
      >
        <div className="w-full max-w-[416px] flex flex-col gap-2">
          {/* ল্যাঙ্গুয়েজ ও থিম সুইচ */}
          <div className="relative flex items-center justify-end gap-2" onClick={(e) => e.stopPropagation()}>
            <div className={`inline-flex items-center rounded-full border p-0.5 text-[11px] font-medium ${t.cardBg}`}>
              <button
                onClick={() => changeLang('bn')}
                className={`rounded-full px-2.5 py-1 transition cursor-pointer ${
                  lang === 'bn'
                    ? 'bg-[#d98b3c] text-[#110d0a] font-semibold'
                    : `${t.muted} hover:opacity-100`
                }`}
              >
                বাং
              </button>
              <button
                onClick={() => changeLang('en')}
                className={`rounded-full px-2.5 py-1 transition cursor-pointer ${
                  lang === 'en'
                    ? 'bg-[#d98b3c] text-[#110d0a] font-semibold'
                    : `${t.muted} hover:opacity-100`
                }`}
              >
                EN
              </button>
            </div>

            <button
              onClick={() => setShowHomeThemeMenu((prev) => !prev)}
              className={`flex h-8 w-8 items-center justify-center rounded-full border transition hover:border-[#d98b3c]/60 active:scale-95 cursor-pointer ${t.cardBg}`}
              aria-label="Theme"
            >
              <SunIcon className="h-4 w-4 text-[#d98b3c]" />
            </button>

            {showHomeThemeMenu && (
              <div
                style={{ backdropFilter: 'blur(24px)', WebkitBackdropFilter: 'blur(24px)' }}
                className={`absolute right-0 top-10 z-40 w-32 rounded-2xl border p-1 shadow-lg ${t.menuBg}`}
              >
                {['system', 'light', 'dark'].map((mode) => (
                  <button
                    key={mode}
                    onClick={() => {
                      changeTheme(mode);
                      setShowHomeThemeMenu(false);
                    }}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-1.5 text-[11px] transition ${
                      theme === mode
                        ? 'bg-[#d98b3c] font-semibold text-[#110d0a]'
                        : 'hover:bg-[#d98b3c]/15'
                    }`}
                  >
                    <span>{copy.themeLabels[mode]}</span>
                    {theme === mode && <span>✓</span>}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* মূল হোম কার্ড */}
          <div className={`w-full rounded-[26px] border px-5 py-4 sm:px-7 sm:py-5 flex flex-col items-center text-center shadow-[0_20px_60px_rgba(0,0,0,0.35)] ${t.cardBg}`}>
            <div className="flex flex-col items-center justify-center mb-3">
              <TeaCupEmblem className={`h-9 w-9 mb-1 ${t.accentText}`} />
              <span className="text-[18px] font-bold tracking-tight leading-tight">
                {copy.brandTitle}
              </span>
            </div>

            <h1
              className={`min-h-[60px] sm:min-h-[64px] flex flex-col justify-center font-bold leading-[1.28] tracking-tight mb-2.5 ${
                lang === 'en'
                  ? 'text-[18px] sm:text-[21px]'
                  : 'text-[22px] sm:text-[25px]'
              }`}
            >
              <span>{copy.heroLine1}</span>
              <span>{copy.heroLine2}</span>
            </h1>

            <p
              className={`min-h-[36px] sm:min-h-[38px] flex flex-col justify-center leading-snug mb-3.5 ${t.muted} ${
                lang === 'en' ? 'text-[11px] sm:text-[12.5px]' : 'text-[13px]'
              }`}
            >
              <span>{copy.heroSub1}</span>
              <span>{copy.heroSub2}</span>
            </p>

            <div className={`inline-flex items-center gap-2 text-xs font-medium mb-3.5 ${t.muted}`}>
              <UsersIcon className={`h-4 w-4 ${t.accentText}`} />
              <span>{copy.maxGuests}</span>
            </div>

            <button
              onClick={handleJoinTable}
              className="w-full py-3 rounded-full bg-[#d98b3c] hover:bg-[#e59a4d] text-[#110d0a] font-bold text-[15px] shadow-[0_6px_24px_rgba(217,139,60,0.25)] active:scale-[0.98] transition-all cursor-pointer mb-3"
            >
              {copy.joinBtn}
            </button>

            {/* চা সিলেকশন */}
            <div className="w-full grid grid-cols-4 gap-1.5 mb-3.5">
              {TEA_OPTIONS.map((tea) => {
                const isActive = selectedTea === tea;
                return (
                  <button
                    key={tea}
                    onClick={() => setSelectedTea(tea)}
                    className={`py-1.5 px-1 rounded-full text-xs font-medium transition-all cursor-pointer ${
                      isActive
                        ? t.optionActive
                        : `${t.inputBg} ${t.muted} border border-current/10`
                    }`}
                  >
                    {fmtItem(tea, lang)}
                  </button>
                );
              })}
            </div>

            <div className={`w-full pt-2.5 border-t border-current/10 flex items-center justify-center gap-2 text-[11.5px] ${t.muted}`}>
              <span>{copy.homeFooter}</span>
              <span className="opacity-40">·</span>
              <a
                href="/privacy"
                className="underline decoration-current/30 underline-offset-2 transition hover:text-[#d98b3c]"
              >
                {lang === 'bn' ? 'গোপনীয়তা' : 'Privacy'}
              </a>
            </div>
          </div>
          {filterWarning && (
            <div className="rounded-2xl bg-[#2a1814] px-4 py-2 text-center text-xs text-[#f0a58e]">
              {filterWarning}
            </div>
          )}
        </div>
      </main>
    );
  }

  // ২. চ্যাট রুম ইন্টারফেস
  return (
    <div
      className={`flex h-[100dvh] w-full justify-center md:py-4 ${t.pageBg}`}
      onClick={() => {
        if (activeMsgMenu) {
          setActiveMsgMenu(null);
          setEmojiPickerMsgId(null);
        }
        if (seatMenuFor) setSeatMenuFor(null);
        if (showActionDrawer) {
          setShowActionDrawer(false);
          setDrawerView('menu');
        }
        if (showHeaderMenu) {
          setShowHeaderMenu(false);
          setShowThemeSubmenu(false);
          setShowLangSubmenu(false);
        }
      }}
    >
      <style jsx global>{`
        .cha-scroll::-webkit-scrollbar {
          width: 4px;
        }
        .cha-scroll::-webkit-scrollbar-track {
          background: transparent;
        }
        .cha-scroll::-webkit-scrollbar-thumb {
          background: rgba(217, 139, 60, 0.25);
          border-radius: 9999px;
        }
        .cha-scroll::-webkit-scrollbar-thumb:hover {
          background: rgba(217, 139, 60, 0.45);
        }
        .cha-scroll {
          scrollbar-width: thin;
          scrollbar-color: rgba(217, 139, 60, 0.25) transparent;
        }
          @keyframes plusHintFade {
          0% {
            opacity: 0;
            transform: translateY(6px) scale(0.97);
          }
          15% {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
          80% {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
          100% {
            opacity: 0;
            transform: translateY(4px) scale(0.98);
          }
        }
        .plus-hint-anim {
          animation: plusHintFade 2.85s ease-in-out forwards;
        }
          @keyframes sheetFadeIn {
          from {
            opacity: 0;
          }
          to {
            opacity: 1;
          }
        }
        @keyframes sheetSlideUp {
          from {
            transform: translateY(100%);
            opacity: 0.7;
          }
          to {
            transform: translateY(0);
            opacity: 1;
          }
        }
        .sheet-backdrop-anim {
          animation: sheetFadeIn 0.2s ease-out forwards;
        }
        .sheet-panel-anim {
          animation: sheetSlideUp 0.28s cubic-bezier(0.22, 1, 0.36, 1) forwards;
          will-change: transform;
        }
      `}</style>

      <div className={`relative flex h-full w-full flex-col overflow-hidden md:max-w-[440px] md:rounded-[26px] md:border md:border-current/10 md:shadow-2xl ${t.shellBg}`}>
        {/* টপ হেডার */}
        <header className={`relative z-30 flex items-center justify-between border-b px-3.5 py-2.5 ${t.headerBg}`}>
          <div className="flex items-center gap-2.5">
            <TeaCupEmblem className={`h-7 w-7 ${t.accentText}`} />
            <div className="flex flex-col leading-tight">
              <h1 className="text-[15px] font-bold">{copy.brandTitle}</h1>
              <span className={`flex items-center gap-1.5 text-[10px] ${t.muted}`}>
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                {copy.online(fmtNum(onlineCount))}
              </span>
            </div>
          </div>

          <div className="relative flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
            <button
              onClick={() => setShowNextModal(true)}
              className="flex items-center gap-1 rounded-full bg-[#d98b3c] px-3 py-1.5 text-xs font-semibold text-[#110d0a] transition hover:bg-[#e59a4d] active:scale-95"
            >
              <NextIcon />
              <span>{copy.nextBtn}</span>
            </button>

            <button
              onClick={() => {
                setShowHeaderMenu((prev) => !prev);
                setShowThemeSubmenu(false);
                setShowLangSubmenu(false);
              }}
              className={`flex h-8 w-8 items-center justify-center rounded-full transition hover:bg-black/10 active:scale-95 ${t.muted}`}
              aria-label="More options"
            >
              <DotsIcon />
            </button>

            {showHeaderMenu && (
              <div
                style={{ backdropFilter: 'blur(24px)', WebkitBackdropFilter: 'blur(24px)' }}
                className={`absolute right-0 top-10 z-50 w-44 rounded-2xl border p-1.5 shadow-lg ${t.menuBg}`}
              >
                <button
                  onClick={() => openExitConfirm('home')}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium transition hover:bg-[#d98b3c]/15"
                >
                  <HomeIcon />
                  <span>{copy.backHome}</span>
                </button>

                <button
                  onClick={toggleMute}
                  className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-medium transition hover:bg-[#d98b3c]/15"
                >
                  <span className="flex items-center gap-2.5">
                    <SoundIcon muted={isMuted} />
                    <span>{copy.sound}</span>
                  </span>
                  <span className="text-[10px] opacity-60">{isMuted ? copy.soundOff : copy.soundOn}</span>
                </button>

                <button
                  onClick={toggleNotif}
                  className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-medium transition hover:bg-[#d98b3c]/15"
                >
                  <span className="flex items-center gap-2.5">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5">
                      <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                      <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                    </svg>
                    <span>{copy.notifications}</span>
                  </span>
                  <span className="text-[10px] opacity-60">{notifEnabled ? copy.soundOn : copy.soundOff}</span>
                </button>

                <button
                  onClick={() => openExitConfirm('end')}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-[#e07a5f] transition hover:bg-[#e07a5f]/15"
                >
                  <LeaveIcon />
                  <span>{copy.endChat}</span>
                </button>

                <div className="my-1 h-[1px] bg-current opacity-10" />

                <div className="relative">
                  <button
                    onClick={() => {
                      setShowLangSubmenu((prev) => !prev);
                      setShowThemeSubmenu(false);
                    }}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-medium transition hover:bg-[#d98b3c]/15"
                  >
                    <span className="flex items-center gap-2.5">
                      <GlobeIcon />
                      <span>{copy.language}</span>
                    </span>
                    <span className="text-[10px] opacity-60">{lang === 'bn' ? 'বাংলা' : 'EN'}</span>
                  </button>

                  {showLangSubmenu && (
                    <div
                      style={{ backdropFilter: 'blur(24px)', WebkitBackdropFilter: 'blur(24px)' }}
                      className={`absolute right-full top-0 mr-2 z-50 w-28 rounded-2xl border p-1 shadow-xl ${t.menuBg}`}
                    >
                      {[
                        { id: 'bn', label: 'বাংলা' },
                        { id: 'en', label: 'English' }
                      ].map((item) => (
                        <button
                          key={item.id}
                          onClick={() => {
                            changeLang(item.id);
                            setShowLangSubmenu(false);
                          }}
                          className={`flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-[11px] transition ${
                            lang === item.id
                              ? 'bg-[#d98b3c] font-semibold text-[#110d0a]'
                              : 'hover:bg-[#d98b3c]/15'
                          }`}
                        >
                          <span>{item.label}</span>
                          {lang === item.id && <span>✓</span>}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="relative">
                  <button
                    onClick={() => {
                      setShowThemeSubmenu((prev) => !prev);
                      setShowLangSubmenu(false);
                    }}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-medium transition hover:bg-[#d98b3c]/15"
                  >
                    <span className="flex items-center gap-2.5">
                      <PaletteIcon />
                      <span>{copy.theme}</span>
                    </span>
                    <span className="text-[10px] opacity-60">{copy.themeLabels[theme]}</span>
                  </button>

                  {showThemeSubmenu && (
                    <div
                      style={{ backdropFilter: 'blur(24px)', WebkitBackdropFilter: 'blur(24px)' }}
                      className={`absolute right-full top-0 mr-2 z-50 w-28 rounded-2xl border p-1 shadow-xl ${t.menuBg}`}
                    >
                      {['system', 'light', 'dark'].map((mode) => (
                        <button
                          key={mode}
                          onClick={() => {
                            changeTheme(mode);
                            setShowThemeSubmenu(false);
                          }}
                          className={`flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-[11px] transition ${
                            theme === mode
                              ? 'bg-[#d98b3c] font-semibold text-[#110d0a]'
                              : 'hover:bg-[#d98b3c]/15'
                          }`}
                        >
                          <span>{copy.themeLabels[mode]}</span>
                          {theme === mode && <span>✓</span>}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </header>

        {showHeaderMenu && (
          <div
            onClick={() => {
              setShowHeaderMenu(false);
              setShowThemeSubmenu(false);
              setShowLangSubmenu(false);
            }}
            style={{ backdropFilter: 'blur(3px)', WebkitBackdropFilter: 'blur(3px)' }}
            className="fixed inset-0 z-20 bg-black/20"
          />
        )}

        {/* ৪টি সিটের স্ট্রিপ (ফিক্সড, ক্লিন) */}
        <section className={`relative z-10 border-b px-3 py-2.5 ${t.stripBg}`}>
          <div className="grid grid-cols-4 gap-2">
            {seats.map((user, idx) => {
              const seatNum = idx + 1;
              const isMe = user && me && user.seat === me.seat;

              if (!user) {
                return (
                  <div key={seatNum} className="flex flex-col items-center gap-1">
                    <div className={`flex h-10 w-10 items-center justify-center rounded-full border border-dashed border-current/20 ${t.muted}`}>
                      <PlusIcon className="h-3.5 w-3.5" />
                    </div>
                    <span className={`pt-0.5 text-[10px] leading-[1.45] opacity-60 ${t.muted}`}>{copy.empty}</span>
                  </div>
                );
              }

              const isHiddenGuest = !isMe && Boolean(user.guestId && hiddenGuestIds.includes(user.guestId));

              return (
                <div key={seatNum} className="relative flex flex-col items-center">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      if (isMe) {
                        setSeatMenuFor(null);
                        openRefillDrawer();
                      } else {
                        setSeatMenuFor((prev) => (prev === seatNum ? null : seatNum));
                      }
                    }}
                    className="flex flex-col items-center gap-1 transition active:scale-95 focus:outline-none"
                  >
                    <div
                      className={`relative flex h-10 w-10 items-center justify-center rounded-full text-xs font-bold transition ${
                        isMe
                          ? `bg-[#2a1f16] ${getSeatColor(theme, seatNum, me?.seat).text} ${getSeatColor(theme, seatNum, me?.seat).border} border`
                          : `${t.inputBg} ${getSeatColor(theme, seatNum, me?.seat).text} ${getSeatColor(theme, seatNum, me?.seat).border} border ${
                              user.online === false || isHiddenGuest ? 'opacity-45' : ''
                            }`
                      }`}
                    >
                      {isMe ? copy.you : seatNum}
                      {!isMe && (
                        <span
                          title={
                            user.online === false
                              ? 'Offline'
                              : user.away
                                ? 'Away'
                                : 'Online'
                          }
                          className={`absolute right-0 bottom-0 h-2.5 w-2.5 rounded-full ring-2 ${
                            theme === 'light'
                              ? 'ring-[#eae2d6]'
                              : theme === 'dark'
                                ? 'ring-[#17171f]'
                                : 'ring-[#1f1712]'
                          } ${
                            user.online === false
                              ? 'bg-zinc-500'
                              : user.away
                                ? 'bg-amber-400'
                                : 'bg-emerald-400'
                          }`}
                        />
                      )}
                    </div>
                    <span
                      className={`pt-0.5 text-[10px] leading-[1.45] ${
                        teaFinished && isMe ? 'font-semibold text-[#d98b3c] animate-pulse' : t.muted
                      }`}
                    >
                      {teaFinished && isMe
                        ? copy.refillShort
                        : isHiddenGuest
                          ? copy.hiddenShort
                          : fmtItem(user.tea, lang)}
                    </span>
                    {isMe && !teaFinished && (
                      <div className="h-[2px] w-8 overflow-hidden rounded-full bg-current/15">
                        <div
                          className="h-full bg-[#d98b3c] transition-all duration-1000"
                          style={{ width: `${teaProgress}%` }}
                        />
                      </div>
                    )}
                  </button>

                  {!isMe && seatMenuFor === seatNum && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      style={{ backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)' }}
                      className={`absolute top-full mt-1.5 z-40 whitespace-nowrap rounded-xl border px-2.5 py-1.5 shadow-xl ${t.menuBg}`}
                    >
                      <button
                        onClick={() => toggleHideGuest(user.guestId, seatNum)}
                        className="text-[11px] font-medium transition hover:text-[#d98b3c]"
                      >
                        {isHiddenGuest ? copy.unhideGuest(seatNum) : copy.hideGuest(seatNum)}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* মূল চ্যাট এরিয়া */}
        <main className={`cha-scroll flex-1 space-y-2 overflow-y-auto px-3.5 py-3.5 ${t.shellBg}`}>
          {!connected && members.length === 0 && (
            <div className={`py-6 text-center text-xs ${t.muted}`}>
              {copy.connecting}
            </div>
          )}

          {connected && members.length === 1 && (
            <div className={`mx-auto max-w-[260px] rounded-full px-3.5 py-1.5 text-center text-xs ${t.sysChip}`}>
              {copy.waiting}
            </div>
          )}

          {messages.map((msg) => {
            if (msg.type === 'system') {
              const isMeSys = me && msg.seat === me.seat;
              if (msg.action === 'leave' && isMeSys) {
                return null;
              }

              let displayText = msg.text;
              if (msg.action === 'join') {
                const teaLabel = fmtItem(msg.tea || me.tea, lang);
                const snackLabel = fmtItem(msg.snack, lang);
                displayText = isMeSys
                  ? copy.sysJoin(teaLabel, snackLabel)
                  : copy.sysOtherJoin(msg.seat, teaLabel || '', snackLabel);
              } else if (msg.action === 'refill') {
                const teaLabel = fmtItem(msg.tea || me.tea, lang);
                const snackLabel = fmtItem(msg.snack, lang);
                displayText = isMeSys
                  ? copy.sysRefill(teaLabel, snackLabel)
                  : copy.sysOtherRefill(msg.seat, teaLabel || '', snackLabel);
              } else if (msg.action === 'snack') {
                const snackLabel = fmtItem(msg.snack, lang);
                displayText = isMeSys
                  ? copy.sysSnack(snackLabel)
                  : copy.sysOtherSnack(msg.seat, snackLabel);
              } else if (msg.action === 'leave') {
                displayText = copy.sysOtherLeave(msg.seat);
              }

              return (
                <div key={msg.id} className="flex justify-center py-1">
                  <span className={`rounded-full px-3 py-1 text-center text-[11px] ${t.sysChip}`}>
                    {displayText}
                  </span>
                </div>
              );
            }

            // লাইভ পোল কার্ড
            if (msg.type === 'poll') {
              const votesMap = msg.votes || {};
              const totalVotes = Object.values(votesMap).reduce(
                (sum, arr) => sum + (Array.isArray(arr) ? arr.length : 0),
                0
              );

              return (
                <div key={msg.id} className="flex justify-center py-1.5">
                  <div className={`w-full max-w-[310px] rounded-2xl border border-[#d98b3c]/25 p-3.5 shadow-sm ${t.bubbleOther}`}>
                    <div className="mb-1 flex items-center justify-between text-[10.5px] font-medium text-[#d98b3c]">
                      <span className="flex items-center gap-1">
                        <PollIcon className="h-3.5 w-3.5" />
                        {copy.pollLabel}
                      </span>
                      <span className={t.muted}>{copy.votesCount(fmtNum(totalVotes))}</span>
                    </div>
                    <p className="mb-2.5 text-[13.5px] font-semibold leading-snug">
                      {msg.question}
                    </p>
                    <div className="space-y-1.5">
                      {(msg.options || []).map((opt, idx) => {
                        const voters = votesMap[String(idx)] || [];
                        const count = voters.length;
                        const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
                        const isMyVote = me && voters.includes(me.seat);
                        const voterNames = voters
                          .map((s) => (me && s === me.seat ? copy.you : copy.guest(s)))
                          .join(', ');

                        return (
                          <button
                            key={idx}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleVotePoll(msg.id, idx);
                            }}
                            className={`relative w-full overflow-hidden rounded-xl border px-3 py-2 text-left text-xs font-medium transition active:scale-[0.98] ${
                              isMyVote
                                ? 'border-[#d98b3c] text-[#e5a663]'
                                : 'border-current/12 hover:border-[#d98b3c]/50'
                            }`}
                          >
                            <div
                              className="absolute inset-y-0 left-0 bg-[#d98b3c]/20 transition-all duration-300"
                              style={{ width: `${pct}%` }}
                            />
                            <div className="relative flex items-center justify-between gap-2">
                              <span className="truncate">
                                {isMyVote ? '✓ ' : ''}
                                {opt}
                              </span>
                              <div className="flex shrink-0 items-center gap-1.5">
                                {voters.length > 0 && (
                                  <div className="flex items-center -space-x-1" title={voterNames}>
                                    {voters.map((s) => (
                                      <span
                                        key={s}
                                        className={`h-2 w-2 rounded-full ring-1 ring-black/25 ${getSeatColor(theme, s, me?.seat).dot}`}
                                        aria-label={me && s === me.seat ? copy.you : copy.guest(s)}
                                      />
                                    ))}
                                  </div>
                                )}
                                <span className="text-[10.5px] opacity-80">
                                  {fmtNum(count)} ({fmtNum(pct)}%)
                                </span>
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            }

            const isMe = me && msg.seat === me.seat;
            if (!isMe && msg.guestId && hiddenGuestIds.includes(msg.guestId)) {
              return null;
            }
            const isMenuOpen = activeMsgMenu === msg.id;
            const reactionsEntries = Object.entries(msg.reactions || {});
            const isBeingSwiped = swipingMsgId === msg.id;
            const seenByList = Array.isArray(msg.seenBy) ? msg.seenBy : [];
            const isSeenExpanded = isMe && expandedSeenMsgId === msg.id;
            const seenText =
              seenByList.length > 0
                ? copy.seenBy(seenByList.map((s) => copy.guest(s)).join(', '))
                : copy.notSeenYet;

            return (
              <div
                key={msg.id}
                className={`relative flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                onTouchStart={(e) => handleTouchStart(e, msg.id)}
                onTouchMove={(e) => handleTouchMove(e, msg.id, isMe)}
                onTouchEnd={() => handleTouchEnd(msg)}
              >
                {isBeingSwiped && Math.abs(swipeOffset) > 8 && (
                  <div
                    className={`pointer-events-none absolute top-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-full bg-[#2a1f16] text-[#d98b3c] ${
                      isMe ? 'right-1' : 'left-1'
                    }`}
                    style={{ opacity: Math.min(Math.abs(swipeOffset) / 46, 1) }}
                  >
                    <ReplyIcon />
                  </div>
                )}


                <div
                  onClick={(e) => handleMessageClick(e, msg, isMenuOpen, isMe)}
                  style={{
                    transform: isBeingSwiped ? `translateX(${swipeOffset}px)` : 'translateX(0px)',
                    transition: isBeingSwiped ? 'none' : 'transform 0.18s ease-out'
                  }}
                  className={`max-w-[82%] cursor-pointer px-3.5 py-2 text-[14.5px] leading-relaxed select-none transition ${
                    isMe
                      ? `rounded-2xl rounded-br-sm ${t.bubbleMe} ${isSeenExpanded ? 'brightness-90 ring-1 ring-[#d98b3c]/35' : ''}`
                      : `rounded-2xl rounded-bl-sm ${t.bubbleOther}`
                  }`}
                >
                  {!isMe && (
                    <div className={`mb-1 text-[11px] font-semibold ${getSeatColor(theme, msg.seat, me?.seat).text}`}>
                      {copy.guest(msg.seat)}
                    </div>
                  )}

                  {msg.replyTo && (
                    <div className={`mb-1.5 inline-flex max-w-full items-center gap-1 rounded-xl px-2.5 py-1 text-[11px] leading-snug ${t.replyPill}`}>
                      <span className="shrink-0 opacity-75">↳</span>
                      <span className="truncate">
                        {msg.replyTo.unsent
                          ? copy.unsentReply
                          : msg.replyTo.guestId && hiddenGuestIds.includes(msg.replyTo.guestId)
                            ? copy.hiddenReply
                            : `${
                                me && msg.replyTo.seat === me.seat
                                  ? copy.you
                                  : copy.guest(msg.replyTo.seat)
                              } · ${msg.replyTo.text}`}
                      </span>
                    </div>
                  )}
                  {isMe && msg.edited && (
                    <div className={`mb-0.5 text-[9.5px] font-medium opacity-70 ${t.muted}`}>
                      {copy.editedLabel}
                    </div>
                  )}

                  <p className="whitespace-pre-wrap break-words">{msg.text}</p>

                  <div className="mt-0.5 flex items-center justify-end gap-1">
                    <span className={`text-[10px] ${t.muted}`}>{msg.time}</span>
                    {isMe && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setExpandedSeenMsgId((prev) => (prev === msg.id ? null : msg.id));
                        }}
                        title={seenText}
                        className={`inline-flex items-center transition ${
                          seenByList.length > 0
                            ? theme === 'light'
                              ? 'text-[#b86b24] opacity-100'
                              : 'text-[#e5a663] opacity-100'
                            : `${t.muted} opacity-45`
                        }`}
                        aria-label={seenText}
                      >
                        <DoubleCheckIcon className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {isSeenExpanded && (
                  <div className={`mt-1 px-1 text-right text-[10.5px] ${t.muted}`}>
                    {seenText}
                  </div>
                )}

                {reactionsEntries.length > 0 && (
                  <div className={`mt-1 flex flex-col gap-1 ${isMe ? 'items-end' : 'items-start'}`}>
                    <div className={`flex flex-wrap gap-1 ${isMe ? 'justify-end' : 'justify-start'}`}>
                      {reactionsEntries.map(([emoji, seatsList]) => {
                        const rKey = `${msg.id}-${emoji}`;
                        const namesText = seatsList
                          .map((s) => (me && s === me.seat ? copy.you : copy.guest(s)))
                          .join(', ');

                        return (
                          <button
                            key={emoji}
                            onClick={(e) => {
                              e.stopPropagation();
                              setExpandedReactionKey((prev) => (prev === rKey ? null : rKey));
                            }}
                            title={`${emoji} ${namesText}`}
                            className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] transition ${
                              me && seatsList.includes(me.seat)
                                ? 'bg-[#2a1f16] text-[#e5a663] ring-1 ring-[#d98b3c]/40'
                                : t.sysChip
                            }`}
                          >
                            <span>{emoji}</span>
                            <span className="font-semibold">{seatsList.length}</span>
                          </button>
                        );
                      })}
                    </div>

                    {expandedReactionKey && expandedReactionKey.startsWith(`${msg.id}-`) && (() => {
                      const activeEmoji = expandedReactionKey.slice(`${msg.id}-`.length);
                      const seatsList = msg.reactions?.[activeEmoji] || [];
                      if (seatsList.length === 0) return null;
                      const namesText = seatsList
                        .map((s) => (me && s === me.seat ? copy.you : copy.guest(s)))
                        .join(', ');
                      return (
                        <div className={`rounded-full px-2.5 py-0.5 text-[10.5px] ${t.sysChip}`}>
                          {activeEmoji} {namesText}
                        </div>
                      );
                    })()}
                  </div>
                )}
              </div>
            );
          })}

          {activeTypingSeats.length > 0 && (
            <div className={`flex items-center gap-1.5 px-1 text-xs ${t.muted}`}>
              <span className="flex gap-0.5">
                <span className="h-1 w-1 animate-bounce rounded-full bg-[#d98b3c]" />
                <span className="h-1 w-1 animate-bounce rounded-full bg-[#d98b3c] [animation-delay:0.15s]" />
                <span className="h-1 w-1 animate-bounce rounded-full bg-[#d98b3c] [animation-delay:0.3s]" />
              </span>
              <span>
                {copy.typing(activeTypingSeats.map((s) => copy.guest(s)).join(', '))}
              </span>
            </div>
          )}

          {activeUnstableSeats.length > 0 && (
            <div className="flex items-center gap-1.5 px-1 text-xs text-[#d98b3c]">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#d98b3c]" />
              <span>
                {copy.unstable(activeUnstableSeats.map((s) => copy.guest(s)).join(', '))}
              </span>
            </div>
          )}

          <div ref={chatEndRef} />
        </main>

        {/* প্রথম মেসেজের আগ পর্যন্ত ২টি কুইক গ্রিটিং বাটন */}
        {connected && members.length > 1 && !hasSentFirstMsg && !replyTo && !showActionDrawer && (
          <div className={`flex flex-wrap gap-1.5 px-3.5 pb-2 ${t.shellBg}`}>
            {copy.greetings.map((greet) => (
              <button
                key={greet}
                type="button"
                onClick={() => sendMessageText(greet)}
                className={`rounded-full px-3 py-1.5 text-[11.5px] transition hover:text-[#d98b3c] active:scale-95 ${t.sysChip}`}
              >
                {greet}
              </button>
            ))}
          </div>
        )}

        {/* কপি টোস্ট / নম্বর-লিংক ব্লক ওয়ার্নিং */}
        {copyToast && (
          <div className="bg-[#2a1f16] px-4 py-1.5 text-center text-[11px] font-medium text-[#e5a663]">
            ✓ {copyToast}
          </div>
        )}
        {filterWarning && (
          <div className="bg-[#2a1814] px-4 py-1.5 text-center text-[11px] text-[#f0a58e]">
            {filterWarning}
          </div>
        )}
        {/* + বাটন ড্রয়ার (ভুল টাচ এড়ানোর জন্য বড় ও ফাঁকা পিল বাটন) */}
        {showActionDrawer && (
          <div
            onClick={(e) => e.stopPropagation()}
            className={`mx-3 mb-2 rounded-2xl border p-3 shadow-xl ${
              showGameOverlay ? 'absolute bottom-14 left-0 right-0 z-50' : ''
            } ${t.menuBg}`}
          >
            {drawerView === 'menu' ? (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => handleIcebreaker('topic')}
                  className={`flex items-center justify-center gap-2 rounded-2xl border border-current/12 py-3 text-xs font-semibold transition hover:border-[#d98b3c]/60 active:scale-[0.98] ${t.inputBg}`}
                >
                  <BulbIcon className="h-4 w-4 text-[#d98b3c]" />
                  <span>{copy.drawerTopic}</span>
                </button>
                <button
                  type="button"
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => handleIcebreaker('poll')}
                  className={`flex items-center justify-center gap-2 rounded-2xl border border-current/12 py-3 text-xs font-semibold transition hover:border-[#d98b3c]/60 active:scale-[0.98] ${t.inputBg}`}
                >
                  <PollIcon className="h-4 w-4 text-[#d98b3c]" />
                  <span>{copy.drawerPoll}</span>
                </button>
                {!showGameOverlay && (
                  <button
                    type="button"
                    onPointerDown={(e) => e.preventDefault()}
                    onClick={() => setDrawerView('games')}
                    className={`flex items-center justify-center gap-2 rounded-2xl border border-current/12 py-3 text-xs font-semibold transition hover:border-[#d98b3c]/60 active:scale-[0.98] ${t.inputBg}`}
                  >
                    <span className="text-sm leading-none">🎲</span>
                    <span>{copy.drawerGames}</span>
                  </button>
                )}
                <button
                  type="button"
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => setDrawerView('refill')}
                  className={`flex items-center justify-center gap-2 rounded-2xl py-3 text-xs font-bold transition active:scale-[0.98] ${
                    showGameOverlay ? 'col-span-2' : ''
                  } ${
                    teaFinished
                      ? 'bg-[#d98b3c] text-[#110d0a] shadow-[0_4px_16px_rgba(217,139,60,0.35)]'
                      : `${t.inputBg} border border-[#d98b3c]/35 text-[#d98b3c]`
                  }`}
                >
                  <MiniCupIcon className="h-4 w-4" />
                  <span>{teaFinished ? copy.drawerRefill : copy.drawerSnackOnly}</span>
                </button>
              </div>
            ) : drawerView === 'games' ? (
              <div>
                <div className="mb-2.5 flex items-center justify-between">
                  <button
                    type="button"
                    onPointerDown={(e) => e.preventDefault()}
                    onClick={() => setDrawerView('menu')}
                    className={`text-xs font-semibold transition hover:text-[#d98b3c] ${t.muted}`}
                  >
                    ← {copy.drawerGames}
                  </button>
                  <button
                    type="button"
                    onPointerDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setShowActionDrawer(false);
                      setDrawerView('menu');
                    }}
                    className={`rounded-full p-1 ${t.muted}`}
                  >
                    <CloseIcon />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onPointerDown={(e) => e.preventDefault()}
                    onClick={() => handleInviteOrJoinGame('snakes')}
                    className={`flex items-center justify-center gap-2 rounded-2xl border border-current/12 py-3 text-xs font-semibold transition hover:border-[#d98b3c]/60 active:scale-[0.98] ${t.inputBg}`}
                  >
                    <span className="text-sm leading-none">🐍</span>
                    <span>{copy.gameSnakes}</span>
                  </button>
                  <button
                    type="button"
                    onPointerDown={(e) => e.preventDefault()}
                    onClick={() => handleInviteOrJoinGame('ludo')}
                    className={`flex items-center justify-center gap-2 rounded-2xl border border-current/12 py-3 text-xs font-semibold transition hover:border-[#d98b3c]/60 active:scale-[0.98] ${t.inputBg}`}
                  >
                    <span className="text-sm leading-none">🎲</span>
                    <span>{copy.gameLudo}</span>
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <div className="mb-2.5 flex items-center justify-between">
                  <span className="text-xs font-bold text-[#d98b3c]">
                    {teaFinished ? copy.refillTitle : copy.drawerSnackOnly}
                  </span>
                  <button
                    type="button"
                    onPointerDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setShowActionDrawer(false);
                      setDrawerView('menu');
                    }}
                    className={`rounded-full p-1 ${t.muted}`}
                  >
                    <CloseIcon />
                  </button>
                </div>

                <div className="mb-2 grid grid-cols-4 gap-1.5">
                  {TEA_OPTIONS.map((teaName) => (
                    <button
                      key={teaName}
                      type="button"
                      disabled={!teaFinished}
                      onPointerDown={(e) => e.preventDefault()}
                      onClick={() => {
                        if (teaFinished) setRefillTea(teaName);
                      }}
                      className={`rounded-full py-2 text-[11px] font-medium transition ${
                        !teaFinished ? 'opacity-45 cursor-not-allowed' : ''
                      } ${
                        refillTea === teaName
                          ? t.optionActive
                          : `${t.inputBg} ${t.muted} border border-current/10`
                      }`}
                    >
                      {fmtItem(teaName, lang)}
                    </button>
                  ))}
                </div>

                {!teaFinished && (
                  <p className={`mb-2 text-[10.5px] ${t.muted}`}>{copy.teaStillHotNote}</p>
                )}

                <p className={`mb-1.5 text-[10.5px] ${t.muted}`}>{copy.snackPrompt}</p>
                <div className="mb-1.5 grid grid-cols-3 gap-1.5">
                  {SNACK_OPTIONS.map((snack) => (
                    <button
                      key={snack}
                      type="button"
                      onPointerDown={(e) => e.preventDefault()}
                      onClick={() => setRefillSnack(snack)}
                      className={`rounded-full py-1.5 text-[11px] font-medium transition ${
                        refillSnack === snack
                          ? t.optionActive
                          : `${t.inputBg} ${t.muted} border border-current/10`
                      }`}
                    >
                      {fmtItem(snack, lang)}
                    </button>
                  ))}
                </div>

                <div className="mt-2 flex items-center gap-2">
                  <button
                    type="button"
                    onPointerDown={(e) => e.preventDefault()}
                    onClick={() => setRefillSnack(null)}
                    className={`flex-1 rounded-full py-2 text-[11px] font-medium transition ${
                      refillSnack === null
                        ? t.optionActive
                        : `${t.inputBg} ${t.muted} border border-current/10`
                    }`}
                  >
                    {copy.noSnack}
                  </button>
                  <button
                    type="button"
                    onPointerDown={(e) => e.preventDefault()}
                    onClick={() =>
                      teaFinished
                        ? handleRefillTea(refillTea, refillSnack)
                        : handleOrderSnack(refillSnack)
                    }
                    className="rounded-full bg-[#d98b3c] px-4 py-2 text-[11.5px] font-bold text-[#110d0a] transition hover:bg-[#e59a4d] active:scale-95"
                  >
                    {copy.confirmRefill}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* স্লিম রিপ্লাই প্রিভিউ বার */}
        {showMentionMenu && members.filter((m) => me && m.seat !== me.seat).length > 0 && (
          <div className={`flex gap-1.5 overflow-x-auto border-t px-3.5 py-2 ${t.footerBg}`}>
            {members
              .filter((m) => me && m.seat !== me.seat && (!m.guestId || !hiddenGuestIds.includes(m.guestId)))
              .map((m) => (
                <button
                  key={m.seat}
                  type="button"
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => {
                    const label = `@${copy.guest(m.seat)} `;
                    setInputText((prev) => prev.replace(/@[^\s]*$/, label));
                    setShowMentionMenu(false);
                    textareaRef.current?.focus();
                  }}
                  className={`shrink-0 rounded-full border border-[#d98b3c]/40 px-3 py-1 text-xs font-medium transition hover:bg-[#d98b3c]/20 ${t.inputBg} ${getSeatColor(theme, m.seat, me?.seat).text}`}
                >
                  @{copy.guest(m.seat)}
                </button>
              ))}
          </div>
        )}
        {editingMsg && (
          <div className={`flex items-center justify-between border-t px-3.5 py-2 text-xs ${t.footerBg}`}>
            <div className="min-w-0 flex-1 border-l-2 border-[#d98b3c] pl-2.5">
              <span className="block text-[11px] font-medium text-[#d98b3c]">
                {copy.editingLabel}
              </span>
              <span className={`block truncate ${t.muted}`}>{editingMsg.text}</span>
            </div>
            <button
              onClick={() => {
                setEditingMsg(null);
                setInputText('');
                if (textareaRef.current) textareaRef.current.style.height = 'auto';
              }}
              className={`ml-3 rounded-full p-1 transition hover:bg-black/10 ${t.muted}`}
              aria-label="Cancel edit"
            >
              <CloseIcon />
            </button>
          </div>
        )}
        {replyTo && (
          <div className={`flex items-center justify-between border-t px-3.5 py-2 text-xs ${t.footerBg}`}>
            <div className="min-w-0 flex-1 border-l-2 border-[#d98b3c] pl-2.5">
              <span className="block text-[11px] font-medium text-[#d98b3c]">
                {me && replyTo.seat === me.seat ? copy.you : copy.guest(replyTo.seat)}
              </span>
              <span className={`block truncate ${t.muted}`}>
                {replyTo.guestId && hiddenGuestIds.includes(replyTo.guestId) ? copy.hiddenReply : replyTo.text}
              </span>
            </div>
            <button
              onClick={() => setReplyTo(null)}
              className={`ml-3 rounded-full p-1 transition hover:bg-black/10 ${t.muted}`}
              aria-label="Cancel reply"
            >
              <CloseIcon />
            </button>
          </div>
        )}

        {/* মোবাইল-ফ্রেন্ডলি ইনপুট বার (+ বাটন একদম বাইরে আলাদা গোল বাটন) */}
        <footer className={`relative z-10 border-t px-3 py-2 ${t.footerBg}`} onClick={(e) => e.stopPropagation()}>
          <div className="flex items-end gap-2">
            <div className="relative shrink-0">
              {showPlusHint && (
                <div
                  className={`plus-hint-anim pointer-events-none absolute bottom-full left-0 z-40 mb-2.5 w-max max-w-[235px] whitespace-pre-line rounded-2xl border px-3 py-2 text-[11.5px] font-medium leading-snug ${t.hintBox}`}
                >
                  {copy.plusHint}
                  <span
                    className={`absolute -bottom-[5.5px] left-[17px] h-2.5 w-2.5 rotate-45 border-r border-b ${t.hintArrow}`}
                  />
                </div>
              )}

              <button
                type="button"
                onPointerDown={(e) => {
                  if (isKeyboardOpenRef.current) e.preventDefault();
                }}
                onMouseDown={(e) => {
                  if (isKeyboardOpenRef.current) e.preventDefault();
                }}
                onClick={handleTogglePlusDrawer}
                className={`relative flex h-11 w-11 shrink-0 touch-manipulation items-center justify-center rounded-full border border-current/12 transition active:scale-95 ${
                  showActionDrawer
                    ? 'bg-[#d98b3c] text-[#110d0a] rotate-45'
                    : `${t.inputBg} ${t.muted} hover:text-[#d98b3c]`
                }`}
                title={copy.moreActionsTitle}
                aria-label={copy.moreActionsTitle}
              >
                <PlusIcon className="h-4.5 w-4.5 transition-transform" />
                {teaFinished && !showActionDrawer && (
                  <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-[#d98b3c] ring-2 ring-[#211a14] animate-pulse" />
                )}
              </button>
            </div>

            <form
              onSubmit={handleSend}
              className={`flex flex-1 items-end gap-2 rounded-3xl py-1 pl-4 pr-1.5 ${t.inputBg}`}
            >
              <textarea
                ref={textareaRef}
                rows={1}
                value={inputText}
                onChange={handleTextareaChange}
                onKeyDown={handleKeyDown}
                placeholder={copy.placeholder}
                className="max-h-24 flex-1 resize-none bg-transparent py-1.5 text-sm leading-snug placeholder:opacity-60 focus:outline-none"
              />
              <button
                type="submit"
                disabled={!inputText.trim()}
                onPointerDown={(e) => e.preventDefault()}
                onMouseDown={(e) => e.preventDefault()}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#d98b3c] text-[#110d0a] transition hover:bg-[#e59a4d] disabled:opacity-30 active:scale-95"
                aria-label="Send"
              >
                <SendIcon />
              </button>
            </form>
          </div>
        </footer>

        {activeGame && !showGameOverlay && (
          <div className={`mx-3 mb-2 flex items-center justify-between rounded-2xl border border-[#d98b3c]/35 px-3 py-2 text-xs ${t.menuBg}`}>
            <span className="font-semibold">
              {activeGame.type === 'ludo' ? `🎲 ${copy.gameLudo}` : `🐍 ${copy.gameSnakes}`}
            </span>
            <button
              type="button"
              onClick={() => {
                if (activeGame.status === 'lobby' && me && !activeGame.players.includes(me.seat)) {
                  handleInviteOrJoinGame(activeGame.type === 'ludo' ? 'ludo' : 'snakes');
                } else {
                  setShowGameOverlay(true);
                  setGameUnreadCount(0);
                }
              }}
              className="rounded-full bg-[#d98b3c] px-3 py-1 text-[11px] font-bold text-[#110d0a]"
            >
              {activeGame.status === 'lobby' && me && !activeGame.players.includes(me.seat)
                ? copy.gameJoin
                : lang === 'en' ? 'Open Board' : 'বোর্ড খুলুন'}
            </button>
          </div>
        )}

        {activeGame && showGameOverlay && (
          activeGame.type === 'ludo' ? (
            <LudoBoard
              game={activeGame}
              mySeat={me?.seat}
              lang={lang}
              theme={theme}
              t={t}
              unreadCount={gameUnreadCount}
              toastText={gameToast}
              refillNeeded={teaFinished}
              onRoll={() => socketRef.current?.emit('game_roll')}
              onMoveToken={(tokenIdx) => socketRef.current?.emit('game_move_token', { tokenIdx })}
              onStart={() => socketRef.current?.emit('game_start')}
              onRematch={() => socketRef.current?.emit('game_rematch')}
              onClose={() => {
                if (activeGame.status === 'playing' || activeGame.status === 'lobby') {
                  socketRef.current?.emit('game_leave', { closeAll: false });
                } else {
                  socketRef.current?.emit('game_leave', { closeAll: true });
                }
                setShowGameOverlay(false);
              }}
              onOpenChat={() => {
                setShowGameOverlay(false);
                setGameUnreadCount(0);
              }}
              onOpenTeaDrawer={() => {
                openRefillDrawer();
              }}
            />
          ) : (
            <SnakeLaddersBoard
              game={activeGame}
              mySeat={me?.seat}
              lang={lang}
              theme={theme}
              t={t}
              unreadCount={gameUnreadCount}
              toastText={gameToast}
              refillNeeded={teaFinished}
              onRoll={() => socketRef.current?.emit('game_roll')}
              onStart={() => socketRef.current?.emit('game_start')}
              onRematch={() => socketRef.current?.emit('game_rematch')}
              onClose={() => {
                if (activeGame.status === 'playing' || activeGame.status === 'lobby') {
                  socketRef.current?.emit('game_leave', { closeAll: false });
                } else {
                  socketRef.current?.emit('game_leave', { closeAll: true });
                }
                setShowGameOverlay(false);
              }}
              onOpenChat={() => {
                setShowGameOverlay(false);
                setGameUnreadCount(0);
              }}
              onOpenTeaDrawer={() => {
                openRefillDrawer();
              }}
            />
          )
        )}

        {/* Facebook Lite স্টাইল অ্যাকশন ও রিঅ্যাকশন বটম-শিট (চ্যাট কার্ডের ভেতরে) */}
        {activeMsgMenu && (() => {
          const targetMsg = messages.find((m) => m.id === activeMsgMenu && m.type === 'chat');
          if (!targetMsg) return null;
          const isTargetMe = me && targetMsg.seat === me.seat;

          return (
            <div
              className="sheet-backdrop-anim absolute inset-0 z-40 flex items-end justify-center bg-black/45 backdrop-blur-[1.5px]"
              onClick={() => {
                setActiveMsgMenu(null);
              }}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className={`sheet-panel-anim w-full rounded-t-3xl border-t px-4 pt-2.5 pb-5 shadow-2xl ${t.modalBg}`}
              >
                <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-current opacity-20" />

                {/* ওপরের সারি: রিঅ্যাকশন + প্লাস বাটন */}
                <div className="mb-3.5 flex items-center justify-between gap-1 rounded-2xl border border-current/10 px-2 py-1.5">
                  <div className="flex flex-1 items-center justify-around">
                    {REACTION_EMOJIS.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => handleReaction(targetMsg.id, emoji)}
                        className="flex h-10 w-10 items-center justify-center rounded-full text-2xl transition hover:scale-125 hover:bg-[#d98b3c]/15 active:scale-95"
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEmojiPickerMsgId(targetMsg.id);
                      setActiveMsgMenu(null);
                    }}
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-current/15 transition hover:bg-[#d98b3c]/15 active:scale-95 ${t.inputBg} ${t.muted}`}
                    aria-label="More emojis"
                  >
                    <PlusIcon className="h-4 w-4" />
                  </button>
                </div>

                {/* নিচের সারি: কপি, রিপ্লাই, এডিট, আনসেন্ড */}
                <div className={`grid gap-2 ${isTargetMe ? 'grid-cols-4' : 'grid-cols-2'}`}>
                  <button
                    type="button"
                    onClick={() => handleCopyMessage(targetMsg.text)}
                    className={`flex flex-col items-center justify-center gap-1.5 rounded-2xl py-3 text-[11px] font-medium transition hover:text-[#d98b3c] active:scale-95 ${t.inputBg}`}
                  >
                    <CopyIcon className="h-4 w-4" />
                    <span>{copy.copyBtn}</span>
                  </button>

                  <button
                    type="button"
                    onPointerDown={(e) => e.preventDefault()}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setEditingMsg(null);
                      setReplyTo(targetMsg);
                      setActiveMsgMenu(null);
                      focusInputForReply();
                    }}
                    className={`flex flex-col items-center justify-center gap-1.5 rounded-2xl py-3 text-[11px] font-medium transition hover:text-[#d98b3c] active:scale-95 ${t.inputBg}`}
                  >
                    <ReplyIcon className="h-4 w-4" />
                    <span>{copy.reply}</span>
                  </button>

                  {isTargetMe && (
                    <button
                      type="button"
                      onClick={() => handleStartEdit(targetMsg)}
                      className={`flex flex-col items-center justify-center gap-1.5 rounded-2xl py-3 text-[11px] font-medium transition hover:text-[#d98b3c] active:scale-95 ${t.inputBg}`}
                    >
                      <EditIcon className="h-4 w-4" />
                      <span>{copy.editBtn}</span>
                    </button>
                  )}

                  {isTargetMe && (
                    <button
                      type="button"
                      onClick={() => handleUnsendMessage(targetMsg.id)}
                      className={`flex flex-col items-center justify-center gap-1.5 rounded-2xl py-3 text-[11px] font-medium text-[#e07a5f] transition hover:bg-[#e07a5f]/15 active:scale-95 ${t.inputBg}`}
                    >
                      <TrashIcon className="h-4 w-4" />
                      <span>{copy.unsendBtn}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })()}
      </div>

      {/* ইনস্ট্যান্ট বটম-শিট ইমোজি পিকার */}
      {emojiPickerMsgId && (
        <div
          className="sheet-backdrop-anim fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-[2px]"
          onClick={() => setEmojiPickerMsgId(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`sheet-panel-anim w-full max-w-[440px] rounded-t-3xl border-t px-4 pt-3 pb-5 shadow-2xl ${t.modalBg}`}
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-current opacity-20" />
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-bold text-[#d98b3c]">{copy.pickReaction}</span>
              <button
                type="button"
                onClick={() => setEmojiPickerMsgId(null)}
                className={`rounded-full p-1 ${t.muted}`}
                aria-label="Close"
              >
                <CloseIcon />
              </button>
            </div>
            <div className="cha-scroll grid max-h-[42dvh] grid-cols-8 gap-1.5 overflow-y-auto pr-1">
              {EXTRA_EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => handleReaction(emojiPickerMsgId, emoji)}
                  className="flex h-10 items-center justify-center rounded-xl text-xl transition hover:bg-[#d98b3c]/15 active:scale-90"
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Next Table কনফার্মেশন পপ-আপ */}
      {showNextModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          onClick={() => setShowNextModal(false)}
        >
          <div
            className={`w-full max-w-xs rounded-3xl p-6 text-center shadow-2xl ${t.modalBg}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-[#2a1f16] text-[#d98b3c]">
              <NextIcon className="h-5 w-5" />
            </div>
            <h3 className="mb-1 text-base font-bold">{copy.nextModalTitle}</h3>
            <p className={`mb-5 text-xs ${t.muted}`}>{copy.nextModalDesc}</p>
            <div className="flex gap-2">
              <button
                onClick={() => setShowNextModal(false)}
                className={`flex-1 rounded-full py-2.5 text-xs font-semibold transition ${t.inputBg}`}
              >
                {copy.stayBtn}
              </button>
              <button
                onClick={() => {
                  setShowNextModal(false);
                  setRefillTea(me?.tea || selectedTea || 'দুধ চা');
                  setRefillSnack(null);
                  setShowNewTableTeaModal(true);
                }}
                className="flex-1 rounded-full bg-[#d98b3c] py-2.5 text-xs font-semibold text-[#110d0a] transition hover:bg-[#e59a4d]"
              >
                {copy.confirmNextBtn}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* আড্ডার বিল / রসিদ (Exit Receipt Modal) */}
      {/* হোমে ফিরে যান / আড্ডা শেষ কনফার্মেশন পপ-আপ */}
      {exitIntent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          onClick={() => setExitIntent(null)}
        >
          <div
            className={`w-full max-w-xs rounded-3xl p-6 text-center shadow-2xl ${t.modalBg}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-[#2a1f16] text-[#d98b3c]">
              {exitIntent === 'home' ? (
                <HomeIcon className="h-5 w-5" />
              ) : (
                <LeaveIcon className="h-5 w-5" />
              )}
            </div>
            <h3 className="mb-1 text-base font-bold">
              {exitIntent === 'home' ? copy.exitModalTitleHome : copy.exitModalTitleEnd}
            </h3>
            <p className={`mb-5 text-xs ${t.muted}`}>{copy.exitModalDesc}</p>
            <div className="flex gap-2">
              <button
                onClick={() => setExitIntent(null)}
                className={`flex-1 rounded-full py-2.5 text-xs font-semibold transition ${t.inputBg}`}
              >
                {copy.stayBtn}
              </button>
              <button
                onClick={confirmExitToReceipt}
                className="flex-1 rounded-full bg-[#d98b3c] py-2.5 text-xs font-semibold text-[#110d0a] transition hover:bg-[#e59a4d]"
              >
                {copy.confirmExitBtn}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* আড্ডার হিসাব / রশিদ মোডাল */}
      {showEndChatModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          onClick={() => {
            setShowEndChatModal(false);
            handleBackToHomeDirect();
          }}
        >
          <div
            className="w-full max-w-xs flex flex-col gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className={`rounded-3xl border px-5 py-6 text-center shadow-2xl ${t.cardBg}`}
            >
              <div className="mb-1 flex items-center justify-center gap-2">
                <TeaCupEmblem className={`h-7 w-7 ${t.accentText}`} />
                <h3 className="text-xl font-bold tracking-tight">
                  {copy.brandTitle}
                </h3>
              </div>
              <p className={`mb-4 text-xs ${t.muted}`}>{copy.receiptSubtitle}</p>

              <div className="border-t border-current/12 pt-4 pb-4 space-y-2.5 text-[13px]">
                <div className="flex items-center justify-between gap-2">
                  <span className={t.muted}>{copy.receiptTime}</span>
                  <span className="font-semibold">{copy.receiptMin(fmtNum(receiptDurationMin))}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className={t.muted}>{copy.receiptTea}</span>
                  <span className="font-semibold">{copy.receiptCups(fmtNum(sessionStats.cups || 1))}</span>
                </div>
                {Object.entries(sessionStats.snacks || {}).length > 0 ? (
                  Object.entries(sessionStats.snacks || {}).map(([name, count]) => (
                    <div key={name} className="flex items-center justify-between gap-2">
                      <span className={t.muted}>{fmtItem(name, lang)}</span>
                      <span className="font-semibold">
                        {fmtNum(count)}{lang === 'bn' ? 'টি' : 'x'}
                      </span>
                    </div>
                  ))
                ) : (
                  <div className="flex items-center justify-between gap-2">
                    <span className={t.muted}>{copy.receiptSnack}</span>
                    <span className="font-semibold">{copy.receiptOnlyTea}</span>
                  </div>
                )}
                <div className="flex items-center justify-between gap-2">
                  <span className={t.muted}>{copy.receiptGuests}</span>
                  <span className="font-semibold">{copy.receiptPeople(fmtNum(receiptGuestsCount))}</span>
                </div>
              </div>

              <div className="border-t border-current/12 pt-3.5">
                <div className="flex items-center justify-between text-sm font-bold">
                  <span>{copy.receiptTotalBill}</span>
                  <span className={theme === 'light' ? 'text-[#b86b24]' : 'text-[#e5a663]'}>
                    {copy.receiptZeroTaka}
                  </span>
                </div>

                <p className={`mt-4 text-[13px] italic ${theme === 'light' ? 'text-[#b86b24]' : 'text-[#e5a663]'}`}>
                  {copy.receiptQuote}
                </p>
                <p className={`mt-2 text-[11px] tracking-wide ${t.muted}`}>
                  chachokro.vercel.app
                </p>
              </div>
            </div>

            <button
              onClick={handleDownloadReceipt}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#d98b3c] py-3 text-sm font-bold text-[#110d0a] shadow-[0_6px_24px_rgba(217,139,60,0.3)] transition hover:bg-[#e59a4d] active:scale-[0.98]"
            >
              <DownloadIcon className="h-4 w-4" />
              <span>{copy.receiptSaveBtn}</span>
            </button>

            <button
              onClick={() => {
                setShowEndChatModal(false);
                handleBackToHomeDirect();
              }}
              className={`w-full rounded-2xl border border-current/12 py-2.5 text-xs font-semibold transition active:scale-[0.98] ${t.modalBg}`}
            >
              {copy.receiptGoHomeBtn}
            </button>
          </div>
        </div>
      )}

      {/* New Table চা ও টা সিলেকশন পপ-আপ */}
      {showNewTableTeaModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          onClick={() => setShowNewTableTeaModal(false)}
        >
          <div
            className={`w-full max-w-xs rounded-3xl p-6 text-center shadow-2xl ${t.modalBg}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-2 flex justify-center">
              <TeaCupEmblem className={`h-9 w-9 ${t.accentText}`} />
            </div>
            <h3 className="mb-1 text-base font-bold">{copy.newTableTeaTitle}</h3>
            <p className={`mb-4 text-xs ${t.muted}`}>{copy.newTableTeaDesc}</p>

            <div className="mb-3 grid grid-cols-2 gap-1.5">
              {TEA_OPTIONS.map((teaName) => (
                <button
                  key={teaName}
                  onClick={() => setRefillTea(teaName)}
                  className={`rounded-full py-2 text-xs font-semibold transition ${
                    refillTea === teaName
                      ? t.optionActive
                      : `${t.inputBg} ${t.muted} border border-current/10`
                  }`}
                >
                  {fmtItem(teaName, lang)}
                </button>
              ))}
            </div>

            <p className={`mb-1.5 text-[10.5px] ${t.muted}`}>{copy.snackPrompt}</p>
            <div className="mb-1.5 grid grid-cols-3 gap-1.5">
              {SNACK_OPTIONS.map((snack) => (
                <button
                  key={snack}
                  onClick={() => setRefillSnack(snack)}
                  className={`rounded-full py-1.5 text-[10.5px] font-medium transition ${
                    refillSnack === snack
                      ? t.optionActive
                      : `${t.inputBg} ${t.muted} border border-current/10`
                  }`}
                >
                  {fmtItem(snack, lang)}
                </button>
              ))}
            </div>
            <button
              onClick={() => setRefillSnack(null)}
              className={`mb-4 rounded-full px-3.5 py-1 text-[10.5px] font-medium transition ${
                refillSnack === null
                  ? t.optionActive
                  : `${t.inputBg} ${t.muted} border border-current/10`
              }`}
            >
              {copy.noSnack}
            </button>

            <button
              onClick={() => confirmNextTable(refillTea, refillSnack)}
              className="w-full rounded-full bg-[#d98b3c] py-2.5 text-xs font-bold text-[#110d0a] transition hover:bg-[#e59a4d]"
            >
              {copy.joinBtn}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}