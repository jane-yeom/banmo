import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Favorite } from '../favorites/favorite.entity';
import { Audition } from '../auditions/audition.entity';
import { AuditionEntry } from '../auditions/audition-entry.entity';
import { Notification } from '../notifications/notification.entity';
import { NotificationsModule } from '../notifications/notifications.module';
import { RemindersService } from './reminders.service';

@Module({
  imports: [TypeOrmModule.forFeature([Favorite, Audition, AuditionEntry, Notification]), NotificationsModule],
  providers: [RemindersService],
})
export class RemindersModule {}
