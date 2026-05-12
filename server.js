/**
 * Multiplayer Tic-Tac-Toe Server
 * Real-time multiplayer game with rooms and chat
 */

const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const cors = require('cors');
const { v4: uuidv4 } = require('uuid');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Game state storage
const rooms = new Map();
const players = new Map();

class GameRoom {
    constructor(id, name) {
        this.id = id;
        this.name = name;
        this.players = [];
        this.board = Array(9).fill(null);
        this.currentPlayer = 'X';
        this.gameActive = false;
        this.winner = null;
        this.chat = [];
        this.createdAt = new Date();
    }

    addPlayer(player) {
        if (this.players.length < 2) {
            this.players.push(player);
            player.roomId = this.id;
            
            if (this.players.length === 2) {
                this.gameActive = true;
                this.players[0].symbol = 'X';
                this.players[1].symbol = 'O';
            }
            
            return true;
        }
        return false;
    }

    removePlayer(playerId) {
        this.players = this.players.filter(p => p.id !== playerId);
        if (this.players.length < 2) {
            this.gameActive = false;
        }
    }

    makeMove(position, player) {
        if (!this.gameActive || this.board[position] || player.symbol !== this.currentPlayer) {
            return false;
        }

        this.board[position] = player.symbol;
        
        if (this.checkWinner()) {
            this.gameActive = false;
            this.winner = player;
        } else if (this.board.every(cell => cell !== null)) {
            this.gameActive = false;
            this.winner = 'draw';
        } else {
            this.currentPlayer = this.currentPlayer === 'X' ? 'O' : 'X';
        }
        
        return true;
    }

    checkWinner() {
        const winPatterns = [
            [0, 1, 2], [3, 4, 5], [6, 7, 8], // Rows
            [0, 3, 6], [1, 4, 7], [2, 5, 8], // Columns
            [0, 4, 8], [2, 4, 6] // Diagonals
        ];

        for (const pattern of winPatterns) {
            const [a, b, c] = pattern;
            if (this.board[a] && this.board[a] === this.board[b] && this.board[a] === this.board[c]) {
                return true;
            }
        }
        return false;
    }

    reset() {
        this.board = Array(9).fill(null);
        this.currentPlayer = 'X';
        this.gameActive = this.players.length === 2;
        this.winner = null;
    }

    addMessage(player, message) {
        this.chat.push({
            player: player.name,
            message: message,
            timestamp: new Date()
        });
        
        // Keep only last 50 messages
        if (this.chat.length > 50) {
            this.chat.shift();
        }
    }

    getState() {
        return {
            id: this.id,
            name: this.name,
            players: this.players.map(p => ({
                id: p.id,
                name: p.name,
                symbol: p.symbol,
                isCurrentPlayer: p.symbol === this.currentPlayer
            })),
            board: this.board,
            currentPlayer: this.currentPlayer,
            gameActive: this.gameActive,
            winner: this.winner ? (this.winner === 'draw' ? 'draw' : this.winner.name) : null,
            chat: this.chat,
            playerCount: this.players.length,
            maxPlayers: 2
        };
    }
}

