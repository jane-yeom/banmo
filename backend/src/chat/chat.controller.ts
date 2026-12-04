import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ChatService } from './chat.service';
import { ChatGateway } from './chat.gateway';
import { BookingResult, BookingsService, CreateBookingDto, ReportBookingDto } from './bookings.service';
import { CurrentUser } from '../auth/current-user.decorator';
import { User } from '../users/user.entity';
import { IsOptional, IsString, IsUUID } from 'class-validator';
import { publicUser } from '../common/public-user';

/** 채팅방의 두 사람 정보에서 연락처 등 개인정보 제거 */
const stripRoom = <T extends { sender?: User; receiver?: User }>(room: T): T =>
  Object.assign(room, { sender: publicUser(room.sender), receiver: publicUser(room.receiver) });

class CreateRoomDto {
  @IsUUID()
  receiverId: string;

  @IsOptional()
  @IsString()
  postId?: string;

  @IsOptional()
  @IsUUID()
  auditionId?: string;
}

@Controller('chat')
@UseGuards(AuthGuard('jwt'))
export class ChatController {
  constructor(
    private readonly chatService: ChatService,
    private readonly bookingsService: BookingsService,
    private readonly gateway: ChatGateway,
  ) {}

  @Post('rooms')
  async createRoom(@CurrentUser() user: User, @Body() dto: CreateRoomDto) {
    return stripRoom(await this.chatService.createRoom(user.id, dto.receiverId, dto.postId, dto.auditionId));
  }

  @Get('rooms')
  async getMyRooms(@CurrentUser() user: User) {
    const rooms = await this.chatService.getMyRooms(user.id);
    // 채팅 목록 배지: 방마다 진행 중인 반주 약속
    const active = await this.bookingsService.activeByRoom(rooms.map((r) => r.id));
    return rooms.map((r) => {
      const b = active.get(r.id);
      return Object.assign(stripRoom(r), { activeBooking: b ? { id: b.id, status: b.status, scheduledAt: b.scheduledAt } : null });
    });
  }

  @Get('rooms/:id')
  async getRoomById(@CurrentUser() user: User, @Param('id') id: string) {
    return stripRoom(await this.chatService.getRoomById(user.id, id));
  }

  @Get('rooms/:id/messages')
  getMessages(@CurrentUser() user: User, @Param('id') id: string) {
    return this.chatService.getMessages(user.id, id);
  }

  // ── 반주 약속 ──────────────────────────────────────────

  @Get('rooms/:id/bookings')
  listBookings(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.bookingsService.list(user.id, id);
  }

  @Post('rooms/:id/bookings')
  async createBooking(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string, @Body() dto: CreateBookingDto) {
    return this.send(user.id, await this.bookingsService.create(user.id, id, dto));
  }

  @Post('bookings/:id/confirm') @HttpCode(200)
  async confirmBooking(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.send(user.id, await this.bookingsService.confirm(user.id, id));
  }

  @Post('bookings/:id/cancel') @HttpCode(200)
  async cancelBooking(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.send(user.id, await this.bookingsService.cancel(user.id, id));
  }

  @Post('bookings/:id/deposit-sent') @HttpCode(200)
  async depositSent(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.send(user.id, await this.bookingsService.depositSent(user.id, id));
  }

  @Post('bookings/:id/deposit-received') @HttpCode(200)
  async depositReceived(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.send(user.id, await this.bookingsService.depositReceived(user.id, id));
  }

  @Post('bookings/:id/done') @HttpCode(200)
  async doneBooking(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.send(user.id, await this.bookingsService.done(user.id, id));
  }

  @Post('bookings/:id/report') @HttpCode(200)
  async reportBooking(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ReportBookingDto) {
    return this.send(user.id, await this.bookingsService.report(user.id, id, dto));
  }

  /** 채팅방에 실시간으로 알리고, 바뀐 약속을 돌려줌 */
  private send(actorId: string, result: BookingResult) {
    this.gateway.broadcastBooking(actorId, result);
    return result.booking;
  }
}
