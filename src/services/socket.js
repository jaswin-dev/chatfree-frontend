import { io } from "socket.io-client";
import { API_BASE } from "./api.js";

let socket = null;
let currentToken = "";

export function connectSocket(token) {
  if (socket && currentToken === token) {
    if (!socket.connected) socket.connect();
    return socket;
  }
  if (socket) socket.disconnect();
  currentToken = token;
  socket = io(API_BASE, {
    auth: { token },
    transports: ["websocket", "polling"],
    reconnection: true,
    reconnectionDelay: 500,
    reconnectionDelayMax: 3000,
  });
  return socket;
}

export function disconnectSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
    currentToken = "";
  }
}
