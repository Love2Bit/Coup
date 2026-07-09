import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import path from 'path';
import { fileURLToPath } from 'url';
import { CoupGame } from './server/game.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

const PORT = process.env.PORT || 3000;

// Serve static files from public directory
app.use(express.static(path.join(__dirname, 'public')));

// Fallback to index.html for Single Page App
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Dictionary of active rooms: roomCode -> CoupGame instance
const rooms = new Map();

function broadcastState(roomCode) {
  const room = rooms.get(roomCode);
  if (!room) return;

  // Send state to each individual socket connected to the room
  room.players.forEach(player => {
    if (!player.isBot && player.isConnected) {
      const sanitizedState = room.getSanitizedState(player.id);
      io.to(player.id).emit('game_state', sanitizedState);
    }
  });
}

// Generate unique room code
function generateRoomCode() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  let code = '';
  do {
    code = '';
    for (let i = 0; i < 4; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
  } while (rooms.has(code));
  return code;
}

io.on('connection', (socket) => {
  console.log(`Socket connected: ${socket.id}`);
  let currentRoomCode = null;

  // Handle joining/creating a room
  socket.on('join_room', ({ roomCode, playerName }) => {
    let code = roomCode ? roomCode.toUpperCase() : null;
    let room;

    if (!code) {
      // Create new room
      code = generateRoomCode();
      room = new CoupGame(code, broadcastState);
      rooms.set(code, room);
      console.log(`Room created: ${code}`);
    } else {
      room = rooms.get(code);
      if (!room) {
        socket.emit('error_msg', 'Room not found.');
        return;
      }
    }

    // Check for reconnection
    const existingPlayer = room.players.find(p => p.name === playerName && !p.isBot && !p.isConnected);
    if (existingPlayer) {
      // Reconnect player
      existingPlayer.id = socket.id;
      existingPlayer.isConnected = true;
      room.addLog(`${playerName} reconnected!`);
      socket.join(code);
      currentRoomCode = code;
      room.update();
      return;
    }

    if (room.state !== 'LOBBY') {
      socket.emit('error_msg', 'Game is already in progress.');
      return;
    }

    if (room.players.length >= 6) {
      socket.emit('error_msg', 'Room is full.');
      return;
    }

    socket.join(code);
    currentRoomCode = code;

    room.addPlayer(socket.id, playerName);
  });

  // Add bot to lobby
  socket.on('add_bot', () => {
    if (!currentRoomCode) return;
    const room = rooms.get(currentRoomCode);
    if (!room || room.state !== 'LOBBY') return;

    // Generate cool names for bots
    const botNames = ['Duke Cyber', 'Jester Jax', 'Contessa Neon', 'Captain Volt', 'Assassin Blade', 'Protocol Bot'];
    const availableNames = botNames.filter(name => !room.players.some(p => p.name === name));
    const name = availableNames.length > 0 ? availableNames[Math.floor(Math.random() * availableNames.length)] : `Bot ${room.players.length + 1}`;

    const botId = `bot_${Math.random().toString(36).substr(2, 9)}`;
    room.addPlayer(botId, name, true);
  });

  // Start game
  socket.on('start_game', (data) => {
    if (!currentRoomCode) return;
    const room = rooms.get(currentRoomCode);
    if (!room || room.state !== 'LOBBY') return;
    room.start(data?.settings);
  });

  // Action declaration
  socket.on('declare_action', ({ actionName, targetId }) => {
    if (!currentRoomCode) return;
    const room = rooms.get(currentRoomCode);
    if (!room) return;
    room.declareAction(socket.id, actionName, targetId);
  });

  // Action response (allow/challenge/block)
  socket.on('respond_action', ({ responseType }) => {
    if (!currentRoomCode) return;
    const room = rooms.get(currentRoomCode);
    if (!room) return;
    room.registerResponse(socket.id, responseType);
  });

  // Counteraction response (allow/challenge)
  socket.on('respond_counteraction', ({ responseType }) => {
    if (!currentRoomCode) return;
    const room = rooms.get(currentRoomCode);
    if (!room) return;
    room.registerResponse(socket.id, responseType);
  });

  // Reveal card on challenge
  socket.on('reveal_card', ({ cardIndex }) => {
    if (!currentRoomCode) return;
    const room = rooms.get(currentRoomCode);
    if (!room) return;
    room.revealCard(socket.id, cardIndex);
  });

  // Discard card when losing influence
  socket.on('eliminate_card', ({ cardIndex }) => {
    if (!currentRoomCode) return;
    const room = rooms.get(currentRoomCode);
    if (!room) return;
    room.eliminateCard(socket.id, cardIndex);
  });

  // Complete exchange selection
  socket.on('exchange_cards', ({ keptCards }) => {
    if (!currentRoomCode) return;
    const room = rooms.get(currentRoomCode);
    if (!room) return;
    room.exchangeCards(socket.id, keptCards);
  });

  // Reset game to lobby
  socket.on('return_to_lobby', () => {
    console.log(`[SERVER] return_to_lobby received from socket ${socket.id} for room ${currentRoomCode}`);
    if (!currentRoomCode) {
      console.log(`[SERVER] return_to_lobby failed: no currentRoomCode associated with socket ${socket.id}`);
      return;
    }
    const room = rooms.get(currentRoomCode);
    if (!room) {
      console.log(`[SERVER] return_to_lobby failed: room ${currentRoomCode} not found in active rooms list`);
      return;
    }
    room.resetToLobby();
    console.log(`[SERVER] room ${currentRoomCode} successfully reset back to LOBBY state`);
  });

  // Disconnection handler
  socket.on('disconnect', () => {
    if (currentRoomCode) {
      const room = rooms.get(currentRoomCode);
      if (room) {
        room.removePlayer(socket.id);

        // If no human players left, clean up the room after 1 minute
        const humansLeft = room.players.some(p => !p.isBot && p.isConnected);
        if (!humansLeft) {
          setTimeout(() => {
            const currentRoom = rooms.get(currentRoomCode);
            if (currentRoom) {
              const currentHumans = currentRoom.players.some(p => !p.isBot && p.isConnected);
              if (!currentHumans) {
                currentRoom.clearTimer();
                rooms.delete(currentRoomCode);
                console.log(`Room cleaned up due to inactivity: ${currentRoomCode}`);
              }
            }
          }, 60000);
        }
      }
    }
  });
});

httpServer.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
