import sqlite3 from "sqlite3";

/**
 * Represents a watch party session.
 *
 * @property sessionId - Unique identifier for the session
 * @property url - YouTube video URL for the watch party
 * @property createdAt - Timestamp when the session was created
 * @property closed - Whether the session has been closed
 */
export interface Session {
    sessionId: string;
    url: string;
    createdAt: Date;
    closed: boolean;
}

/**
 * Session Db for reference.
 */
export const db = new sqlite3.Database('./db/sessions.db', (err) => {
    if (err) {
        console.error('session database error:', err.message);
    } else {
        console.log('connected to sqlite3 session database');
        initializeSessionDatabase();
    }
});

/**
 * Sets up the database schema for session storage.
 */
function initializeSessionDatabase() {
    db.run(`
        CREATE TABLE IF NOT EXISTS sessions (
            sessionId TEXT PRIMARY KEY,
            url TEXT NOT NULL,
            createdAt TEXT NOT NULL,
            closed INTEGER DEFAULT 0
        )
    `, (err) => {
        if (err) {
            console.error('error initializing table:', err.message);
        } else {
            console.log('session table is ready');
        }
    });
}

/**
 * Database operations for managing watch party sessions.
 *
 * Provides async/await interface for session CRUD operations including creation,
 * retrieval, existence checks, and closing sessions. All operations use Promises
 * to wrap the underlying SQLite callback-based API.
 */
export const SessionDB = {
    /**
     * Creates a new watch party session in the database.
     *
     * @param session - The session data to persist
     * @returns Promise that resolves when the session is created
     * @throws Error if the session already exists or database operation fails
     */
    createSession(session: Session): Promise<void> {
        return new Promise((resolve, reject) => {
            const sql = `INSERT INTO sessions (sessionId, url, createdAt, closed) VALUES (?, ?, ?, ?)`;
            db.run(sql, [
                session.sessionId,
                session.url,
                session.createdAt.toISOString(),
                session.closed ? 1 : 0
            ], (err) => {
                if (err) reject(err);
                else resolve();
            });
        });
    },

    /**
     * Retrieves a session by its unique identifier.
     *
     * @param sessionId - The unique identifier of the session to retrieve
     * @returns Promise resolving to the session if found, null otherwise
     * @throws Error if database operation fails
     */
    getSession(sessionId: string): Promise<Session | null> {
        return new Promise((resolve, reject) => {
            const sql = `SELECT * FROM sessions WHERE sessionId = ?`;
            db.get(sql, [sessionId], (err, row: any) => {
                if (err) {
                    reject(err);
                } else if (!row) {
                    resolve(null);
                } else {
                    resolve({
                        sessionId: row.sessionId,
                        url: row.url,
                        createdAt: new Date(row.createdAt),
                        closed: row.closed === 1
                    });
                }
            });
        });
    },

    /**
     * Checks whether a session exists in the database.
     *
     * @param sessionId - The unique identifier of the session to check
     * @returns Promise resolving to true if the session exists, false otherwise
     * @throws Error if database operation fails
     */
    sessionExists(sessionId: string): Promise<boolean> {
        return new Promise((resolve, reject) => {
            const sql = `SELECT 1 FROM sessions WHERE sessionId = ? LIMIT 1`;
            db.get(sql, [sessionId], (err, row) => {
                if (err) reject(err);
                else resolve(!!row);
            });
        });
    },

    /**
     * Marks a session as closed in the database.
     *
     * @param sessionId - The unique identifier of the session to close
     * @returns Promise that resolves when the session is marked as closed
     * @throws Error if database operation fails
     */
    closeSession(sessionId: string): Promise<void> {
        return new Promise((resolve, reject) => {
            const sql = `UPDATE sessions SET closed = 1 WHERE sessionId = ?`;
            db.run(sql, [sessionId], (err) => {
                if (err) reject(err);
                else resolve();
            });
        });
    }
};

export default db;