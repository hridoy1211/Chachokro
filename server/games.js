// server/games.js
// সাপ লুডু (Snakes & Ladders) সার্ভার-সাইড গেম ইঞ্জিন
// নিয়ম:
// - শুরুতে সবার গুটি বাইরে (0) থাকে
// - বোর্ডে ঢুকতে ১ (এক) তুলতে হয়
// - ১ উঠলে বোনাস চাল (গুটি জমে থাকে: pendingMove)
// - পরপর ৩ বার ১ উঠলে পুরো চাল বাতিল হয়ে টার্ন পরের জনের কাছে যায়
// - ৩ বা ৪ জন খেললে ১ম, ২য়, ৩য় বিজয়ী হওয়া পর্যন্ত (শুধু ১ জন বাকি না থাকা পর্যন্ত) খেলা চলে

const crypto = require('crypto');

const TURN_DURATION_MS = 30000;
const DISCONNECT_GRACE_MS = 20000;
const MIN_PLAYERS = 2;

const SEAT_COLORS_MAP = {
  1: 'red',
  2: 'green',
  3: 'blue',
  4: 'yellow'
};

const LADDERS = {
  2: 38,
  4: 14,
  9: 31,
  33: 85,
  52: 88,
  80: 99
};

const SNAKES = {
  51: 11,
  56: 15,
  62: 57,
  92: 53,
  98: 8
};

const tableGames = new Map();
const turnTimers = new Map();
const disconnectTimers = new Map();

function clearTurnTimer(tableId) {
  if (turnTimers.has(tableId)) {
    clearTimeout(turnTimers.get(tableId));
    turnTimers.delete(tableId);
  }
}

function clearTableDisconnectTimers(tableId) {
  for (const [key, timer] of disconnectTimers.entries()) {
    if (key.startsWith(`${tableId}:`)) {
      clearTimeout(timer);
      disconnectTimers.delete(key);
    }
  }
}

function serializeGame(game) {
  if (!game) return null;
  return {
    type: game.type,
    status: game.status, // 'lobby' | 'playing' | 'ended'
    hostSeat: game.hostSeat,
    players: [...game.players], // এখনো যারা খেলছে (বাইরে বা বোর্ডে)
    winners: [...(game.winners || [])], // যারা ১০০-তে পৌঁছে জিতে গেছে (ক্রম অনুযায়ী: ১ম, ২য়...)
    leftPlayers: [...(game.leftPlayers || [])],
    positions: { ...game.positions }, // 0 = বাইরে, 1..100 = বোর্ডে
    pendingMove: game.pendingMove || 0, // ১ উঠে জমে থাকা ঘর
    consecutiveOnes: game.consecutiveOnes || 0, // পরপর কতবার ১ উঠেছে
    turnIdx: game.turnIdx,
    currentTurnSeat: game.players[game.turnIdx] ?? null,
    turnEndsAt: game.turnEndsAt || null,
    lastRoll: game.lastRoll,
    lastEvent: game.lastEvent,
    winnerSeat: (game.winners && game.winners[0]) || null,
    colors: SEAT_COLORS_MAP
  };
}

function scheduleTurnTimer(tableId, io) {
  clearTurnTimer(tableId);
  const game = tableGames.get(tableId);
  if (!game || game.status !== 'playing' || game.players.length === 0) return;

  game.turnEndsAt = Date.now() + TURN_DURATION_MS;
  const timer = setTimeout(() => {
    turnTimers.delete(tableId);
    const current = tableGames.get(tableId);
    if (!current || current.status !== 'playing') return;
    const seat = current.players[current.turnIdx];
    if (seat) {
      executeRoll(tableId, seat, io, true);
    }
  }, TURN_DURATION_MS);

  turnTimers.set(tableId, timer);
}

function advanceTurn(game) {
  game.pendingMove = 0;
  game.consecutiveOnes = 0;
  if (!game.players || game.players.length === 0) return;
  game.turnIdx = (game.turnIdx + 1) % game.players.length;
}

