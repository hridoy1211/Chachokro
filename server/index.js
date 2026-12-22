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
const OFFLINE_CLEANUP_MS = 4 * 60 * 1000; // ৪ মিনিট টানা অফলাইন থাকলে চুপচাপ সিট খালি হবে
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

const ANYTIME_TOPICS = [
  'দুধ চা নাকি রং চা? চিনি কতটুকু পছন্দ করো?',
  'টংয়ের চায়ের সাথে তোমার সবচেয়ে প্রিয় নাস্তা কোনটা?',
  'দিন শুরু করতে চা লাগে নাকি কফি?',
  'জীবনে খাওয়া সবচেয়ে ভালো চায়ের দোকানের কোনো গল্প মনে আছে?',
  'এমন একটা খাবারের নাম বলো যেটা সবাই পছন্দ করে, কিন্তু তোমার একদম ভালো লাগে না।',
  'ছোটবেলায় কোন খাবারটা একদমই খেতে পারতে না, কিন্তু এখন ভালো লাগে?',
  'রাত ২টার সময় হুট করে খিদে লাগলে কী করো?',
  'ছোটবেলার কোন জিনিসটা এখন সবচেয়ে বেশি মনে পড়ে?',
  'স্কুল বা কলেজ পালিয়ে কখনো ধরা খেয়েছো?',
  'আগে লোডশেডিং হলে কী করতে?',
  'ছোটবেলার কোন কার্টুনটা এখনো দেখতে মন চায়?',
  'টংয়ের দোকানে বসে শোনা কোনো মজার ঘটনা মনে আছে?',
  'রিকশায় চড়ে তোমার সবচেয়ে অদ্ভুত অভিজ্ঞতা কোনটা?',
  'ঢাকার জ্যামে আটকে থাকলে সময় কাটাও কীভাবে?',
  'হঠাৎ তিন দিনের ছুটি পেলে কোথায় ঘুরতে যেতে চাও?',
  'এমন একটা জায়গার নাম বলো যেখানে বারবার গেলেও বোর লাগে না।',
  'ফ্রি প্লেনের টিকিট পেলে কালকেই কোন দেশে যেতে?',
  'এই মুহূর্তে তোমার মাথায় কোন গানটা ঘুরছে?',
  'এমন একটা মুভি বা নাটকের নাম বলো যেটা বারবার দেখলেও ভালো লাগে।',
  'শেষ কোন সিনেমা বা সিরিজ দেখে সত্যিই মন খারাপ হয়ে গিয়েছিল?',
  'হুমায়ূন আহমেদের কোন চরিত্রটা তোমার সবচেয়ে পছন্দের?',
  'হঠাৎ হাতে ১ লাখ টাকা পেলে কাউকে না জানিয়ে প্রথম কী কিনবে?',
  'তোমার ফোনে এমন কোনো অ্যাপ আছে যেটা কাজে লাগে না, তবুও ডিলিট করো না?',
  'জীবনে কাউকে দেওয়া সবচেয়ে অদ্ভুত অজুহাত কী ছিল?',
  'বন্ধুদের গ্রুপে তোমার আসল কাজটা কী, প্ল্যান করা নাকি শেষ মুহূর্তে বাতিল করা?',
  'প্রথম দেখায় কাউকে নিয়ে তোমার ধারণা একদম ভুল প্রমাণ হয়েছিল এমন ঘটনা আছে?',
  'মা-বাবার কাছে সবচেয়ে বেশি কোন কথাটা শুনে বড় হয়েছো?',
  'মেহমান এলে সবচেয়ে বেশি বিরক্ত লাগে কোন প্রশ্নে?',
  'তোমার দেখা সবচেয়ে মজার বিয়ের দাওয়াতের অভিজ্ঞতা কী?',
  'মানুষের মন পড়তে পারলে ভালো হতো, নাকি অদৃশ্য হতে পারলে?',
  'ভবিষ্যৎ দেখার সুযোগ পেলে কি দেখবে, নাকি সারপ্রাইজই রাখবে?',
  'নিজের কোন অভ্যাসটা অনেক চেষ্টা করেও বদলাতে পারছো না?',
  'মন খারাপ হলে সাধারণত কী করো?',
  'রাতে ঘুম না এলে ঠিক কী ভাবনা মাথায় ঘোরে?',
  'একা থাকতে বেশি শান্তি লাগে, নাকি মানুষের সাথে আড্ডায়?',
  'একটা ছোট ভুল বলো যেটা করে পরে অনেক কিছু শিখেছো।',
  'পাঁচ বছর আগের নিজেকে একটা কথা বলার সুযোগ পেলে কী বলতে?',
  'কাউকে কোনোদিন বলতে পারোনি এমন একটা ধন্যবাদ কাকে দিতে চাও?',
  'তুমি কি সহজে মানুষকে বিশ্বাস করো, নাকি সময় লাগে?',
  'জীবনে এমন কোনো সিদ্ধান্ত আছে যেটা নিয়ে এখন আর আফসোস হয় না?'
];

const MORNING_TOPICS = [
  'আজকের সকালটা কেমন শুরু হলো?',
  'সকালে নাস্তায় কী খেলে, নাকি এখনো খাওনি?',
  'সকালবেলা ঘুম থেকে উঠতে তোমার কেমন কষ্ট হয়?',
  'সকালে উঠেই ফোনে প্রথম কোন অ্যাপটা খোলো?'
];

