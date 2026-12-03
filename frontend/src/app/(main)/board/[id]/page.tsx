'use client';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import SubHeader from '@/components/layout/SubHeader';
import { useMutation } from '@tanstack/react-query';
import Avatar from '@/components/common/Avatar';
import { GradeText } from '@/components/common/GradeStaff';
import { AlertCircle, CheckCircle, Heart } from 'lucide-react';
import toast from 'react-hot-toast';
import { useBoardPost, useDeleteBoardPost, useToggleLike, BOARD_TOPICS } from '@/hooks/useBoard';
import BoardComments from '@/components/board/BoardComments';
import QuoteMark from '@/components/board/QuoteMark';
import { useAuthStore } from '@/store/auth.store';
import apiClient from '@/lib/axios';
import { useLoginSheet } from '@/store/loginSheet.store';

const TITLE: Record<string, string> = {
  FREE:      '라운지',
  ANONYMOUS: '고민상담소',
  NOTICE:    '공지사항',
};

const TOPIC_LABEL: Record<string, string> = Object.fromEntries(BOARD_TOPICS.map((t) => [t.value, t.label]));

function ReportModal({ targetId, targetType, onClose }: { targetId: string; targetType: string; onClose: () => void }) {
  const [reason, setReason] = useState('');
  const [done, setDone] = useState(false);

  const reportMutation = useMutation({
    mutationFn: () => apiClient.post('/reports', { targetId, targetType, reason }),
    onSuccess: () => setDone(true),
  });

  const sheet: React.CSSProperties = {
    width: '100%', maxWidth: 360, background: '#fff', borderRadius: 20, padding: 24,
    boxShadow: '0 16px 40px rgba(0,0,0,0.16)',
  };
  const dim: React.CSSProperties = {
    position: 'fixed', inset: 0, zIndex: 50, display: 'flex', alignItems: 'center', justifyContent: 'center',
    background: 'rgba(23,23,25,0.4)', padding: 16,
  };

  if (done) {
    return (
      <div style={dim}>
        <div style={{ ...sheet, textAlign: 'center', padding: 28 }}>
          <CheckCircle size={44} color="#37383C" strokeWidth={1.8} style={{ margin: '0 auto 12px' }} />
          <h3 style={{ fontSize: 17, fontWeight: 700, color: '#171719', margin: 0 }}>신고했어요</h3>
          <p style={{ fontSize: 14, color: '#70737C', margin: '6px 0 20px' }}>운영자가 확인하고 조치할게요.</p>
          <button onClick={onClose} style={{ width: '100%', height: 48, borderRadius: 12, background: '#37383C', color: '#fff', fontSize: 15, fontWeight: 600 }}>
            확인
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={dim} onClick={onClose}>
      <div style={sheet} onClick={(e) => e.stopPropagation()}>
        <h3 style={{ fontSize: 17, fontWeight: 700, color: '#171719', margin: '0 0 14px' }}>신고하기</h3>
        <textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          rows={4}
          placeholder="신고 사유를 입력해 주세요."
          style={{
            width: '100%', resize: 'none', borderRadius: 12, border: '1px solid #E1E2E4',
            padding: '10px 12px', fontSize: 14, color: '#171719', outline: 'none', marginBottom: 12,
          }}
        />
        {reportMutation.isError && (
          <p style={{ fontSize: 12, color: '#E5484D', margin: '0 0 8px' }}>신고하지 못했어요. 잠시 후 다시 시도해 주세요.</p>
        )}
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={onClose} style={{ flex: 1, height: 46, borderRadius: 12, border: '1px solid #E1E2E4', background: '#fff', fontSize: 14, color: '#37383C' }}>
            취소
          </button>
          <button
            onClick={() => reportMutation.mutate()}
            disabled={!reason.trim() || reportMutation.isPending}
            style={{
              flex: 1, height: 46, borderRadius: 12, fontSize: 14, fontWeight: 600, color: '#fff',
              background: reason.trim() ? '#37383C' : '#D7D8DB',
            }}
          >
            {reportMutation.isPending ? '신고 중...' : '신고하기'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function BoardDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuthStore();
  const { data, isLoading } = useBoardPost(id);
  const deleteMutation = useDeleteBoardPost();
  const toggleLike = useToggleLike();
  const [showReport, setShowReport] = useState(false);
  const [reportTargetId, setReportTargetId] = useState('');
  const [reportType, setReportType] = useState('');

  const openReport = (targetId: string, type: string) => {
    setReportTargetId(targetId);
    setReportType(type);
    setShowReport(true);
  };

  if (isLoading) {
    return (
      <div style={{ maxWidth: 768, margin: '0 auto', padding: '40px 16px', display: 'flex', flexDirection: 'column', gap: 16 }}>
        {[1, 2, 3].map((i) => <div key={i} style={{ height: 80, borderRadius: 12, background: '#F4F4F5', animation: 'pulse 1.5s infinite' }} />)}
      </div>
    );
  }

  if (!data) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '128px 0', color: '#989BA2' }}>
        <p>게시글을 찾을 수 없어요.</p>
        <Link href="/board" style={{ marginTop: 16, color: '#37383C', fontWeight: 600 }}>목록으로</Link>
      </div>
    );
  }

  const { board, comments } = data;
  const isCounsel = board.type === 'ANONYMOUS';
  const isOwner = !!board.isMine;
  const listHref = `/board?type=${board.type === 'ANONYMOUS' ? 'ANONYMOUS' : 'FREE'}`;
  const topic = board.topic ? TOPIC_LABEL[board.topic] : null;

  const handleDelete = () => {
    if (!confirm('이 글을 삭제할까요?')) return;
    deleteMutation.mutate(id, { onSuccess: () => router.push(listHref) });
  };

  const handleLike = () => {
    if (!user) {
      useLoginSheet.getState().show('공감하려면 로그인이 필요해요');
      return;
    }
    toggleLike.mutate(board.id, {
      onError: (e: any) => toast.error(e?.response?.data?.message ?? '잠시 후 다시 시도해 주세요'),
    });
  };

  const metaLine = `${new Date(board.createdAt).toLocaleString('ko-KR', { month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })} · 조회 ${board.viewCount}`;

  const ownerActions = (
    <div style={{ flexShrink: 0 }}>
      {isOwner ? (
        <button onClick={handleDelete} disabled={deleteMutation.isPending} style={{ fontSize: 12, color: '#989BA2' }}>
          삭제
        </button>
      ) : user ? (
        <button onClick={() => openReport(board.id, 'BOARD')} style={{ fontSize: 12, color: '#989BA2', display: 'flex', alignItems: 'center', gap: 3 }}>
          <AlertCircle size={13} strokeWidth={1.8} /> 신고
        </button>
      ) : null}
    </div>
  );

  return (
    <>
      {showReport && (
        <ReportModal targetId={reportTargetId} targetType={reportType} onClose={() => setShowReport(false)} />
      )}

      <SubHeader title={TITLE[board.type] ?? '커뮤니티'} />
      <div style={{ maxWidth: 768, margin: '0 auto', padding: '20px 16px 120px' }}>
        {isCounsel ? (
          <>
            {/* 고민: 따옴표 + 제목, 익명 */}
            <QuoteMark size={40} />
            <h1 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: '#171719', lineHeight: 1.4 }}>{board.title}</h1>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 10, fontSize: 12, color: '#989BA2' }}>
              {board.isSolved && (
                <span style={{ fontSize: 11, fontWeight: 700, color: '#fff', background: '#37383C', borderRadius: 4, padding: '3px 6px', lineHeight: 1 }}>해결됨</span>
              )}
              <span style={{ flex: 1 }}>익명 · {metaLine}</span>
              {ownerActions}
            </div>

            <div style={{ marginTop: 16, background: '#fff', border: '1px solid #F1F2F4', borderRadius: 14, padding: 18 }}>
              <p style={{ margin: 0, fontSize: 15, color: '#2A2B2F', lineHeight: 1.7, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{board.content}</p>
            </div>

            {/* 공감 */}
            <div style={{ display: 'flex', justifyContent: 'center', margin: '16px 0 28px' }}>
              {isOwner ? (
                <span style={{ fontSize: 13, color: '#70737C', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <Heart size={15} strokeWidth={1.8} />{board.likeCount ?? 0}명이 공감했어요
                </span>
              ) : (
                <button
                  type="button"
                  onClick={handleLike}
                  disabled={toggleLike.isPending}
                  aria-pressed={!!board.likedByMe}
                  style={{
                    height: 40, padding: '0 16px', borderRadius: 20, fontSize: 14, fontWeight: 600,
                    display: 'inline-flex', alignItems: 'center', gap: 6,
                    border: `1px solid ${board.likedByMe ? '#37383C' : '#E1E2E4'}`,
                    background: board.likedByMe ? '#37383C' : '#fff',
                    color: board.likedByMe ? '#fff' : '#37383C',
                    transition: 'background .15s',
                  }}
                >
                  <Heart size={16} strokeWidth={2} fill={board.likedByMe ? '#fff' : 'none'} />공감해요 {board.likeCount ?? 0}
                </button>
              )}
            </div>
          </>
        ) : (
          <>
            {/* 라운지: 주제방 · 제목 · 태그 */}
            {topic && (
              <Link href={listHref} style={{
                display: 'inline-block', fontSize: 12, fontWeight: 600, color: '#37383C',
                background: '#F1F2F4', borderRadius: 5, padding: '4px 8px', marginBottom: 8, textDecoration: 'none',
              }}>
                {topic}
              </Link>
            )}
            <h1 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: '#171719', lineHeight: 1.4 }}>{board.title}</h1>

            {board.tags && board.tags.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
                {board.tags.map((tag: string) => (
                  <button
                    key={tag}
                    onClick={() => router.push(`/board?type=${board.type}&tag=${encodeURIComponent(tag)}`)}
                    style={{ background: '#F4F4F5', color: '#70737C', borderRadius: 14, padding: '5px 11px', fontSize: 13, fontWeight: 500 }}
                  >
                    #{tag}
                  </button>
                ))}
              </div>
            )}

            {/* 작성자 */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '16px 0' }}>
              <Avatar grade={board.author?.noteGrade} score={board.author?.trustScore} size={36} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ margin: 0, fontSize: 14, fontWeight: 600, color: '#171719', display: 'flex', alignItems: 'center', gap: 6 }}>
                  {board.author?.nickname ?? '알 수 없음'}
                  {board.author?.noteGrade && (
                    <GradeText grade={board.author.noteGrade} score={board.author.trustScore} style={{ fontSize: 12 }} />
                  )}
                </p>
                <p style={{ margin: '2px 0 0', fontSize: 12, color: '#989BA2' }}>{metaLine}</p>
              </div>
              {ownerActions}
            </div>

            <div style={{ marginBottom: 28, background: '#fff', border: '1px solid #F1F2F4', borderRadius: 14, padding: 18 }}>
              <p style={{ margin: 0, fontSize: 15, color: '#2A2B2F', lineHeight: 1.7, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{board.content}</p>
            </div>
          </>
        )}

        {/* 댓글(답변) + 답글 — 입력창은 화면 아래 고정 */}
        <BoardComments
          boardId={board.id}
          isCounsel={isCounsel}
          isAsker={isOwner}
          isSolved={!!board.isSolved}
          acceptedCommentId={board.acceptedCommentId ?? null}
          comments={comments}
          onReport={(commentId) => openReport(commentId, 'COMMENT')}
        />

        <div style={{ marginTop: 28 }}>
          <Link href={listHref} style={{ fontSize: 14, color: '#70737C' }}>
            ← 목록으로
          </Link>
        </div>
      </div>
    </>
  );
}
