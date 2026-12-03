import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  UpdateDateColumn,
  AfterLoad,
} from 'typeorm';
import { User } from '../users/user.entity';

export enum BoardType {
  FREE = 'FREE',
  ANONYMOUS = 'ANONYMOUS',
  NOTICE = 'NOTICE',
}

/** 라운지(자유게시판) 주제방 */
export enum BoardTopic {
  ACCOMPANIST = 'ACCOMPANIST', // 반주자 라운지
  LESSON = 'LESSON',           // 레슨 이야기
  REVIEW = 'REVIEW',           // 연주 후기
  INFO = 'INFO',               // 정보 공유
  TALK = 'TALK',               // 잡담
}

@Entity('boards')
export class Board {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'enum', enum: BoardType })
  type: BoardType;

  @Column()
  title: string;

  @Column({ type: 'text' })
  content: string;

  @ManyToOne(() => User, { eager: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'authorId' })
  author: User;

  @Column()
  authorId: string;

  @Column({ default: false })
  isAnonymous: boolean;

  @Column({ type: 'int', default: 0 })
  viewCount: number;

  @Column({ type: 'int', default: 0 })
  commentCount: number;

  @Column({ name: 'tags', type: 'text', nullable: true })
  tags: string | string[];

  @AfterLoad()
  parseTags() {
    if (typeof this.tags === 'string') {
      this.tags = this.tags ? this.tags.split(',').map(t => t.trim()).filter(Boolean) : [];
    } else if (!this.tags) {
      this.tags = [];
    }
  }

  @Column({ name: 'like_count', default: 0 })
  likeCount: number;

  /** 라운지 주제방 (고민상담소 글은 없음) */
  @Column({ type: 'varchar', length: 20, nullable: true })
  topic: BoardTopic | null;

  /** 고민상담소: 글쓴이가 "도움됐어요"로 고른 답변 */
  @Column({ type: 'uuid', nullable: true })
  acceptedCommentId: string | null;

  /** 고민상담소: 도움된 답변을 골라 해결된 고민 */
  @Column({ default: false })
  isSolved: boolean;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
