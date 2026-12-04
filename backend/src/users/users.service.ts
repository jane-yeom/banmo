import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException, forwardRef } from '@nestjs/common';
import { IsArray, IsOptional, IsString } from 'class-validator';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User, LoginType, NoteGrade } from './user.entity';
import { Block } from './block.entity';
import { NotificationsService } from '../notifications/notifications.service';
import { NotificationType } from '../notifications/notification.entity';
import { generateUniqueNickname } from './nickname-generator';
import { checkNickname } from '../common/word-filter';

function calcGrade(score: number): NoteGrade {
  if (score >= 196) return NoteGrade.WHOLE;
  if (score >= 112) return NoteGrade.HALF;
  if (score >= 56)  return NoteGrade.QUARTER;
  if (score >= 21)  return NoteGrade.EIGHTH;
  return NoteGrade.SIXTEENTH;
}

const MAX_VIDEOS = 5;

export class UpdateProfileDto {
  @IsOptional()
  @IsString()
  nickname?: string;

  @IsOptional()
  @IsString()
  profileImage?: string;

  @IsOptional()
  @IsString()
  bio?: string;

  @IsOptional()
  @IsString()
  career?: string;

  @IsOptional()
  @IsString()
  attachmentUrl?: string;

  @IsOptional()
  @IsString()
  attachmentName?: string;

  @IsOptional()
  @IsString()
  region?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  instruments?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  videoUrls?: string[];

  @IsOptional()
  isBioPublic?: boolean;

  @IsOptional()
  isCareerPublic?: boolean;

  @IsOptional()
  isAttachmentPublic?: boolean;

  @IsOptional()
  isInstrumentsPublic?: boolean;

  @IsOptional()
  isRegionPublic?: boolean;

