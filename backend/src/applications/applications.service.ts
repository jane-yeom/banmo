import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Application, ApplicationStatus } from './application.entity';
import { Post } from '../posts/post.entity';
import { ChatService } from '../chat/chat.service';
import { TrustService, TrustEvent } from '../users/trust.service';
import { NotificationsService } from '../notifications/notifications.service';
import { publicUser } from '../common/public-user';

/** 공고 작성자에게 보내는 지원자 정보에서 연락처 등 개인정보 제거 */
const stripApplicants = (apps: Application[]) =>
  apps.map((a) => Object.assign(a, { applicant: publicUser(a.applicant) }));

@Injectable()
export class ApplicationsService {
  constructor(
    @InjectRepository(Application)
    private readonly appRepo: Repository<Application>,
    @InjectRepository(Post)
    private readonly postRepo: Repository<Post>,
    private readonly chatService: ChatService,
    private readonly trustService: TrustService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async apply(
    applicantId: string,
    postId: string,
    message?: string,
  ): Promise<Application> {
    const post = await this.postRepo.findOne({ where: { id: postId } });
    if (!post) throw new NotFoundException('공고를 찾을 수 없습니다.');
    if (post.authorId === applicantId) {
      throw new BadRequestException('본인 공고에는 지원할 수 없습니다.');
    }
    if (post.status !== 'ACTIVE') {
      throw new BadRequestException('모집 중인 공고에만 지원할 수 있습니다.');
    }

    const existing = await this.appRepo.findOne({ where: { postId, applicantId } });
    if (existing) throw new ConflictException('이미 지원한 공고입니다.');

    const application = await this.appRepo.save(
      this.appRepo.create({ postId, applicantId, message }),
    );

    // 공고 작성자와 채팅방 자동 생성
    try {
      await this.chatService.createRoom(applicantId, post.authorId, postId);
    } catch {
      // 채팅방 생성 실패는 지원 자체를 막지 않음
    }

    // 지원 알림
    this.notificationsService
      .sendApplicationNotification(applicantId, post.authorId, postId, post.title)
      .catch(() => {});

    return application;
  }

  async getPostApplications(postId: string, requesterId: string): Promise<Application[]> {
    const post = await this.postRepo.findOne({ where: { id: postId } });
    if (!post) throw new NotFoundException('공고를 찾을 수 없습니다.');
    if (post.authorId !== requesterId) throw new ForbiddenException('해당 공고의 작성자만 조회할 수 있습니다.');

    return this.appRepo
      .createQueryBuilder('app')
      .innerJoinAndSelect('app.applicant', 'applicant')
      .where('app.postId = :postId', { postId })
      .orderBy('app.createdAt', 'DESC')
      .getMany()
      .then(stripApplicants);
  }

  async getMyApplications(applicantId: string): Promise<Application[]> {
    return this.appRepo.find({
      where: { applicantId },
      relations: ['post', 'post.author'],
      order: { createdAt: 'DESC' },
    });
  }

  async getReceivedApplications(authorId: string): Promise<Application[]> {
    return this.appRepo
      .createQueryBuilder('app')
      .innerJoinAndSelect('app.post', 'post')
      .innerJoinAndSelect('app.applicant', 'applicant')
      .where('post.authorId = :authorId', { authorId })
      .orderBy('app.createdAt', 'DESC')
      .getMany()
      .then(stripApplicants);
  }

  async updateStatus(
    userId: string,
    appId: string,
    status: ApplicationStatus,
  ): Promise<Application> {
    const app = await this.appRepo.findOne({
      where: { id: appId },
      relations: ['post'],
    });
    if (!app) throw new NotFoundException('지원 정보를 찾을 수 없습니다.');
    if (app.post.authorId !== userId) throw new ForbiddenException('권한이 없습니다.');

    // 같은 상태로 다시 누르면 아무 일도 없게 (알림·점수 중복 방지)
    if (app.status === status) return app;

    const firstAccept = status === ApplicationStatus.ACCEPTED && !app.acceptedAt;
    app.status = status;
    if (firstAccept) app.acceptedAt = new Date();
    const saved = await this.appRepo.save(app);

    // 처음 채택할 때만 → 지원자 +5점, 공고 작성자 +5점 (채택↔거절 반복으로 점수 올리기 방지)
    if (firstAccept) {
      await Promise.all([
        this.trustService.applyEvent(app.applicantId, TrustEvent.DEAL_ACCEPTED).catch(() => {}),
        this.trustService.applyEvent(userId, TrustEvent.DEAL_ACCEPTED).catch(() => {}),
      ]);
    }

    // 지원 결과 알림
    this.notificationsService
      .sendApplicationStatusNotification(
        app.applicantId,
        status as 'ACCEPTED' | 'REJECTED',
        app.post.title,
      )
      .catch(() => {});

    return saved;
  }
}
