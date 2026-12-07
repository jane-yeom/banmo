import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Post, PayType, PostStatus, PostCategory } from './post.entity';
import { CreatePostDto, PostFilterDto, UpdatePostDto } from './post.dto';
import { TrustService, TrustEvent } from '../users/trust.service';
import { NotificationsService } from '../notifications/notifications.service';
import { FavoritesService } from '../favorites/favorites.service';
import { publicUser } from '../common/public-user';
import { kstEndOfDay, kstToday } from '../common/kst';

const THIRTY_DAYS = 30 * 86_400_000;

const MIN_HOURLY_PAY = 10320; // 2026년 최저시급 (매년 1월 갱신)

@Injectable()
export class PostsService {
  constructor(
    @InjectRepository(Post)
    private readonly postsRepository: Repository<Post>,
    private readonly trustService: TrustService,
    private readonly notificationsService: NotificationsService,
    private readonly favoritesService: FavoritesService,
  ) {}

  async create(userId: string, dto: CreatePostDto): Promise<Post> {
    if (!dto.payText) {
      this.validatePay(dto.payType, dto.payMin);
    }

    // 외부 지원 공고에 원문 접수 마감을 적으면 그날이 끝날 때, 아니면 30일 뒤 자동 마감
    const applyDeadline = dto.applyUrl ? dto.applyDeadline ?? null : null;
    if (applyDeadline && applyDeadline < kstToday()) {
      throw new BadRequestException('접수 마감은 오늘이나 그 뒤로 골라 주세요.');
    }
    const expiresAt = applyDeadline ? kstEndOfDay(applyDeadline) : new Date(Date.now() + THIRTY_DAYS);

    const post = this.postsRepository.create({
      ...dto,
      payType: dto.payText ? PayType.NEGOTIABLE : dto.payType,
      payMin: dto.payText ? 0 : dto.payMin,
      authorId: userId,
      instruments: dto.instruments ?? [],
      imageUrls: dto.imageUrls ?? [],
      applyDeadline,
      expiresAt,
    });

    const isPromo = [PostCategory.PROMO_CONCERT, PostCategory.PROMO_SPACE, PostCategory.PROMO_CONTEST].includes(dto.category as PostCategory);
    if (isPromo) {
      if (dto.date) {
        post.eventDate = dto.date;
        if (dto.category === PostCategory.PROMO_CONCERT) {
          try {
            const parsed = new Date(dto.date);
            if (!isNaN(parsed.getTime())) post.eventDateAt = parsed;
          } catch (e) {}
        }
      }
      if (dto.venue) post.venue = dto.venue;
    }

    const saved = await this.postsRepository.save(post);
    console.log('[Posts] 저장 완료:', saved.id);

    // 공고 작성 완료 → +2점
    await this.trustService.applyEvent(userId, TrustEvent.POST_CREATED).catch(() => {});

    // 키워드 알림 (비동기, 실패 무시)
    this.notificationsService
      .sendKeywordNotification(saved.id, saved.title, saved.content ?? '', userId)
      .catch(() => {});

    return saved;
  }

