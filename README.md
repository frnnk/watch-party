A real-time synchronized video watch party application that allows multiple users to watch YouTube videos together with synchronized playback controls.

## Architecture

This project uses a client-server architecture with WebSocket communication:

### Backend (Express + WebSocket + SQLite)
- **Express Server**: REST API for session management (`/api/sessions`)
- **WebSocket Server**: Bidirectional communication for video synchronization
- **SQLite Database**: Persistent storage for sessions and lobby video states
- **Lobby System**: Manages WebSocket connections per session and coordinates video operations
- **Async Queue Worker Per Lobby**: Persists video state operations asynchronously per lobby

### Frontend (React + TypeScript)
- **React**: Single-page application with React Router
- **WebSocket Client**: Connects to backend server to send and receive video operations
- **Video Player**: ReactPlayer component for YouTube playback
- **Material-UI**: Component library for UI elements

### Key Features
- **Session Management**: Create and join watch party sessions via unique session IDs
- **Real-time Sync**: WebSocket-based broadcasting of PLAY, PAUSE, and SEEK operations
- **Persistent Session Lobbies**: Lobby information stored in SQLite
- **Persistent Video State**: Video states stored in SQLite with UTC timestamps
- **Auto-Sync for New Users**: New users joining a lobby automatically get synced to current video state using the server-side video state and local time calculations
- **FIFO Operation Queue**: Operations are persisted in order per lobby, without blocking real-time broadcasts

## Folder Structure

```
watch-party/
├── client/                          # React frontend
│   ├── public/                      # Static assets
│   ├── src/
│   │   ├── components/
│   │   │   └── VideoPlayer.tsx      # YouTube player with WebSocket sync
│   │   ├── routes/
│   │   │   ├── CreateSession.tsx    # Session creation page
│   │   │   └── WatchSession.tsx     # Watch party page
│   │   ├── App.tsx                  # Main app component
│   │   └── index.tsx                # Entry point
│   ├── .env                         # Environment variables (server URLs)
│   └── package.json
│
├── server/                          # Express backend
│   ├── db/
│   │   ├── sessionDb.ts             # Session database operations
│   │   ├── videoStateDb.ts          # Video state database operations
│   │   └── sessions.db              # SQLite database file
│   ├── src/
│   │   ├── lobby.ts                 # Lobby class for session management
│   │   ├── websocket.ts             # WebSocket server singleton
│   ├── package.json
│   └── server.ts  
│
└── README.md
```

## How to Run

### Setup and Run

1. **Install dependencies for both client and server:**
   ```bash
   cd server
   npm install
   cd ../client
   npm install
   ```

2. **Configure environment variables:**
   - The client `.env` file is already configured with:
     ```
     REACT_APP_SERVER_URL=http://localhost:4000
     REACT_APP_SERVER_WS_URL=ws://localhost:4000
     ```
   - Update these if running on a different host/port on the server side

3. **Start the server:**
   ```bash
   cd server
   npm run dev
   ```
   Server will run on `http://localhost:4000` or any desired port

4. **Start the client (in a new terminal):**
   ```bash
   cd client
   npm start
   ```
   Client will run on `http://localhost:3000`

5. **Use the application:**
   - Open `http://localhost:3000` in your browser
   - Create a new watch party session with a YouTube URL
   - Share the session link with others to watch together
   - All participants will have synchronized playback controls