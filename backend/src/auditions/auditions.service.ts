import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, MoreThanOrEqual, Repository } from 'typeorm';
import { Audition } from './audition.entity';
import { AuditionEntry } from './audition-entry.entity';
import { CreateAuditionDto, SaveEntryDto, UpdateAuditionDto } from './auditions.dto';
import { Review } from '../reviews/review.entity';
import { Booking, BookingStatus } from '../chat/booking.entity';
import { publicUser } from '../common/public-user';
import { NotificationsService } from '../notifications/notifications.service';

/** 한국 날짜 기준 오늘 (YYYY-MM-DD) */
export const todayKST = (now = new Date()) =>
  new Date(now.getTime() + 9 * 3600_000).toISOString().slice(0, 10);

/** 공개됐고 오디션 날이 지나지 않았으면 접수 중 */
export const isOpen = (a: Pick<Audition, 'isPublic' | 'auditionDate'>, today = todayKST()) =>
  a.isPublic && a.auditionDate >= today;

const clean = (v?: string | null) => (v ?? '').trim() || null;

@Injectable()
export class AuditionsService {
  constructor(
    @InjectRepository(Audition) private readonly auditionRepo: Repository<Audition>,
    @InjectRepository(AuditionEntry) private readonly entryRepo: Repository<AuditionEntry>,
    @InjectRepository(Review) private readonly reviewRepo: Repository<Review>,
    @InjectRepository(Booking) private readonly bookingRepo: Repository<Booking>,
    private readonly notifications: NotificationsService,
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

  /** 공고 화면 "오디션" 탭: 접수 중인 공개 오디션. 비어 있으면 탭을 숨김 */
  async listOpen() {
    const list = await this.auditionRepo.find({
      where: { isPublic: true, auditionDate: MoreThanOrEqual(todayKST()) },
    });
    // 접수 마감이 가까운 순 (마감 없으면 오디션 날 기준)
    list.sort((a, b) => (a.applyDeadline ?? a.auditionDate).localeCompare(b.applyDeadline ?? b.auditionDate));
    return this.withCounts(list);
  }

  /** 오디션 상세 + 반주자 목록. 끝난 오디션은 등록을 내림 */
  async detail(id: string, viewer?: { id: string; role?: string } | null) {
    const a = await this.auditionRepo.findOne({ where: { id } });
    const admin = viewer?.role === 'ADMIN';
    if (!a || (!a.isPublic && !admin)) throw new NotFoundException('오디션을 찾을 수 없습니다.');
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
        user: publicUser(e.user),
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
