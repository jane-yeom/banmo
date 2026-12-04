import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
} from 'typeorm';
import { ChatRoom } from './chat-room.entity';
import { User } from '../users/user.entity';

@Entity('chat_messages')
export class ChatMessage {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => ChatRoom, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'roomId' })
  room: ChatRoom;

  @Column()
  roomId: string;

  @ManyToOne(() => User, { eager: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'senderId' })
  sender: User;

  @Column()
  senderId: string;

  @Column({ type: 'text' })
  content: string;

  @Column({ default: false })
  isRead: boolean;

  @Column({ nullable: true })
  imageUrl: string;

  /** TEXT 일반 · BOOKING 반주 약속 카드 · SYSTEM 가운데 안내 문구 */
  @Column({ length: 12, default: 'TEXT' })
  kind: string;

  /** kind가 BOOKING/SYSTEM일 때 관련 약속 */
  @Column({ nullable: true })
  bookingId: string;

  @CreateDateColumn()
  createdAt: Date;
}
