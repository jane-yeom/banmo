import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Notification, NotificationType } from './notification.entity';
import { Keyword } from './keyword.entity';
import { NotificationSetting } from './notification-setting.entity';
import { FcmService } from './fcm.service';
import { User } from '../users/user.entity';
import { Server } from 'socket.io';
import { publicUser } from '../common/public-user';
import { ChatRoom } from '../chat/chat-room.entity';
import { PushToken } from './push-token.entity';

/** 푸시·알림 목록에 보일 내용 미리보기 (한 줄, 60자) */
export const preview = (text: string, max = 60) => {
  const one = (text ?? '').replace(/\s+/g, ' ').trim();
  return one.length > max ? one.slice(0, max) + '…' : one;
};

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);
  private socketServer: Server | null = null;

  constructor(
    @InjectRepository(Notification)
    private readonly notificationRepo: Repository<Notification>,
    @InjectRepository(Keyword)
    private readonly keywordRepo: Repository<Keyword>,
    @InjectRepository(NotificationSetting)
    private readonly settingRepo: Repository<NotificationSetting>,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    @InjectRepository(ChatRoom)
    private readonly roomRepo: Repository<ChatRoom>,
    private readonly fcmService: FcmService,
    @InjectRepository(PushToken)
    private readonly pushTokenRepo: Repository<PushToken>,
  ) {}

  /** ChatGateway 에서 Socket.io Server 주입 */
  setSocketServer(server: Server) {
    this.socketServer = server;
  }

  // ─── 설정 ────────────────────────────────────────────────────────
  async getSetting(userId: string): Promise<NotificationSetting> {
    let setting = await this.settingRepo.findOne({ where: { userId } });
    if (!setting) {
      setting = this.settingRepo.create({ userId });
      await this.settingRepo.save(setting);
    }
    return setting;
  }

  async updateSetting(
    userId: string,
    dto: Partial<NotificationSetting>,
  ): Promise<NotificationSetting> {
    const setting = await this.getSetting(userId);
    Object.assign(setting, dto);
    return this.settingRepo.save(setting);
  }

  /** 이 기기의 푸시 주소 저장. 기기마다 한 줄이라 다른 기기 주소를 덮지 않음 (같은 기기로 다른 계정에 들어가면 그 계정으로 옮김) */
  async saveFcmToken(userId: string, token: string): Promise<void> {
    if (!token) return;
    await this.pushTokenRepo.upsert({ userId, token }, ['token']);
    const setting = await this.getSetting(userId);
    setting.pushEnabled = true;
    await this.settingRepo.save(setting);
  }

  /**
   * 그 사람의 모든 기기로 푸시. 보낸 기기 수를 돌려줌.
   * 더는 쓸 수 없는 주소만 지우고, 잠깐의 오류면 주소를 그대로 둠.
   */
  async pushToUser(
    setting: NotificationSetting,
    msg: { title: string; body: string; link?: string; badgeCount?: number },
  ): Promise<number> {
    const rows = await this.pushTokenRepo.find({ where: { userId: setting.userId } });
    // 예전엔 알림 설정에 주소를 하나만 저장했음 → 그것도 같이 (겹치면 한 번)
    const tokens = [...new Set([...rows.map((r) => r.token), setting.fcmToken].filter(Boolean) as string[])];
    let sent = 0;
    await Promise.all(tokens.map(async (token) => {
      const result = await this.fcmService.sendToDevice(token, msg);
      if (result === 'sent') sent++;
      if (result !== 'invalid') return;
      await this.pushTokenRepo.delete({ token });
      if (setting.fcmToken === token) {
        setting.fcmToken = null;
        await this.settingRepo.save(setting);
      }
    }));
    return sent;
  }

  /** 알림 설정의 '테스트 알림': 5초 뒤에 보냄 (그사이 다른 앱으로 넘어가 확인할 수 있게). 등록된 기기 수를 돌려줌 */
  async sendTestPush(userId: string): Promise<{ devices: number }> {
    const setting = await this.getSetting(userId);
    const rows = await this.pushTokenRepo.find({ where: { userId } });
    const devices = new Set([...rows.map((r) => r.token), setting.fcmToken].filter(Boolean)).size;
    if (devices > 0) {
      setTimeout(() => {
        this.pushToUser(setting, { title: '반모 테스트 알림', body: '알림이 잘 와요! 🎹', link: '/notifications/settings' })
          .catch((err) => this.logger.error('test push error:', err));
      }, 5000);
    }
    return { devices };
  }

  // ─── 알림 CRUD ──────────────────────────────────────────────────
  async getMyNotifications(userId: string): Promise<{
    notifications: Notification[];
    unreadCount: number;
  }> {
    const notifications = await this.notificationRepo.find({
      where: { recipientId: userId },
      relations: ['sender'],
      order: { createdAt: 'DESC' },
      take: 50,
    });
    const unreadCount = notifications.filter((n) => !n.isRead).length;
    for (const n of notifications) n.sender = publicUser(n.sender);
    return { notifications, unreadCount };
  }

  async markAsRead(userId: string, notificationId: string): Promise<void> {
    const n = await this.notificationRepo.findOne({
      where: { id: notificationId, recipientId: userId },
    });
    if (!n) throw new NotFoundException('알림을 찾을 수 없습니다.');
    n.isRead = true;
    await this.notificationRepo.save(n);
  }

  async markAllAsRead(userId: string): Promise<void> {
    await this.notificationRepo.update({ recipientId: userId, isRead: false }, { isRead: true });
  }

  async deleteNotification(userId: string, notificationId: string): Promise<void> {
    await this.notificationRepo.delete({ id: notificationId, recipientId: userId });
  }

  // ─── 알림 생성 공통 ─────────────────────────────────────────────
  private isTypeEnabled(setting: NotificationSetting, type: NotificationType): boolean {
    const map: Record<NotificationType, keyof NotificationSetting> = {
      [NotificationType.CHAT_MESSAGE]: 'chatMessage',
      [NotificationType.APPLICATION]: 'application',
      [NotificationType.APPLICATION_STATUS]: 'applicationStatus',
      [NotificationType.KEYWORD]: 'keyword',
      [NotificationType.COMMENT]: 'comment',
      [NotificationType.FAVORITE_POST]: 'favoritePost',
      [NotificationType.SYSTEM]: 'system',
      [NotificationType.NOTICE]: 'notice',
      [NotificationType.GRADE_UP]: 'system',
    };
    return setting[map[type]] as boolean;
  }

  async create(dto: {
    recipientId: string;
    senderId?: string;
    type: NotificationType;
    title: string;
    body: string;
    link?: string;
    data?: Record<string, any>;
  }): Promise<Notification | null> {
    try {
      const setting = await this.getSetting(dto.recipientId);
      if (!this.isTypeEnabled(setting, dto.type)) return null;

      const notification = await this.notificationRepo.save(
        this.notificationRepo.create(dto),
      );

      // Socket.io 실시간 전송
      if (this.socketServer) {
        const payload = {
          id: notification.id,
          type: notification.type,
          title: notification.title,
          body: notification.body,
          link: notification.link,
          isRead: false,
          createdAt: notification.createdAt,
          senderId: notification.senderId,
        };
        this.socketServer
          .to(`user:${dto.recipientId}`)
          .emit('notification', payload);
      }

      // FCM 푸시 (그 사람의 모든 기기로)
      if (setting.pushEnabled) {
        // 이 알림 포함한 미읽음 수 계산 → 배지 카운트로 전달
        const unreadCount = await this.notificationRepo.count({
          where: { recipientId: dto.recipientId, isRead: false },
        });
        await this.pushToUser(setting, {
          title: dto.title,
          body: dto.body,
          link: dto.link,
          badgeCount: unreadCount,
        });
      }

      return notification;
    } catch (err) {
      this.logger.error('create notification error:', err);
      return null;
    }
  }

  // ─── 도메인별 알림 전송 ─────────────────────────────────────────
  async sendChatNotification(
    senderId: string,
    receiverId: string,
    roomId: string,
    message: string,
  ): Promise<void> {
    const nickname = await this.displayName(senderId, false);
    await this.create({
      recipientId: receiverId,
      senderId,
      type: NotificationType.CHAT_MESSAGE,
      title: nickname,
      body: await this.chatBody(roomId, message),
      link: `/chat/${roomId}`,
    });
  }

  async sendApplicationNotification(
    applicantId: string,
    postAuthorId: string,
    postId: string,
    postTitle?: string,
  ): Promise<void> {
    const nickname = await this.displayName(applicantId, false);
    await this.create({
      recipientId: postAuthorId,
      senderId: applicantId,
      type: NotificationType.APPLICATION,
      title: nickname,
      body: postTitle ? `지원했어요 · ${preview(postTitle)}` : '공고에 지원했어요',
      link: `/mypage`,
      data: { postId },
    });
  }

  async sendApplicationStatusNotification(
    applicantId: string,
    status: 'ACCEPTED' | 'REJECTED',
    postTitle: string,
  ): Promise<void> {
    const isAccepted = status === 'ACCEPTED';
    await this.create({
      recipientId: applicantId,
      type: NotificationType.APPLICATION_STATUS,
      title: isAccepted ? '지원이 채택됐어요' : '지원 결과',
      body: isAccepted ? preview(postTitle) : `${preview(postTitle)} · 이번엔 함께하지 못하게 됐어요`,
      link: `/mypage`,
    });
  }

  async sendKeywordNotification(
    postId: string,
    postTitle: string,
    content: string,
    authorId: string,
  ): Promise<void> {
    const matched = await this.matchKeywords(`${postTitle}\n${content}`, authorId);

    await Promise.all(
      [...matched.entries()].map(([userId, keyword]) =>
        this.create({
          recipientId: userId,
          type: NotificationType.KEYWORD,
          title: `‘${keyword}’ 새 공고`,
          body: postTitle,
          link: `/jobs/${postId}`,
          data: { postId, keyword },
        }),
      ),
    );
  }

  /** 새 합창단 오디션이 공개되면 키워드가 맞는 회원(주로 반주자)에게 알림 */
  async sendAuditionKeywordNotification(auditionId: string, name: string, extra = ''): Promise<void> {
    const matched = await this.matchKeywords(`${name}\n${extra}`);
    await Promise.all(
      [...matched.entries()].map(([userId, keyword]) =>
        this.create({
          recipientId: userId,
          type: NotificationType.KEYWORD,
          title: `‘${keyword}’ 새 오디션`,
          body: `${preview(name)} · 반주 등록할까요?`,
          link: `/auditions/${auditionId}`,
          data: { auditionId, keyword },
        }),
      ),
    );
  }

  /** 글에 키워드가 들어 있는 회원 → 맞은 키워드 (한 사람당 하나) */
  private async matchKeywords(text: string, excludeUserId?: string): Promise<Map<string, string>> {
    const activeKeywords = await this.keywordRepo.find({ where: { isActive: true } });
    const lower = text.toLowerCase();
    const matched = new Map<string, string>();
    for (const kw of activeKeywords) {
      if (kw.userId === excludeUserId) continue; // 본인 글은 제외
      if (lower.includes(kw.keyword.toLowerCase()) && !matched.has(kw.userId)) {
        matched.set(kw.userId, kw.keyword);
      }
    }
    return matched;
  }

  async sendCommentNotification(
    commentAuthorId: string,
    boardAuthorId: string,
    boardId: string,
    isAnonymous = false,
    content = '',
  ): Promise<void> {
    if (commentAuthorId === boardAuthorId) return;
    const nickname = await this.displayName(commentAuthorId, isAnonymous);
    await this.create({
      recipientId: boardAuthorId,
      senderId: isAnonymous ? undefined : commentAuthorId,
      type: NotificationType.COMMENT,
      title: nickname,
      body: content ? preview(content) : '댓글을 남겼어요',
      link: `/board/${boardId}`,
    });
  }

  async sendReplyNotification(
    replyAuthorId: string,
    commentAuthorId: string,
    boardId: string,
    isAnonymous = false,
    content = '',
  ): Promise<void> {
    if (replyAuthorId === commentAuthorId) return;
    const nickname = await this.displayName(replyAuthorId, isAnonymous);
    await this.create({
      recipientId: commentAuthorId,
      senderId: isAnonymous ? undefined : replyAuthorId,
      type: NotificationType.COMMENT,
      title: nickname,
      body: content ? preview(content) : '답글을 남겼어요',
      link: `/board/${boardId}`,
    });
  }

  /** 공고 공개 문의: 공고 작성자에게 새 문의, 문의 작성자에게 답글 */
  async sendPostCommentNotification(
    senderId: string,
    recipientId: string,
    link: string,
    isReply: boolean,
    content = '',
  ): Promise<void> {
    if (senderId === recipientId) return;
    const nickname = await this.displayName(senderId, false);
    await this.create({
      recipientId,
      senderId,
      type: NotificationType.COMMENT,
      title: nickname,
      body: content ? preview(content) : isReply ? '답글을 남겼어요' : '공고에 문의를 남겼어요',
      link,
    });
  }

  async sendAnswerAcceptedNotification(answerAuthorId: string, boardId: string): Promise<void> {
    // 고민을 올린 사람은 익명이므로 보낸 사람을 남기지 않음
    await this.create({
      recipientId: answerAuthorId,
      type: NotificationType.COMMENT,
      title: '내 답변이 도움됐대요',
      body: '고민을 올린 분이 내 답변을 골랐어요. 신뢰 점수 +10',
      link: `/board/${boardId}`,
    });
  }

  /**
   * 채팅 알림 본문: 공고에서 시작한 채팅이면 첫 줄에 글 제목, 다음 줄에 메시지
   *   [12월 독주회 피아노 반주자 구해요]
   *   네 가능해요!
   */
  async chatBody(roomId: string, message: string): Promise<string> {
    const room = await this.roomRepo.findOne({ where: { id: roomId }, relations: ['post', 'audition'] }).catch(() => null);
    const title = room?.post?.title?.trim() || (room?.audition ? `${room.audition.org} ${room.audition.title}` : '');
    return title ? `[${preview(title, 40)}]
${preview(message)}` : preview(message);
  }

  /** 익명 글·댓글이면 알림에도 닉네임을 드러내지 않음 */
  private async displayName(userId: string, isAnonymous: boolean): Promise<string> {
    if (isAnonymous) return '익명';
    const user = await this.userRepo.findOne({ where: { id: userId } });
    return user?.nickname ?? '누군가';
  }

  async sendFavoritePostNotification(
    postId: string,
    postTitle: string,
    userIdToExclude?: string,
  ): Promise<void> {
    // Favorites 모듈에서 직접 repo를 쓰지 않고 서비스를 통해 처리
    // FavoritesService에서 호출할 때 userIds를 넘겨줌
  }

  async sendFavoriteNotificationToUsers(
    userIds: string[],
    postId: string,
    postTitle: string,
  ): Promise<void> {
    await Promise.all(
      userIds.map((userId) =>
        this.create({
          recipientId: userId,
          type: NotificationType.FAVORITE_POST,
          title: '찜한 공고가 바뀌었어요',
          body: postTitle,
          link: `/jobs/${postId}`,
          data: { postId },
        }),
      ),
    );
  }
}
