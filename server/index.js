const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

const app = express();
app.use(cors());

const server = http.createServer(app);
const ALLOWED_ORIGINS = [
  'https://chachokro.vercel.app',
  'http://localhost:3000'
];

const io = new Server(server, {
  cors: {
    origin: ALLOWED_ORIGINS,
    methods: ['GET', 'POST']
  },
  pingInterval: 10000,
  pingTimeout: 8000
});

// ========================
// কনস্ট্যান্ট ও স্টেট
// ========================
const MAX_SEATS = 4;
const OFFLINE_CLEANUP_MS = 15 * 60 * 1000; // ১৫ মিনিট টানা অফলাইন থাকলে চুপচাপ সিট খালি হবে
const VALID_SNACKS = ['বিস্কুট', 'টোস্ট', 'সিঙ্গারা', 'সিগারেট'];

const tables = new Map();
const tableTopicDecks = new Map();
const tablePollDecks = new Map();
const offlineTimers = new Map();

let tableCounter = 1;
let totalVisitsSinceStart = 0;
const activeClients = new Map(); // clientId -> Set of socket.id

// ========================
// হেলপার ফাংশন
// ========================
function getBDTime() {
  return new Date().toLocaleTimeString('en-US', {
    timeZone: 'Asia/Dhaka',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true
  });
}

function normalizeSnack(snack) {
  if (!snack || snack === 'আর কিছু না মামা' || snack === 'none') return null;
  return VALID_SNACKS.includes(snack) ? snack : null;
}

function formatOrderText(tea, snack) {
  return snack ? `${tea} ও ${snack}` : tea;
}

const SEVERE_BAD_WORDS = ['চুদ', 'খানকি', 'মাগি'];

function filterText(text) {
  let clean = text;
  SEVERE_BAD_WORDS.forEach((word) => {
    const regex = new RegExp(`(^|\\s)${word}(\\s|$|[.,!?])`, 'gi');
    clean = clean.replace(regex, (match, p1, p2) => `${p1}***${p2}`);
  });
  return clean;
}

const ANYTIME_TOPICS = [
  'দুধ চা নাকি রং চা? আর চিনি কতটুকু পছন্দ করেন?',
  'চায়ের সাথে আপনার কাছে কোনটা বেশি জমে? বিস্কুট, টোস্ট, কেক, নাকি শুধুই চা?',
  'চা নাকি কফি—কোনটা ছাড়া আপনার দিন ঠিকঠাক শুরু হয় না?',
  'জীবনে খাওয়া সবচেয়ে ভালো চায়ের দোকানের কোনো গল্প আছে?',
  'কাচ্চি নাকি তেহারি—আপনার ভোট কোন দিকে?',
  'ফুচকা নাকি চটপটি? আর টকটা কেমন পছন্দ করেন?',
  'এমন একটা খাবারের নাম বলুন যেটা সবাই খুব পছন্দ করে, কিন্তু আপনার একদমই ভালো লাগে না।',
  'হুট করে খুব খিদে লাগলে সাধারণত কী খান?',
  'ছোটবেলার কোন জিনিসটা এখন সবচেয়ে বেশি মনে পড়ে?',
  'স্কুল-কলেজ পালিয়ে কখনো ধরা খেয়েছেন?',
  'আগে লোডশেডিং হলে কী করতেন? এখন তো কারেন্ট গেলেও সবাই ফোনেই থাকে।',
  'ছোটবেলার কোন কার্টুনটা এখনও দেখতে মন চায়?',
  'পাহাড় নাকি সমুদ্র? হঠাৎ ছুটি পেলে কোনদিকে যাবেন?',
  'বৃষ্টি নামলে আপনার কী করতে ইচ্ছা করে?',
  'ঢাকার জ্যামে আটকে থাকলে সময় কাটান কীভাবে?',
  'ফ্রি প্লেনের টিকিট পেলে কালকেই কোন দেশে যেতেন?',
  'এমন একটা জায়গার নাম বলুন যেখানে বারবার গেলেও বিরক্ত লাগে না।',
  'এই মুহূর্তে আপনার মাথায় কোন গানটা ঘুরছে?',
  'এমন একটা মুভি বা নাটক বলুন যেটা যতবার দেখেন ভালো লাগে।',
  'শেষ কোন সিনেমা বা সিরিজ দেখে সত্যিই মন খারাপ হয়ে গিয়েছিল?',
  'হুমায়ূন আহমেদের কোন চরিত্রটা আপনার সবচেয়ে ভালো লাগে?',
  'হঠাৎ ১০ কোটি টাকা পেলে কাল সকালে প্রথম কাজটা কী করবেন?',
  'মানুষের মন পড়তে পারলে ভালো হতো, নাকি অদৃশ্য হতে পারলে?',
  'ভবিষ্যৎ দেখার সুযোগ পেলে কি দেখবেন, নাকি সারপ্রাইজই রাখবেন?',
  'সারাজীবন শুধু একটা খাবার খেয়ে থাকতে হলে কোনটা বেছে নেবেন?',
  'জীবনের সবচেয়ে অদ্ভুত বা মজার অভিজ্ঞতাটা কী?',
  'নিজের কোন অভ্যাসটা অনেক চেষ্টা করেও বদলাতে পারছেন না?',
  'মন খারাপ হলে সাধারণত কী করেন?',
  'পড়াশোনা বা কাজের বাইরে ফ্রি টাইমে কী করতে ভালো লাগে?',
  'একা থাকতে বেশি শান্তি লাগে, নাকি মানুষের সাথে আড্ডায়?',
  'একটা ছোট ভুল বলুন যেটা করে পরে অনেক কিছু শিখেছেন।',
  'পাঁচ বছর আগের নিজেকে একটা কথা বলার সুযোগ পেলে কী বলতেন?'
];

