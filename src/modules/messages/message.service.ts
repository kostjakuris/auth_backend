import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Message, MessageChangeKind, MessageDocument } from '../../entities/message.schema';
import { Model, Types } from 'mongoose';
import { RoomService } from '../room/room.service';
import { MessageVersion, MessageVersionDocument } from '../../entities/message-versions.schema';
import { MessageChangeMode } from './dto/message.dto';
import { SocketService } from '../socket/socket.service';

@Injectable()
export class MessageService {
  constructor(private roomService: RoomService, private socketService: SocketService,
    @InjectModel(Message.name) private messageModel: Model<MessageDocument>,
    @InjectModel(MessageVersion.name) private messageVersionModel: Model<MessageVersionDocument>) {
  }
  
  async getAllMessages(id: string) {
    const messages = await this.messageModel.find({roomId: Number(id)}).sort({createdAt: 1});
    if (messages.length > 0) {
      return messages;
    }
    return [];
  }
  
  async getAllMessageVersions(messageId: string) {
    const previousVersions = await this.messageVersionModel.find({messageId}).sort({version: -1}).skip(1);
    return previousVersions.reverse();
  }
  
  private resolveChangeKind(currentType: string, newType: string, mode?: MessageChangeMode): MessageChangeKind {
    const isTextToText = currentType === 'text' && newType === 'text';
    return mode !== 'replace' && isTextToText ? 'edited' : 'replaced';
  }
  
  private async findCurrentMessage(messageId: string) {
    const currentMessage = await this.messageModel.findById(messageId).lean();
    if (!currentMessage) {
      throw new NotFoundException('This message was not found');
    }
    return currentMessage;
  }
  
  private async createNewMessageVersion(currentMessage: Message & {_id: Types.ObjectId}, message: string,
    userId: number | string, type: string, changeKind: MessageChangeKind, fileSize: string | null = null,
    fullPath: string | null = null, fileName: string | null = null) {
    // Stored as a string, like all existing versions: the schema field is effectively Mixed, so no casting happens.
    const messageId = currentMessage._id.toString();
    const lastVersion = await this.messageVersionModel.findOne({messageId}).sort({version: -1}).select('version').
      lean();
    
    if (!lastVersion) {
      await new this.messageVersionModel({
        messageId, version: 1, userId: currentMessage.userId,
        type: currentMessage.type, message: currentMessage.message,
        fullPath: currentMessage.fullPath, fileName: currentMessage.fileName, fileSize: currentMessage.fileSize
      }).save();
    }
    
    const newVersionNumber = lastVersion ? lastVersion.version + 1 : 2;
    const newMessageVersion = new this.messageVersionModel({
      messageId, version: newVersionNumber, userId,
      type, message, fileName, fileSize, fullPath, changeKind
    });
    await newMessageVersion.save();
    return newVersionNumber;
  }
  
  async changeCurrentVersionMessage(messageId: string, message: string, userId: number, type: string,
    fileSize: string | null = null, fullPath: string | null = null, fileName: string | null = null) {
    const currentMessage = await this.findCurrentMessage(messageId);
    const changeKind = this.resolveChangeKind(currentMessage.type, type);
    const newVersionNumber = await this.createNewMessageVersion(currentMessage, message, userId, type, changeKind,
      fileSize, fullPath, fileName
    );
    return this.messageModel.findByIdAndUpdate({_id: messageId},
      {message, currentVersion: newVersionNumber, type, fileName, fileSize, fullPath, isUpdated: true, changeKind},
      {new: true}
    );
  }
  
  async updateMessage(id: string, messageUserId: string, message: string, userId: number, ownerId: number,
    type: string, fileSize: string | null = null, fullPath: string | null = null, fileName: string | null = null,
    mode?: MessageChangeMode) {
    if (userId === Number(messageUserId) || userId === ownerId) {
      const currentMessage = await this.findCurrentMessage(id);
      const changeKind = this.resolveChangeKind(currentMessage.type, type, mode);
      const newVersionNumber = await this.createNewMessageVersion(currentMessage, message, messageUserId, type,
        changeKind, fileSize, fullPath, fileName
      );
      return this.messageModel.findByIdAndUpdate({_id: id},
        {message, currentVersion: newVersionNumber, type, fileName, fileSize, fullPath, isUpdated: true, changeKind},
        {new: true}
      );
    }
    throw new ForbiddenException(`You don't have any permissions to update this message`);
  }
  
