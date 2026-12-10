import { IsIn, IsMongoId, IsNotEmpty, IsNumber, IsOptional, IsString } from 'class-validator';

export const MESSAGE_CHANGE_MODES = ['edit', 'replace'] as const;
export type MessageChangeMode = typeof MESSAGE_CHANGE_MODES[number];

export class CreateMessageDto {
  @IsNumber({}, {message: 'Room id must be a number'})
  @IsNotEmpty({message: 'Room id is required'})
  readonly roomId: number;
  
  @IsNumber({}, {message: 'User id must be a number'})
  @IsNotEmpty({message: 'User id is required'})
  readonly userId: number;
  
  @IsString({message: 'Content must be a string'})
  @IsNotEmpty({message: 'Content is required'})
  readonly content: string;
  
  @IsString({message: 'Message type must be a string'})
  @IsNotEmpty({message: 'Message type is required'})
  readonly type: string;
  
  @IsString({message: 'Full path type must be a string'})
  readonly fullPath: string;
  
  @IsString({message: 'User name must be a string'})
  @IsNotEmpty({message: 'User name is required'})
  readonly username: string;
  
  @IsString({message: 'Room name must be a string'})
  @IsNotEmpty({message: 'Room name is required'})
  readonly roomName: string;
  
  @IsString({message: 'File name type must be a string'})
  readonly fileName: string;
  
  @IsString({message: 'File size type must be a string'})
  readonly fileSize: string;
}

export class EditMessageDto {
  @IsString({message: 'Message id must be a string'})
  @IsNotEmpty({message: 'Message id is required'})
  readonly currentMessageId: string;
  
  @IsString({message: 'Message user id must be a string'})
  @IsNotEmpty({message: 'Message user id is required'})
  readonly messageUserId: string;
  
  @IsNumber({}, {message: 'User id must be a number'})
  @IsNotEmpty({message: 'User id is required'})
  readonly userId: number;
  
  @IsNumber({}, {message: 'Owner id must be a number'})
  @IsNotEmpty({message: 'Owner id is required'})
  readonly ownerId: number;
  
  @IsString({message: 'Content must be a string'})
  @IsNotEmpty({message: 'Content is required'})
  readonly content: string;
  
  @IsString({message: 'User name must be a string'})
  @IsNotEmpty({message: 'User name is required'})
  readonly username: string;
  
  @IsString({message: 'Room name must be a string'})
  @IsNotEmpty({message: 'Room name is required'})
  readonly roomName: string;
  
  @IsNumber({}, {message: 'Room id must be a number'})
  @IsNotEmpty({message: 'Room id is required'})
  readonly roomId: number;
  
  @IsString({message: 'Message type must be a string'})
  @IsNotEmpty({message: 'Message type is required'})
  readonly type: string;

  @IsString({message: 'File size must be a string'})
  @IsOptional()
  readonly fileSize: string;

  @IsString({message: 'Full path must be a string'})
  @IsOptional()
  readonly fullPath: string;

  @IsString({message: 'File name must be a string'})
  @IsOptional()
  readonly fileName: string;
  
  @IsIn(MESSAGE_CHANGE_MODES, {message: 'Mode must be edit or replace'})
  @IsOptional()
  readonly mode?: MessageChangeMode;
}

export class GetMessagesDto {
  @IsString({message: 'Room id must be a string'})
  @IsNotEmpty({message: 'Room id is required'})
  readonly id: string;
}

export class GetMessageVersionsDto {
  @IsString({message: 'Message id must be a string'})
  @IsNotEmpty({message: 'Message id is required'})
  readonly messageId: string;
}

export class ChangeCurrentVersionMessageDto {
  @IsString({message: 'Message id must be a string'})
  @IsNotEmpty({message: 'Message id is required'})
  readonly messageId: string;
  @IsString({message: 'Message must be a string'})
  @IsNotEmpty({message: 'Message is required'})
  readonly message: string;
  @IsNumber({}, {message: 'User id must be a number'})
  @IsNotEmpty({message: 'User id is required'})
  readonly userId: number;
  @IsString({message: 'Room name must be a string'})
  @IsNotEmpty({message: 'Room name is required'})
  readonly roomName: string;
  @IsString({message: 'Messages type be a string'})
  @IsNotEmpty({message: 'Messages type is required'})
  readonly type: string;
  @IsString({message: 'File size be a string'})
  @IsOptional()
  readonly fileSize: string;
  @IsString({message: 'Full path be a string'})
  @IsOptional()
  readonly fullPath: string;
  @IsString({message: 'File name be a string'})
  @IsOptional()
  readonly fileName: string;
}

export class DeleteMessageDto {
  @IsString({message: 'Message id must be a string'})
  @IsNotEmpty({message: 'Message id is required'})
  readonly messageId: string;
  
  @IsString({message: 'Room name must be a string'})
  @IsNotEmpty({message: 'Room name is required'})
  readonly roomName: string;
  
  @IsNumber({}, {message: 'Room id must be a number'})
  @IsNotEmpty({message: 'Room id is required'})
  readonly roomId: number;
  
  @IsNumber({}, {message: 'Owner id must be a number'})
  @IsNotEmpty({message: 'Owner id is required'})
  readonly ownerId: number;
  
  @IsNumber({}, {message: 'User id must be a number'})
  @IsNotEmpty({message: 'User id is required'})
  readonly userId: number;
  
  @IsString({message: 'Message user id must be a string'})
  @IsNotEmpty({message: 'Message user id is required'})
  readonly messageUserId: string;
}

export class KickUserDto {
  @IsString({message: 'Room name must be a string'})
  @IsNotEmpty({message: 'Room name is required'})
  readonly roomName: string;
  
  @IsNumber({}, {message: 'Room id must be a number'})
  @IsNotEmpty({message: 'Room id is required'})
  readonly roomId: number;
  
  @IsNumber({}, {message: 'User id must be a number'})
  @IsNotEmpty({message: 'User id is required'})
  readonly userId: number;
}
export class DeleteMessageVersionDto {
  @IsMongoId({message: 'Version id must be a valid id'})
  readonly versionId: string;
}
