import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique, UpdateDateColumn } from 'typeorm';
import { User } from '../users/user.entity';
import { Audition } from './audition.entity';

/** 반주자의 "이 오디션 반주 가요" 등록 */
@Entity('audition_entries')
@Unique(['auditionId', 'userId'])
export class AuditionEntry {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Audition, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'auditionId' })
  audition: Audition;

  @Column()
  auditionId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: User;

  @Column()
  userId: string;

  /** 반주비 (원) */
  @Column({ type: 'int' })
  fee: number;

  /** 비용에 포함된 것 (예: 리허설 1회 + 오디션 당일) */
  @Column({ length: 40, default: '리허설 1회 + 오디션 당일' })
  feeNote: string;

  /** 리허설 가능한 날 (YYYY-MM-DD 목록) */
  @Column({ type: 'simple-array', default: '' })
  rehearsalDates: string[];

  @Column({ type: 'varchar', length: 100, nullable: true })
  message: string | null;

  /** 지난번에도 이 합창단 오디션에서 반주함 (본인 표시) */
  @Column({ default: false })
  playedBefore: boolean;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
