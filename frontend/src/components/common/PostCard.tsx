import StatusBadge from '@/components/common/StatusBadge';
const CATEGORY_LABEL: Record<string, string> = {
  JOB_OFFER: '반주자 구함', JOB_SEEK: '반주 지원',
  LESSON_OFFER: '레슨 구함', LESSON_SEEK: '레슨 지원',
  PERFORMANCE: '공연 도우미', AFTERSCHOOL: '방과후 교사',
  ACADEMY_OFFER: '학원 채용', ACADEMY_SEEK: '학원 취업',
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
}

export default function PostCard({
  title,
  category,
  region,
  pay,
  noteGrade,
  categoryColor = 'bg-[#EAEBEC] text-[#1C1C1C]',
  isPremium = false,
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
