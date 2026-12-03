import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, Unique } from 'typeorm';

/** 게시글 공감 — 한 사람이 한 글에 한 번 (다시 누르면 취소) */
@Entity('board_likes')
@Unique(['boardId', 'userId'])
export class BoardLike {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  boardId: string;

  @Column({ type: 'uuid' })
  userId: string;

  @CreateDateColumn()
  createdAt: Date;
}