const AFTERNOON_TOPICS = [
  'আজকের দিনটা এখন পর্যন্ত কেমন যাচ্ছে?',
  'দুপুরের খাওয়া হয়েছে? কী দিয়ে খেলে?',
  'বিকেলের চায়ের আড্ডাটা সাধারণত কোথায় জমে?',
  'বিকেলবেলা হঠাৎ ঘুম পেলে কী করো?'
];

const NIGHT_TOPICS = [
  'সারাদিন কেমন গেল?',
  'আজকে তাড়াতাড়ি ঘুমাবে, নাকি আরও কিছুক্ষণ জাগার প্ল্যান আছে?',
  'রাতের বেলা একা বসে সাধারণত কী করতে ভালো লাগে?',
  'রাতে বিছানায় শুয়ে ঘুমাতে তোমার কতক্ষণ লাগে?'
];

const POLL_TOPICS = [
  { question: 'বিরিয়ানিতে আলু থাকা উচিত?', options: ['অবশ্যই', 'একদমই না'] },
  { question: 'কাচ্চি নাকি তেহারি?', options: ['কাচ্চি', 'তেহারি'] },
  { question: 'দুধ চা নাকি রং চা?', options: ['দুধ চা', 'রং চা'] },
  { question: 'চায়ের কাপে কয় চামচ চিনি?', options: ['চিনি ছাড়া', 'হালকা চিনি', 'মামা যা দেয় তাই'] },
  { question: 'টংয়ের চায়ের সাথে সেরা কোনটা?', options: ['সিঙ্গারা', 'টোস্ট বিস্কুট', 'শুধু চা'] },
  { question: 'ফুচকা নাকি চটপটি?', options: ['ফুচকা', 'চটপটি'] },
  { question: 'বৃষ্টিতে কোনটা বেশি জমে?', options: ['খিচুড়ি ও ডিম ভাজা', 'কাঁথা মুড়ি দিয়ে ঘুম'] },
  { question: 'রাত ২টার সময় খিদা লাগলে?', options: ['নুডলস বানাই', 'পানি খেয়ে ঘুমাই', 'ফুড অর্ডার করি'] },
  { question: 'দাওয়াতে গিয়ে কোনটা আগে নাও?', options: ['কাচ্চি বা পোলাও', 'রোস্টের পিস', 'বোরহানি'] },
  { question: 'মেহমান এলে বড় টেনশন কোনটা?', options: ['রেজাল্ট জিজ্ঞেস করা', 'বিয়ে নিয়ে কথা তোলা'] },
  { question: 'শীতকালে গোসলের নিয়ম কী?', options: ['ঠান্ডা পানি', 'গরম পানি', '২ দিন পর পর'] },
  { question: 'ঢাকার জ্যামে বসে কী করো?', options: ['গান শুনি', 'ফোন স্ক্রল করি', 'ঘুমাই'] },
  { question: 'রিকশা ভাড়া নিয়ে দামাদামি করো?', options: ['হ্যাঁ, সবসময়', 'একদম পারি না'] },
  { question: 'ফোন চার্জে দিয়ে চালাও?', options: ['হ্যাঁ, অভ্যাস', 'ভয় লাগে, চালাই না'] },
  { question: 'গ্রুপ স্টাডি আসলে কেমন হয়?', options: ['পড়াশোনা হয়', 'শুধু আড্ডা'] },
  { question: 'রাতে ঘুম না এলে কী করো?', options: ['রিলস দেখি', 'পুরোনো কথা ভাবি'] },
  { question: 'সিনেমা হলে একা যেতে পারো?', options: ['হ্যাঁ, দারুণ লাগে', 'না, বন্ধু লাগেই'] },
  { question: 'পাহাড় নাকি সমুদ্র?', options: ['পাহাড়', 'সমুদ্র'] },
  { question: 'ভোরের মানুষ নাকি রাতজাগা?', options: ['ভোরের মানুষ', 'রাতজাগা'] },
  { question: 'একাই শান্তি নাকি দলবল নিয়ে আড্ডা?', options: ['একাই শান্তি', 'দলবল নিয়ে'] },
  { question: 'চা নাকি কফি?', options: ['চা', 'কফি'] },
  { question: 'হুমায়ূন আহমেদের কোনটা সেরা?', options: ['হিমু', 'মিসির আলী'] },
  { question: 'শীত নাকি বর্ষা?', options: ['শীত', 'বর্ষা'] },
  { question: 'কোনটা বেশি ভয়ংকর?', options: ['ভালোবাসায় ধোঁকা', 'মাস শেষে পকেট ফাঁকা'] }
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

    const restrictedReason = containsRestrictedContact(rawText);
    if (restrictedReason) {
      socket.emit('system_message', {
        id: `sys_${Date.now()}_${Math.random()}`,
        text: `⚠️ ${restrictedReason}`
      });
      return;
    }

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
      seenBy: [],
      time: getBDTime()
    });
  });

  socket.on('mark_seen', ({ messageIds } = {}) => {
    if (!currentTableId || !tables.has(currentTableId)) return;
    if (!Array.isArray(messageIds) || messageIds.length === 0) return;

    const members = tables.get(currentTableId);
    const user = members.find((m) => m.id === socket.id);
    if (!user) return;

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