  /**
   * Deletes a message with all its versions and notifies the room (`getDeletedId`) and everyone (`getLastMessage`).
   * Allowed for the message author, and for the room owner outside direct rooms (same rule as the client UI).
   * Returns the storage paths of the files of the message and all its versions, for the client to delete.
   */
  async deleteMessage(messageId: string, userId: number) {
    const message = await this.findCurrentMessage(messageId);
    const room = await this.roomService.findCurrentRoom(String(message.roomId));
    const isAuthor = Number(userId) === Number(message.userId);
    const isRoomAdmin = Number(userId) === Number(room.ownerId) && room.type !== 'direct';
    if (!isAuthor && !isRoomAdmin) {
      throw new ForbiddenException(`You don't have any permissions to delete this message`);
    }

    // Collected before deleting. "Make this version current" copies a version, so paths repeat: hence the Set.
    const versionPaths = await this.messageVersionModel.distinct('fullPath', {
      messageId,
      type: {$ne: 'text'},
      fullPath: {$nin: [null, '']}
    });
    const messagePaths = message.type !== 'text' && message.fullPath ? [message.fullPath] : [];
    const fullPaths = [...new Set([...messagePaths, ...versionPaths])];

    await Promise.all([
      this.messageVersionModel.deleteMany({messageId}),
      this.messageModel.findByIdAndDelete(messageId)
    ]);

    this.socketService.emitToRoom(room.name, 'getDeletedId', {id: messageId, roomId: Number(message.roomId)});
    const [lastMessage] = await this.messageModel.find({roomId: message.roomId}).sort({createdAt: -1}).limit(1);
    if (lastMessage) {
      this.socketService.emitToAll('getLastMessage', {
        username: lastMessage.username,
        roomId: Number(lastMessage.roomId),
        message: lastMessage.message,
        fileName: lastMessage.fileName,
        type: lastMessage.type
      });
    }

    return {messageId, fullPaths};
  }

  /**
   * Deletes one previous version of a message; the current version can't be deleted.
   * When only the current version is left, the message stops being "updated": its history is cleared
   * and the room gets `getUpdatedMessage`.
   * Returns the version's file path if nothing else uses that file, so the client can delete it from storage.
   */
  async deleteMessageVersion(versionId: string, userId: number) {
    const version = await this.messageVersionModel.findById(versionId).lean();
    if (!version) {
      throw new NotFoundException('This message version was not found');
    }
    // Stored as a string (see createNewMessageVersion), so queries below use the same form.
    const messageId = String(version.messageId);
    const message = await this.findCurrentMessage(messageId);
    if (Number(message.userId) !== Number(userId)) {
      throw new ForbiddenException(`You don't have any permissions to delete this message version`);
    }
    if (version.version === message.currentVersion) {
      throw new BadRequestException('The current message version can not be deleted');
    }

    await this.messageVersionModel.deleteOne({_id: version._id});

    const remainingVersions = await this.messageVersionModel.countDocuments({messageId});
    if (remainingVersions <= 1) {
      // Only the copy of the current content is left: drop it, so the next edit starts a fresh history.
      await this.messageVersionModel.deleteMany({messageId});
      const updatedMessage = await this.messageModel.findByIdAndUpdate(messageId,
        {isUpdated: false, changeKind: null, currentVersion: 1},
        {new: true}
      );
      if (updatedMessage) {
        const room = await this.roomService.findCurrentRoom(String(updatedMessage.roomId));
        this.socketService.emitToRoom(room.name, 'getUpdatedMessage', {
          userId: updatedMessage.userId,
          _id: updatedMessage._id,
          message: updatedMessage.message,
          fileName: updatedMessage.fileName ?? null,
          fileSize: updatedMessage.fileSize ?? null,
          fullPath: updatedMessage.fullPath ?? null,
          type: updatedMessage.type ?? null,
          isUpdated: updatedMessage.isUpdated,
          changeKind: updatedMessage.changeKind ?? null,
          updatedAt: (updatedMessage as any).updatedAt
        });
      }
    }

    // "Make this version current" copies a version, so its file can still back the message or another version.
    const hasFile = version.type !== 'text' && !!version.fullPath;
    const isFileStillUsed = hasFile && (version.fullPath === message.fullPath ||
      !!(await this.messageVersionModel.exists({messageId, fullPath: version.fullPath})));

    return {messageId, unusedFullPath: hasFile && !isFileStillUsed ? version.fullPath : null};
  }

  async saveMessage(id: number, userId: number, content: string, username: string, type: string,
    fullPath: string | null = null, fileName: string | null = null, fileSize: string | null = null) {
    const room = await this.roomService.findCurrentRoom(String(id));
    if (room) {
      const newMessage = new this.messageModel(
        {roomId: id, message: content, username, userId, type, fullPath, fileName, fileSize});
      return await newMessage.save();
    }
    throw new NotFoundException('This room was not found');
  }
}
