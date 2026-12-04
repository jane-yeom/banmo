import { Body, Controller, Get, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common'
import { AuthGuard } from '@nestjs/passport'
import { ReviewsService, CreateReviewDto } from './reviews.service'
import { CurrentUser } from '../auth/current-user.decorator'
import { User } from '../users/user.entity'

@Controller('reviews')
export class ReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @Post()
  @UseGuards(AuthGuard('jwt'))
  create(@CurrentUser() user: User, @Body() dto: CreateReviewDto) {
    return this.reviewsService.createReview(user.id, dto)
  }

  /** 내가 이 사람에게 남긴 후기 — 채팅의 "후기 남기기" 버튼을 "남겼어요"로 바꾸는 데 씀 */
  @Get('mine/:revieweeId')
  @UseGuards(AuthGuard('jwt'))
  mine(@CurrentUser() user: User, @Param('revieweeId', ParseUUIDPipe) revieweeId: string) {
    return this.reviewsService.myReviewsTo(user.id, revieweeId)
  }

  /** 이 사람에게 후기를 남길 수 있는지 — 함께 일했고, 아직 (공고 없이) 남긴 적 없을 때 */
  @Get('can/:revieweeId')
  @UseGuards(AuthGuard('jwt'))
  async can(@CurrentUser() user: User, @Param('revieweeId', ParseUUIDPipe) revieweeId: string) {
    if (user.id === revieweeId) return { canReview: false }
    return { canReview: await this.reviewsService.haveWorkedTogether(user.id, revieweeId) }
  }

  @Get('user/:userId')
  getUserReviews(@Param('userId') userId: string) {
    return this.reviewsService.getUserReviews(userId)
  }
}
