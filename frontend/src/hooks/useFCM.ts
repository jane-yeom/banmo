'use client';
import { useEffect } from 'react';
import { useAuthStore } from '@/store/auth.store';
import { initFirebase, requestNotificationPermission, onForegroundMessage } from '@/lib/firebase';
import apiClient from '@/lib/axios';
import { PUSH_GRANTED_EVENT } from '@/components/common/NotificationPrompt';

export function useFCM() {
  const { isLoggedIn, isRestoring } = useAuthStore();

  useEffect(() => {
    // isRestoring 완료 후에만 실행 (iOS PWA 콜드 스타트 대응)
    if (isRestoring || !isLoggedIn) return;

    let cleanup: (() => void) | undefined;

    const setup = async () => {
      // 허용 창은 NotificationPrompt(버튼 누를 때)에서만 띄움 — 여기서 바로 물으면 브라우저가 조용히 막음
      if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
      try {
        initFirebase();

        const token = await requestNotificationPermission();
        if (token) {
          await apiClient.post('/notifications/fcm-token', { token }).catch(() => {});
        }

        // 포그라운드 메시지는 소켓 알림(useNotifications)이 토스트를 처리하므로 여기서는 무시
        cleanup = onForegroundMessage((_payload) => {
          // 앱이 포그라운드일 때 FCM 수신 → 소켓 알림이 이미 토스트 표시하므로 중복 방지
        });
      } catch (e) {
        console.warn('[FCM] 설정 실패:', e);
      }
    };

    setup();
    // 로그인한 채로 방금 허용했으면 토큰 등록
    window.addEventListener(PUSH_GRANTED_EVENT, setup);

    return () => {
      window.removeEventListener(PUSH_GRANTED_EVENT, setup);
      cleanup?.();
    };
  }, [isLoggedIn, isRestoring]);
}
