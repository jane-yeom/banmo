'use client';

import { useState, useEffect, useRef, Suspense } from 'react';
import { useRouter } from 'next/navigation';
import { useSearchParams } from 'next/navigation';
import { useRequireLogin } from '@/hooks/useRequireLogin';
import { useLeaveConfirm } from '@/hooks/useLeaveConfirm';
import api from '@/lib/axios';
import SubHeader from '@/components/layout/SubHeader';
import WriteKindBar from '@/components/write/WriteKindBar';
import SubmitDock, { pointToField } from '@/components/write/SubmitDock';
import { Info, Calendar } from 'lucide-react';
import InstrumentSelect from '@/components/common/InstrumentSelect';
import CategorySheetField from '@/components/write/CategorySheetField';
import { checkApplyDeadline, normalizeApplyUrl } from '@/lib/applyUrl';
import ApplyDeadlineField from '@/components/write/ApplyDeadlineField';
import { fmtDay, toYmd } from '@/lib/audition';
import { OFFER_CATEGORIES, SEEK_CATEGORIES, findJobCategory, isSeekCategory } from '@/constants/jobCategories';

const DRAFT_KEY = 'draft_jobs';

// 세부 분류는 constants/jobCategories.ts 한곳에서 관리
const JOB_CATEGORIES = [...OFFER_CATEGORIES, ...SEEK_CATEGORIES];

const REGION_MAP: Record<string, string[]> = {
  서울: ['강남구','강동구','강북구','강서구','관악구','광진구','구로구','금천구','노원구','도봉구','동대문구','동작구','마포구','서대문구','서초구','성동구','성북구','송파구','양천구','영등포구','용산구','은평구','종로구','중구','중랑구'],
  경기: ['수원시','성남시','의정부시','안양시','부천시','광명시','평택시','안산시','고양시','과천시','구리시','남양주시','오산시','시흥시','군포시','의왕시','하남시','용인시','파주시','이천시','안성시','김포시','화성시','광주시','양주시','포천시','여주시','연천군','가평군','양평군'],
  인천: ['중구','동구','미추홀구','연수구','남동구','부평구','계양구','서구','강화군','옹진군'],
  부산: ['중구','서구','동구','영도구','부산진구','동래구','남구','북구','해운대구','사하구','금정구','강서구','연제구','수영구','사상구','기장군'],
  대구: ['중구','동구','서구','남구','북구','수성구','달서구','달성군'],
  광주: ['동구','서구','남구','북구','광산구'],
  대전: ['동구','중구','서구','유성구','대덕구'],
  울산: ['중구','남구','동구','북구','울주군'],
  세종: ['세종시'],
  강원: ['춘천시','원주시','강릉시','동해시','태백시','속초시','삼척시','홍천군','횡성군','영월군','평창군','정선군','철원군','화천군','양구군','인제군','고성군','양양군'],
  충북: ['청주시','충주시','제천시','보은군','옥천군','영동군','증평군','진천군','괴산군','음성군','단양군'],
  충남: ['천안시','공주시','보령시','아산시','서산시','논산시','계룡시','당진시','금산군','부여군','서천군','청양군','홍성군','예산군','태안군'],
  전북: ['전주시','군산시','익산시','정읍시','남원시','김제시','완주군','진안군','무주군','장수군','임실군','순창군','고창군','부안군'],
  전남: ['목포시','여수시','순천시','나주시','광양시','담양군','곡성군','구례군','고흥군','보성군','화순군','장흥군','강진군','해남군','영암군','무안군','함평군','영광군','장성군','완도군','진도군','신안군'],
  경북: ['포항시','경주시','김천시','안동시','구미시','영주시','영천시','상주시','문경시','경산시','의성군','청송군','영양군','영덕군','청도군','고령군','성주군','칠곡군','예천군','봉화군','울진군','울릉군'],
  경남: ['창원시','진주시','통영시','사천시','김해시','밀양시','거제시','양산시','의령군','함안군','창녕군','고성군','남해군','하동군','산청군','함양군','거창군','합천군'],
  제주: ['제주시','서귀포시'],
};
const PROVINCES = Object.keys(REGION_MAP);

const VALID_JOB_CATEGORIES = JOB_CATEGORIES.map(c => c.value);
/** 세부 분류가 지금 주제(모집중이에요/일자리구해요)에 맞는지. 비어 있으면 어느 쪽이든 맞음 */
const matchesTop = (category: string, top: 'offer' | 'seek') =>
  !category || isSeekCategory(category) === (top === 'seek');

