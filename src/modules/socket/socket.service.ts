import { Injectable } from '@nestjs/common';
import { Server } from 'socket.io';

@Injectable()
export class SocketService {
  private server: Server;

  setServer(server: Server) {
    this.server = server;
  }

  emitToUser(userId: number | string, event: string, payload: any) {
    this.server.to(String(userId)).emit(event, payload);
  }

  emitToRoom(roomName: string, event: string, payload: any) {
    this.server.to(roomName).emit(event, payload);
  }

  emitToAll(event: string, payload: any) {
    this.server.emit(event, payload);
  }
}
