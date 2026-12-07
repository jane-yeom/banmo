import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, MoreThanOrEqual, Repository } from 'typeorm';
import { Audition } from './audition.entity';
import { AuditionEntry } from './audition-entry.entity';
import { CreateAuditionDto, OpenFromPostDto, SaveEntryDto, UpdateAuditionDto } from './auditions.dto';
import { Post, PostStatus } from '../posts/post.entity';
import { Review } from '../reviews/review.entity';
import { Booking, BookingStatus } from '../chat/booking.entity';
import { User } from '../users/user.entity';
import { NotificationsService } from '../notifications/notifications.service';

/** 한국 날짜 기준 오늘 (YYYY-MM-DD) */
export const todayKST = (now = new Date()) =>
  new Date(now.getTime() + 9 * 3600_000).toISOString().slice(0, 10);

/** 공개됐고 오디션 날이 지나지 않았으면 접수 중 */
export const isOpen = (a: Pick<Audition, 'isPublic' | 'auditionDate'>, today = todayKST()) =>
  a.isPublic && a.auditionDate >= today;

const clean = (v?: string | null) => (v ?? '').trim() || null;

/**
 * 오디션 반주자로 보여 줄 정보. 등록 자체가 "지원자에게 보여요"에 동의한 것이라 이름·사진은 보이고,
 * 지역·악기는 프로필 공개 설정을 따름. 소개·경력·첨부 같은 나머지는 보내지 않음
 */
export const entryUser = (u: User) => ({
  id: u.id,
  nickname: u.nickname,
  profileImage: u.profileImage,
  region: u.isRegionPublic ? u.region : null,
  instruments: u.isInstrumentsPublic ? u.instruments ?? [] : [],
  isVerified: u.isVerified,
  noteGrade: u.noteGrade,
  trustScore: u.trustScore,
});

@Injectable()
export class AuditionsService {
  constructor(
    @InjectRepository(Audition) private readonly auditionRepo: Repository<Audition>,
    @InjectRepository(AuditionEntry) private readonly entryRepo: Repository<AuditionEntry>,
    @InjectRepository(Review) private readonly reviewRepo: Repository<Review>,
    @InjectRepository(Booking) private readonly bookingRepo: Repository<Booking>,
    private readonly notifications: NotificationsService,
    @InjectRepository(Post) private readonly postRepo: Repository<Post>,
  ) {}

  /** 오디션별 등록 반주자 수 */
  private async counts(ids: string[]): Promise<Map<string, number>> {
    if (!ids.length) return new Map();
    const rows: { auditionId: string; n: string }[] = await this.entryRepo
      .createQueryBuilder('e')
      .select('e.auditionId', 'auditionId')
      .addSelect('COUNT(*)', 'n')
      .where('e.auditionId IN (:...ids)', { ids })
      .groupBy('e.auditionId')
      .getRawMany();
    return new Map(rows.map((r) => [r.auditionId, Number(r.n)]));
  }

  private async withCounts(list: Audition[]) {
    const c = await this.counts(list.map((a) => a.id));
    return list.map((a) => ({ ...a, entryCount: c.get(a.id) ?? 0, isOpen: isOpen(a) }));
  }

  /** 공고에서 연 오디션인데 그 공고가 운영진에게 숨겨졌으면 오디션도 숨김 */
  private async hiddenByPost(list: Audition[]): Promise<Set<string>> {
    const ids = list.map((a) => a.postId).filter((x): x is string => !!x);
    if (!ids.length) return new Set();
    const hidden = await this.postRepo.find({ where: { id: In(ids), status: PostStatus.HIDDEN }, select: ['id'] });
    return new Set(hidden.map((p) => p.id));
  }

  /** 공고 화면 "오디션" 탭: 접수 중인 공개 오디션. 비어 있으면 탭을 숨김 */
  async listOpen() {
    const all = await this.auditionRepo.find({
      where: { isPublic: true, auditionDate: MoreThanOrEqual(todayKST()) },
    });
    const hidden = await this.hiddenByPost(all);
    const list = all.filter((a) => !a.postId || !hidden.has(a.postId));
    // 접수 마감이 가까운 순 (마감 없으면 오디션 날 기준)
    list.sort((a, b) => (a.applyDeadline ?? a.auditionDate).localeCompare(b.applyDeadline ?? b.auditionDate));
    return this.withCounts(list);
  }

