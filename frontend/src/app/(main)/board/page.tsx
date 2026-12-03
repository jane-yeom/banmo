'use client';

import { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  useBoardPosts, useTopicSummary, BOARD_TOPICS,
  type BoardPost, type BoardTopic,
} from '@/hooks/useBoard';
import { Search, Eye, MessageSquare, ChevronDown, PenLine, Send, Heart } from 'lucide-react';
import EmptyState from '@/components/common/EmptyState';
import QuoteMark from '@/components/board/QuoteMark';
import { GradeText } from '@/components/common/GradeStaff';
import api from '@/lib/axios';

/**
 * 커뮤니티
 * - 라운지(FREE): 주제방 칩 + 카드. 닉네임·등급이 보이는 동료 커뮤니티
 * - 고민상담소(ANONYMOUS): 이름 없이 묻고 선배가 답하는 Q&A. 답변 상태로 나눠 봄
 */
const TABS = [
  { value: 'FREE',      label: '라운지' },
  { value: 'ANONYMOUS', label: '고민상담소' },
] as const;
type Tab = typeof TABS[number]['value'];

const TOPIC_LABEL: Record<string, string> = Object.fromEntries(BOARD_TOPICS.map((t) => [t.value, t.label]));

const SORTS = [
  { key: 'latest',   label: '최신순' },
  { key: 'popular',  label: '인기순' },
  { key: 'comments', label: '댓글많은순' },
] as const;
type SortKey = typeof SORTS[number]['key'];

/** 고민상담소 정렬 */
const COUNSEL_SORTS = [
  { key: 'latest', label: '최신순' },
  { key: 'views',  label: '조회순' },
  { key: 'likes',  label: '공감순' },
] as const;
type CounselSortKey = typeof COUNSEL_SORTS[number]['key'];

/** 본문 미리보기: 태그·줄바꿈 정리 */
function preview(text: string) {
  return (text || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
}

function shortDate(iso: string) {
  const d = new Date(iso);
  return `${d.getMonth() + 1}.${String(d.getDate()).padStart(2, '0')}`;
}

const ellipsis: React.CSSProperties = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' };

/** 라운지 카드: 주제방 · 제목 · 미리보기 · 닉네임+등급 */
function LoungeCard({ post }: { post: BoardPost }) {
  const body = preview(post.content);
  const topic = post.topic ? TOPIC_LABEL[post.topic] : null;
  return (
    <Link href={`/board/${post.id}`} style={{ display: 'block', textDecoration: 'none' }}>
      <article style={{ background: '#FFFFFF', border: '1px solid #E1E2E4', borderRadius: 12, padding: '14px 16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
          {topic && (
            <span style={{
              flexShrink: 0, fontSize: 11, fontWeight: 600, color: '#37383C',
              background: '#F1F2F4', borderRadius: 4, padding: '3px 6px', lineHeight: 1,
            }}>
              {topic}
            </span>
          )}
          <h3 style={{ margin: 0, flex: 1, minWidth: 0, fontSize: 15, fontWeight: 700, color: '#171719', ...ellipsis }}>
            {post.title}
          </h3>
        </div>

        {body && <p style={{ margin: '6px 0 0', fontSize: 13, color: '#70737C', lineHeight: 1.5, ...ellipsis }}>{body}</p>}

        {post.tags && post.tags.length > 0 && (
          <div style={{ display: 'flex', gap: 4, marginTop: 8, flexWrap: 'wrap' }}>
            {post.tags.map((tag) => (
              <span key={tag} style={{ fontSize: 11, color: '#70737C', background: '#F4F4F5', borderRadius: 4, padding: '3px 6px', lineHeight: 1 }}>
                #{tag}
              </span>
            ))}
          </div>
        )}

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 10, fontSize: 12, color: '#989BA2' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, minWidth: 0, flex: 1 }}>
            <span style={{ color: '#37383C', fontWeight: 600, ...ellipsis }}>{post.author?.nickname ?? '알 수 없음'}</span>
            {post.author?.noteGrade && (
              <GradeText grade={post.author.noteGrade} score={post.author.trustScore} style={{ fontSize: 11, flexShrink: 0 }} />
            )}
            <span style={{ flexShrink: 0 }}>· {shortDate(post.createdAt)}</span>
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, flexShrink: 0 }}>
            <Eye size={13} strokeWidth={1.8} />{post.viewCount ?? 0}
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, flexShrink: 0, color: '#37383C', fontWeight: 600 }}>
            <MessageSquare size={13} strokeWidth={1.8} />{post.commentCount ?? 0}
          </span>
        </div>
      </article>
    </Link>
  );
}

