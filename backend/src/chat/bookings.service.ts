import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Type } from 'class-transformer';
import {
  IsDate, IsEnum, IsIn, IsInt, IsOptional, IsString, IsUUID, Length, Max, MaxLength, Min,
} from 'class-validator';
import { ChatRoom } from './chat-room.entity';
import { ChatMessage } from './chat-message.entity';
import { Booking, BookingIssue, BookingStatus } from './booking.entity';
import { findProfanity } from '../common/word-filter';
import { ReportsService } from '../reports/reports.service';
import { ReportReason, ReportTargetType } from '../reports/report.entity';

export const DEPOSIT_RATES = [0, 10, 20, 30];
/** 이 시간보다 많이 남았을 때 취소하면 예약금 전액 반환 */
export const FREE_CANCEL_MS = 3 * 24 * 60 * 60 * 1000;

export class CreateBookingDto {
  @IsString() @Length(1, 80)
  title: string;

  @Type(() => Date) @IsDate()
  scheduledAt: Date;

  @IsString() @Length(1, 60)
  location: string;

  @IsString() @Length(1, 40)
  rehearsal: string;

  @Type(() => Number) @IsInt() @Min(0) @Max(100_000_000)
  pay: number;

  @Type(() => Number) @IsIn(DEPOSIT_RATES)
  depositRate: number;

  /** 반주하는 사람 (채팅방 두 사람 중 하나) */
  @IsUUID()
  accompanistId: string;

  /** 수정 요청으로 다시 보내는 경우 이전 약속 */
  @IsOptional() @IsUUID()
  replacesId?: string;
}

export class ReportBookingDto {
  @IsEnum(BookingIssue)
  type: BookingIssue;

  @IsOptional() @IsString() @MaxLength(500)
  note?: string;
}

const ISSUE_LABEL: Record<BookingIssue, string> = {
  [BookingIssue.NO_SHOW]: '노쇼',
  [BookingIssue.UNPAID]: '잔금 미지급',
  [BookingIssue.MISMATCH]: '약속과 다름',
};

const won = (n: number) => `${n.toLocaleString('ko-KR')}원`;

export interface BookingResult {
  booking: Booking;
  /** 채팅방에 새로 쌓인 카드·안내 메시지 */
  messages: ChatMessage[];
  /** 이전 약속이 바뀐 경우 그 약속도 화면에서 갱신 */
  updated?: Booking[];
}

@Injectable()
export class BookingsService {
  constructor(
    @InjectRepository(Booking) private readonly bookings: Repository<Booking>,
    @InjectRepository(ChatRoom) private readonly rooms: Repository<ChatRoom>,
    @InjectRepository(ChatMessage) private readonly messages: Repository<ChatMessage>,
    private readonly reportsService: ReportsService,
  ) {}

  /** 채팅방의 모든 약속 (오래된 순) */
  async list(userId: string, roomId: string): Promise<Booking[]> {
    await this.roomFor(userId, roomId);
    return this.bookings.find({ where: { roomId }, order: { createdAt: 'ASC' } });
  }

  /** 채팅 목록 배지용: 방마다 진행 중인 약속 하나 */
  async activeByRoom(roomIds: string[]): Promise<Map<string, Booking>> {
    const map = new Map<string, Booking>();
    if (roomIds.length === 0) return map;
    const list = await this.bookings.find({
      where: { roomId: In(roomIds), status: In([BookingStatus.PENDING, BookingStatus.CONFIRMED]) },
      order: { createdAt: 'ASC' },
    });
    for (const b of list) map.set(b.roomId, b); // 같은 방이면 최신 것이 남음
    return map;
  }

  async create(userId: string, roomId: string, dto: CreateBookingDto): Promise<BookingResult> {
    const room = await this.roomFor(userId, roomId);
    const otherId = room.senderId === userId ? room.receiverId : room.senderId;
    if (dto.accompanistId !== userId && dto.accompanistId !== otherId) {
      throw new BadRequestException('반주하는 사람은 채팅방의 두 사람 중 한 명이어야 해요.');
    }
    if (dto.scheduledAt.getTime() < Date.now() - 60 * 60 * 1000) {
      throw new BadRequestException('지난 시간으로는 약속을 잡을 수 없어요.');
    }
    for (const text of [dto.title, dto.location, dto.rehearsal]) {
      if (findProfanity(text)) throw new BadRequestException('욕설이나 비속어는 쓸 수 없어요.');
    }

    const live = await this.bookings.find({
      where: { roomId, status: In([BookingStatus.PENDING, BookingStatus.CONFIRMED]) },
    });
    if (live.some((b) => b.status === BookingStatus.CONFIRMED)) {
      throw new BadRequestException('이미 확정된 약속이 있어요. 바꾸려면 먼저 취소해 주세요.');
    }

    // 확인 대기 중이던 약속은 새 약속으로 바뀜
    const updated: Booking[] = [];
    for (const old of live) {
      old.status = BookingStatus.REPLACED;
      updated.push(await this.bookings.save(old));
    }

    const accompanistId = dto.accompanistId;
    const payerId = accompanistId === userId ? otherId : userId;
    const booking = await this.bookings.save(this.bookings.create({
      roomId,
      proposerId: userId,
      payerId,
      accompanistId,
      title: dto.title.trim(),
      scheduledAt: dto.scheduledAt,
      location: dto.location.trim(),
      rehearsal: dto.rehearsal.trim(),
      pay: dto.pay,
      depositRate: dto.depositRate,
      depositAmount: Math.round((dto.pay * dto.depositRate) / 100),
      status: BookingStatus.PENDING,
      replacesId: dto.replacesId ?? (updated[0]?.id as any),
    }));

    const card = await this.addMessage(roomId, userId, `[반주 약속] ${booking.title}`, 'BOOKING', booking.id);
    return { booking, messages: [card], updated };
  }

