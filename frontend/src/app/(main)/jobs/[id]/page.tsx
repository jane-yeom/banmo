'use client';

import React, { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { Share2, Heart, MessageCircle, Send, Pencil, Trash2, CheckCircle, RotateCcw, MapPin, Music, Eye, Calendar, ClipboardList, AlertCircle, Users, ChevronRight, ExternalLink } from 'lucide-react';
import Avatar from '@/components/common/Avatar';
import dynamic from 'next/dynamic';
const ImageGallery = dynamic(() => import('@/components/common/ImageGallery'), { ssr: false });
import ReportModal from '@/components/common/ReportModal';
import SubHeader from '@/components/layout/SubHeader';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { usePost } from '@/hooks/usePosts';
import { useCreateChatRoom } from '@/hooks/useChat';
import { useAuthStore } from '@/store/auth.store';
import apiClient from '@/lib/axios';
import NoteGradeBadge from '@/components/common/NoteGradeBadge';
import StatusBadge from '@/components/common/StatusBadge';
import LoginGate from '@/components/common/LoginGate';
import PostInquiries from '@/components/post/PostInquiries';
import PostAuditionCard from '@/components/audition/PostAuditionCard';
import { dday, fmtDay } from '@/lib/audition';
import { StaffBadge, GradeText } from '@/components/common/GradeStaff';
import { useLoginSheet } from '@/store/loginSheet.store';
import { JOB_CATEGORY_LABEL, APPLY_CATEGORIES, activeStatusLabel, isSeekCategory, jobCategoryHref, toHashtag } from '@/constants/jobCategories';
const ResumeViewer = dynamic(() => import('@/components/common/ResumeViewer'), { ssr: false });
// TODO: 유료 기능 활성화시 주석 해제
// import PremiumModal from '@/components/payment/PremiumModal';

const CATEGORY_LABEL: Record<string, string> = {

  ...JOB_CATEGORY_LABEL, // 공고 세부 분류 (constants/jobCategories.ts)
  PROMO_CONCERT: '공연/연주회', PROMO_SPACE: '연습실', PROMO_CONTEST: '콩쿨',
  TRADE_LESSON: '레슨 양도', TRADE_SPACE: '연습실 양도',
  TRADE_TICKET: '티켓 양도', TRADE_INSTRUMENT: '중고 악기',
};

// 지원 가능한 카테고리는 constants/jobCategories.ts 의 APPLY_CATEGORIES

function ApplyModal({
  postId,
  onClose,
}: {
  postId: string;
  onClose: () => void;
}) {
  const [message, setMessage] = useState('');
  const [done, setDone] = useState(false);
  const qc = useQueryClient();

  const applyMutation = useMutation({
    mutationFn: () => apiClient.post('/applications', { postId, message }),
    onSuccess: () => {
      setDone(true);
      qc.invalidateQueries({ queryKey: ['myApplications'] });
    },
    onError: (e: any) => {
      // 이미 지원했으면 버튼도 '지원 완료'로 바뀌게 목록을 다시 불러옴
      if (e?.response?.status === 409) qc.invalidateQueries({ queryKey: ['myApplications'] });
      toast.error(e?.response?.data?.message || '오류가 발생했습니다. 다시 시도해주세요');
      if (e?.response?.status === 409) onClose();
    },
  });

  if (done) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
        <div className="w-full max-w-sm rounded-2xl bg-white p-8 text-center shadow-xl">
          <h3 className="mb-2 text-lg font-bold text-gray-900">지원 완료!</h3>
          <p className="mb-6 text-sm text-gray-500">공고 작성자와 채팅방이 생성되었습니다.</p>
          <button
            onClick={onClose}
            className="w-full rounded-xl py-3 text-sm font-semibold text-white"
            style={{ background: 'linear-gradient(135deg, #1C1C1C, #000000)' }}
          >
            확인
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="mb-4 text-lg font-bold text-gray-900">지원하기</h3>
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          rows={5}
          placeholder="지원 메시지를 입력하세요. (선택사항)"
          className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm focus:outline-none focus:border-[#1C1C1C] resize-none"
        />
        {applyMutation.isError && (
          <p className="mt-2 text-xs text-red-500">
            {(applyMutation.error as any)?.response?.data?.message ?? '지원에 실패했습니다.'}
          </p>
        )}
        <div style={{
          background: '#FEF6E4', borderRadius: 8,
          padding: '10px 12px', fontSize: 12,
          color: '#B7770D', marginTop: 10,
          lineHeight: 1.5,
          display: 'flex', alignItems: 'flex-start', gap: 6,
        }}>
          <ClipboardList size={14} strokeWidth={1.8} color="#B7770D" style={{ flexShrink: 0, marginTop: 1 }} />
          지원 시 프로필의 모든 정보(비공개 포함)가 채용 담당자에게 공개됩니다
        </div>
        <div className="mt-4 flex gap-2">
          <button
            onClick={onClose}
            className="flex-1 rounded-xl border border-gray-200 py-2.5 text-sm font-medium text-gray-600 hover:bg-gray-50"
          >
            취소
          </button>
          <button
            onClick={() => applyMutation.mutate()}
            disabled={applyMutation.isPending}
            className="flex-1 rounded-xl bg-[#37383C] py-2.5 text-sm font-semibold text-white hover:bg-[#2A2B2F] disabled:opacity-60"
          >
            {applyMutation.isPending ? '지원 중...' : '지원 완료'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function JobDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuthStore();
  const { data: post, isLoading } = usePost(id);
  const createRoom = useCreateChatRoom();
  const qc = useQueryClient();
  const [showApply, setShowApply] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [detailTab, setDetailTab] = useState<'info' | 'applicants'>('info');
  const [resumeUser, setResumeUser] = useState<any>(null);
  // TODO: 유료 기능 활성화시 주석 해제
  // const [showPremium, setShowPremium] = useState(false);

  useEffect(() => { setMounted(true); }, []);

  // 지원자 목록 (공고 작성자만)
  const { data: applicants } = useQuery({
    queryKey: ['postApplicants', id],
    queryFn: () =>
      apiClient.get<{ id: string; applicant: { id: string; nickname: string | null; profileImage: string | null }; message: string | null; status: string; createdAt: string }[]>(
        `/applications/post/${id}`
      ).then((r) => r.data),
    enabled: !!user && !!post && user.id === post.author.id,
  });

  // 내가 이미 지원한 공고인지 (지원 버튼을 '지원 완료'로)
  const { data: myApplications } = useQuery({
    queryKey: ['myApplications'],
    queryFn: () => apiClient.get<{ postId?: string; post?: { id: string } }[]>('/applications/my').then((r) => r.data),
    enabled: !!user && !!post && user.id !== post.author.id,
  });
  const applied = !!myApplications?.some((a) => (a.postId ?? a.post?.id) === id);

  // 로그인 안 한 채 '지원하기'를 눌렀다면, 로그인 뒤 지원 창을 바로 열어 줌
  const [pendingApply, setPendingApply] = useState(false);
  useEffect(() => {
    if (!pendingApply || !user || !post) return;
    if ((post as any).applyUrl) { setPendingApply(false); return; } // 외부 지원 공고는 반모 안 지원 없음
    if (user.id === post.author.id) { setPendingApply(false); return; }
    if (myApplications === undefined) return; // 지원 여부 확인될 때까지
    setPendingApply(false);
    if (applied) toast('이미 지원한 공고예요');
    else setShowApply(true);
  }, [pendingApply, user, post, myApplications, applied]);

  // 지원자와 채팅: 지원할 때 만들어진 채팅방으로 (없으면 새로)
  const chatWithApplicant = async (applicantId: string) => {
    try {
      const room = await createRoom.mutateAsync({ receiverId: applicantId, postId: id });
      router.push(`/chat/${room.id}`);
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? '채팅방을 열 수 없어요');
    }
  };

  // 찜 여부 조회
  const { data: favData } = useQuery({
    queryKey: ['favoriteCheck', id],
    queryFn: () =>
      apiClient.get<{ isFavorite: boolean }>(`/favorites/${id}/check`).then((r) => r.data),
    enabled: !!user && !!id,
  });
  const isFavorite = favData?.isFavorite ?? false;

  const favMutation = useMutation({
    mutationFn: () =>
      isFavorite
        ? apiClient.delete(`/favorites/${id}`)
        : apiClient.post('/favorites', { postId: id }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['favoriteCheck', id] });
      qc.invalidateQueries({ queryKey: ['favorites'] });
      toast.success(isFavorite ? '찜이 취소되었습니다' : '찜 목록에 추가되었습니다');
    },
    onError: () => toast.error('오류가 발생했습니다. 다시 시도해주세요'),
  });

  const handleFavorite = () => {
    if (!user) { useLoginSheet.getState().show('즐겨찾기하려면 로그인이 필요해요'); return; }
    favMutation.mutate();
  };

  const deleteMutation = useMutation({
    mutationFn: () => apiClient.delete(`/posts/${id}`),
    onSuccess: () => {
      toast.success('공고가 삭제되었습니다');
      router.push('/jobs');
    },
    onError: () => toast.error('오류가 발생했습니다. 다시 시도해주세요'),
  });

  const handleChat = async () => {
    if (!user) { useLoginSheet.getState().show('채팅하려면 로그인이 필요해요'); return; }
    if (!post) return;
    try {
      const room = await createRoom.mutateAsync({ receiverId: post.author.id, postId: post.id });
      if (!room?.id) throw new Error('채팅방 생성 실패');
      router.push(`/chat/${room.id}`);
    } catch (err: any) {
      const msg = err?.response?.data?.message ?? err?.message ?? '채팅방을 열 수 없습니다. 다시 시도해주세요.';
      toast.error(msg);
    }
  };

  const handleDelete = () => {
    if (!confirm('이 공고를 삭제하시겠습니까?')) return;
    deleteMutation.mutate();
  };

  const TRADE_CATS = new Set(['TRADE_INSTRUMENT', 'TRADE_LESSON', 'TRADE_SPACE', 'TRADE_TICKET']);

  const handleComplete = async () => {
    if (!confirm('거래완료 처리하시겠습니까?\n거래 완료 시 신뢰점수 +5점이 추가됩니다.')) return;
    setIsClosing(true);
    try {
      await apiClient.patch(`/posts/${id}/complete`);
      toast.success('거래완료 처리되었습니다');
      qc.invalidateQueries({ queryKey: ['posts', id] });
    } catch {
      toast.error('오류가 발생했습니다');
    } finally {
      setIsClosing(false);
    }
  };

  const handleClose = async () => {
    if (!confirm('이 공고를 마감하시겠습니까?')) return;
    setIsClosing(true);
    try {
      await apiClient.patch(`/posts/${id}/close`);
      toast.success('공고가 마감되었습니다');
      qc.invalidateQueries({ queryKey: ['posts', id] });
    } catch {
      toast.error('오류가 발생했습니다');
    } finally {
      setIsClosing(false);
    }
  };

  const handleShare = async () => {
    const url = window.location.href;
    const title = post?.title ?? '';
    const text = `${(post as any)?.payText || '협의'} | ${post?.region || ''}`;
    if (navigator.share) {
      try {
        await navigator.share({ title, text, url });
        return;
      } catch {}
    }
    try {
      await navigator.clipboard.writeText(url);
      toast.success('링크가 복사되었습니다');
    } catch {
      toast.error('복사 실패');
    }
  };

  const handleReopen = async () => {
    setIsClosing(true);
    try {
      await apiClient.patch(`/posts/${id}/reopen`);
      toast.success('공고가 재등록되었습니다');
      qc.invalidateQueries({ queryKey: ['posts', id] });
    } catch {
      toast.error('오류가 발생했습니다');
    } finally {
      setIsClosing(false);
    }
  };

  if (isLoading)
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 space-y-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-20 rounded-xl bg-gray-200 animate-pulse" />
        ))}
      </div>
    );

  if (!post)
    return (
      <div className="flex flex-col items-center justify-center py-32 text-gray-400">
        <p>공고를 찾을 수 없습니다.</p>
        <Link href="/jobs" className="mt-4 text-[#1C1C1C] hover:underline">목록으로</Link>
      </div>
    );

  const isOwner = user?.id === post.author.id;
  const canApply = APPLY_CATEGORIES.has(post.category);
  // 외부 지원 링크가 있는 공고: 반모 안 지원·채팅 대신 원문에서 지원
  const externalUrl: string | null = (post as any).applyUrl || null;
  // 원문 접수 마감 (외부 지원 공고만)
  const applyDeadline: string | null = externalUrl ? (post as any).applyDeadline || null : null;

  return (
    <>
      {showApply && (
        <ApplyModal postId={post.id} onClose={() => setShowApply(false)} />
      )}
      {showReport && (
        <ReportModal
          type="POST"
          targetId={post.id}
          targetName={post.title}
          onClose={() => setShowReport(false)}
        />
      )}
      {resumeUser && (
        <ResumeViewer
          user={resumeUser}
          onClose={() => setResumeUser(null)}
        />
      )}
      {/* TODO: 유료 기능 활성화시 주석 해제
      {showPremium && (
        <PremiumModal
          postId={post.id}
          postTitle={post.title}
          onClose={() => setShowPremium(false)}
          onSuccess={() => { setShowPremium(false); window.location.reload(); }}
        />
      )}
      */}

      <SubHeader
        title="공고 상세"
        rightElement={
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            {!isOwner && (
              <button
                onClick={handleFavorite}
                disabled={favMutation.isPending}
                aria-label={isFavorite ? '즐겨찾기 해제' : '즐겨찾기'}
                aria-pressed={!!isFavorite}
                style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 6, display: 'flex' }}
              >
                <Heart size={22} strokeWidth={1.9} color={isFavorite ? '#E8789A' : '#171719'} fill={isFavorite ? '#E8789A' : 'none'} />
              </button>
            )}
            <button onClick={handleShare} aria-label="공유" style={{
              background: 'none', border: 'none',
              cursor: 'pointer', padding: 6,
              display: 'flex', alignItems: 'center',
            }}>
              <Share2 size={21} color="#171719" strokeWidth={1.9} />
            </button>
          </div>
        }
      />

      <div className="mx-auto max-w-3xl px-5 pt-6" style={{ paddingBottom: isOwner ? 32 : 120 }}>

        {/* 거래완료 배지 */}
        {(post as any).isCompleted && (
          <div style={{ marginBottom: 12 }}>
            <StatusBadge status="COMPLETED" size="md" />
          </div>
        )}

        {/* 해시태그 + 상태 */}
        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
          {/* 해시태그: 누르면 그 분류의 공고 목록으로 */}
          <Link
            href={jobCategoryHref(post.category) ?? '/jobs'}
            style={{ display: 'inline-flex', alignItems: 'center', height: 26, padding: '0 10px', borderRadius: 99, background: '#F4F4F5', color: '#46474C', fontSize: 13, fontWeight: 600, textDecoration: 'none' }}
          >
            {toHashtag(CATEGORY_LABEL[post.category] ?? post.category)}
          </Link>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, height: 26, padding: '0 4px', fontSize: 13, fontWeight: 700, color: post.status === 'ACTIVE' ? '#171719' : '#989BA2' }}>
            <span aria-hidden="true" style={{ width: 6, height: 6, borderRadius: 99, background: post.status === 'ACTIVE' ? '#171719' : '#C2C4C8' }} />
            {post.status === 'ACTIVE' ? activeStatusLabel(post.category) : post.status === 'CLOSED' ? '마감' : '숨김'}
          </span>
        </div>

        {/* 제목 */}
        <h1 style={{
          fontSize: 23, fontWeight: 800, lineHeight: 1.38, letterSpacing: '-0.3px', margin: 0,
          color: post.status === 'CLOSED' ? '#989BA2' : '#171719', textDecoration: post.status === 'CLOSED' ? 'line-through' : 'none', wordBreak: 'keep-all',
        }}>
          {post.title}
        </h1>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 8, fontSize: 13, color: '#70737C' }}>
          <Calendar size={14} strokeWidth={1.9} />
          {new Date(post.createdAt).toLocaleDateString('ko-KR', { month: 'long', day: 'numeric' })}
          <span>·</span>
          <Eye size={14} strokeWidth={1.9} />
          {post.viewCount.toLocaleString()}
          {(post as any).isEdited && (
            <span>· 수정됨{(post as any).editedAt ? ` ${new Date((post as any).editedAt).toLocaleDateString('ko-KR', { month: 'numeric', day: 'numeric' })}` : ''}</span>
          )}
        </div>

        {/* 원문 접수 마감 (진행 중일 때) */}
        {applyDeadline && post.status === 'ACTIVE' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 6, fontSize: 13, color: '#37383C', fontWeight: 600 }}>
            원문 접수 마감 {fmtDay(applyDeadline)}
            <span style={{ fontSize: 12, fontWeight: 800, color: '#171719', background: '#F1F2F4', borderRadius: 6, padding: '1px 6px' }}>{dday(applyDeadline)}</span>
          </div>
        )}

        {/* 마감된 공고 안내 */}
        {post.status === 'CLOSED' && (
          <div style={{ background: '#F4F4F5', borderRadius: 12, padding: '12px 16px', marginTop: 16, fontSize: 14, color: '#37383C', fontWeight: 500 }}>
            {isSeekCategory(post.category) ? '이 글은 마감되었어요.' : '이 공고는 마감되었어요. 더 이상 지원을 받지 않아요.'}
          </div>
        )}

        <LoginGate>
        {/* 요약 카드: 급여 + 지역·악기 */}
        <div style={{
          marginTop: 20, border: `1.5px solid ${post.status === 'CLOSED' ? '#D7D8DB' : '#171719'}`, borderRadius: 18, overflow: 'hidden',
          opacity: post.status === 'CLOSED' ? 0.6 : 1,
        }}>
          <div style={{ padding: '16px 18px 14px' }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: '#37383C' }}>{payHeading(post)}</div>
            <div style={{
              fontSize: 20, fontWeight: 800, letterSpacing: '-0.3px', color: '#171719', marginTop: 2, lineHeight: 1.35,
              textDecoration: post.status === 'CLOSED' ? 'line-through' : 'none', wordBreak: 'keep-all',
            }}>
              {payValue(post)}
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', borderTop: '1px solid #E1E2E4' }}>
            <SummaryCell icon={MapPin} label="지역" value={post.region ?? '미정'} />
            <SummaryCell icon={Music} label="악기" value={post.instruments?.filter(Boolean).join(' · ') || '미정'} divider />
          </div>
        </div>

        {/* 상세 내용 */}
        <section style={{ marginTop: 26, paddingTop: 22, borderTop: '1px solid #E1E2E4', marginBottom: 28, opacity: post.status === 'CLOSED' ? 0.6 : 1 }}>
          <h2 style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 17, fontWeight: 800, color: '#171719', margin: '0 0 12px', letterSpacing: '-0.2px' }}>
            <span aria-hidden="true" style={{ width: 4, height: 17, borderRadius: 2, background: '#171719' }} />
            상세 내용
          </h2>
          <p style={{
            fontSize: 17, lineHeight: 1.8, color: post.status === 'CLOSED' ? '#70737C' : '#2A2B2F', margin: 0,
            whiteSpace: 'pre-wrap', wordBreak: 'keep-all', overflowWrap: 'anywhere',
          }}>
            {post.content}
          </p>
        </section>

        {/* 이미지 */}
        {post.imageUrls?.filter(Boolean).length > 0 && (
          <div className="mb-8">
            <ImageGallery images={post.imageUrls.filter(Boolean)} />
          </div>
        )}

        {/* 외부 지원 공고: 함께 갈 반주자 찾기 (오디션 반주자 찾기와 이어짐) */}
        {externalUrl && (
          <PostAuditionCard postId={post.id} postTitle={post.title} isOwner={isOwner} isActive={post.status === 'ACTIVE'} />
        )}

        {/* 작성자 프로필 — 한 줄로 */}
        <Link
          href={`/profile/${post.author.id}`}
          className="mb-8"
          style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 0', borderTop: '1px solid #F1F1F3', borderBottom: '1px solid #F1F1F3', textDecoration: 'none' }}
        >
          <StaffBadge grade={post.author.noteGrade} score={post.author.trustScore} size={34} />
          <span style={{ fontSize: 14.5, fontWeight: 700, color: '#171719', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{post.author.nickname ?? '익명'}</span>
          <GradeText grade={post.author.noteGrade} score={post.author.trustScore} style={{ fontSize: 12.5, color: '#989BA2', fontWeight: 500, whiteSpace: 'nowrap' }} />
          <ChevronRight size={18} strokeWidth={2} color="#989BA2" style={{ marginLeft: 'auto', flexShrink: 0 }} />
        </Link>

        {/* 지원자 목록 탭 (작성자에게만 표시) */}
        {isOwner && (
          <div className="mb-6">
            <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
              <button
                onClick={() => setDetailTab('info')}
                style={{
                  padding: '8px 20px', borderRadius: 99, fontSize: 13, fontWeight: 600, border: 'none', cursor: 'pointer',
                  background: detailTab === 'info' ? '#1C1C1C' : '#F3F4F6',
                  color: detailTab === 'info' ? 'white' : '#6B7280',
                }}
              >
                공고 정보
              </button>
              <button
                onClick={() => setDetailTab('applicants')}
                style={{
                  display: 'flex', alignItems: 'center', gap: 6,
                  padding: '8px 20px', borderRadius: 99, fontSize: 13, fontWeight: 600, border: 'none', cursor: 'pointer',
                  background: detailTab === 'applicants' ? '#1C1C1C' : '#F3F4F6',
                  color: detailTab === 'applicants' ? 'white' : '#6B7280',
                }}
              >
                <Users size={14} strokeWidth={2} />
                지원자 목록 {applicants?.length !== undefined ? `(${applicants.length})` : ''}
              </button>
            </div>

            {detailTab === 'applicants' && (
              <div>
                {!applicants || applicants.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '40px 20px', color: '#9CA3AF' }}>
                    <Users size={40} strokeWidth={1.5} color="#9CA3AF" style={{ marginBottom: 8 }} />
                    <p style={{ fontSize: 14 }}>아직 지원자가 없습니다</p>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {applicants.map((app) => {
                      const isAccepted = app.status === 'ACCEPTED';
                      return (
                        <div key={app.id} style={{
                          background: isAccepted ? '#F7F7F8' : 'white',
                          borderRadius: 12,
                          border: isAccepted ? '1.5px solid #1C1C1C' : '1px solid #E5E7EB',
                          padding: '14px 16px',
                        }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                            <Link href={`/profile/${app.applicant.id}`} aria-label={`${app.applicant.nickname ?? '지원자'} 프로필`} style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1, minWidth: 0, textDecoration: 'none' }}>
                            <Avatar grade={(app.applicant as any).noteGrade} score={(app.applicant as any).trustScore} size={40} />
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <p style={{ fontWeight: 600, fontSize: 14, color: '#1A1A1A', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{app.applicant.nickname ?? '익명'}</p>
                              {/* 이름이 잘리지 않게 배지는 이름 아래 */}
                              {isAccepted && (
                                <div style={{ marginTop: 3 }}><StatusBadge status="ADOPTED" /></div>
                              )}
                              {app.message && (
                                <p style={{ fontSize: 12, color: '#6B7280', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                  {app.message}
                                </p>
                              )}
                            </div>
                            </Link>
                            <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                              {!isAccepted && (
                                <button
                                  onClick={() => {
                                    if (!confirm(`${app.applicant.nickname ?? '이 지원자'}님을 채택하시겠습니까?`)) return;
                                    apiClient.patch(`/applications/${app.id}/status`, { status: 'ACCEPTED' })
                                      .then(() => { toast.success('채택되었습니다'); qc.invalidateQueries({ queryKey: ['postApplicants', id] }); })
                                      .catch(() => toast.error('채택에 실패했습니다'));
                                  }}
                                  style={{ padding: '6px 12px', background: '#37383C', color: '#FFFFFF', border: 'none', borderRadius: 8, fontSize: 12, fontWeight: 600, cursor: 'pointer' }}
                                >
                                  채택
                                </button>
                              )}
                              <button onClick={() => setResumeUser(app.applicant)} style={{
                                padding: '6px 12px',
                                background: isAccepted ? '#1C1C1C' : '#F3F4F6', color: isAccepted ? 'white' : '#374151',
                                border: 'none', borderRadius: 8,
                                fontSize: 12, fontWeight: 600,
                                cursor: 'pointer',
                              }}>
                                이력서
                              </button>
                              <button
                                onClick={() => chatWithApplicant(app.applicant.id)}
                                disabled={createRoom.isPending}
                                style={{ padding: '6px 12px', borderRadius: 8, fontSize: 12, fontWeight: 600, border: '1px solid #D1D5DB', background: 'white', color: '#374151', cursor: 'pointer' }}
                              >
                                채팅
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* 액션 버튼 */}
        {isOwner ? (
          <div className="space-y-3">
            {/* TODO: 유료 기능 활성화시 주석 해제 (상위노출 버튼 + 프리미엄 상태 표시)
            {!post.isPremium && (
              <button
                onClick={() => setShowPremium(true)}
                className="w-full rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 py-3.5 text-base font-bold text-white hover:from-amber-500 hover:to-amber-600 transition-colors shadow-sm"
              >
                상위노출 하기
              </button>
            )}
            {post.isPremium && (
              <div className="flex items-center justify-center gap-2 rounded-xl bg-amber-50 border border-amber-200 py-3 text-sm font-medium text-amber-700">
                <span>
                  프리미엄 노출 중
                  {post.premiumExpiresAt &&
                    ` · ${new Date(post.premiumExpiresAt).toLocaleDateString('ko-KR')} 만료`}
                </span>
              </div>
            )}
            */}
            {/* 거래완료 버튼 (중고/양도 카테고리, ACTIVE 상태, 미완료 시) */}
            {TRADE_CATS.has(post.category) && post.status === 'ACTIVE' && !(post as any).isCompleted && (
              <button
                onClick={handleComplete}
                disabled={isClosing}
                className="w-full rounded-xl py-3 text-base font-semibold text-white transition-colors disabled:opacity-60"
                style={{ background: 'linear-gradient(135deg, #5AAB7A, #3d8a5e)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
              >
                <CheckCircle size={16} strokeWidth={2} /> 거래완료
              </button>
            )}
            {/* 마감/재등록 */}
            {post.status === 'ACTIVE' ? (
              <button
                onClick={handleClose}
                disabled={isClosing}
                className="w-full rounded-xl border-2 border-gray-300 py-3 text-base font-semibold text-gray-600 hover:bg-gray-50 transition-colors disabled:opacity-60"
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
              >
                <CheckCircle size={16} strokeWidth={2} color="#6B7280" /> 마감하기
              </button>
            ) : post.status === 'CLOSED' ? (
              <button
                onClick={handleReopen}
                disabled={isClosing}
                className="w-full rounded-xl py-3 text-base font-semibold text-white transition-colors disabled:opacity-60"
                style={{ background: 'linear-gradient(135deg, #5AAB7A, #3d8a5e)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
              >
                <RotateCcw size={16} strokeWidth={2} /> 재등록하기
              </button>
            ) : null}
            <div className="flex gap-3">
              <Link
                href={`/jobs/${id}/edit`}
                className="flex-1 rounded-xl py-3.5 text-center text-base font-semibold transition-colors"
                style={{ background: '#F1F2F4', color: '#37383C', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
              >
                <Pencil size={15} strokeWidth={2} /> 수정하기
              </Link>
              <button
                onClick={handleDelete}
                disabled={deleteMutation.isPending}
                className="flex-1 rounded-xl border-2 border-red-300 py-3.5 text-base font-semibold text-red-600 hover:bg-red-50 transition-colors disabled:opacity-60"
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
              >
                <Trash2 size={15} strokeWidth={1.8} /> 삭제하기
              </button>
            </div>
          </div>
        ) : (
          <div>
            {user && (
              <button
                onClick={() => setShowReport(true)}
                style={{
                  width: '100%', marginTop: 10,
                  padding: '10px', background: 'none',
                  border: 'none', cursor: 'pointer',
                  display: 'flex', alignItems: 'center',
                  justifyContent: 'center', gap: 4,
                  fontSize: 13, color: '#70737C',
                }}
              >
                <AlertCircle size={13} strokeWidth={1.8} /> 이 공고 신고하기
              </button>
            )}
          </div>
        )}

        {/* 공개 문의 (다른 지원자도 볼 수 있음) */}
        <PostInquiries postId={post.id} isOwner={isOwner} />
        </LoginGate>
      </div>

      {/* 외부 지원 공고: 안내 한 줄 + 원문에서 지원하기 (채팅·반모 지원은 숨김 — 올린 사람이 대개 원래 담당자가 아님) */}
      {!isOwner && externalUrl && (
        <div style={{
          position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 40,
          background: 'rgba(255,255,255,0.96)', borderTop: '1px solid #F1F2F4',
          WebkitBackdropFilter: 'blur(12px)', backdropFilter: 'blur(12px)',
          padding: '10px 16px calc(env(safe-area-inset-bottom) + 12px)',
        }}>
          <div style={{ maxWidth: 768, margin: '0 auto' }}>
            <p style={{ fontSize: 12.5, color: '#70737C', margin: '0 0 8px', textAlign: 'center' }}>
              지원과 지원 양식은 원문에서 받아요.{applyDeadline && post.status === 'ACTIVE' ? ` 접수 마감 ${fmtDay(applyDeadline)}` : ''}
            </p>
            {post.status === 'CLOSED' ? (
              <div style={{
                height: 52, borderRadius: 14, background: '#F1F2F4', color: '#989BA2',
                fontSize: 16, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>마감된 공고</div>
            ) : (
              <a
                href={externalUrl}
                target="_blank"
                rel="noopener noreferrer nofollow"
                style={{
                  height: 52, borderRadius: 14, background: '#171719', color: '#FFFFFF', textDecoration: 'none',
                  fontSize: 16, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                }}
              >
                원문에서 지원하기 <ExternalLink size={17} strokeWidth={2} />
              </a>
            )}
          </div>
        </div>
      )}

      {/* 채팅·지원 버튼: 화면 아래 고정 (비로그인도 눌러서 로그인 시트로) */}
      {!isOwner && !externalUrl && (
        <div style={{
          position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 40,
          background: 'rgba(255,255,255,0.96)', borderTop: '1px solid #F1F2F4',
          WebkitBackdropFilter: 'blur(12px)', backdropFilter: 'blur(12px)',
          padding: '12px 16px calc(env(safe-area-inset-bottom) + 12px)',
        }}>
          <div style={{ display: 'flex', gap: 8, maxWidth: 768, margin: '0 auto' }}>
            <button
              onClick={handleChat}
              disabled={createRoom.isPending || post.status === 'CLOSED'}
              style={{
                flex: 1, height: 52, borderRadius: 14, border: 'none', cursor: post.status === 'CLOSED' ? 'default' : 'pointer',
                background: post.status === 'CLOSED' ? '#F1F2F4' : '#171719', color: post.status === 'CLOSED' ? '#989BA2' : '#FFFFFF',
                fontSize: 16, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
              }}
            >
              {post.status === 'CLOSED' ? '마감된 공고' : <><MessageCircle size={19} strokeWidth={2} /> 채팅하기</>}
            </button>
            {canApply && post.status !== 'CLOSED' && (
              <button
                onClick={() => {
                  if (!user) { setPendingApply(true); useLoginSheet.getState().show('지원하려면 로그인이 필요해요'); return; }
                  if (applied) return;
                  setShowApply(true);
                }}
                disabled={applied}
                aria-label={applied ? '이미 지원한 공고' : '지원하기'}
                style={{
                  flex: 1, height: 52, borderRadius: 14, border: 'none', cursor: applied ? 'default' : 'pointer',
                  background: '#F1F2F4', color: applied ? '#70737C' : '#171719',
                  fontSize: 16, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                }}
              >
                {applied
                  ? <><CheckCircle size={17} strokeWidth={2} /> 지원 완료</>
                  : <><Send size={17} strokeWidth={2} /> 지원하기</>}
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
}

const PAY_LABEL: Record<string, string> = { HOURLY: '시급', PER_SESSION: '회당', MONTHLY: '월급', NEGOTIABLE: '급여' };

function won(n: number) {
  if (n >= 10000) return `${(n / 10000).toFixed(n % 10000 === 0 ? 0 : 1)}만원`;
  return `${n.toLocaleString()}원`;
}

/** 요약 카드 위쪽 작은 글씨: 직접 적은 급여 문구가 있으면 "급여", 아니면 시급·회당·월급 */
function payHeading(post: any): string {
  return post.payText ? '급여' : PAY_LABEL[post.payType] ?? '급여';
}

/** 요약 카드 큰 글씨 */
function payValue(post: any): string {
  if (post.payText) return post.payText;
  if (post.payType === 'NEGOTIABLE') return '협의';
  const min = won(post.payMin);
  return post.payMax && post.payMax !== post.payMin ? `${min} ~ ${won(post.payMax)}` : min;
}

function SummaryCell({ icon: Icon, label, value, divider }: { icon: React.ElementType; label: string; value: string; divider?: boolean }) {
  // 아이콘은 이름 옆에 작게, 값은 칸 왼쪽 끝에서 시작
  return (
    <div style={{ padding: '12px 18px 13px', borderLeft: divider ? '1px solid #E1E2E4' : 'none', minWidth: 0 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 12, fontWeight: 600, color: '#70737C' }}>
        <Icon size={13} strokeWidth={2} color="#70737C" style={{ flexShrink: 0 }} />
        {label}
      </div>
      <div style={{ fontSize: 15, fontWeight: 700, color: '#171719', marginTop: 3, lineHeight: 1.45, wordBreak: 'keep-all' }}>{value}</div>
    </div>
  );
}
