'use client';

import { useMemo, useRef, useState } from 'react';
import { ArrowUp, MessageCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import Avatar from '@/components/common/Avatar';
import { useAddPostComment, useDeletePostComment, usePostComments, type PostComment } from '@/hooks/usePostComments';
import { useAuthStore } from '@/store/auth.store';
import { useLoginSheet } from '@/store/loginSheet.store';

function timeAgo(date: string) {
  const diff = Date.now() - new Date(date).getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return '방금';
  if (min < 60) return `${min}분 전`;
  const hour = Math.floor(min / 60);
  if (hour < 24) return `${hour}시간 전`;
  const day = Math.floor(hour / 24);
  if (day < 7) return `${day}일 전`;
  return new Date(date).toLocaleDateString('ko-KR');
}

/**
 * 공고 공개 문의: 리허설 횟수·곡 수처럼 다른 지원자도 궁금한 질문은 여기서,
 * 금액 조율·연락처 같은 1:1 이야기는 채팅으로.
 */
const COPY = {
  job: {
    guide: '리허설 횟수·곡 수처럼 모두가 궁금한 건 여기서, 금액 조율·연락처는',
    writer: '공고 작성자',
  },
  promo: {
    guide: '공연 시간·이용 방법처럼 모두가 궁금한 건 여기서, 가격 조율·연락처는',
    writer: '작성자',
  },
} as const;

export default function PostInquiries({
  postId, isOwner, variant = 'job',
}: { postId: string; isOwner: boolean; variant?: keyof typeof COPY }) {
  const copy = COPY[variant];
  const { user } = useAuthStore();
  const { data: comments = [], isLoading } = usePostComments(postId);
  const add = useAddPostComment(postId);
  const del = useDeletePostComment(postId);
  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState<{ rootId: string; name: string } | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const threads = useMemo(() => {
    const ids = new Set(comments.map((c) => c.id));
    const replies = new Map<string, PostComment[]>();
    const roots: PostComment[] = [];
    for (const c of comments) {
      if (c.parentId && ids.has(c.parentId)) {
        replies.set(c.parentId, [...(replies.get(c.parentId) ?? []), c]);
      } else {
        roots.push(c);
      }
    }
    return roots.map((root) => ({ root, replies: replies.get(root.id) ?? [] }));
  }, [comments]);

  const visible = comments.filter((c) => !c.isDeleted).length;
  const nameOf = (c: PostComment) => c.author?.nickname ?? '알 수 없음';

  const startReply = (root: PostComment, target: PostComment) => {
    setReplyTo({ rootId: root.id, name: nameOf(target) });
    requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    });
  };

  const resize = (el: HTMLTextAreaElement) => {
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  };

  const submit = () => {
    const content = text.trim();
    if (!content || add.isPending) return;
    const target = replyTo;
    add.mutate(
      { content, parentId: target?.rootId },
      {
        onSuccess: () => {
          setText('');
          setReplyTo(null);
          if (inputRef.current) inputRef.current.style.height = 'auto';
          toast.success(target ? '답글을 달았어요' : '문의를 남겼어요');
        },
        onError: (e: any) => toast.error(e?.response?.data?.message ?? '등록하지 못했어요. 다시 시도해 주세요'),
      },
    );
  };

  const remove = (id: string) => {
    if (!confirm('이 글을 삭제할까요?')) return;
    del.mutate(id, {
      onSuccess: () => toast.success('삭제했어요'),
      onError: () => toast.error('삭제하지 못했어요. 다시 시도해 주세요'),
    });
  };

  const renderOne = (c: PostComment, root: PostComment, isReply: boolean) => {
    if (c.isDeleted) {
      return <div key={c.id} style={{ padding: '10px 0', fontSize: 14, color: '#989BA2' }}>삭제된 문의예요</div>;
    }
    return (
      <div key={c.id} style={{ display: 'flex', gap: 9, padding: '10px 0' }}>
        <Avatar grade={c.author?.noteGrade} score={c.author?.trustScore} size={isReply ? 24 : 28} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#70737C', flexWrap: 'wrap' }}>
            <strong style={{ color: '#37383C', fontWeight: 600 }}>{nameOf(c)}</strong>
            {c.isWriter && (
              <span style={{ fontSize: 10, fontWeight: 600, color: '#fff', background: '#37383C', borderRadius: 5, padding: '1px 5px', lineHeight: '15px' }}>
                {copy.writer}
              </span>
            )}
            <span>· {timeAgo(c.createdAt)}</span>
          </div>
          <p style={{ fontSize: 14, lineHeight: 1.6, color: '#2A2B2F', margin: '3px 0 0', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
            {c.content}
          </p>
          <div style={{ display: 'flex', gap: 14, marginTop: 5, fontSize: 12 }}>
            {user && (
              <button type="button" onClick={() => startReply(root, c)} style={{ color: '#70737C', fontWeight: 500 }}>
                답글 달기
              </button>
            )}
            {(c.isMine || user?.role === 'ADMIN') && (
              <button type="button" onClick={() => remove(c.id)} disabled={del.isPending} style={{ color: '#989BA2' }}>
                삭제
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <section style={{ marginTop: 32 }} aria-labelledby="inquiries-title">
      <h2 id="inquiries-title" style={{ fontSize: 16, fontWeight: 700, color: '#171719', margin: 0 }}>
        공개 문의 {visible > 0 && <span style={{ color: '#70737C', fontWeight: 600 }}>{visible}</span>}
      </h2>
      <p style={{ fontSize: 12, color: '#70737C', margin: '4px 0 10px', lineHeight: 1.5 }}>
        {copy.guide}{' '}
        <MessageCircle size={12} strokeWidth={2} style={{ display: 'inline', verticalAlign: '-2px' }} /> 채팅으로 나눠 주세요.
      </p>

      {/* 입력 */}
      {user ? (
        <div style={{ background: '#fff', border: '1px solid #E1E2E4', borderRadius: 14, padding: 10 }}>
          {replyTo && (
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#70737C', margin: '0 4px 8px' }}>
              <span><strong style={{ color: '#37383C' }}>{replyTo.name}</strong>님에게 답글</span>
              <button type="button" onClick={() => setReplyTo(null)} style={{ color: '#70737C' }}>취소</button>
            </div>
          )}
          <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
            <textarea
              ref={inputRef}
              value={text}
              rows={1}
              maxLength={1000}
              onChange={(e) => { setText(e.target.value); resize(e.target); }}
              placeholder={
                replyTo ? '답글을 입력해 주세요'
                  : isOwner ? '자주 묻는 내용을 미리 적어 두세요'
                    : '궁금한 점을 물어보세요'
              }
              aria-label={replyTo ? `${replyTo.name}님에게 답글 입력` : '문의 입력'}
              style={{
                flex: 1, resize: 'none', minHeight: 40, maxHeight: 120, border: 'none', outline: 'none',
                background: 'transparent', padding: '9px 6px', fontSize: 15, lineHeight: 1.45, color: '#171719',
              }}
            />
            <button
              type="button"
              onClick={submit}
              disabled={!text.trim() || add.isPending}
              aria-label={replyTo ? '답글 등록' : '문의 등록'}
              style={{
                width: 40, height: 40, borderRadius: 20, flex: 'none', display: 'grid', placeItems: 'center',
                background: text.trim() ? '#37383C' : '#D7D8DB', transition: 'background .15s',
              }}
            >
              <ArrowUp size={19} color="#fff" strokeWidth={2.2} />
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => useLoginSheet.getState().show('문의를 남기려면 로그인이 필요해요')}
          style={{
            display: 'flex', alignItems: 'center', width: '100%', height: 44, borderRadius: 14,
            background: '#F4F4F5', padding: '0 16px', fontSize: 14, color: '#70737C', textAlign: 'left',
          }}
        >
          로그인하고 문의 남기기
        </button>
      )}

      {/* 목록 */}
      <div style={{ marginTop: 6 }}>
        {isLoading ? null : threads.length === 0 ? (
          <p style={{ padding: '22px 0', textAlign: 'center', fontSize: 14, color: '#989BA2', margin: 0 }}>
            {isOwner ? '아직 문의가 없어요. 문의가 오면 알림으로 알려 드려요.' : '아직 문의가 없어요. 궁금한 점을 먼저 물어보세요.'}
          </p>
        ) : (
          threads.map(({ root, replies }) => (
            <div key={root.id} style={{ borderBottom: '1px solid #F4F4F5' }}>
              {renderOne(root, root, false)}
              {replies.length > 0 && (
                <div style={{ marginLeft: 13, paddingLeft: 16, borderLeft: '2px solid #EEEFF1', marginBottom: 6 }}>
                  {replies.map((r) => renderOne(r, root, true))}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </section>
  );
}