  /** 받은 사람이 확정 */
  async confirm(userId: string, id: string): Promise<BookingResult> {
    const b = await this.bookingFor(userId, id);
    if (b.status !== BookingStatus.PENDING) throw new BadRequestException('확인 대기 중인 약속만 확정할 수 있어요.');
    if (b.proposerId === userId) throw new ForbiddenException('약속을 받은 사람이 확정할 수 있어요.');
    b.status = BookingStatus.CONFIRMED;
    b.confirmedAt = new Date();
    const booking = await this.bookings.save(b);
    const text = booking.depositAmount > 0
      ? `약속이 확정됐어요. 예약금 ${won(booking.depositAmount)}을 보낸 뒤 '보냈어요'를 눌러 주세요. 반모는 돈을 직접 받지 않아요.`
      : '약속이 확정됐어요. 반모는 돈을 직접 받지 않아요.';
    return { booking, messages: [await this.addMessage(b.roomId, userId, text, 'SYSTEM', b.id)] };
  }

  async cancel(userId: string, id: string): Promise<BookingResult> {
    const b = await this.bookingFor(userId, id);
    if (b.status !== BookingStatus.PENDING && b.status !== BookingStatus.CONFIRMED) {
      throw new BadRequestException('취소할 수 없는 약속이에요.');
    }
    const wasConfirmed = b.status === BookingStatus.CONFIRMED;
    b.status = BookingStatus.CANCELED;
    b.canceledById = userId;
    b.canceledAt = new Date();
    const booking = await this.bookings.save(b);

    let text = wasConfirmed ? '확정된 약속이 취소됐어요.' : '약속 요청이 취소됐어요.';
    if (wasConfirmed && b.depositAmount > 0 && b.depositSentAt) {
      text += ' ' + this.cancelRule(b, userId);
    }
    return { booking, messages: [await this.addMessage(b.roomId, userId, text, 'SYSTEM', b.id)] };
  }

  /** 취소 규칙에 따른 예약금 안내 */
  cancelRule(b: Booking, cancelerId: string, now = Date.now()): string {
    if (cancelerId === b.accompanistId) return '반주자 취소라 예약금은 전액 돌려줘요.';
    if (b.scheduledAt.getTime() - now > FREE_CANCEL_MS) return '3일 전 취소라 예약금은 전액 돌려줘요.';
    return '3일 이내 취소라 예약금은 반주자 몫이에요.';
  }

  /** 구인자: 예약금 보냈어요 */
  async depositSent(userId: string, id: string): Promise<BookingResult> {
    const b = await this.bookingFor(userId, id);
    if (b.payerId !== userId) throw new ForbiddenException('반주비를 내는 사람만 누를 수 있어요.');
    if (b.status !== BookingStatus.CONFIRMED) throw new BadRequestException('확정된 약속에서만 누를 수 있어요.');
    if (b.depositAmount <= 0) throw new BadRequestException('예약금이 없는 약속이에요.');
    if (b.depositSentAt) return { booking: b, messages: [] };
    b.depositSentAt = new Date();
    const booking = await this.bookings.save(b);
    return { booking, messages: [await this.addMessage(b.roomId, userId, `예약금 ${won(b.depositAmount)}을 보냈어요.`, 'SYSTEM', b.id)] };
  }

  /** 반주자: 예약금 받았어요 */
  async depositReceived(userId: string, id: string): Promise<BookingResult> {
    const b = await this.bookingFor(userId, id);
    if (b.accompanistId !== userId) throw new ForbiddenException('반주하는 사람만 누를 수 있어요.');
    if (b.status !== BookingStatus.CONFIRMED) throw new BadRequestException('확정된 약속에서만 누를 수 있어요.');
    if (b.depositAmount <= 0) throw new BadRequestException('예약금이 없는 약속이에요.');
    if (b.depositReceivedAt) return { booking: b, messages: [] };
    b.depositReceivedAt = new Date();
    if (!b.depositSentAt) b.depositSentAt = b.depositReceivedAt;
    const booking = await this.bookings.save(b);
    return { booking, messages: [await this.addMessage(b.roomId, userId, `예약금 ${won(b.depositAmount)}을 받았어요.`, 'SYSTEM', b.id)] };
  }