  @IsOptional()
  isProfilePublic?: boolean;
}

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
    @InjectRepository(Block)
    private readonly blockRepository: Repository<Block>,
    @Inject(forwardRef(() => NotificationsService))
    private readonly notificationsService: NotificationsService,
  ) {}

  async findByKakaoId(kakaoId: string): Promise<User | null> {
    return this.usersRepository.findOne({ where: { kakaoId } });
  }

  async findByEmail(email: string): Promise<User | null> {
    return this.usersRepository.findOne({ where: { email } });
  }

  async findByUsername(username: string): Promise<User | null> {
    return this.usersRepository.findOne({ where: { username } as any });
  }

  async createEmailUser(data: {
    username?: string;
    email: string;
    password: string;
    nickname: string;
    instruments?: string[];
  }): Promise<User> {
    const user = this.usersRepository.create({
      username: data.username ?? null,
      email: data.email,
      password: data.password,
      nickname: data.nickname,
      instruments: data.instruments ?? [],
      loginType: LoginType.EMAIL,
    } as unknown as User);
    return this.usersRepository.save(user);
  }

  /** 개발용 바로 로그인 화면에 보여 줄 계정 목록 (탈퇴·정지 제외, 오래된 순) */
  async findForDevLogin(limit = 12): Promise<User[]> {
    return this.usersRepository.find({
      where: { isBanned: false },
      order: { createdAt: 'ASC' },
      take: limit,
    });
  }

  async findById(id: string): Promise<User | null> {
    return this.usersRepository.findOne({ where: { id } });
  }

  async createKakaoUser(data: {
    kakaoId: string;
    nickname?: string;
    kakaoNickname?: string;
    kakaoEmail?: string;
    kakaoProfileImage?: string;
    email?: string;
    profileImage?: string;
    phone?: string | null;
  }): Promise<User> {
    const partial: Partial<User> = {
      kakaoId: data.kakaoId,
      nickname: data.nickname ?? undefined,
      kakaoNickname: data.kakaoNickname ?? undefined,
      kakaoEmail: data.kakaoEmail ?? undefined,
      kakaoProfileImage: data.kakaoProfileImage ?? undefined,
      email: data.email ?? undefined,
      profileImage: data.profileImage ?? undefined,
      phone: data.phone ?? undefined,
      loginType: LoginType.KAKAO,
    };
    const user = this.usersRepository.create(partial as User);
    return this.usersRepository.save(user);
  }

  async updateTrustScore(id: string, delta: number): Promise<User> {
    return this.addTrustScore(id, delta, 'manual');
  }

  async addTrustScore(userId: string, delta: number, reason: string): Promise<User> {
    const user = await this.usersRepository.findOneOrFail({ where: { id: userId } });
    const oldGrade = user.noteGrade;
    user.trustScore = Math.max(0, user.trustScore + delta);
    user.noteGrade = calcGrade(user.trustScore);
    const saved = await this.usersRepository.save(user);

    if (user.noteGrade !== oldGrade) {
      const gradeLabel: Record<NoteGrade, string> = {
        [NoteGrade.WHOLE]: '온음표',
        [NoteGrade.HALF]: '2분음표',
        [NoteGrade.QUARTER]: '4분음표',
        [NoteGrade.EIGHTH]: '8분음표',
        [NoteGrade.SIXTEENTH]: '16분음표',
      };
      this.notificationsService.create({
        recipientId: userId,
        type: NotificationType.GRADE_UP,
        title: '음표 등급이 올랐어요!',
        body: `${gradeLabel[user.noteGrade]} 등급 달성! (${reason})`,
        link: `/profile/${userId}`,
      }).catch(() => {});
    }

    return saved;
  }

  async agreeTerms(id: string): Promise<{ termsAgreedAt: Date }> {
    const user = await this.usersRepository.findOneOrFail({ where: { id } });
    if (!user.termsAgreedAt) {
      user.termsAgreedAt = new Date();
      await this.usersRepository.update(id, { termsAgreedAt: user.termsAgreedAt });
    }
    return { termsAgreedAt: user.termsAgreedAt };
  }

  async updateProfile(id: string, dto: UpdateProfileDto): Promise<User> {
    const user = await this.usersRepository.findOneOrFail({ where: { id } });

    console.log('[Users] 업데이트 전 videoUrls:', user.videoUrls);
    console.log('[Users] 업데이트 할 videoUrls:', dto.videoUrls);

    if (dto.nickname !== undefined) {
      const nickname = dto.nickname.trim();
      if (nickname !== user.nickname) {
        // 길이·욕설·운영진 사칭 단어 검사 (관리자는 운영진 단어 허용)
        const problem = checkNickname(nickname, { isAdmin: user.role === 'ADMIN' });
        if (problem) throw new BadRequestException(problem);
        const owner = await this.findByNickname(nickname);
        if (owner && owner.id !== user.id) {
          throw new ConflictException('이미 사용 중인 닉네임입니다.');
        }
      }
      user.nickname = nickname;
    }
    if (dto.profileImage !== undefined) user.profileImage = dto.profileImage;
    if (dto.bio !== undefined) user.bio = dto.bio;
    if (dto.career !== undefined) (user as any).career = dto.career;
    if (dto.attachmentUrl !== undefined) (user as any).attachmentUrl = dto.attachmentUrl;
    if (dto.attachmentName !== undefined) (user as any).attachmentName = dto.attachmentName;
    if (dto.region !== undefined) user.region = dto.region;
    if (dto.instruments !== undefined) user.instruments = dto.instruments;
    if (dto.videoUrls !== undefined) user.videoUrls = dto.videoUrls;
    if (dto.isBioPublic !== undefined) (user as any).isBioPublic = dto.isBioPublic;
    if (dto.isCareerPublic !== undefined) (user as any).isCareerPublic = dto.isCareerPublic;
    if (dto.isAttachmentPublic !== undefined) (user as any).isAttachmentPublic = dto.isAttachmentPublic;
    if (dto.isInstrumentsPublic !== undefined) (user as any).isInstrumentsPublic = dto.isInstrumentsPublic;
    if (dto.isRegionPublic !== undefined) (user as any).isRegionPublic = dto.isRegionPublic;
    if (dto.isProfilePublic !== undefined) (user as any).isProfilePublic = dto.isProfilePublic;

    const saved = await this.usersRepository.save(user);
    console.log('[Users] 저장 완료 videoUrls:', saved.videoUrls);
    return saved;
  }

  async updateProfileImage(id: string, imageUrl: string): Promise<User> {
    const user = await this.usersRepository.findOneOrFail({ where: { id } });
    user.profileImage = imageUrl;
    return this.usersRepository.save(user);
  }

  async addVideo(id: string, videoUrl: string): Promise<User> {
    const user = await this.usersRepository.findOneOrFail({ where: { id } });
    const current = (user.videoUrls ?? []).filter(Boolean);
    if (current.length >= MAX_VIDEOS) {
      throw new BadRequestException(`연주 영상은 최대 ${MAX_VIDEOS}개까지 등록할 수 있습니다.`);
    }
    user.videoUrls = [...current, videoUrl];
    return this.usersRepository.save(user);
  }

  async removeVideo(id: string, videoUrl: string): Promise<User> {
    const user = await this.usersRepository.findOneOrFail({ where: { id } });
    user.videoUrls = (user.videoUrls ?? []).filter((v) => v !== videoUrl);
    return this.usersRepository.save(user);
  }

  async getPublicProfiles(limit = 20): Promise<Record<string, any>[]> {
    const users = await this.usersRepository.find({
      where: { isProfilePublic: true, isBanned: false },
      order: { updatedAt: 'DESC' },
      take: limit,
    });
    return users.map((user) => ({
      id: user.id,
      nickname: user.nickname,
      profileImage: user.profileImage,
      bio: user.isBioPublic ? user.bio : null,
      career: user.isCareerPublic ? user.career : null,
      region: user.isRegionPublic ? user.region : null,
      instruments: user.isInstrumentsPublic ? user.instruments : [],
      videoUrls: user.videoUrls,
      attachmentUrl: user.isAttachmentPublic ? user.attachmentUrl : null,
      attachmentName: user.isAttachmentPublic ? user.attachmentName : null,
      noteGrade: user.noteGrade,
      trustScore: user.trustScore,
    }));
  }

  async getPublicProfile(id: string, viewerType: 'public' | 'owner' | 'recruiter' = 'public'): Promise<Partial<User>> {
    const user = await this.usersRepository.findOne({ where: { id } });
    if (!user) throw new NotFoundException('사용자를 찾을 수 없습니다.');
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { kakaoId, email, isBanned, password, sanitizeArrays, ...profile } = user as any;

    if (viewerType === 'owner' || viewerType === 'recruiter') {
      return profile;
    }

    // 일반 공개 조회: 비공개 필드 마스킹
    if (!profile.isBioPublic) profile.bio = null;
    if (!profile.isCareerPublic) { profile.career = null; }
    if (!profile.isAttachmentPublic) { profile.attachmentUrl = null; profile.attachmentName = null; }
    if (!profile.isInstrumentsPublic) profile.instruments = [];
    if (!profile.isRegionPublic) profile.region = null;

    return profile;
  }

  async getFullProfile(id: string): Promise<Partial<User>> {
    return this.getPublicProfile(id, 'recruiter');
  }

  async blockUser(blockerId: string, blockedId: string) {
    if (blockerId === blockedId) {
      throw new BadRequestException('자기 자신을 차단할 수 없습니다');
    }
    const existing = await this.blockRepository.findOne({
      where: { blocker: { id: blockerId }, blocked: { id: blockedId } },
    });
    if (existing) throw new BadRequestException('이미 차단된 유저입니다');
    const block = this.blockRepository.create({
      blocker: { id: blockerId } as User,
      blocked: { id: blockedId } as User,
    });
    await this.blockRepository.save(block);
    return { success: true, message: '차단되었습니다' };
  }

  async unblockUser(blockerId: string, blockedId: string) {
    await this.blockRepository.delete({
      blocker: { id: blockerId },
      blocked: { id: blockedId },
    });
    return { success: true, message: '차단이 해제되었습니다' };
  }

  async getBlockList(userId: string) {
    return this.blockRepository.find({
      where: { blocker: { id: userId } },
      relations: ['blocked'],
    });
  }

  async isBlocked(blockerId: string, blockedId: string): Promise<boolean> {
    const block = await this.blockRepository.findOne({
      where: { blocker: { id: blockerId }, blocked: { id: blockedId } },
    });
    return !!block;
  }

  async saveResetToken(userId: string, token: string, expires: Date) {
    await this.usersRepository.update(userId, {
      resetToken: token,
      resetTokenExpires: expires,
    } as any);
  }

  async findByNickname(nickname: string): Promise<User | null> {
    return this.usersRepository.findOne({ where: { nickname } });
  }

  /** 아직 아무도 쓰지 않는 "꾸밈말 + 음악가" 닉네임 (예: 하품하는베토벤) */
  async generateNickname(): Promise<string> {
    return generateUniqueNickname(async (n) => (await this.findByNickname(n)) !== null);
  }

  async findByEmailVerifyToken(token: string): Promise<User | null> {
    return this.usersRepository.findOne({ where: { emailVerifyToken: token } as any });
  }

  async verifyEmailUser(userId: string): Promise<void> {
    await this.usersRepository.update(userId, {
      isEmailVerified: true,
      emailVerifyToken: null,
      emailVerifyExpires: null,
    } as any);
  }

  async updateVerifyToken(userId: string, token: string, expires: Date): Promise<void> {
    await this.usersRepository.update(userId, {
      emailVerifyToken: token,
      emailVerifyExpires: expires,
    } as any);
  }

  async findByResetToken(token: string) {
    return this.usersRepository.findOne({ where: { resetToken: token } as any });
  }

  async updatePassword(userId: string, hashedPassword: string) {
    await this.usersRepository.update(userId, {
      password: hashedPassword,
      resetToken: null,
      resetTokenExpires: null,
    } as any);
  }

  async deleteAccount(userId: string) {
    const user = await this.findById(userId);
    if (!user) throw new NotFoundException('유저를 찾을 수 없습니다');

    const u = user as any;
    u.deletedAt = new Date();
    u.nickname = '탈퇴한 회원';
    u.email = null;
    u.kakaoId = `deleted_${userId}`;
    u.profileImage = null;
    u.bio = null;
    u.isBanned = true;

    await this.usersRepository.save(user);
    console.log('[User] 회원 탈퇴:', userId);
    return { success: true, message: '탈퇴가 완료되었습니다' };
  }
}
