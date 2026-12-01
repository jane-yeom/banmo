'use client';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import SubHeader from '@/components/layout/SubHeader';
import { useQuery } from '@tanstack/react-query';
import apiClient from '@/lib/axios';
import { useAuthStore } from '@/store/auth.store';
import { User, Post } from '@/types';
import AttachmentViewer from '@/components/common/AttachmentViewer';
import dynamic from 'next/dynamic';
const ResumeViewer = dynamic(() => import('@/components/common/ResumeViewer'), { ssr: false });
import ReviewModal from '@/components/common/ReviewModal';
import { extractYoutubeId, getYoutubeEmbedUrl, getYoutubeThumbnail } from '@/lib/youtube';
import { Play, FileText, ChevronRight, Star, Share, UserRound, Briefcase, Video } from 'lucide-react';
import { CheckIcon, GradeIcon, GRADE_LABEL, normalizeGrade } from '@/components/common/Icons';
import toast from 'react-hot-toast';

function YoutubeIcon({ size = 16, color = '#FF0000' }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
      <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
    </svg>
  );
}

function useUserProfile(id: string) {
  return useQuery({
    queryKey: ['user', id],
    queryFn: () => apiClient.get<User>(`/users/${id}`).then((r) => r.data),
    enabled: !!id,
  });
}

function useUserPosts(userId: string) {
  return useQuery({
    queryKey: ['posts', 'user', userId],
    queryFn: () =>
      apiClient
        .get<{ items: Post[]; total: number }>(`/posts?authorId=${userId}`)
        .then((r) => r.data),
    enabled: !!userId,
  });
}

