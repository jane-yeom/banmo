import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { MoreThan, Repository } from 'typeorm';
import { Favorite } from '../favorites/favorite.entity';
import { PostCategory, PostStatus } from '../posts/post.entity';
import { Audition } from '../auditions/audition.entity';
import { AuditionEntry } from '../auditions/audition-entry.entity';
import { todayKST } from '../auditions/auditions.service';
import { Notification, NotificationType } from '../notifications/notification.entity';
import { NotificationsService } from '../notifications/notifications.service';

const DAY = 86_400_000;
const KST = 9 * 3_600_000;

/** 한국 날짜로 오늘부터 addDays 뒤인 날의 0시~다음 날 0시 (UTC Date) */
export function kstDayRange(now: Date, addDays: number) {
  const k = new Date(now.getTime() + KST);
  const start = Date.UTC(k.getUTCFullYear(), k.getUTCMonth(), k.getUTCDate() + addDays) - KST;
  return { start: new Date(start), end: new Date(start + DAY) };
}

/** 공고(구해요·할게요)만. 공연·연습실·양도 글은 마감 알림을 보내지 않음 */
const NOT_JOB = [
  PostCategory.PROMO_CONCERT, PostCategory.PROMO_SPACE, PostCategory.PROMO_CONTEST,
  PostCategory.TRADE_LESSON, PostCategory.TRADE_SPACE, PostCategory.TRADE_TICKET, PostCategory.TRADE_INSTRUMENT,
];

/** 미리 알려 주는 알림: 찜한 공고 마감(D-3·전날), 오디션 반주 전날 */
@Injectable()
export class RemindersService {
  private readonly logger = new Logger(RemindersService.name);

  constructor(
    @InjectRepository(Favorite) private readonly favoriteRepo: Repository<Favorite>,
    @InjectRepository(Audition) private readonly auditionRepo: Repository<Audition>,
    @InjectRepository(AuditionEntry) private readonly entryRepo: Repository<AuditionEntry>,
    @InjectRepository(Notification) private readonly notificationRepo: Repository<Notification>,
    private readonly notifications: NotificationsService,
  ) {}

  /** 매일 아침 10시 (한국 시간) */
  @Cron('0 10 * * *', { timeZone: 'Asia/Seoul' })
  async runDaily() {
    try {
      const favorites = await this.remindFavoriteDeadlines();
      const auditions = await this.remindAuditionDay();
      if (favorites || auditions) this.logger.log(`마감 알림 ${favorites}건, 오디션 전날 알림 ${auditions}건`);
    } catch (e) {
      this.logger.error('미리 알림 실패', e as Error);
    }
  }

  /** 찜한 공고가 3일 뒤 / 내일 마감 */
  async remindFavoriteDeadlines(now = new Date()): Promise<number> {
    let sent = 0;
    for (const [days, when] of [[3, '3일 뒤'], [1, '내일']] as const) {
      const { start, end } = kstDayRange(now, days);
      const favorites = await this.favoriteRepo
        .createQueryBuilder('f')
        .innerJoinAndSelect('f.post', 'p')
        .where('p.status = :status', { status: PostStatus.ACTIVE })
        .andWhere('p.category NOT IN (:...notJob)', { notJob: NOT_JOB })
        .andWhere('p.expiresAt >= :start AND p.expiresAt < :end', { start, end })
        .getMany();

      for (const f of favorites) {
        if (f.userId === f.post.authorId) continue;
        const title = `찜한 공고가 ${when} 마감돼요`;
        const link = `/jobs/${f.postId}`;
        if (await this.alreadySent(f.userId, title, link, now)) continue;
        const n = await this.notifications.create({
          recipientId: f.userId, type: NotificationType.FAVORITE_POST, title, body: f.post.title, link, data: { postId: f.postId },
        });
        if (n) sent++;
      }
    }
    return sent;
  }

  /** 내일 오디션에 반주자로 등록한 사람에게 */
  async remindAuditionDay(now = new Date()): Promise<number> {
    const tomorrow = todayKST(new Date(now.getTime() + DAY));
    const auditions = await this.auditionRepo.find({ where: { isPublic: true, auditionDate: tomorrow } });
    let sent = 0;
    for (const a of auditions) {
      const entries = await this.entryRepo.find({ where: { auditionId: a.id } });
      for (const e of entries) {
        const title = '내일 오디션 반주가 있어요';
        const link = `/auditions/${a.id}`;
        if (await this.alreadySent(e.userId, title, link, now)) continue;
        const n = await this.notifications.create({
          recipientId: e.userId, type: NotificationType.SYSTEM, title,
          body: `${a.org} · ${a.title}${a.venue ? ` (${a.venue})` : ''}`, link, data: { auditionId: a.id },
        });
        if (n) sent++;
      }
    }
    return sent;
  }

  /** 서버가 여러 대이거나 다시 떠도 같은 알림을 하루에 두 번 보내지 않게 */
  private async alreadySent(recipientId: string, title: string, link: string, now: Date) {
    const n = await this.notificationRepo.count({
      where: { recipientId, title, link, createdAt: MoreThan(new Date(now.getTime() - 20 * 3_600_000)) },
    });
    return n > 0;
  }
}
