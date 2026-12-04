import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { BookingsService, CreateBookingDto } from './bookings.service';
import { Booking, BookingIssue, BookingStatus } from './booking.entity';

const ROOM = { id: 'r1', senderId: 'payer', receiverId: 'pianist' };
const DAY = 24 * 60 * 60 * 1000;

/** 메모리 저장소로 흉내 낸 TypeORM 리포지토리 */
function memoryRepo<T extends { id?: string }>(rows: T[] = []) {
  let seq = 0;
  const match = (row: any, where: any) =>
    Object.entries(where ?? {}).every(([k, v]: [string, any]) =>
      v && typeof v === 'object' && v._type === 'in' ? v._value.includes(row[k]) : row[k] === v);
  return {
    rows,
    create: (d: any) => ({ ...d }),
    save: jest.fn(async (d: any) => {
      if (!d.id) { d.id = `id${++seq}`; d.createdAt = new Date(Date.now() + seq); rows.push(d); }
      else { const i = rows.findIndex((r) => r.id === d.id); if (i >= 0) rows[i] = d; else rows.push(d); }
      return d;
    }),
    find: jest.fn(async ({ where }: any = {}) => rows.filter((r) => match(r, where))),
    findOne: jest.fn(async ({ where }: any) => rows.find((r) => match(r, where)) ?? null),
    update: jest.fn(async () => undefined),
  };
}

function setup() {
  const bookings = memoryRepo<Booking>();
  const rooms = memoryRepo<any>([{ ...ROOM }]);
  const messages = memoryRepo<any>();
  const reports = { create: jest.fn().mockResolvedValue({}) };
  const service = new BookingsService(bookings as any, rooms as any, messages as any, reports as any);
  return { service, bookings, messages, reports };
}

const dto = (over: Partial<CreateBookingDto> = {}): CreateBookingDto => ({
  title: '성악 입시 실기 반주',
  scheduledAt: new Date(Date.now() + 10 * DAY),
  location: '서울 서초구',
  rehearsal: '1회',
  pay: 150000,
  depositRate: 20,
  accompanistId: 'pianist',
  ...over,
});

