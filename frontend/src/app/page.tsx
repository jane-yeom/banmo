'use client';

import { useEffect, useState, useRef } from 'react';
import Link from 'next/link';
import Header from '@/components/layout/Header';
import BottomNav from '@/components/layout/BottomNav';
import api from '@/lib/axios';
import { Mic, BookOpen, MessageSquare, MapPin, ChevronRight, Eye, School, GraduationCap } from 'lucide-react';
import Image from 'next/image';
import NoteGradeBadge from '@/components/common/NoteGradeBadge';
import { IconJob, IconPromo, IconBoard } from '@/components/common/SectionIcons';
import { pretendard } from './fonts/pretendard';
import { DefaultAvatar } from '@/components/common/Icons';
import CategoryIcon from '@/components/common/CategoryIcons';
import { StaffBadge, GradeText } from '@/components/common/GradeStaff';
import { JOB_CATEGORY_LABEL, OFFER_VALUES, SEEK_VALUES } from '@/constants/jobCategories';

// 상단 사진 배너 (사진 위에 앱 폰트로 문구 표시)
const HERO_BANNERS = [
  { image: '/banners/piano.jpg',  position: '70% 50%', title: '반주 활동을 원하시나요?', action: '기회 찾아보기', href: '/jobs?category=JOB_SEEK' },
  { image: '/banners/flute.jpg',  position: '50% 40%', title: '반주자를 찾고 계신가요?', action: '공고 보러가기', href: '/jobs?category=JOB_OFFER' },
  { image: '/banners/violin.jpg', position: '50% 35%', title: '공연 소식을 많은 분들께 알려보세요', action: '공연·연습실 보러가기', href: '/promo' },
];

function HeroBanner() {
  const [current, setCurrent] = useState(0);
  const touchStartRef = useRef(0);

  const banners = HERO_BANNERS;

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrent((c) => (c + 1) % banners.length);
    }, 4000);
    return () => clearInterval(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const b = banners[current];

  return (
    <Link
      href={b.href}
      onTouchStart={(e) => { touchStartRef.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => {
        const diff = touchStartRef.current - e.changedTouches[0].clientX;
        if (Math.abs(diff) > 50) {
          e.preventDefault();
          setCurrent((c) =>
            diff > 0
              ? (c + 1) % banners.length
              : (c - 1 + banners.length) % banners.length
          );
        }
      }}
      aria-label={`${b.title} ${b.action}`}
      style={{
        position: 'relative',
        display: 'block',
        aspectRatio: '2 / 1',
        borderRadius: 14,
        overflow: 'hidden',
        background: '#171719',
        textDecoration: 'none',
        marginBottom: 20,
      }}
    >
      {/* 사진: 모두 겹쳐 두고 현재 장만 보이게 (전환 시 깜빡임 방지) */}
      {banners.map((item, i) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={item.image}
          src={item.image}
          alt=""
          style={{
            position: 'absolute', inset: 0, width: '100%', height: '100%',
            objectFit: 'cover', objectPosition: item.position,
            opacity: i === current ? 1 : 0,
            transition: 'opacity 0.6s ease',
          }}
        />
      ))}

      {/* 글씨가 잘 보이도록 아래쪽 어둡게 */}
      <div style={{
        position: 'absolute', inset: 0,
        background: 'linear-gradient(to top, rgba(0,0,0,0.72) 0%, rgba(0,0,0,0.25) 55%, rgba(0,0,0,0) 100%)',
      }} />

      <div key={current} style={{
        position: 'absolute', left: 18, right: 18, bottom: 16,
        animation: 'bannerFade 0.4s ease',
      }}>
        <div style={{
          fontSize: 19, fontWeight: 600, letterSpacing: '-0.01em', lineHeight: 1.35,
          color: '#FFFFFF', textShadow: '0 1px 6px rgba(0,0,0,0.35)',
          whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
        }}>
          {b.title}
        </div>
        <div style={{
          marginTop: 4, fontSize: 14, fontWeight: 600, color: 'rgba(255,255,255,0.85)',
          display: 'flex', alignItems: 'center', gap: 2,
        }}>
          {b.action}
          <ChevronRight size={15} strokeWidth={2.2} />
        </div>
      </div>

      <span style={{
        position: 'absolute', right: 12, bottom: 14,
        padding: '3px 8px', borderRadius: 99,
        background: 'rgba(0,0,0,0.45)', color: '#FFFFFF',
        fontSize: 11, fontWeight: 600, fontVariantNumeric: 'tabular-nums',
      }}>
        {current + 1} / {banners.length}
      </span>
    </Link>
  );
}

