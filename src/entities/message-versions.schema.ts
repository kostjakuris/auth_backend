import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { Message } from './message.schema';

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
  
}

export const MessageVersionSchema = SchemaFactory.createForClass(MessageVersion);
