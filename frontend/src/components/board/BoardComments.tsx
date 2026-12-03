'use client';

import { useMemo, useRef, useState } from 'react';
import { ArrowUp, Check } from 'lucide-react';
import toast from 'react-hot-toast';
import Avatar from '@/components/common/Avatar';
import { useAcceptAnswer, useAddComment, useDeleteComment, type BoardComment } from '@/hooks/useBoard';
import { useAuthStore } from '@/store/auth.store';
import { useLoginSheet } from '@/store/loginSheet.store';

/** 답글이 이보다 많으면 처음엔 앞의 2개만 보여 주고 접어 둠 */
const FOLD_OVER = 3;
const FOLD_SHOW = 2;

/** 2분음표·온음표 등급이면 고민상담소에서 "선배 답변" 표시 */
const SENIOR_GRADES = new Set(['HALF', 'WHOLE']);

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

type ReplyTarget = { rootId: string; name: string };

interface Props {
  boardId: string;
  /** 고민상담소 글이면 답변·도움됐어요 모드 */
  isCounsel: boolean;
  /** 내가 쓴 글인지 (서버가 알려 줌) */
  isAsker: boolean;
  isSolved: boolean;
  acceptedCommentId: string | null;
  comments: BoardComment[];
  onReport: (commentId: string) => void;
}

const chipStyle = (dark: boolean): React.CSSProperties => ({
  fontSize: 10, fontWeight: 600, borderRadius: 5, padding: '1px 5px', lineHeight: '15px',
  color: dark ? '#fff' : '#37383C', background: dark ? '#37383C' : '#F1F2F4',
});

