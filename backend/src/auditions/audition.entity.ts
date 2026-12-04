import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

/** 합창단 오디션 — 운영진이 올림. 지원자는 여기서 반주자를 고름 */
@Entity('auditions')
export class Audition {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  /** 합창단 이름 */
  @Column({ length: 60 })
  org: string;

  @Column({ length: 80 })
  title: string;

  @Column({ type: 'varchar', length: 20, nullable: true })
  region: string | null;

  @Column({ type: 'varchar', length: 60, nullable: true })
  venue: string | null;

  /** 오디션 날 (YYYY-MM-DD) */
  @Column({ type: 'date' })
  auditionDate: string;

  /** 접수 마감 (YYYY-MM-DD) */
  @Column({ type: 'date', nullable: true })
  applyDeadline: string | null;

  /** 모집 파트 (예: 소프라노 · 알토) */
  @Column({ type: 'varchar', length: 80, nullable: true })
  parts: string | null;

  /** 지정곡 안내 */
  @Column({ type: 'text', nullable: true })
  repertoire: string | null;

  /** 합창단 공식 공고 주소 */
  @Column({ type: 'text', nullable: true })
  officialUrl: string | null;

  /** 공개해야 목록에 보임. 공개된 접수 중 오디션이 하나라도 있으면 공고 화면에 "오디션" 탭이 생김 */
  @Column({ default: false })
  isPublic: boolean;

  /** 키워드 알림을 한 번만 보내려고 기록 */
  @Column({ default: false })
  keywordNotified: boolean;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