const MORNING_TOPICS = [
  'আজকের সকালটা কেমন শুরু হলো?',
  'সকালে নাস্তায় কী খেলেন, নাকি এখনও খাননি?',
  'সকালবেলা ঘুম থেকে উঠতে আপনার কেমন কষ্ট হয়?'
];

const AFTERNOON_TOPICS = [
  'আজকের দিনটা এখন পর্যন্ত কেমন যাচ্ছে?',
  'দুপুরের খাওয়া হয়েছে? কী দিয়ে খেলেন?',
  'বিকেলের চায়ের আড্ডাটা সাধারণত কোথায় জমে?'
];

const NIGHT_TOPICS = [
  'সারাদিন কেমন গেল?',
  'আজকে তাড়াতাড়ি ঘুমাবেন, নাকি আরও কিছুক্ষণ জাগার প্ল্যান আছে?',
  'রাতের বেলা একা বসে সাধারণত কী করতে ভালো লাগে?'
];

const POLL_TOPICS = [
  { question: 'কাচ্চি নাকি তেহারি?', options: ['কাচ্চি', 'তেহারি'] },
  { question: 'পাহাড় নাকি সমুদ্র?', options: ['পাহাড়', 'সমুদ্র'] },
  { question: 'দুধ চা নাকি রং চা?', options: ['দুধ চা', 'রং চা'] },
  { question: 'ফুচকা নাকি চটপটি?', options: ['ফুচকা', 'চটপটি'] },
  { question: 'বৃষ্টিতে কোনটা বেশি জমে?', options: ['খিচুড়ি', 'চা ও টা'] },
  { question: 'ভোরের মানুষ নাকি রাতজাগা?', options: ['ভোরের মানুষ', 'রাতজাগা'] },
  { question: 'একাই শান্তি নাকি দলবল নিয়ে আড্ডা?', options: ['একাই শান্তি', 'দলবল নিয়ে'] },
  { question: 'চা নাকি কফি?', options: ['চা', 'কফি'] },
  { question: 'হুমায়ূন আহমেদের কোনটা সেরা?', options: ['হিমু', 'মিসির আলী'] },
  { question: 'শীত নাকি বর্ষা?', options: ['শীত', 'বর্ষা'] }
];

function getTimeBasedTopics() {
  const hourStr = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Dhaka',
    hour: 'numeric',
    hour12: false
  }).format(new Date());
  const hour = parseInt(hourStr, 10) % 24;

  if (hour >= 5 && hour < 12) return MORNING_TOPICS;
  if (hour >= 12 && hour < 18) return AFTERNOON_TOPICS;
  return NIGHT_TOPICS;
}

function getNextTopicForTable(tableId) {
  let deck = tableTopicDecks.get(tableId);
  if (!deck || deck.length === 0) {
    deck = [...ANYTIME_TOPICS, ...getTimeBasedTopics()];
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    tableTopicDecks.set(tableId, deck);
  }
  return deck.pop();
}

function getNextPollForTable(tableId) {
  let deck = tablePollDecks.get(tableId);
  if (!deck || deck.length === 0) {
    deck = [...POLL_TOPICS];
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    tablePollDecks.set(tableId, deck);
  }
  return deck.pop();
}

