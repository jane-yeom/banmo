import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { AuditionsService, isOpen, todayKST } from './auditions.service';

const FUTURE = '2999-01-15';
const PAST = '2000-01-15';

function setup(audition: any, entries: any[] = [], post: any = null) {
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
  const postRepo = { findOne: jest.fn(async () => post), find: jest.fn(async () => (post?.status === 'HIDDEN' ? [post] : [])) };
  const service = new AuditionsService(
    auditionRepo as any, entryRepo as any, reviewRepo as any, bookingRepo as any, notifications as any, postRepo as any,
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

describe('공고에서 반주자 찾기 열기', () => {
  const post = {
    id: 'p1', authorId: 'u1', title: '서울시합창단 2027 신입단원 오디션', region: '서울', venue: null,
    applyUrl: 'https://example.com/notice', status: 'ACTIVE',
  };
  const dto = { org: '서울시합창단', auditionDate: FUTURE };

  it('글쓴이가 열면 공개 오디션을 만들고 공고와 이음', async () => {
    const { service, auditionRepo } = setup(null, [], post);
    await service.openFromPost('u1', 'p1', dto);
    expect(auditionRepo.save).toHaveBeenCalledWith(expect.objectContaining({
      org: '서울시합창단', title: post.title, auditionDate: FUTURE, officialUrl: post.applyUrl,
      isPublic: true, postId: 'p1', createdById: 'u1', region: '서울',
    }));
  });

  it('글쓴이가 아니면 막음', async () => {
    const { service } = setup(null, [], post);
    await expect(service.openFromPost('u2', 'p1', dto)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('외부 지원 링크가 없는 공고는 막음', async () => {
    const { service } = setup(null, [], { ...post, applyUrl: null });
    await expect(service.openFromPost('u1', 'p1', dto)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('지난 날짜는 막음', async () => {
    const { service } = setup(null, [], post);
    await expect(service.openFromPost('u1', 'p1', { ...dto, auditionDate: PAST })).rejects.toBeInstanceOf(BadRequestException);
  });

  it('이미 열었으면 새로 만들지 않고 그것을 돌려줌', async () => {
    const existing = { id: 'a9', postId: 'p1' };
    const { service, auditionRepo } = setup(existing, [], post);
    await expect(service.openFromPost('u1', 'p1', dto)).resolves.toBe(existing);
    expect(auditionRepo.save).not.toHaveBeenCalled();
  });

  it('공고 카드: 연 적 없으면 null', async () => {
    const { service } = setup(null);
    await expect(service.byPost('p1')).resolves.toEqual({ audition: null });
  });

  it('공고 카드: 반주자 수와 앞 사람들을 돌려줌 (정지된 회원 제외)', async () => {
    const entries = [
      { user: { id: 'x1', nickname: '가', isBanned: false } },
      { user: { id: 'x2', nickname: '나', isBanned: true } },
    ];
    const { service } = setup({ id: 'a1', org: '서울시합창단', isPublic: true, auditionDate: FUTURE }, entries);
    const r: any = await service.byPost('p1');
    expect(r.audition.entryCount).toBe(1);
    expect(r.audition.preview).toHaveLength(1);
  });

  it('공고 카드: 보는 사람이 등록했는지 알려 줌', async () => {
    const entries = [{ userId: 'x1', user: { id: 'x1', nickname: '가', isBanned: false } }];
    const { service } = setup({ id: 'a1', org: 'o', isPublic: true, auditionDate: FUTURE }, entries);
    expect(((await service.byPost('p1', 'x1')) as any).audition.mine).toBe(true);
    expect(((await service.byPost('p1', 'x2')) as any).audition.mine).toBe(false);
    expect(((await service.byPost('p1')) as any).audition.mine).toBe(false);
  });
});

describe('숨겨진 공고의 오디션', () => {
  it('공고가 숨겨지면 오디션 목록에서도 빠짐', async () => {
    const list = [
      { id: 'a1', isPublic: true, auditionDate: FUTURE, postId: 'p1' },
      { id: 'a2', isPublic: true, auditionDate: FUTURE, postId: null },
    ];
    const { service } = setup(list, [], { id: 'p1', status: 'HIDDEN' });
    const r = await service.listOpen();
    expect(r.map((a: any) => a.id)).toEqual(['a2']);
  });
});

describe('오디션 반주자 정보', () => {
  it('지역·악기는 공개 설정을 따르고, 소개·경력·첨부는 보내지 않음', async () => {
    const user = {
      id: 'x1', nickname: '가', profileImage: null, region: '서울', instruments: ['피아노'],
      isRegionPublic: false, isInstrumentsPublic: true, bio: '비공개 소개', career: '경력', attachmentUrl: 'u',
      isBanned: false, deletedAt: null,
    };
    const { service } = setup({ id: 'a1', isPublic: true, auditionDate: FUTURE }, [{ userId: 'x1', user, rehearsalDates: [] }]);
    const r: any = await service.detail('a1', null);
    const u = r.entries[0].user;
    expect(u.region).toBeNull();
    expect(u.instruments).toEqual(['피아노']);
    expect(u).not.toHaveProperty('bio');
    expect(u).not.toHaveProperty('career');
    expect(u).not.toHaveProperty('attachmentUrl');
  });
});
