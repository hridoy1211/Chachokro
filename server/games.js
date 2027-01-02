// server/games.js
const crypto = require('crypto');

const TURN_DURATION_MS = 45000;
const DISCONNECT_GRACE_MS = 20000;
const MIN_PLAYERS = 2;

const SEAT_COLORS_MAP = {
  1: 'red',
  2: 'green',
  3: 'blue',
  4: 'yellow'
};

// ── সাপ লুডুর কনস্ট্যান্ট ──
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

// ── ক্লাসিক লুডুর কনস্ট্যান্ট ──
// প্রতিটি প্লেয়ারের ট্র্যাকে:
// -1 = ঘরের ভেতর (Base)
// 0..50 = সাধারণ ৫২ ঘরের লুপে রিলেটিভ স্টেপ (প্রতিটি প্লেয়ারের স্টার্ট ঘর 0)
// 51..55 = নিজের রঙিন হোম রো (Safe)
// 56 = পাকা ঘর / হোম (Finished)
const LUDO_START_OFFSET = {
  1: 0,   // লাল
  2: 13,  // সবুজ
  3: 26,  // নীল
  4: 39   // হলুদ
};

// গ্লোবাল ৫২-ঘরের লুপে নিরাপদ ঘর (স্টার্ট ঘর + স্টার ঘর)
const LUDO_SAFE_GLOBAL = new Set([0, 8, 13, 21, 26, 34, 39, 47]);

function getLudoGlobalPos(seat, relStep) {
  if (relStep < 0 || relStep > 50) return null;
  return (LUDO_START_OFFSET[seat] + relStep) % 52;
}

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
  const base = {
    type: game.type,
    status: game.status,
    hostSeat: game.hostSeat,
    players: [...game.players],
    winners: [...(game.winners || [])],
    leftPlayers: [...(game.leftPlayers || [])],
    turnIdx: game.turnIdx,
    currentTurnSeat: game.players[game.turnIdx] ?? null,
    turnEndsAt: game.turnEndsAt || null,
    lastRoll: game.lastRoll,
    lastEvent: game.lastEvent,
    winnerSeat: (game.winners && game.winners[0]) || null,
    colors: SEAT_COLORS_MAP
  };

  if (game.type === 'ludo') {
    const tokensCopy = {};
    Object.entries(game.tokens || {}).forEach(([s, arr]) => {
      tokensCopy[s] = [...arr];
    });
    return {
      ...base,
      tokens: tokensCopy,
      awaitingMove: Boolean(game.awaitingMove),
      movableTokens: [...(game.movableTokens || [])],
      pendingRolls: [...(game.pendingRolls || [])],
      consecutiveSixes: game.consecutiveSixes || 0
    };
  }

  return {
    ...base,
    positions: { ...game.positions },
    pendingMove: game.pendingMove || 0,
    consecutiveOnes: game.consecutiveOnes || 0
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
    if (!seat) return;

    if (current.type === 'ludo' && current.awaitingMove && current.movableTokens.length > 0) {
      executeLudoMove(tableId, seat, current.movableTokens[0], io, true);
    } else {
      executeRoll(tableId, seat, io, true);
    }
  }, TURN_DURATION_MS);

  turnTimers.set(tableId, timer);
}

function advanceTurn(game) {
  if (game.type === 'ludo') {
    game.awaitingMove = false;
    game.movableTokens = [];
    game.pendingRolls = [];
    game.consecutiveSixes = 0;
  } else {
    game.pendingMove = 0;
    game.consecutiveOnes = 0;
  }
  if (!game.players || game.players.length === 0) return;
  game.turnIdx = (game.turnIdx + 1) % game.players.length;
}

function finishPlayer(game, seat, tableId, io) {
  if (!game.winners.includes(seat)) {
    game.winners.push(seat);
  }
  if (game.lastEvent) game.lastEvent.rank = game.winners.length;

  const idx = game.players.indexOf(seat);
  if (idx !== -1) {
    game.players.splice(idx, 1);
    if (idx < game.turnIdx) {
      game.turnIdx -= 1;
    }
  }

  game.pendingMove = 0;
  game.consecutiveOnes = 0;
  game.awaitingMove = false;
  game.movableTokens = [];
  game.pendingRolls = [];
  game.consecutiveSixes = 0;

  if (game.players.length <= 1) {
    game.status = 'ended';
    game.turnEndsAt = null;
    io.to(tableId).emit('game_updated', serializeGame(game));
    return true;
  }

  if (game.turnIdx >= game.players.length) {
    game.turnIdx = 0;
  }
  scheduleTurnTimer(tableId, io);
  io.to(tableId).emit('game_updated', serializeGame(game));
  return true;
}

