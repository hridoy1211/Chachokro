const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

const {
  ANYTIME_TOPICS,
  MORNING_TOPICS,
  AFTERNOON_TOPICS,
  NIGHT_TOPICS,
  FUNNY_POLLS,
  CASUAL_POLLS
} = require('./topics');

const {
  createOrJoinGame,
  startGame,
  executeRoll,
  executeLudoMove,
  leaveGame,
  scheduleDisconnectLeave,
  cancelDisconnectLeave,
  rematchGame,
  getGameForTable,
  clearGameForTable
} = require('./games');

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
const MAX_TABLE_HISTORY = 50;
const MAX_MESSAGE_LENGTH = 500;
const OFFLINE_CLEANUP_MS = 4 * 60 * 1000; // ৪ মিনিট টানা অফলাইন থাকলে চুপচাপ সিট খালি হবে
const VALID_TEAS = ['দুধ চা', 'রং চা', 'মালাই চা', 'লেবু চা'];
const VALID_SNACKS = ['বিস্কুট', 'টোস্ট', 'সিঙ্গারা', 'সিগারেট', 'পাউরুটি', 'পান'];

function isValidEmoji(str) {
  if (typeof str !== 'string') return false;
  const trimmed = str.trim();
  if (!trimmed || trimmed.length > 16) return false;
  return /(?:\p{Extended_Pictographic}|\p{Regional_Indicator}{2})/u.test(trimmed);
}

const tables = new Map();
const tableMessages = new Map();
const tableTopicDecks = new Map();
const tableTopicHistory = new Map();
const tableFunnyPollDecks = new Map();
const tableCasualPollDecks = new Map();
const tablePollHistory = new Map();
const tablePollTurn = new Map();
const offlineTimers = new Map();
let tableCounter = 1;
let guestCounter = 1;
let msgSeq = 1;
let totalVisitsSinceStart = 0;
const activeClients = new Map(); // clientId -> Set of socket.id
const ipConnections = new Map(); // ip -> count
const MAX_CONN_PER_IP = 10;

function getClientIp(socket) {
  const forwarded = socket.handshake.headers['x-forwarded-for'];
  if (forwarded) return String(forwarded).split(',')[0].trim();
  return socket.handshake.address || 'unknown';
}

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

function normalizeTea(tea) {
  return VALID_TEAS.includes(tea) ? tea : 'দুধ চা';
}

function normalizeSnack(snack) {
  if (!snack || snack === 'আর কিছু না মামা' || snack === 'none') return null;
  return VALID_SNACKS.includes(snack) ? snack : null;
}

function formatOrderText(tea, snack) {
  return snack ? `${tea} ও ${snack}` : tea;
}

const SEVERE_BAD_WORDS = ['চুদ', 'খানকি', 'মাগি'];

function normalizeBengaliDigits(str = '') {
  const bnDigits = '০১২৩৪৫৬৭৮৯';
  return str.replace(/[০-৯]/g, (d) => bnDigits.indexOf(d).toString());
}

const WORD_TO_DIGIT = {
  // 0
  zero: '0', jiro: '0', jero: '0', zeroo: '0', shunno: '0', shunnoo: '0', sunno: '0', oh: '0',
  'জিরো': '0', 'শূন্য': '0', 'শুন্য': '0',
  // 1
  one: '1', oan: '1', wan: '1', on: '1', ek: '1',
  'ওয়ান': '1', 'ওয়ান': '1', 'এক': '1',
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
  'সিক্স': '6', 'ছয়': '6', 'ছয়': '6',
  // 7
  seven: '7', seben: '7', saven: '7', sebn: '7', saat: '7', sat: '7',
  'সেভেন': '7', 'সাত': '7',
  // 8
  eight: '8', eit: '8', aight: '8', ate: '8', aat: '8', at: '8',
  'এইট': '8', 'আট': '8',
  // 9
  nine: '9', nain: '9', nai: '9', noy: '9', noi: '9',
  'নাইন': '9', 'নাই': '9', 'নয়': '9', 'নয়': '9'
};

const MULTIPLIER_WORDS = {
  double: 2, dabol: 2, dabl: 2, dubol: 2, 'ডাবল': 2,
  triple: 3, tripol: 3, tripl: 3, 'ট্রিপল': 3
};

const ROMAN_DIGIT_TOKENS = new Set([
  '0', 'i', 'ii', 'iii', 'iiii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x', 'xi'
]);

