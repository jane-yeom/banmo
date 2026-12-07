import { RemindersService, kstDayRange } from './reminders.service';

function setup({ favorites = [] as any[], auditions = [] as any[], entries = [] as any[], sentBefore = 0 } = {}) {
  const qb: any = {
    innerJoinAndSelect: () => qb, where: () => qb, andWhere: () => qb,
    getMany: jest.fn(async () => favorites),
  };
  const favoriteRepo = { createQueryBuilder: () => qb };
  const auditionRepo = { find: jest.fn(async () => auditions) };
  const entryRepo = { find: jest.fn(async () => entries) };
  const notificationRepo = { count: jest.fn(async () => sentBefore) };
  const notifications = { create: jest.fn(async (x: any) => ({ id: 'n', ...x })) };
  const service = new RemindersService(
    favoriteRepo as any, auditionRepo as any, entryRepo as any, notificationRepo as any, notifications as any,
  );
  return { service, qb, auditionRepo, notifications };
}

describe('미리 알림', () => {
  it('한국 날짜 기준 하루 범위 (한국 12/7 오후 → 12/10 0시~12/11 0시)', () => {
    const { start, end } = kstDayRange(new Date('2026-12-07T05:00:00Z'), 3);
    expect(start.toISOString()).toBe('2026-12-09T15:00:00.000Z');
    expect(end.toISOString()).toBe('2026-12-10T15:00:00.000Z');
  });

  it('찜한 공고 마감: 찜한 사람에게 알리고, 글쓴이 본인 찜은 건너뜀', async () => {
    const favorites = [
      { userId: 'u1', postId: 'p1', post: { title: '반주자 구해요', authorId: 'w' } },
      { userId: 'w', postId: 'p1', post: { title: '반주자 구해요', authorId: 'w' } },
    ];
    const { service, notifications } = setup({ favorites });
    // D-3, 전날 두 번 조회하는데 테스트에선 같은 목록이 나오므로 u1에게 2번
    await expect(service.remindFavoriteDeadlines()).resolves.toBe(2);
    expect(notifications.create).toHaveBeenCalledWith(expect.objectContaining({
      recipientId: 'u1', title: '찜한 공고가 3일 뒤 마감돼요', body: '반주자 구해요', link: '/jobs/p1',
    }));
    expect(notifications.create).toHaveBeenCalledWith(expect.objectContaining({ title: '찜한 공고가 내일 마감돼요' }));
    expect(notifications.create).not.toHaveBeenCalledWith(expect.objectContaining({ recipientId: 'w' }));
  });

  it('이미 보낸 알림이면 다시 보내지 않음', async () => {
    const favorites = [{ userId: 'u1', postId: 'p1', post: { title: 't', authorId: 'w' } }];
    const { service, notifications } = setup({ favorites, sentBefore: 1 });
    await expect(service.remindFavoriteDeadlines()).resolves.toBe(0);
    expect(notifications.create).not.toHaveBeenCalled();
  });

  it('오디션 전날: 등록한 반주자에게 알림, 내일 날짜로 찾음', async () => {
    const auditions = [{ id: 'a1', org: '서울시합창단', title: '신입단원 오디션', venue: '세종문화회관' }];
    const { service, notifications, auditionRepo } = setup({ auditions, entries: [{ userId: 'x1' }] });
    await expect(service.remindAuditionDay(new Date('2026-12-07T05:00:00Z'))).resolves.toBe(1);
    expect(auditionRepo.find).toHaveBeenCalledWith({ where: { isPublic: true, auditionDate: '2026-12-08' } });
    expect(notifications.create).toHaveBeenCalledWith(expect.objectContaining({
      recipientId: 'x1', title: '내일 오디션 반주가 있어요', body: '서울시합창단 · 신입단원 오디션 (세종문화회관)', link: '/auditions/a1',
    }));
  });
});
