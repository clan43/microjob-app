import { createServer, type IncomingMessage } from "node:http";
import type { Duplex } from "node:stream";
import next from "next";
import mongoose from "mongoose";
import { WebSocket, WebSocketServer } from "ws";
import { getVerifiedRequestSession } from "./lib/serverAuth";
import { connectDB } from "./lib/db";
import CarromMatch from "./models/CarromMatch";

const DEV = process.argv.includes("--dev");
if (!DEV && !process.env.NODE_ENV) (process.env as Record<string, string | undefined>).NODE_ENV = "production";

const HOST = process.env.HOST || "0.0.0.0";
const PORT = Number.parseInt(process.env.PORT || "3000", 10);
const WS_PATH = "/ws/carrom";
const HEARTBEAT_MS = 25_000;
const MAX_CONNECTIONS_PER_PLAYER = 3;
const MAX_MESSAGES_PER_SECOND = 60;
const MAX_MESSAGE_BYTES = 16 * 1024;

type PlayerSide = "player1" | "player2";
type SocketMeta = {
  matchId: string;
  userId: string;
  side: PlayerSide;
  opponentId: string;
  isAlive: boolean;
  messageWindowStartedAt: number;
  messagesInWindow: number;
};
type Room = Map<string, Set<WebSocket>>;

// Rooms and transient live signals exist only in this Node process.
// Durable game state continues to live in MongoDB through the existing API.
const rooms = new Map<string, Room>();
const socketMeta = new WeakMap<WebSocket, SocketMeta>();

const app = next({ dev: DEV, hostname: HOST, port: PORT });

function getHeaderValue(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] || "";
  return value || "";
}

function makeFetchRequest(incoming: IncomingMessage): Request {
  const headers = new Headers();
  for (const [name, value] of Object.entries(incoming.headers)) {
    if (typeof value === "string") headers.set(name, value);
    else if (Array.isArray(value)) headers.set(name, value.join(", "));
  }

  const host = getHeaderValue(incoming.headers.host) || "localhost";
  const forwardedProto = getHeaderValue(incoming.headers["x-forwarded-proto"])
    .split(",")[0]
    .trim();
  const protocol = forwardedProto === "https" ? "https" : "http";
  const path = incoming.url || "/";
  return new Request(`${protocol}://${host}${path}`, { method: "GET", headers });
}

function isAllowedOrigin(incoming: IncomingMessage): boolean {
  const origin = getHeaderValue(incoming.headers.origin);
  if (!origin) return true;

  try {
    const originHost = new URL(origin).host.toLowerCase();
    const forwardedHost = getHeaderValue(incoming.headers["x-forwarded-host"])
      .split(",")[0]
      .trim()
      .toLowerCase();
    const requestHost = getHeaderValue(incoming.headers.host).toLowerCase();
    const allowedHosts = new Set([forwardedHost, requestHost].filter(Boolean));

    const configuredOrigins = (process.env.WS_ALLOWED_ORIGINS || "")
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean);
    for (const configuredOrigin of configuredOrigins) {
      try {
        allowedHosts.add(new URL(configuredOrigin).host.toLowerCase());
      } catch {
        // Ignore malformed optional configuration instead of failing startup.
      }
    }

    return allowedHosts.has(originHost);
  } catch {
    return false;
  }
}

function rejectUpgrade(socket: Duplex, status: number, reason: string) {
  if (socket.destroyed) return;
  const statusText =
    status === 400 ? "Bad Request" :
    status === 401 ? "Unauthorized" :
    status === 403 ? "Forbidden" :
    status === 404 ? "Not Found" :
    status === 409 ? "Conflict" :
    status === 410 ? "Gone" :
    status === 429 ? "Too Many Requests" : "Service Unavailable";
  const body = Buffer.from(reason, "utf8");
  socket.end(
    `HTTP/1.1 ${status} ${statusText}\r\n` +
      "Connection: close\r\n" +
      "Content-Type: text/plain; charset=utf-8\r\n" +
      `Content-Length: ${body.length}\r\n` +
      "Cache-Control: no-store\r\n\r\n" +
      body.toString("utf8"),
  );
}

function sendJson(socket: WebSocket, payload: Record<string, unknown>) {
  if (socket.readyState !== WebSocket.OPEN) return;
  socket.send(JSON.stringify(payload));
}

function getRoom(matchId: string): Room {
  let room = rooms.get(matchId);
  if (!room) {
    room = new Map<string, Set<WebSocket>>();
    rooms.set(matchId, room);
  }
  return room;
}

function sendToUser(matchId: string, userId: string, payload: Record<string, unknown>) {
  const sockets = rooms.get(matchId)?.get(userId);
  if (!sockets) return;
  for (const socket of sockets) sendJson(socket, payload);
}

// Lets the Next.js API routes (validated shot saves) push a live signal to a player's open sockets.
// globalThis is shared with the routes because Next runs inside this same Node process.
(globalThis as any).__carromPush = (matchId: string, userId: string, payload: Record<string, unknown>) => {
  try {
    sendToUser(String(matchId), String(userId), payload);
  } catch {
    // live push is best-effort; the HTTP polling fallback still delivers the same data
  }
};

const isFiniteNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);

function removeFromRoom(socket: WebSocket) {
  const meta = socketMeta.get(socket);
  if (!meta) return;

  const room = rooms.get(meta.matchId);
  const userSockets = room?.get(meta.userId);
  if (!room || !userSockets) return;

  userSockets.delete(socket);
  if (userSockets.size > 0) return;

  room.delete(meta.userId);
  if (room.size === 0) rooms.delete(meta.matchId);

  sendToUser(meta.matchId, meta.opponentId, {
    type: "peer:status",
    side: meta.side,
    online: false,
  });
}

function attachSocketToRoom(
  socket: WebSocket,
  matchId: string,
  userId: string,
  side: PlayerSide,
  opponentId: string,
) {
  const room = getRoom(matchId);
  const userSockets = room.get(userId) || new Set<WebSocket>();
  if (userSockets.size >= MAX_CONNECTIONS_PER_PLAYER) {
    socket.close(1013, "Too many connections for this player");
    return;
  }

  const opponentOnline = room.has(opponentId);
  const wasAlreadyOnline = userSockets.size > 0;
  userSockets.add(socket);
  room.set(userId, userSockets);

  socketMeta.set(socket, {
    matchId,
    userId,
    side,
    opponentId,
    isAlive: true,
    messageWindowStartedAt: Date.now(),
    messagesInWindow: 0,
  });

  sendJson(socket, {
    type: "room:ready",
    matchId,
    side,
    opponentOnline,
  });

  if (!wasAlreadyOnline) {
    sendToUser(matchId, opponentId, {
      type: "peer:status",
      side,
      online: true,
    });
  }
}

async function handleCarromUpgrade(
  incoming: IncomingMessage,
  socket: Duplex,
  head: Buffer,
  webSocketServer: WebSocketServer,
) {
  if (incoming.method !== "GET") {
    rejectUpgrade(socket, 400, "Invalid WebSocket request.");
    return;
  }

  if (!isAllowedOrigin(incoming)) {
    rejectUpgrade(socket, 403, "Origin is not allowed.");
    return;
  }

  let url: URL;
  try {
    url = new URL(incoming.url || "/", `http://${getHeaderValue(incoming.headers.host) || "localhost"}`);
  } catch {
    rejectUpgrade(socket, 400, "Invalid WebSocket URL.");
    return;
  }

  const matchId = url.searchParams.get("matchId") || "";
  // Never accept credentials in the query string. Browser connections use the
  // existing HttpOnly token cookie; non-browser clients may use Authorization.
  if (url.searchParams.has("token") || url.searchParams.has("authorization")) {
    rejectUpgrade(socket, 400, "Send authentication through the session cookie.");
    return;
  }
  if (!/^[a-f\d]{24}$/i.test(matchId) || !mongoose.isValidObjectId(matchId)) {
    rejectUpgrade(socket, 400, "Invalid match ID.");
    return;
  }

  try {
    const session = await getVerifiedRequestSession(makeFetchRequest(incoming));
    if (!session || session.isBanned || session.role !== "user") {
      rejectUpgrade(socket, 401, "Please sign in with an active player account.");
      return;
    }

    await connectDB();
    const match = (await CarromMatch.findById(matchId)
      .select("player1Id player2Id status")
      .lean()) as { player1Id?: string; player2Id?: string; status?: string } | null;

    if (!match) {
      rejectUpgrade(socket, 404, "Match not found.");
      return;
    }
    if (match.status !== "active") {
      rejectUpgrade(socket, 410, "This match is no longer active.");
      return;
    }

    const userId = session.userId;
    let side: PlayerSide;
    let opponentId: string;
    if (match.player1Id === userId) {
      side = "player1";
      opponentId = match.player2Id || "";
    } else if (match.player2Id === userId) {
      side = "player2";
      opponentId = match.player1Id || "";
    } else {
      // Do not reveal whether a different user's match ID exists.
      rejectUpgrade(socket, 404, "Match not found.");
      return;
    }

    const currentConnections = rooms.get(matchId)?.get(userId)?.size || 0;
    if (currentConnections >= MAX_CONNECTIONS_PER_PLAYER) {
      rejectUpgrade(socket, 429, "Too many connections for this player.");
      return;
    }

    webSocketServer.handleUpgrade(incoming, socket, head, (webSocket) => {
      attachSocketToRoom(webSocket, matchId, userId, side, opponentId);
      webSocketServer.emit("connection", webSocket, incoming);
    });
  } catch (error) {
    console.error(
      "Carrom WebSocket handshake failed:",
      error instanceof Error ? error.message : "Unknown error",
    );
    rejectUpgrade(socket, 503, "The live game server is temporarily unavailable.");
  }
}

