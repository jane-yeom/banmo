import StatusBadge from '@/components/common/StatusBadge';
import { JOB_CATEGORY_LABEL } from '@/constants/jobCategories';
import { dday } from '@/lib/audition';
const CATEGORY_LABEL: Record<string, string> = {
  ...JOB_CATEGORY_LABEL, // 공고 세부 분류 (constants/jobCategories.ts)
  PROMO_CONCERT: '공연/연주회', PROMO_SPACE: '연습실', PROMO_CONTEST: '콩쿨',
  TRADE_LESSON: '레슨양도', TRADE_SPACE: '연습실양도',
  TRADE_TICKET: '티켓양도', TRADE_INSTRUMENT: '중고악기',
};

interface PostCardProps {
  title: string;
  category: string;
  region: string;
  pay?: string;
  noteGrade?: string;
  categoryColor?: string;
  isPremium?: boolean;
  /** 외부 지원 링크가 있는 공고 (원문에서 지원) */
  external?: boolean;
  /** 외부 지원 공고의 원문 접수 마감 (YYYY-MM-DD) */
  externalDeadline?: string | null;
}

export default function PostCard({
  title,
  category,
  region,
  pay,
  noteGrade,
  categoryColor = 'bg-[#EAEBEC] text-[#1C1C1C]',
  isPremium = false,
  external = false,
  externalDeadline = null,
}: PostCardProps) {
  const categoryLabel = CATEGORY_LABEL[category] ?? category;

  return (
    <div className={`group relative rounded-xl bg-white p-4 shadow-sm transition-all duration-200 hover:shadow-md hover:-translate-y-0.5 cursor-pointer ${
      isPremium ? 'border border-[#E1E2E4]' : 'border border-gray-100'
    }`}>
      {isPremium && (
        <StatusBadge status="PREMIUM" style={{ position: 'absolute', top: -12, right: 12 }} />
      )}
      <div className="flex items-start justify-between gap-2 mb-2">
        <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${categoryColor}`}>
          {categoryLabel}
        </span>
        {external && <span className="text-[11px] font-medium text-[#989BA2] whitespace-nowrap pt-0.5">{externalDeadline ? `외부 지원 · ${dday(externalDeadline)}` : '외부 지원 ↗'}</span>}
      </div>
      <h3 className="text-sm font-semibold text-gray-900 line-clamp-2 mb-2 transition-colors">
        {title}
      </h3>
      <div className="flex items-center justify-between text-xs text-gray-500">
        <span>{region}</span>
        {pay && <span className="font-bold text-[#1C1C1C]">{pay}</span>}
      </div>
    </div>
  );
}