  async findAll(filter: PostFilterDto): Promise<{ items: Post[]; total: number }> {
    const { authorId, category, categories, instrument, region, payMin, payMax, page = 1, limit = 20, status, search } = filter;

    const qb = this.postsRepository
      .createQueryBuilder('post')
      .select([
        'post.id', 'post.title', 'post.category',
        'post.status', 'post.payText', 'post.payType', 'post.payMin',
        'post.region', 'post.instruments', 'post.viewCount', 'post.applyUrl', 'post.applyDeadline',
        'post.createdAt', 'post.imageUrls', 'post.expiresAt',
        'author.id', 'author.nickname', 'author.profileImage',
        'author.noteGrade', 'author.isVerified',
      ])
      .leftJoin('post.author', 'author');

    if (authorId) {
      if (status === 'ALL') {
        qb.where('post.authorId = :authorId', { authorId });
      } else if (status === 'CLOSED') {
        qb.where('post.authorId = :authorId AND post.status = :status', { authorId, status: PostStatus.CLOSED });
      } else {
        qb.where('post.authorId = :authorId AND post.status = :status', { authorId, status: PostStatus.ACTIVE });
      }
    } else {
      qb.where('post.status = :status', { status: PostStatus.ACTIVE });
    }

    if (categories) {
      const cats = categories.split(',').map((c) => c.trim()).filter(Boolean);
      if (cats.length > 0) {
        qb.andWhere('post.category IN (:...cats)', { cats });
      }
    } else if (category) {
      qb.andWhere('post.category = :category', { category });
    }
    if (region) qb.andWhere('post.region ILIKE :region', { region: `%${region}%` });
    if (instrument) qb.andWhere('post.instruments ILIKE :instrument', { instrument: `%${instrument}%` });
    if (payMin !== undefined) qb.andWhere('post.payMin >= :payMin', { payMin });
    if (payMax !== undefined) qb.andWhere('post.payMin <= :payMax', { payMax });
    if (search) qb.andWhere('(post.title LIKE :search OR post.content LIKE :search)', { search: `%${search}%` });

    // TODO: 프리미엄 정렬 - 유료 기능 활성화시 주석 해제
    // qb.orderBy('post.isPremium', 'DESC')
    //   .addOrderBy('post.createdAt', 'DESC')
    qb.orderBy('post.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    const [items, total] = await qb.getManyAndCount();
    return { items, total };
  }

  async findOne(id: string, userId?: string): Promise<Post> {
    const post = await this.postsRepository.findOne({
      where: { id },
      relations: ['author'],
    });
    if (!post) throw new NotFoundException('공고를 찾을 수 없습니다.');

    if (!userId || userId !== post.author.id) {
      await this.postsRepository.increment({ id }, 'viewCount', 1);
      post.viewCount += 1;
    }
    post.author = publicUser(post.author);
    return post;
  }

  async update(userId: string, id: string, dto: UpdatePostDto): Promise<Post> {
    const post = await this.postsRepository.findOne({ where: { id } });
    if (!post) throw new NotFoundException('공고를 찾을 수 없습니다.');
    if (post.authorId !== userId) throw new ForbiddenException('수정 권한이 없습니다.');

    const payType = dto.payType ?? post.payType;
    const payMin = dto.payMin ?? post.payMin;
    if (!dto.payText) {
      this.validatePay(payType, payMin);
    }

    const prevDeadline = post.applyDeadline ?? null;
    Object.assign(post, dto);
    // 외부 링크를 지우면 접수 마감도 지움
    if (!post.applyUrl) post.applyDeadline = null;
    const nextDeadline = post.applyDeadline ?? null;
    if (nextDeadline !== prevDeadline) {
      if (nextDeadline && nextDeadline < kstToday()) {
        throw new BadRequestException('접수 마감은 오늘이나 그 뒤로 골라 주세요.');
      }
      // 마감일을 정하면 그날 끝, 지우면 처음 올린 날부터 30일
      post.expiresAt = nextDeadline
        ? kstEndOfDay(nextDeadline)
        : new Date(new Date(post.createdAt ?? Date.now()).getTime() + THIRTY_DAYS);
    }
    if ((dto as any).date !== undefined) post.eventDate = (dto as any).date;
    if ((dto as any).venue !== undefined) post.venue = (dto as any).venue;
    post.isEdited = true;
    (post as any).editedAt = new Date();
    const saved = await this.postsRepository.save(post);

    // 찜한 유저들에게 알림 (비동기, 실패 무시)
    this.favoritesService
      .notifyFavoriteUsers(saved.id, saved.title, userId)
      .catch(() => {});

    return saved;
  }

  async completePost(postId: string, userId: string) {
    const post = await this.postsRepository.findOne({ where: { id: postId }, relations: ['author'] });
    if (!post) throw new NotFoundException('공고를 찾을 수 없습니다');
    if (post.author.id !== userId) throw new ForbiddenException('본인 공고만 처리할 수 있습니다');
    post.status = PostStatus.CLOSED;
    (post as any).isCompleted = true;
    post.closedAt = new Date();
    await this.postsRepository.save(post);
    await this.trustService.applyEvent(userId, TrustEvent.DEAL_ACCEPTED).catch(() => {});
    return { success: true, message: '거래완료 처리되었습니다' };
  }

  async closePost(postId: string, userId: string) {
    const post = await this.postsRepository.findOne({ where: { id: postId }, relations: ['author'] });
    if (!post) throw new NotFoundException('공고를 찾을 수 없습니다');
    if (post.author.id !== userId) throw new ForbiddenException('본인 공고만 마감할 수 있습니다');
    if (post.status === PostStatus.CLOSED) throw new BadRequestException('이미 마감된 공고입니다');
    post.status = PostStatus.CLOSED;
    post.closedAt = new Date();
    await this.postsRepository.save(post);
    return { success: true, message: '공고가 마감되었습니다' };
  }

  async reopenPost(postId: string, userId: string) {
    const post = await this.postsRepository.findOne({ where: { id: postId }, relations: ['author'] });
    if (!post) throw new NotFoundException('공고를 찾을 수 없습니다');
    if (post.author.id !== userId) throw new ForbiddenException('본인 공고만 재등록할 수 있습니다');
    // 자동 마감 시각이 이미 지났으면 다시 열어도 한 시간 안에 또 닫히므로
    if (post.expiresAt && new Date(post.expiresAt).getTime() <= Date.now()) {
      if (post.applyDeadline) {
        throw new BadRequestException('접수 마감이 지났어요. 공고 수정에서 접수 마감을 바꾼 뒤 다시 열어 주세요.');
      }
      post.expiresAt = new Date(Date.now() + THIRTY_DAYS);
    }
    post.status = PostStatus.ACTIVE;
    post.closedAt = null;
    await this.postsRepository.save(post);
    return { success: true, message: '공고가 재등록되었습니다' };
  }

  async delete(userId: string, id: string): Promise<void> {
    const post = await this.postsRepository.findOne({ where: { id } });
    if (!post) throw new NotFoundException('공고를 찾을 수 없습니다.');
    if (post.authorId !== userId) throw new ForbiddenException('삭제 권한이 없습니다.');
    await this.postsRepository.remove(post);
  }

  private validatePay(payType: PayType, payMin: number): void {
    if (payType === PayType.NEGOTIABLE) return;
    if (payMin <= 0) {
      throw new BadRequestException('협의가 아닌 경우 payMin은 0보다 커야 합니다.');
    }
    if (payType === PayType.HOURLY && payMin < MIN_HOURLY_PAY) {
      throw new BadRequestException(
        `시급은 최저시급(${MIN_HOURLY_PAY.toLocaleString()}원) 이상이어야 합니다.`,
      );
    }
  }
}