// ── ক্লাসিক লুডু: কোন কোন গুটি চাল দেওয়া যাবে ──
function getMovableLudoTokens(game, seat, roll) {
  const arr = game.tokens[seat] || [];
  const movable = [];
  for (let i = 0; i < arr.length; i++) {
    const pos = arr[i];
    if (pos === 56) continue; // পাকা হয়ে গেছে
    if (pos === -1) {
      if (roll === 6) movable.push(i);
    } else if (pos + roll <= 56) {
      movable.push(i);
    }
  }
  return movable;
}

// ── ক্লাসিক লুডু: pendingRolls থেকে পরবর্তী playable চাল বের করা ──
function prepareNextPendingRoll(tableId, seat, io, isAuto = false) {
  const game = tableGames.get(tableId);
  if (!game || game.status !== 'playing' || game.type !== 'ludo') return false;

  while (game.pendingRolls && game.pendingRolls.length > 0) {
    const nextRoll = game.pendingRolls[0];
    const movable = getMovableLudoTokens(game, seat, nextRoll);

    if (movable.length === 0) {
      // এই জমা চাল দিয়ে কিছু নড়ানো যাচ্ছে না, পরেরটায় যাও
      game.pendingRolls.shift();
      continue;
    }

    game.lastRoll = nextRoll;
    game.awaitingMove = true;
    game.movableTokens = movable;

    // যদি একটাই গুটি চালার মতো থাকে তবে সরাসরি চাল দিয়ে দাও
    if (movable.length === 1) {
      return executeLudoMove(tableId, seat, movable[0], io, isAuto);
    }

    game.lastEvent = {
      kind: 'ludo_choose',
      seat,
      roll: nextRoll,
      movable,
      isAuto,
      ts: Date.now()
    };
    scheduleTurnTimer(tableId, io);
    io.to(tableId).emit('game_updated', serializeGame(game));
    return true;
  }

  return false;
}

