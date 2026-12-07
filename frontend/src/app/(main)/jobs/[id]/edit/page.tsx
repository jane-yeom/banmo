'use client';

import { useState, useEffect, useRef, ChangeEvent } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Image from 'next/image';
import SubHeader from '@/components/layout/SubHeader';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { usePost } from '@/hooks/usePosts';
import { useRequireLogin } from '@/hooks/useRequireLogin';
import { useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '@/store/auth.store';
import apiClient from '@/lib/axios';
import { CloseIcon } from '@/components/common/Icons';
import InstrumentSelect from '@/components/common/InstrumentSelect';
import CategorySheetField from '@/components/write/CategorySheetField';
import { checkApplyDeadline, normalizeApplyUrl } from '@/lib/applyUrl';
import ApplyDeadlineField from '@/components/write/ApplyDeadlineField';
import { toYmd } from '@/lib/audition';
import { OFFER_CATEGORIES, SEEK_CATEGORIES, SEEK_VALUES } from '@/constants/jobCategories';

const MIN_HOURLY = 10320; // 2026년 최저시급 (매년 1월 갱신)
const MAX_IMAGES = 5;

const schema = z.object({
  title: z.string().min(2, '제목을 입력하세요').max(100),
  content: z.string().min(10, '내용을 10자 이상 입력하세요'),
  category: z.string().min(1, '카테고리를 선택하세요'),
  province: z.string().optional(),
  district: z.string().optional(),
  payType: z.enum(['HOURLY', 'PER_SESSION', 'MONTHLY', 'NEGOTIABLE']),
  payMin: z.number().min(0),
  payMax: z.number().min(0).optional(),
});
type FormData = z.infer<typeof schema>;

const TOP_TYPES = [
  { value: 'offer', label: '모집중이에요', desc: '반주자·지휘자·레슨 등 구하는 글' },
  { value: 'seek',  label: '일자리구해요', desc: '반주·지휘·레슨 등 할게요' },
  { value: 'promo', label: '공연·연습실', desc: '공연·연습실·콩쿨 정보' },
] as const;

const CATEGORIES_BY_TYPE: Record<string, { value: string; label: string }[]> = {
  // 공고 세부 분류는 constants/jobCategories.ts 한곳에서 관리
  offer: OFFER_CATEGORIES.map(c => ({ value: c.value, label: c.badge })),
  seek: SEEK_CATEGORIES.map(c => ({ value: c.value, label: c.badge })),
  promo: [
    { value: 'PROMO_CONCERT', label: '공연/연주회' },
    { value: 'PROMO_SPACE',   label: '연습실' },
    { value: 'PROMO_CONTEST', label: '콩쿨' },
  ],
};

function getTopType(category: string): 'offer' | 'seek' | 'promo' {
  if (SEEK_VALUES.includes(category)) return 'seek';
  if (CATEGORIES_BY_TYPE.promo.some(c => c.value === category)) return 'promo';
  return 'offer';
}

const CATEGORIES = Object.values(CATEGORIES_BY_TYPE).flat();

const REGIONS: Record<string, string[]> = {
  서울: ['강남구', '강동구', '강북구', '강서구', '관악구', '광진구', '구로구', '금천구', '노원구', '도봉구', '동대문구', '동작구', '마포구', '서대문구', '서초구', '성동구', '성북구', '송파구', '양천구', '영등포구', '용산구', '은평구', '종로구', '중구', '중랑구'],
  경기: ['수원시', '성남시', '의정부시', '안양시', '부천시', '광명시', '평택시', '동두천시', '안산시', '고양시', '과천시', '구리시', '남양주시', '오산시', '시흥시', '군포시', '의왕시', '하남시', '용인시', '파주시', '이천시', '안성시', '김포시', '화성시', '광주시', '양주시', '포천시', '여주시'],
  인천: ['중구', '동구', '미추홀구', '연수구', '남동구', '부평구', '계양구', '서구', '강화군', '옹진군'],
  부산: ['중구', '서구', '동구', '영도구', '부산진구', '동래구', '남구', '북구', '해운대구', '사하구', '금정구', '강서구', '연제구', '수영구', '사상구', '기장군'],
  대구: ['중구', '동구', '서구', '남구', '북구', '수성구', '달서구', '달성군'],
  광주: ['동구', '서구', '남구', '북구', '광산구'],
  대전: ['동구', '중구', '서구', '유성구', '대덕구'],
  울산: ['중구', '남구', '동구', '북구', '울주군'],
  세종: ['세종시'],
  강원: ['춘천시', '원주시', '강릉시', '동해시', '태백시', '속초시', '삼척시', '홍천군', '횡성군', '영월군', '평창군', '정선군', '철원군', '화천군', '양구군', '인제군', '고성군', '양양군'],
  충북: ['청주시', '충주시', '제천시', '보은군', '옥천군', '영동군', '증평군', '진천군', '괴산군', '음성군', '단양군'],
  충남: ['천안시', '공주시', '보령시', '아산시', '서산시', '논산시', '계룡시', '당진시', '금산군', '부여군', '서천군', '청양군', '홍성군', '예산군', '태안군'],
  전북: ['전주시', '군산시', '익산시', '정읍시', '남원시', '김제시', '완주군', '진안군', '무주군', '장수군', '임실군', '순창군', '고창군', '부안군'],
  전남: ['목포시', '여수시', '순천시', '나주시', '광양시', '담양군', '곡성군', '구례군', '고흥군', '보성군', '화순군', '장흥군', '강진군', '해남군', '영암군', '무안군', '함평군', '영광군', '장성군', '완도군', '진도군', '신안군'],
  경북: ['포항시', '경주시', '김천시', '안동시', '구미시', '영주시', '영천시', '상주시', '문경시', '경산시', '군위군', '의성군', '청송군', '영양군', '영덕군', '청도군', '고령군', '성주군', '칠곡군', '예천군', '봉화군', '울진군', '울릉군'],
  경남: ['창원시', '진주시', '통영시', '사천시', '김해시', '밀양시', '거제시', '양산시', '의령군', '함안군', '창녕군', '고성군', '남해군', '하동군', '산청군', '함양군', '거창군', '합천군'],
  제주: ['제주시', '서귀포시'],
};

/** region 문자열을 province / district 로 분리 */
function parseRegion(region: string | null): { province: string; district: string } {
  if (!region) return { province: '', district: '' };
  for (const [prov, dists] of Object.entries(REGIONS)) {
    if (region === prov) return { province: prov, district: '' };
    if (dists.includes(region)) return { province: prov, district: region };
  }
  return { province: region, district: '' };
}

async function uploadImageToS3(file: File): Promise<string> {
  const { data } = await apiClient.post<{ uploadUrl: string; fileUrl: string }>(
    '/media/presigned-url',
    { fileName: file.name, fileType: 'image' },
  );
  const xhr = new XMLHttpRequest();
  await new Promise<void>((resolve, reject) => {
    xhr.open('PUT', data.uploadUrl);
    xhr.setRequestHeader('Content-Type', file.type);
    xhr.onload = () => (xhr.status === 200 ? resolve() : reject(new Error(`S3 ${xhr.status}`)));
    xhr.onerror = () => reject(new Error('업로드 실패'));
    xhr.send(file);
  });
  return data.fileUrl;
}

export default function JobEditPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuthStore();
  const qc = useQueryClient();

  const { data: post, isLoading } = usePost(id);

  const [initialized, setInitialized] = useState(false);
  const [topType, setTopType] = useState<'offer' | 'seek' | 'promo'>('offer');
  const [selectedInstruments, setSelectedInstruments] = useState<string[]>([]);
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [imageUploading, setImageUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);

  const { register, handleSubmit, watch, setValue, reset, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { payType: 'NEGOTIABLE', payMin: 0 },
  });

  const category = watch('category');
  // 외부 지원 링크 (모집중이에요만)
  const [applyUrl, setApplyUrl] = useState('');
  // 원문 접수 마감 (외부 링크가 있을 때만). 처음 값은 지난 날이어도 그대로 저장할 수 있게 기억
  const [applyDeadline, setApplyDeadline] = useState('');
  const [savedDeadline, setSavedDeadline] = useState('');
  const payType = watch('payType');
  const payMin = watch('payMin');
  const province = watch('province');
  const isLowPay = payType === 'HOURLY' && payMin > 0 && payMin < MIN_HOURLY;
  const districts = province ? REGIONS[province] ?? [] : [];

  // 로그인 체크: 로그인 정보를 다 불러온 뒤에 판단 (주소로 바로 들어와도 튕기지 않게), 로그인 후 이 화면으로 돌아옴
  useRequireLogin();

  // 공고 데이터 로드 후 폼 초기화
  useEffect(() => {
    if (!post || initialized) return;

    // 본인 공고 아니면 상세 페이지로
    if (user && post.author.id !== user.id) {
      router.replace(`/jobs/${id}`);
      return;
    }

    const { province: prov, district: dist } = parseRegion(post.region);

    reset({
      title: post.title,
      content: post.content,
      category: post.category,
      province: prov,
      district: dist,
      payType: post.payType,
      payMin: post.payMin ?? 0,
      payMax: post.payMax ?? undefined,
    });
    setTopType(getTopType(post.category));
    setApplyUrl((post as any).applyUrl ?? '');
    setApplyDeadline((post as any).applyDeadline ?? '');
    setSavedDeadline((post as any).applyDeadline ?? '');
    setSelectedInstruments(post.instruments ?? []);
    setImageUrls(post.imageUrls ?? []);
    setInitialized(true);
  }, [post, user, id, initialized, reset, router]);

  const handleImageFiles = async (files: File[]) => {
    const remaining = MAX_IMAGES - imageUrls.length;
    const toUpload = files.slice(0, remaining);
    if (toUpload.length === 0) {
      toast.error(`이미지는 최대 ${MAX_IMAGES}장까지 첨부 가능합니다.`);
      return;
    }
    setImageUploading(true);
    try {
      const uploaded = await Promise.all(toUpload.map(uploadImageToS3));
      setImageUrls((prev) => [...prev, ...uploaded]);
    } catch {
      toast.error('이미지 업로드에 실패했습니다.');
    } finally {
      setImageUploading(false);
    }
  };

  const onSubmit = async (data: FormData) => {
    const link = topType === 'offer' ? normalizeApplyUrl(applyUrl) : null;
    if (link === 'invalid') {
      toast.error('지원 링크 주소를 확인해 주세요');
      document.getElementById('edit-apply-url')?.focus();
      return;
    }
    const deadline = link ? checkApplyDeadline(applyDeadline, toYmd(new Date())) : null;
    if (deadline === 'past' && applyDeadline !== savedDeadline) {
      toast.error('접수 마감은 오늘이나 그 뒤로 골라 주세요');
      document.getElementById('edit-apply-deadline')?.focus();
      return;
    }
    setSubmitting(true);
    const region = data.district || data.province || '';
    const payload = {
      title: data.title,
      content: data.content,
      category: data.category,
      region,
      payType: data.payType,
      payMin: data.payMin,
      payMax: data.payMax,
      instruments: selectedInstruments,
      imageUrls,
      applyUrl: link,
      applyDeadline: link ? applyDeadline || null : null,
    };
    try {
      await apiClient.patch(`/posts/${id}`, payload);
      toast.success('공고가 수정되었습니다');
      // 상세·목록이 고치기 전 내용을 보여 주지 않게
      await qc.invalidateQueries({ queryKey: ['posts'] });
      router.push(`/jobs/${id}`);
    } catch (error: any) {
      const msg = error?.response?.data?.message || '오류가 발생했습니다. 다시 시도해주세요';
      toast.error(Array.isArray(msg) ? msg.join(', ') : msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (isLoading || !initialized) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-8 space-y-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-16 rounded-xl bg-gray-200 animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <>
    <SubHeader title="공고 수정" />
    <div className="mx-auto max-w-2xl px-4 py-8">

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        {/* 카테고리 */}
        <Field label="카테고리" error={errors.category?.message}>
          {/* 상위 분류: 세그먼트 컨트롤 */}
          <div className="flex gap-1 mb-3" style={{ padding: 4, background: '#F4F4F5', borderRadius: 14 }}>
            {TOP_TYPES.map(t => (
              <button type="button" key={t.value}
                onClick={() => {
                  setTopType(t.value);
                  setValue('category', CATEGORIES_BY_TYPE[t.value][0].value);
                }}
                className="flex-1 py-3 text-center transition-all text-sm font-bold"
                style={{
                  borderRadius: 11, border: 'none',
                  background: topType === t.value ? '#FFFFFF' : 'transparent',
                  boxShadow: topType === t.value ? '0 1px 3px rgba(0,0,0,0.12)' : 'none',
                  color: topType === t.value ? '#171719' : '#989BA2',
                }}
              >
                {t.label}
                <div style={{ fontSize: 10, fontWeight: 400, marginTop: 2, color: topType === t.value ? '#70737C' : '#AEB0B6' }}>{t.desc}</div>
              </button>
            ))}
          </div>
          {/* 세부 카테고리: 공고는 바텀시트에서, 공연·연습실은 칩으로 */}
          {topType === 'promo' ? (
            <div className="flex flex-wrap gap-2">
              {CATEGORIES_BY_TYPE.promo.map((cat) => (
                <label key={cat.value} className="cursor-pointer">
                  <input type="radio" value={cat.value} {...register('category')} className="sr-only peer" />
                  <span className="block rounded-full border px-3 py-1.5 text-xs peer-checked:border-[#171719] peer-checked:bg-[#171719] peer-checked:text-white peer-checked:font-semibold transition-colors border-[#E1E2E4] text-[#37383C]">
                    {cat.label}
                  </span>
                </label>
              ))}
            </div>
          ) : (
            <CategorySheetField
              value={category}
              options={topType === 'seek' ? SEEK_CATEGORIES : OFFER_CATEGORIES}
              onChange={(v) => setValue('category', v, { shouldValidate: true })}
            />
          )}
        </Field>

        {topType === 'offer' && (
          <Field label="외부 지원 링크 (선택)">
            <input
              id="edit-apply-url"
              type="url"
              inputMode="url"
              autoCapitalize="none"
              autoCorrect="off"
              value={applyUrl}
              onChange={(e) => setApplyUrl(e.target.value)}
              placeholder="예) 원문 공고나 합창단 홈페이지 주소"
              maxLength={500}
              className="w-full rounded-xl border border-[#E1E2E4] px-4 py-3 text-sm outline-none focus:border-[#171719]"
            />
            <p className="mt-1.5 text-xs text-[#9CA3AF]">넣으면 반모 안 지원·채팅 대신 이 링크로 안내해요. 비우면 반모에서 지원받아요.</p>
            {applyUrl.trim() && (
              <ApplyDeadlineField id="edit-apply-deadline" value={applyDeadline} onChange={setApplyDeadline} />
            )}
          </Field>
        )}

        {/* 제목 */}
        <Field label="공고 제목" error={errors.title?.message}>
          <input
            {...register('title')}
            placeholder="예) [급구] 주일예배 반주자 구합니다"
            className="input-base"
          />
        </Field>

        {/* 악기 */}
        <Field label="악기">
          {/* 글쓰기와 같은 악기 고르기 (전체 악기·분류·검색) */}
          <InstrumentSelect value={selectedInstruments} onChange={setSelectedInstruments} />
        </Field>

        {/* 지역 */}
        <Field label="지역" error={errors.province?.message}>
          <div className="flex gap-2">
            <select
              {...register('province')}
              onChange={(e) => { setValue('province', e.target.value); setValue('district', ''); }}
              className="input-base flex-1"
            >
              <option value="">시/도 선택</option>
              {Object.keys(REGIONS).map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
            <select
              {...register('district')}
              disabled={!province}
              className="input-base flex-1 disabled:opacity-40"
            >
              <option value="">시/군/구 선택</option>
              {districts.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </div>
        </Field>

        {/* 페이 */}
        <Field label="급여 조건" error={errors.payMin?.message}>
          <div className="flex gap-2 mb-3">
            {(['NEGOTIABLE', 'HOURLY', 'PER_SESSION', 'MONTHLY'] as const).map((type) => (
              <label key={type} className="cursor-pointer flex-1">
                <input type="radio" value={type} {...register('payType')} className="sr-only peer" />
                <span className="block rounded-lg border border-gray-200 py-2 text-center text-xs peer-checked:border-[#1C1C1C] peer-checked:bg-[#F7F7F8] peer-checked:text-[#1C1C1C] peer-checked:font-semibold transition-colors">
                  {type === 'NEGOTIABLE' ? '협의' : type === 'HOURLY' ? '시급' : type === 'PER_SESSION' ? '회당' : '월급'}
                </span>
              </label>
            ))}
          </div>
          {payType !== 'NEGOTIABLE' && (
            <div className="space-y-2">
              <input
                {...register('payMin', { valueAsNumber: true })}
                type="number"
                placeholder="최소 금액 (원)"
                className={`input-base ${isLowPay ? 'border-red-400 bg-red-50' : ''}`}
              />
              {isLowPay && (
                <p className="text-xs text-red-500">
                  2024년 최저시급({MIN_HOURLY.toLocaleString()}원) 미만입니다.
                </p>
              )}
              <input
                {...register('payMax', { valueAsNumber: true })}
                type="number"
                placeholder="최대 금액 (원, 선택)"
                className="input-base"
              />
            </div>
          )}
        </Field>

        {/* 상세 내용 */}
        <Field label="상세 내용" error={errors.content?.message}>
          <textarea
            {...register('content')}
            rows={8}
            placeholder="공고 상세 내용을 입력하세요..."
            className="input-base resize-none"
          />
        </Field>

        {/* 이미지 첨부 */}
        <Field label={`이미지 첨부 (${imageUrls.length}/${MAX_IMAGES})`}>
          <div className="space-y-2">
            {imageUrls.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {imageUrls.map((url, i) => (
                  <div key={i} className="relative">
                    <div className="relative h-20 w-20 rounded-lg overflow-hidden border border-gray-200">
                      <Image src={url} alt={`첨부 ${i + 1}`} fill className="object-cover" />
                    </div>
                    <button
                      type="button"
                      onClick={() => setImageUrls((prev) => prev.filter((_, j) => j !== i))}
                      className="absolute -top-1 -right-1 h-5 w-5 rounded-full bg-red-500 text-white text-xs flex items-center justify-center hover:bg-red-600"
                    >
                      <CloseIcon size={11} />
                    </button>
                  </div>
                ))}
              </div>
            )}
            {imageUrls.length < MAX_IMAGES && (
              <button
                type="button"
                onClick={() => imageInputRef.current?.click()}
                disabled={imageUploading}
                className="flex items-center gap-2 rounded-xl border-2 border-dashed border-gray-200 px-4 py-3 text-sm text-gray-500 hover:border-[#1C1C1C] hover:text-[#1C1C1C] transition-colors disabled:opacity-50"
              >
                {imageUploading ? '업로드 중...' : '+ 이미지 추가 (jpg, png, webp · 최대 10MB)'}
              </button>
            )}
            <input
              ref={imageInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              className="hidden"
              onChange={(e: ChangeEvent<HTMLInputElement>) => {
                const files = Array.from(e.target.files ?? []);
                handleImageFiles(files);
                e.target.value = '';
              }}
            />
          </div>
        </Field>

        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => router.push(`/jobs/${id}`)}
            className="flex-1 rounded-xl border-2 border-gray-200 py-4 text-base font-semibold text-gray-600 hover:bg-gray-50 transition-colors"
          >
            취소
          </button>
          <button
            type="submit"
            disabled={submitting || imageUploading}
            className="flex-1 rounded-xl bg-[#37383C] py-4 text-base font-semibold text-white hover:bg-[#2A2B2F] transition-colors disabled:opacity-60"
          >
            {submitting ? '저장 중...' : '수정 완료'}
          </button>
        </div>
      </form>
    </div>
    </>
  );
}

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-1.5 block text-sm font-semibold text-gray-700">{label}</label>
      {children}
      {error && <p className="mt-1 text-xs text-red-500">{error}</p>}
    </div>
  );
}