function WriteJobsContent() {
  const router = useRouter();
  const ready = useRequireLogin();
  const searchParams = useSearchParams();
  const rawCategory = searchParams.get('category') ?? '';
  const rawType = searchParams.get('type'); // 'offer' | 'seek'
  const validCategory = VALID_JOB_CATEGORIES.includes(rawCategory) ? rawCategory : '';
  const initialTopType = rawType === 'seek' ? 'seek'
    : rawType === 'offer' ? 'offer'
    : isSeekCategory(validCategory) ? 'seek' : 'offer';
  // 세부 분류는 처음엔 비워 두고 '선택'에서 고름. ?type=seek 인데 구인 쪽 분류가 오면(또는 반대) 비움
  const initialCategory = matchesTop(validCategory, initialTopType) ? validCategory : '';

  // 모집중이에요 / 일자리구해요는 글쓰기 맨 위(WriteKindBar)에서 고르고, 주소(?type=)로 들어옴
  const topType: 'offer' | 'seek' = initialTopType;

  type FormState = {
    category: string; title: string; content: string; instruments: string[]; region: string; regionCity: string; payText: string;
    /** 외부 지원 링크 (모집중이에요만, 선택) */ applyUrl: string;
    /** 원문 접수 마감 YYYY-MM-DD (외부 링크가 있을 때만, 선택) */ applyDeadline: string;
  };
  const [form, setForm] = useState<FormState>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(DRAFT_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          return { ...parsed, category: initialCategory, regionCity: parsed.regionCity ?? '', applyUrl: parsed.applyUrl ?? '', applyDeadline: parsed.applyDeadline ?? '' };
        }
      } catch {}
    }
    return {
      category: initialCategory,
      title: '',
      content: '',
      instruments: [] as string[],
      region: '',
      regionCity: '',
      payText: '',
      applyUrl: '',
      applyDeadline: '',
    };
  });
  // 위에서 모집중이에요 ↔ 일자리구해요를 바꾸면 맞지 않는 세부 분류는 비움 (쓰던 내용은 유지)
  useEffect(() => {
    setForm(p => (matchesTop(p.category, topType) ? p : { ...p, category: '' }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topType]);
  const [saving, setSaving] = useState(false);
  const [draftSaved, setDraftSaved] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // 초안 자동저장 (2초 디바운스)
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      try {
        localStorage.setItem(DRAFT_KEY, JSON.stringify(form));
        setDraftSaved(true);
        setTimeout(() => setDraftSaved(false), 2000);
      } catch {}
    }, 2000);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [form]);

  const dirty = !!(form.title.trim() || form.content.trim() || form.payText.trim());
  const goBack = useLeaveConfirm(dirty && !saving);

  const handleSubmit = async () => {
    // 빈 필수 칸이 있으면 그 칸으로 데려가서 알려 줌 (화면 위에서부터 순서대로)
    if (!form.category) return pointToField('write-category', '세부 분류를 골라 주세요');
    if (!form.title.trim()) return pointToField('write-title', '제목을 입력해 주세요');
    if (!form.payText.trim()) return pointToField('write-pay', '페이를 입력해 주세요');
    if (!form.content.trim()) return pointToField('write-content', '상세 내용을 입력해 주세요');
    const applyUrl = topType === 'offer' ? normalizeApplyUrl(form.applyUrl) : null;
    if (applyUrl === 'invalid') return pointToField('write-apply-url', '지원 링크 주소를 확인해 주세요');
    const applyDeadline = applyUrl ? checkApplyDeadline(form.applyDeadline, toYmd(new Date())) : null;
    if (applyDeadline === 'past') return pointToField('write-apply-deadline', '접수 마감은 오늘이나 그 뒤로 골라 주세요');
    setSaving(true);
    try {
      const regionValue = form.region
        ? form.regionCity ? `${form.region} ${form.regionCity}` : form.region
        : '';
      const res = await api.post('/posts', {
        ...form,
        region: regionValue,
        applyUrl,
        applyDeadline,
        payType: 'NEGOTIABLE',
        payMin: 0,
      });
      const id = res.data?.id || res.data?.data?.id;
      localStorage.removeItem(DRAFT_KEY);
      router.replace(`/jobs/${id}`);
    } catch (e: any) {
      alert(e.response?.data?.message || '등록 실패');
    } finally {
      setSaving(false);
    }
  };

  if (!ready) return null;

  const picked = findJobCategory(form.category);
  const guide = picked?.guide;
  const placeholder = picked?.placeholder ?? '공고 내용을 자세히 입력해주세요';

  return (
    <div style={{ maxWidth: 600, margin: '0 auto', background: 'white', minHeight: '100vh' }}>
      <SubHeader
        title="글쓰기"
        onBack={goBack}
        rightElement={
          draftSaved ? <span style={{ fontSize: 12, color: '#70737C' }}>초안 저장됨</span> : undefined
        }
      />

      <WriteKindBar current={topType} />

      <div style={{ padding: '20px 16px 24px', display: 'flex', flexDirection: 'column', gap: 20 }}>

        {/* 카테고리 */}
        <div>
          <label style={{ fontSize: 14, fontWeight: 700, color: '#171719', display: 'block', marginBottom: 10 }}>
            세부 분류 <span style={{ color: '#1C1C1C' }}>*</span>
          </label>
          <CategorySheetField
            id="write-category"
            value={form.category}
            options={topType === 'offer' ? OFFER_CATEGORIES : SEEK_CATEGORIES}
            onChange={(v) => setForm(p => ({ ...p, category: v }))}
          />
          {guide && (
            <div style={{
              marginTop: 10, padding: '10px 12px',
              background: '#F7F7F8', borderRadius: 8,
              fontSize: 12, color: '#6B7280', lineHeight: 1.5,
              display: 'flex', alignItems: 'flex-start', gap: 6,
            }}>
              <Info size={13} strokeWidth={1.8} color="#9CA3AF" style={{ flexShrink: 0, marginTop: 1 }} />
              {guide}
            </div>
          )}
        </div>

        {/* 제목 */}
        <div>
          <label style={{ fontSize: 13, fontWeight: 700, color: '#444', display: 'block', marginBottom: 8 }}>
            제목 <span style={{ color: '#1C1C1C' }}>*</span>
          </label>
          <input
            id="write-title"
            value={form.title}
            onChange={e => setForm(p => ({ ...p, title: e.target.value }))}
            placeholder="공고 제목을 입력해주세요"
            maxLength={50}
            style={{
              width: '100%', padding: '12px 14px',
              border: '1.5px solid #EAEBEC', borderRadius: 12,
              fontSize: 15, outline: 'none', boxSizing: 'border-box',
            }}
          />
          <div style={{ textAlign: 'right', fontSize: 11, color: '#9CA3AF', marginTop: 4 }}>
            {form.title.length}/50
          </div>
        </div>

        {/* 악기 */}
        <div>
          <label style={{ fontSize: 13, fontWeight: 700, color: '#444', display: 'block', marginBottom: 10 }}>
            악기 선택
          </label>
          <InstrumentSelect
            value={form.instruments}
            onChange={instruments => setForm(p => ({ ...p, instruments }))}
          />
        </div>

        {/* 지역 2단계 */}
        <div>
          <label style={{ fontSize: 13, fontWeight: 700, color: '#444', display: 'block', marginBottom: 8 }}>
            활동 지역
          </label>
          <div style={{ display: 'flex', gap: 8 }}>
            <select
              value={form.region}
              onChange={e => setForm(p => ({ ...p, region: e.target.value, regionCity: '' }))}
              style={{
                flex: 1, padding: '12px 10px',
                border: '1.5px solid #EAEBEC', borderRadius: 12,
                fontSize: 14, background: 'white',
                outline: 'none', boxSizing: 'border-box',
              }}>
              <option value="">시/도 선택</option>
              {PROVINCES.map(p => <option key={p} value={p}>{p}</option>)}
            </select>
            <select
              value={form.regionCity}
              onChange={e => setForm(p => ({ ...p, regionCity: e.target.value }))}
              disabled={!form.region}
              style={{
                flex: 1, padding: '12px 10px',
                border: '1.5px solid #EAEBEC', borderRadius: 12,
                fontSize: 14, background: form.region ? 'white' : '#F7F7F8',
                outline: 'none', boxSizing: 'border-box',
                color: form.region ? '#1C1C1C' : '#9CA3AF',
              }}>
              <option value="">시/구/군 선택</option>
              {(REGION_MAP[form.region] ?? []).map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
        </div>

        {/* 페이 */}
        <div>
          <label style={{ fontSize: 13, fontWeight: 700, color: '#444', display: 'block', marginBottom: 8 }}>
            페이 <span style={{ color: '#1C1C1C' }}>*</span>
          </label>
          <input
            id="write-pay"
            value={form.payText}
            onChange={e => setForm(p => ({ ...p, payText: e.target.value }))}
            placeholder="예) 시급 15,000원 / 회당 8만원 / 협의 가능"
            maxLength={50}
            style={{
              width: '100%', padding: '12px 14px',
              border: '1.5px solid #EAEBEC', borderRadius: 12,
              fontSize: 15, outline: 'none', boxSizing: 'border-box',
            }}
          />
          <p style={{ fontSize: 12, color: '#9CA3AF', marginTop: 6, display: 'flex', alignItems: 'center', gap: 4 }}>
            <Info size={12} strokeWidth={1.8} /> 시급 기준 2026년 최저임금(10,320원) 이상으로 입력해주세요
          </p>
        </div>

        {/* 외부 지원 링크 (모집중이에요만) */}
        {topType === 'offer' && (
          <div>
            <label htmlFor="write-apply-url" style={{ fontSize: 13, fontWeight: 700, color: '#444', display: 'block', marginBottom: 8 }}>
              외부 지원 링크 <span style={{ fontWeight: 500, color: '#9CA3AF' }}>(선택)</span>
            </label>
            <input
              id="write-apply-url"
              type="url"
              inputMode="url"
              autoCapitalize="none"
              autoCorrect="off"
              value={form.applyUrl}
              onChange={e => setForm(p => ({ ...p, applyUrl: e.target.value }))}
              placeholder="예) 원문 공고나 합창단 홈페이지 주소"
              maxLength={500}
              style={{
                width: '100%', padding: '12px 14px',
                border: '1.5px solid #EAEBEC', borderRadius: 12,
                fontSize: 15, outline: 'none', boxSizing: 'border-box',
              }}
            />
            <p style={{ fontSize: 12, color: '#9CA3AF', marginTop: 6, lineHeight: 1.5, display: 'flex', alignItems: 'flex-start', gap: 4 }}>
              <Info size={12} strokeWidth={1.8} style={{ flexShrink: 0, marginTop: 2 }} />
              양식 제출처럼 다른 곳에서 지원받는 공고라면 넣어 주세요. 반모 안 지원·채팅 대신 이 링크로 안내해요.
            </p>
            {form.applyUrl.trim() && (
              <ApplyDeadlineField
                id="write-apply-deadline"
                value={form.applyDeadline}
                onChange={(v) => setForm(p => ({ ...p, applyDeadline: v }))}
              />
            )}
          </div>
        )}

        {/* 자동 마감 안내 */}
        <div style={{
          padding: '10px 12px', background: '#F7F7F8',
          borderRadius: 8,
          fontSize: 12, color: '#6B7280', lineHeight: 1.5,
          display: 'flex', alignItems: 'center', gap: 6,
        }}>
          <Calendar size={13} strokeWidth={1.8} color="#9CA3AF" style={{ flexShrink: 0 }} />
          {topType === 'offer' && form.applyUrl.trim() && form.applyDeadline
            ? <span>접수 마감일 <strong>{fmtDay(form.applyDeadline)}</strong>이 지나면 자동으로 마감됩니다.</span>
            : <span>공고는 등록 후 <strong>30일</strong>이 지나면 자동으로 마감됩니다.</span>}
        </div>

        {/* 내용 */}
        <div>
          <label style={{ fontSize: 13, fontWeight: 700, color: '#444', display: 'block', marginBottom: 8 }}>
            상세 내용 <span style={{ color: '#1C1C1C' }}>*</span>
          </label>
          <textarea
            id="write-content"
            value={form.content}
            onChange={e => setForm(p => ({ ...p, content: e.target.value }))}
            placeholder={placeholder}
            rows={8}
            style={{
              width: '100%', padding: '12px 14px',
              border: '1.5px solid #EAEBEC', borderRadius: 12,
              fontSize: 15, outline: 'none',
              resize: 'none', boxSizing: 'border-box',
              lineHeight: 1.6,
            }}
          />
          <div style={{ textAlign: 'right', fontSize: 11, color: '#9CA3AF', marginTop: 4 }}>
            {form.content.length}자
          </div>
        </div>
      </div>
      <SubmitDock label="공고 등록하기" busyLabel="등록 중..." busy={saving} onClick={handleSubmit} />
    </div>
  );
}

export default function WriteJobsPage() {
  return (
    <Suspense fallback={<div style={{ padding: 40, textAlign: 'center', color: '#9CA3AF' }}>로딩 중...</div>}>
      <WriteJobsContent />
    </Suspense>
  );
}
