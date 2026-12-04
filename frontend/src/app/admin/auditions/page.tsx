'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import apiClient from '@/lib/axios';
import AdminModal from '@/components/admin/AdminModal';
import { Audition, fmtDay } from '@/lib/audition';

type Form = {
  org: string; title: string; region: string; venue: string; auditionDate: string; applyDeadline: string;
  parts: string; repertoire: string; officialUrl: string; isPublic: boolean;
};

const EMPTY: Form = {
  org: '', title: '', region: '', venue: '', auditionDate: '', applyDeadline: '',
  parts: '', repertoire: '', officialUrl: '', isPublic: false,
};

const REGIONS = ['서울', '경기', '인천', '부산', '대구', '광주', '대전', '울산', '세종', '강원', '충북', '충남', '전북', '전남', '경북', '경남', '제주'];

const toForm = (a: Audition): Form => ({
  org: a.org, title: a.title, region: a.region ?? '', venue: a.venue ?? '', auditionDate: a.auditionDate,
  applyDeadline: a.applyDeadline ?? '', parts: a.parts ?? '', repertoire: a.repertoire ?? '',
  officialUrl: a.officialUrl ?? '', isPublic: a.isPublic,
});

/**
 * 합창단 오디션 관리.
 * 공개된 접수 중 오디션이 하나라도 있으면 앱 공고 화면에 "오디션" 탭이 저절로 생기고, 없으면 사라짐.
 */