async function main() {
  if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) {
    throw new Error(`Invalid PORT value: ${process.env.PORT}`);
  }

  await app.prepare();
  const handle = app.getRequestHandler();
  const nextUpgradeHandler = app.getUpgradeHandler();
  const webSocketServer = new WebSocketServer({
    noServer: true,
    maxPayload: MAX_MESSAGE_BYTES,
    perMessageDeflate: false,
  });

  webSocketServer.on("connection", (socket) => {
    const meta = socketMeta.get(socket);
    if (!meta) {
      socket.close(1008, "Missing room authorization");
      return;
    }

    socket.on("pong", () => {
      const current = socketMeta.get(socket);
      if (current) current.isAlive = true;
    });

    socket.on("message", (raw, isBinary) => {
      const current = socketMeta.get(socket);
      if (!current) {
        socket.close(1008, "Unauthorized");
        return;
      }
      const messageBuffer = Buffer.isBuffer(raw)
        ? raw
        : raw instanceof ArrayBuffer
          ? Buffer.from(raw)
          : Buffer.concat(raw);
      if (isBinary || messageBuffer.byteLength > MAX_MESSAGE_BYTES) {
        socket.close(1003, "Only small JSON messages are accepted");
        return;
      }

      const now = Date.now();
      if (now - current.messageWindowStartedAt >= 1000) {
        current.messageWindowStartedAt = now;
        current.messagesInWindow = 0;
      }
      current.messagesInWindow += 1;
      if (current.messagesInWindow > MAX_MESSAGES_PER_SECOND) {
        socket.close(1008, "Message rate limit exceeded");
        return;
      }

      let message: unknown;
      try {
        message = JSON.parse(messageBuffer.toString("utf8"));
      } catch {
        socket.close(1007, "Invalid JSON message");
        return;
      }

      const data = message && typeof message === "object" ? (message as Record<string, any>) : null;
      if (data && data.type === "ping") {
        sendJson(socket, { type: "pong", at: now });
        return;
      }

      // Live aim: the striker position and the pull-back arrow are relayed straight to the opponent.
      // This is only a picture of what the shooter is doing; the rules and the saved shot still go through the HTTP API.
      if (data && data.type === "aim") {
        if (!Number.isInteger(data.base) || data.base < 0 || !isFiniteNumber(data.x) || data.x < -100 || data.x > 2000) {
          socket.close(1007, "Invalid aim message");
          return;
        }
        let aim: { ox: number; oy: number } | null = null;
        if (data.aim) {
          if (!isFiniteNumber(data.aim.ox) || !isFiniteNumber(data.aim.oy)) {
            socket.close(1007, "Invalid aim message");
            return;
          }
          const len = Math.hypot(data.aim.ox, data.aim.oy);
          const k = len > 600 ? 600 / len : 1;
          aim = {
            ox: Math.round(data.aim.ox * k * 10) / 10,
            // player 2's board is mirrored; the opponent expects player-1 view
            oy: Math.round((current.side === "player1" ? data.aim.oy : -data.aim.oy) * k * 10) / 10,
          };
        }
        sendToUser(current.matchId, current.opponentId, {
          type: "aim",
          by: current.side,
          base: data.base,
          x: data.x,
          aim,
        });
        return;
      }

      socket.close(1008, "Unsupported message type");
    });

    socket.on("close", () => removeFromRoom(socket));
    socket.on("error", () => removeFromRoom(socket));
  });

  const heartbeat = setInterval(() => {
    for (const socket of webSocketServer.clients) {
      const meta = socketMeta.get(socket);
      if (!meta) {
        socket.terminate();
        continue;
      }
      if (!meta.isAlive) {
        socket.terminate();
        continue;
      }
      meta.isAlive = false;
      socket.ping();
    }
  }, HEARTBEAT_MS);
  heartbeat.unref();

  const server = createServer((request, response) => {
    void handle(request, response);
  });

  server.on("upgrade", (request, socket, head) => {
    let pathname = "";
    try {
      pathname = new URL(
        request.url || "/",
        `http://${getHeaderValue(request.headers.host) || "localhost"}`,
      ).pathname;
    } catch {
      socket.destroy();
      return;
    }

    if (pathname !== WS_PATH) {
      // Preserve Next.js development HMR and any other Next-managed upgrades.
      void nextUpgradeHandler(request, socket, head);
      return;
    }

    void handleCarromUpgrade(request, socket, head, webSocketServer).catch((error) => {
      console.error("Carrom WebSocket upgrade error:", error);
      rejectUpgrade(socket, 503, "The live game server is temporarily unavailable.");
    });
  });

  server.listen(PORT, HOST, () => {
    console.log(`> SebaLagbe Next.js server listening on http://${HOST}:${PORT}`);
    console.log(`> Carrom WebSocket endpoint ready at ${WS_PATH}`);
  });

  let shuttingDown = false;
  const shutdown = () => {
    if (shuttingDown) return;
    shuttingDown = true;
    clearInterval(heartbeat);

    for (const socket of webSocketServer.clients) {
      socket.close(1001, "Server is restarting");
    }

    server.close(() => {
      webSocketServer.close(() => process.exit(0));
    });

    const forceExit = setTimeout(() => {
      for (const socket of webSocketServer.clients) socket.terminate();
      process.exit(0);
    }, 8_000);
    forceExit.unref();
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((error) => {
  console.error("Could not start the SebaLagbe server:", error);
  process.exit(1);
});
