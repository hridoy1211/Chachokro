const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

const app = express();
app.use(cors());

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

const tables = new Map();
let tableCounter = 1;
let totalVisitsToday = 0;
const MAX_SEATS = 4;

app.get('/stats', (req, res) => {
  res.json({
    onlineUsers: io.engine.clientsCount,
    activeTables: tables.size,
    totalVisitsSinceStart: totalVisitsToday
  });
});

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

io.on('connection', (socket) => {
  let currentTableId = null;

  const joinTableLogic = (tea = 'দুধ চা', excludeTableId = null) => {
    totalVisitsToday++;
    currentTableId = findOrCreateTable(excludeTableId);
    const members = tables.get(currentTableId);
    const seat = getAvailableSeat(members);

    const newUser = { id: socket.id, seat, tea };
    members.push(newUser);
    socket.join(currentTableId);

    socket.emit('joined', { me: newUser, members });
    socket.to(currentTableId).emit('members_updated', { members });
    io.to(currentTableId).emit('system_message', {
      id: `sys_${Date.now()}_${Math.random()}`,
      text: `অতিথি ${seat} টেবিলে বসেছেন (${tea})`
    });
  };

  socket.on('join_table', ({ tea = 'দুধ চা' } = {}) => {
    if (currentTableId) handleLeave();
    joinTableLogic(tea, null);
  });

  socket.on('next_table', ({ tea = 'দুধ চা' } = {}) => {
    const oldTableId = currentTableId;
    if (currentTableId) handleLeave();
    joinTableLogic(tea, oldTableId);
  });

  socket.on('send_message', ({ text, replyTo = null }) => {
    if (!currentTableId || !tables.has(currentTableId)) return;
    const cleanText = (text || '').trim();
    if (!cleanText) return;

    const members = tables.get(currentTableId);
    const sender = members.find((m) => m.id === socket.id);
    if (!sender) return;

    io.to(currentTableId).emit('receive_message', {
      id: `msg_${Date.now()}_${Math.random()}`,
      seat: sender.seat,
      tea: sender.tea,
      text: cleanText,
      replyTo,
      reactions: {},
      time: new Date().toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
      })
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

  socket.on('refill_tea', ({ tea }) => {
    if (!currentTableId || !tables.has(currentTableId)) return;
    const members = tables.get(currentTableId);
    const user = members.find((m) => m.id === socket.id);
    if (!user) return;

    user.tea = tea;
    io.to(currentTableId).emit('members_updated', { members });
    io.to(currentTableId).emit('system_message', {
      id: `sys_${Date.now()}_${Math.random()}`,
      text: `অতিথি ${user.seat} এক কাপ ${tea} রিফিল করলেন ☕`
    });
  });

  const handleLeave = () => {
    if (!currentTableId || !tables.has(currentTableId)) return;
    const members = tables.get(currentTableId);
    const leavingUser = members.find((m) => m.id === socket.id);

    const updatedMembers = members.filter((m) => m.id !== socket.id);
    socket.leave(currentTableId);

    if (updatedMembers.length === 0) {
      tables.delete(currentTableId);
    } else {
      tables.set(currentTableId, updatedMembers);
      if (leavingUser) {
        io.to(currentTableId).emit('members_updated', { members: updatedMembers });
        io.to(currentTableId).emit('system_message', {
          id: `sys_${Date.now()}_${Math.random()}`,
          text: `অতিথি ${leavingUser.seat} টেবিল থেকে উঠে গেছেন`
        });
      }
    }
    currentTableId = null;
  };

  socket.on('leave_table', handleLeave);
  socket.on('disconnect', handleLeave);
});

const PORT = process.env.PORT || 4000;
server.listen(PORT, () => {
  console.log(`Chayer Adda server running on http://localhost:${PORT}`);
});