/** 고민 카드: 따옴표 · 제목 · 미리보기 · 답변 수 · 조회 · 공감 */
function CounselCard({ post }: { post: BoardPost }) {
  const body = preview(post.content);
  const answers = post.commentCount ?? 0;
  return (
    <Link href={`/board/${post.id}`} style={{ display: 'block', textDecoration: 'none' }}>
      <article style={{ background: '#FFFFFF', border: '1px solid #E1E2E4', borderRadius: 12, padding: '14px 16px' }}>
        <div>
          <QuoteMark />
          <div>
            <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: '#171719', lineHeight: 1.45 }}>
              {post.title}
            </h3>
            {body && (
              <p style={{
                margin: '4px 0 0', fontSize: 13, color: '#70737C', lineHeight: 1.5,
                display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden',
              }}>{body}</p>
            )}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 10, fontSize: 12, color: '#989BA2', flexWrap: 'wrap' }}>
              {post.isSolved ? (
                <span style={{ fontSize: 11, fontWeight: 700, color: '#fff', background: '#37383C', borderRadius: 4, padding: '3px 6px', lineHeight: 1 }}>
                  해결됨
                </span>
              ) : null}
              {answers === 0 ? (
                <span style={{ color: '#70737C' }}>아직 답변 없음</span>
              ) : (
                <span style={{ color: '#37383C', fontWeight: 600 }}>답변 {answers}</span>
              )}
              <span>· {shortDate(post.createdAt)}</span>
              <span style={{ marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                  <Eye size={13} strokeWidth={1.8} />{post.viewCount ?? 0}
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                  <Heart size={13} strokeWidth={1.8} />{post.likeCount ?? 0}
                </span>
              </span>
            </div>
          </div>
        </div>
      </article>
    </Link>
  );
}

/**
 * 고민상담소 "털어놓기": 하단바 위에 떠 있는 쪽지 모양 한 줄 버튼
 * (줄 쳐진 종이 + 접힌 모서리, 오른쪽 보내기)
 */
function ConfideButton() {
  return (
    <div style={{
      position: 'fixed', left: 16, right: 16, zIndex: 45,
      bottom: 'calc(env(safe-area-inset-bottom, 0px) + 86px)',
      pointerEvents: 'none',
    }}>
      <Link
        href="/write/board?type=ANONYMOUS"
        aria-label="고민 털어놓기 (이름 없이 올라가요)"
        style={{
          pointerEvents: 'auto', position: 'relative', overflow: 'hidden',
          maxWidth: 440, margin: '0 auto', height: 58, borderRadius: '8px 18px 8px 8px',
          display: 'flex', alignItems: 'center', gap: 12, padding: '0 8px 0 16px',
          textDecoration: 'none', color: '#171719',
          background: '#FFFFFF',
          backgroundImage: 'repeating-linear-gradient(to bottom, transparent 0 18px, #F1F2F4 18px 19px)',
          backgroundPosition: '0 9px',
          boxShadow: '0 10px 24px rgba(0,0,0,0.12), 0 0 0 1px rgba(0,0,0,0.06)',
        }}
      >
        <PenLine size={20} strokeWidth={1.8} color="#37383C" style={{ flexShrink: 0 }} />
        <span style={{ flex: 1, minWidth: 0 }}>
          <b style={{ display: 'block', fontSize: 15, fontWeight: 700 }}>털어놓기</b>
          <small style={{ display: 'block', fontSize: 11, color: '#989BA2', marginTop: 1 }}>이름 없이 보내져요</small>
        </span>
        <span style={{
          flexShrink: 0, width: 40, height: 40, borderRadius: 12, background: '#F1F2F4',
          display: 'grid', placeItems: 'center',
        }}>
          <Send size={18} strokeWidth={1.9} color="#37383C" />
        </span>
        {/* 접힌 모서리 */}
        <span aria-hidden style={{
          position: 'absolute', right: 0, top: 0, width: 18, height: 18,
          background: 'linear-gradient(225deg, #F7F7F8 50%, #E1E2E4 50%)',
        }} />
      </Link>
    </div>
  );
}

function BoardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialType: Tab = searchParams.get('type') === 'ANONYMOUS' ? 'ANONYMOUS' : 'FREE';
  const initialTag = searchParams.get('tag') || null;

  const [tab, setTab] = useState<Tab>(initialType);
  const [search, setSearch] = useState('');
  const [selectedTag, setSelectedTag] = useState<string | null>(initialTag);
  const [topic, setTopic] = useState<BoardTopic | null>(null);
  const [counselSort, setCounselSort] = useState<CounselSortKey>('latest');
  const [sortBy, setSortBy] = useState<SortKey>('latest');
  const [popularTags, setPopularTags] = useState<any[]>([]);
  const isCounsel = tab === 'ANONYMOUS';

  useEffect(() => {
    api.get('/board/tags/popular')
      .then((res) => setPopularTags(res.data || []))
      .catch(() => {});
  }, []);

  const { data: topicSummary } = useTopicSummary();
  const recentOf = (t: BoardTopic) => topicSummary?.find((s) => s.topic === t)?.recent ?? 0;

  const { data: result, isLoading } = useBoardPosts({
    type: tab,
    tag: !isCounsel ? selectedTag || undefined : undefined,
    topic: !isCounsel ? topic || undefined : undefined,
    sort: isCounsel ? counselSort : sortBy,
    limit: 50,
  });

  const posts = result?.data || [];
  const filtered = search
    ? posts.filter((p) => p.title.includes(search) || p.content.includes(search))
    : posts;

  const chip = (active: boolean): React.CSSProperties => ({
    flexShrink: 0, height: 32, padding: '0 12px', borderRadius: 8,
    display: 'inline-flex', alignItems: 'center', gap: 4,
    border: `1px solid ${active ? '#37383C' : '#E1E2E4'}`,
    background: active ? '#37383C' : '#FFFFFF',
    color: active ? '#FFFFFF' : '#37383C',
    fontSize: 13, fontWeight: active ? 600 : 500, cursor: 'pointer', whiteSpace: 'nowrap',
  });
  const chipCount = (active: boolean): React.CSSProperties => ({ fontSize: 12, color: active ? 'rgba(255,255,255,0.7)' : '#989BA2' });

  const switchTab = (t: Tab) => {
    setTab(t);
    setSelectedTag(null);
    setTopic(null);
    // 주소에도 남겨서 글쓰기(+)·뒤로가기가 같은 게시판을 따라가게
    router.replace(`/board?type=${t}`, { scroll: false });
  };

  const emptyText = isCounsel
    ? { title: '아직 올라온 고민이 없어요', sub: '고민이 있다면 편하게 털어놓아 보세요.' }
    : { title: '게시글이 없어요', sub: '첫 번째 글을 작성해보세요!' };

  return (
    <div style={{ minHeight: '100vh', background: '#F7F7F8', paddingBottom: isCounsel ? 170 : 96 }}>
      {/* 라운지 / 고민상담소 세그먼트 */}
      <div className="sticky top-16 z-40" style={{ background: '#FFFFFF', borderBottom: '1px solid #F1F2F4' }}>
        <div style={{ maxWidth: 600, margin: '0 auto', padding: '12px 16px' }}>
          <div role="tablist" style={{ display: 'flex', background: '#F1F2F4', borderRadius: 10, padding: 4 }}>
            {TABS.map((t) => {
              const on = tab === t.value;
              return (
                <button
                  key={t.value}
                  role="tab"
                  aria-selected={on}
                  onClick={() => switchTab(t.value)}
                  style={{
                    flex: 1, height: 36, border: 'none', borderRadius: 8, cursor: 'pointer',
                    background: on ? '#FFFFFF' : 'transparent',
                    boxShadow: on ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                    color: on ? '#171719' : '#70737C',
                    fontSize: 14, fontWeight: on ? 700 : 500,
                    transition: 'background .15s',
                  }}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div style={{ maxWidth: 600, margin: '0 auto', padding: '12px 16px 0' }}>
        {isCounsel ? (
          <>
            {/* 고민상담소 소개 (털어놓기 버튼은 아래에 떠 있음) */}
            <div style={{ padding: '4px 2px 0' }}>
              <div style={{ fontSize: 18, fontWeight: 700, color: '#171719' }}>혼자 끙끙대지 마세요</div>
              <p style={{ margin: '3px 0 0', fontSize: 13, color: '#70737C' }}>
                이름 없이 묻고, 먼저 겪은 선배가 답해요
              </p>
            </div>

            {/* 정렬 */}
            <div role="radiogroup" aria-label="정렬" style={{ display: 'flex', gap: 6, marginTop: 12 }}>
              {COUNSEL_SORTS.map((s) => {
                const on = counselSort === s.key;
                return (
                  <button key={s.key} role="radio" aria-checked={on} onClick={() => setCounselSort(s.key)} style={chip(on)}>
                    {s.label}
                  </button>
                );
              })}
            </div>
          </>
        ) : (
          <>
            {/* 검색 + 정렬 */}
            <div style={{ display: 'flex', gap: 8 }}>
              <label style={{
                flex: 1, minWidth: 0, height: 44, display: 'flex', alignItems: 'center', gap: 8,
                background: '#FFFFFF', border: '1px solid #E1E2E4', borderRadius: 10, padding: '0 12px',
              }}>
                <Search size={17} color="#989BA2" strokeWidth={1.8} />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="제목 또는 내용 검색"
                  style={{ flex: 1, minWidth: 0, border: 'none', outline: 'none', fontSize: 14, color: '#171719', background: 'transparent' }}
                />
              </label>
              <div style={{ position: 'relative', flexShrink: 0 }}>
                <select
                  aria-label="정렬"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortKey)}
                  style={{
                    height: 44, appearance: 'none', WebkitAppearance: 'none',
                    background: '#FFFFFF', border: '1px solid #E1E2E4', borderRadius: 10,
                    padding: '0 32px 0 12px', fontSize: 14, fontWeight: 600, color: '#37383C', cursor: 'pointer',
                  }}
                >
                  {SORTS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
                </select>
                <ChevronDown size={16} color="#37383C" style={{ position: 'absolute', right: 10, top: 14, pointerEvents: 'none' }} />
              </div>
            </div>

            {/* 주제방 */}
            <div aria-label="주제방" style={{ display: 'flex', gap: 6, overflowX: 'auto', scrollbarWidth: 'none', marginTop: 10, paddingBottom: 2 }}>
              <button onClick={() => setTopic(null)} style={chip(!topic)}>전체</button>
              {BOARD_TOPICS.map((t) => {
                const on = topic === t.value;
                const recent = recentOf(t.value);
                return (
                  <button key={t.value} onClick={() => setTopic(on ? null : t.value)} style={chip(on)}>
                    {t.label}
                    {recent > 0 && <span style={chipCount(on)}>새 글 {recent}</span>}
                  </button>
                );
              })}
            </div>

            {/* 인기 태그 */}
            {popularTags.length > 0 && (
              <div style={{ display: 'flex', gap: 6, overflowX: 'auto', scrollbarWidth: 'none', marginTop: 8, paddingBottom: 2 }}>
                {popularTags.map((tag) => {
                  const on = selectedTag === tag.name;
                  return (
                    <button
                      key={tag.name}
                      onClick={() => setSelectedTag(on ? null : tag.name)}
                      style={{
                        flexShrink: 0, height: 28, padding: '0 10px', borderRadius: 14, cursor: 'pointer',
                        border: 'none', background: on ? '#37383C' : '#F1F2F4',
                        color: on ? '#fff' : '#70737C', fontSize: 12, fontWeight: on ? 600 : 500,
                      }}
                    >
                      #{tag.name}
                    </button>
                  );
                })}
              </div>
            )}
          </>
        )}

        {/* 글 목록 */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
          {isLoading ? (
            Array.from({ length: 5 }).map((_, i) => (
              <div key={i} style={{ background: '#FFFFFF', border: '1px solid #E1E2E4', borderRadius: 12, padding: '16px' }}>
                <div style={{ height: 14, width: '60%', background: '#F4F4F5', borderRadius: 4, marginBottom: 10, animation: 'pulse 1.5s infinite' }} />
                <div style={{ height: 11, width: '85%', background: '#F4F4F5', borderRadius: 4, marginBottom: 10, animation: 'pulse 1.5s infinite' }} />
                <div style={{ height: 10, width: '35%', background: '#F4F4F5', borderRadius: 4, animation: 'pulse 1.5s infinite' }} />
              </div>
            ))
          ) : filtered.length === 0 ? (
            <div style={{ background: '#FFFFFF', border: '1px solid #E1E2E4', borderRadius: 12 }}>
              <EmptyState
                title={emptyText.title}
                sub={emptyText.sub}
                href={`/write/board?type=${tab}`}
                btnText={isCounsel ? '고민 쓰기' : '글쓰기'}
              />
            </div>
          ) : (
            filtered.map((post) => (isCounsel ? <CounselCard key={post.id} post={post} /> : <LoungeCard key={post.id} post={post} />))
          )}
        </div>
      </div>

      {isCounsel && <ConfideButton />}
    </div>
  );
}

export default function BoardPage() {
  return (
    <Suspense fallback={
      <div style={{ minHeight: '100vh', background: '#F7F7F8', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ fontSize: 14, color: '#989BA2' }}>로딩 중...</div>
      </div>
    }>
      <BoardContent />
    </Suspense>
  );
}