function containsRestrictedContact(rawText = '') {
  const normalized = normalizeBengaliDigits(rawText.toLowerCase());
  if (SEVERE_BAD_WORDS.some((word) => normalized.includes(word))) {
    return 'অশালীন বা আপত্তিকর শব্দ ব্যবহার করা যাবে না।';
  }
  const strippedAll = normalized.replace(/[\s\-._()[\],/:;+]+/g, '');

  // ১. বাংলাদেশি মোবাইল (+880, 880, 01..., অথবা শুরুর 0 ছাড়া 1797942433)
  const bdMobileRegex = /(?:880?|00880?)?1[3-9]\d{8}/;
  if (bdMobileRegex.test(strippedAll)) {
    return 'প্রাইভেসির জন্য ফোন নম্বর শেয়ার করা যাবে না।';
  }

  // ২. ল্যান্ডলাইন বা ৯+ লাগাতার ডিজিট
  const landlineOrLongDigits = /(?:0[2-9]\d{6,9}|\d{9,})/;
  if (landlineOrLongDigits.test(strippedAll)) {
    return 'প্রাইভেসির জন্য ফোন নম্বর শেয়ার করা যাবে না।';
  }

  // ৩. ওয়ার্ড / বাংলিশ / বাংলা সংখ্যা-শব্দ ও রোমান সংখ্যা চেক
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
    if (ROMAN_DIGIT_TOKENS.has(token)) {
      romanRun += 1;
      if (romanRun > maxRomanRun) maxRomanRun = romanRun;
    } else {
      romanRun = 0;
    }

    if (MULTIPLIER_WORDS[token]) {
      pendingMultiplier = MULTIPLIER_WORDS[token];
      continue;
    }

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
      if (gapWords > 2) {
        currentCluster = 0;
      }
    }
  }

  if (maxDigitCluster >= 7 || maxRomanRun >= 6) {
    return 'প্রাইভেসির জন্য ফোন নম্বর শেয়ার করা যাবে না।';
  }

  // ৪. লিংক ও সোশ্যাল মিডিয়া চেক
  const linkRegex = /(https?:\/\/|www\.|fb\s*\.\s*com|facebook\s*\.\s*com|instagram\s*\.\s*com|instagr\s*\.\s*am|wa\s*\.\s*me|t\s*\.\s*me|linkedin\s*\.\s*com|youtu\s*\.\s*be|youtube\s*\.\s*com|tiktok\s*\.\s*com|twitter\s*\.\s*com|x\s*\.\s*com|\.\s*(?:com|net|org|me|io|bd|xyz|info)\b)/i;
  if (linkRegex.test(normalized)) {
    return 'প্রাইভেসির জন্য কোনো লিংক বা সোশ্যাল মিডিয়া শেয়ার করা যাবে না।';
  }

  return null;
}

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

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const TOPIC_HISTORY_GAP = 15;
const POLL_HISTORY_GAP = 18;

function refillDeck(pool, recentList) {
  const recentSet = new Set(recentList);
  const fresh = pool.filter((item) => {
    const key = typeof item === 'string' ? item : item.question;
    return !recentSet.has(key);
  });
  return shuffleArray(fresh.length > 0 ? fresh : pool);
}

function getNextTopicForTable(tableId) {
  const fullPool = [...ANYTIME_TOPICS, ...getTimeBasedTopics()];
  if (!tableTopicHistory.has(tableId)) tableTopicHistory.set(tableId, []);
  const history = tableTopicHistory.get(tableId);

  let deck = tableTopicDecks.get(tableId);
  if (!deck || deck.length === 0) {
    deck = refillDeck(fullPool, history);
    tableTopicDecks.set(tableId, deck);
  }

  const nextTopic = deck.pop();
  if (nextTopic) {
    history.push(nextTopic);
    if (history.length > TOPIC_HISTORY_GAP) history.shift();
  }
  return nextTopic;
}

function getNextPollForTable(tableId) {
  if (!tablePollHistory.has(tableId)) tablePollHistory.set(tableId, []);
  const history = tablePollHistory.get(tableId);

  const turn = tablePollTurn.get(tableId) || 0;
  tablePollTurn.set(tableId, turn + 1);

  // প্রতি ৩টা পোলের সাইকেলে: ০ ও ১ নম্বর = FUNNY_POLLS, ২ নম্বর = CASUAL_POLLS
  const isFunnyTurn = turn % 3 < 2;
  const deckMap = isFunnyTurn ? tableFunnyPollDecks : tableCasualPollDecks;
  const sourcePool = isFunnyTurn ? FUNNY_POLLS : CASUAL_POLLS;

  let deck = deckMap.get(tableId);
  if (!deck || deck.length === 0) {
    deck = refillDeck(sourcePool, history);
    deckMap.set(tableId, deck);
  }

  const nextPoll = deck.pop();
  if (nextPoll) {
    history.push(nextPoll.question);
    if (history.length > POLL_HISTORY_GAP) history.shift();
  }
  return nextPoll;
}

