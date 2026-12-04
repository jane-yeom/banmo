import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { Review } from './review.entity'
import { ReviewsService } from './reviews.service'
import { ReviewsController } from './reviews.controller'
import { UsersModule } from '../users/users.module'
import { Booking } from '../chat/booking.entity'
import { Application } from '../applications/application.entity'

@Module({
  imports: [TypeOrmModule.forFeature([Review, Booking, Application]), UsersModule],
  providers: [ReviewsService],
  controllers: [ReviewsController],
})
export class ReviewsModule {}
