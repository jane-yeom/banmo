import { CSSProperties, useId } from 'react';

/**
 * 카테고리 라인 아이콘 (24 그리드, 둥근 선)
 * - offer: 모집중이에요 — 두 손을 입가로 모아 "얘들아~" (두꺼운 팔)
 * - seek: 일자리구해요 — 한 손을 번쩍 든 "저요!!" (두꺼운 팔)
 * - board: 커뮤니티 — 세 사람이 겹친 모습
 * - promo: 홍보해요 — 소리가 퍼지는 확성기
 * - profile: 프로필 — 한 사람
 */
export type CategoryIconKey = 'offer' | 'seek' | 'board' | 'promo' | 'profile';

/** 몸통과 두꺼운 팔이 하나의 외곽선으로 이어지는 사람 (모집중이에요·일자리구해요) */
const ARM_FIGURES: Partial<Record<CategoryIconKey, { head: [number, number, number]; body: string; arms: string[] }>> = {
  // 양팔을 ㄴ자로 들어 올려 "얘들아~"
  offer: { head: [12, 8.2, 3], body: 'M6.5 18.5v-1.8a5.5 5.5 0 0 1 11 0v1.8z', arms: ['M7.6 14.4H4.8V9.8', 'M16.4 14.4h2.8V9.8'] },
  // 한 손을 번쩍 들고 "저요!!"
  seek: { head: [9, 8.2, 3], body: 'M3.5 18.5v-1.8a5.5 5.5 0 0 1 11 0v1.8z', arms: ['M12.6 13.8L16.4 6.6'] },
};
const ARM_WIDTH = 2;

const PATHS: Partial<Record<CategoryIconKey, JSX.Element>> = {
  board: (
    <>
      <circle cx="12" cy="8.2" r="2.8" />
      <path d="M7 18.5V16a5 5 0 0 1 10 0v2.5z" />
      <path d="M7.5 7.4a2.2 2.2 0 1 0-1.2 4.1" />
      <path d="M16.5 7.4a2.2 2.2 0 1 1 1.2 4.1" />
      <path d="M7 18.5H2v-1.6a4.4 4.4 0 0 1 4.3-4.4" />
      <path d="M17 18.5h5v-1.6a4.4 4.4 0 0 0-4.3-4.4" />
    </>
  ),
  promo: (
    <>
      <rect x="1.8" y="9.6" width="3.8" height="4.8" rx="1.1" />
      <path d="M5.6 9.8L15.4 5.2" />
      <path d="M5.6 14.2L15.4 18.8" />
      <path d="M15.4 5.2c.9 2.1 1.3 4.4 1.3 6.8s-.4 4.7-1.3 6.8" />
      <path d="M6.8 14.8l1.1 3.8h2.1l-.9-3" />
      <path d="M19.4 9.4l2.8-2.2" />
      <path d="M19.4 14.6l2.8 2.2" />
    </>
  ),
  profile: (
    <>
      <circle cx="12" cy="8.2" r="3" />
      <path d="M6.5 18.5v-1.8a5.5 5.5 0 0 1 11 0v1.8z" />
    </>
  ),
};

export default function CategoryIcon({
  name,
  size = 20,
  color = 'currentColor',
  strokeWidth,
  style,
}: {
  name: CategoryIconKey;
  size?: number;
  color?: string;
  /** 지정하지 않으면 크기에 맞춰 화면에서 약 1.5~2.4px 굵기 */
  strokeWidth?: number;
  style?: CSSProperties;
}) {
  const sw = strokeWidth ?? Math.min(1.8, Math.max(0.8, (24 * 1.8) / size * 0.9));
  const id = useId().replace(/:/g, '');
  const fig = ARM_FIGURES[name];
  const svgProps = {
    width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: color,
    strokeWidth: sw, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const,
    'aria-hidden': true, style: { display: 'block', flexShrink: 0, ...style },
  };

  if (fig) {
    const arms = fig.arms.map((d) => <path key={d} d={d} />);
    const armHole = <g stroke="#000" strokeWidth={ARM_WIDTH}>{arms}</g>;
    return (
      <svg {...svgProps}>
        <defs>
          {/* 팔 테두리: 팔 안쪽과 몸통 안쪽을 지움 */}
          <mask id={`${id}a`} maskUnits="userSpaceOnUse" x="-2" y="-2" width="28" height="28">
            <rect x="-2" y="-2" width="28" height="28" fill="#fff" stroke="none" />
            {armHole}
            <path d={fig.body} fill="#000" stroke="none" />
          </mask>
          {/* 몸통 테두리: 팔이 붙는 자리만 지움 */}
          <mask id={`${id}b`} maskUnits="userSpaceOnUse" x="-2" y="-2" width="28" height="28">
            <rect x="-2" y="-2" width="28" height="28" fill="#fff" stroke="none" />
            {armHole}
          </mask>
        </defs>
        <g mask={`url(#${id}a)`} strokeWidth={ARM_WIDTH + 2 * sw}>{arms}</g>
        <path d={fig.body} mask={`url(#${id}b)`} />
        <circle cx={fig.head[0]} cy={fig.head[1]} r={fig.head[2]} />
      </svg>
    );
  }

  return <svg {...svgProps}>{PATHS[name]}</svg>;
}
