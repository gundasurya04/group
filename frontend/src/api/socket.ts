import { io, type Socket } from "socket.io-client";

const SOCKET_URL =
  import.meta.env.VITE_SOCKET_URL ||
  (typeof window !== "undefined" ? window.location.origin : "http://localhost:8080");

let socketInstance: Socket | null = null;
let socketToken: string | null = null;

export function getGroupSocket(token: string | null): Socket | null {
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