// 섹션 카드 컴포넌트
function SectionCard({ post }: { post: any }) {
  const categoryMap: Record<string, string> = {
    ...JOB_CATEGORY_LABEL, // 공고 세부 분류 (constants/jobCategories.ts)
    PROMO_CONCERT: '공연/연주회', PROMO_SPACE: '연습실', PROMO_CONTEST: '콩쿨',
    TRADE_LESSON: '레슨양도', TRADE_SPACE: '연습실양도',
    TRADE_TICKET: '티켓양도', TRADE_INSTRUMENT: '중고악기',
  };

  const payText = post.payText ||
    (post.payType === 'NEGOTIABLE' ? '협의'
    : post.payType === 'HOURLY' ? `시급 ${post.payMin?.toLocaleString()}원`
    : post.payType === 'PER_SESSION' ? `회당 ${post.payMin?.toLocaleString()}원`
    : `월 ${post.payMin?.toLocaleString()}원`);

  return (
    <Link href={`/jobs/${post.id}`} style={{ textDecoration: 'none' }}>
      <div style={{
        background: 'white',
        borderRadius: 14,
        padding: '16px',
        marginBottom: 10,
        border: '1px solid #F3F4F6',
        boxShadow: '0 1px 4px rgba(0,0,0,0.06)',
        cursor: 'pointer',
      }}>
        {/* 카테고리 + 가격: 한 줄 (가격이 길면 말줄임) */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
          <span style={{
            flexShrink: 0,
            background: '#F4F4F5', color: '#1C1C1C',
            fontSize: 11, fontWeight: 600,
            padding: '3px 8px', borderRadius: 6,
          }}>
            {categoryMap[post.category] || post.category}
          </span>
          <span style={{
            flex: 1, minWidth: 0, textAlign: 'right',
            fontSize: 14, fontWeight: 700, color: '#1C1C1C',
            whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
          }}>
            {payText}
          </span>
        </div>
        {/* 제목: 카드 전체 폭 사용, 최대 2줄 */}
        <div style={{
          fontSize: 15, fontWeight: 600,
          color: '#111827', marginBottom: 6,
          lineHeight: 1.35,
          display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical',
          overflow: 'hidden', wordBreak: 'keep-all',
        }}>
          {post.title}
        </div>
        <div style={{
          display: 'flex', alignItems: 'center',
          gap: 4, fontSize: 13, color: '#6B7280',
        }}>
          <MapPin size={12} strokeWidth={1.8} color="#6B7280" />
          <span>{post.region || '지역 미정'}</span>
        </div>
      </div>
    </Link>
  );
}

// 섹션 타이틀
function SectionTitle({ type, title, href }: {
  type: 'job' | 'promo' | 'board'
  title: string
  href: string
}) {
  const iconMap = {
    job:   { Icon: IconJob,   bg: '#F4F4F5' },
    promo: { Icon: IconPromo, bg: '#FEF6E4' },
    board: { Icon: IconBoard, bg: '#EAF6EF' },
  };
  const { Icon, bg } = iconMap[type];

  return (
    <div style={{
      display: 'flex', justifyContent: 'space-between',
      alignItems: 'center', marginBottom: 14,
    }}>
      <h2 style={{
        fontSize: 17, fontWeight: 700,
        color: '#1A1A1A', margin: 0,
        display: 'flex', alignItems: 'center', gap: 8,
      }}>
        <div style={{
          width: 32, height: 32,
          background: bg, borderRadius: 9,
          display: 'flex', alignItems: 'center',
          justifyContent: 'center',
        }}>
          <Icon />
        </div>
        {title}
      </h2>
      <Link href={href} style={{
        fontSize: 13, color: '#000000',
        textDecoration: 'none', fontWeight: 500,
        display: 'flex', alignItems: 'center', gap: 2,
      }}>
        더보기 <ChevronRight size={14} strokeWidth={1.8} color="#000000" />
      </Link>
    </div>
  );
}

const TABS = [
  { key: 'offer',   label: '모집중이에요',      cats: OFFER_VALUES.join(','), href: '/jobs?type=offer' },
  { key: 'seek',    label: '일자리구해요',      cats: SEEK_VALUES.join(','), href: '/jobs?type=seek' },
  { key: 'board',   label: '커뮤니티',      cats: '', href: '/board' },
  { key: 'promo',   label: '공연·연습실',     cats: 'PROMO_CONCERT,PROMO_SPACE,PROMO_CONTEST', href: '/promo' },
  { key: 'profile', label: '프로필', cats: '', href: '/profiles' },
] as const;

function ProfileCard({ profile }: { profile: any }) {
  const instruments: string[] = Array.isArray(profile.instruments) ? profile.instruments : [];
  return (
    <Link href={`/profile/${profile.id}`} style={{ textDecoration: 'none', flexShrink: 0, width: 160 }}>
      <div style={{
        background: 'white', borderRadius: 16,
        border: '1px solid #EAEBEC',
        padding: '16px 12px', textAlign: 'center',
        boxShadow: '0 1px 4px rgba(0,0,0,0.06)',
      }}>
        <div style={{
          width: 60, height: 60, borderRadius: '50%',
          margin: '0 auto 8px', overflow: 'hidden',
          background: '#F4F4F5',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          border: '2px solid #EAEBEC',
        }}>
          <StaffBadge grade={profile.noteGrade} score={profile.trustScore} size={60} />
        </div>
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 4 }}>
          <GradeText grade={profile.noteGrade} score={profile.trustScore} style={{ fontSize: 12 }} />
        </div>
        <div style={{ fontSize: 14, fontWeight: 700, color: '#1C1C1C', marginBottom: 4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {profile.nickname ?? '익명'}
        </div>
        {instruments.length > 0 && (
          <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {instruments.slice(0, 2).join(' · ')}
          </div>
        )}
        {profile.region && (
          <div style={{ fontSize: 11, color: '#9CA3AF', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 2 }}>
            <MapPin size={10} /> {profile.region}
          </div>
        )}
        {profile.bio && (
          <div style={{
            fontSize: 11, color: '#6B7280', marginTop: 6,
            overflow: 'hidden', display: '-webkit-box',
            WebkitLineClamp: 2, WebkitBoxOrient: 'vertical',
            lineHeight: 1.4, textAlign: 'left',
          }}>
            {profile.bio}
          </div>
        )}
      </div>
    </Link>
  );
}

export default function HomePage() {
  const [posts, setPosts] = useState<{ offer: any[]; seek: any[]; promo: any[]; board: any[] }>({ offer: [], seek: [], promo: [], board: [] });
  const [publicProfiles, setPublicProfiles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const sectionRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const extract = (res: any) =>
    res.data?.items || res.data?.data || res.data?.posts ||
    (Array.isArray(res.data) ? res.data : []);

  useEffect(() => {
    const OFFER_CATS = OFFER_VALUES.join(',');
    const SEEK_CATS  = SEEK_VALUES.join(',');
    const PROMO_CATS = 'PROMO_CONCERT,PROMO_SPACE,PROMO_CONTEST';
    Promise.allSettled([
      api.get(`/posts?limit=5&status=ACTIVE&categories=${OFFER_CATS}`),
      api.get(`/posts?limit=5&status=ACTIVE&categories=${SEEK_CATS}`),
      api.get(`/posts?limit=5&status=ACTIVE&categories=${PROMO_CATS}`),
      api.get('/users/public'),
      api.get('/board?type=FREE&sort=latest&limit=5'),
    ]).then(([offerRes, seekRes, promoRes, profilesRes, boardRes]) => {
      setPosts({
        offer: offerRes.status === 'fulfilled' ? extract(offerRes.value) : [],
        seek:  seekRes.status  === 'fulfilled' ? extract(seekRes.value)  : [],
        promo: promoRes.status === 'fulfilled' ? extract(promoRes.value) : [],
        board: boardRes.status === 'fulfilled' ? (boardRes.value.data?.data || []) : [],
      });
      if (profilesRes.status === 'fulfilled') {
        setPublicProfiles(Array.isArray(profilesRes.value.data) ? profilesRes.value.data : []);
      }
    }).finally(() => setLoading(false));
  }, []);

  return (
    <div className={pretendard.className} style={{ minHeight: '100vh', background: '#FFFFFF' }}>
      <Header />

      <div style={{ maxWidth: 600, margin: '0 auto', padding: '16px 16px 80px' }}>
        {/* 슬라이딩 배너 */}
        <HeroBanner />

        {/* 바로가기 4칸: 하단바에 없는 공연·연습실도 여기서 바로 */}
        <nav aria-label="바로가기" style={{
          display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8,
          marginBottom: 24,
        }}>
          {TABS.filter(t => t.key !== 'profile').map(tab => (
            <Link
              key={tab.key}
              href={tab.href}
              style={{
                display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6,
                padding: '12px 2px 10px', borderRadius: 14,
                border: '1px solid #EEEFF1', background: '#FFFFFF',
                textDecoration: 'none', color: '#37383C',
                fontSize: 12, fontWeight: 600, letterSpacing: -0.2, whiteSpace: 'nowrap',
              }}
            >
              <span style={{
                width: 36, height: 36, borderRadius: 11, background: '#F4F4F5',
                display: 'grid', placeItems: 'center',
              }}>
                <CategoryIcon name={tab.key} size={20} color="#37383C" />
              </span>
              {tab.label}
            </Link>
          ))}
        </nav>

        {/* 모집중이에요 섹션 */}
        <div ref={el => { sectionRefs.current['offer'] = el; }} style={{ marginBottom: 32, scrollMarginTop: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <h2 style={{ fontSize: 18, fontWeight: 800, color: '#1A1A1A', margin: 0, display: 'flex', alignItems: 'center', gap: 6 }}><CategoryIcon name="offer" size={22} color="#171719" />모집중이에요</h2>
            <Link href="/jobs?type=offer" style={{ fontSize: 13, color: '#1C1C1C', textDecoration: 'none', fontWeight: 500, display: 'flex', alignItems: 'center', gap: 2 }}>
              전체보기 <ChevronRight size={14} strokeWidth={1.8} />
            </Link>
          </div>
          {loading ? [1,2,3].map(i => <div key={i} style={{ background: '#E5E7EB', borderRadius: 14, height: 80, marginBottom: 10 }} />)
            : posts.offer.length === 0
            ? <div style={{ textAlign: 'center', padding: '28px', color: '#9CA3AF', fontSize: 14, background: 'white', borderRadius: 14 }}>등록된 글이 없습니다</div>
            : posts.offer.map((post: any) => <SectionCard key={post.id} post={post} />)
          }
        </div>

        {/* 일자리구해요 섹션 */}
        <div ref={el => { sectionRefs.current['seek'] = el; }} style={{ marginBottom: 32, scrollMarginTop: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <h2 style={{ fontSize: 18, fontWeight: 800, color: '#1A1A1A', margin: 0, display: 'flex', alignItems: 'center', gap: 6 }}><CategoryIcon name="seek" size={22} color="#171719" />일자리구해요</h2>
            <Link href="/jobs?type=seek" style={{ fontSize: 13, color: '#1C1C1C', textDecoration: 'none', fontWeight: 500, display: 'flex', alignItems: 'center', gap: 2 }}>
              전체보기 <ChevronRight size={14} strokeWidth={1.8} />
            </Link>
          </div>
          {loading ? [1,2].map(i => <div key={i} style={{ background: '#E5E7EB', borderRadius: 14, height: 80, marginBottom: 10 }} />)
            : posts.seek.length === 0
            ? <div style={{ textAlign: 'center', padding: '28px', color: '#9CA3AF', fontSize: 14, background: 'white', borderRadius: 14 }}>등록된 글이 없습니다</div>
            : posts.seek.map((post: any) => <SectionCard key={post.id} post={post} />)
          }
        </div>

        {/* 커뮤니티 섹션 */}
        <div ref={el => { sectionRefs.current['board'] = el; }} style={{ marginBottom: 32, scrollMarginTop: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <h2 style={{ fontSize: 18, fontWeight: 800, color: '#1A1A1A', margin: 0, display: 'flex', alignItems: 'center', gap: 6 }}><CategoryIcon name="board" size={22} color="#171719" />커뮤니티</h2>
            <Link href="/board" style={{ fontSize: 13, color: '#1C1C1C', textDecoration: 'none', fontWeight: 500, display: 'flex', alignItems: 'center', gap: 2 }}>
              전체보기 <ChevronRight size={14} strokeWidth={1.8} />
            </Link>
          </div>
          {loading ? [1,2,3].map(i => <div key={i} style={{ background: '#E5E7EB', borderRadius: 14, height: 52, marginBottom: 8 }} />)
            : posts.board.length === 0
            ? (
              <div style={{ background: 'white', borderRadius: 14, padding: '24px', textAlign: 'center', border: '1px solid #F3F4F6' }}>
                <p style={{ color: '#6B7280', fontSize: 14, marginTop: 8 }}>아직 게시글이 없어요</p>
                <Link href="/board" style={{ display: 'inline-block', marginTop: 12, padding: '8px 20px', borderRadius: 99, background: '#37383C', color: '#FFFFFF', fontSize: 13, fontWeight: 600, textDecoration: 'none' }}>
                  커뮤니티 가기
                </Link>
              </div>
            )
            : (
              <div style={{ background: 'white', borderRadius: 14, overflow: 'hidden', border: '1px solid #F3F4F6' }}>
                {posts.board.map((post: any, idx: number) => (
                  <Link key={post.id} href={`/board/${post.id}`} style={{ textDecoration: 'none' }}>
                    <div style={{
                      padding: '12px 16px',
                      borderBottom: idx < posts.board.length - 1 ? '1px solid #F3F4F6' : 'none',
                      display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8,
                    }}>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <p style={{ fontSize: 14, fontWeight: 500, color: '#1A1A1A', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {post.title}
                        </p>
                        <p style={{ fontSize: 12, color: '#9CA3AF', margin: '3px 0 0', display: 'flex', gap: 6 }}>
                          <span>{post.isAnonymous ? '익명' : (post.author?.nickname ?? '익명')}</span>
                          <span>·</span>
                          <span>댓글 {post.commentCount ?? 0}</span>
                        </p>
                      </div>
                      <span style={{ fontSize: 11, color: '#9CA3AF', flexShrink: 0 }}>
                        {new Date(post.createdAt).toLocaleDateString('ko-KR', { month: 'numeric', day: 'numeric' })}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )
          }
        </div>

        {/* 소식 섹션 */}
        <div ref={el => { sectionRefs.current['promo'] = el; }} style={{ marginBottom: 32, scrollMarginTop: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <h2 style={{ fontSize: 18, fontWeight: 800, color: '#1A1A1A', margin: 0, display: 'flex', alignItems: 'center', gap: 6 }}><CategoryIcon name="promo" size={22} color="#171719" />공연·연습실</h2>
            <Link href="/promo" style={{ fontSize: 13, color: '#1C1C1C', textDecoration: 'none', fontWeight: 500, display: 'flex', alignItems: 'center', gap: 2 }}>
              전체보기 <ChevronRight size={14} strokeWidth={1.8} />
            </Link>
          </div>
          {loading ? [1,2].map(i => <div key={i} style={{ background: '#E5E7EB', borderRadius: 14, height: 80, marginBottom: 10 }} />)
            : posts.promo.length === 0
            ? <div style={{ textAlign: 'center', padding: '28px', color: '#9CA3AF', fontSize: 14, background: 'white', borderRadius: 14 }}>등록된 소식이 없습니다</div>
            : posts.promo.map((post: any) => <SectionCard key={post.id} post={post} />)
          }
        </div>

        {/* 프로필 섹션 */}
        <div ref={el => { sectionRefs.current['profile'] = el; }} style={{ marginBottom: 16, scrollMarginTop: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <h2 style={{ fontSize: 18, fontWeight: 800, color: '#1A1A1A', margin: 0, display: 'flex', alignItems: 'center', gap: 6 }}><CategoryIcon name="profile" size={22} color="#171719" />프로필</h2>
            <Link href="/profiles" style={{ fontSize: 13, color: '#1C1C1C', textDecoration: 'none', fontWeight: 500, display: 'flex', alignItems: 'center', gap: 2 }}>
              전체보기 <ChevronRight size={14} strokeWidth={1.8} />
            </Link>
          </div>
          {publicProfiles.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '28px', color: '#9CA3AF', fontSize: 14, background: 'white', borderRadius: 14 }}>등록된 프로필이 없습니다</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {publicProfiles.map((profile) => (
                <Link key={profile.id} href={`/profile/${profile.id}`} style={{ textDecoration: 'none' }}>
                  <div style={{ background: 'white', borderRadius: 14, border: '1px solid #F3F4F6', padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 14, boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}>
                    <div style={{ width: 48, height: 48, borderRadius: '50%', background: '#F4F4F5', flexShrink: 0, overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1.5px solid #EAEBEC' }}>
                      <StaffBadge grade={profile.noteGrade} score={profile.trustScore} size={48} />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 3 }}>
                        <span style={{ fontWeight: 700, fontSize: 15, color: '#1C1C1C' }}>{profile.nickname ?? '익명'}</span>
                        <GradeText grade={profile.noteGrade} score={profile.trustScore} style={{ fontSize: 12 }} />
                      </div>
                      {profile.instruments?.length > 0 && <div style={{ fontSize: 12, color: '#6B7280', marginBottom: 2 }}>{profile.instruments.slice(0, 3).join(' · ')}</div>}
                      {profile.bio && <div style={{ fontSize: 12, color: '#9CA3AF', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{profile.bio}</div>}
                    </div>
                    {profile.region && <div style={{ fontSize: 11, color: '#9CA3AF', flexShrink: 0 }}>{profile.region}</div>}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

      </div>

      <BottomNav />
    </div>
  );
}
