import { NotificationsService, preview } from './notifications.service';

function setup(room: any) {
  const roomRepo = { findOne: jest.fn(async () => room) };
  const userRepo = { findOne: jest.fn(async () => ({ nickname: '김피아노' })) };
  const service = new NotificationsService(
    {} as any, {} as any, {} as any, userRepo as any, roomRepo as any, {} as any,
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
