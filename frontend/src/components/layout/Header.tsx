'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { Bell, Search, MessageCircle } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '@/store/auth.store';
import { useChatStore } from '@/store/chat.store';
import { useNotificationStore } from '@/store/notification.store';
import apiClient from '@/lib/axios';
import { initKakao } from '@/lib/kakao';
import { getSocket } from '@/lib/socket';
import { ChatRoom } from '@/types';
import { useNotifications } from '@/hooks/useNotifications';
import InstallGuideModal from '@/components/common/InstallGuideModal';
import { StaffBadge } from '@/components/common/GradeStaff';
import MySheet from './MySheet';

/** PC 상단 메뉴 — 모바일 하단바와 같은 이름 (홈은 로고, 채팅은 오른쪽 아이콘) */
const navItems = [
  { label: '공고', href: '/jobs' },
  { label: '커뮤니티', href: '/board' },
  { label: '공연·연습실', href: '/promo' },
];

function NotificationsInitializer() {
  useNotifications();
  return null;
}

export default function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [showInstall, setShowInstall] = useState(false);
  const { user, isLoggedIn, isRestoring, setAuth, logout, accessToken } = useAuthStore();
  const { unreadCount, setUnreadCount } = useChatStore();
  // 상단 벨 아이콘: 채팅 제외 알림만 표시
  const notifUnread = useNotificationStore(s =>
    s.notifications.filter(n => !n.isRead && n.type !== 'CHAT_MESSAGE').length
  );
  const qc = useQueryClient();
  const router = useRouter();
  const pathname = usePathname();

  // 페이지 로드 시 localStorage 토큰으로 유저 상태 복원
  useEffect(() => {
    initKakao();
    const token = localStorage.getItem('accessToken');
    if (!token || isLoggedIn) return;
    apiClient
      .get('/auth/me')
      .then((res) => { setAuth(res.data, token); })
      .catch(() => { localStorage.removeItem('accessToken'); });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 로그인 후 읽지 않은 채팅 수 로드 + 소켓 실시간 알림
  useEffect(() => {
    if (!user || !accessToken) return;
    apiClient.get<ChatRoom[]>('/chat/rooms').then(({ data }) => {
      const count = data.filter((r) => !r.isRead && r.lastSenderId !== user.id).length;
      setUnreadCount(count);
    }).catch(() => {});
    const socket = getSocket(accessToken);
    const refreshUnread = () => {
      qc.invalidateQueries({ queryKey: ['chatRooms'] });
      apiClient.get<ChatRoom[]>('/chat/rooms').then(({ data }) => {
        const count = data.filter((r) => !r.isRead && r.lastSenderId !== user.id).length;
        setUnreadCount(count);
      }).catch(() => {});
    };
    socket.on('roomUpdated', refreshUnread);
    socket.on('messagesRead', refreshUnread);
    return () => {
      socket.off('roomUpdated', refreshUnread);
      socket.off('messagesRead', refreshUnread);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, accessToken]);

  // 메뉴 열릴 때 스크롤 잠금
  useEffect(() => {
    if (menuOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => { document.body.style.overflow = ''; };
  }, [menuOpen]);

  // 라우트 변경시 메뉴 닫기
  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  // ESC 키로 닫기
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  const handleLogout = () => {
    logout();
    setMenuOpen(false);
    router.push('/');
  };

  const iconLink = {
    position: 'relative' as const,
    display: 'flex', alignItems: 'center',
    textDecoration: 'none', padding: '4px 8px',
  };
  const dot = {
    position: 'absolute' as const, top: 0, right: 2,
    background: '#EF4444', color: 'white',
    borderRadius: 8, minWidth: 16, height: 16, padding: '0 4px',
    fontSize: 10, fontWeight: 700,
    display: 'flex', alignItems: 'center', justifyContent: 'center',
  };

  return (
    <>
      {user && <NotificationsInitializer />}
      {showInstall && <InstallGuideModal onClose={() => setShowInstall(false)} />}

      {/* 리퀴드 글래스: 위쪽에 떠 있는 밝은 유리 캡슐 (바깥 칸 높이 64 = 아래 sticky 바들의 top-16) */}
      <header style={{
        position: 'sticky', top: 0, zIndex: 50,
        height: 64, padding: '8px 12px 4px',
        boxSizing: 'border-box', pointerEvents: 'none',
      }}>
        <div className="glass-light" style={{
          maxWidth: 1200, margin: '0 auto',
          padding: '0 8px 0 16px',
          display: 'flex', alignItems: 'center', gap: 20,
          height: 52, borderRadius: 26,
          pointerEvents: 'auto',
        }}>
          {/* 로고 = 홈 */}
          <Link href="/" aria-label="홈" style={{ textDecoration: 'none', flexShrink: 0 }}>
            <img src="/banmo-logo.png" alt="반모"
              style={{ height: 32, width: 'auto', mixBlendMode: 'multiply' }}/>
          </Link>

          {/* PC 메뉴 */}
          <nav style={{ display: 'none', gap: 4, flex: 1 }} className="desktop-nav" aria-label="주 메뉴">
            {navItems.map(item => {
              const on = pathname.startsWith(item.href);
              return (
                <Link key={item.href} href={item.href} aria-current={on ? 'page' : undefined} style={{
                  padding: '7px 14px', borderRadius: 18,
                  color: on ? '#171719' : '#46474C',
                  background: on ? 'rgba(23,23,25,0.07)' : 'transparent',
                  textDecoration: 'none', fontSize: 15,
                  fontWeight: on ? 700 : 500,
                }}>
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* 우측: 검색 · 알림 · (PC) 채팅 · 내 배지 */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginLeft: 'auto' }}>
            <Link href="/search" aria-label="검색" style={iconLink}>
              <Search size={22} strokeWidth={1.8} color="#37383C" />
            </Link>
            {(isLoggedIn || isRestoring || !!accessToken) && (
              <Link href="/notifications" aria-label="알림" style={iconLink}>
                <Bell size={22} strokeWidth={1.8} color="#37383C" />
                {notifUnread > 0 && <span style={dot}>{notifUnread > 9 ? '9+' : notifUnread}</span>}
              </Link>
            )}
            {isLoggedIn && (
              <Link href="/chat" aria-label="채팅" className="desktop-only" style={{ ...iconLink, display: 'none' }}>
                <MessageCircle size={22} strokeWidth={1.8} color="#37383C" />
                {unreadCount > 0 && <span style={dot}>{unreadCount > 9 ? '9+' : unreadCount}</span>}
              </Link>
            )}

            {/* 내 배지 → 내 정보 시트. 로그인 전에는 "로그인" */}
            {isLoggedIn && user ? (
              <button
                type="button"
                onClick={() => setMenuOpen(true)}
                aria-label="내 정보 열기"
                aria-expanded={menuOpen}
                style={{
                  background: 'none', border: 'none', cursor: 'pointer',
                  padding: '0 2px', display: 'flex', alignItems: 'center', marginLeft: 2,
                }}>
                <StaffBadge grade={user.noteGrade} score={user.trustScore} size={34} />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setMenuOpen(true)}
                aria-expanded={menuOpen}
                style={{
                  height: 34, padding: '0 14px', borderRadius: 17, marginLeft: 2,
                  background: '#37383C', color: '#FFFFFF', border: 'none',
                  fontSize: 13, fontWeight: 700, cursor: 'pointer', flexShrink: 0,
                }}>
                로그인
              </button>
            )}
          </div>
        </div>
      </header>

      <MySheet
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        onInstall={() => setShowInstall(true)}
        onLogout={handleLogout}
      />

      <style jsx global>{`
        @media (min-width: 768px) {
          .desktop-nav { display: flex !important; }
          .desktop-only { display: flex !important; }
        }
        @media (max-width: 767px) {
          .desktop-nav { display: none !important; }
          .desktop-only { display: none !important; }
        }
      `}</style>
    </>
  );
}
