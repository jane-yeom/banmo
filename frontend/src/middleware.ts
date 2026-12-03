import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const protectedPaths = [
  '/mypage',
  '/profile/edit',
  '/chat',
  '/jobs/write',
  '/favorites',
  '/notifications',
  '/board/write',
  '/write',
];

const AUTH_ONLY = ['/login', '/signup'];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // 관리자 공개 페이지 및 이메일 인증 관련 페이지는 항상 허용
  if (
    pathname === '/admin/login' ||
    pathname === '/admin/forgot-password' ||
    pathname.startsWith('/admin/reset-password') ||
    pathname.startsWith('/auth/verify-email') ||
    pathname === '/forgot-password' ||
    pathname.startsWith('/reset-password')
  ) {
    return NextResponse.next();
  }

  const token = request.cookies.get('accessToken')?.value;

  const isProtected = protectedPaths.some((p) => pathname.startsWith(p));
  const isAuthOnly = AUTH_ONLY.some((p) => pathname.startsWith(p));

  if (isProtected && !token) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('redirect', pathname + request.nextUrl.search);
    return NextResponse.redirect(loginUrl);
  }

  if (isAuthOnly && token) {
    // 이미 로그인됨: 원래 가려던 화면(같은 사이트 안 주소만)으로, 없으면 홈으로
    const redirect = request.nextUrl.searchParams.get('redirect');
    // "/"로 시작하고 "//", "/\" 로 시작하지 않는 주소만 (다른 사이트로 보내기 방지)
    const safe = redirect && /^\/(?![/\\])/.test(redirect) ? redirect : '/';
    return NextResponse.redirect(new URL(safe, request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/mypage/:path*',
    '/profile/edit/:path*',
    '/chat/:path*',
    '/jobs/write/:path*',
    '/favorites/:path*',
    '/notifications/:path*',
    '/board/write/:path*',
    '/write/:path*',
    '/admin/login',
    '/admin/forgot-password',
    '/admin/reset-password',
    '/login',
    '/signup',
    '/auth/verify-email',
    '/forgot-password',
    '/reset-password',
  ],
};