function getUniqueOnlineCount() {
  return activeClients.size;
}

function broadcastOnlineCount() {
  io.emit('online_count', getUniqueOnlineCount());
}

function findOrCreateTable(excludeTableId = null) {
  for (const [tableId, members] of tables.entries()) {
    if (tableId !== excludeTableId && members.length < MAX_SEATS) {
      return tableId;
    }
  }
  const newTableId = `table_${tableCounter++}`;
  tables.set(newTableId, []);
  return newTableId;
}

function getAvailableSeat(members) {
  const takenSeats = members.map((m) => m.seat);
  for (let i = 1; i <= MAX_SEATS; i++) {
    if (!takenSeats.includes(i)) return i;
  }
  return 1;
}

function clearOfflineTimer(tableId, seat) {
  const key = `${tableId}_${seat}`;
  if (offlineTimers.has(key)) {
    clearTimeout(offlineTimers.get(key));
    offlineTimers.delete(key);
  }
}

function clearTableDecks(tableId) {
  tableTopicDecks.delete(tableId);
  tablePollDecks.delete(tableId);
}

// ক্লায়েন্টে পাঠানোর জন্য মেম্বার লিস্টের নিরাপদ কপি
function serializeMembers(members) {
  return members.map(({ id, seat, tea, snack, online }) => ({
    id,
    seat,
    tea,
    snack: snack || null,
    online: online !== false
  }));
}

// ========================
// HTTP এন্ডপয়েন্ট
// ========================
app.get('/stats', (req, res) => {
  res.json({
    onlineUsers: getUniqueOnlineCount(),
    activeTables: tables.size,
    totalVisitsSinceStart
  });
});

