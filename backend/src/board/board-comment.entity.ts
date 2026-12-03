import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
} from 'typeorm';
import { Board } from './board.entity';
import { User } from '../users/user.entity';

@Entity('board_comments')
export class BoardComment {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Board, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'boardId' })
  board: Board;

  @Column()
  boardId: string;

  @ManyToOne(() => User, { eager: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'authorId' })
  author: User;

  @Column()
  authorId: string;

  @Column({ type: 'text' })
  content: string;

  @Column({ default: false })
  isAnonymous: boolean;

  @Column({ default: 0 })
  likeCount: number;

  /** 답글이면 원 댓글 id (한 단계만: 답글의 답글도 원 댓글 아래에 붙음) */
  @Column({ type: 'uuid', nullable: true })
  parentId: string | null;

  /** 답글이 달린 댓글을 지우면 내용만 지우고 자리는 남김 */
  @Column({ default: false })
  isDeleted: boolean;

  @CreateDateColumn()
  createdAt: Date;
}
