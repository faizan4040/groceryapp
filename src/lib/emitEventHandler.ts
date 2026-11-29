import axios from "axios"
import React from "react"

async function emitEventHandler(event: string, data: any, socketId?: string) {
  try {
    // the socket server sends to room `userId` when given, otherwise to everyone
    await axios.post(`${process.env.NEXT_PUBLIC_SOCKET_SERVER}/notify`, {
      userId: socketId,
      socketId,
      event,
      data,
    }, {
      timeout: 4000,
      // proves to the socket server that this notification comes from our own backend
      headers: { 'x-socket-secret': process.env.SOCKET_SECRET ?? '' },
    });
  } catch (error) {
    console.log("Emit error:", error);
  }
}
export default emitEventHandler
