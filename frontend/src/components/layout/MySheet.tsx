'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useEffect, useState, type ReactNode } from 'react';
import {
  Bell, Bookmark, CheckCheck, ChevronRight, Download, FileText, HelpCircle,
} from 'lucide-react';
import apiClient from '@/lib/axios';
import { kakaoLogin } from '@/lib/kakao';
import { useAuthStore } from '@/store/auth.store';
import { StaffBadge, GradeText } from '@/components/common/GradeStaff';

interface Props {
  open: boolean;
  onClose: () => void;
  onInstall: () => void;
  onLogout: () => void;
}

/**
 * 헤더의 등급 배지(로그인 전에는 "로그인")를 누르면 열리는 "내 정보" 시트.
 * 모바일은 아래에서 올라오는 시트, PC는 배지 아래에 뜨는 카드.
 * 하단바·헤더에 이미 있는 메뉴(공고·커뮤니티·채팅·검색)는 넣지 않음.
 */
export default function MySheet({ open, onClose, onInstall, onLogout }: Props) {
  const { user, isLoggedIn } = useAuthStore();
  const enabled = open && isLoggedIn && !!user;

  // 숫자 요약: 열 때만 불러옴
  const { data: postTotal } = useQuery({
    queryKey: ['mySheet', 'posts', user?.id],
    queryFn: () =>
      apiClient
        .get<{ items: unknown[]; total: number }>(`/posts?authorId=${user!.id}&limit=1&status=ALL`)
        .then((r) => r.data.total),
    enabled,
    staleTime: 60_000,
  });
  const { data: activeApplications } = useQuery({
    queryKey: ['mySheet', 'applications', user?.id],
    queryFn: () =>
      apiClient
        .get<{ status: string }[]>('/applications/my')
        .then((r) => r.data.filter((a) => a.status === 'PENDING' || a.status === 'ACCEPTED').length),
    enabled,
    staleTime: 60_000,
  });
  const { data: reviewCount } = useQuery({
    queryKey: ['mySheet', 'reviews', user?.id],
    queryFn: () =>
      apiClient.get<{ count: number }>(`/reviews/user/${user!.id}`).then((r) => r.data.count),
    enabled,
    staleTime: 60_000,
  });

  const num = (v: number | undefined) => (v === undefined ? '–' : v);

  // 한 번도 안 열었으면 그리지 않음 (페이지를 열 때 시트가 잠깐 비치는 것 방지)
  const [everOpened, setEverOpened] = useState(false);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (!open) { setShown(false); return; }
    setEverOpened(true);
    // 그린 다음 프레임에 열어야 아래에서 올라오는 움직임이 보임
    let id2 = 0;
    const id1 = requestAnimationFrame(() => { id2 = requestAnimationFrame(() => setShown(true)); });
    return () => { cancelAnimationFrame(id1); cancelAnimationFrame(id2); };
  }, [open]);
  if (!everOpened) return null;

  return (
    <>
      <div
        className={`mysheet-dim${shown ? ' open' : ''}`}
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className={`mysheet${shown ? ' open' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={isLoggedIn ? '내 정보' : '로그인'}
        aria-hidden={!shown}
      >
        <div className="mysheet-grab" />

        {isLoggedIn && user ? (
          <>
            {/* 프로필 카드: 누르면 내 정보 전체 화면 */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '2px 2px 16px' }}>
              <Link href="/mypage" onClick={onClose} style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1, minWidth: 0, color: 'inherit', textDecoration: 'none' }}>
                <StaffBadge grade={user.noteGrade} score={user.trustScore} size={52} />
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 17, fontWeight: 700, color: '#171719', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {user.nickname ?? '내 정보'}
                  </div>
                  <GradeText grade={user.noteGrade} score={user.trustScore} style={{ fontSize: 12 }} />
                </div>
              </Link>
              <Link href="/profile/edit" onClick={onClose} style={{
                flexShrink: 0, fontSize: 12, fontWeight: 600, color: '#37383C',
                border: '1px solid #E1E2E4', borderRadius: 16, padding: '6px 11px', textDecoration: 'none',
              }}>
                프로필 편집
              </Link>
            </div>

            {/* 숫자 요약 */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', background: '#F7F7F8', borderRadius: 14, padding: '12px 0' }}>
              <Stat href="/mypage?tab=posts" value={num(postTotal)} label="내 공고" onClick={onClose} />
              <Stat href="/mypage?tab=applied" value={num(activeApplications)} label="진행 중 지원" onClick={onClose} divider />
              <Stat href={`/profile/${user.id}`} value={num(reviewCount)} label="받은 후기" onClick={onClose} divider />
            </div>

            <Group title="내 활동">
              <Item href="/mypage?tab=posts" icon={<FileText size={21} strokeWidth={1.8} />} label="내가 쓴 공고" onClick={onClose} />
              <Item
                href="/mypage?tab=applied"
                icon={<CheckCheck size={21} strokeWidth={1.8} />}
                label="지원·매칭 현황"
                count={activeApplications}
                onClick={onClose}
              />
              <Item href="/favorites" icon={<Bookmark size={21} strokeWidth={1.8} />} label="즐겨찾기" onClick={onClose} />
            </Group>

            <Group title="설정">
              <Item href="/notifications/settings" icon={<Bell size={21} strokeWidth={1.8} />} label="알림 설정" onClick={onClose} />
              <Item icon={<Download size={21} strokeWidth={1.8} />} label="앱 설치" onClick={() => { onClose(); onInstall(); }} />
              <Item href="/support" icon={<HelpCircle size={21} strokeWidth={1.8} />} label="고객센터" onClick={onClose} />
              <button type="button" onClick={onLogout} style={{
                display: 'block', width: '100%', textAlign: 'left', padding: '12px 2px 2px',
                fontSize: 14, color: '#70737C', background: 'none', border: 'none', cursor: 'pointer',
              }}>
                로그아웃
              </button>
            </Group>
          </>
        ) : (
          <>
            <div style={{ textAlign: 'center', padding: '6px 6px 4px' }}>
              <div style={{ display: 'flex', justifyContent: 'center' }}>
                <StaffBadge grade={null} score={null} size={52} />
              </div>
              <div style={{ fontSize: 18, fontWeight: 700, color: '#171719', marginTop: 12 }}>반모에 오신 걸 환영해요</div>
              <p style={{ fontSize: 13, color: '#70737C', marginTop: 6, lineHeight: 1.6 }}>
                로그인하면 공고에 지원하고, 글을 쓰고,<br />음표 등급을 쌓을 수 있어요.
              </p>
            </div>
            <button type="button" onClick={() => kakaoLogin()} style={{
              width: '100%', height: 52, borderRadius: 14, marginTop: 20,
              background: '#FEE500', color: '#191600', border: 'none',
              fontSize: 16, fontWeight: 700, cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
            }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="https://developers.kakao.com/assets/img/about/logos/kakaolink/kakaolink_btn_small.png" alt="" width={20} height={20} />
              카카오로 시작하기
            </button>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 18, marginTop: 18, fontSize: 13 }}>
              <button type="button" onClick={() => { onClose(); onInstall(); }} style={{ color: '#70737C', background: 'none', border: 'none', cursor: 'pointer', fontSize: 13 }}>
                앱 설치
              </button>
              <span style={{ color: '#D7D8DB' }}>·</span>
              <Link href="/support" onClick={onClose} style={{ color: '#70737C', textDecoration: 'none' }}>고객센터</Link>
            </div>
          </>
        )}
      </div>

      <style jsx global>{`
        .mysheet-dim {
          position: fixed; inset: 0; z-index: 100;
          background: rgba(23, 23, 25, 0.32);
          opacity: 0; pointer-events: none; transition: opacity .2s ease;
        }
        .mysheet-dim.open { opacity: 1; pointer-events: auto; }
        .mysheet {
          position: fixed; z-index: 101; background: #fff;
          left: 0; right: 0; bottom: 0;
          max-height: calc(100dvh - 40px); overflow-y: auto;
          border-radius: 26px 26px 0 0;
          padding: 10px 18px calc(env(safe-area-inset-bottom) + 22px);
          box-shadow: 0 -8px 30px rgba(0, 0, 0, 0.12);
          transform: translateY(100%); visibility: hidden;
          transition: transform .28s cubic-bezier(.2, .8, .2, 1), visibility 0s linear .28s;
        }
        .mysheet.open { transform: translateY(0); visibility: visible; transition: transform .28s cubic-bezier(.2, .8, .2, 1); }
        .mysheet-grab { width: 38px; height: 5px; border-radius: 3px; background: #D7D8DB; margin: 0 auto 14px; }
        @media (min-width: 768px) {
          .mysheet-dim { background: transparent; }
          .mysheet {
            left: auto; bottom: auto; top: 68px;
            right: max(16px, calc((100vw - 1200px) / 2 + 12px));
            width: 360px; border-radius: 20px;
            padding: 18px 18px 16px;
            box-shadow: 0 16px 40px rgba(0, 0, 0, 0.14), 0 0 0 1px rgba(0, 0, 0, 0.04);
            transform: translateY(-8px); opacity: 0;
            transition: transform .18s ease, opacity .18s ease, visibility 0s linear .18s;
          }
          .mysheet.open { transform: translateY(0); opacity: 1; transition: transform .18s ease, opacity .18s ease; }
          .mysheet-grab { display: none; }
        }
      `}</style>
    </>
  );
}

function Stat({ href, value, label, onClick, divider }: { href: string; value: number | string; label: string; onClick: () => void; divider?: boolean }) {
  return (
    <Link href={href} onClick={onClick} style={{
      textAlign: 'center', textDecoration: 'none', fontSize: 11, color: '#70737C',
      borderLeft: divider ? '1px solid #E8E9EB' : 'none',
    }}>
      <b style={{ display: 'block', fontSize: 16, color: '#171719', marginBottom: 1 }}>{value}</b>
      {label}
    </Link>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <div style={{ fontSize: 12, fontWeight: 700, color: '#989BA2', margin: '18px 2px 2px' }}>{title}</div>
      {children}
    </div>
  );
}

function Item({ href, icon, label, count, onClick }: { href?: string; icon: ReactNode; label: string; count?: number; onClick: () => void }) {
  const inner = (
    <>
      <span style={{ color: '#37383C', display: 'flex' }}>{icon}</span>
      <span style={{ flex: 1 }}>{label}</span>
      {count ? (
        <span style={{ fontSize: 12, fontWeight: 700, color: '#fff', background: '#37383C', borderRadius: 9, padding: '0 7px', lineHeight: '18px' }}>{count}</span>
      ) : (
        <ChevronRight size={16} strokeWidth={2} color="#C2C4C8" />
      )}
    </>
  );
  const style = {
    display: 'flex', alignItems: 'center', gap: 12, width: '100%',
    padding: '11px 2px', fontSize: 15, color: '#171719', textDecoration: 'none',
    background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left' as const,
  };
  return href ? (
    <Link href={href} onClick={onClick} style={style}>{inner}</Link>
  ) : (
    <button type="button" onClick={onClick} style={style}>{inner}</button>
  );
}
