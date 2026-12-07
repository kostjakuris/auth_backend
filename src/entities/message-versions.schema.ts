import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { Message, MESSAGE_CHANGE_KINDS, MessageChangeKind } from './message.schema';

export type MessageVersionDocument = HydratedDocument<MessageVersion>;

@Schema({timestamps: true})
export class MessageVersion {
  @Prop({type: Types.ObjectId, ref: Message.name})
  messageId: Types.ObjectId;
  
  @Prop({default: 1})
  version: number;
  
  @Prop()
  userId: string;
  
  @Prop()
  type: string;
  
  @Prop()
  message: string;
  
  @Prop({nullable: true})
  fullPath: string;
  
  @Prop({nullable: true})
  fileName: string;
  
  @Prop({nullable: true})
  fileSize: string;
  
  @Prop({type: String, enum: MESSAGE_CHANGE_KINDS, default: null})
  changeKind: MessageChangeKind | null;
  
}

export const MessageVersionSchema = SchemaFactory.createForClass(MessageVersion);

MessageVersionSchema.index({messageId: 1, version: -1});
