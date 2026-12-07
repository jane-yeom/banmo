import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Audition } from './audition.entity';
import { AuditionEntry } from './audition-entry.entity';
import { AuditionsService } from './auditions.service';
import { AdminAuditionsController, AuditionsController } from './auditions.controller';
import { Review } from '../reviews/review.entity';
import { Booking } from '../chat/booking.entity';
import { Post } from '../posts/post.entity';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [TypeOrmModule.forFeature([Audition, AuditionEntry, Review, Booking, Post]), NotificationsModule],
  providers: [AuditionsService],
  controllers: [AuditionsController, AdminAuditionsController],
})
export class AuditionsModule {}
