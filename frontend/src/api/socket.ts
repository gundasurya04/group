import { io, type Socket } from "socket.io-client";

const configuredSocketUrl = (import.meta.env.VITE_SOCKET_URL || "").trim().replace(/\/+$/, "");
const isStaticPagesWithoutBackend =
  typeof window !== "undefined" &&
  window.location.hostname.endsWith(".github.io") &&
  !configuredSocketUrl;

const SOCKET_URL =
  configuredSocketUrl ||
  (typeof window !== "undefined" ? window.location.origin : "http://localhost:8080");

let socketInstance: Socket | null = null;
let socketToken: string | null = null;

export function getGroupSocket(token: string | null): Socket | null {
  if (isStaticPagesWithoutBackend) {
    return null;
  }
  if (!token) {
    if (socketInstance) {
      socketInstance.disconnect();
      socketInstance = null;
      socketToken = null;
    }
    return null;
  }

  if (socketInstance && socketToken === token) {
    return socketInstance;
  }

  if (socketInstance) {
    socketInstance.disconnect();
  }

  socketToken = token;
  socketInstance = io(SOCKET_URL, {
    auth: { token },
    transports: ["websocket", "polling"],
    autoConnect: true,
  });

  return socketInstance;
}

export function disconnectGroupSocket(): void {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
    socketToken = null;
  }
}