function executeRoll(tableId, seat, io, isAuto = false) {
  const game = tableGames.get(tableId);
  if (!game || game.status !== 'playing') return false;

  const currentSeat = game.players[game.turnIdx];
  if (currentSeat !== seat) return false;

  clearTurnTimer(tableId);

  const roll = crypto.randomInt(1, 7);
  const from = game.positions[seat] ?? 0;

  // ── ১ উঠলে (বোনাস চাল ও পরপর ৩ বার ১ হলে বাতিল) ──
  if (roll === 1) {
    const nextOnes = (game.consecutiveOnes || 0) + 1;

    if (nextOnes >= 3) {
      // পরপর ৩ বার ১ → পুরো চাল বাতিল
      game.lastRoll = roll;
      game.lastEvent = {
        kind: 'triple_one',
        seat,
        roll,
        from,
        mid: from,
        to: from,
        isAuto,
        ts: Date.now()
      };
      advanceTurn(game);
      scheduleTurnTimer(tableId, io);
      io.to(tableId).emit('game_updated', serializeGame(game));
      return true;
    }

    // ১ম বা ২য় বার ১ → বোনাস চাল পাবে (গুটি জমে থাকবে)
    game.consecutiveOnes = nextOnes;
    game.pendingMove = (game.pendingMove || 0) + 1;
    game.lastRoll = roll;
    game.lastEvent = {
      kind: 'bonus_one',
      seat,
      roll,
      from,
      mid: from,
      to: from,
      pending: game.pendingMove,
      ones: nextOnes,
      isAuto,
      ts: Date.now()
    };
    scheduleTurnTimer(tableId, io);
    io.to(tableId).emit('game_updated', serializeGame(game));
    return true;
  }

  // ── ১ ছাড়া অন্য কিছু (২–৬) উঠলে ──
  const totalMove = (game.pendingMove || 0) + roll;

  // যদি গুটি এখনো বাইরে (0) থাকে এবং কোনো ১ জমে না থাকে
  if (from === 0 && game.pendingMove === 0) {
    game.lastRoll = roll;
    game.lastEvent = {
      kind: 'need_one',
      seat,
      roll,
      from: 0,
      mid: 0,
      to: 0,
      isAuto,
      ts: Date.now()
    };
    advanceTurn(game);
    scheduleTurnTimer(tableId, io);
    io.to(tableId).emit('game_updated', serializeGame(game));
    return true;
  }

  // জমে থাকা ১ + নতুন চাল দিয়ে গুটি এগোনো
  let target = from + totalMove;
  let eventKind = isAuto ? 'timeout' : 'move';
  let midPos = target;

  if (target > 100) {
    target = from;
    midPos = from;
    eventKind = 'overshoot';
  } else {
    if (LADDERS[target]) {
      midPos = target;
      target = LADDERS[target];
      eventKind = 'ladder';
    } else if (SNAKES[target]) {
      midPos = target;
      target = SNAKES[target];
      eventKind = 'snake';
    }
  }

  game.positions[seat] = target;
  game.lastRoll = roll;
  game.lastEvent = {
    kind: eventKind,
    seat,
    roll,
    totalMove,
    from,
    mid: midPos,
    to: target,
    isAuto,
    ts: Date.now()
  };

  // কেউ ১০০-তে পৌঁছালে
  if (target === 100) {
    if (!game.winners.includes(seat)) {
      game.winners.push(seat);
    }
    const rank = game.winners.length;
    game.lastEvent.rank = rank;

    // তাকে সক্রিয় players থেকে সরানো হলো (কিন্তু খেলা দেখতে পারবে)
    const idx = game.players.indexOf(seat);
    if (idx !== -1) {
      game.players.splice(idx, 1);
      if (idx < game.turnIdx) {
        game.turnIdx -= 1;
      }
    }

    // যদি আর মাত্র ১ জন (বা ০ জন) বাকি থাকে, তবেই খেলা শেষ
    if (game.players.length <= 1) {
      game.status = 'ended';
      game.turnEndsAt = null;
      game.pendingMove = 0;
      game.consecutiveOnes = 0;
      io.to(tableId).emit('game_updated', serializeGame(game));
      return true;
    }

    // নাহলে বাকিদের খেলা চলতে থাকবে
    game.pendingMove = 0;
    game.consecutiveOnes = 0;
    if (game.turnIdx >= game.players.length) {
      game.turnIdx = 0;
    }
    scheduleTurnTimer(tableId, io);
    io.to(tableId).emit('game_updated', serializeGame(game));
    return true;
  }

  advanceTurn(game);
  scheduleTurnTimer(tableId, io);
  io.to(tableId).emit('game_updated', serializeGame(game));
  return true;
}

function createOrJoinGame(tableId, seat, gameType, io) {
  const existing = tableGames.get(tableId);
  if (existing && existing.status === 'playing') {
    return { ok: false, error: 'already_playing' };
  }

  if (!existing || existing.status === 'ended') {
    clearTableDisconnectTimers(tableId);
    const fresh = {
      type: 'snakes',
      status: 'lobby',
      hostSeat: seat,
      players: [seat],
      winners: [],
      leftPlayers: [],
      positions: { [seat]: 0 },
      pendingMove: 0,
      consecutiveOnes: 0,
      turnIdx: 0,
      turnEndsAt: null,
      lastRoll: null,
      lastEvent: null
    };
    tableGames.set(tableId, fresh);
    io.to(tableId).emit('game_updated', serializeGame(fresh));
    return { ok: true, game: serializeGame(fresh), created: true };
  }

  if (!existing.players.includes(seat)) {
    existing.players.push(seat);
    existing.players.sort((a, b) => a - b);
    existing.leftPlayers = (existing.leftPlayers || []).filter((s) => s !== seat);
    existing.positions[seat] = 0;
  }
  io.to(tableId).emit('game_updated', serializeGame(existing));
  return { ok: true, game: serializeGame(existing), created: false };
}