function VideoCard({ url }: { url: string }) {
  const [playing, setPlaying] = useState(false)
  const videoId = extractYoutubeId(url)

  if (!videoId) return null

  const thumbnail = getYoutubeThumbnail(videoId)
  const embedUrl = getYoutubeEmbedUrl(videoId)

  return (
    <div style={{
      borderRadius: 14, overflow: 'hidden',
      border: '1px solid #EAEBEC',
      marginBottom: 12,
    }}>
      {playing ? (
        <div style={{ position: 'relative', paddingBottom: '56.25%', height: 0 }}>
          <iframe
            src={`${embedUrl}?autoplay=1&rel=0&modestbranding=1`}
            style={{
              position: 'absolute', top: 0, left: 0,
              width: '100%', height: '100%',
              border: 'none',
            }}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
      ) : (
        <div
          onClick={() => setPlaying(true)}
          style={{
            position: 'relative',
            paddingBottom: '56.25%',
            height: 0,
            cursor: 'pointer',
            background: '#000',
          }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={thumbnail}
            alt="영상 썸네일"
            style={{
              position: 'absolute', top: 0, left: 0,
              width: '100%', height: '100%',
              objectFit: 'cover',
              opacity: 0.85,
            }}
          />
          <div style={{
            position: 'absolute', inset: 0,
            display: 'flex', alignItems: 'center',
            justifyContent: 'center',
          }}>
            <div style={{
              width: 64, height: 64, borderRadius: '50%',
              background: 'rgba(255,255,255,0.92)',
              display: 'flex', alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 4px 20px rgba(0,0,0,0.3)',
              transition: 'transform 0.15s',
            }}>
              <Play
                size={28} color="#FF0000"
                fill="#FF0000" strokeWidth={0}
                style={{ marginLeft: 3 }}
              />
            </div>
          </div>
          <div style={{
            position: 'absolute', bottom: 10, right: 10,
            background: 'rgba(0,0,0,0.6)',
            borderRadius: 4, padding: '3px 6px',
            display: 'flex', alignItems: 'center', gap: 4,
          }}>
            <YoutubeIcon size={14} color="white" />
            <span style={{ color: 'white', fontSize: 10 }}>YouTube</span>
          </div>
        </div>
      )}
    </div>
  )
}

export default function ProfilePage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { user: me } = useAuthStore();

  const { data: user, isLoading } = useUserProfile(id);
  const { data: postsData } = useUserPosts(id);
  const { data: reviewsData } = useQuery({
    queryKey: ['reviews', id],
    queryFn: () => apiClient.get<{ reviews: any[]; avgRating: number; count: number }>(`/reviews/user/${id}`).then(r => r.data),
    enabled: !!id,
  });

  const isMyProfile = me?.id === id;
  const isOwner = isMyProfile;
  const isRecruiter = false;
  const [showAttachment, setShowAttachment] = useState(false);
  const [showResume, setShowResume] = useState(false);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const videos = (user?.videoUrls ?? []).filter(v => v && extractYoutubeId(v));
  const instruments = user?.instruments?.filter(Boolean) ?? [];

  if (isLoading)
    return (
      <div className="mx-auto max-w-2xl px-4 py-10 space-y-4">
        <div className="h-32 rounded-2xl bg-gray-200 animate-pulse" />
        <div className="h-48 rounded-2xl bg-gray-200 animate-pulse" />
      </div>
    );

  if (!user)
    return (
      <div className="flex flex-col items-center justify-center py-32 text-gray-400">
        <p>사용자를 찾을 수 없습니다.</p>
      </div>
    );

  const u = user as any;
  const gradeKey = normalizeGrade(user.noteGrade);
  const showBio = u.isBioPublic !== false && !!user.bio;
  const showCareer = !!u.isCareerPublic && !!u.career;
  const showAttachmentCard = (u.isAttachmentPublic || isOwner || isRecruiter) && !!u.attachmentUrl;
  const postHref = (p: Post) => (String(p.category).startsWith('PROMO_') ? `/promo/${p.id}` : `/jobs/${p.id}`);

  const handleShare = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: `${user.nickname ?? '반모'} 프로필`, url });
      else { await navigator.clipboard.writeText(url); toast.success('프로필 링크를 복사했어요'); }
    } catch { /* 공유 취소 */ }
  };

  return (
    <>
      {showResume && (
        <ResumeViewer user={user} onClose={() => setShowResume(false)} />
      )}
      {showReviewModal && !isMyProfile && (
        <ReviewModal
          revieweeId={id}
          revieweeName={user?.nickname ?? ''}
          onClose={() => setShowReviewModal(false)}
        />
      )}
      {showAttachment && u.attachmentUrl && (
        <AttachmentViewer
          attachmentUrl={u.attachmentUrl}
          attachmentName={u.attachmentName || '첨부파일'}
          onClose={() => setShowAttachment(false)}
        />
      )}

      <SubHeader title="프로필" />
      <div style={{ background: '#FFFFFF', minHeight: '100vh' }}>
        <div style={{ maxWidth: 640, margin: '0 auto', padding: '28px 20px 120px' }}>

          {/* ── 프로필 헤더 ── */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 20, marginBottom: 24 }}>
            <div style={{
              width: 88, height: 88, borderRadius: '50%', flexShrink: 0,
              background: '#F4F4F5', overflow: 'hidden',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              border: '1px solid rgba(112,115,124,0.16)',
            }}>
              {user.profileImage ? (
                <Image
                  src={user.profileImage}
                  alt={user.nickname ?? '프로필'}
                  width={88} height={88}
                  style={{ width: 88, height: 88, objectFit: 'cover', display: 'block' }}
                />
              ) : (
                <span style={{ fontSize: 34, fontWeight: 700, color: '#989BA2' }}>
                  {(user.nickname ?? '?')[0]}
                </span>
              )}
            </div>

            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                <h1 style={{
                  fontSize: 26, fontWeight: 700, letterSpacing: '-0.02em',
                  color: '#171719', margin: 0, lineHeight: 1.25,
                  whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                }}>
                  {user.nickname ?? '익명'}
                </h1>
                {u.isVerified && (
                  <span title="본인인증 완료" style={{
                    width: 20, height: 20, borderRadius: '50%', flexShrink: 0,
                    background: '#171719', color: '#FFFFFF',
                    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                  }}>
                    <CheckIcon size={12} />
                  </span>
                )}
              </div>

              {/* 등급 */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 15, fontWeight: 600, color: '#171719', marginBottom: 6 }}>
                <GradeIcon grade={gradeKey} size={18} />
                {GRADE_LABEL[gradeKey]}
              </div>

              {/* 부가 정보 */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: '#70737C', flexWrap: 'wrap' }}>
                {instruments.length > 0 && <span>{instruments.join(' · ')}</span>}
                {instruments.length > 0 && user.region && <span style={{ color: '#C2C4C8' }}>|</span>}
                {user.region && <span>{user.region}</span>}
                {(instruments.length > 0 || user.region) && <span style={{ color: '#C2C4C8' }}>|</span>}
                <span>신뢰점수 <b style={{ color: '#171719' }}>{user.trustScore.toFixed(1)}</b></span>
              </div>
            </div>
          </div>

          {/* ── 버튼 ── */}
          <div style={{ display: 'flex', gap: 8, marginBottom: 28 }}>
            {isMyProfile ? (
              <Link href="/profile/edit" style={outlineBtn}>프로필 편집</Link>
            ) : (
              <button onClick={() => setShowResume(true)} style={outlineBtn}>이력서 보기</button>
            )}
            {isMyProfile && (
              <button onClick={() => setShowResume(true)} style={outlineBtn}>이력서 보기</button>
            )}
            <button onClick={handleShare} aria-label="프로필 공유" style={{ ...outlineBtn, flex: 'none', width: 48, padding: 0 }}>
              <Share size={18} strokeWidth={1.8} />
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {/* ── 소개 ── */}
            {showBio ? (
              <Section title="소개" action={isMyProfile ? <EditLink /> : null}>
                <p style={{ fontSize: 14, color: '#37383C', lineHeight: 1.7, whiteSpace: 'pre-wrap', margin: 0 }}>{user.bio}</p>
              </Section>
            ) : isMyProfile && (
              <PromptCard icon={<UserRound size={20} strokeWidth={1.8} />} title="소개 작성하기" sub="짧은 소개로 첫인상을 남겨보세요." />
            )}

            {/* ── 이력 ── */}
            {showCareer ? (
              <Section title="이력" action={isMyProfile ? <EditLink /> : null}>
                <p style={{ fontSize: 14, color: '#37383C', lineHeight: 1.7, whiteSpace: 'pre-wrap', margin: 0 }}>{u.career}</p>
              </Section>
            ) : isMyProfile && (
              <PromptCard icon={<Briefcase size={20} strokeWidth={1.8} />} title="이력 추가하기" sub="경력과 수상 이력을 정리해보세요." />
            )}

            {/* ── 첨부파일 ── */}
            {showAttachmentCard && (
              <Section
                title="첨부파일"
                badge={!u.isAttachmentPublic ? '나만 보기' : undefined}
              >
                <button onClick={() => setShowAttachment(true)} style={{
                  width: '100%', display: 'flex', alignItems: 'center', gap: 12,
                  background: 'none', border: 'none', padding: 0, cursor: 'pointer', textAlign: 'left',
                }}>
                  <span style={{
                    width: 44, height: 44, borderRadius: 12, flexShrink: 0,
                    background: '#F4F4F5', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}>
                    <FileText size={20} color="#171719" strokeWidth={1.6} />
                  </span>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: 'block', fontSize: 15, fontWeight: 600, color: '#171719', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {u.attachmentName || '첨부파일'}
                    </span>
                    <span style={{ fontSize: 12, color: '#989BA2' }}>눌러서 보기</span>
                  </span>
                  <ChevronRight size={18} color="#C2C4C8" />
                </button>
              </Section>
            )}

            {/* ── 연주 영상 ── */}
            {videos.length > 0 ? (
              <Section title="연주 영상" count={videos.length} action={isMyProfile ? <EditLink /> : null}>
                {videos.map((url: string, i: number) => <VideoCard key={i} url={url} />)}
              </Section>
            ) : isMyProfile && (
              <PromptCard icon={<Video size={20} strokeWidth={1.8} />} title="연주 영상 추가하기" sub="유튜브 링크로 연주를 보여주세요." />
            )}

            {/* ── 비공개 안내 ── */}
            {!isMyProfile && (u.isCareerPublic === false || u.isAttachmentPublic === false) && (
              <p style={{ fontSize: 12, color: '#989BA2', textAlign: 'center', margin: '4px 0' }}>
                일부 정보는 비공개로 설정되어 있어요
              </p>
            )}

            {/* ── 후기 ── */}
            <Section
              title="후기"
              count={reviewsData?.count}
              extra={reviewsData && reviewsData.count > 0 ? (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2, fontSize: 13, fontWeight: 600, color: '#171719' }}>
                  <Star size={13} fill="#171719" strokeWidth={0} />{reviewsData.avgRating.toFixed(1)}
                </span>
              ) : undefined}
              action={!isMyProfile && me ? (
                <button onClick={() => setShowReviewModal(true)} style={textBtn}>후기 남기기</button>
              ) : null}
            >
              {!reviewsData || reviewsData.count === 0 ? (
                <p style={{ fontSize: 14, color: '#989BA2', margin: 0 }}>아직 받은 후기가 없어요.</p>
              ) : (
                <div>
                  {reviewsData.reviews.slice(0, 5).map((review: any, i: number) => (
                    <div key={review.id} style={{ padding: '14px 0', borderTop: i === 0 ? 'none' : '1px solid #F4F4F5' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <div style={{
                            width: 28, height: 28, borderRadius: '50%', background: '#F4F4F5', overflow: 'hidden',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            fontSize: 12, fontWeight: 700, color: '#989BA2',
                          }}>
                            {review.reviewer?.profileImage
                              // eslint-disable-next-line @next/next/no-img-element
                              ? <img src={review.reviewer.profileImage} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                              : (review.reviewer?.nickname ?? '?')[0]}
                          </div>
                          <span style={{ fontSize: 14, fontWeight: 600, color: '#171719' }}>{review.reviewer?.nickname ?? '익명'}</span>
                        </div>
                        <div style={{ display: 'flex', gap: 1 }}>
                          {[1, 2, 3, 4, 5].map(n => (
                            <Star key={n} size={12} fill={review.rating >= n ? '#171719' : '#E1E2E4'} strokeWidth={0} />
                          ))}
                        </div>
                      </div>
                      {review.content && <p style={{ fontSize: 14, color: '#37383C', lineHeight: 1.6, margin: 0 }}>{review.content}</p>}
                      <p style={{ fontSize: 12, color: '#989BA2', margin: '4px 0 0' }}>{new Date(review.createdAt).toLocaleDateString('ko-KR')}</p>
                    </div>
                  ))}
                </div>
              )}
            </Section>

            {/* ── 작성한 글 ── */}
            <Section title="작성한 글" count={postsData?.total}>
              {!postsData || postsData.items.length === 0 ? (
                <p style={{ fontSize: 14, color: '#989BA2', margin: 0 }}>아직 작성한 글이 없어요.</p>
              ) : (
                <div>
                  {postsData.items.map((post, i) => (
                    <Link key={post.id} href={postHref(post)} style={{
                      display: 'flex', alignItems: 'center', gap: 12, padding: '14px 0',
                      borderTop: i === 0 ? 'none' : '1px solid #F4F4F5', textDecoration: 'none',
                    }}>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 12, color: '#70737C', marginBottom: 4 }}>
                          {CATEGORY_LABEL[post.category] ?? post.category}{post.region ? ` · ${post.region}` : ''}
                        </div>
                        <div style={{ fontSize: 15, fontWeight: 600, color: '#171719', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {post.title}
                        </div>
                      </div>
                      <ChevronRight size={18} color="#C2C4C8" />
                    </Link>
                  ))}
                </div>
              )}
            </Section>
          </div>
        </div>
      </div>
    </>
  );
}

