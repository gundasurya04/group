import http from "node:http";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { Server as SocketIOServer } from "socket.io";
import { ENV } from "./config/env.js";
import { ensureDatabaseInitialized } from "./db/bootstrap.js";
import { pool } from "./db/pool.js";
import { resolveUserFromToken } from "./middleware/auth.js";
import { addressesRouter } from "./routes/addresses.js";
import { adminRouter } from "./routes/admin.js";
import { authRouter } from "./routes/auth.js";
import { cartRouter } from "./routes/cart.js";
import { catalogRouter } from "./routes/catalog.js";
import { groupsRouter } from "./routes/groups.js";
import { notificationsRouter } from "./routes/notifications.js";
import { ordersRouter } from "./routes/orders.js";
import { postGroupMessage } from "./services/chatService.js";
import { registerSocketServer } from "./services/notificationService.js";
import { errorHandler } from "./utils/errors.js";

const LAN_OR_TUNNEL_ORIGIN_RE =
  /^https?:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)(:\d+)?$|^https:\/\/([a-z0-9.-]+\.(trycloudflare\.com|lhr\.life|loca\.lt|ngrok-free\.app)|[a-z0-9-]+\.(github\.io|onrender\.com))$/i;

function isAllowedOrigin(origin: string | undefined): boolean {
  if (!origin) return true;
  if (ENV.CORS_ORIGINS.includes(origin)) return true;
  return LAN_OR_TUNNEL_ORIGIN_RE.test(origin);
}

const corsOriginHandler = (
  origin: string | undefined,
  callback: (err: Error | null, allow?: boolean) => void
) => {
  if (isAllowedOrigin(origin)) {
    callback(null, true);
  } else {
    callback(new Error(`Origin not allowed by CORS: ${origin}`));
  }
};

const app = express();

app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(
  cors({
    origin: corsOriginHandler,
    credentials: true,
    exposedHeaders: ["Content-Disposition"],
  })
);
app.use(express.json({ limit: "2mb" }));

app.use("/api", catalogRouter);
app.use("/api", authRouter);
app.use("/api", addressesRouter);
app.use("/api", cartRouter);
app.use("/api", groupsRouter);
app.use("/api", ordersRouter);
app.use("/api", notificationsRouter);
app.use("/api", adminRouter);

app.use(errorHandler);

const server = http.createServer(app);
const io = new SocketIOServer(server, {
  cors: {
    origin: corsOriginHandler,
    methods: ["GET", "POST"],
    credentials: true,
  },
});

registerSocketServer(io);

io.use(async (socket, next) => {
  const token =
    typeof socket.handshake.auth?.token === "string"
      ? socket.handshake.auth.token
      : typeof socket.handshake.headers.authorization === "string"
      ? socket.handshake.headers.authorization.replace(/^Bearer\s+/i, "")
      : null;

  const user = await resolveUserFromToken(token);
  if (!user) {
    next(new Error("Unauthorized"));
    return;
  }
  socket.data.user = user;
  next();
});

io.on("connection", (socket) => {
  const user = socket.data.user;
  if (user) {
    socket.join(`user:${user.id}`);
  }

  socket.on("group:join_room", (groupId: number | string) => {
    const gid = Number(groupId);
    if (Number.isFinite(gid) && gid > 0) {
      socket.join(`group:${gid}`);
    }
  });

  socket.on("group:leave_room", (groupId: number | string) => {
    const gid = Number(groupId);
    if (Number.isFinite(gid) && gid > 0) {
      socket.leave(`group:${gid}`);
    }
  });

  socket.on(
    "chat:send",
    async (
      payload: {
        groupOrderId: number;
        content: string;
        messageType?: "TEXT" | "PRODUCT_SHARE" | "ANNOUNCEMENT";
        productId?: number | null;
      },
      ack?: (res: { ok: boolean; error?: string; message?: unknown }) => void
    ) => {
      try {
        const msg = await postGroupMessage({
          groupOrderId: Number(payload.groupOrderId),
          senderId: user.id,
          senderDisplayName: user.fullName,
          senderRole: user.role,
          messageType: payload.messageType,
          content: String(payload.content || ""),
          productId: payload.productId ?? null,
        });
        ack?.({ ok: true, message: msg });
      } catch (err) {
        ack?.({
          ok: false,
          error: err instanceof Error ? err.message : "Failed to send message.",
        });
      }
    }
  );
});

async function boot() {
  await pool.query("SELECT 1");
  await ensureDatabaseInitialized();
  server.listen(ENV.PORT, () => {
    console.log(`GroupCart Node+Express+SocketIO server running on http://localhost:${ENV.PORT}`);
  });
}

boot().catch((err) => {
  console.error("Failed to start GroupCart server:", err);
  process.exit(1);
});
