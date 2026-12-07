import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Message, MessageChangeKind, MessageDocument } from '../../entities/message.schema';
import { Model, Types } from 'mongoose';
import { RoomService } from '../room/room.service';
import { MessageVersion, MessageVersionDocument } from '../../entities/message-versions.schema';
import { MessageChangeMode } from './dto/message.dto';

@Injectable()
export class MessageService {
  constructor(private roomService: RoomService,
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
    console.log({ previousVersions });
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
  
  async deleteMessage(id: string, messageUserId: string, ownerId: number, userId: number) {
    if (userId === Number(messageUserId) || userId === ownerId) {
      const [, deletedMessage] = await Promise.all([
        this.messageVersionModel.deleteMany({messageId: id}),
        this.messageModel.findByIdAndDelete(id)
      ]);
      return deletedMessage;
    }
    throw new ForbiddenException(`You don't have any permissions to delete this message`);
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
