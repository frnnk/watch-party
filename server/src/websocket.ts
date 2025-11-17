import { WebSocketServer } from 'ws';
import http from 'http';
import { Lobby, Operation } from './lobby';

/**
 * Manages WebSocket connections for video watch party sessions.
 *
 * This singleton coordinates real-time communication between clients in the same session,
 * ensuring video playback operations are synchronized across session-sharing participants. 
 * Each session is managed through a dedicated lobby that handles state coordination.
 */
export class WsLobbyMapperSingleton {
    private static instance: WsLobbyMapperSingleton;

    // instance fields
    private readonly wss: WebSocketServer;
    private readonly sessionIdToLobby: Map<string, Lobby> = new Map();

    /**
     * Initializes the WebSocket server and configures connection handling for video sessions.
     *
     * @param server - The HTTP server instance to attach the WebSocket server to
     */
    private constructor(server: http.Server) {
        this.wss = new WebSocketServer({
            server: server,
            path: '/ws'
        });
        console.log('websocket server set up');

        this.wss.on('connection', async (ws, req) => {
            // extract sessionId from query string
            // url format: ws://localhost:4000/ws?sid=testsessionid
            const u = new URL(req.url || '/', 'http://dummyurl');
            const sessionId = u.searchParams.get('sid');

            if (!sessionId) {
                console.log('no sessionId provided, closing connection');
                ws.close(1008, 'sessionId required');
                return;
            }
            console.log('connected websocket for session:', sessionId);
            const lobby = this.getLobbyFromSessionId(sessionId);
            await lobby?.addWebSocket(ws);

            ws.on('message', (message) => {
                const data = JSON.parse(message.toString());
                const operation: Operation = {
                    type: data.type,
                    timestamp: data.timestamp,
                    createdAt: new Date().toISOString()
                };

                // Broadcast immediately for real-time sync
                lobby?.broadcastToOthers(operation, ws);
                console.log('broadcasted session %s message: %s', sessionId, message);

                // Enqueue for background persistence
                lobby?.enqueueOperation(operation);
            })

            ws.on('error', (error) => {
                console.log(error);
            })

            ws.on('close', () => {
                console.log('websocket closed for session:', sessionId);
                lobby?.removeWebSocket(ws);
            })
        })
    }

    /**
     * Retrieves or creates a lobby for the specified session if one does not exist.
     *
     * @param sessionId - The unique identifier for the video session
     * @returns The lobby instance associated with the session
     */
    private getLobbyFromSessionId(sessionId: string) {
        if (!this.sessionIdToLobby.has(sessionId)) {
            const sessionLobby = new Lobby(sessionId); 
            this.sessionIdToLobby.set(sessionId, sessionLobby);

            return sessionLobby;
        }

        return this.sessionIdToLobby.get(sessionId);
    }

    /**
     * Provides access to the singleton WebSocket server instance.
     *
     * @param server - The HTTP server instance to initialize the WebSocket server with (only used on first call)
     * @returns The singleton instance of the WebSocket lobby mapper
     */
    public static getInstance(server: http.Server) {
        if (!WsLobbyMapperSingleton.instance) {
            WsLobbyMapperSingleton.instance = new WsLobbyMapperSingleton(server);
        }

        return WsLobbyMapperSingleton.instance
    }
}