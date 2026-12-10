import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RoomController } from './room.controller';
import { RoomService } from './room.service';
import { Room } from '../../entities/room.entity';
import { UsersModule } from '../users/users.module';
import { MongooseModule } from '@nestjs/mongoose';
import { Message, MessageSchema } from '../../entities/message.schema';
import { MessageVersion, MessageVersionSchema } from '../../entities/message-versions.schema';
import { SocketModule } from '../socket/socket.module';


@Module({
  controllers: [RoomController],
  providers: [RoomService],
  imports: [UsersModule, TypeOrmModule.forFeature([Room]), SocketModule,
    MongooseModule.forFeature([
      {name: Message.name, schema: MessageSchema},
      {name: MessageVersion.name, schema: MessageVersionSchema}
    ])],
  exports: [RoomService]
})
export class RoomModule {
}
