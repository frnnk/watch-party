import express from 'express';
import http from 'http';
import cors from 'cors';
import { WsLobbyMapperSingleton } from './src/websocket';
import { Session, SessionDB} from './db/sessionDb';

// initialize express app
const app = express();
app.use(express.json());
app.use(cors());
const port = 4000;

// wrap app with http server and initialize websocket server
const server = http.createServer(app);
const lobbyMapper = WsLobbyMapperSingleton.getInstance(server);

app.get('/', (req, res) => {
    res.send('Hello World!');
})

/**
 * Creates a new watch party session.
 *
 * Validates the request payload and persists a new session to the database.
 * Each session is identified by a unique sessionId and associated with a YouTube video URL.
 *
 * @param req.body.sessionId - Unique identifier for the session
 * @param req.body.url - YouTube video URL for the watch party
 * @returns 201 - Session created successfully with session data
 * @returns 400 - Missing required fields (sessionId or url)
 * @returns 409 - Session with the given sessionId already exists
 * @returns 500 - Database operation failed
 */
app.post('/api/sessions', async (req, res) => {
    const { sessionId, url } = req.body;

    if (!sessionId || !url) {
        return res.status(400).json({
            error: 'sessionId and url are required'
        });
    }

    try {
        if (await SessionDB.sessionExists(sessionId)) {
            return res.status(409).json({
                error: 'session already exists'
            });
        }

        const session: Session = {
            sessionId,
            url,
            createdAt: new Date(),
            closed: false
        };
        await SessionDB.createSession(session);

        return res.status(201).json({
            message: 'Session created successfully',
            session
        });

    } catch (error) {
        if (error instanceof Error) {
            console.log(error.message);
            console.log(error.stack);
        }

        return res.status(500).json({
            error: 'error fetching from database'
        }); 
    }
});

/**
 * Retrieves session data by its unique identifier.
 *
 * Fetches the session details including the YouTube video URL and metadata
 * for a given sessionId. Used by clients to join existing watch party sessions.
 *
 * @param req.params.sessionId - The unique identifier of the session to retrieve
 * @returns 200 - Session data including url, createdAt, and closed status
 * @returns 400 - Missing sessionId parameter
 * @returns 404 - Session not found in database
 * @returns 500 - Database operation failed
 */
app.get('/api/sessions/:sessionId', async (req, res) => {
    const { sessionId } = req.params;

    if (!sessionId) {
        return res.status(400).json({
            error: 'sessionId is required'
        });
    }

    try {
        const session = await SessionDB.getSession(sessionId);

        if (!session) {
            return res.status(404).json({
                error: 'session not found'
            });
        }

        return res.status(200).json({ session });
    } catch (error) {
        if (error instanceof Error) {
            console.log(error.message);
            console.log(error.stack);
        }

        return res.status(500).json({
            error: 'error fetching from database'
        }); 
    }
});

server.listen(port, () => {
    console.log(`Listening on port ${port}`);
    console.log(`WebSocket server available at ws://localhost:${port}/ws`);
})