  /** 연주 후 "잘 마쳤어요" — 두 사람 모두 누르면 완료 */
  async done(userId: string, id: string, now = new Date()): Promise<BookingResult> {
    const b = await this.bookingFor(userId, id);
    if (b.status !== BookingStatus.CONFIRMED) throw new BadRequestException('확정된 약속에서만 누를 수 있어요.');
    if (now.getTime() < b.scheduledAt.getTime()) throw new BadRequestException('약속 시간이 지난 뒤에 누를 수 있어요.');
    if (userId === b.payerId) b.payerDoneAt ??= now;
    else b.accompanistDoneAt ??= now;

    const messages: ChatMessage[] = [];
    const balance = b.pay - (b.depositSentAt ? b.depositAmount : 0);
    if (userId === b.payerId) {
      messages.push(await this.addMessage(b.roomId, userId, `잘 마쳤어요. 잔금 ${won(balance)}을 보냈어요.`, 'SYSTEM', b.id));
    } else {
      messages.push(await this.addMessage(b.roomId, userId, '잘 마쳤어요.', 'SYSTEM', b.id));
    }
    if (b.payerDoneAt && b.accompanistDoneAt) {
      b.status = BookingStatus.COMPLETED;
      messages.push(await this.addMessage(b.roomId, userId, '두 분 모두 잘 마쳤어요. 서로 후기를 남겨 주세요. 후기는 음표 등급에 반영돼요.', 'SYSTEM', b.id));
    }
    return { booking: await this.bookings.save(b), messages };
  }

  /** 문제가 있었어요 → 운영진에게 신고 접수 */
  async report(userId: string, id: string, dto: ReportBookingDto, now = new Date()): Promise<BookingResult> {
    const b = await this.bookingFor(userId, id);
    if (b.status !== BookingStatus.CONFIRMED && b.status !== BookingStatus.COMPLETED) {
      throw new BadRequestException('확정된 약속에서만 접수할 수 있어요.');
    }
    if (now.getTime() < b.scheduledAt.getTime()) throw new BadRequestException('약속 시간이 지난 뒤에 접수할 수 있어요.');
    if (b.issueType) throw new BadRequestException('이미 문제가 접수된 약속이에요.');
    const otherId = userId === b.payerId ? b.accompanistId : b.payerId;

    b.status = BookingStatus.DISPUTED;
    b.issueType = dto.type;
    b.issueById = userId;
    b.issueNote = dto.note?.trim() || null;
    const booking = await this.bookings.save(b);

    await this.reportsService.create(userId, {
      targetType: ReportTargetType.USER,
      targetId: otherId,
      reason: ReportReason.FRAUD,
      description: [
        `[반주 약속 · ${ISSUE_LABEL[dto.type]}]`,
        `${b.title} / ${b.scheduledAt.toISOString()} / ${b.location}`,
        `반주비 ${won(b.pay)} · 예약금 ${won(b.depositAmount)}`
          + ` (보냄 ${b.depositSentAt ? 'O' : 'X'} · 받음 ${b.depositReceivedAt ? 'O' : 'X'})`,
        `약속 ID ${b.id} · 채팅방 ${b.roomId}`,
        b.issueNote ? `내용: ${b.issueNote}` : '',
      ].filter(Boolean).join('\n'),
    });

    const text = `'${ISSUE_LABEL[dto.type]}' 문제가 운영진에게 접수됐어요. 확정 카드와 체크 기록으로 확인할게요.`;
    return { booking, messages: [await this.addMessage(b.roomId, userId, text, 'SYSTEM', b.id)] };
  }

  // ── 내부 ────────────────────────────────────────────────

  private async roomFor(userId: string, roomId: string): Promise<ChatRoom> {
    const room = await this.rooms.findOne({ where: { id: roomId } });
    if (!room) throw new NotFoundException('채팅방을 찾을 수 없습니다.');
    if (room.senderId !== userId && room.receiverId !== userId) throw new ForbiddenException('접근 권한이 없습니다.');
    return room;
  }

  private async bookingFor(userId: string, id: string): Promise<Booking> {
    const b = await this.bookings.findOne({ where: { id } });
    if (!b) throw new NotFoundException('약속을 찾을 수 없어요.');
    if (b.payerId !== userId && b.accompanistId !== userId) throw new ForbiddenException('접근 권한이 없습니다.');
    return b;
  }

  private async addMessage(roomId: string, senderId: string, content: string, kind: 'BOOKING' | 'SYSTEM', bookingId: string) {
    const saved = await this.messages.save(this.messages.create({ roomId, senderId, content, kind, bookingId }));
    await this.rooms.update(roomId, {
      lastMessage: content, lastMessageAt: new Date(), lastSenderId: senderId, isRead: false,
    });
    return (await this.messages.findOne({ where: { id: saved.id } }))!;
  }
}
