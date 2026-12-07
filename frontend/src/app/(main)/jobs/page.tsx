'use client';

import { useState, useEffect, useRef, useCallback, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import PostCard from '@/components/common/PostCard';
import { SlidersHorizontal } from 'lucide-react';
import InstrumentSelect from '@/components/common/InstrumentSelect';
import apiClient from '@/lib/axios';
import { Post } from '@/types';
import EmptyState from '@/components/common/EmptyState';
import { useQuery } from '@tanstack/react-query';
import AuditionList from '@/components/audition/AuditionList';
import { Audition } from '@/lib/audition';
import { OFFER_CATEGORIES, SEEK_CATEGORIES, toHashtag } from '@/constants/jobCategories';

// 공고 분류: 모집중이에요(구하는 글) / 일자리구해요(하겠다는 글) / 오디션(합창단 오디션 반주자 찾기)
type PostType = 'all' | 'offer' | 'seek';
type JobType = PostType | 'audition';
// 세부 분류는 constants/jobCategories.ts 한곳에서 관리 (목록 칩은 이름표를 씀)
const OFFER_TABS = OFFER_CATEGORIES.map(c => ({ value: c.value, label: c.badge }));
const SEEK_TABS = SEEK_CATEGORIES.map(c => ({ value: c.value, label: c.badge }));
const TYPE_TABS: { value: JobType; label: string }[] = [
  { value: 'all',   label: '전체' },
  { value: 'offer', label: '모집중이에요' },
  { value: 'seek',  label: '일자리구해요' },
];
/** 접수 중인 오디션이 있을 때만 붙는 탭 */
const AUDITION_TAB = { value: 'audition' as const, label: '오디션' };
const SUB_TABS: Record<PostType, { value: string; label: string }[]> = {
  // 전체 보기에서는 기타 칩을 하나로 합침 (구해요 기타 + 할게요 기타)
  all: [
    ...OFFER_TABS.filter(t => t.value !== 'ETC'),
    ...SEEK_TABS.filter(t => t.value !== 'SEEK_ETC'),
    { value: 'ETC,SEEK_ETC', label: '기타' },
  ],
  offer: OFFER_TABS,
  seek: SEEK_TABS,
};
/** 분류 전체를 볼 때 보내는 카테고리 목록 (홍보 글이 섞이지 않게) */
const TYPE_CATEGORIES: Record<PostType, string> = {
  all: [...OFFER_TABS, ...SEEK_TABS].map(t => t.value).join(','),
  offer: OFFER_TABS.map(t => t.value).join(','),
  seek: SEEK_TABS.map(t => t.value).join(','),
};

const REGIONS = ['서울', '경기', '인천', '부산', '대구', '광주', '대전', '울산'];

function SkeletonCard() {
  return (
    <div style={{
      background: 'white', borderRadius: 12,
      padding: '14px', marginBottom: 10,
      border: '0.5px solid #EAEBEC',
    }}>
      <div style={{ height: 14, width: '30%', background: '#F7F7F8', borderRadius: 6, marginBottom: 8, animation: 'pulse 1.5s infinite' }} />
      <div style={{ height: 16, width: '80%', background: '#F7F7F8', borderRadius: 6, marginBottom: 8, animation: 'pulse 1.5s infinite' }} />
      <div style={{ height: 12, width: '50%', background: '#F7F7F8', borderRadius: 6, animation: 'pulse 1.5s infinite' }} />
    </div>
  );
}

const LIMIT = 10;

export default function JobsPage() {
  return (
    <Suspense fallback={null}>
      <JobsContent />
    </Suspense>
  );
}

function JobsContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const rawType = searchParams.get('type');
  const jobType: JobType = rawType === 'offer' || rawType === 'seek' || rawType === 'audition' ? rawType : 'all';
  const postType: PostType = jobType === 'audition' ? 'all' : jobType;

  // 접수 중인 합창단 오디션 (운영진이 올림). 하나도 없으면 탭을 숨김
  const { data: auditions = [], isLoading: auditionsLoading } = useQuery({
    queryKey: ['auditions'],
    queryFn: () => apiClient.get<Audition[]>('/auditions').then((r) => r.data),
    staleTime: 60_000,
  });
  const typeTabs = auditions.length > 0 || jobType === 'audition' ? [...TYPE_TABS, AUDITION_TAB] : TYPE_TABS;
  // 세부 분류도 주소(?category=)에 둠 → 상세의 해시태그를 누르면 그 목록으로 바로 들어옴
  const rawCategory = searchParams.get('category') ?? '';
  const category = SUB_TABS[postType].some(t => t.value === rawCategory) ? rawCategory : '';
  const setCategory = (next: string) => {
    const q = new URLSearchParams();
    if (jobType !== 'all') q.set('type', jobType);
    if (next) q.set('category', next);
    const qs = q.toString();
    router.replace(qs ? `/jobs?${qs}` : '/jobs', { scroll: false });
  };
  const [instrument, setInstrument] = useState('');
  const [region, setRegion] = useState('');
  const [filterOpen, setFilterOpen] = useState(false);

  const [posts, setPosts] = useState<Post[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);

  const observerRef = useRef<HTMLDivElement>(null);
  const filterRef = useRef({ postType, category, instrument, region });

  const buildParams = useCallback((p: number) => {
    const params = new URLSearchParams();
    params.set('page', String(p));
    params.set('limit', String(LIMIT));
    // 세부 분류도 목록(categories)으로 보냄 — 전체 탭의 #기타는 'ETC,SEEK_ETC' 두 개를 묶음
    params.set('categories', filterRef.current.category || TYPE_CATEGORIES[filterRef.current.postType]);
    if (filterRef.current.instrument) params.set('instrument', filterRef.current.instrument);
    if (filterRef.current.region) params.set('region', filterRef.current.region);
    return params;
  }, []);

  const loadPage = useCallback(async (pageNum: number, reset = false) => {
    setLoading(true);
    try {
      const params = buildParams(pageNum);
      const { data } = await apiClient.get<{ items: Post[]; total: number }>(`/posts?${params}`);
      const newPosts = data.items ?? [];
      setTotal(data.total ?? 0);
      if (reset) {
        setPosts(newPosts);
      } else {
        setPosts((prev) => [...prev, ...newPosts]);
      }
      setHasMore(newPosts.length === LIMIT);
      setPage(pageNum);
    } finally {
      setLoading(false);
      setInitialLoading(false);
    }
  }, [buildParams]);

  // 필터 변경 시 리셋
  useEffect(() => {
    if (jobType === 'audition') return;
    filterRef.current = { postType, category, instrument, region };
    setInitialLoading(true);
    setPage(1);
    setHasMore(true);
    setPosts([]);
    loadPage(1, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jobType, postType, category, instrument, region]);

  // 분류 바꾸기: 주소에도 남겨서 뒤로 가기·공유 때 유지
  const changeType = (next: JobType) => {
    router.replace(next === 'all' ? '/jobs' : `/jobs?type=${next}`, { scroll: false });
  };

  // Intersection Observer
  useEffect(() => {
    const el = observerRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasMore && !loading) {
          loadPage(page + 1);
        }
      },
      { threshold: 0.1 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, loading, page, loadPage]);

  const activeFilters = [instrument, region].filter(Boolean).length;

  return (
    <div className="min-h-screen bg-gray-50">
      {/* 분류(전체/모집중/일자리) + 세부 카테고리 */}
      <div className="sticky top-16 z-40 bg-white border-b border-gray-100 shadow-sm">
        <div style={{ padding: '10px 16px 0' }}>
          <div role="tablist" style={{ display: 'flex', background: '#F1F2F4', borderRadius: 10, padding: 4 }}>
            {typeTabs.map((t) => {
              const on = jobType === t.value;
              return (
                <button
                  key={t.value}
                  role="tab"
                  aria-selected={on}
                  onClick={() => changeType(t.value)}
                  style={{
                    flex: 1, height: 34, border: 'none', borderRadius: 8, cursor: 'pointer',
                    background: on ? '#FFFFFF' : 'transparent',
                    boxShadow: on ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                    color: on ? '#171719' : '#70737C',
                    // 탭이 넷이면 좁은 화면에서 글자가 붙지 않게 조금 작게
                    fontSize: typeTabs.length > 3 ? 13 : 14, fontWeight: on ? 700 : 500, whiteSpace: 'nowrap',
                  }}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>
        {jobType === 'audition' ? <div style={{ height: 10 }} /> : (
        <div
          style={{ display: 'flex', gap: 14, overflowX: 'auto', padding: '10px 16px 11px', msOverflowStyle: 'none', scrollbarWidth: 'none' }}
          className="scrollbar-none"
        >
          {[{ value: '', label: '전체' }, ...SUB_TABS[postType]].map((tab) => (
            <button
              key={tab.value}
              onClick={() => setCategory(tab.value)}
              aria-pressed={category === tab.value}
              // 해시태그는 바탕 없이 글자만: 고른 것만 검고 굵게
              style={{
                whiteSpace: 'nowrap', padding: '4px 0', background: 'none',
                fontSize: 14, fontWeight: category === tab.value ? 800 : 600, border: 'none', cursor: 'pointer', flexShrink: 0,
                color: category === tab.value ? '#171719' : '#989BA2',
                transition: 'color 0.15s',
              }}
            >
              {tab.value ? toHashtag(tab.label) : tab.label}
            </button>
          ))}
        </div>
        )}
      </div>

      {jobType === 'audition' ? (
        <div style={{ maxWidth: 960, margin: '0 auto', padding: '16px' }}>
          <p style={{ fontSize: 13, color: '#6B7280', margin: '0 0 14px' }}>합창단 오디션에 함께 갈 반주자를 찾아보세요.</p>
          <AuditionList auditions={auditions} loading={auditionsLoading} />
        </div>
      ) : (
      <div style={{ maxWidth: 960, margin: '0 auto', padding: '16px' }}>
        {/* 상단 바 */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
          <p style={{ fontSize: 13, color: '#6B7280', margin: 0 }}>
            {initialLoading ? '로딩 중...' : `총 ${total}건`}
          </p>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              onClick={() => setFilterOpen(!filterOpen)}
              style={{
                display: 'flex', alignItems: 'center', gap: 4,
                padding: '7px 14px', borderRadius: 8,
                border: '1px solid #E5E7EB',
                background: activeFilters > 0 ? '#F4F4F5' : 'white',
                color: activeFilters > 0 ? '#1C1C1C' : '#374151',
                fontSize: 13, fontWeight: 500, cursor: 'pointer',
              }}
            >
              <SlidersHorizontal size={14} strokeWidth={2} />
              필터{activeFilters > 0 ? ` (${activeFilters})` : ''}
            </button>
          </div>
        </div>

        {/* 필터 패널 */}
        {filterOpen && (
          <div style={{ background: 'white', borderRadius: 12, border: '1px solid #E5E7EB', padding: 16, marginBottom: 16 }}>
            <div style={{ marginBottom: 16 }}>
              <p style={{ fontSize: 11, fontWeight: 600, color: '#9CA3AF', marginBottom: 8, letterSpacing: '0.05em' }}>악기</p>
              <InstrumentSelect
                value={instrument ? [instrument] : []}
                onChange={v => setInstrument(v[0] || '')}
                placeholder="악기 선택"
                maxCount={1}
              />
            </div>
            <div>
              <p style={{ fontSize: 11, fontWeight: 600, color: '#9CA3AF', marginBottom: 8, letterSpacing: '0.05em' }}>지역</p>
              <select
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                style={{ width: '100%', borderRadius: 8, border: '1px solid #E5E7EB', padding: '8px 12px', fontSize: 14, outline: 'none', background: 'white' }}
              >
                <option value="">전체 지역</option>
                {REGIONS.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            </div>
          </div>
        )}

        {/* 목록 */}
        {initialLoading ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {Array.from({ length: 6 }).map((_, i) => <SkeletonCard key={i} />)}
          </div>
        ) : posts.length === 0 ? (
          <EmptyState
            title="등록된 공고가 없어요"
            sub="첫 번째 공고를 등록해보세요!"
            href="/jobs/write"
            btnText="공고 등록하기"
          />
        ) : (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 12 }}>
              {posts.map((post) => {
                const payDisplay = (post as any).payText ||
                  (post.payType === 'NEGOTIABLE' ? '협의' :
                   post.payType === 'HOURLY' ? `시급 ${post.payMin?.toLocaleString()}원` :
                   post.payType === 'PER_SESSION' ? `회당 ${post.payMin?.toLocaleString()}원` :
                   `월 ${post.payMin?.toLocaleString()}원`);
                return (
                  <Link key={post.id} href={`/jobs/${post.id}`}>
                    <PostCard
                      title={post.title}
                      category={post.category}
                      region={post.region ?? ''}
                      pay={payDisplay}
                      noteGrade={post.author?.noteGrade}
                      external={!!(post as any).applyUrl}
                      externalDeadline={(post as any).applyDeadline ?? null}
                    />
                  </Link>
                );
              })}
            </div>
            {/* 무한스크롤 트리거 */}
            <div ref={observerRef} style={{ height: 40, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              {loading && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, width: '100%' }}>
                  {Array.from({ length: 2 }).map((_, i) => <SkeletonCard key={i} />)}
                </div>
              )}
              {!hasMore && posts.length > 0 && (
                <p style={{ fontSize: 12, color: '#9CA3AF' }}>모든 공고를 불러왔습니다</p>
              )}
            </div>
          </>
        )}
      </div>
      )}
    </div>
  );
}
