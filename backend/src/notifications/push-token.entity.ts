import { Entity, PrimaryGeneratedColumn, Column, Index, CreateDateColumn, UpdateDateColumn } from 'typeorm';

/**
 * 푸시 알림을 받을 기기 주소(FCM 토큰). 한 사람이 여러 기기(아이폰 앱, PC 브라우저…)를 쓸 수 있어 기기마다 한 줄.
 * 예전엔 알림 설정에 토큰을 하나만 저장해서, 다른 기기로 들어가면 아이폰 주소가 덮여 아이폰에 알림이 안 갔음.
 */
@Entity('push_tokens')
export class PushToken {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index()
  @Column({ type: 'uuid' })
  userId: string;

  @Index({ unique: true })
  @Column({ type: 'text' })
  token: string;

  @CreateDateColumn()
  createdAt: Date;

  /** 앱을 열 때마다 갱신 → 오래 안 쓴 기기 정리할 때 씀 */
  @UpdateDateColumn()
  updatedAt: Date;
}
