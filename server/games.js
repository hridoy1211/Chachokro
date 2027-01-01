// server/games.js
// সাপ লুডু (Snakes & Ladders) সার্ভার-সাইড গেম ইঞ্জিন

const crypto = require('crypto');

const TURN_DURATION_MS = 30000; // প্রতি চালে ৩০ সেকেন্ড
const DISCONNECT_GRACE_MS = 20000; // রিফ্রেশ/ড্রপ হলে ২০ সেকেন্ড অপেক্ষা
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

const tableGames = new Map(); // tableId -> game state
const turnTimers = new Map(); // tableId -> timeout id
const disconnectTimers = new Map(); // `${tableId}:${seat}` -> timeout id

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
    players: [...game.players], // সক্রিয় খেলোয়াড়
    leftPlayers: [...(game.leftPlayers || [])], // যারা খেলা ছেড়ে চলে গেছেন (ফেড গুটি)
    positions: { ...game.positions }, // সক্রিয় + চলে যাওয়া সবার শেষ অবস্থান
    turnIdx: game.turnIdx,
    currentTurnSeat: game.players[game.turnIdx] ?? null,
    turnEndsAt: game.turnEndsAt || null,
    lastRoll: game.lastRoll,
    lastEvent: game.lastEvent,
    winnerSeat: game.winnerSeat || null,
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
  if (!game.players || game.players.length === 0) return;
  game.turnIdx = (game.turnIdx + 1) % game.players.length;
}

function executeRoll(tableId, seat, io, isAuto = false) {
  const game = tableGames.get(tableId);
  if (!game || game.status !== 'playing') return false;

  const currentSeat = game.players[game.turnIdx];
  if (currentSeat !== seat) return false;

  clearTurnTimer(tableId);

  const roll = crypto.randomInt(1, 7); // সবসময় ১–৬
  const from = game.positions[seat] || 1;
  let target = from + roll;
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
    from,
    mid: midPos,
    to: target,
    isAuto,
    ts: Date.now()
  };

  if (target === 100) {
    game.status = 'ended';
    game.winnerSeat = seat;
    game.turnEndsAt = null;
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
      type: gameType === 'snakes' ? 'snakes' : 'snakes',
      status: 'lobby',
      hostSeat: seat,
      players: [seat],
      leftPlayers: [],
      positions: { [seat]: 1 },
      turnIdx: 0,
      turnEndsAt: null,
      lastRoll: null,
      lastEvent: null,
      winnerSeat: null
    };
    tableGames.set(tableId, fresh);
    io.to(tableId).emit('game_updated', serializeGame(fresh));
    return { ok: true, game: serializeGame(fresh), created: true };
  }

  if (!existing.players.includes(seat)) {
    existing.players.push(seat);
    existing.players.sort((a, b) => a - b);
    existing.leftPlayers = (existing.leftPlayers || []).filter((s) => s !== seat);
    existing.positions[seat] = 1;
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
  game.leftPlayers = [];
  game.turnIdx = 0;
  game.lastRoll = null;
  game.lastEvent = null;
  game.winnerSeat = null;
  game.players.forEach((s) => {
    game.positions[s] = 1;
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
    // চলে যাওয়া প্লেয়ারের গুটি বোর্ডে ফেড অবস্থায় রাখার জন্য leftPlayers-এ রাখা হলো
    if (!game.leftPlayers.includes(seat)) {
      game.leftPlayers.push(seat);
    }
  } else {
    delete game.positions[seat];
  }

  if (game.players.length === 0 || (game.status === 'playing' && game.players.length < MIN_PLAYERS)) {
    clearTurnTimer(tableId);
    clearTableDisconnectTimers(tableId);
    tableGames.delete(tableId);
    io.to(tableId).emit('game_updated', null);
    return;
  }

  if (game.hostSeat === seat) {
    game.hostSeat = game.players[0];
  }

  if (game.status === 'playing') {
    if (idx < game.turnIdx) {
      game.turnIdx -= 1;
    } else if (game.turnIdx >= game.players.length) {
      game.turnIdx = 0;
    }
    scheduleTurnTimer(tableId, io);
  }

  io.to(tableId).emit('game_updated', serializeGame(game));
}

// রিফ্রেশ/সাময়িক নেট ড্রপে সাথে সাথে বাদ না দিয়ে ২০ সেকেন্ড অপেক্ষা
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
  if (!game || !game.players.includes(seat)) return false;
  if (game.players.length < MIN_PLAYERS) return false;

  clearTurnTimer(tableId);
  clearTableDisconnectTimers(tableId);
  game.status = 'playing';
  game.leftPlayers = [];
  game.turnIdx = 0;
  game.lastRoll = null;
  game.lastEvent = null;
  game.winnerSeat = null;
  game.positions = {};
  game.players.forEach((s) => {
    game.positions[s] = 1;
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