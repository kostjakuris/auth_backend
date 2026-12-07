import {
  ConnectedSocket,
  MessageBody,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { MessageService } from '../messages/message.service';
import {
  ChangeCurrentVersionMessageDto,
  CreateMessageDto,
  DeleteMessageDto,
  EditMessageDto,
  KickUserDto
} from '../messages/dto/message.dto';
import { RoomService } from '../room/room.service';
import { InjectModel } from '@nestjs/mongoose';
import { Message, MessageDocument } from '../../entities/message.schema';
import { Model } from 'mongoose';
import { SocketService } from '../socket/socket.service';

@WebSocketGateway({
  transports: ['websocket'],
  cors: {
    origin: process.env.FRONTEND_URL!,
    credentials: true,
    methods: ['GET', 'POST'],
  }
})
export class GatewayService implements OnGatewayInit {
  constructor(private messageService: MessageService, private roomService: RoomService,
    private socketService: SocketService,
    @InjectModel(Message.name) private messageModel: Model<MessageDocument>) {
  }

  @WebSocketServer()
  server: Server;

  afterInit(server: Server) {
    this.socketService.setServer(server);
  }
  
  @SubscribeMessage('sendMessage')
  async sendMessage(@MessageBody() body: CreateMessageDto) {
    const message: any = await this.messageService.saveMessage(body.roomId, body.userId, body.content, body.username,
      body.type, body.fullPath, body.fileName, body.fileSize,
    );
    if (message) {
      this.server.to(body.roomName).emit('getMessage', {
        userId: body.userId,
        _id: message._id,
        username: body.username,
        roomId: Number(message.roomId),
        message: body.content,
        fullPath: message.fullPath,
        fileName: message.fileName,
        fileSize: message.fileSize,
        createdAt: message.createdAt,
        type: message.type
      });
      this.server.emit('getLastMessage', {
        username: body.username,
        roomId: Number(message.roomId),
        message: body.content,
        fileName: message.fileName,
        createdAt: message.createdAt,
        type: message.type
      });
    }
  }
  
  @SubscribeMessage('editMessage')
  async editMessage(@MessageBody() body: EditMessageDto) {
    const message: any = await this.messageService.updateMessage(body.currentMessageId, body.messageUserId,
      body.content, body.userId, body.ownerId, body.type, body.fileSize, body.fullPath, body.fileName, body.mode
    );
    const lastMessage = await this.messageModel.find({roomId: body.roomId}).sort({createdAt: -1}).limit(1);

    if (message) {
      this.server.to(body.roomName).emit('getUpdatedMessage', {
        userId: body.userId,
        _id: message._id,
        username: body.username,
        message: body.content,
        fileName: message.fileName ?? null,
        fileSize: message.fileSize ?? null,
        fullPath: message.fullPath ?? null,
        type: message.type ?? null,
        isUpdated: message.isUpdated,
        changeKind: message.changeKind ?? null,
        updatedAt: message.updatedAt
      });
    }
    if (lastMessage) {
      this.server.emit('getLastMessage', {
        username: lastMessage[0].username,
        roomId: Number(lastMessage[0].roomId),
        message: lastMessage[0].message,
        fileName: lastMessage[0].fileName,
        type: lastMessage[0].type
      });
    }
  }
  
  @SubscribeMessage('deleteMessage')
  async deleteMessage(@MessageBody() body: DeleteMessageDto) {
    const message: any = await this.messageService.deleteMessage(body.messageId, body.messageUserId, body.ownerId,
      body.userId
    );
    const lastMessage = await this.messageModel.find({roomId: body.roomId}).sort({createdAt: -1}).limit(1);
    if (message) {
      this.server.to(body.roomName).emit('getDeletedId', {
        id: message._id,
        roomId: Number(message.roomId),
      });
      if (lastMessage[0]) {
        this.server.emit('getLastMessage', {
          username: lastMessage[0].username,
          roomId: Number(lastMessage[0].roomId),
          message: lastMessage[0].message,
          fileName: lastMessage[0].fileName,
          type: lastMessage[0].type
        });
      }
      
    }
  }
  
  @SubscribeMessage('kickUserFromRoom')
  async kickUser(@MessageBody() body: KickUserDto) {
    await this.roomService.removeUser(body.roomId, body.userId);
    this.server.to(body.roomName).emit('getKickedUser', {
      userId: body.userId,
      roomId: body.roomId
    });
    this.server.to(String(body.userId)).emit('getKickedFromRoom', {
      roomId: body.roomId,
    });
  }
  
  @SubscribeMessage('getDirectRoom')
  async getDirectRoom(
    @MessageBody() body: {userId: string, roomId: number},
  ) {
    const allRooms = await this.roomService.getAllRooms(Number(body.userId));
    const lastMessage = await this.messageModel.find({roomId: body.roomId}).sort({createdAt: -1}).limit(1);
    
    if (allRooms) {
      this.server.to(body.userId).emit('getAllRooms', {
        userId: Number(body.userId),
        rooms: allRooms,
        roomId: body.roomId,
      });
    }
    if (lastMessage.length) {
      this.server.to(body.userId).emit('getLastMessage', {
        username: lastMessage[0].username,
        roomId: Number(lastMessage[0].roomId),
        message: lastMessage[0].message,
        fileName: lastMessage[0].fileName,
        type: lastMessage[0].type
      });
    }
  }
  
  @SubscribeMessage('changeMessageVersion')
  async changeMessageVersion(@MessageBody() body: ChangeCurrentVersionMessageDto) {
    const updatedMessage: any = await this.messageService.changeCurrentVersionMessage(body.messageId, body.message,
      body.userId, body.type, body.fileSize, body.fullPath, body.fileName
    );
    if (updatedMessage) {
      this.server.to(body.roomName).emit('getUpdatedMessage', {
        userId: body.userId,
        _id: updatedMessage._id,
        message: body.message,
        fileName: updatedMessage.fileName ?? null,
        fileSize: updatedMessage.fileSize ?? null,
        fullPath: updatedMessage.fullPath ?? null,
        type: updatedMessage.type ?? null,
        isUpdated: updatedMessage.isUpdated,
        changeKind: updatedMessage.changeKind ?? null,
        updatedAt: updatedMessage.updatedAt
      });
    }
  }
  
  @SubscribeMessage('joinUserRoom')
  joinUserRoom(
    @MessageBody() body: {userId: string},
    @ConnectedSocket() socket: Socket
  ) {
    socket.join(body.userId);
  }
  
  @SubscribeMessage('joinRoom')
  async joinRoom(
    @MessageBody() body: KickUserDto,
    @ConnectedSocket() socket: Socket
  ) {
    socket.join(body.roomName);
    
    if (body.roomId && body.userId) {
      await this.roomService.joinRoom(body.userId, body.roomId);
      this.server.to(body.roomName).emit('getJoinedUser', {
        userId: body.userId,
      });
    }
    
  }
  
}