  /** 오디션 상세 + 반주자 목록. 끝난 오디션은 등록을 내림 */
  async detail(id: string, viewer?: { id: string; role?: string } | null) {
    const a = await this.auditionRepo.findOne({ where: { id } });
    const admin = viewer?.role === 'ADMIN';
    if (!a || (!a.isPublic && !admin)) throw new NotFoundException('오디션을 찾을 수 없습니다.');
    if (!admin && (await this.hiddenByPost([a])).size) throw new NotFoundException('오디션을 찾을 수 없습니다.');
    const open = isOpen(a) || (admin && a.auditionDate >= todayKST());

    const entries = open
      ? await this.entryRepo.find({ where: { auditionId: id }, relations: ['user'], order: { createdAt: 'ASC' } })
      : [];
    const userIds = entries.map((e) => e.userId);
    const [reviews, bookings] = userIds.length
      ? await Promise.all([
          this.reviewRepo.createQueryBuilder('r').select('r.reviewee_id', 'uid').addSelect('COUNT(*)', 'n')
            .where('r.reviewee_id IN (:...ids)', { ids: userIds }).groupBy('r.reviewee_id').getRawMany(),
          this.bookingRepo.createQueryBuilder('b').select('b.accompanistId', 'uid').addSelect('COUNT(*)', 'n')
            .where('b.accompanistId IN (:...ids)', { ids: userIds })
            .andWhere('b.status = :s', { s: BookingStatus.COMPLETED }).groupBy('b.accompanistId').getRawMany(),
        ])
      : [[], []];
    const rc = new Map<string, number>(reviews.map((r: any) => [r.uid, Number(r.n)]));
    const bc = new Map<string, number>(bookings.map((r: any) => [r.uid, Number(r.n)]));

    const list = entries
      .filter((e) => e.user && !e.user.isBanned && !e.user.deletedAt)
      .map((e) => ({
        ...e,
        user: entryUser(e.user),
        reviewCount: rc.get(e.userId) ?? 0,
        bookingCount: bc.get(e.userId) ?? 0,
      }));

    return {
      ...a,
      isOpen: open,
      entryCount: list.length,
      entries: list,
      myEntry: viewer ? list.find((e) => e.userId === viewer.id) ?? null : null,
    };
  }

  /** 반주자 등록 (다시 누르면 고침) */
  async saveEntry(userId: string, auditionId: string, dto: SaveEntryDto) {
    const a = await this.auditionRepo.findOne({ where: { id: auditionId } });
    if (!a || !a.isPublic) throw new NotFoundException('오디션을 찾을 수 없습니다.');
    if (!isOpen(a)) throw new BadRequestException('끝난 오디션이에요.');

    const dates = [...new Set(dto.rehearsalDates)].sort();
    if (dates.some((d) => d > a.auditionDate)) throw new BadRequestException('리허설 날은 오디션 날까지만 고를 수 있어요.');

    const values = {
      fee: dto.fee,
      feeNote: clean(dto.feeNote) ?? '리허설 1회 + 오디션 당일',
      rehearsalDates: dates,
      message: clean(dto.message),
      playedBefore: !!dto.playedBefore,
    };
    const existing = await this.entryRepo.findOne({ where: { auditionId, userId } });
    if (existing) {
      Object.assign(existing, values);
      return this.entryRepo.save(existing);
    }
    return this.entryRepo.save(this.entryRepo.create({ auditionId, userId, ...values }));
  }

  async removeEntry(userId: string, auditionId: string) {
    await this.entryRepo.delete({ auditionId, userId });
    return { ok: true };
  }

  // ─── 공고에서 연 오디션 ─────────────────────────────────

