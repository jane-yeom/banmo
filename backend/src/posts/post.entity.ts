import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  CreateDateColumn,
  UpdateDateColumn,
  JoinColumn,
  AfterLoad,
} from 'typeorm';
import { User } from '../users/user.entity';

export enum PostCategory {
  // ── 공고: 구해요 ──
  JOB_OFFER = 'JOB_OFFER',             // 반주자
  CONDUCTOR_OFFER = 'CONDUCTOR_OFFER', // 지휘자
  SOLOIST_OFFER = 'SOLOIST_OFFER',     // 솔리스트·성가대원
  PERFORMANCE = 'PERFORMANCE',         // 객원 연주자 (예전 이름: 공연 도우미)
  LESSON_OFFER = 'LESSON_OFFER',       // 레슨 선생님
  ACADEMY_OFFER = 'ACADEMY_OFFER',     // 학원 강사
  AFTERSCHOOL = 'AFTERSCHOOL',         // 방과후·늘봄 강사
  // ── 공고: 할게요 ──
  JOB_SEEK = 'JOB_SEEK',               // 반주
  CONDUCTOR_SEEK = 'CONDUCTOR_SEEK',   // 지휘
  SOLOIST_SEEK = 'SOLOIST_SEEK',       // 솔리스트
  PLAYER_SEEK = 'PLAYER_SEEK',         // 객원 연주
  LESSON_SEEK = 'LESSON_SEEK',         // 레슨
  ACADEMY_SEEK = 'ACADEMY_SEEK',       // 학원 강사
  SEEK_ETC = 'SEEK_ETC',               // 기타 (할게요)
  ETC = 'ETC',                         // 기타 (구해요)
  PROMO_CONCERT = 'PROMO_CONCERT',
  PROMO_SPACE = 'PROMO_SPACE',
  PROMO_CONTEST = 'PROMO_CONTEST',
  TRADE_LESSON = 'TRADE_LESSON',
  TRADE_SPACE = 'TRADE_SPACE',
  TRADE_TICKET = 'TRADE_TICKET',
  TRADE_INSTRUMENT = 'TRADE_INSTRUMENT',
}

export enum PayType {
  HOURLY = 'HOURLY',
  PER_SESSION = 'PER_SESSION',
  MONTHLY = 'MONTHLY',
  NEGOTIABLE = 'NEGOTIABLE',
}

export enum PostStatus {
  ACTIVE = 'ACTIVE',
  CLOSED = 'CLOSED',
  HIDDEN = 'HIDDEN',
}

@Entity('posts')
export class Post {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  title: string;

  @Column({ type: 'text' })
  content: string;

  @Column({ type: 'enum', enum: PostCategory })
  category: PostCategory;

  @Column({ type: 'simple-array', nullable: true, default: '' })
  instruments: string[];

  @Column({ nullable: true })
  region: string;

  @Column({ nullable: true })
  payText: string;

  @Column({ type: 'enum', enum: PayType })
  payType: PayType;

  @Column({ type: 'int' })
  payMin: number;

  @Column({ type: 'int', nullable: true })
  payMax: number;

  @Column({ default: false })
  isPremium: boolean;

  @Column({ type: 'timestamptz', nullable: true })
  premiumExpiresAt: Date;

  @Column({ type: 'int', default: 0 })
  viewCount: number;

  @Column({ type: 'enum', enum: PostStatus, default: PostStatus.ACTIVE })
  status: PostStatus;

  @ManyToOne(() => User, { eager: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'authorId' })
  author: User;

  @Column()
  authorId: string;

  @Column({ type: 'simple-array', nullable: true, default: '' })
  imageUrls: string[];

  @Column({ type: 'timestamptz', nullable: true })
  closedAt: Date | null;

  @Column({ default: false })
  isCompleted: boolean;

  @Column({ default: false })
  isEdited: boolean;

  @Column({ type: 'timestamptz', nullable: true })
  editedAt: Date;

  @Column({ nullable: true })
  eventDate: string;

  @Column({ nullable: true })
  venue: string;

  /** 외부 지원 링크 (원문·합창단 홈페이지). 있으면 반모 안 지원·채팅 대신 여기로 */
  @Column({ type: 'varchar', length: 500, nullable: true })
  applyUrl: string | null;

  /** 외부 지원 공고의 원문 접수 마감 (YYYY-MM-DD). 있으면 그날이 끝날 때 자동 마감 */
  @Column({ type: 'date', nullable: true })
  applyDeadline: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  eventDateAt: Date;

  @Column({ type: 'timestamptz', nullable: true })
  expiresAt: Date;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @AfterLoad()
  sanitizeArrays() {
    this.instruments = (this.instruments ?? []).filter(Boolean);
    this.imageUrls = (this.imageUrls ?? []).filter(Boolean);
  }
}
