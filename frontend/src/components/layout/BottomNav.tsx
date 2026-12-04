'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Plus, House, Briefcase, MessageCircle } from 'lucide-react';
import CategoryIcon from '@/components/common/CategoryIcons';
import { useChatStore } from '@/store/chat.store';
import { useAuthStore } from '@/store/auth.store';
import { useLoginSheet } from '@/store/loginSheet.store';
import { DEFAULT_WRITE_HREF } from '@/components/write/WriteKindBar';

/**
 * 하단 탭바 — 리퀴드 글래스 (밝은 유리 캡슐)
 * - 홈 · 공고 · (+) · 커뮤니티 · 채팅
 * - 선택된 탭은 유리 안의 옅은 회색 알약
 * - 가운데 + 는 한 단계 밝은 유리 원, 지금 화면에 맞는 글쓰기로 바로 이동
 * - 내정보는 헤더 오른쪽 위 등급 배지에서
 */
const COLOR_ACTIVE = '#171719';
const COLOR_INACTIVE = '#46474C';

interface Tab {
  key: string;
  label: string;
  href: string;
  /** 이 주소들로 시작하면 선택된 탭 */
  match: string[];
  icon: (color: string, active: boolean) => JSX.Element;
  showBadge?: boolean;
}

const TABS_LEFT: Tab[] = [
  { key: 'home', label: '홈', href: '/', match: ['/'],
    icon: (c, a) => <House size={22} color={c} strokeWidth={a ? 2.1 : 1.8} /> },
  { key: 'jobs', label: '공고', href: '/jobs', match: ['/jobs'],
    icon: (c, a) => <Briefcase size={22} color={c} strokeWidth={a ? 2.1 : 1.8} /> },
];
const TABS_RIGHT: Tab[] = [
  { key: 'board', label: '커뮤니티', href: '/board', match: ['/board'],
    icon: (c, a) => <CategoryIcon name="board" size={23} color={c} strokeWidth={a ? 2 : 1.7} /> },
  { key: 'chat', label: '채팅', href: '/chat', match: ['/chat'], showBadge: true,
    icon: (c, a) => <MessageCircle size={22} color={c} strokeWidth={a ? 2.1 : 1.8} /> },
];

/** 지금 화면에 맞는 글쓰기 주소 */
function writeHref(pathname: string): string {
  if (pathname.startsWith('/board')) {
    const type = new URLSearchParams(window.location.search).get('type') === 'ANONYMOUS' ? 'ANONYMOUS' : 'FREE';
    return `/write/board?type=${type}`;
  }
  if (pathname.startsWith('/promo')) return '/write/promo';
  if (pathname.startsWith('/jobs')) {
    const type = new URLSearchParams(window.location.search).get('type');
    return type === 'seek' ? '/write/jobs?type=seek' : DEFAULT_WRITE_HREF;
  }
  // 그 밖의 화면: 바로 글쓰기로 (글 종류는 글쓰기 맨 위에서 고름)
  return DEFAULT_WRITE_HREF;
}

export default function BottomNav() {
  const pathname = usePathname();
  const router = useRouter();
  const isLoggedIn = useAuthStore((s) => s.isLoggedIn);
  const { unreadCount } = useChatStore();

  const hideOn = ['/login', '/welcome', '/auth/callback', '/admin'];
  if (hideOn.some((p) => pathname.startsWith(p))) return null;
  // 커뮤니티 글 상세: 아래에 댓글 입력창이 붙으므로 하단바를 숨김
  if (/^\/board\/(?!write(\/|$))[^/]+$/.test(pathname)) return null;
  // 공고 상세: 아래에 채팅·지원 버튼이 고정되므로 하단바를 숨김
  if (/^\/jobs\/[^/]+$/.test(pathname)) return null;

  const renderTab = (tab: Tab) => {
    const isActive = tab.match.some((m) => (m === '/' ? pathname === '/' : pathname.startsWith(m)));
    const color = isActive ? COLOR_ACTIVE : COLOR_INACTIVE;
    return (
      <Link
        key={tab.key}
        href={tab.href}
        aria-current={isActive ? 'page' : undefined}
        style={{
          flex: 1, minWidth: 0, height: 48,
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2,
          borderRadius: 24,
          background: isActive ? 'rgba(23, 23, 25, 0.07)' : 'transparent',
          textDecoration: 'none',
          WebkitTapHighlightColor: 'transparent',
          transition: 'background .15s',
        }}
      >
        <div style={{ position: 'relative', lineHeight: 0 }}>
          {tab.icon(color, isActive)}
          {tab.showBadge && unreadCount > 0 && (
            <span
              style={{
                position: 'absolute', top: -4, right: -10,
                minWidth: 16, height: 16, padding: '0 4px',
                background: '#FF4242', color: '#FFFFFF',
                borderRadius: 99, border: '1.5px solid #FFFFFF',
                fontSize: 10, fontWeight: 700, lineHeight: '13px',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}
            >
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </div>
        <span style={{ fontSize: 10.5, lineHeight: '13px', color, fontWeight: isActive ? 700 : 500, whiteSpace: 'nowrap' }}>
          {tab.label}
        </span>
      </Link>
    );
  };

  return (
    <nav
      aria-label="하단 메뉴"
      style={{
        position: 'fixed', left: 0, right: 0, zIndex: 50,
        bottom: 'calc(env(safe-area-inset-bottom, 0px) + 12px)',
        padding: '0 14px', pointerEvents: 'none',
      }}
    >
      <div
        className="glass-light"
        style={{
          pointerEvents: 'auto',
          maxWidth: 440, margin: '0 auto', height: 62, borderRadius: 31,
          display: 'flex', alignItems: 'center', gap: 2, padding: '0 6px',
        }}
      >
        {TABS_LEFT.map(renderTab)}
        <div style={{ flex: 1, display: 'flex', justifyContent: 'center' }}>
          <button
            type="button"
            aria-label="글쓰기"
            onClick={() => {
              const href = writeHref(pathname);
              // 비로그인: 글쓰기 화면으로 튕기지 않고, 보던 화면 위에 로그인 시트
              if (!isLoggedIn) useLoginSheet.getState().show('글을 쓰려면 로그인이 필요해요', href);
              else router.push(href);
            }}
            className="glass-plus"
            style={{
              width: 46, height: 46, borderRadius: 23, cursor: 'pointer',
              color: '#171719',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              WebkitTapHighlightColor: 'transparent',
            }}
          >
            <Plus size={24} strokeWidth={2.2} />
          </button>
        </div>
        {TABS_RIGHT.map(renderTab)}
      </div>
    </nav>
  );
}