// ── ক্লাসিক লুডু: গুটি সরানোর মূল লজিক ──
function executeLudoMove(tableId, seat, tokenIdx, io, isAuto = false) {
  const game = tableGames.get(tableId);
  if (!game || game.status !== 'playing' || game.type !== 'ludo') return false;
  if (game.players[game.turnIdx] !== seat) return false;
  if (!game.awaitingMove) return false;
  if (!game.movableTokens.includes(tokenIdx)) return false;

  clearTurnTimer(tableId);

  const hasQueued = Array.isArray(game.pendingRolls) && game.pendingRolls.length > 0;
  const roll = hasQueued ? game.pendingRolls.shift() : game.lastRoll;
  game.lastRoll = roll;

  const from = game.tokens[seat][tokenIdx];
  const to = from === -1 ? 0 : from + roll;
  game.tokens[seat][tokenIdx] = to;

  let captured = null;
  // সাধারণ লুপে (0..50) অন্য কারও গুটি কাটা যায় কি না চেক
  if (to >= 0 && to <= 50) {
    const targetGlobal = getLudoGlobalPos(seat, to);
    if (!LUDO_SAFE_GLOBAL.has(targetGlobal)) {
      for (const otherSeat of game.players) {
        if (otherSeat === seat) continue;
        const otherTokens = game.tokens[otherSeat] || [];
        for (let j = 0; j < otherTokens.length; j++) {
          const oPos = otherTokens[j];
          if (oPos >= 0 && oPos <= 50 && getLudoGlobalPos(otherSeat, oPos) === targetGlobal) {
            otherTokens[j] = -1; // কেটে ঘরে পাঠাও
            captured = { seat: otherSeat, tokenIdx: j };
          }
        }
      }
    }
  }

  const reachedHome = to === 56;
  const allHome = (game.tokens[seat] || []).every((p) => p === 56);
  // ৬-এর বোনাস রোল রোলিং ফেজেই নেওয়া হয়ে গেছে; এখানে কাটা বা হোমে গেলে বোনাস রোল
  const getsBonusRoll = Boolean(captured) || reachedHome;

  game.lastEvent = {
    kind: captured
      ? 'ludo_capture'
      : reachedHome
        ? 'ludo_home'
        : from === -1
          ? 'ludo_exit'
          : isAuto
            ? 'timeout'
            : 'ludo_move',
    seat,
    tokenIdx,
    roll,
    from,
    to,
    captured,
    bonus: getsBonusRoll && !allHome,
    isAuto,
    ts: Date.now()
  };

  game.awaitingMove = false;
  game.movableTokens = [];

  if (allHome) {
    return finishPlayer(game, seat, tableId, io);
  }

  // আগে যদি আরও জমা চাল (pendingRolls) বাকি থাকে, সেগুলো একে একে শেষ করো
  if (game.pendingRolls && game.pendingRolls.length > 0) {
    // কাটা বা হোম হলে জমা চাল শেষ হওয়ার পর বোনাস রোল পাবে — এখানে এই মুহূর্তের ইভেন্ট পাঠাই
    const nextRoll = game.pendingRolls[0];
    const nextMovable = getMovableLudoTokens(game, seat, nextRoll);

    if (nextMovable.length > 0) {
      game.awaitingMove = true;
      game.movableTokens = nextMovable;
      game.lastRoll = nextRoll;
      game.bonusAfterQueue = Boolean(game.bonusAfterQueue || getsBonusRoll);
      scheduleTurnTimer(tableId, io);
      io.to(tableId).emit('game_updated', serializeGame(game));
      return true;
    }

    // বাকি জমা চালগুলোতে কোনো গুটি চালার মতো না থাকলে সেগুলো বাদ দাও
    while (game.pendingRolls.length > 0) {
      const r = game.pendingRolls[0];
      const m = getMovableLudoTokens(game, seat, r);
      if (m.length > 0) {
        game.awaitingMove = true;
        game.movableTokens = m;
        game.lastRoll = r;
        game.bonusAfterQueue = Boolean(game.bonusAfterQueue || getsBonusRoll);
        scheduleTurnTimer(tableId, io);
        io.to(tableId).emit('game_updated', serializeGame(game));
        return true;
      }
      game.pendingRolls.shift();
    }
  }

  const finalBonus = getsBonusRoll || Boolean(game.bonusAfterQueue);
  game.bonusAfterQueue = false;

  if (finalBonus) {
    scheduleTurnTimer(tableId, io);
  } else {
    advanceTurn(game);
    scheduleTurnTimer(tableId, io);
  }

  io.to(tableId).emit('game_updated', serializeGame(game));
  return true;
}

