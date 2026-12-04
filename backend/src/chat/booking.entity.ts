import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';
import { ChatRoom } from './chat-room.entity';

/**
 * 반주 약속 상태
 * PENDING   보냄, 상대 확인 대기 (수정·취소 자유)
 * CONFIRMED 두 사람 모두 확정
 * REPLACED  수정된 새 약속으로 바뀜
 * CANCELED  취소됨
 * COMPLETED 두 사람 모두 "잘 마쳤어요"
 * DISPUTED  문제 접수됨 (노쇼·미지급·약속과 다름)
 */
export enum BookingStatus {
  PENDING = 'PENDING',
  CONFIRMED = 'CONFIRMED',
  REPLACED = 'REPLACED',
  CANCELED = 'CANCELED',
  COMPLETED = 'COMPLETED',
  DISPUTED = 'DISPUTED',
}

export enum BookingIssue {
  NO_SHOW = 'NO_SHOW',
  UNPAID = 'UNPAID',
  MISMATCH = 'MISMATCH',
}

/** 채팅 안에서 잡는 반주 약속. 반모는 돈을 다루지 않고 약속과 체크 기록만 남김 */
@Entity('chat_bookings')
export class Booking {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => ChatRoom, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'roomId' })
  room: ChatRoom;

  @Index()
  @Column()
  roomId: string;

  /** 약속을 보낸 사람 */
  @Column()
  proposerId: string;

  /** 반주비를 내는 사람 (구인자) */
  @Column()
  payerId: string;

  /** 반주하는 사람 */
  @Column()
  accompanistId: string;

  @Column({ length: 80 })
  title: string;

  @Column({ type: 'timestamptz' })
  scheduledAt: Date;

  @Column({ length: 60 })
  location: string;

  /** 리허설: '없음' · '1회' · '2회' · 직접 입력 */
  @Column({ length: 40, default: '없음' })
  rehearsal: string;

  @Column({ type: 'int' })
  pay: number;

  /** 예약금 비율(%) 0 · 10 · 20 · 30 */
  @Column({ type: 'int', default: 0 })
  depositRate: number;

  @Column({ type: 'int', default: 0 })
  depositAmount: number;

  @Column({ type: 'enum', enum: BookingStatus, default: BookingStatus.PENDING })
  status: BookingStatus;

  /** 수정 요청으로 대신하게 된 이전 약속 */
  @Column({ nullable: true })
  replacesId: string;

  @Column({ type: 'timestamptz', nullable: true })
  confirmedAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  depositSentAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  depositReceivedAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  payerDoneAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  accompanistDoneAt: Date | null;

  @Column({ nullable: true })
  canceledById: string;

  @Column({ type: 'timestamptz', nullable: true })
  canceledAt: Date | null;

  @Column({ type: 'enum', enum: BookingIssue, nullable: true })
  issueType: BookingIssue | null;

  @Column({ nullable: true })
  issueById: string;

  @Column({ type: 'text', nullable: true })
  issueNote: string | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
