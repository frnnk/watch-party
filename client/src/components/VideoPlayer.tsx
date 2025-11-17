import { Box, Button } from "@mui/material";
import React, { useEffect, useRef, useState } from "react";
import ReactPlayer from "react-player";

interface VideoPlayerProps {
  url: string;
  ws: WebSocket;
  hideControls?: boolean;
}

/**
 * Represents a video operation (PLAY, PAUSE, SEEK, SYNC)
 * SYNC is used to synchronize new clients to the current video state
 */
interface Operation {
    type: 'PLAY' | 'PAUSE' | 'SEEK' | 'SYNC';
    timestamp: number;
    createdAt: string;
    isPlaying?: boolean; // Only used for SYNC operations
}

const VideoPlayer: React.FC<VideoPlayerProps> = ({ url, ws, hideControls }) => {
  const [hasJoined, setHasJoined] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [lastTime, setLastTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const player = useRef<ReactPlayer>(null);

  useEffect(() => {
    if (!ws) return;

    const handleMessage = (event: MessageEvent) => {
      try {
        console.log('Received WebSocket message:', event.data);
        const message = JSON.parse(event.data);
        const operation: Operation = {
          type: message.type,
          timestamp: message.timestamp,
          createdAt: message.createdAt,
          isPlaying: message.isPlaying
        }

        switch (operation.type) {
          case 'SYNC':
            // Sync new client to current video state using UTC timestamps
            const lastUpdatedUTC = new Date(operation.createdAt).getTime();
            const nowUTC = new Date().getTime();
            const elapsedSeconds = (nowUTC - lastUpdatedUTC) / 1000;

            let syncedTime = operation.timestamp;

            // If video was playing, calculate how much time has elapsed
            if (operation.isPlaying) {
              syncedTime = operation.timestamp + elapsedSeconds;
            }

            // Ensure time is bounded (can't be negative or exceed video duration)
            syncedTime = Math.max(0, syncedTime);

            console.log('SYNC: lastUpdated=%s, elapsed=%ds, originalTime=%d, syncedTime=%d, isPlaying=%s',
              operation.createdAt, elapsedSeconds.toFixed(2), operation.timestamp, syncedTime, operation.isPlaying);

            player.current?.seekTo(syncedTime);
            setPlaying(operation.isPlaying || false);
            setHasJoined(true); // Auto-join on sync
            break;
          case 'PLAY':
            player.current?.seekTo(operation.timestamp);
            setPlaying(true);
            break;
          case 'PAUSE':
            player.current?.seekTo(operation.timestamp);
            setPlaying(false);
            break;
          case 'SEEK':
            player.current?.seekTo(operation.timestamp);
            break;
        }
      } catch (error) {
        console.error('Error handling WebSocket message:', error);
      }
    };

    console.log('Setting up WebSocket message listener');
    ws.addEventListener('message', handleMessage);
    return () => {
      console.log('Cleaning up WebSocket message listener');
      ws.removeEventListener('message', handleMessage);
    };
  }, [ws])

  const handleReady = () => {
    setIsReady(true);
  };

  const handleEnd = () => {
    console.log("Video ended");
  };

  const handleSeek = (seconds: number) => {
    console.log("Seek detected to time:", seconds);

    if (ws && ws.readyState === WebSocket.OPEN) {
      const operation: Operation = {
        type: 'SEEK',
        timestamp: seconds,
        createdAt: new Date().toISOString()
      };
      ws.send(JSON.stringify(operation));
    }
  };

  const handlePlay = () => {
    if (playing) return;

    const resumedTime = player.current?.getCurrentTime();
    setPlaying(true);

    if (ws && ws.readyState === WebSocket.OPEN) {
      const operation: Operation = {
        type: 'PLAY',
        timestamp: resumedTime || 0,
        createdAt: new Date().toISOString()
      };
      ws.send(JSON.stringify(operation));
    }

    console.log(
      "User played video at time: ",
      resumedTime
    );
  };

  const handlePause = () => {
    const pausedTime = player.current?.getCurrentTime();
    setPlaying(false);

    if (ws && ws.readyState === WebSocket.OPEN) {
      const operation: Operation = {
        type: 'PAUSE',
        timestamp: pausedTime || 0,
        createdAt: new Date().toISOString()
      };
      ws.send(JSON.stringify(operation));
    }

    console.log(
      "User paused video at time: ",
      pausedTime
    );
  };

  const handleBuffer = () => {
    console.log("Video buffered");
  };

  const handleProgress = (state: {
    played: number;
    playedSeconds: number;
    loaded: number;
    loadedSeconds: number;
  }) => {
    const currentTime = state.playedSeconds;

    // if time jumped more than 2 second either direction, its a seek
    if (Math.abs(currentTime - lastTime) > 2) {
      handleSeek(currentTime);
    }

    setLastTime(currentTime);
    console.log("Video progress: ", state);
  };

  return (
    <Box
      width="100%"
      height="100%"
      display="flex"
      alignItems="center"
      justifyContent="center"
      flexDirection="column"
    >
      <Box
        width="100%"
        height="100%"
        display={hasJoined ? "flex" : "none"}
        flexDirection="column"
      >
        <ReactPlayer
          ref={player}
          url={url}
          playing={playing && hasJoined}
          controls={!hideControls}
          onReady={handleReady}
          onEnded={handleEnd}
          onSeek={handleSeek}
          onPlay={handlePlay}
          onPause={handlePause}
          onBuffer={handleBuffer}
          onProgress={handleProgress}
          width="100%"
          height="100%"
          style={{ pointerEvents: hideControls ? "none" : "auto" }}
        />
      </Box>
      {!hasJoined && isReady && (
        // Youtube doesn't allow autoplay unless you've interacted with the page already
        // So we make the user click "Join Session" button and then start playing the video immediately after
        // This is necessary so that when people join a session, they can seek to the same timestamp and start watching the video with everyone else
        <Button
          variant="contained"
          size="large"
          onClick={() => {
            setHasJoined(true);
            setPlaying(true);
          }}
        >
          Watch Session
        </Button>
      )}
    </Box>
  );
};

export default VideoPlayer;
