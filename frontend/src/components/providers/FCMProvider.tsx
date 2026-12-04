'use client';
import { useFCM } from '@/hooks/useFCM';
import { useBadge } from '@/hooks/useBadge';
import NotificationPrompt from '@/components/common/NotificationPrompt';
import TermsGate from '@/components/auth/TermsGate';

export default function FCMProvider() {
  useFCM();
  useBadge(); // 읽지 않은 채팅+알림 수를 앱 아이콘 배지에 반영
  return (
    <>
      <TermsGate /> {/* 약관 동의 기록이 없으면 먼저 동의 */}
      <NotificationPrompt /> {/* 처음 열면 알림 허용을 물어봄 */}
    </>
  );
}
