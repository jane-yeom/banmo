'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuthStore } from '@/store/auth.store';
import { useChatStore } from '@/store/chat.store';

// 무채색 화이트 톤 (Montage coolNeutral 기준)
const COLOR_ACTIVE = '#171719';
const COLOR_ICON_INACTIVE = '#C2C4C8';
const COLOR_LABEL_INACTIVE = '#989BA2';
const LINE = 'rgba(112, 115, 124, 0.16)';

type IconName = 'home' | 'explore' | 'write' | 'chat' | 'me';

// 채워진(solid) 아이콘 — 24x24
const ICON_PATHS: Record<IconName, string> = {
  home:
    'M11.4 2.95a1 1 0 0 1 1.2 0l8.6 6.6a1.5 1.5 0 0 1 .6 1.2V19.5a1.5 1.5 0 0 1-1.5 1.5H15v-5a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v5H3.7a1.5 1.5 0 0 1-1.5-1.5v-8.75a1.5 1.5 0 0 1 .6-1.2z',
  explore:
    'M9 3.5h6A1.5 1.5 0 0 1 16.5 5v1.5H20A1.5 1.5 0 0 1 21.5 8v11a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 19V8A1.5 1.5 0 0 1 4 6.5h3.5V5A1.5 1.5 0 0 1 9 3.5zm.5 2v1h5v-1z',
  write:
    'M16.3 3.3a2 2 0 0 1 2.83 0l1.57 1.57a2 2 0 0 1 0 2.83L9.6 18.8a1 1 0 0 1-.47.27l-4.9 1.3a.6.6 0 0 1-.73-.73l1.3-4.9a1 1 0 0 1 .27-.47zM12 19.5h8a1 1 0 1 1 0 2h-8a1 1 0 1 1 0-2z',
  chat:
    'M12 3c5.25 0 9.5 3.6 9.5 8.1s-4.25 8.1-9.5 8.1c-.95 0-1.87-.12-2.73-.33l-3.5 1.75a.55.55 0 0 1-.78-.6l.64-3.07C3.7 15.47 2.5 13.4 2.5 11.1 2.5 6.6 6.75 3 12 3z',
  me:
    'M12 11.75a4.38 4.38 0 1 0 0-8.75 4.38 4.38 0 0 0 0 8.75zM12 13.25c-4.56 0-8.25 2.62-8.25 5.85v.65c0 .69.56 1.25 1.25 1.25h14c.69 0 1.25-.56 1.25-1.25v-.65c0-3.23-3.69-5.85-8.25-5.85z',
};

function NavIcon({ name, color }: { name: IconName; color: string }) {
  return (
    <svg width={24} height={24} viewBox="0 0 24 24" aria-hidden="true">
      <path d={ICON_PATHS[name]} fill={color} fillRule="evenodd" clipRule="evenodd" />
    </svg>
  );
}

interface Tab {
  icon: IconName;
  label: string;
  href: string;
  match: string;
  showBadge?: boolean;
}

export default function BottomNav() {
  const pathname = usePathname();
  const { isLoggedIn } = useAuthStore();
  const { unreadCount } = useChatStore();

  const tabs: Tab[] = [
    { icon: 'home', label: '홈', href: '/', match: '/' },
    { icon: 'explore', label: '탐색', href: '/jobs', match: '/jobs' },
    { icon: 'write', label: '글쓰기', href: '/write', match: '/write' },
    { icon: 'chat', label: '채팅', href: '/chat', match: '/chat', showBadge: true },
    { icon: 'me', label: '내정보', href: isLoggedIn ? '/mypage' : '/login', match: '/mypage' },
  ];

  const hideOn = ['/login', '/welcome', '/auth/callback', '/admin'];
  if (hideOn.some((p) => pathname.startsWith(p))) return null;

  return (
    <nav
      style={{
        position: 'fixed', bottom: 0, left: 0, right: 0,
        background: '#FFFFFF',
        borderTop: `1px solid ${LINE}`,
        zIndex: 50,
      }}
    >
      <div style={{ display: 'flex', height: 56, alignItems: 'stretch', maxWidth: 600, margin: '0 auto' }}>
        {tabs.map((tab) => {
          const isActive = tab.match === '/' ? pathname === '/' : pathname.startsWith(tab.match);

          return (
            <Link
              key={tab.label}
              href={tab.href}
              aria-current={isActive ? 'page' : undefined}
              style={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 3,
                textDecoration: 'none',
                WebkitTapHighlightColor: 'transparent',
              }}
            >
              <div style={{ position: 'relative', lineHeight: 0 }}>
                <NavIcon name={tab.icon} color={isActive ? COLOR_ACTIVE : COLOR_ICON_INACTIVE} />
                {tab.showBadge && unreadCount > 0 && (
                  <span
                    style={{
                      position: 'absolute', top: -3, right: -9,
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
              <span
                style={{
                  fontSize: 11,
                  lineHeight: '14px',
                  letterSpacing: '-0.01em',
                  color: isActive ? COLOR_ACTIVE : COLOR_LABEL_INACTIVE,
                  fontWeight: isActive ? 600 : 500,
                }}
              >
                {tab.label}
              </span>
            </Link>
          );
        })}
      </div>
      {/* safe-area 여백 */}
      <div style={{ height: 'env(safe-area-inset-bottom)', background: '#FFFFFF' }} />
    </nav>
  );
}
