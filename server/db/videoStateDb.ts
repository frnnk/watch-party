import sqlite3 from "sqlite3";
import { db as sessionDb } from "./sessionDb";

/**
 * Represents the video playback state within a session.
 *
 * @property sessionId - The session this video state belongs to
 * @property currentTime - Current playback position in seconds
 * @property isPlaying - Whether the video is currently playing or paused
 * @property lastUpdated - Timestamp when the state was last updated
 */
export interface VideoState {
    sessionId: string;
    currentTime: number;
    isPlaying: boolean;
    lastUpdated: Date;
}

/**
 * Video State Db for reference.
 */
export const db = sessionDb;

/**
 * Sets up the database schema for video state storage.
 */
function initializeVideoStateDatabase() {
    db.run(`
        CREATE TABLE IF NOT EXISTS video_states (
            sessionId TEXT PRIMARY KEY,
            currentTime REAL NOT NULL DEFAULT 0,
            isPlaying INTEGER NOT NULL DEFAULT 0,
            lastUpdated TEXT NOT NULL,
            FOREIGN KEY (sessionId) REFERENCES sessions(sessionId)
        )
    `, (err) => {
        if (err) {
            console.error('error initializing video_states table:', err.message);
        } else {
            console.log('video_states table is ready');
        }
    });
}

// Initialize the table when module loads
initializeVideoStateDatabase();

/**
 * Database operations for managing video playback state.
 *
 * Provides async/await interface for video state CRUD operations including creation,
 * retrieval, updates, and deletion. All operations use Promises to wrap the
 * underlying SQLite callback-based API.
 */
export const VideoStateDB = {
    /**
     * Creates or updates the video state for a session.
     *
     * @param videoState - The video state data to persist
     * @returns Promise that resolves when the video state is saved
     * @throws Error if database operation fails
     */
    upsertVideoState(videoState: VideoState): Promise<void> {
        return new Promise((resolve, reject) => {
            const sql = `
                INSERT INTO video_states (sessionId, currentTime, isPlaying, lastUpdated)
                VALUES (?, ?, ?, ?)
                ON CONFLICT(sessionId) DO UPDATE SET
                    currentTime = excluded.currentTime,
                    isPlaying = excluded.isPlaying,
                    lastUpdated = excluded.lastUpdated
            `;
            db.run(sql, [
                videoState.sessionId,
                videoState.currentTime,
                videoState.isPlaying ? 1 : 0,
                videoState.lastUpdated.toISOString()
            ], (err) => {
                if (err) reject(err);
                else resolve();
            });
        });
    },

    /**
     * Retrieves the video state for a specific session.
     *
     * @param sessionId - The unique identifier of the session
     * @returns Promise resolving to the video state if found, null otherwise
     * @throws Error if database operation fails
     */
    getVideoState(sessionId: string): Promise<VideoState | null> {
        return new Promise((resolve, reject) => {
            const sql = `SELECT * FROM video_states WHERE sessionId = ?`;
            db.get(sql, [sessionId], (err, row: any) => {
                if (err) {
                    reject(err);
                } else if (!row) {
                    resolve(null);
                } else {
                    resolve({
                        sessionId: row.sessionId,
                        currentTime: row.currentTime,
                        isPlaying: row.isPlaying === 1,
                        lastUpdated: new Date(row.lastUpdated)
                    });
                }
            });
        });
    },

    /**
     * Updates the current playback time for a session.
     *
     * @param sessionId - The unique identifier of the session
     * @param currentTime - The new playback position in seconds
     * @returns Promise that resolves when the time is updated
     * @throws Error if database operation fails
     */
    updateCurrentTime(sessionId: string, currentTime: number): Promise<void> {
        return new Promise((resolve, reject) => {
            const sql = `
                UPDATE video_states
                SET currentTime = ?, lastUpdated = ?
                WHERE sessionId = ?
            `;
            db.run(sql, [currentTime, new Date().toISOString(), sessionId], (err) => {
                if (err) reject(err);
                else resolve();
            });
        });
    },

    /**
     * Updates the playing state for a session.
     *
     * @param sessionId - The unique identifier of the session
     * @param isPlaying - Whether the video is playing or paused
     * @returns Promise that resolves when the state is updated
     * @throws Error if database operation fails
     */
    updatePlayingState(sessionId: string, isPlaying: boolean): Promise<void> {
        return new Promise((resolve, reject) => {
            const sql = `
                UPDATE video_states
                SET isPlaying = ?, lastUpdated = ?
                WHERE sessionId = ?
            `;
            db.run(sql, [isPlaying ? 1 : 0, new Date().toISOString(), sessionId], (err) => {
                if (err) reject(err);
                else resolve();
            });
        });
    },

    /**
     * Deletes the video state for a session.
     *
     * @param sessionId - The unique identifier of the session
     * @returns Promise that resolves when the video state is deleted
     * @throws Error if database operation fails
     */
    deleteVideoState(sessionId: string): Promise<void> {
        return new Promise((resolve, reject) => {
            const sql = `DELETE FROM video_states WHERE sessionId = ?`;
            db.run(sql, [sessionId], (err) => {
                if (err) reject(err);
                else resolve();
            });
        });
    },

    /**
     * Checks whether a video state exists for a session.
     *
     * @param sessionId - The unique identifier of the session
     * @returns Promise resolving to true if the video state exists, false otherwise
     * @throws Error if database operation fails
     */
    videoStateExists(sessionId: string): Promise<boolean> {
        return new Promise((resolve, reject) => {
            const sql = `SELECT 1 FROM video_states WHERE sessionId = ? LIMIT 1`;
            db.get(sql, [sessionId], (err, row) => {
                if (err) reject(err);
                else resolve(!!row);
            });
        });
    }
};

export default VideoStateDB;
