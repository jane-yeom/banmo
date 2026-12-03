'use client';

import { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useBoardPosts, type BoardPost } from '@/hooks/useBoard';
import { Search, Eye, MessageSquare, ChevronDown, Plus } from 'lucide-react';
import EmptyState from '@/components/common/EmptyState';
import api from '@/lib/axios';

/**
 * 커뮤니티 (시안 B: 세그먼트 · 카드)
 * - 자유/익명은 회색 칸 안 선택 버튼
 * - 검색 옆에 정렬 선택, 카드로 글 구분
 * - 글쓰기는 오른쪽 아래 작은 + 버튼
 */
const TABS = [
  { value: 'FREE',      label: '자유게시판' },
  { value: 'ANONYMOUS', label: '익명게시판' },
] as const;

const TYPE_LABEL: Record<string, string> = {
  FREE:      '자유',
  ANONYMOUS: '익명',
};

const SORTS = [
  { key: 'latest',   label: '최신순' },
  { key: 'popular',  label: '인기순' },
  { key: 'comments', label: '댓글많은순' },
] as const;
type SortKey = typeof SORTS[number]['key'];

/** 본문 미리보기: 태그·줄바꿈 정리 */
function preview(text: string) {
  return (text || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
}

function shortDate(iso: string) {
  const d = new Date(iso);
  return `${d.getMonth() + 1}.${String(d.getDate()).padStart(2, '0')}`;
}

function BoardCard({ post }: { post: BoardPost }) {
  const body = preview(post.content);
  return (
    <Link href={`/board/${post.id}`} style={{ display: 'block', textDecoration: 'none' }}>
      <article style={{
        background: '#FFFFFF', border: '1px solid #E1E2E4', borderRadius: 12,
        padding: '14px 16px',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
          <span style={{
            flexShrink: 0, fontSize: 11, fontWeight: 600, color: '#37383C',
            background: '#F1F2F4', borderRadius: 4, padding: '3px 6px', lineHeight: 1,
          }}>
            {TYPE_LABEL[post.type] ?? post.type}
          </span>
          <h3 style={{
            margin: 0, flex: 1, minWidth: 0, fontSize: 15, fontWeight: 700, color: '#171719',
            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
          }}>
            {post.title}
          </h3>
        </div>

        {body && (
          <p style={{
            margin: '6px 0 0', fontSize: 13, color: '#70737C', lineHeight: 1.5,
            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
          }}>
            {body}
          </p>
        )}

        {post.tags && post.tags.length > 0 && (
          <div style={{ display: 'flex', gap: 4, marginTop: 8, flexWrap: 'wrap' }}>
            {post.tags.map(tag => (
              <span key={tag} style={{
                fontSize: 11, color: '#70737C', background: '#F4F4F5',
                borderRadius: 4, padding: '3px 6px', lineHeight: 1,
              }}>#{tag}</span>
            ))}
          </div>
        )}

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 10, fontSize: 12, color: '#989BA2' }}>
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>
            {post.isAnonymous ? '익명' : (post.author?.nickname ?? '익명')} · {shortDate(post.createdAt)}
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

function BoardContent() {
  const searchParams = useSearchParams();
  const initialType = searchParams.get('type') === 'ANONYMOUS' ? 'ANONYMOUS' : 'FREE';
  const initialTag = searchParams.get('tag') || null;

  const [tab, setTab] = useState<'FREE' | 'ANONYMOUS'>(initialType);
  const [search, setSearch] = useState('');
  const [selectedTag, setSelectedTag] = useState<string | null>(initialTag);
  const [sortBy, setSortBy] = useState<SortKey>('latest');
  const [popularTags, setPopularTags] = useState<any[]>([]);

  useEffect(() => {
    api.get('/board/tags/popular')
      .then(res => setPopularTags(res.data || []))
      .catch(() => {});
  }, []);

  const { data: result, isLoading } = useBoardPosts({
    type: tab,
    tag: selectedTag || undefined,
    sort: sortBy,
    limit: 50,
  });

  const posts = result?.data || [];

  const filtered = search
    ? posts.filter((p) => p.title.includes(search) || p.content.includes(search))
    : posts;

  const tagChip = (active: boolean): React.CSSProperties => ({
    flexShrink: 0, height: 32, padding: '0 12px', borderRadius: 8,
    display: 'inline-flex', alignItems: 'center', gap: 4,
    border: `1px solid ${active ? '#37383C' : '#E1E2E4'}`,
    background: active ? '#37383C' : '#FFFFFF',
    color: active ? '#FFFFFF' : '#37383C',
    fontSize: 13, fontWeight: active ? 600 : 500, cursor: 'pointer',
  });

  return (
    <div style={{ minHeight: '100vh', background: '#F7F7F8', paddingBottom: 96 }}>
      {/* 자유 / 익명 세그먼트 */}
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
                  onClick={() => { setTab(t.value); setSelectedTag(null); }}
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
              {SORTS.map(s => <option key={s.key} value={s.key}>{s.label}</option>)}
            </select>
            <ChevronDown size={16} color="#37383C" style={{ position: 'absolute', right: 10, top: 14, pointerEvents: 'none' }} />
          </div>
        </div>

        {/* 태그 */}
        {popularTags.length > 0 && (
          <div style={{ display: 'flex', gap: 6, overflowX: 'auto', scrollbarWidth: 'none', marginTop: 10, paddingBottom: 2 }}>
            <button onClick={() => setSelectedTag(null)} style={tagChip(!selectedTag)}>전체</button>
            {popularTags.map(tag => {
              const on = selectedTag === tag.name;
              return (
                <button key={tag.name} onClick={() => setSelectedTag(on ? null : tag.name)} style={tagChip(on)}>
                  {tag.name}
                  <span style={{ fontSize: 12, color: on ? 'rgba(255,255,255,0.7)' : '#989BA2' }}>{tag.useCount}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* 게시글 카드 */}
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
                title="게시글이 없어요"
                sub="첫 번째 글을 작성해보세요!"
                href={`/board/write?type=${tab}`}
                btnText="글쓰기"
              />
            </div>
          ) : (
            filtered.map((post) => <BoardCard key={post.id} post={post} />)
          )}
        </div>
      </div>

      {/* 글쓰기: 작은 + 버튼 (하단 탭 위) */}
      <div style={{
        position: 'fixed', left: 0, right: 0, zIndex: 45, pointerEvents: 'none',
        bottom: 'calc(56px + env(safe-area-inset-bottom, 0px) + 16px)',
      }}>
        <div style={{ maxWidth: 600, margin: '0 auto', padding: '0 16px', display: 'flex', justifyContent: 'flex-end' }}>
          <Link
            href={`/board/write?type=${tab}`}
            aria-label="글쓰기"
            style={{
              pointerEvents: 'auto', width: 48, height: 48, borderRadius: 16,
              background: '#37383C', color: '#FFFFFF',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              boxShadow: '0 4px 14px rgba(0,0,0,0.18)',
            }}
          >
            <Plus size={24} strokeWidth={2.2} />
          </Link>
        </div>
      </div>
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
