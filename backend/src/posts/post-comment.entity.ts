import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Post } from './post.entity';
import { User } from '../users/user.entity';

/**
 * 공고 공개 문의 — 다른 지원자도 볼 수 있게 공고 아래에 쌓이는 질문·답변.
 * (금액 조율·연락처 같은 1:1 이야기는 채팅으로)
 */
@Entity('post_comments')
@Index(['postId', 'createdAt'])
export class PostComment {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Post, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'postId' })
  post: Post;

  @Column({ type: 'uuid' })
  postId: string;

  @ManyToOne(() => User, { eager: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'authorId' })
  author: User;

  @Column({ type: 'uuid' })
  authorId: string;

  @Column({ type: 'text' })
  content: string;

  /** 답글이면 원 문의 id (한 단계만) */
  @Column({ type: 'uuid', nullable: true })
  parentId: string | null;

  /** 답글이 달린 문의를 지우면 내용만 지우고 자리는 남김 */
  @Column({ default: false })
  isDeleted: boolean;

  @CreateDateColumn()
  createdAt: Date;
}
