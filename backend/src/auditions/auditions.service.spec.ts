import { BadRequestException, NotFoundException } from '@nestjs/common';
import { AuditionsService, isOpen, todayKST } from './auditions.service';

const FUTURE = '2999-01-15';
const PAST = '2000-01-15';

function setup(audition: any, entries: any[] = []) {
  const auditionRepo = {
    findOne: jest.fn(async () => audition),
    find: jest.fn(async () => (Array.isArray(audition) ? audition : [audition])),
    save: jest.fn(async (x: any) => ({ id: 'a1', ...x })),
    create: jest.fn((x: any) => x),
    update: jest.fn(async () => undefined),
    delete: jest.fn(),
  };
  const qb: any = {
    select: () => qb, addSelect: () => qb, where: () => qb, andWhere: () => qb, groupBy: () => qb,
    getRawMany: jest.fn(async () => []),
  };
  const entryRepo = {
    find: jest.fn(async () => entries),
    findOne: jest.fn(async () => null),
    save: jest.fn(async (x: any) => x),
    create: jest.fn((x: any) => x),
    delete: jest.fn(),
    createQueryBuilder: () => qb,
  };
  const reviewRepo = { createQueryBuilder: () => qb };
  const bookingRepo = { createQueryBuilder: () => qb };
  const notifications = { sendAuditionKeywordNotification: jest.fn(async () => undefined) };
  const service = new AuditionsService(
    auditionRepo as any, entryRepo as any, reviewRepo as any, bookingRepo as any, notifications as any,
  );
  return { service, auditionRepo, entryRepo, notifications };
}

const entryDto = { fee: 150000, rehearsalDates: ['2999-01-11', '2999-01-10', '2999-01-11'] };

describe('오디션', () => {
  it('한국 날짜 기준으로 오늘을 계산 (UTC 15시 = 한국 다음 날 0시)', () => {
    expect(todayKST(new Date('2026-12-04T15:00:00Z'))).toBe('2026-12-05');
  });

  it('공개됐고 오디션 날이 오늘 이후면 접수 중', () => {
    expect(isOpen({ isPublic: true, auditionDate: FUTURE })).toBe(true);
    expect(isOpen({ isPublic: false, auditionDate: FUTURE })).toBe(false);
    expect(isOpen({ isPublic: true, auditionDate: PAST })).toBe(false);
  });

  it('반주 등록: 리허설 날짜는 중복 없이 정렬해서 저장', async () => {
    const { service, entryRepo } = setup({ id: 'a1', isPublic: true, auditionDate: FUTURE });
    await service.saveEntry('u1', 'a1', entryDto);
    expect(entryRepo.save).toHaveBeenCalledWith(expect.objectContaining({
      userId: 'u1', fee: 150000, rehearsalDates: ['2999-01-10', '2999-01-11'], feeNote: '리허설 1회 + 오디션 당일',
    }));
  });

  it('반주 등록: 끝난 오디션이면 막음', async () => {
    const { service } = setup({ id: 'a1', isPublic: true, auditionDate: PAST });
    await expect(service.saveEntry('u1', 'a1', entryDto)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('반주 등록: 비공개 오디션이면 찾을 수 없음', async () => {
    const { service } = setup({ id: 'a1', isPublic: false, auditionDate: FUTURE });
    await expect(service.saveEntry('u1', 'a1', entryDto)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('반주 등록: 오디션 날 뒤의 리허설 날짜는 막음', async () => {
    const { service } = setup({ id: 'a1', isPublic: true, auditionDate: '2999-01-15' });
    await expect(service.saveEntry('u1', 'a1', { fee: 1, rehearsalDates: ['2999-01-16'] }))
      .rejects.toBeInstanceOf(BadRequestException);
  });

  it('상세: 끝난 오디션은 반주자 목록을 내림', async () => {
    const { service, entryRepo } = setup({ id: 'a1', isPublic: true, auditionDate: PAST });
    const d = await service.detail('a1', null);
    expect(d.isOpen).toBe(false);
    expect(d.entries).toEqual([]);
    expect(entryRepo.find).not.toHaveBeenCalled();
  });

  it('상세: 반주자 개인정보는 빼고, 내 등록을 알려 줌', async () => {
    const { service } = setup(
      { id: 'a1', isPublic: true, auditionDate: FUTURE },
      [{ userId: 'u1', user: { id: 'u1', nickname: '김피아노', phone: '010', email: 'a@b.c', isBanned: false } }],
    );
    const d = await service.detail('a1', { id: 'u1' });
    expect(d.entries[0].user).not.toHaveProperty('phone');
    expect(d.entries[0].user).not.toHaveProperty('email');
    expect(d.myEntry?.userId).toBe('u1');
  });

  it('상세: 비공개 오디션은 운영진만 볼 수 있음', async () => {
    const { service } = setup({ id: 'a1', isPublic: false, auditionDate: FUTURE });
    await expect(service.detail('a1', { id: 'u1' })).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.detail('a1', { id: 'admin', role: 'ADMIN' })).resolves.toHaveProperty('id', 'a1');
  });

  it('목록: 접수 마감이 가까운 순', async () => {
    const { service } = setup([
      { id: 'b', isPublic: true, auditionDate: '2999-03-01', applyDeadline: '2999-02-20' },
      { id: 'a', isPublic: true, auditionDate: '2999-02-01', applyDeadline: null },
    ]);
    expect((await service.listOpen()).map((a) => a.id)).toEqual(['a', 'b']);
  });

  it('공개할 때 키워드 알림은 한 번만', async () => {
    const { service, notifications, auditionRepo } = setup(null);
    await service.create({ org: '한빛시립합창단', title: '정기 오디션', auditionDate: FUTURE, isPublic: true });
    expect(notifications.sendAuditionKeywordNotification).toHaveBeenCalledTimes(1);
    expect(notifications.sendAuditionKeywordNotification.mock.calls[0]).toEqual(
      expect.arrayContaining(['a1', '한빛시립합창단 정기 오디션']) as any,
    );

    auditionRepo.findOne.mockResolvedValueOnce({ id: 'a1', isPublic: true, auditionDate: FUTURE, keywordNotified: true } as any);
    await service.update('a1', { title: '정기 오디션 (수정)' });
    expect(notifications.sendAuditionKeywordNotification).toHaveBeenCalledTimes(1);
  });

  it('비공개로 만들면 알림 안 보냄', async () => {
    const { service, notifications } = setup(null);
    await service.create({ org: '한빛', title: '오디션', auditionDate: FUTURE });
    expect(notifications.sendAuditionKeywordNotification).not.toHaveBeenCalled();
  });
});