// ========================
// Socket.io ইভেন্ট
// ========================
io.on('connection', (socket) => {
  let currentTableId = null;
  const clientId = socket.handshake?.auth?.clientId || socket.id;
  if (!activeClients.has(clientId)) {
    activeClients.set(clientId, new Set());
  }
  activeClients.get(clientId).add(socket.id);
  broadcastOnlineCount();

  const joinTable = (tea = 'দুধ চা', snack = null, excludeTableId = null) => {
    totalVisitsSinceStart++;
    currentTableId = findOrCreateTable(excludeTableId);
    const members = tables.get(currentTableId);
    const seat = getAvailableSeat(members);
    const cleanSnack = normalizeSnack(snack);

    const newUser = { id: socket.id, seat, tea, snack: cleanSnack, online: true };
    members.push(newUser);
    socket.join(currentTableId);

    const payload = serializeMembers(members);
    socket.emit('joined', { me: newUser, members: payload, tableId: currentTableId });
    socket.to(currentTableId).emit('members_updated', { members: payload });
    io.to(currentTableId).emit('system_message', {
      id: `sys_${Date.now()}_${Math.random()}`,
      action: 'join',
      seat,
      tea,
      snack: cleanSnack,
      text: `অতিথি ${seat} টেবিলে বসেছেন (${formatOrderText(tea, cleanSnack)})`
    });
  };

  // নিজে থেকে টেবিল ছাড়া (Next / End Chat / Home)
  const leaveTableExplicitly = () => {
    if (!currentTableId || !tables.has(currentTableId)) return;
    const leavingTableId = currentTableId;
    const members = tables.get(leavingTableId);
    const leavingUser = members.find((m) => m.id === socket.id);

    socket.leave(leavingTableId);
    currentTableId = null;

    if (!leavingUser) return;

    clearOfflineTimer(leavingTableId, leavingUser.seat);
    const updatedMembers = members.filter((m) => m.id !== socket.id);

    if (updatedMembers.length === 0) {
      tables.delete(leavingTableId);
      clearTableDecks(leavingTableId);
      return;
    }

    tables.set(leavingTableId, updatedMembers);
    const payload = serializeMembers(updatedMembers);

    // সাথে সাথে সিট খালি করা ও typing/network ক্লিন করা
    io.to(leavingTableId).emit('members_updated', { members: payload });
    io.to(leavingTableId).emit('user_typing', { seat: leavingUser.seat, isTyping: false });
    io.to(leavingTableId).emit('network_status', { seat: leavingUser.seat, unstable: false });
    io.to(leavingTableId).emit('system_message', {
      id: `sys_${Date.now()}_${Math.random()}`,
      action: 'leave',
      seat: leavingUser.seat,
      text: `অতিথি ${leavingUser.seat} টেবিল থেকে উঠে গেছেন`
    });
  };

  // ফোন লক / চার্জে রাখা / সাময়িক নেটওয়ার্ক ড্রপ (উঠে গেছেন মেসেজ যাবে না)
  const markUserOffline = () => {
    if (!currentTableId || !tables.has(currentTableId)) return;
    const tableId = currentTableId;
    const members = tables.get(tableId);
    const user = members.find((m) => m.id === socket.id);

    currentTableId = null;
    if (!user) return;

    user.online = false;
    const payload = serializeMembers(members);

    io.to(tableId).emit('members_updated', { members: payload });
    io.to(tableId).emit('user_typing', { seat: user.seat, isTyping: false });
    io.to(tableId).emit('network_status', { seat: user.seat, unstable: false });

    // অনেকক্ষণ (১৫ মিনিট) না ফিরলে মেমোরি বাঁচাতে চুপচাপ সিট খালি করে দেওয়া
    clearOfflineTimer(tableId, user.seat);
    const timer = setTimeout(() => {
      offlineTimers.delete(`${tableId}_${user.seat}`);
      const latestMembers = tables.get(tableId);
      if (!latestMembers) return;

      const target = latestMembers.find((m) => m.seat === user.seat);
      if (target && target.online === false) {
        const remaining = latestMembers.filter((m) => m.seat !== user.seat);
        if (remaining.length === 0) {
          tables.delete(tableId);
          clearTableDecks(tableId);
        } else {
          tables.set(tableId, remaining);
          io.to(tableId).emit('members_updated', { members: serializeMembers(remaining) });
        }
      }
    }, OFFLINE_CLEANUP_MS);

    offlineTimers.set(`${tableId}_${user.seat}`, timer);
  };

  socket.on('join_table', ({ tea = 'দুধ চা', snack = null } = {}) => {
    if (currentTableId) leaveTableExplicitly();
    joinTable(tea, snack, null);
  });

  socket.on('reconnect_table', ({ tableId, seat, tea = 'দুধ চা', snack = null } = {}) => {
    if (currentTableId) leaveTableExplicitly();
    if (!tableId || !tables.has(tableId)) {
      joinTable(tea, snack, null);
      return;
    }

    const members = tables.get(tableId);
    const cleanSnack = normalizeSnack(snack);
    clearOfflineTimer(tableId, seat);

    // আগে থেকেই এই সিটে থাকলে (offline থেকে ফিরলে) চুপচাপ online: true করে দাও
    const existingMember = members.find((m) => m.seat === seat);
    if (existingMember && existingMember.online === false) {
      existingMember.id = socket.id;
      existingMember.online = true;
      existingMember.tea = tea || existingMember.tea;
      existingMember.snack = cleanSnack ?? existingMember.snack ?? null;
      currentTableId = tableId;
      socket.join(currentTableId);

      const payload = serializeMembers(members);
      socket.emit('joined', { me: existingMember, members: payload, tableId: currentTableId });
      socket.to(currentTableId).emit('members_updated', { members: payload });
      io.to(currentTableId).emit('network_status', { seat: existingMember.seat, unstable: false });
      return;
    }

    // সিট খালি থাকলে নতুন করে বসাও
    if (members.length < MAX_SEATS) {
      const targetSeat = existingMember ? getAvailableSeat(members) : seat;
      const user = { id: socket.id, seat: targetSeat, tea, snack: cleanSnack, online: true };
      members.push(user);
      currentTableId = tableId;
      socket.join(currentTableId);

      const payload = serializeMembers(members);
      socket.emit('joined', { me: user, members: payload, tableId: currentTableId });
      socket.to(currentTableId).emit('members_updated', { members: payload });
      io.to(currentTableId).emit('network_status', { seat: targetSeat, unstable: false });
      return;
    }

    joinTable(tea, snack, null);
  });

  socket.on('next_table', ({ tea = 'দুধ চা', snack = null } = {}) => {
    const oldTableId = currentTableId;
    if (currentTableId) leaveTableExplicitly();
    joinTable(tea, snack, oldTableId);
  });

  socket.on('send_message', ({ text, replyTo = null }) => {
    if (!currentTableId || !tables.has(currentTableId)) return;
    const rawText = (text || '').trim();
    if (!rawText) return;

    const members = tables.get(currentTableId);
    const sender = members.find((m) => m.id === socket.id);
    if (!sender) return;

    io.to(currentTableId).emit('receive_message', {
      id: `msg_${Date.now()}_${Math.random()}`,
      seat: sender.seat,
      tea: sender.tea,
      text: filterText(rawText),
      replyTo,
      reactions: {},
      time: getBDTime()
    });
  });

  socket.on('typing', ({ isTyping }) => {
    if (!currentTableId || !tables.has(currentTableId)) return;
    const members = tables.get(currentTableId);
    const user = members.find((m) => m.id === socket.id);
    if (!user) return;
    socket.to(currentTableId).emit('user_typing', {
      seat: user.seat,
      isTyping: Boolean(isTyping)
    });
  });

  socket.on('send_icebreaker', ({ kind } = {}) => {
    if (!currentTableId || !tables.has(currentTableId)) return;
    const members = tables.get(currentTableId);
    const sender = members.find((m) => m.id === socket.id);
    if (!sender) return;

    const shouldSendPoll = kind === 'poll' || (kind !== 'topic' && Math.random() < 0.45);
    if (shouldSendPoll) {
      const poll = getNextPollForTable(currentTableId);
      io.to(currentTableId).emit('receive_poll', {
        id: `poll_${Date.now()}_${Math.random()}`,
        seat: sender.seat,
        question: poll.question,
        options: poll.options,
        votes: {},
        time: getBDTime()
      });
      return;
    }

    const topic = getNextTopicForTable(currentTableId);
    io.to(currentTableId).emit('system_message', {
      id: `sys_${Date.now()}_${Math.random()}`,
      text: `💡 আড্ডার টপিক: ${topic}`
    });
  });

  socket.on('vote_poll', ({ pollId, optionIndex }) => {
    if (!currentTableId || !tables.has(currentTableId)) return;
    const members = tables.get(currentTableId);
    const user = members.find((m) => m.id === socket.id);
    if (!user) return;

    if (typeof optionIndex !== 'number' || optionIndex < 0) return;

    io.to(currentTableId).emit('poll_updated', {
      pollId,
      optionIndex,
      seat: user.seat
    });
  });

  socket.on('toggle_reaction', ({ messageId, emoji }) => {
    if (!currentTableId || !tables.has(currentTableId)) return;
    const members = tables.get(currentTableId);
    const user = members.find((m) => m.id === socket.id);
    if (!user) return;

    io.to(currentTableId).emit('reaction_updated', {
      messageId,
      emoji,
      seat: user.seat
    });
  });

  socket.on('refill_tea', ({ tea, snack = null }) => {
    if (!currentTableId || !tables.has(currentTableId)) return;
    const members = tables.get(currentTableId);
    const user = members.find((m) => m.id === socket.id);
    if (!user) return;

    const cleanSnack = normalizeSnack(snack);
    user.tea = tea;
    user.snack = cleanSnack;

    io.to(currentTableId).emit('members_updated', { members: serializeMembers(members) });
    io.to(currentTableId).emit('system_message', {
      id: `sys_${Date.now()}_${Math.random()}`,
      action: 'refill',
      seat: user.seat,
      tea,
      snack: cleanSnack,
      text: cleanSnack
        ? `অতিথি ${user.seat} এক কাপ ${tea} ও সাথে ${cleanSnack} রিফিল করলেন ☕`
        : `অতিথি ${user.seat} এক কাপ ${tea} রিফিল করলেন ☕`
    });
  });

  socket.on('order_snack', ({ snack }) => {
    if (!currentTableId || !tables.has(currentTableId)) return;
    const members = tables.get(currentTableId);
    const user = members.find((m) => m.id === socket.id);
    if (!user) return;

    const cleanSnack = normalizeSnack(snack);
    if (!cleanSnack) return;

    user.snack = cleanSnack;
    io.to(currentTableId).emit('members_updated', { members: serializeMembers(members) });
    io.to(currentTableId).emit('system_message', {
      id: `sys_${Date.now()}_${Math.random()}`,
      action: 'snack',
      seat: user.seat,
      snack: cleanSnack,
      text: `অতিথি ${user.seat} সাথে ${cleanSnack} নিলেন`
    });
  });

  socket.on('leave_table', () => leaveTableExplicitly());

  socket.on('disconnect', () => {
    const sockets = activeClients.get(clientId);
    if (sockets) {
      sockets.delete(socket.id);
      if (sockets.size === 0) activeClients.delete(clientId);
    }
    markUserOffline();
    setTimeout(broadcastOnlineCount, 200);
  });
});

const PORT = process.env.PORT || 4000;
server.listen(PORT, () => {
  console.log(`Chayer Adda server running on http://localhost:${PORT}`);
});