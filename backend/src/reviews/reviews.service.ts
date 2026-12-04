import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { IsNull, Repository } from 'typeorm'
import { IsBoolean, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator'
import { Review } from './review.entity'
import { UsersService } from '../users/users.service'
import { Booking, BookingStatus } from '../chat/booking.entity'
import { Application, ApplicationStatus } from '../applications/application.entity'
import { findProfanity } from '../common/word-filter'
import { publicUser } from '../common/public-user'

export class CreateReviewDto {
  @IsUUID()
  revieweeId: string

  @IsOptional()
  @IsUUID()
  postId?: string

  @IsInt()
  @Min(1)
  @Max(5)
  rating: number

  @IsOptional()
  @IsString()
  @MaxLength(300)
  content?: string

  @IsOptional()
  @IsBoolean()
  isPublic?: boolean
}

@Injectable()
export class ReviewsService {
  constructor(
    @InjectRepository(Review)
    private readonly reviewRepo: Repository<Review>,
    @InjectRepository(Booking)
    private readonly bookingRepo: Repository<Booking>,
    @InjectRepository(Application)
    private readonly appRepo: Repository<Application>,
    private readonly usersService: UsersService,
  ) {}

  /** 함께 일한 사이인지: 반주 약속을 마쳤거나, 공고 지원이 채택됐거나 */
  async haveWorkedTogether(a: string, b: string): Promise<boolean> {
    const booking = await this.bookingRepo
      .createQueryBuilder('b')
      .where('b.status = :done', { done: BookingStatus.COMPLETED })
      .andWhere(
        '((b.payerId = :a AND b.accompanistId = :b) OR (b.payerId = :b AND b.accompanistId = :a))',
        { a, b },
      )
      .getCount()
    if (booking > 0) return true

    const accepted = await this.appRepo
      .createQueryBuilder('app')
      .innerJoin('app.post', 'post')
      .where('app.status = :ok', { ok: ApplicationStatus.ACCEPTED })
      .andWhere(
        '((app.applicantId = :a AND post.authorId = :b) OR (app.applicantId = :b AND post.authorId = :a))',
        { a, b },
      )
      .getCount()
    return accepted > 0
  }

  async createReview(reviewerId: string, dto: CreateReviewDto): Promise<Review> {
    if (reviewerId === dto.revieweeId) {
      throw new BadRequestException('자기 자신에게 후기를 남길 수 없습니다')
    }
    const content = dto.content?.trim() || undefined
    if (content && findProfanity(content)) {
      throw new BadRequestException('후기에 쓸 수 없는 말이 들어 있어요. 고쳐서 다시 올려 주세요.')
    }
    if (!(await this.haveWorkedTogether(reviewerId, dto.revieweeId))) {
      throw new ForbiddenException('반주 약속을 마쳤거나 지원이 채택된 상대에게만 후기를 남길 수 있어요')
    }

    const existing = await this.reviewRepo.findOne({
      where: {
        reviewerId,
        revieweeId: dto.revieweeId,
        postId: dto.postId ? dto.postId : IsNull(),
      } as any,
    })
    if (existing) throw new BadRequestException('이미 후기를 작성했습니다')

    const review = this.reviewRepo.create({
      reviewerId,
      revieweeId: dto.revieweeId,
      postId: dto.postId ?? undefined,
      rating: dto.rating,
      content,
      isPublic: dto.isPublic ?? true,
    } as Partial<Review> as any)
    const saved = await this.reviewRepo.save(review) as unknown as Review

    // 평점 기반 신뢰점수 반영
    const delta = dto.rating >= 4 ? 3 : dto.rating >= 3 ? 1 : -1
    await this.usersService.addTrustScore(dto.revieweeId, delta, 'review')

    return saved
  }

  /** 내가 이 사람에게 이미 남긴 후기 (공고별) */
  async myReviewsTo(reviewerId: string, revieweeId: string): Promise<{ postId: string | null }[]> {
    const rows = await this.reviewRepo.find({ where: { reviewerId, revieweeId }, select: ['id', 'postId'] })
    return rows.map((r) => ({ postId: r.postId ?? null }))
  }

  async getUserReviews(userId: string): Promise<{ reviews: Review[]; avgRating: number; count: number }> {
    const reviews = await this.reviewRepo.find({
      where: { revieweeId: userId, isPublic: true },
      relations: ['reviewer'],
      order: { createdAt: 'DESC' },
    })
    for (const r of reviews) r.reviewer = publicUser(r.reviewer)
    const count = reviews.length
    const avgRating = count > 0 ? reviews.reduce((s, r) => s + r.rating, 0) / count : 0
    return { reviews, avgRating, count }
  }
}