function getUniqueOnlineCount() {
  return activeClients.size;
}

let lastBroadcastCount = -1;
let onlineBroadcastTimer = null;

function broadcastOnlineCount() {
  if (onlineBroadcastTimer) return;
  onlineBroadcastTimer = setTimeout(() => {
    onlineBroadcastTimer = null;
    const count = getUniqueOnlineCount();
    if (count !== lastBroadcastCount) {
      lastBroadcastCount = count;
      io.emit('online_count', count);
    }
  }, 4000);
}

function findOrCreateTable(excludeTableId = null) {
  for (const [tableId, members] of tables.entries()) {
    const hasOnlineMember = members.some((m) => m.online !== false);
    if (tableId !== excludeTableId && members.length < MAX_SEATS && hasOnlineMember) {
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
  tableTopicHistory.delete(tableId);
  tableFunnyPollDecks.delete(tableId);
  tableCasualPollDecks.delete(tableId);
  tablePollHistory.delete(tableId);
  tablePollTurn.delete(tableId);
  tableMessages.delete(tableId);
  clearGameForTable(tableId);
}

function pushTableMessage(tableId, item) {
  if (!tableId) return;
  if (!tableMessages.has(tableId)) {
    tableMessages.set(tableId, []);
  }
  const list = tableMessages.get(tableId);
  list.push({ ...item, seq: msgSeq++ });
  if (list.length > MAX_TABLE_HISTORY) {
    list.shift();
  }
}

function findMemberByClientId(targetClientId) {
  if (!targetClientId) return null;
  for (const [tableId, members] of tables.entries()) {
    const member = members.find((m) => m.clientId === targetClientId);
    if (member) return { tableId, members, member };
  }
  return null;
}

// ক্লায়েন্টে পাঠানোর জন্য মেম্বার লিস্টের নিরাপদ কপি
function serializeMembers(members) {
  return members.map(({ id, guestId, seat, tea, snack, online, away }) => ({
    id,
    guestId,
    seat,
    tea,
    snack: snack || null,
    online: online !== false,
    away: Boolean(away)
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
  const clientIp = getClientIp(socket);
  const currentIpCount = ipConnections.get(clientIp) || 0;
  if (currentIpCount >= MAX_CONN_PER_IP) {
    socket.disconnect(true);
    return;
  }
  ipConnections.set(clientIp, currentIpCount + 1);
  let currentTableId = null;
  const rateLimits = new Map();
  const isRateLimited = (bucket, windowMs, maxHits) => {
    const now = Date.now();
    const hits = (rateLimits.get(bucket) || []).filter((ts) => now - ts < windowMs);
    if (hits.length >= maxHits) {
      rateLimits.set(bucket, hits);
      return true;
    }
    hits.push(now);
    rateLimits.set(bucket, hits);
    return false;
  };
  const clientId = socket.handshake?.auth?.clientId || socket.id;
  if (!activeClients.has(clientId)) {
    activeClients.set(clientId, new Set());
  }

  activeClients.get(clientId).add(socket.id);
  socket.emit('online_count', getUniqueOnlineCount());
  broadcastOnlineCount();

  const takeOverOldSocket = (oldSocketId, tableId) => {
    if (!oldSocketId || oldSocketId === socket.id) return;
    const oldSocket = io.sockets.sockets.get(oldSocketId);
    if (oldSocket) {
      oldSocket.leave(tableId);
      oldSocket.emit('session_taken_over');
    } else {
      io.to(oldSocketId).emit('session_taken_over');
    }
  };

  const joinTable = (tea = 'দুধ চা', snack = null, excludeTableId = null) => {
    totalVisitsSinceStart++;
    currentTableId = findOrCreateTable(excludeTableId);
    const members = tables.get(currentTableId);
    const seat = getAvailableSeat(members);
    const cleanTea = normalizeTea(tea);
    const cleanSnack = normalizeSnack(snack);

    const newUser = {
      id: socket.id,
      guestId: `g_${guestCounter++}`,
      clientId,
      seat,
      tea: cleanTea,
      snack: cleanSnack,
      online: true,
      away: false,
      joinedSeq: msgSeq
    };
    members.push(newUser);
    socket.join(currentTableId);

    const payload = serializeMembers(members);
    socket.emit('joined', { me: newUser, members: payload, tableId: currentTableId });
    socket.to(currentTableId).emit('members_updated', { members: payload });
    io.to(currentTableId).emit('system_message', {
      id: `sys_${Date.now()}_${Math.random()}`,
      action: 'join',
      seat,
      tea: cleanTea,
      snack: cleanSnack,
      text: `অতিথি ${seat} টেবিলে বসেছেন (${formatOrderText(cleanTea, cleanSnack)})`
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
    scheduleDisconnectLeave(leavingTableId, leavingUser.seat, io);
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
    user.away = false;
    const payload = serializeMembers(members);

    io.to(tableId).emit('members_updated', { members: payload });
    io.to(tableId).emit('user_typing', { seat: user.seat, isTyping: false });
    io.to(tableId).emit('network_status', { seat: user.seat, unstable: false });

    // ৪ মিনিট না ফিরলে মেমোরি বাঁচাতে চুপচাপ সিট খালি করে দেওয়া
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
    const existing = findMemberByClientId(clientId);
    if (existing) {
      const { tableId, members, member } = existing;
      clearOfflineTimer(tableId, member.seat);
      cancelDisconnectLeave(tableId, member.seat);
      takeOverOldSocket(member.id, tableId);
      member.id = socket.id;
      member.online = true;
      member.away = false;
      currentTableId = tableId;
      socket.join(currentTableId);

      const payload = serializeMembers(members);
      const memberHistory = (tableMessages.get(currentTableId) || []).filter(
        (m) => (m.seq || 0) >= (member.joinedSeq || 0)
      );
      socket.emit('joined', {
        me: member,
        members: payload,
        tableId: currentTableId,
        history: memberHistory
      });

      // ⬇️ এই ২টি লাইন শুধু এখানে বসাও
      const activeGame = getGameForTable(currentTableId);
      if (activeGame) socket.emit('game_updated', activeGame);

      socket.to(currentTableId).emit('members_updated', { members: payload });
      io.to(currentTableId).emit('network_status', { seat: member.seat, unstable: false });
      return;
    }
    joinTable(tea, snack, null);
  });

  socket.on('reconnect_table', ({ tableId, seat, tea = 'দুধ চা', snack = null } = {}) => {
    if (currentTableId) leaveTableExplicitly();
    const existingByClient = findMemberByClientId(clientId);
    if (existingByClient && existingByClient.tableId !== tableId) {
      const { tableId: activeTableId, members: activeMembers, member: activeMember } = existingByClient;
      clearOfflineTimer(activeTableId, activeMember.seat);
      cancelDisconnectLeave(activeTableId, activeMember.seat);
      takeOverOldSocket(activeMember.id, activeTableId);
      activeMember.id = socket.id;
      activeMember.online = true;
      activeMember.away = false;
      currentTableId = activeTableId;
      socket.join(currentTableId);

      const payload = serializeMembers(activeMembers);
      const memberHistory = (tableMessages.get(currentTableId) || []).filter(
        (m) => (m.seq || 0) >= (activeMember.joinedSeq || 0)
      );
      socket.emit('joined', {
        me: activeMember,
        members: payload,
        tableId: currentTableId,
        history: memberHistory
      });
      const activeGame = getGameForTable(currentTableId);
      if (activeGame) socket.emit('game_updated', activeGame);

      socket.to(currentTableId).emit('members_updated', { members: payload });
      io.to(currentTableId).emit('network_status', { seat: activeMember.seat, unstable: false });
      return;
    }

    if (!tableId || !tables.has(tableId)) {
      joinTable(tea, snack, null);
      return;
    }

    const members = tables.get(tableId);
    const cleanTea = normalizeTea(tea);
    const cleanSnack = normalizeSnack(snack);
    clearOfflineTimer(tableId, seat);
    cancelDisconnectLeave(tableId, seat);

    // আগে থেকেই এই সিটে থাকলে (offline থেকে ফিরলে বা একই ব্রাউজারের অন্য ট্যাব হলে) একই সিটে বসাও
    const existingMember = members.find((m) => m.seat === seat);
    if (existingMember && (existingMember.online === false || existingMember.clientId === clientId)) {
      cancelDisconnectLeave(tableId, existingMember.seat);
      takeOverOldSocket(existingMember.id, tableId);
      existingMember.id = socket.id;
      existingMember.clientId = clientId;
      existingMember.online = true;
      existingMember.away = false;
      existingMember.tea = tea ? cleanTea : existingMember.tea;
      existingMember.snack = cleanSnack ?? existingMember.snack ?? null;
      currentTableId = tableId;
      socket.join(currentTableId);

      const payload = serializeMembers(members);
      const memberHistory = (tableMessages.get(currentTableId) || []).filter(
        (m) => (m.seq || 0) >= (existingMember.joinedSeq || 0)
      );
      socket.emit('joined', {
        me: existingMember,
        members: payload,
        tableId: currentTableId,
        history: memberHistory
      });
      const activeGame = getGameForTable(currentTableId);
      if (activeGame) socket.emit('game_updated', activeGame);

      socket.to(currentTableId).emit('members_updated', { members: payload });
      io.to(currentTableId).emit('network_status', { seat: existingMember.seat, unstable: false });
      return;
    }

    // সিট খালি থাকলে নতুন করে বসাও
    if (members.length < MAX_SEATS) {
      const targetSeat = existingMember ? getAvailableSeat(members) : seat;
      const user = {
        id: socket.id,
        guestId: `g_${guestCounter++}`,
        clientId,
        seat: targetSeat,
        tea: cleanTea,
        snack: cleanSnack,
        online: true,
        away: false,
        joinedSeq: msgSeq
      };
      members.push(user);
      currentTableId = tableId;
      socket.join(currentTableId);

      const payload = serializeMembers(members);
      socket.emit('joined', { me: user, members: payload, tableId: currentTableId });
      const activeGame = getGameForTable(currentTableId);
      if (activeGame) socket.emit('game_updated', activeGame);

      socket.to(currentTableId).emit('members_updated', { members: payload });
      io.to(currentTableId).emit('network_status', { seat: targetSeat, unstable: false });
      return;
    }

    joinTable(tea, snack, null);
  });

  socket.on('next_table', ({ tea = 'দুধ চা', snack = null } = {}) => {
    if (isRateLimited('next_table', 2000, 1)) return;
    const oldTableId = currentTableId;
    if (currentTableId) leaveTableExplicitly();
    joinTable(tea, snack, oldTableId);
  });

  socket.on('send_message', ({ text, replyTo = null } = {}, ack) => {
    const replyAck = (res) => {
      if (typeof ack === 'function') ack(res);
    };
    if (!currentTableId || !tables.has(currentTableId)) {
      replyAck({ ok: false });
      return;
    }
    if (typeof text !== 'string') {
      replyAck({ ok: false });
      return;
    }
    const rawText = text.trim();
    if (!rawText) {
      replyAck({ ok: false });
      return;
    }

    if (isRateLimited('send_message', 4000, 5)) {
      socket.emit('system_message', {
        id: `sys_${Date.now()}_${Math.random()}`,
        text: '⚠️ একটু ধীরে মেসেজ পাঠান।'
      });
      replyAck({ ok: false });
      return;
    }

    if (rawText.length > MAX_MESSAGE_LENGTH) {
      socket.emit('system_message', {
        id: `sys_${Date.now()}_${Math.random()}`,
        text: '⚠️ মেসেজ সর্বোচ্চ ৫০০ অক্ষরের মধ্যে হতে হবে।'
      });
      replyAck({ ok: false });
      return;
    }

    const restrictedReason = containsRestrictedContact(rawText);
    if (restrictedReason) {
      socket.emit('system_message', {
        id: `sys_${Date.now()}_${Math.random()}`,
        text: `⚠️ ${restrictedReason}`
      });
      replyAck({ ok: false });
      return;
    }

    const members = tables.get(currentTableId);
    const sender = members.find((m) => m.id === socket.id);
    if (!sender) {
      replyAck({ ok: false });
      return;
    }

    const cleanReplyTo =
      replyTo && typeof replyTo === 'object' && typeof replyTo.text === 'string'
        ? {
            id: String(replyTo.id || ''),
            seat: Number(replyTo.seat) || 1,
            guestId: replyTo.guestId ? String(replyTo.guestId) : null,
            text: replyTo.text.slice(0, 200)
          }
        : null;

    const chatMsg = {
      id: `msg_${Date.now()}_${Math.random()}`,
      guestId: sender.guestId,
      seat: sender.seat,
      tea: sender.tea,
      text: rawText,
      replyTo: cleanReplyTo,
      reactions: {},
      seenBy: [],
      time: getBDTime()
    };
    pushTableMessage(currentTableId, { ...chatMsg, type: 'chat' });
    io.to(currentTableId).emit('receive_message', chatMsg);
    replyAck({ ok: true });
  });

  socket.on('edit_message', ({ messageId, text } = {}, ack) => {
    const replyAck = (res) => {
      if (typeof ack === 'function') ack(res);
    };
    if (!currentTableId || !tables.has(currentTableId)) {
      replyAck({ ok: false });
      return;
    }
    if (typeof messageId !== 'string' || typeof text !== 'string') {
      replyAck({ ok: false });
      return;
    }
    const rawText = text.trim();
    if (!rawText) {
      replyAck({ ok: false });
      return;
    }
    if (isRateLimited('edit_message', 4000, 6)) {
      socket.emit('system_message', {
        id: `sys_${Date.now()}_${Math.random()}`,
        text: '⚠️ একটু ধীরে এডিট করুন।'
      });
      replyAck({ ok: false });
      return;
    }
    if (rawText.length > MAX_MESSAGE_LENGTH) {
      socket.emit('system_message', {
        id: `sys_${Date.now()}_${Math.random()}`,
        text: '⚠️ মেসেজ সর্বোচ্চ ৫০০ অক্ষরের মধ্যে হতে হবে।'
      });
      replyAck({ ok: false });
      return;
    }
    const restrictedReason = containsRestrictedContact(rawText);
    if (restrictedReason) {
      socket.emit('system_message', {
        id: `sys_${Date.now()}_${Math.random()}`,
        text: `⚠️ ${restrictedReason}`
      });
      replyAck({ ok: false });
      return;
    }

    const members = tables.get(currentTableId);
    const sender = members.find((m) => m.id === socket.id);
    if (!sender) {
      replyAck({ ok: false });
      return;
    }

    const history = tableMessages.get(currentTableId);
    if (!history) {
      replyAck({ ok: false });
      return;
    }
    const targetMsg = history.find((m) => m.type === 'chat' && m.id === messageId);
    if (!targetMsg || targetMsg.seat !== sender.seat) {
      replyAck({ ok: false });
      return;
    }

    targetMsg.text = rawText;
    targetMsg.edited = true;

    // কেউ এই মেসেজে রিপ্লাই দিয়ে থাকলে তার প্রিভিউ টেক্সটও আপডেট হবে
    history.forEach((m) => {
      if (m.type === 'chat' && m.replyTo && m.replyTo.id === messageId) {
        m.replyTo.text = rawText.slice(0, 200);
      }
    });

    io.to(currentTableId).emit('message_edited', {
      messageId,
      text: rawText,
      edited: true
    });
    replyAck({ ok: true });
  });

  socket.on('unsend_message', ({ messageId } = {}) => {
    if (!currentTableId || !tables.has(currentTableId)) return;
    if (typeof messageId !== 'string') return;
    if (isRateLimited('interact', 3000, 10)) return;

    const members = tables.get(currentTableId);
    const sender = members.find((m) => m.id === socket.id);
    if (!sender) return;

    const history = tableMessages.get(currentTableId);
    if (!history) return;

    const idx = history.findIndex((m) => m.type === 'chat' && m.id === messageId);
    if (idx === -1 || history[idx].seat !== sender.seat) return;

    history.splice(idx, 1);

    // কেউ এই মেসেজে রিপ্লাই দিয়ে থাকলে প্রিভিউ আপডেট
    history.forEach((m) => {
      if (m.type === 'chat' && m.replyTo && m.replyTo.id === messageId) {
        m.replyTo.unsent = true;
      }
    });

    io.to(currentTableId).emit('message_unsent', { messageId });
  });
  socket.on('mark_seen', ({ messageIds } = {}) => {
    if (!currentTableId || !tables.has(currentTableId)) return;
    if (!Array.isArray(messageIds) || messageIds.length === 0) return;

    const members = tables.get(currentTableId);
    const user = members.find((m) => m.id === socket.id);
    if (!user) return;

    const history = tableMessages.get(currentTableId);
    if (history) {
      history.forEach((msg) => {
        if (msg.type === 'chat' && messageIds.includes(msg.id) && msg.seat !== user.seat) {
          if (!Array.isArray(msg.seenBy)) msg.seenBy = [];
          if (!msg.seenBy.includes(user.seat)) msg.seenBy.push(user.seat);
        }
      });
    }

    io.to(currentTableId).emit('messages_seen_update', {
      messageIds,
      seat: user.seat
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

  socket.on('user_away', ({ away } = {}) => {
    if (!currentTableId || !tables.has(currentTableId)) return;
    const members = tables.get(currentTableId);
    const user = members.find((m) => m.id === socket.id);
    if (!user || user.online === false) return;

    const nextAway = Boolean(away);
    if (user.away === nextAway) return;

    user.away = nextAway;
    io.to(currentTableId).emit('members_updated', { members: serializeMembers(members) });
  });

  socket.on('send_icebreaker', ({ kind } = {}) => {
  if (!currentTableId || !tables.has(currentTableId)) return;
  if (isRateLimited('icebreaker', 2500, 1)) return;
  const members = tables.get(currentTableId);
  const sender = members.find((m) => m.id === socket.id);
  if (!sender) return;

  const shouldSendPoll = kind === 'poll' || (kind !== 'topic' && Math.random() < 0.45);
  if (shouldSendPoll) {
    const poll = getNextPollForTable(currentTableId);
    if (!poll) {
      io.to(currentTableId).emit('system_message', {
        id: `sys_${Date.now()}_${Math.random()}`,
        text: 'মামা! স্টক তো শেষ, এইবার নিজেরাই আড্ডা জমান।'
      });
      return;
    }
    const pollObj = {
      id: `poll_${Date.now()}_${Math.random()}`,
      seat: sender.seat,
      question: poll.question,
      options: poll.options,
      votes: {},
      time: getBDTime()
    };
    pushTableMessage(currentTableId, { ...pollObj, type: 'poll' });
    io.to(currentTableId).emit('receive_poll', pollObj);
    return;
  }

  const topic = getNextTopicForTable(currentTableId);
  if (!topic) {
    io.to(currentTableId).emit('system_message', {
      id: `sys_${Date.now()}_${Math.random()}`,
      text: 'মামা! স্টক তো শেষ, এইবার নিজেরাই আড্ডা জমান।'
    });
    return;
  }
  io.to(currentTableId).emit('system_message', {
    id: `sys_${Date.now()}_${Math.random()}`,
    text: `💡 আড্ডার টপিক: ${topic}`
  });
});

  socket.on('vote_poll', ({ pollId, optionIndex } = {}) => {
    if (!currentTableId || !tables.has(currentTableId)) return;
    if (isRateLimited('interact', 3000, 10)) return;
    const members = tables.get(currentTableId);
    const user = members.find((m) => m.id === socket.id);
    if (!user) return;

    if (typeof pollId !== 'string' || typeof optionIndex !== 'number' || !Number.isInteger(optionIndex) || optionIndex < 0) return;

    const history = tableMessages.get(currentTableId);
    if (history) {
      const targetPoll = history.find((m) => m.type === 'poll' && m.id === pollId);
      if (targetPoll) {
        if (optionIndex >= (targetPoll.options || []).length) return;
        const nextVotes = {};
        Object.entries(targetPoll.votes || {}).forEach(([idx, voters]) => {
          nextVotes[idx] = voters.filter((s) => s !== user.seat);
        });
        const key = String(optionIndex);
        const currentVoters = nextVotes[key] ? [...nextVotes[key]] : [];
        const alreadyVotedSame = (targetPoll.votes?.[key] || []).includes(user.seat);
        if (!alreadyVotedSame) {
          currentVoters.push(user.seat);
        }
        nextVotes[key] = currentVoters;
        targetPoll.votes = nextVotes;
      }
    }

    io.to(currentTableId).emit('poll_updated', {
      pollId,
      optionIndex,
      seat: user.seat
    });
  });

  socket.on('toggle_reaction', ({ messageId, emoji } = {}) => {
    if (!currentTableId || !tables.has(currentTableId)) return;
    if (isRateLimited('interact', 3000, 10)) return;
    if (typeof messageId !== 'string' || !isValidEmoji(emoji)) return;
    const cleanEmoji = emoji.trim();
    const members = tables.get(currentTableId);
    const user = members.find((m) => m.id === socket.id);
    if (!user) return;

    const history = tableMessages.get(currentTableId);
    if (history) {
      const targetMsg = history.find((m) => m.id === messageId);
      if (targetMsg) {
        const currentReactions = { ...(targetMsg.reactions || {}) };
        const alreadySame = (currentReactions[cleanEmoji] || []).includes(user.seat);

        Object.keys(currentReactions).forEach((em) => {
          const filtered = (currentReactions[em] || []).filter((s) => s !== user.seat);
          if (filtered.length === 0) delete currentReactions[em];
          else currentReactions[em] = filtered;
        });

        if (!alreadySame) {
          currentReactions[cleanEmoji] = [...(currentReactions[cleanEmoji] || []), user.seat];
        }
        targetMsg.reactions = currentReactions;
      }
    }

    io.to(currentTableId).emit('reaction_updated', {
      messageId,
      emoji: cleanEmoji,
      seat: user.seat
    });
  });

  socket.on('refill_tea', ({ tea, snack = null } = {}) => {
    if (!currentTableId || !tables.has(currentTableId)) return;
    const members = tables.get(currentTableId);
    const user = members.find((m) => m.id === socket.id);
    if (!user) return;

    const cleanTea = normalizeTea(tea);
    const cleanSnack = normalizeSnack(snack);
    user.tea = cleanTea;
    user.snack = cleanSnack;

    io.to(currentTableId).emit('members_updated', { members: serializeMembers(members) });
    io.to(currentTableId).emit('system_message', {
      id: `sys_${Date.now()}_${Math.random()}`,
      action: 'refill',
      seat: user.seat,
      tea: cleanTea,
      snack: cleanSnack,
      text: cleanSnack
        ? `অতিথি ${user.seat} এক কাপ ${cleanTea} ও সাথে ${cleanSnack} রিফিল করলেন ☕`
        : `অতিথি ${user.seat} এক কাপ ${cleanTea} রিফিল করলেন ☕`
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

  // ========================
  // গেম ইভেন্ট (সাপ লুডু)
  // ========================
  socket.on('game_invite_or_join', ({ gameType = 'snakes' } = {}) => {
    if (!currentTableId || !tables.has(currentTableId)) return;
    if (isRateLimited('game_action', 2000, 4)) return;
    const members = tables.get(currentTableId);
    const user = members.find((m) => m.id === socket.id);
    if (!user) return;
    createOrJoinGame(currentTableId, user.seat, gameType, io);
  });

  socket.on('game_start', () => {
    if (!currentTableId || !tables.has(currentTableId)) return;
    const members = tables.get(currentTableId);
    const user = members.find((m) => m.id === socket.id);
    if (!user) return;
    startGame(currentTableId, user.seat, io);
  });

  socket.on('game_roll', () => {
    if (!currentTableId || !tables.has(currentTableId)) return;
    if (isRateLimited('game_roll', 1000, 3)) return;
    const members = tables.get(currentTableId);
    const user = members.find((m) => m.id === socket.id);
    if (!user) return;
    executeRoll(currentTableId, user.seat, io, false);
  });

  socket.on('game_move_token', ({ tokenIdx } = {}) => {
    if (!currentTableId || !tables.has(currentTableId)) return;
    if (isRateLimited('game_roll', 1000, 4)) return;
    const members = tables.get(currentTableId);
    const user = members.find((m) => m.id === socket.id);
    if (!user) return;
    executeLudoMove(currentTableId, user.seat, Number(tokenIdx), io, false);
  });

  socket.on('game_rematch', () => {
    if (!currentTableId || !tables.has(currentTableId)) return;
    const members = tables.get(currentTableId);
    const user = members.find((m) => m.id === socket.id);
    if (!user) return;
    rematchGame(currentTableId, user.seat, io);
  });

  socket.on('game_leave', ({ closeAll = false } = {}) => {
    if (!currentTableId || !tables.has(currentTableId)) return;
    const members = tables.get(currentTableId);
    const user = members.find((m) => m.id === socket.id);
    if (!user) return;
    leaveGame(currentTableId, user.seat, io, Boolean(closeAll));
  });

  socket.on('game_sync', () => {
    if (!currentTableId || !tables.has(currentTableId)) return;
    socket.emit('game_updated', getGameForTable(currentTableId));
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
    const nextIpCount = (ipConnections.get(clientIp) || 1) - 1;
    if (nextIpCount <= 0) ipConnections.delete(clientIp);
    else ipConnections.set(clientIp, nextIpCount);
  });
});

const PORT = process.env.PORT || 4000;
server.listen(PORT, () => {
  console.log(`Chayer Adda server running on http://localhost:${PORT}`);
});