export default function AdminAuditionsPage() {
  const qc = useQueryClient();
  const [editing, setEditing] = useState<Audition | 'new' | null>(null);
  const [form, setForm] = useState<Form>(EMPTY);
  const [error, setError] = useState('');

  const { data = [], isLoading } = useQuery({
    queryKey: ['admin', 'auditions'],
    queryFn: () => apiClient.get<Audition[]>('/admin/auditions').then((r) => r.data),
  });
  const openCount = data.filter((a) => a.isOpen).length;

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['admin', 'auditions'] });
    qc.invalidateQueries({ queryKey: ['auditions'] });
  };

  const save = useMutation({
    mutationFn: (f: Form) =>
      editing && editing !== 'new'
        ? apiClient.patch(`/admin/auditions/${editing.id}`, f)
        : apiClient.post('/admin/auditions', f),
    onSuccess: () => { setEditing(null); refresh(); },
    onError: (e: any) => {
      const m = e?.response?.data?.message;
      setError(Array.isArray(m) ? m.join('\n') : m ?? '저장하지 못했어요.');
    },
  });

  const togglePublic = useMutation({
    mutationFn: (a: Audition) => apiClient.patch(`/admin/auditions/${a.id}`, { isPublic: !a.isPublic }),
    onSuccess: refresh,
  });

  const remove = useMutation({
    mutationFn: (id: string) => apiClient.delete(`/admin/auditions/${id}`),
    onSuccess: refresh,
  });

  const open = (a: Audition | 'new') => {
    setEditing(a);
    setForm(a === 'new' ? EMPTY : toForm(a));
    setError('');
  };
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));
  const valid = form.org.trim() && form.title.trim() && form.auditionDate;

  const input = (k: keyof Form, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="block mb-3">
      <span className="block text-sm font-medium text-gray-700 mb-1">{label}</span>
      <input
        value={form[k] as string}
        onChange={(e) => set(k, e.target.value as any)}
        className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#37383C]"
        {...props}
      />
    </label>
  );

  return (
    <div>
      <div className="flex items-center justify-between mb-4 gap-3 flex-wrap">
        <p className="text-sm text-gray-600">
          {openCount > 0
            ? <>앱 공고 화면에 <b>오디션 탭이 보이는 중</b>이에요 (공개·접수 중 {openCount}개).</>
            : <>공개된 접수 중 오디션이 없어 앱에 <b>오디션 탭이 숨겨져</b> 있어요.</>}
        </p>
        <button
          onClick={() => open('new')}
          className="px-4 py-2 rounded-lg bg-[#37383C] text-white text-sm font-medium hover:bg-[#2A2B2F]"
        >
          + 오디션 등록
        </button>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        {isLoading ? (
          <p className="p-6 text-sm text-gray-400">불러오는 중…</p>
        ) : data.length === 0 ? (
          <p className="p-6 text-sm text-gray-400">등록된 오디션이 없어요. 합창단 공고가 올라오면 등록해 주세요.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-gray-500">
              <tr>
                <th className="text-left px-4 py-2 font-medium">합창단 · 오디션</th>
                <th className="text-left px-4 py-2 font-medium">오디션 날</th>
                <th className="text-left px-4 py-2 font-medium">반주자</th>
                <th className="text-left px-4 py-2 font-medium">상태</th>
                <th className="text-left px-4 py-2 font-medium">작업</th>
              </tr>
            </thead>
            <tbody>
              {data.map((a) => (
                <tr key={a.id} className="border-t border-gray-100">
                  <td className="px-4 py-3">
                    <div className="text-xs text-gray-500">{a.org}</div>
                    <Link href={`/auditions/${a.id}`} target="_blank" className="font-medium text-gray-800 hover:underline">{a.title}</Link>
                  </td>
                  <td className="px-4 py-3 text-gray-600 whitespace-nowrap">{fmtDay(a.auditionDate)}</td>
                  <td className="px-4 py-3 text-gray-600 whitespace-nowrap">{a.entryCount}명</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded text-xs font-semibold whitespace-nowrap ${
                      a.isOpen ? 'bg-gray-900 text-white' : a.isPublic ? 'bg-gray-100 text-gray-500' : 'bg-gray-100 text-gray-600'
                    }`}>
                      {a.isOpen ? '공개 · 접수 중' : a.isPublic ? '끝남' : '비공개'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1 whitespace-nowrap">
                      <button onClick={() => togglePublic.mutate(a)} className="px-2 py-1 text-xs rounded bg-gray-100 hover:bg-gray-200 text-gray-700">
                        {a.isPublic ? '비공개로' : '공개하기'}
                      </button>
                      <button onClick={() => open(a)} className="px-2 py-1 text-xs rounded bg-blue-100 hover:bg-blue-200 text-blue-700">수정</button>
                      <button
                        onClick={() => { if (confirm(`'${a.org} ${a.title}'을(를) 지울까요?\n등록한 반주자 ${a.entryCount}명의 등록도 함께 지워져요.`)) remove.mutate(a.id); }}
                        className="px-2 py-1 text-xs rounded bg-red-100 hover:bg-red-200 text-red-700"
                      >
                        삭제
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <AdminModal isOpen={!!editing} onClose={() => setEditing(null)} title={editing === 'new' ? '오디션 등록' : '오디션 수정'}>
        <div>
          {input('org', '합창단 이름 *', { placeholder: '예: 한빛시립합창단' })}
          {input('title', '오디션 이름 *', { placeholder: '예: 2027 상임단원 정기 오디션' })}
          <div className="grid grid-cols-2 gap-3">
            {input('auditionDate', '오디션 날 *', { type: 'date' })}
            {input('applyDeadline', '접수 마감', { type: 'date' })}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="block mb-3">
              <span className="block text-sm font-medium text-gray-700 mb-1">지역</span>
              <select
                value={form.region}
                onChange={(e) => set('region', e.target.value)}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:border-[#37383C]"
              >
                <option value="">선택 안 함</option>
                {REGIONS.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            </label>
            {input('venue', '장소', { placeholder: '예: 한빛아트홀' })}
          </div>
          {input('parts', '모집 파트', { placeholder: '예: 소프라노 · 알토 · 테너 · 베이스' })}
          <label className="block mb-3">
            <span className="block text-sm font-medium text-gray-700 mb-1">지정곡</span>
            <textarea
              value={form.repertoire}
              onChange={(e) => set('repertoire', e.target.value)}
              placeholder="예: 가곡 1곡 + 자유곡(오페라 아리아 또는 예술가곡) 1곡"
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm resize-none focus:outline-none focus:border-[#37383C]"
              style={{ height: 72 }}
            />
          </label>
          {input('officialUrl', '공식 공고 주소', { placeholder: 'https://' })}
          <label className="flex items-center gap-2 text-sm text-gray-700 mb-1">
            <input type="checkbox" checked={form.isPublic} onChange={(e) => set('isPublic', e.target.checked)} />
            바로 공개 (앱에 보이고, 키워드가 맞는 반주자에게 알림이 가요)
          </label>
          {error && <p className="text-sm text-red-600 whitespace-pre-line mt-2">{error}</p>}
          <div className="flex gap-2 mt-4">
            <button onClick={() => setEditing(null)} className="flex-1 py-2 rounded-lg border border-gray-200 text-sm text-gray-600 hover:bg-gray-50">취소</button>
            <button
              onClick={() => save.mutate(form)}
              disabled={!valid || save.isPending}
              className="flex-1 py-2 rounded-lg bg-[#37383C] text-white text-sm font-medium hover:bg-[#2A2B2F] disabled:opacity-50"
            >
              {editing === 'new' ? '등록' : '저장'}
            </button>
          </div>
        </div>
      </AdminModal>
    </div>
  );
}