function executeRoll(tableId, seat, io, isAuto = false) {
  const game = tableGames.get(tableId);
  if (!game || game.status !== 'playing') return false;

  const currentSeat = game.players[game.turnIdx];
  if (currentSeat !== seat) return false;

  // ── ক্লাসিক লুডুর ডাইস রোল (pendingRolls + ৩ ছক্কা বাতিল) ──
  if (game.type === 'ludo') {
    if (game.awaitingMove) return false;
    clearTurnTimer(tableId);

    if (!Array.isArray(game.pendingRolls)) game.pendingRolls = [];

    const roll = crypto.randomInt(1, 7);
    game.lastRoll = roll;

    if (roll === 6) {
      const nextSixes = (game.consecutiveSixes || 0) + 1;
      if (nextSixes >= 3) {
        // পরপর তিনবার ৬: জমা হওয়া সব চাল বাতিল, কোনো গুটি নড়বে না
        game.lastEvent = {
          kind: 'triple_six',
          seat,
          roll,
          isAuto,
          ts: Date.now()
        };
        game.bonusAfterQueue = false;
        advanceTurn(game);
        scheduleTurnTimer(tableId, io);
        io.to(tableId).emit('game_updated', serializeGame(game));
        return true;
      }

      game.consecutiveSixes = nextSixes;
      game.pendingRolls.push(6);
      game.lastEvent = {
        kind: 'ludo_choose',
        seat,
        roll: 6,
        queued: true,
        isAuto,
        ts: Date.now()
      };
      // এখনই গুটি নড়বে না — প্লেয়ার আবার ডাইস চালবে
      scheduleTurnTimer(tableId, io);
      io.to(tableId).emit('game_updated', serializeGame(game));
      return true;
    }

    // ৬ বাদে অন্য সংখ্যা উঠলে কিউতে যোগ করে রোলিং শেষ
    game.consecutiveSixes = 0;
    game.pendingRolls.push(roll);

    const hasPlayable = prepareNextPendingRoll(tableId, seat, io, isAuto);
    if (!hasPlayable) {
      game.lastEvent = {
        kind: 'ludo_no_move',
        seat,
        roll,
        isAuto,
        ts: Date.now()
      };
      game.bonusAfterQueue = false;
      advanceTurn(game);
      scheduleTurnTimer(tableId, io);
      io.to(tableId).emit('game_updated', serializeGame(game));
    }
    return true;
  }

  // ── সাপ লুডুর ডাইস রোল (আগের মতোই) ──
  clearTurnTimer(tableId);

  const roll = crypto.randomInt(1, 7);
  const from = game.positions[seat] ?? 0;

  if (roll === 1 && from === 99 && (game.pendingMove || 0) === 0) {
    game.positions[seat] = 100;
    game.lastRoll = 1;
    game.lastEvent = {
      kind: isAuto ? 'timeout' : 'move',
      seat,
      roll: 1,
      totalMove: 1,
      from: 99,
      mid: 100,
      to: 100,
      isAuto,
      ts: Date.now()
    };
    return finishPlayer(game, seat, tableId, io);
  }

  if (roll === 1) {
    const nextOnes = (game.consecutiveOnes || 0) + 1;

    if (nextOnes >= 3) {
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

  const totalMove = (game.pendingMove || 0) + roll;

  if (from === 0 && (game.pendingMove || 0) === 0) {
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

  if (target === 100) {
    return finishPlayer(game, seat, tableId, io);
  }

  advanceTurn(game);
  scheduleTurnTimer(tableId, io);
  io.to(tableId).emit('game_updated', serializeGame(game));
  return true;
}

function createOrJoinGame(tableId, seat, gameType = 'snakes', io) {
  const safeType = gameType === 'ludo' ? 'ludo' : 'snakes';
  const existing = tableGames.get(tableId);
  if (existing && existing.status === 'playing') {
    return { ok: false, error: 'already_playing' };
  }

  if (!existing || existing.status === 'ended' || existing.type !== safeType) {
    clearTableDisconnectTimers(tableId);
    const fresh = {
      type: safeType,
      status: 'lobby',
      hostSeat: seat,
      players: [seat],
      winners: [],
      leftPlayers: [],
      positions: { [seat]: 0 },
      tokens: safeType === 'ludo' ? { [seat]: [-1, -1, -1, -1] } : {},
      awaitingMove: false,
      movableTokens: [],
      pendingRolls: [],
      bonusAfterQueue: false,
      consecutiveSixes: 0,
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
    if (existing.type === 'ludo') {
      existing.tokens[seat] = [-1, -1, -1, -1];
    } else {
      existing.positions[seat] = 0;
    }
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
  game.awaitingMove = false;
  game.movableTokens = [];
  game.pendingRolls = [];
  game.bonusAfterQueue = false;
  game.consecutiveSixes = 0;
  game.turnIdx = 0;
  game.lastRoll = null;
  game.lastEvent = null;

  if (game.type === 'ludo') {
    game.tokens = {};
    game.players.forEach((s) => {
      game.tokens[s] = [-1, -1, -1, -1];
    });
  } else {
    game.players.forEach((s) => {
      game.positions[s] = 0;
    });
  }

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
    if (game.tokens) delete game.tokens[seat];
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
      const wasCurrent = idx === game.turnIdx;
      if (idx < game.turnIdx) {
        game.turnIdx -= 1;
      } else if (game.turnIdx >= game.players.length) {
        game.turnIdx = 0;
      }
      if (wasCurrent) {
        game.pendingMove = 0;
        game.consecutiveOnes = 0;
        game.awaitingMove = false;
        game.movableTokens = [];
        game.pendingRolls = [];
        game.bonusAfterQueue = false;
        game.consecutiveSixes = 0;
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
  game.awaitingMove = false;
  game.movableTokens = [];
  game.pendingRolls = [];
  game.bonusAfterQueue = false;
  game.consecutiveSixes = 0;
  game.turnIdx = 0;
  game.lastRoll = null;
  game.lastEvent = null;

  if (game.type === 'ludo') {
    game.tokens = {};
    allSeats.forEach((s) => {
      game.tokens[s] = [-1, -1, -1, -1];
    });
  } else {
    game.positions = {};
    allSeats.forEach((s) => {
      game.positions[s] = 0;
    });
  }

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
  executeLudoMove,
  leaveGame,
  scheduleDisconnectLeave,
  cancelDisconnectLeave,
  rematchGame,
  getGameForTable,
  clearGameForTable
};