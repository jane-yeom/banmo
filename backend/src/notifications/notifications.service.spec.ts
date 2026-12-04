import { NotificationsService, preview } from './notifications.service';

function setup(room: any) {
  const roomRepo = { findOne: jest.fn(async () => room) };
  const userRepo = { findOne: jest.fn(async () => ({ nickname: '김피아노' })) };
  const service = new NotificationsService(
    {} as any, {} as any, {} as any, userRepo as any, roomRepo as any, {} as any, {} as any,
  );
  const create = jest.spyOn(service, 'create').mockResolvedValue(null);
  return { service, create };
}

describe('채팅 알림', () => {
  it('공고에서 시작한 채팅이면 제목은 닉네임, 본문 첫 줄에 글 제목', async () => {
    const { service, create } = setup({ post: { title: '12월 독주회 피아노 반주자 구해요' } });
    await service.sendChatNotification('u1', 'u2', 'r1', '네 가능해요!');
    expect(create).toHaveBeenCalledWith(expect.objectContaining({
      title: '김피아노',
      body: '[12월 독주회 피아노 반주자 구해요]\n네 가능해요!',
      link: '/chat/r1',
    }));
  });

  it('공고 없이 시작한 채팅이면 메시지만', async () => {
    const { service, create } = setup({ post: null });
    await service.sendChatNotification('u1', 'u2', 'r1', '안녕하세요');
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ title: '김피아노', body: '안녕하세요' }));
  });

  it('오디션 카드에서 시작한 채팅이면 합창단·오디션 이름', async () => {
    const { service } = setup({ post: null, audition: { org: '한빛시립합창단', title: '정기 오디션' } });
    expect(await service.chatBody('r1', '반주 가능하세요?')).toBe('[한빛시립합창단 정기 오디션]\n반주 가능하세요?');
  });

  it('긴 글 제목은 40자에서 줄임', async () => {
    const { service } = setup({ post: { title: '가'.repeat(60) } });
    expect((await service.chatBody('r1', '메시지')).split('\n')[0]).toBe(`[${'가'.repeat(40)}…]`);
  });

  it('미리보기는 줄바꿈을 한 줄로 합침', () => {
    expect(preview('안녕\n\n하세요')).toBe('안녕 하세요');
  });
});

describe('푸시 보내기 (기기 여러 대)', () => {
  function pushSetup(opts: { tokens: string[]; legacy?: string | null; results?: Record<string, 'sent' | 'invalid' | 'failed'> }) {
    const setting: any = { userId: 'u2', pushEnabled: true, fcmToken: opts.legacy ?? null };
    const settingRepo = { save: jest.fn(async (x: any) => x) };
    const tokenRows = opts.tokens.map((token) => ({ userId: 'u2', token }));
    const pushTokenRepo = {
      find: jest.fn(async () => tokenRows),
      delete: jest.fn(async () => ({})),
      upsert: jest.fn(async () => ({})),
    };
    const fcm = { sendToDevice: jest.fn(async (t: string) => opts.results?.[t] ?? 'sent') };
    const service = new NotificationsService(
      {} as any, {} as any, settingRepo as any, {} as any, {} as any, fcm as any, pushTokenRepo as any,
    );
    return { service, setting, settingRepo, pushTokenRepo, fcm };
  }
  const msg = { title: '김피아노', body: '안녕하세요', link: '/chat/r1', badgeCount: 1 };

  it('그 사람의 모든 기기로 보냄 (예전 한 개 저장분 포함, 겹치면 한 번)', async () => {
    const { service, fcm, setting } = pushSetup({ tokens: ['iphone', 'pc'], legacy: 'iphone' });
    expect(await service.pushToUser(setting, msg)).toBe(2);
    expect(fcm.sendToDevice.mock.calls.map((c: any[]) => c[0]).sort()).toEqual(['iphone', 'pc']);
  });

  it('더는 쓸 수 없는 기기 주소만 지우고 나머지는 둠', async () => {
    const { service, pushTokenRepo, setting } = pushSetup({ tokens: ['iphone', 'old'], results: { old: 'invalid' } });
    expect(await service.pushToUser(setting, msg)).toBe(1);
    expect(pushTokenRepo.delete).toHaveBeenCalledWith({ token: 'old' });
    expect(pushTokenRepo.delete).not.toHaveBeenCalledWith({ token: 'iphone' });
  });

  it('잠깐의 오류로는 주소를 지우지 않음', async () => {
    const { service, pushTokenRepo, settingRepo, setting } = pushSetup({ tokens: ['iphone'], legacy: 'iphone', results: { iphone: 'failed' } });
    expect(await service.pushToUser(setting, msg)).toBe(0);
    expect(pushTokenRepo.delete).not.toHaveBeenCalled();
    expect(settingRepo.save).not.toHaveBeenCalled();
  });

  it('기기 주소 저장: 기기마다 한 줄 (다른 기기 주소를 덮지 않음)', async () => {
    const { service, pushTokenRepo, settingRepo } = pushSetup({ tokens: [] });
    jest.spyOn(service, 'getSetting').mockResolvedValue({ userId: 'u2' } as any);
    await service.saveFcmToken('u2', 'iphone');
    expect(pushTokenRepo.upsert).toHaveBeenCalledWith({ userId: 'u2', token: 'iphone' }, ['token']);
    expect(settingRepo.save).toHaveBeenCalledWith(expect.objectContaining({ pushEnabled: true }));
  });
});
