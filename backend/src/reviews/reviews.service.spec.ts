import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateReviewDto, ReviewsService } from './reviews.service';

const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';

/** getCount()만 쓰는 쿼리빌더 흉내 */
const qb = (count: number) => {
  const chain: any = {};
  for (const m of ['where', 'andWhere', 'innerJoin']) chain[m] = jest.fn(() => chain);
  chain.getCount = jest.fn(async () => count);
  return chain;
};

function setup({ bookings = 0, accepted = 0 } = {}) {
  const saved: any[] = [];
  const reviewRepo = {
    findOne: jest.fn(async () => null),
    create: jest.fn((d: any) => ({ ...d })),
    save: jest.fn(async (d: any) => { saved.push(d); return { id: 'r1', ...d }; }),
    find: jest.fn(async () => []),
  };
  const bookingRepo = { createQueryBuilder: jest.fn(() => qb(bookings)) };
  const appRepo = { createQueryBuilder: jest.fn(() => qb(accepted)) };
  const users = { addTrustScore: jest.fn(async () => undefined) };
  const service = new ReviewsService(reviewRepo as any, bookingRepo as any, appRepo as any, users as any);
  return { service, saved, users };
}

const dto = (over: Partial<CreateReviewDto> = {}): CreateReviewDto =>
  ({ revieweeId: B, rating: 5, content: '템포를 잘 맞춰 주셨어요', ...over });

describe('ReviewsService', () => {
  it('반주 약속을 마친 상대에게 후기를 남기면 내용이 그대로 저장되고 신뢰점수가 오른다', async () => {
    const { service, saved, users } = setup({ bookings: 1 });
    await service.createReview(A, dto());
    expect(saved[0]).toMatchObject({ reviewerId: A, revieweeId: B, rating: 5, content: '템포를 잘 맞춰 주셨어요', isPublic: true });
    expect(users.addTrustScore).toHaveBeenCalledWith(B, 3, 'review');
  });

  it('지원이 채택된 사이여도 후기를 남길 수 있다', async () => {
    const { service, saved } = setup({ accepted: 1 });
    await service.createReview(A, dto());
    expect(saved).toHaveLength(1);
  });

  it('함께 일한 적 없는 사람에게는 후기를 남길 수 없다', async () => {
    const { service, saved } = setup();
    await expect(service.createReview(A, dto())).rejects.toBeInstanceOf(ForbiddenException);
    expect(saved).toHaveLength(0);
  });

  it('자기 자신에게는 후기를 남길 수 없다', async () => {
    const { service } = setup({ bookings: 1 });
    await expect(service.createReview(B, dto())).rejects.toBeInstanceOf(BadRequestException);
  });

  it('욕설이 들어간 후기는 막는다', async () => {
    const { service } = setup({ bookings: 1 });
    await expect(service.createReview(A, dto({ content: '씨발 별로' }))).rejects.toBeInstanceOf(BadRequestException);
  });

  // 전역 ValidationPipe(whitelist)가 꾸밈 없는 필드를 지워 버려서 후기가 저장되지 않던 문제
  it('요청 본문의 필드가 검증을 통과해 살아남는다', async () => {
    const body = plainToInstance(CreateReviewDto, { revieweeId: B, rating: 4, content: '좋아요', isPublic: false });
    expect(await validate(body, { whitelist: true })).toHaveLength(0);
    expect(body).toMatchObject({ revieweeId: B, rating: 4, content: '좋아요', isPublic: false });
  });

  it('별점은 1~5 정수만 받는다', async () => {
    for (const rating of [0, 6, 3.5]) {
      const errors = await validate(plainToInstance(CreateReviewDto, { revieweeId: B, rating }));
      expect(errors.length).toBeGreaterThan(0);
    }
  });
});