// ── 화이트 톤 공용 UI ──

const outlineBtn: React.CSSProperties = {
  flex: 1, height: 48,
  display: 'flex', alignItems: 'center', justifyContent: 'center',
  background: '#FFFFFF', color: '#171719',
  border: '1px solid rgba(112,115,124,0.22)', borderRadius: 12,
  fontSize: 15, fontWeight: 600, cursor: 'pointer', textDecoration: 'none',
};

const textBtn: React.CSSProperties = {
  background: 'none', border: 'none', padding: 0, cursor: 'pointer',
  fontSize: 13, fontWeight: 500, color: '#70737C',
};

const CATEGORY_LABEL: Record<string, string> = {
  JOB_OFFER: '반주자 구함', JOB_SEEK: '반주 할게요',
  LESSON_OFFER: '레슨 구함', LESSON_SEEK: '레슨 할게요',
  PERFORMANCE: '공연도우미', AFTERSCHOOL: '방과후 교사', ETC: '기타',
  PROMO_CONCERT: '공연/연주회', PROMO_SPACE: '연습실', PROMO_CONTEST: '콩쿨',
  TRADE_LESSON: '레슨 양도', TRADE_SPACE: '연습실 양도', TRADE_TICKET: '티켓 양도', TRADE_INSTRUMENT: '중고 악기',
};

