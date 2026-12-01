'use client';
import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/auth.store';
import api from '@/lib/axios';
import SubHeader from '@/components/layout/SubHeader';
import { Eye, EyeOff, X, FileText, Plus, User, AlertTriangle, Lock, Info, Camera, Music, MapPin, Megaphone, ChevronDown } from 'lucide-react';
import InstrumentSelect from '@/components/common/InstrumentSelect';
import { extractYoutubeId, getYoutubeThumbnail, isValidYoutubeUrl } from '@/lib/youtube';

function YoutubeIcon({ size = 20, color = '#FF0000' }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color} style={{ flexShrink: 0 }}>
      <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
    </svg>
  );
}

const REGIONS = [
  '서울', '경기', '인천', '부산', '대구',
  '광주', '대전', '울산', '세종', '강원',
  '충북', '충남', '전북', '전남', '경북', '경남', '제주',
];

export default function ProfileEditPage() {
  const router = useRouter();
  const { user, accessToken, setAuth } = useAuthStore();
  const fileRef = useRef<HTMLInputElement>(null);
  const attachRef = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState({
    nickname: '',
    profileImage: '',
    bio: '',
    career: '',
    region: '',
    instruments: [] as string[],
    attachmentUrl: '',
    attachmentName: '',
    isBioPublic: true,
    isCareerPublic: false,
    isAttachmentPublic: false,
    isInstrumentsPublic: true,
    isRegionPublic: true,
    isProfilePublic: false,
  });
  const [videoUrls, setVideoUrls] = useState<string[]>([]);
  const [videoInput, setVideoInput] = useState('');
  const [videoError, setVideoError] = useState('');
  const [uploading, setUploading] = useState(false);
  const [attachUploading, setAttachUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    console.log('[ProfileEdit] user 로드:', {
      profileImage: user.profileImage ? '있음' : '없음',
      videoUrls: (user as any).videoUrls,
      bio: (user as any).bio,
    });
    setForm({
      nickname: user.nickname || '',
      profileImage: user.profileImage || '',
      bio: (user as any).bio || '',
      career: (user as any).career || '',
      region: (user as any).region || '',
      instruments: (user as any).instruments || [],
      attachmentUrl: (user as any).attachmentUrl || '',
      attachmentName: (user as any).attachmentName || '',
      isBioPublic: (user as any).isBioPublic ?? true,
      isCareerPublic: (user as any).isCareerPublic ?? false,
      isAttachmentPublic: (user as any).isAttachmentPublic ?? false,
      isInstrumentsPublic: (user as any).isInstrumentsPublic ?? true,
      isRegionPublic: (user as any).isRegionPublic ?? true,
      isProfilePublic: (user as any).isProfilePublic ?? false,
    });
    const urls = (user as any).videoUrls;
    if (Array.isArray(urls)) setVideoUrls(urls);
    else if (typeof urls === 'string' && urls) {
      try { setVideoUrls(JSON.parse(urls)); }
      catch { setVideoUrls([]); }
    } else setVideoUrls([]);
  }, [user]);

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) return alert('5MB 이하만 가능합니다');
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
      const token = localStorage.getItem('accessToken') || '';
      const res = await fetch(`${apiUrl}/media/upload`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
        body: formData,
      });
      if (!res.ok) throw new Error(`업로드 실패 ${res.status}`);
      const data = await res.json();
      const url = data.url || data.data?.url;
      if (!url) throw new Error('URL 없음');
      console.log('[ProfileEdit] 이미지 업로드 완료:', url);
      setForm(prev => ({ ...prev, profileImage: url }));
    } catch (e: any) {
      console.error('[ProfileEdit] 이미지 업로드 에러:', e);
      alert('이미지 업로드 실패: ' + e.message);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleAttachChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      alert('파일 크기는 10MB 이하만 가능합니다');
      return;
    }
    setAttachUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`${apiUrl}/media/upload`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
        body: formData,
      });
      if (!res.ok) throw new Error('업로드 실패');
      const data = await res.json();
      const url = data.url || data.data?.url;
      setForm(prev => ({ ...prev, attachmentUrl: url, attachmentName: file.name }));
      alert('파일이 업로드되었습니다');
    } catch (e) {
      console.error('첨부파일 업로드 에러:', e);
      alert('파일 업로드에 실패했습니다');
    } finally {
      setAttachUploading(false);
      if (attachRef.current) attachRef.current.value = '';
    }
  };

  const handleAddVideo = () => {
    setVideoError('');
    const url = videoInput.trim();
    if (!url) { setVideoError('URL을 입력해주세요'); return; }
    const fullUrl = url.startsWith('http') ? url : `https://${url}`;
    if (!isValidYoutubeUrl(fullUrl)) {
      setVideoError('유튜브 URL만 가능합니다 (youtube.com 또는 youtu.be)');
      return;
    }
    if (videoUrls.length >= 5) { setVideoError('최대 5개까지 가능합니다'); return; }
    if (videoUrls.includes(fullUrl)) { setVideoError('이미 추가된 영상입니다'); return; }
    console.log('[ProfileEdit] 유튜브 추가:', fullUrl);
    setVideoUrls(prev => [...prev, fullUrl]);
    setVideoInput('');
  };

  const handleRemoveVideo = (url: string) => {
    setVideoUrls(prev => prev.filter(v => v !== url));
  };

  const handleSave = async () => {
    if (!form.nickname.trim()) return alert('닉네임을 입력해주세요');
    if (form.nickname.trim().length < 2) return alert('닉네임은 2자 이상이어야 합니다');
    setSaving(true);
    try {
      const payload = {
        nickname: form.nickname.trim(),
        profileImage: form.profileImage || null,
        bio: form.bio || null,
        career: form.career || null,
        region: form.region || null,
        instruments: form.instruments,
        videoUrls: videoUrls,
        attachmentUrl: form.attachmentUrl || null,
        attachmentName: form.attachmentName || null,
        isBioPublic: form.isBioPublic,
        isCareerPublic: form.isCareerPublic,
        isAttachmentPublic: form.isAttachmentPublic,
        isInstrumentsPublic: form.isInstrumentsPublic,
        isRegionPublic: form.isRegionPublic,
        isProfilePublic: form.isProfilePublic,
      };
      console.log('[ProfileEdit] 저장 payload:', JSON.stringify({
        ...payload,
        profileImage: payload.profileImage ? '있음' : null,
        videoUrls: payload.videoUrls,
      }));
      const res = await api.patch('/users/me', payload);
      const updated = res.data?.data || res.data;
      console.log('[ProfileEdit] 저장 결과:', {
        profileImage: updated.profileImage ? '있음' : null,
        videoUrls: updated.videoUrls,
      });
      setAuth(updated, accessToken!);
      alert('프로필이 저장되었습니다');
      router.back();
    } catch (e: any) {
      console.error('[ProfileEdit] 저장 에러:', e.response?.data || e);
      alert(e.response?.data?.message || '저장 실패');
    } finally {
      setSaving(false);
    }
  };

  if (!user) return null;

  return (
    <div style={{ maxWidth: 640, margin: '0 auto', background: '#FFFFFF', minHeight: '100vh' }}>
      <SubHeader title="프로필 편집" />

      <div style={{ padding: '28px 20px 140px' }}>

        {/* ── 사진 + 닉네임 ── */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 18, marginBottom: 12 }}>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            aria-label="프로필 사진 변경"
            style={{
              position: 'relative', width: 76, height: 76, borderRadius: '50%', flexShrink: 0,
              background: '#F4F4F5', border: '1px solid rgba(112,115,124,0.16)', padding: 0,
              cursor: 'pointer',
            }}
          >
            <span style={{ position: 'absolute', inset: 0, borderRadius: '50%', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              {form.profileImage
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={form.profileImage} alt="프로필" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                : <User size={32} color="#C2C4C8" />}
              {uploading && (
                <span style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.45)', color: 'white', fontSize: 11, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  업로드 중
                </span>
              )}
            </span>
            <span style={{
              position: 'absolute', right: -2, bottom: -2, width: 26, height: 26, borderRadius: '50%',
              background: '#FFFFFF', border: '1px solid rgba(112,115,124,0.22)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <Camera size={14} color="#171719" strokeWidth={1.8} />
            </span>
          </button>
          <input ref={fileRef} type="file" accept="image/*" onChange={handleImageChange} style={{ display: 'none' }} />

          <div style={{ flex: 1, minWidth: 0 }}>
            <input
              value={form.nickname}
              onChange={e => setForm(p => ({ ...p, nickname: e.target.value }))}
              placeholder="닉네임"
              maxLength={20}
              aria-label="닉네임"
              style={{
                width: '100%', border: 'none', outline: 'none', padding: '4px 0',
                fontSize: 26, fontWeight: 700, letterSpacing: '-0.02em', color: '#171719',
                background: 'transparent', boxSizing: 'border-box',
                borderBottom: '1.5px solid rgba(112,115,124,0.22)',
              }}
            />
            <p style={{ fontSize: 13, color: '#989BA2', margin: '6px 0 0' }}>
              2~20자로 입력해 주세요
            </p>
          </div>
        </div>

        {/* ── 메인 노출 ── */}
        <Block>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <IconBox><Megaphone size={18} strokeWidth={1.8} /></IconBox>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 16, fontWeight: 700, color: '#171719' }}>홈 화면에 프로필 노출</div>
              <div style={{ fontSize: 13, color: '#989BA2', marginTop: 2 }}>켜두면 홈의 &lsquo;프로필&rsquo; 섹션에 소개돼요</div>
            </div>
            <Switch value={form.isProfilePublic} onChange={v => setForm(p => ({ ...p, isProfilePublic: v }))} label="홈 화면에 프로필 노출" />
          </div>
        </Block>

        {/* ── 기본 정보 ── */}
        <Block>
          <BlockTitle title="기본 정보" desc="반주 요청을 받을 악기와 지역을 알려주세요." />

          <FieldRow icon={<Music size={18} strokeWidth={1.8} />} label="악기"
            right={<Visibility value={form.isInstrumentsPublic} onChange={v => setForm(p => ({ ...p, isInstrumentsPublic: v }))} />}>
            <InstrumentSelect
              value={form.instruments}
              onChange={instruments => setForm(p => ({ ...p, instruments }))}
            />
          </FieldRow>

          <FieldRow icon={<MapPin size={18} strokeWidth={1.8} />} label="활동 지역"
            right={<Visibility value={form.isRegionPublic} onChange={v => setForm(p => ({ ...p, isRegionPublic: v }))} />}>
            <div style={{ position: 'relative' }}>
              <select
                value={form.region}
                onChange={e => setForm(p => ({ ...p, region: e.target.value }))}
                style={{
                  width: '100%', appearance: 'none', WebkitAppearance: 'none',
                  padding: '13px 40px 13px 14px', borderRadius: 12,
                  border: '1px solid rgba(112,115,124,0.22)', background: '#FFFFFF',
                  fontSize: 15, color: form.region ? '#171719' : '#989BA2', outline: 'none',
                }}
              >
                <option value="">지역을 선택해 주세요</option>
                {REGIONS.map(r => <option key={r} value={r}>{r}</option>)}
              </select>
              <ChevronDown size={18} color="#989BA2" style={{ position: 'absolute', right: 14, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
            </div>
          </FieldRow>
        </Block>

        {/* ── 간단 소개 ── */}
        <Block>
          <BlockTitle
            title="간단 소개"
            desc="전공, 반주 경력, 자신 있는 분야를 2~3문장으로 소개해 보세요."
            right={<Visibility value={form.isBioPublic} onChange={v => setForm(p => ({ ...p, isBioPublic: v }))} />}
          />
          <textarea
            value={form.bio}
            onChange={e => setForm(p => ({ ...p, bio: e.target.value }))}
            placeholder="예) 음대 피아노과를 졸업하고 성악·기악 반주를 5년째 하고 있어요. 입시와 콩쿨 반주를 주로 맡고 있습니다."
            maxLength={200}
            rows={4}
            style={plainArea}
          />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
            <Hint isPublic={form.isBioPublic} />
            <span style={{ fontSize: 12, color: '#989BA2' }}>{form.bio.length}/200</span>
          </div>
        </Block>

        {/* ── 이력 ── */}
        <Block>
          <BlockTitle
            title="이력"
            desc="학력, 반주·레슨 경력, 수상 이력을 최근 순으로 적어 주세요."
            right={<Visibility value={form.isCareerPublic} onChange={v => setForm(p => ({ ...p, isCareerPublic: v }))} />}
          />
          <textarea
            value={form.career}
            onChange={e => setForm(p => ({ ...p, career: e.target.value }))}
            placeholder={`학력\n- OO대학교 음악대학 피아노과 졸업 (2020)\n\n경력\n- OO 합창단 반주 (2020 ~ 현재)\n- OO 음악학원 강사 (2021 ~ 2023)\n\n수상\n- 제○회 OO 콩쿨 입상 (2019)`}
            rows={10}
            style={{ ...plainArea, minHeight: 220, resize: 'vertical' }}
          />
          <div style={{ marginTop: 8 }}><Hint isPublic={form.isCareerPublic} /></div>
        </Block>

        {/* ── 첨부파일 ── */}
        <Block>
          <BlockTitle
            title="첨부파일"
            desc="포트폴리오, 졸업증명서 등 PDF·이미지 파일 (최대 10MB)"
            right={<Visibility value={form.isAttachmentPublic} onChange={v => setForm(p => ({ ...p, isAttachmentPublic: v }))} />}
          />
          {form.attachmentUrl ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <IconBox><FileText size={18} strokeWidth={1.8} /></IconBox>
              <span style={{ flex: 1, minWidth: 0, fontSize: 15, fontWeight: 600, color: '#171719', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {form.attachmentName || '첨부파일'}
              </span>
              <button type="button" aria-label="첨부파일 삭제"
                onClick={() => setForm(p => ({ ...p, attachmentUrl: '', attachmentName: '' }))}
                style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 4, display: 'flex' }}>
                <X size={18} color="#989BA2" />
              </button>
            </div>
          ) : (
            <AddButton onClick={() => attachRef.current?.click()} disabled={attachUploading}>
              {attachUploading ? '업로드 중...' : '파일 추가'}
            </AddButton>
          )}
          <input ref={attachRef} type="file" accept=".pdf,.jpg,.jpeg,.png,.doc,.docx" onChange={handleAttachChange} style={{ display: 'none' }} />
          <div style={{ marginTop: 10 }}><Hint isPublic={form.isAttachmentPublic} /></div>
        </Block>

        {/* ── 연주 영상 ── */}
        <Block>
          <BlockTitle
            title="연주 영상"
            desc="유튜브 링크로 연주를 보여주세요. 링크 공개 영상도 등록할 수 있어요."
            right={<span style={{ fontSize: 13, color: '#989BA2' }}>{videoUrls.length}/5</span>}
          />

          {videoUrls.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 14 }}>
              {videoUrls.map((url, i) => {
                const videoId = extractYoutubeId(url);
                return (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    {videoId ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={getYoutubeThumbnail(videoId)} alt="" style={{ width: 88, height: 50, borderRadius: 8, objectFit: 'cover', flexShrink: 0, background: '#F4F4F5' }} />
                    ) : (
                      <span style={{ width: 88, height: 50, borderRadius: 8, background: '#F4F4F5', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <YoutubeIcon size={20} />
                      </span>
                    )}
                    <a href={url} target="_blank" rel="noopener noreferrer" style={{ flex: 1, minWidth: 0, fontSize: 13, color: '#37383C', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textDecoration: 'none' }}>
                      {url}
                    </a>
                    <button type="button" aria-label="영상 삭제" onClick={() => handleRemoveVideo(url)}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 4, display: 'flex', flexShrink: 0 }}>
                      <X size={18} color="#989BA2" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {videoUrls.length < 5 && (
            <div style={{
              display: 'flex', alignItems: 'center', gap: 10,
              border: `1px solid ${videoError ? '#FF4242' : 'rgba(112,115,124,0.22)'}`, borderRadius: 12,
              padding: '0 6px 0 14px',
            }}>
              <YoutubeIcon size={18} />
              <input
                value={videoInput}
                onChange={e => { setVideoInput(e.target.value); setVideoError(''); }}
                onKeyDown={e => e.key === 'Enter' && handleAddVideo()}
                placeholder="https://youtu.be/..."
                aria-label="유튜브 링크"
                style={{ flex: 1, minWidth: 0, border: 'none', outline: 'none', fontSize: 15, padding: '13px 0', background: 'transparent' }}
              />
              <button type="button" onClick={handleAddVideo} style={{
                background: 'none', border: 'none', cursor: 'pointer', padding: '8px 10px',
                fontSize: 14, fontWeight: 700, color: '#171719',
              }}>
                추가
              </button>
            </div>
          )}
          {videoError && (
            <p style={{ fontSize: 13, color: '#FF4242', margin: '8px 0 0', display: 'flex', alignItems: 'center', gap: 4 }}>
              <AlertTriangle size={13} strokeWidth={1.8} /> {videoError}
            </p>
          )}
        </Block>

        {/* ── 공개 정책 안내 ── */}
        <div style={{
          marginTop: 28, background: '#F7F7F8', borderRadius: 12, padding: '14px 16px',
          display: 'flex', gap: 10, alignItems: 'flex-start',
        }}>
          <Info size={16} color="#70737C" strokeWidth={1.8} style={{ flexShrink: 0, marginTop: 2 }} />
          <p style={{ fontSize: 13, color: '#70737C', lineHeight: 1.6, margin: 0 }}>
            비공개 항목도 공고에 <b style={{ color: '#37383C' }}>지원할 때는 채용 담당자에게 공개</b>돼요.
            이력과 첨부파일을 채워두면 채용 가능성이 높아져요.
          </p>
        </div>
      </div>

      {/* ── 하단 저장 버튼 ── */}
      <div style={{
        position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 40,
        background: '#FFFFFF', borderTop: '1px solid rgba(112,115,124,0.16)',
        padding: '12px 20px calc(12px + env(safe-area-inset-bottom))',
      }}>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          style={{
            display: 'block', width: '100%', maxWidth: 600, margin: '0 auto', height: 52,
            borderRadius: 12, border: 'none',
            background: saving ? '#C2C4C8' : '#171719', color: '#FFFFFF',
            fontSize: 16, fontWeight: 700, cursor: saving ? 'not-allowed' : 'pointer',
          }}
        >
          {saving ? '저장 중...' : '저장하기'}
        </button>
      </div>
    </div>
  );
}

// ── 이력서형 편집 UI ──

const plainArea: React.CSSProperties = {
  width: '100%', boxSizing: 'border-box',
  border: '1px solid rgba(112,115,124,0.22)', borderRadius: 12,
  padding: '14px 16px', outline: 'none', resize: 'none',
  fontSize: 15, lineHeight: 1.7, color: '#171719', fontFamily: 'inherit',
};

function Block({ children }: { children: React.ReactNode }) {
  return (
    <section style={{ padding: '28px 0', borderBottom: '1px solid #F4F4F5' }}>
      {children}
    </section>
  );
}

function BlockTitle({ title, desc, right }: { title: string; desc?: string; right?: React.ReactNode }) {
  return (
    <div style={{ marginBottom: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <h2 style={{ fontSize: 20, fontWeight: 700, letterSpacing: '-0.01em', color: '#171719', margin: 0 }}>{title}</h2>
        {right}
      </div>
      {desc && <p style={{ fontSize: 14, color: '#989BA2', lineHeight: 1.5, margin: '6px 0 0' }}>{desc}</p>}
    </div>
  );
}

function FieldRow({ icon, label, right, children }: { icon: React.ReactNode; label: string; right?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div style={{ marginTop: 18 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
        <span style={{ color: '#171719', display: 'flex' }}>{icon}</span>
        <span style={{ flex: 1, fontSize: 15, fontWeight: 600, color: '#171719' }}>{label}</span>
        {right}
      </div>
      {children}
    </div>
  );
}

function IconBox({ children }: { children: React.ReactNode }) {
  return (
    <span style={{
      width: 40, height: 40, borderRadius: 10, flexShrink: 0, color: '#171719',
      border: '1px solid rgba(112,115,124,0.16)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
    }}>
      {children}
    </span>
  );
}

function Visibility({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!value)}
      aria-pressed={value}
      style={{
        display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0,
        background: 'none', border: 'none', padding: '4px 0', cursor: 'pointer',
        fontSize: 13, fontWeight: 500, color: value ? '#37383C' : '#989BA2',
      }}
    >
      {value ? <Eye size={16} strokeWidth={1.8} /> : <EyeOff size={16} strokeWidth={1.8} />}
      {value ? '공개' : '비공개'}
    </button>
  );
}

function Hint({ isPublic }: { isPublic: boolean }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12, color: '#989BA2' }}>
      {isPublic
        ? <><Eye size={12} strokeWidth={1.8} /> 프로필에 공개돼요</>
        : <><Lock size={12} strokeWidth={1.8} /> 지원한 공고의 채용 담당자에게만 보여요</>}
    </span>
  );
}

function Switch({ value, onChange, label }: { value: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={value}
      aria-label={label}
      onClick={() => onChange(!value)}
      style={{
        position: 'relative', width: 48, height: 28, borderRadius: 99, flexShrink: 0,
        border: 'none', cursor: 'pointer', padding: 0,
        background: value ? '#171719' : '#E1E2E4', transition: 'background 0.2s',
      }}
    >
      <span style={{
        position: 'absolute', top: 3, left: value ? 23 : 3, width: 22, height: 22, borderRadius: '50%',
        background: '#FFFFFF', boxShadow: '0 1px 3px rgba(0,0,0,0.2)', transition: 'left 0.2s',
      }} />
    </button>
  );
}

function AddButton({ onClick, disabled, children }: { onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 6,
        background: 'none', border: 'none', padding: '6px 0', cursor: disabled ? 'default' : 'pointer',
        fontSize: 15, fontWeight: 600, color: disabled ? '#989BA2' : '#171719',
      }}
    >
      <Plus size={18} strokeWidth={2} /> {children}
    </button>
  );
}
