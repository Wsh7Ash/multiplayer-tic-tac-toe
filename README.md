# Multiplayer Tic-Tac-Toe

Real-time multiplayer Tic-Tac-Toe game with rooms, chat, and WebSocket connectivity.

## Features

- **Multiplayer Rooms**: Create and join game rooms
- **Real-time Gameplay**: Instant moves via WebSockets
- **Live Chat**: In-game chat with opponents
- **Room Management**: List available rooms and player counts
- **Game State**: Win/draw detection and game reset
- **Responsive Design**: Works on desktop and mobile
- **Player Names**: Customizable player names

## Quick Start

1. **Install dependencies**:
```bash
npm install
```

2. **Start server**:
```bash
npm start
```

3. **Open game**: Navigate to `http://localhost:3002`

## How to Play

### Creating a Room
1. Enter your player name
2. Optionally enter a room name
3. Click "Create Room"
4. Wait for another player to join

### Joining a Room
1. Enter your player name
2. Select from available rooms list
3. Click to join

### Playing the Game
- Players take turns placing X and O
- First to get 3 in a row wins
- Chat with opponent during gameplay
- Reset game to play again

## Game Controls

- **Click cells** to make moves
- **Reset Game** to start over
- **Leave Room** to return to lobby
- **Chat** to communicate with opponent

## API Endpoints

- `GET /api/rooms` - List all rooms
- `GET /api/room/:id` - Get room details
- `GET /health` - Service health check

## Technologies

- **Backend**: Node.js, Express
- **Real-time**: Socket.IO
- **Frontend**: HTML5, CSS3, JavaScript
- **Styling**: CSS Grid, Flexbox, Glassmorphism

## Configuration

### Port
Default port is 3002. Change with `PORT` environment variable:
```bash
PORT=8080 npm start
```

## Deployment

### Production
1. Install dependencies: `npm install --production`
2. Set environment variables
3. Start with process manager: `pm2 start server.js`

### Docker
```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install --production
COPY . .
EXPOSE 3002
CMD ["npm", "start"]
```

## Browser Support

- Chrome 80+
- Firefox 75+
- Safari 13+
- Edge 80+

## License

MIT License