  /** 외부 지원 링크 공고의 글쓴이가 "반주자 찾기 열기". 이미 열었으면 그것을 돌려줌 */
  async openFromPost(userId: string, postId: string, dto: OpenFromPostDto) {
    const post = await this.postRepo.findOne({ where: { id: postId } });
    if (!post) throw new NotFoundException('공고를 찾을 수 없습니다.');
    if (post.authorId !== userId) throw new ForbiddenException('공고를 올린 사람만 열 수 있어요.');
    if (!post.applyUrl) throw new BadRequestException('외부 지원 링크가 있는 공고만 열 수 있어요.');
    if (post.status !== PostStatus.ACTIVE) throw new BadRequestException('마감된 공고예요.');
    if (dto.auditionDate < todayKST()) throw new BadRequestException('오디션 날은 오늘이나 그 뒤로 골라 주세요.');

    const existing = await this.auditionRepo.findOne({ where: { postId } });
    if (existing) return existing;

    const saved = await this.auditionRepo.save(this.auditionRepo.create({
      org: dto.org.trim(),
      title: post.title.trim().slice(0, 80),
      region: clean(post.region)?.slice(0, 20) ?? null,
      venue: clean(post.venue)?.slice(0, 60) ?? null,
      auditionDate: dto.auditionDate,
      officialUrl: post.applyUrl,
      isPublic: true,
      postId,
      createdById: userId,
    }));
    await this.notifyIfPublished(saved);
    return saved;
  }

  /** 공고 상세 카드: 연결된 오디션 + 반주자 앞 몇 명 */
  async byPost(postId: string, viewerId: string | null = null) {
    const a = await this.auditionRepo.findOne({ where: { postId } });
    if (!a || !a.isPublic) return { audition: null };
    const open = isOpen(a);
    const entries = open
      ? (await this.entryRepo.find({ where: { auditionId: a.id }, relations: ['user'], order: { createdAt: 'ASC' } }))
          .filter((e) => e.user && !e.user.isBanned && !e.user.deletedAt)
      : [];
    return {
      audition: {
        id: a.id,
        org: a.org,
        auditionDate: a.auditionDate,
        isOpen: open,
        entryCount: entries.length,
        preview: entries.slice(0, 5).map((e) => ({ id: e.user.id, nickname: e.user.nickname, profileImage: e.user.profileImage })),
        /** 보는 사람이 이미 반주자로 등록했는지 */
        mine: !!viewerId && entries.some((e) => e.userId === viewerId),
      },
    };
  }

  // ─── 운영진 ─────────────────────────────────────────────

  async adminList() {
    const list = await this.auditionRepo.find({ order: { auditionDate: 'DESC' } });
    return this.withCounts(list);
  }

  async create(dto: CreateAuditionDto) {
    const saved = await this.auditionRepo.save(this.auditionRepo.create(this.normalize(dto)));
    await this.notifyIfPublished(saved);
    return saved;
  }

  async update(id: string, dto: UpdateAuditionDto) {
    const a = await this.auditionRepo.findOne({ where: { id } });
    if (!a) throw new NotFoundException('오디션을 찾을 수 없습니다.');
    Object.assign(a, this.normalize(dto));
    const saved = await this.auditionRepo.save(a);
    await this.notifyIfPublished(saved);
    return saved;
  }

  async remove(id: string) {
    await this.auditionRepo.delete({ id });
    return { ok: true };
  }

  private normalize(dto: Partial<CreateAuditionDto>) {
    const out: Partial<Audition> = {};
    if (dto.org !== undefined) out.org = dto.org.trim();
    if (dto.title !== undefined) out.title = dto.title.trim();
    if (dto.auditionDate !== undefined) out.auditionDate = dto.auditionDate;
    if (dto.isPublic !== undefined) out.isPublic = dto.isPublic;
    for (const k of ['region', 'venue', 'applyDeadline', 'parts', 'repertoire', 'officialUrl'] as const) {
      if (dto[k] !== undefined) (out as any)[k] = clean(dto[k]);
    }
    return out;
  }

  /** 처음 공개될 때 한 번, 키워드가 맞는 회원에게 알림 */
  private async notifyIfPublished(a: Audition) {
    if (!isOpen(a) || a.keywordNotified) return;
    await this.auditionRepo.update(a.id, { keywordNotified: true });
    a.keywordNotified = true;
    this.notifications
      .sendAuditionKeywordNotification(a.id, `${a.org} ${a.title}`, [a.region, a.parts, a.repertoire].filter(Boolean).join(' '))
      .catch(() => undefined);
  }
}