// Socket.IO connection handling
io.on('connection', (socket) => {
    console.log('Player connected:', socket.id);

    // Create new player
    const player = {
        id: socket.id,
        name: `Player ${socket.id.substring(0, 6)}`,
        roomId: null,
        symbol: null
    };
    
    players.set(socket.id, player);

    // Send available rooms
    socket.emit('roomsList', Array.from(rooms.values()).map(room => ({
        id: room.id,
        name: room.name,
        playerCount: room.players.length,
        maxPlayers: 2,
        gameActive: room.gameActive
    })));

    // Create room
    socket.on('createRoom', (roomName) => {
        const roomId = uuidv4();
        const room = new GameRoom(roomId, roomName || `Room ${roomId.substring(0, 6)}`);
        rooms.set(roomId, room);
        
        socket.join(roomId);
        room.addPlayer(player);
        
        socket.emit('roomCreated', room.getState());
        socket.emit('joinedRoom', room.getState());
        
        // Broadcast updated rooms list
        broadcastRoomsList();
    });

    // Join room
    socket.on('joinRoom', (roomId) => {
        const room = rooms.get(roomId);
        if (!room) {
            socket.emit('error', 'Room not found');
            return;
        }

        if (room.addPlayer(player)) {
            socket.join(roomId);
            socket.emit('joinedRoom', room.getState());
            io.to(roomId).emit('roomUpdate', room.getState());
            
            // Broadcast updated rooms list
            broadcastRoomsList();
        } else {
            socket.emit('error', 'Room is full');
        }
    });

    // Leave room
    socket.on('leaveRoom', () => {
        if (player.roomId) {
            const room = rooms.get(player.roomId);
            if (room) {
                room.removePlayer(player.id);
                socket.leave(player.roomId);
                socket.emit('leftRoom');
                io.to(player.roomId).emit('roomUpdate', room.getState());
                
                // Delete empty rooms
                if (room.players.length === 0) {
                    rooms.delete(player.roomId);
                }
                
                player.roomId = null;
                player.symbol = null;
                
                // Broadcast updated rooms list
                broadcastRoomsList();
            }
        }
    });

    // Make move
    socket.on('makeMove', (position) => {
        if (!player.roomId) return;
        
        const room = rooms.get(player.roomId);
        if (room && room.makeMove(position, player)) {
            io.to(player.roomId).emit('gameUpdate', room.getState());
        }
    });

    // Reset game
    socket.on('resetGame', () => {
        if (!player.roomId) return;
        
        const room = rooms.get(player.roomId);
        if (room) {
            room.reset();
            io.to(player.roomId).emit('gameUpdate', room.getState());
        }
    });

    // Send chat message
    socket.on('chatMessage', (message) => {
        if (!player.roomId) return;
        
        const room = rooms.get(player.roomId);
        if (room) {
            room.addMessage(player, message);
            io.to(player.roomId).emit('chatUpdate', room.chat);
        }
    });

    // Update player name
    socket.on('updateName', (name) => {
        player.name = name || `Player ${socket.id.substring(0, 6)}`;
        
        if (player.roomId) {
            const room = rooms.get(player.roomId);
            if (room) {
                io.to(player.roomId).emit('roomUpdate', room.getState());
            }
        }
        
        broadcastRoomsList();
    });

    // Disconnect
    socket.on('disconnect', () => {
        console.log('Player disconnected:', socket.id);
        
        if (player.roomId) {
            const room = rooms.get(player.roomId);
            if (room) {
                room.removePlayer(player.id);
                io.to(player.roomId).emit('roomUpdate', room.getState());
                
                // Delete empty rooms
                if (room.players.length === 0) {
                    rooms.delete(player.roomId);
                }
                
                // Broadcast updated rooms list
                broadcastRoomsList();
            }
        }
        
        players.delete(socket.id);
    });
});

// Helper function to broadcast rooms list
function broadcastRoomsList() {
    const roomsList = Array.from(rooms.values()).map(room => ({
        id: room.id,
        name: room.name,
        playerCount: room.players.length,
        maxPlayers: 2,
        gameActive: room.gameActive
    }));
    
    io.emit('roomsList', roomsList);
}

// API Routes
app.get('/api/rooms', (req, res) => {
    const roomsList = Array.from(rooms.values()).map(room => ({
        id: room.id,
        name: room.name,
        playerCount: room.players.length,
        maxPlayers: 2,
        gameActive: room.gameActive,
        createdAt: room.createdAt
    }));
    
    res.json(roomsList);
});

app.get('/api/room/:id', (req, res) => {
    const room = rooms.get(req.params.id);
    if (room) {
        res.json(room.getState());
    } else {
        res.status(404).json({ error: 'Room not found' });
    }
});

app.get('/health', (req, res) => {
    res.json({ 
        status: 'healthy', 
        timestamp: new Date().toISOString(),
        connectedPlayers: players.size,
        activeRooms: rooms.size
    });
});

// Start server
const PORT = process.env.PORT || 3002;
server.listen(PORT, () => {
    console.log(`Multiplayer Tic-Tac-Toe server running on port ${PORT}`);
    console.log(`Open http://localhost:${PORT} to play`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
    console.log('SIGTERM received, shutting down gracefully');
    server.close(() => {
        console.log('Server closed');
        process.exit(0);
    });
});
