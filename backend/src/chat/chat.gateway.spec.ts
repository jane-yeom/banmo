import { ChatGateway } from './chat.gateway';
import { CHAT_PROFANITY_MESSAGE } from '../common/word-filter';

describe('ChatGateway 욕설 차단', () => {
  const chatService = {
    saveMessage: jest.fn().mockResolvedValue({ id: 'm1', content: '안녕하세요' }),
    getReceiverId: jest.fn().mockResolvedValue('u2'),
  };
  const notificationsService = { sendChatNotification: jest.fn().mockResolvedValue(undefined) };
  const emit = jest.fn();
  let gateway: ChatGateway;
  const client: any = { userId: 'u1', disconnect: jest.fn() };

  beforeEach(() => {
    jest.clearAllMocks();
    gateway = new ChatGateway(chatService as any, {} as any, {} as any, notificationsService as any);
    gateway.server = { to: jest.fn(() => ({ emit })) } as any;
  });

  it('욕설 메시지는 저장·전송하지 않고 보낸 사람에게 거절을 알린다', async () => {
    const res = await gateway.handleSendMessage(client, { roomId: 'r1', content: '이 씨1발 뭐야' });
    expect(res).toEqual({
      event: 'messageRejected',
      data: { roomId: 'r1', content: '이 씨1발 뭐야', message: CHAT_PROFANITY_MESSAGE },
    });
    expect(chatService.saveMessage).not.toHaveBeenCalled();
    expect(emit).not.toHaveBeenCalled();
    expect(notificationsService.sendChatNotification).not.toHaveBeenCalled();
  });

  it('평범한 메시지는 그대로 보낸다', async () => {
    const res: any = await gateway.handleSendMessage(client, { roomId: 'r1', content: '다시 발표할게요' });
    expect(chatService.saveMessage).toHaveBeenCalledWith('u1', 'r1', '다시 발표할게요');
    expect(emit).toHaveBeenCalledWith('newMessage', expect.anything());
    expect(res.event).toBe('messageSent');
  });
});
