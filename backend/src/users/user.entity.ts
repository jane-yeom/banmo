import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  AfterLoad,
} from 'typeorm';
import { Exclude } from 'class-transformer';

export enum NoteGrade {
  SIXTEENTH = 'SIXTEENTH',   // 16분음표 (신규/0점)
  EIGHTH = 'EIGHTH',         // 8분음표 (10점 이상)
  QUARTER = 'QUARTER',       // 4분음표 (30점 이상)
  HALF = 'HALF',             // 2분음표 (60점 이상)
  WHOLE = 'WHOLE',           // 온음표 (100점 이상)
}

export enum UserRole {
  USER = 'USER',
  ADMIN = 'ADMIN',
}

export enum LoginType {
  KAKAO = 'kakao',
  EMAIL = 'email',
}

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true, nullable: true })
  username: string;

  @Column({ unique: true, nullable: true })
  kakaoId: string;

  // 카카오 원본 정보 (절대 수정 불가 - 악플러 추적용)
  @Column({ nullable: true })
  kakaoNickname: string;

  @Column({ nullable: true })
  kakaoEmail: string;

  @Column({ nullable: true, type: 'text' })
  kakaoProfileImage: string;

  @Exclude()
  @Column({ nullable: true })
  password: string;

  @Column({ nullable: true })
  nickname: string;

  // 사용자가 설정한 반모 표시 닉네임 (프로필 편집용)
  @Column({ nullable: true })
  displayNickname: string;

  @Column({ nullable: true, unique: true })
  email: string;

  @Column({ nullable: true, default: null })
  phone: string;

  @Column({ nullable: true })
  profileImage: string;

  @Column({ nullable: true, type: 'text' })
  bio: string;

  @Column({ nullable: true, type: 'text' })
  career: string;

  @Column({ nullable: true })
  attachmentUrl: string;

  @Column({ nullable: true })
  attachmentName: string;

  @Column({ default: true })
  isBioPublic: boolean;

  @Column({ default: false })
  isCareerPublic: boolean;

  @Column({ default: false })
  isAttachmentPublic: boolean;

  @Column({ default: true })
  isInstrumentsPublic: boolean;

  @Column({ default: true })
  isRegionPublic: boolean;

  @Column({ default: false })
  isProfilePublic: boolean;

  @Column({ nullable: true })
  region: string;

  @Column({ type: 'simple-array', nullable: true, default: '' })
  instruments: string[];

  @Column({ type: 'text', nullable: true, transformer: {
    to: (value: string[]) => value ? JSON.stringify(value) : null,
    from: (value: string) => {
      if (!value) return []
      try { return JSON.parse(value) } catch { return [] }
    }
  }})
  videoUrls: string[];

  @Column({
    type: 'enum',
    enum: NoteGrade,
    default: NoteGrade.SIXTEENTH,
  })
  noteGrade: NoteGrade;

  @Column({ type: 'float', default: 0 })
  trustScore: number;

  @Column({
    type: 'enum',
    enum: UserRole,
    default: UserRole.USER,
  })
  role: UserRole;

  @Column({
    type: 'enum',
    enum: LoginType,
    default: LoginType.EMAIL,
  })
  loginType: LoginType;

  @Column({ default: false })
  isBanned: boolean;

  @Column({ default: false })
  isVerified: boolean;

  @Column({ nullable: true })
  verificationDoc: string;

  @Column({ nullable: true, type: 'text' })
  verificationNote: string;

  @Column({ nullable: true, type: 'text' })
  banReason: string;

  @Exclude()
  @Column({ nullable: true })
  resetToken: string;

  @Exclude()
  @Column({ nullable: true, type: 'timestamptz' })
  resetTokenExpires: Date;

  @Exclude()
  @Column({ nullable: true })
  emailVerifyToken: string;

  @Column({ default: false })
  isEmailVerified: boolean;

  @Exclude()
  @Column({ nullable: true, type: 'timestamptz' })
  emailVerifyExpires: Date;

  @Column({ nullable: true, type: 'timestamptz' })
  deletedAt: Date;

  /** 이용약관·개인정보처리방침에 동의한 시각 (가입 환영 화면) */
  @Column({ type: 'timestamptz', nullable: true })
  termsAgreedAt: Date | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @AfterLoad()
  sanitizeArrays() {
    this.instruments = (this.instruments ?? []).filter(Boolean);
    this.videoUrls = (this.videoUrls ?? []).filter(Boolean);
  }
}
