'use client';

import { useState, useEffect, useRef, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import SubHeader from '@/components/layout/SubHeader';
import { useRequireLogin } from '@/hooks/useRequireLogin';
import { useLeaveConfirm } from '@/hooks/useLeaveConfirm';
import { useCreateBoardPost, BOARD_TOPICS, type BoardTopic } from '@/hooks/useBoard';
import toast from 'react-hot-toast';
import api from '@/lib/axios';
import { X } from 'lucide-react';

// 자유/익명 임시저장을 따로 둠 (익명으로 쓰던 글이 실명 글쓰기에 채워지지 않게)
const draftKey = (type: string) => `draft_board_${type === 'ANONYMOUS' ? 'ANONYMOUS' : 'FREE'}`;

function readDraft(type: string): { title?: string; content?: string; tags?: string[]; topic?: BoardTopic | null } {
  if (typeof window === 'undefined') return {};
  try {
    // 예전 공용 임시저장(draft_board)은 어느 게시판 글인지 몰라 버림
    localStorage.removeItem('draft_board');
    return JSON.parse(localStorage.getItem(draftKey(type)) || '{}');
  } catch {
    return {};
  }
}

function WriteBoardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const type = searchParams.get('type') || 'FREE';
  const ready = useRequireLogin();
  const createPost = useCreateBoardPost();

  const [title, setTitle] = useState<string>(() => readDraft(type).title || '');
  const [content, setContent] = useState<string>(() => readDraft(type).content || '');
  const [draftSaved, setDraftSaved] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [tagInput, setTagInput] = useState('');
  const [tags, setTags] = useState<string[]>(() => readDraft(type).tags || []);
  const [topic, setTopic] = useState<BoardTopic | null>(() => readDraft(type).topic ?? null);
  const [tagSuggestions, setTagSuggestions] = useState<string[]>([]);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      try {
        localStorage.setItem(draftKey(type), JSON.stringify({ title, content, tags, topic }));
        setDraftSaved(true);
        setTimeout(() => setDraftSaved(false), 2000);
      } catch {}
    }, 2000);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [title, content, tags, topic, type]);

  const isAnonymous = type === 'ANONYMOUS';
  const pageTitle = isAnonymous ? '고민 쓰기' : '라운지 글쓰기';

  const handleTagInput = async (val: string) => {
    setTagInput(val);
    const q = val.startsWith('#') ? val.slice(1) : val;
    if (q.length >= 1) {
      try {
        const res = await api.get(`/board/tags/search?q=${encodeURIComponent(q)}`);
        setTagSuggestions((res.data || []).map((t: any) => t.name));
      } catch {
        setTagSuggestions([]);
      }
    } else {
      setTagSuggestions([]);
    }
  };

  const addTag = (tag: string) => {
    const cleaned = tag.replace(/^#/, '').trim();
    if (!cleaned) return;
    if (tags.includes(cleaned)) { setTagInput(''); setTagSuggestions([]); return; }
    if (tags.length >= 5) { toast.error('태그는 최대 5개까지 가능합니다'); return; }
    if (cleaned.length > 20) { toast.error('태그는 20자 이하로 입력해주세요'); return; }
    setTags(prev => [...prev, cleaned]);
    setTagInput('');
    setTagSuggestions([]);
  };

  const removeTag = (tag: string) => {
    setTags(prev => prev.filter(t => t !== tag));
  };

  const submittingRef = useRef<boolean>(false);
  const dirty = !!(title.trim() || content.trim());
  const goBack = useLeaveConfirm(dirty && !createPost.isPending);

  const handleSubmit = () => {
    if (submittingRef.current) return;
    if (!title.trim() || !content.trim()) {
      toast.error(isAnonymous ? '고민 제목과 내용을 입력해 주세요.' : '제목과 내용을 입력해 주세요.');
      return;
    }
    if (!isAnonymous && !topic) {
      toast.error('주제방을 골라 주세요.');
      return;
    }
    submittingRef.current = true;
    createPost.mutate(
      isAnonymous
        ? { type, title, content, isAnonymous }
        : { type, title, content, isAnonymous, tags, topic: topic ?? undefined },
      {
        onSuccess: (res) => {
          localStorage.removeItem(draftKey(type));
          const id = res.data?.id || res.data?.data?.id || res.data?.board?.id;
          if (id) {
            router.replace(`/board/${id}`);
          } else {
            router.replace(`/board?type=${type}`);
          }
        },
        onError: (error: any) => {
          submittingRef.current = false;
          const msg = error?.response?.data?.message || '게시글 등록에 실패했습니다.';
          toast.error(Array.isArray(msg) ? msg.join(', ') : msg);
        },
      },
    );
  };

  if (!ready) return null;

  return (
    <div style={{ maxWidth: 600, margin: '0 auto', background: 'white', minHeight: '100vh' }}>
      <SubHeader
        title={pageTitle}
        onBack={goBack}
        rightElement={
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {draftSaved && <span style={{ fontSize: 11, color: '#9CA3AF' }}>초안 저장됨</span>}
            <button
              onClick={handleSubmit}
              disabled={createPost.isPending}
              style={{
                padding: '8px 18px',
                background: createPost.isPending ? '#F4F4F5' : '#37383C',
                color: createPost.isPending ? '#C2C4C8' : '#FFFFFF', border: 'none',
                borderRadius: 99, fontSize: 14,
                fontWeight: 700, cursor: createPost.isPending ? 'not-allowed' : 'pointer',
              }}>
              {createPost.isPending ? '등록 중...' : isAnonymous ? '고민 올리기' : '등록'}
            </button>
          </div>
        }
      />

      <div style={{ padding: '20px 16px 100px', display: 'flex', flexDirection: 'column', gap: 16 }}>

        {isAnonymous ? (
          <div style={{ background: '#F7F7F8', borderRadius: 12, padding: '12px 14px' }}>
            <p style={{ fontSize: 13, color: '#37383C', margin: 0, lineHeight: 1.6 }}>
              익명으로 올라가요. 닉네임·등급·프로필은 보이지 않고, 신고된 글만 운영자가 확인해요.
            </p>
          </div>
        ) : (
          /* 라운지 주제방 */
          <div>
            <label style={{ fontSize: 13, fontWeight: 700, color: '#444', display: 'block', marginBottom: 8 }}>
              주제방 <span style={{ color: '#1C1C1C' }}>*</span>
            </label>
            <div role="radiogroup" aria-label="주제방" style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {BOARD_TOPICS.map((t) => {
                const on = topic === t.value;
                return (
                  <button
                    key={t.value}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => setTopic(t.value)}
                    style={{
                      height: 36, padding: '0 14px', borderRadius: 18, cursor: 'pointer',
                      border: `1px solid ${on ? '#37383C' : '#E1E2E4'}`,
                      background: on ? '#37383C' : '#fff',
                      color: on ? '#fff' : '#37383C', fontSize: 14, fontWeight: on ? 600 : 500,
                    }}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 제목 */}
        <div>
          <label style={{ fontSize: 13, fontWeight: 700, color: '#444', display: 'block', marginBottom: 8 }}>
            제목 <span style={{ color: '#1C1C1C' }}>*</span>
          </label>
          <input
            value={title}
            onChange={e => setTitle(e.target.value)}
            placeholder={isAnonymous ? '어떤 고민인지 한 줄로 적어 주세요' : '제목을 입력해주세요'}
            maxLength={100}
            style={{
              width: '100%', padding: '12px 14px',
              border: '1.5px solid #EAEBEC', borderRadius: 12,
              fontSize: 15, outline: 'none', boxSizing: 'border-box',
            }}
          />
        </div>

        {/* 내용 */}
        <div>
          <label style={{ fontSize: 13, fontWeight: 700, color: '#444', display: 'block', marginBottom: 8 }}>
            내용 <span style={{ color: '#1C1C1C' }}>*</span>
          </label>
          <textarea
            value={content}
            onChange={e => setContent(e.target.value)}
            placeholder={isAnonymous ? '상황을 편하게 털어놓아 주세요. 겪어 본 선배들이 답해 줄 거예요.' : '내용을 입력해주세요'}
            rows={12}
            style={{
              width: '100%', padding: '12px 14px',
              border: '1.5px solid #EAEBEC', borderRadius: 12,
              fontSize: 15, outline: 'none',
              resize: 'none', boxSizing: 'border-box',
              lineHeight: 1.6,
            }}
          />
        </div>

        {/* 태그 (라운지만) */}
        {!isAnonymous && (
        <div>
          <label style={{ fontSize: 13, fontWeight: 700, color: '#444', display: 'block', marginBottom: 8 }}>
            태그
            <span style={{ fontSize: 11, color: '#9CA3AF', fontWeight: 400, marginLeft: 6 }}>
              최대 5개, # 없이 입력
            </span>
          </label>

          {tags.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
              {tags.map(tag => (
                <div key={tag} style={{
                  display: 'flex', alignItems: 'center', gap: 4,
                  background: '#EAEBEC', color: '#171719',
                  borderRadius: 99, padding: '5px 12px',
                  fontSize: 13, fontWeight: 500,
                }}>
                  <span>#</span>{tag}
                  <button onClick={() => removeTag(tag)} aria-label={`${tag} 태그 지우기`} style={{
                    background: 'none', border: 'none',
                    cursor: 'pointer', padding: 2, margin: -2,
                    display: 'flex', color: '#70737C',
                  }}>
                    <X size={14} strokeWidth={2.2} />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div style={{ position: 'relative' }}>
            <div style={{
              display: 'flex', alignItems: 'center', gap: 8,
              border: '1.5px solid #EAEBEC', borderRadius: 12,
              padding: '0 14px', background: 'white',
            }}>
              <span style={{ color: '#9CA3AF', fontSize: 16, fontWeight: 600 }}>#</span>
              <input
                value={tagInput}
                onChange={e => handleTagInput(e.target.value)}
                onKeyDown={e => {
                  if ((e.key === 'Enter' || e.key === ' ') && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    addTag(tagInput);
                  }
                }}
                placeholder="태그 입력 후 Enter (예: 반주비, 콩쿠르)"
                maxLength={20}
                style={{
                  flex: 1, border: 'none', outline: 'none',
                  fontSize: 14, padding: '12px 0',
                  background: 'transparent',
                }}
              />
              {tagInput && (
                <button onClick={() => addTag(tagInput)} style={{
                  background: '#37383C', color: '#FFFFFF',
                  border: 'none', borderRadius: 6,
                  padding: '4px 10px', fontSize: 12,
                  fontWeight: 600, cursor: 'pointer',
                }}>
                  추가
                </button>
              )}
            </div>

            {tagSuggestions.length > 0 && (
              <div style={{
                position: 'absolute', top: '100%', left: 0, right: 0,
                background: 'white', border: '1px solid #EAEBEC',
                borderRadius: 10, zIndex: 50, marginTop: 4,
                boxShadow: '0 4px 16px rgba(0,0,0,0.08)',
                overflow: 'hidden',
              }}>
                {tagSuggestions.map(tag => (
                  <div key={tag}
                    onClick={() => addTag(tag)}
                    style={{
                      padding: '10px 14px', cursor: 'pointer',
                      fontSize: 14, display: 'flex',
                      alignItems: 'center', gap: 6,
                      borderBottom: '0.5px solid #F7F7F8',
                    }}>
                    <span style={{ color: '#9CA3AF' }}>#</span>
                    {tag}
                  </div>
                ))}
              </div>
            )}
          </div>

          <p style={{ fontSize: 11, color: '#9CA3AF', marginTop: 6 }}>
            Enter 또는 스페이스바로 태그 추가, 최대 5개
          </p>
        </div>
        )}

        {isAnonymous && (
          <p style={{ fontSize: 12, color: '#70737C', margin: 0, lineHeight: 1.6 }}>
            혼자 감당하기 힘들 만큼 괴롭다면 지금 바로 도움을 받을 수 있어요.
            {' '}자살예방상담 <a href="tel:109" style={{ color: '#37383C', fontWeight: 600 }}>109</a>
            {' '}· 정신건강상담 <a href="tel:15770199" style={{ color: '#37383C', fontWeight: 600 }}>1577-0199</a>
          </p>
        )}
      </div>
    </div>
  );
}

export default function WriteBoardPage() {
  return (
    <Suspense fallback={
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <p style={{ color: '#9CA3AF', fontSize: 14 }}>로딩 중...</p>
      </div>
    }>
      <WriteBoardContent />
    </Suspense>
  );
}
