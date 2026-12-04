'use client';

import { useEffect, useState } from 'react';
import apiClient from '@/lib/axios';
import { useAuthStore } from '@/store/auth.store';

/** 로컬 개발에서만 켜짐: next dev + NEXT_PUBLIC_DEV_LOGIN=true (서버도 로컬 DB·DEV_LOGIN=true일 때만 응답) */
export const DEV_LOGIN_ON =
  process.env.NODE_ENV === 'development' && process.env.NEXT_PUBLIC_DEV_LOGIN === 'true';

interface DevUser { id: string; nickname: string | null; noteGrade: string | null; role: string }

const GRADE: Record<string, string> = {
  SIXTEENTH: '16분음표', EIGHTH: '8분음표', QUARTER: '4분음표', HALF: '2분음표', WHOLE: '온음표',
};

/** 카카오 로그인 콜백과 같은 방식으로 로그인 상태 저장 */
function saveLogin(token: string, user: any) {
  localStorage.setItem('accessToken', token);
  useAuthStore.getState().setAuth(user, token);
  document.cookie = `accessToken=${token};max-age=${7 * 24 * 60 * 60};path=/;SameSite=Lax`;
}

/** 로그인 시트 안의 "개발용 바로 로그인" 계정 목록 */
export default function DevLoginList({ active, onDone }: { active: boolean; onDone: () => void }) {
  const [users, setUsers] = useState<DevUser[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (!active || users) return;
    apiClient.get<DevUser[]>('/auth/dev-login/users')
      .then((r) => setUsers(r.data))
      .catch(() => setError('서버에서 꺼져 있어요 (backend/.env.development에 DEV_LOGIN=true, 로컬 DB 필요)'));
  }, [active, users]);

  const login = async (u: DevUser) => {
    setBusyId(u.id);
    try {
      const { data } = await apiClient.post('/auth/dev-login', { userId: u.id });
      saveLogin(data.accessToken, data.user);
      onDone();
    } catch {
      setError('로그인하지 못했어요');
    } finally {
      setBusyId(null);
    }
  };

  // 카카오 신규 가입과 같은 경로: 자동 닉네임 계정을 만들고 환영 화면으로
  const signup = async () => {
    setBusyId('new');
    try {
      const { data } = await apiClient.post('/auth/dev-login/signup');
      saveLogin(data.accessToken, data.user);
      // 로그인 페이지의 '로그인되면 홈으로' 이동보다 먼저 확실히 가도록 문서째 이동
      window.location.assign('/welcome');
    } catch {
      setError('가입하지 못했어요');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div style={{ marginTop: 18, border: '1.5px dashed #D7D8DB', borderRadius: 14, padding: '10px 12px 12px' }}>
      <div style={{ fontSize: 12, fontWeight: 700, color: '#70737C', marginBottom: 8 }}>
        개발용 바로 로그인 <span style={{ fontWeight: 500 }}>· 이 컴퓨터에서만 보여요</span>
      </div>
      {error ? (
        <p style={{ fontSize: 12, color: '#D14343', margin: 0, lineHeight: 1.5 }}>{error}</p>
      ) : !users ? (
        <p style={{ fontSize: 12, color: '#989BA2', margin: 0 }}>불러오는 중…</p>
      ) : (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, maxHeight: 132, overflowY: 'auto' }}>
          {users.map((u) => (
            <button
              key={u.id}
              type="button"
              onClick={() => login(u)}
              disabled={!!busyId}
              style={{
                height: 34, padding: '0 11px', borderRadius: 10, border: '1px solid #E1E2E4', background: '#fff',
                fontSize: 13, fontWeight: 600, color: '#171719', cursor: 'pointer', opacity: busyId && busyId !== u.id ? 0.5 : 1,
              }}
            >
              {u.nickname ?? '(닉네임 없음)'}
              <span style={{ fontWeight: 500, color: '#70737C', marginLeft: 4 }}>
                {u.role === 'ADMIN' ? '관리자' : GRADE[u.noteGrade ?? ''] ?? ''}
              </span>
            </button>
          ))}
          <button
            type="button"
            onClick={signup}
            disabled={!!busyId}
            style={{
              height: 34, padding: '0 11px', borderRadius: 10, border: '1px dashed #989BA2', background: '#F7F7F8',
              fontSize: 13, fontWeight: 600, color: '#37383C', cursor: 'pointer',
            }}
          >
            {busyId === 'new' ? '가입 중…' : '+ 새 회원으로 가입해 보기'}
          </button>
        </div>
      )}
    </div>
  );
}
