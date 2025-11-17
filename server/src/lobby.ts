import WebSocket from "ws";
import { VideoStateDB } from "../db/videoStateDb";

/**
 * Represents a video operation (PLAY, PAUSE, SEEK, SYNC)
 * SYNC is used to synchronize new clients to the current video state
 */
export interface Operation {
    type: 'PLAY' | 'PAUSE' | 'SEEK' | 'SYNC';
    timestamp: number;
    createdAt: string;
    isPlaying?: boolean; // Only used for SYNC operations
}

/**
 * Coordinates video playback synchronization for a single watch party session.
 *
 * A lobby manages all connected clients for a specific session, routing video control
 * operations (play, pause, seek) between participants to maintain synchronized playback.
 * Each lobby maintains its own set of active WebSocket connections and handles message
 * distribution to ensure all viewers stay in sync.
 */
export class Lobby {
    private readonly sessionId;
    private readonly websockets: Array<WebSocket> = [];
    private readonly operationQueue: Array<Operation> = [];
    private isProcessingQueue: boolean = false;

    /**
     * Creates a new lobby for the specified session.
     *
     * @param sessionId - The unique identifier for the watch party session
     */
    public constructor(sessionId: string) {
        this.sessionId = sessionId
    }

    /**
     * Distributes a video operation to all participants except the originator.
     *
     * @param operation - The video control operation to broadcast (play, pause, or seek)
     * @param sender - The WebSocket connection that initiated the operation
     */
    public broadcastToOthers(operation: Operation, sender: WebSocket) {
        for (const ws of this.websockets) {
            if (ws !== sender && ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify(
                    operation
                ))
            }
        }
    }

    /**
     * Retrieves the session identifier for this lobby.
     *
     * @returns The unique session ID associated with this lobby
     */
    public getSessionId() {
        return this.sessionId;
    }

    /**
     * Registers a new participant in this watch party session.
     * Sends the current video state to the new participant for synchronization.
     *
     * @param ws - The WebSocket connection to add to the lobby
     */
    public async addWebSocket(ws: WebSocket) {
        this.websockets.push(ws);
        console.log('added websocket to lobby %s, total: %d', this.sessionId, this.websockets.length);

        // Send initial video state to the new client for sync
        await this.sendInitialState(ws);
    }

    /**
     * Fetches the current video state from the database and sends it to a client.
     * This allows new participants to sync with the current playback state.
     *
     * @param ws - The WebSocket connection to send the state to
     */
    private async sendInitialState(ws: WebSocket) {
        try {
            const videoState = await VideoStateDB.getVideoState(this.sessionId);

            if (videoState && ws.readyState === WebSocket.OPEN) {
                const syncOperation: Operation = {
                    type: 'SYNC',
                    timestamp: videoState.currentTime,
                    createdAt: videoState.lastUpdated.toISOString()
                };

                // Add isPlaying flag for sync operation
                const syncMessage = {
                    ...syncOperation,
                    isPlaying: videoState.isPlaying
                };

                ws.send(JSON.stringify(syncMessage));
                console.log('sent initial state to new client for session %s: time=%d, playing=%s',
                    this.sessionId, videoState.currentTime, videoState.isPlaying);
            }
        } catch (error) {
            console.error('error sending initial state for session %s:', this.sessionId, error);
        }
    }

    /**
     * Unregisters a participant from this watch party session.
     *
     * @param ws - The WebSocket connection to remove from the lobby
     */
    public removeWebSocket(ws: WebSocket) {
        const index = this.websockets.indexOf(ws);
        if (index !== -1) {
            this.websockets.splice(index, 1);
            console.log('removed websocket from lobby %s, total: %d', this.sessionId, this.websockets.length);
        }
    }

    /**
     * Adds an operation to the FIFO queue for persistence.
     * Triggers background processing if not already running.
     *
     * @param operation - The video operation to persist
     */
    public enqueueOperation(operation: Operation) {
        this.operationQueue.push(operation);
        console.log('added operation to lobby %s queue, total: %d', this.sessionId, this.operationQueue.length);

        // Trigger processing if not already running
        this.processQueue();
    }

    /**
     * Background worker that processes queued operations and persists them to the database.
     * Processes operations in FIFO order and updates the video state accordingly.
     */
    private async processQueue() {
        // Prevent concurrent processing
        if (this.isProcessingQueue) {
            return;
        }

        this.isProcessingQueue = true;

        try {
            while (this.operationQueue.length > 0) {
                const operation = this.operationQueue.shift();
                if (!operation) continue;

                try {
                    // Get current state or create default
                    let currentState = await VideoStateDB.getVideoState(this.sessionId);

                    if (!currentState) {
                        // Initialize state if it doesn't exist
                        currentState = {
                            sessionId: this.sessionId,
                            currentTime: 0,
                            isPlaying: false,
                            lastUpdated: new Date()
                        };
                    }

                    // Update state based on operation type
                    switch (operation.type) {
                        case 'PLAY':
                            currentState.currentTime = operation.timestamp;
                            currentState.isPlaying = true;
                            break;
                        case 'PAUSE':
                            currentState.currentTime = operation.timestamp;
                            currentState.isPlaying = false;
                            break;
                        case 'SEEK':
                            currentState.currentTime = operation.timestamp;
                            break;
                    }
                    currentState.lastUpdated = new Date(operation.createdAt);

                    // Persist to database
                    await VideoStateDB.upsertVideoState(currentState);
                    console.log('persisted %s operation for session %s at time %d',
                        operation.type, this.sessionId, operation.timestamp);

                } catch (error) {
                    console.error('error persisting operation for session %s:', this.sessionId, error);
                }
            }
        } finally {
            this.isProcessingQueue = false;
        }
    }
}