export default function BoardComments({ boardId, isCounsel, isAsker, isSolved, acceptedCommentId, comments, onReport }: Props) {
  const { user } = useAuthStore();
  const addComment = useAddComment();
  const deleteComment = useDeleteComment();
  const acceptAnswer = useAcceptAnswer();
  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState<ReplyTarget | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // 원 댓글 + 그 아래 답글로 묶기 (원 댓글을 못 찾는 답글은 맨 바깥에 표시)
  // 고민상담소는 도움된 답변을 맨 위로
  const threads = useMemo(() => {
    const ids = new Set(comments.map((c) => c.id));
    const replies = new Map<string, BoardComment[]>();
    const roots: BoardComment[] = [];
    for (const c of comments) {
      if (c.parentId && ids.has(c.parentId)) {
        const list = replies.get(c.parentId) ?? [];
        list.push(c);
        replies.set(c.parentId, list);
      } else {
        roots.push(c);
      }
    }
    const list = roots.map((root) => ({ root, replies: replies.get(root.id) ?? [] }));
    if (acceptedCommentId) {
      const i = list.findIndex((t) => t.root.id === acceptedCommentId);
      if (i > 0) list.unshift(...list.splice(i, 1));
    }
    return list;
  }, [comments, acceptedCommentId]);

  const visibleCount = comments.filter((c) => !c.isDeleted).length;
  const noun = isCounsel ? '답변' : '댓글';

  const nameOf = (c: BoardComment) => (c.isAnonymous ? '익명' : c.author?.nickname ?? '익명');

  const startReply = (root: BoardComment, target: BoardComment) => {
    setReplyTo({ rootId: root.id, name: nameOf(target) });
    // 키보드가 바로 올라오도록
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const resize = (el: HTMLTextAreaElement) => {
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  };

  const submit = () => {
    const content = text.trim();
    if (!content || addComment.isPending) return;
    const target = replyTo;
    addComment.mutate(
      { boardId, content, parentId: target?.rootId },
      {
        onSuccess: () => {
          setText('');
          setReplyTo(null);
          if (inputRef.current) inputRef.current.style.height = 'auto';
          // 방금 단 답글이 접힌 곳에 숨지 않게
          if (target) setExpanded((prev) => new Set(prev).add(target.rootId));
          toast.success(target ? '답글을 달았어요' : `${noun}을 달았어요`);
        },
        onError: () => toast.error('등록하지 못했어요. 다시 시도해 주세요'),
      },
    );
  };

  const remove = (commentId: string) => {
    if (!confirm(`이 ${noun}을 삭제할까요?`)) return;
    deleteComment.mutate(
      { boardId, commentId },
      {
        onSuccess: () => toast.success('삭제했어요'),
        onError: () => toast.error('삭제하지 못했어요. 다시 시도해 주세요'),
      },
    );
  };

  const accept = (c: BoardComment) => {
    if (!confirm(`${nameOf(c)}님의 답변이 도움됐나요?\n한 번 고르면 바꿀 수 없어요.`)) return;
    acceptAnswer.mutate(
      { boardId, commentId: c.id },
      {
        onSuccess: () => toast.success('고마운 마음을 전했어요'),
        onError: (e: any) => toast.error(e?.response?.data?.message ?? '고르지 못했어요. 다시 시도해 주세요'),
      },
    );
  };

  const renderComment = (c: BoardComment, root: BoardComment, isReply: boolean) => {
    if (c.isDeleted) {
      return (
        <div key={c.id} style={{ padding: '10px 0', fontSize: 14, color: '#989BA2' }}>
          삭제된 {isReply ? '답글' : noun}이에요
        </div>
      );
    }
    const isMine = !!c.isMine;
    const isWriter = !!c.isWriter;
    const isSenior = isCounsel && !isReply && !c.isAnonymous && SENIOR_GRADES.has(c.author?.noteGrade ?? '');
    const canAccept = isCounsel && isAsker && !isSolved && !isReply && !isMine && !isWriter;
    return (
      <div key={c.id} style={{ display: 'flex', gap: 9, padding: '10px 0' }}>
        <Avatar
          grade={c.isAnonymous ? null : c.author?.noteGrade}
          score={c.isAnonymous ? null : c.author?.trustScore}
          size={isReply ? 24 : 28}
        />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#70737C', flexWrap: 'wrap' }}>
            <strong style={{ color: '#37383C', fontWeight: 600 }}>{nameOf(c)}</strong>
            {isWriter && <span style={chipStyle(true)}>{isCounsel ? '글쓴이' : '작성자'}</span>}
            {isSenior && <span style={chipStyle(false)}>선배 답변</span>}
            <span>· {timeAgo(c.createdAt)}</span>
          </div>
          <p style={{ fontSize: 14, lineHeight: 1.6, color: '#2A2B2F', marginTop: 3, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
            {c.content}
          </p>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: 5, fontSize: 12, color: '#70737C' }}>
            {user && (
              <button type="button" onClick={() => startReply(root, c)} style={{ color: '#70737C', fontWeight: 500 }}>
                답글 달기
              </button>
            )}
            {isMine || user?.role === 'ADMIN' ? (
              <button type="button" onClick={() => remove(c.id)} disabled={deleteComment.isPending} style={{ color: '#989BA2' }}>
                삭제
              </button>
            ) : user ? (
              <button type="button" onClick={() => onReport(c.id)} style={{ color: '#989BA2' }}>
                신고
              </button>
            ) : null}
            {canAccept && (
              <button
                type="button"
                onClick={() => accept(c)}
                disabled={acceptAnswer.isPending}
                style={{
                  marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: 4,
                  height: 28, padding: '0 10px', borderRadius: 14,
                  border: '1px solid #37383C', color: '#37383C', fontWeight: 600, background: '#fff',
                }}
              >
                <Check size={13} strokeWidth={2.4} />도움됐어요
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <>
      <section>
        <h2 style={{ fontSize: 14, fontWeight: 700, color: '#171719', margin: '0 0 4px' }}>{noun} {visibleCount}</h2>

        {threads.length === 0 ? (
          <p style={{ padding: '28px 0', textAlign: 'center', fontSize: 14, color: '#989BA2' }}>
            {isCounsel ? '아직 답변이 없어요. 겪어 본 일이라면 먼저 나눠 주세요.' : '아직 댓글이 없어요. 첫 댓글을 남겨 보세요.'}
          </p>
        ) : (
          threads.map(({ root, replies }) => {
            const folded = replies.length > FOLD_OVER && !expanded.has(root.id);
            const shown = folded ? replies.slice(0, FOLD_SHOW) : replies;
            const accepted = isCounsel && root.id === acceptedCommentId;
            return (
              <div
                key={root.id}
                style={accepted ? {
                  border: '1.5px solid #171719', borderRadius: 14, padding: '4px 14px 4px', margin: '8px 0 10px',
                } : { borderBottom: '1px solid #F4F4F5' }}
              >
                {accepted && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12, fontWeight: 700, color: '#171719', paddingTop: 10 }}>
                    <Check size={14} strokeWidth={2.6} />글쓴이가 도움됐다고 했어요
                  </div>
                )}
                {renderComment(root, root, false)}
                {replies.length > 0 && (
                  <div style={{ marginLeft: 13, paddingLeft: 16, borderLeft: '2px solid #EEEFF1', marginBottom: 6 }}>
                    {shown.map((r) => renderComment(r, root, true))}
                    {folded && (
                      <button
                        type="button"
                        onClick={() => setExpanded((prev) => new Set(prev).add(root.id))}
                        style={{ fontSize: 12, fontWeight: 600, color: '#70737C', padding: '4px 0 10px' }}
                      >
                        답글 {replies.length - FOLD_SHOW}개 더 보기
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </section>

      {/* 아래 고정 입력창 (엄지가 닿는 자리) */}
      <div
        style={{
          position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 40,
          background: 'rgba(255,255,255,0.94)',
          backdropFilter: 'blur(16px)', WebkitBackdropFilter: 'blur(16px)',
          borderTop: '1px solid #F1F2F4',
          padding: '10px 12px calc(env(safe-area-inset-bottom) + 10px)',
        }}
      >
        <div style={{ maxWidth: 768, margin: '0 auto' }}>
          {user ? (
            <>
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
                      : !isCounsel ? '댓글을 입력해 주세요'
                        : isAsker ? '익명으로 댓글이 달려요'
                          : '경험을 나눠 주세요 (닉네임으로 답변돼요)'
                  }
                  aria-label={replyTo ? `${replyTo.name}님에게 답글 입력` : `${noun} 입력`}
                  style={{
                    flex: 1, resize: 'none', minHeight: 44, maxHeight: 120,
                    borderRadius: 22, background: '#F4F4F5', border: 'none',
                    padding: '11px 16px', fontSize: 15, lineHeight: 1.45, color: '#171719', outline: 'none',
                  }}
                />
                <button
                  type="button"
                  onClick={submit}
                  disabled={!text.trim() || addComment.isPending}
                  aria-label={replyTo ? '답글 등록' : `${noun} 등록`}
                  style={{
                    width: 44, height: 44, borderRadius: 22, flex: 'none',
                    display: 'grid', placeItems: 'center',
                    background: text.trim() ? '#37383C' : '#D7D8DB', transition: 'background .15s',
                  }}
                >
                  <ArrowUp size={20} color="#fff" strokeWidth={2.2} />
                </button>
              </div>
            </>
          ) : (
            <button
              type="button"
              onClick={() => useLoginSheet.getState().show(`${noun}을 남기려면 로그인이 필요해요`)}
              style={{
                display: 'flex', alignItems: 'center', width: '100%', height: 44, borderRadius: 22,
                background: '#F4F4F5', padding: '0 16px', fontSize: 14, color: '#70737C', textAlign: 'left',
              }}
            >
              로그인하고 {noun} 남기기
            </button>
          )}
        </div>
      </div>
    </>
  );
}
