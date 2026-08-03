import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Message, MessageDocument } from '../../entities/message.schema';
import { Model } from 'mongoose';
import { RoomService } from '../room/room.service';
import { MessageVersion, MessageVersionDocument } from '../../entities/message-versions.schema';

@Injectable()
export class MessageService {
  constructor(private roomService: RoomService,
    @InjectModel(Message.name) private messageModel: Model<MessageDocument>,
    @InjectModel(MessageVersion.name) private messageVersionModel: Model<MessageVersionDocument>) {
  }
  
  async getAllMessages(id: string) {
    const messages = await this.messageModel.find({roomId: Number(id)});
    if (messages.length > 0) {
      return messages;
    }
    return [];
  }
  
  async getAllMessageVersions(messageId: string) {
    const messageVersions = await this.messageVersionModel.find({messageId});
    if (messageVersions.length > 0) {
      return messageVersions;
    }
    return [];
  }
  
  private async createNewMessageVersion(messageId: string, message: string, userId: number | string, type: string,
    fileSize: string | null = null, fullPath: string | null = null, fileName: string | null = null) {
    const messageVersions = await this.messageVersionModel.find({messageId});
    
    if (messageVersions.length === 0) {
      const originalMessage = await this.messageModel.findById(messageId);
      if (originalMessage) {
        await new this.messageVersionModel({
          messageId, version: 1, userId: originalMessage.userId,
          type: originalMessage.type, message: originalMessage.message,
          fullPath: originalMessage.fullPath, fileName: originalMessage.fileName, fileSize: originalMessage.fileSize
        }).save();
      }
    }
    
    const newVersionNumber = messageVersions.length > 0 ?
      messageVersions[messageVersions.length - 1]?.version + 1 : 2;
    const newMessageVersion = new this.messageVersionModel({
      messageId, version: newVersionNumber, userId,
      type, message, fileName, fileSize, fullPath
    });
    await newMessageVersion.save();
    return newVersionNumber;
  }
  
  async changeCurrentVersionMessage(messageId: string, message: string, userId: number, type: string,
    fileSize: string | null = null, fullPath: string | null = null, fileName: string | null = null) {
    const newVersionNumber = await this.createNewMessageVersion(messageId, message, userId, type, fileSize, fullPath,
      fileName
    );
    return this.messageModel.findByIdAndUpdate({_id: messageId},
      {message, currentVersion: newVersionNumber, type, fileName, fileSize, fullPath, isUpdated: true},
      {new: true}
    );
  }
  
  async updateMessage(id: string, messageUserId: string, message: string, userId: number, ownerId: number,
    type: string, fileSize: string | null = null, fullPath: string | null = null, fileName: string | null = null) {
    if (userId === Number(messageUserId) || userId === ownerId) {
      const newVersionNumber = await this.createNewMessageVersion(id, message, messageUserId, type, fileSize,
        fullPath, fileName
      );
      return this.messageModel.findByIdAndUpdate({_id: id},
        {message, currentVersion: newVersionNumber, type, fileName, fileSize, fullPath, isUpdated: true},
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