function Section({ title, count, badge, extra, action, children }: {
  title: string;
  count?: number;
  badge?: string;
  extra?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section style={{ border: '1px solid rgba(112,115,124,0.16)', borderRadius: 16, padding: '18px 20px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
        <h2 style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 16, fontWeight: 700, color: '#171719', margin: 0 }}>
          {title}
          {count !== undefined && count > 0 && <span style={{ fontWeight: 600, color: '#989BA2' }}>{count}</span>}
          {badge && (
            <span style={{ fontSize: 11, fontWeight: 600, color: '#70737C', background: '#F4F4F5', borderRadius: 6, padding: '2px 6px' }}>{badge}</span>
          )}
          {extra}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function EditLink() {
  return <Link href="/profile/edit" style={{ ...textBtn, textDecoration: 'none' }}>편집</Link>;
}

function PromptCard({ icon, title, sub }: { icon: React.ReactNode; title: string; sub: string }) {
  return (
    <Link href="/profile/edit" style={{
      display: 'flex', alignItems: 'center', gap: 14,
      border: '1px solid rgba(112,115,124,0.16)', borderRadius: 16, padding: '18px 20px',
      textDecoration: 'none',
    }}>
      <span style={{
        width: 40, height: 40, borderRadius: 10, flexShrink: 0,
        border: '1px solid rgba(112,115,124,0.16)', color: '#171719',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>
        {icon}
      </span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: 'block', fontSize: 15, fontWeight: 700, color: '#171719', marginBottom: 2 }}>{title}</span>
        <span style={{ fontSize: 13, color: '#989BA2' }}>{sub}</span>
      </span>
      <ChevronRight size={20} color="#C2C4C8" />
    </Link>
  );
}
