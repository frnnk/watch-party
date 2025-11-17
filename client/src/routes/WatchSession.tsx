import { useEffect, useState } from "react";
import VideoPlayer from "../components/VideoPlayer";
import { useNavigate, useParams } from "react-router-dom";
import { Box, Button, TextField, Tooltip } from "@mui/material";
// import WebSocket from "ws";
import LinkIcon from "@mui/icons-material/Link";
import AddCircleOutlineIcon from "@mui/icons-material/AddCircleOutline";

const WatchSession: React.FC = () => {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const [url, setUrl] = useState<string | null>(null);
  const [linkCopied, setLinkCopied] = useState(false);
  const [websocket, setWebsocket] = useState<WebSocket | null>(null); 

  useEffect(() => {
    const getSession = async () => {
      try {
        const response = await fetch(`${process.env.REACT_APP_SERVER_URL}/api/sessions/${sessionId}`);
        if (!response.ok) {
          console.log(`error: ${response.status} ${response.statusText}`);
          navigate('/');
          return;
        }

        // fetch url from session database
        const data = await response.json();
        console.log(data);
        setUrl(data.session.url);

        // setup websocket connection with sessionId as query parameter
        const socket = new WebSocket(`${process.env.REACT_APP_SERVER_WS_URL}/ws?sid=${sessionId}`);
        socket.onopen = () => {
          console.log('connected to room:', sessionId);
        }
        setWebsocket(socket);

      } catch (error) {
        console.log("internal error occured while fetching session");
        navigate('/');
      }
    }

    getSession();
  }, [sessionId]);

  if (!!url && websocket) {
    return (
      <>
        <Box
          width="100%"
          maxWidth={1000}
          display="flex"
          gap={1}
          marginTop={4}
          alignItems="center"
        >
          <TextField
            label="Youtube URL"
            variant="outlined"
            value={url}
            inputProps={{
              readOnly: true,
              disabled: true,
            }}
            fullWidth
          />
          <Tooltip title={linkCopied ? "Link copied" : "Copy link to share"}>
            <Button
              onClick={() => {
                navigator.clipboard.writeText(window.location.href);
                setLinkCopied(true);
                setTimeout(() => setLinkCopied(false), 2000);
              }}
              disabled={linkCopied}
              variant="contained"
              sx={{ whiteSpace: "nowrap", minWidth: "max-content" }}
            >
              <LinkIcon />
            </Button>
          </Tooltip>
          <Tooltip title="Create new watch party">
            <Button
              onClick={() => {
                navigate("/create");
              }}
              variant="contained"
              sx={{ whiteSpace: "nowrap", minWidth: "max-content" }}
            >
              <AddCircleOutlineIcon />
            </Button>
          </Tooltip>
        </Box>
        <VideoPlayer url={url} ws={websocket} />
      </>
    );
  }

  return null;
};

export default WatchSession;
