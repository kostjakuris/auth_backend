import { Body, Controller, Delete, Get, Query, Req, UseGuards, UsePipes, ValidationPipe } from '@nestjs/common';
import { JwtAuthGuard } from '../../guards/jwt-auth.guard';
import { MessageService } from './message.service';
import { DeleteMessageDto, DeleteMessageVersionDto, GetMessagesDto, GetMessageVersionsDto } from './dto/message.dto';

@Controller('message')
export class MessageController {
  constructor(private messageService: MessageService) {

  }

  @Get('/all')
  @UseGuards(JwtAuthGuard)
  getAllMessages(@Query() getMessagesDto: GetMessagesDto) {
    return this.messageService.getAllMessages(getMessagesDto.id);
  }

  @Get('/all-versions')
  @UseGuards(JwtAuthGuard)
  getAllMessageVersions(@Query() getMessageVersionsDto: GetMessageVersionsDto) {
    return this.messageService.getAllMessageVersions(getMessageVersionsDto.messageId);
  }

  @Delete()
  @UsePipes(ValidationPipe)
  @UseGuards(JwtAuthGuard)
  deleteMessage(@Req() request: any, @Body() deleteMessageDto: DeleteMessageDto) {
    return this.messageService.deleteMessage(deleteMessageDto.messageId, request.user.id);
  }

  @Delete('/version')
  @UsePipes(ValidationPipe)
  @UseGuards(JwtAuthGuard)
  deleteMessageVersion(@Req() request: any, @Body() deleteMessageVersionDto: DeleteMessageVersionDto) {
    return this.messageService.deleteMessageVersion(deleteMessageVersionDto.versionId, request.user.id);
  }
}
