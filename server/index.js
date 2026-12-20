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

// অ্যাডমিনদের জন্য গোপন স্ট্যাটস রাউট: http://localhost:4000/stats
app.get('/stats', (req, res) => {
  res.json({
    onlineUsers: io.engine.clientsCount,
    activeTables: tables.size,
    totalVisitsSinceStart: totalVisitsToday
  });
});

function findOrCreateTable() {
  for (const [tableId, members] of tables.entries()) {
    if (members.length < MAX_SEATS) {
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

  socket.on('join_table', ({ tea = 'দুধ চা' } = {}) => {
    if (currentTableId) handleLeave();

    totalVisitsToday++;
    currentTableId = findOrCreateTable();
    const members = tables.get(currentTableId);
    const seat = getAvailableSeat(members);

    const newUser = { id: socket.id, seat, tea };
    members.push(newUser);
    socket.join(currentTableId);

    socket.emit('joined', { me: newUser, members });
    socket.to(currentTableId).emit('members_updated', { members });
    io.to(currentTableId).emit('system_message', {
      id: `sys_${Date.now()}_${Math.random()}`,
      text: `সদস্য ${seat} টেবিলে বসেছেন (${tea})`
    });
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
      time: new Date().toLocaleTimeString('bn-BD', {
        hour: '2-digit',
        minute: '2-digit'
      })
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
      text: `সদস্য ${user.seat} এক কাপ ${tea} রিফিল করলেন ☕`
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
          text: `সদস্য ${leavingUser.seat} টেবিল থেকে উঠে গেছেন`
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