function startGame(tableId, seat, io) {
  const game = tableGames.get(tableId);
  if (!game || game.status !== 'lobby') return false;
  if (game.players.length < MIN_PLAYERS) return false;
  if (!game.players.includes(seat)) return false;

  clearTableDisconnectTimers(tableId);
  game.status = 'playing';
  game.winners = [];
  game.leftPlayers = [];
  game.pendingMove = 0;
  game.consecutiveOnes = 0;
  game.turnIdx = 0;
  game.lastRoll = null;
  game.lastEvent = null;
  game.players.forEach((s) => {
    game.positions[s] = 0;
  });

  scheduleTurnTimer(tableId, io);
  io.to(tableId).emit('game_updated', serializeGame(game));
  return true;
}

function leaveGame(tableId, seat, io, closeAll = false) {
  const key = `${tableId}:${seat}`;
  if (disconnectTimers.has(key)) {
    clearTimeout(disconnectTimers.get(key));
    disconnectTimers.delete(key);
  }

  const game = tableGames.get(tableId);
  if (!game) return;

  if (closeAll) {
    clearTurnTimer(tableId);
    clearTableDisconnectTimers(tableId);
    tableGames.delete(tableId);
    io.to(tableId).emit('game_updated', null);
    return;
  }

  const idx = game.players.indexOf(seat);
  if (idx === -1) return;

  game.players.splice(idx, 1);

  if (game.status === 'playing') {
    if (!game.leftPlayers.includes(seat)) {
      game.leftPlayers.push(seat);
    }
  } else {
    delete game.positions[seat];
  }

  if (game.players.length === 0 || (game.status === 'playing' && game.players.length + game.winners.length < MIN_PLAYERS)) {
    clearTurnTimer(tableId);
    clearTableDisconnectTimers(tableId);
    tableGames.delete(tableId);
    io.to(tableId).emit('game_updated', null);
    return;
  }

  if (game.hostSeat === seat) {
    game.hostSeat = game.players[0] || game.winners[0];
  }

  if (game.status === 'playing') {
    if (game.players.length === 1 && game.winners.length > 0) {
      game.status = 'ended';
      game.turnEndsAt = null;
    } else {
      if (idx < game.turnIdx) {
        game.turnIdx -= 1;
      } else if (game.turnIdx >= game.players.length) {
        game.turnIdx = 0;
      }
      if (idx === game.turnIdx) {
        game.pendingMove = 0;
        game.consecutiveOnes = 0;
      }
      scheduleTurnTimer(tableId, io);
    }
  }

  io.to(tableId).emit('game_updated', serializeGame(game));
}

function scheduleDisconnectLeave(tableId, seat, io) {
  const game = tableGames.get(tableId);
  if (!game || !game.players.includes(seat)) return;

  const key = `${tableId}:${seat}`;
  if (disconnectTimers.has(key)) {
    clearTimeout(disconnectTimers.get(key));
  }
  const timer = setTimeout(() => {
    disconnectTimers.delete(key);
    leaveGame(tableId, seat, io, false);
  }, DISCONNECT_GRACE_MS);

  disconnectTimers.set(key, timer);
}

function cancelDisconnectLeave(tableId, seat) {
  const key = `${tableId}:${seat}`;
  if (disconnectTimers.has(key)) {
    clearTimeout(disconnectTimers.get(key));
    disconnectTimers.delete(key);
  }
}

function rematchGame(tableId, seat, io) {
  const game = tableGames.get(tableId);
  if (!game) return false;
  const allSeats = Array.from(new Set([...game.players, ...(game.winners || [])])).sort((a, b) => a - b);
  if (allSeats.length < MIN_PLAYERS) return false;

  clearTurnTimer(tableId);
  clearTableDisconnectTimers(tableId);
  game.players = allSeats;
  game.winners = [];
  game.leftPlayers = [];
  game.status = 'playing';
  game.pendingMove = 0;
  game.consecutiveOnes = 0;
  game.turnIdx = 0;
  game.lastRoll = null;
  game.lastEvent = null;
  game.positions = {};
  allSeats.forEach((s) => {
    game.positions[s] = 0;
  });

  scheduleTurnTimer(tableId, io);
  io.to(tableId).emit('game_updated', serializeGame(game));
  return true;
}

function getGameForTable(tableId) {
  return serializeGame(tableGames.get(tableId));
}

function clearGameForTable(tableId) {
  clearTurnTimer(tableId);
  clearTableDisconnectTimers(tableId);
  tableGames.delete(tableId);
}

module.exports = {
  LADDERS,
  SNAKES,
  SEAT_COLORS_MAP,
  createOrJoinGame,
  startGame,
  executeRoll,
  leaveGame,
  scheduleDisconnectLeave,
  cancelDisconnectLeave,
  rematchGame,
  getGameForTable,
  clearGameForTable
};