describe('BookingsService', () => {
  it('약속을 보내면 확인 대기 카드가 생기고 예약금이 계산된다', async () => {
    const { service, messages } = setup();
    const { booking, messages: out } = await service.create('payer', 'r1', dto());
    expect(booking.status).toBe(BookingStatus.PENDING);
    expect(booking.payerId).toBe('payer');
    expect(booking.accompanistId).toBe('pianist');
    expect(booking.depositAmount).toBe(30000);
    expect(out[0].kind).toBe('BOOKING');
    expect(messages.rows).toHaveLength(1);
  });

  it('반주자가 보내도 구인자·반주자가 맞게 정해진다', async () => {
    const { service } = setup();
    const { booking } = await service.create('pianist', 'r1', dto());
    expect(booking.proposerId).toBe('pianist');
    expect(booking.payerId).toBe('payer');
  });

  it('채팅방 밖 사람은 반주자로 지정할 수 없다', async () => {
    const { service } = setup();
    await expect(service.create('payer', 'r1', dto({ accompanistId: '00000000-0000-0000-0000-000000000000' })))
      .rejects.toBeInstanceOf(BadRequestException);
  });

  it('채팅방 밖 사람은 약속을 잡을 수 없다', async () => {
    const { service } = setup();
    await expect(service.create('stranger', 'r1', dto())).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('욕설이 들어간 약속은 막는다', async () => {
    const { service } = setup();
    await expect(service.create('payer', 'r1', dto({ title: '씨발 반주' }))).rejects.toBeInstanceOf(BadRequestException);
  });

  it('수정해서 다시 보내면 이전 확인 대기 약속은 "바뀜"이 된다', async () => {
    const { service } = setup();
    const first = (await service.create('payer', 'r1', dto())).booking;
    const { booking, updated } = await service.create('pianist', 'r1', dto({ pay: 180000 }));
    expect(updated![0].id).toBe(first.id);
    expect(updated![0].status).toBe(BookingStatus.REPLACED);
    expect(booking.replacesId).toBe(first.id);
  });

  it('보낸 사람은 스스로 확정할 수 없고, 받은 사람이 확정한다', async () => {
    const { service } = setup();
    const { booking } = await service.create('payer', 'r1', dto());
    await expect(service.confirm('payer', booking.id)).rejects.toBeInstanceOf(ForbiddenException);
    const res = await service.confirm('pianist', booking.id);
    expect(res.booking.status).toBe(BookingStatus.CONFIRMED);
    expect(res.messages[0].kind).toBe('SYSTEM');
  });

  it('확정된 약속이 있으면 새 약속을 못 보낸다', async () => {
    const { service } = setup();
    const { booking } = await service.create('payer', 'r1', dto());
    await service.confirm('pianist', booking.id);
    await expect(service.create('payer', 'r1', dto())).rejects.toBeInstanceOf(BadRequestException);
  });

  it('예약금: 구인자만 "보냈어요", 반주자만 "받았어요"', async () => {
    const { service } = setup();
    const { booking } = await service.create('payer', 'r1', dto());
    await service.confirm('pianist', booking.id);
    await expect(service.depositSent('pianist', booking.id)).rejects.toBeInstanceOf(ForbiddenException);
    expect((await service.depositSent('payer', booking.id)).booking.depositSentAt).toBeTruthy();
    await expect(service.depositReceived('payer', booking.id)).rejects.toBeInstanceOf(ForbiddenException);
    expect((await service.depositReceived('pianist', booking.id)).booking.depositReceivedAt).toBeTruthy();
  });

  describe('취소 규칙', () => {
    const b = { accompanistId: 'pianist', payerId: 'payer' } as Booking;
    it('3일 넘게 남았으면 예약금 전액 반환', () => {
      expect(service().cancelRule({ ...b, scheduledAt: new Date(Date.now() + 5 * DAY) } as Booking, 'payer')).toContain('전액');
    });
    it('3일 이내 구인자 취소면 예약금은 반주자 몫', () => {
      expect(service().cancelRule({ ...b, scheduledAt: new Date(Date.now() + 2 * DAY) } as Booking, 'payer')).toContain('반주자 몫');
    });
    it('반주자가 취소하면 언제든 전액 반환', () => {
      expect(service().cancelRule({ ...b, scheduledAt: new Date(Date.now() + DAY) } as Booking, 'pianist')).toContain('전액');
    });
    const service = () => setup().service;
  });

  it('예약금을 보낸 확정 약속을 취소하면 규칙 안내가 붙는다', async () => {
    const { service } = setup();
    const { booking } = await service.create('payer', 'r1', dto({ scheduledAt: new Date(Date.now() + DAY) }));
    await service.confirm('pianist', booking.id);
    await service.depositSent('payer', booking.id);
    const res = await service.cancel('payer', booking.id);
    expect(res.booking.status).toBe(BookingStatus.CANCELED);
    expect(res.messages[0].content).toContain('반주자 몫');
  });

  it('연주 후 두 사람 모두 "잘 마쳤어요"를 누르면 완료', async () => {
    const { service } = setup();
    const { booking } = await service.create('payer', 'r1', dto());
    await service.confirm('pianist', booking.id);
    await service.depositSent('payer', booking.id);
    const before = new Date(Date.now() + 9 * DAY);
    await expect(service.done('payer', booking.id, before)).rejects.toBeInstanceOf(BadRequestException);

    const after = new Date(Date.now() + 11 * DAY);
    const first = await service.done('payer', booking.id, after);
    expect(first.booking.status).toBe(BookingStatus.CONFIRMED);
    expect(first.messages[0].content).toContain('120,000원'); // 잔금 = 반주비 - 예약금
    const second = await service.done('pianist', booking.id, after);
    expect(second.booking.status).toBe(BookingStatus.COMPLETED);
    expect(second.messages).toHaveLength(2);
  });

  it('문제가 있었어요 → 상대를 운영진에게 신고 접수', async () => {
    const { service, reports } = setup();
    const { booking } = await service.create('payer', 'r1', dto());
    await service.confirm('pianist', booking.id);
    const after = new Date(Date.now() + 11 * DAY);
    const res = await service.report('payer', booking.id, { type: BookingIssue.NO_SHOW, note: '연락 두절' }, after);
    expect(res.booking.status).toBe(BookingStatus.DISPUTED);
    expect(reports.create).toHaveBeenCalledWith('payer', expect.objectContaining({ targetId: 'pianist' }));
    expect(reports.create.mock.calls[0][1].description).toContain('노쇼');
    await expect(service.report('payer', booking.id, { type: BookingIssue.UNPAID }, after))
      .rejects.toBeInstanceOf(BadRequestException);
  });
});
