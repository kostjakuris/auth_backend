import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export const MESSAGE_CHANGE_KINDS = ['edited', 'replaced'] as const;
export type MessageChangeKind = typeof MESSAGE_CHANGE_KINDS[number];

export type MessageDocument = HydratedDocument<Message>;

@Schema({timestamps: true})
export class Message {
  @Prop()
  message: string;
  
  @Prop()
  username: string;
  
  @Prop()
  userId: string;
  
  @Prop()
  type: string;
  
  @Prop({default: 1})
  currentVersion: number;
  
  @Prop({nullable: true})
  fullPath: string;
  
  @Prop({nullable: true})
  fileName: string;
  
  @Prop({nullable: true})
  fileSize: string;
  
  @Prop({default: false})
  isUpdated: boolean;
  
  @Prop({type: String, enum: MESSAGE_CHANGE_KINDS, default: null})
  changeKind: MessageChangeKind | null;
  
  @Prop()
  roomId: number;
  
}

export const MessageSchema = SchemaFactory.createForClass(Message);

MessageSchema.index({roomId: 1, createdAt: 1});
