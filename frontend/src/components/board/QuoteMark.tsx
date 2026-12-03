'use client';

/** 속마음을 옮겨 적은 듯한 연한 따옴표 (질문 게시판처럼 보이지 않게) */
export default function QuoteMark({ size = 34 }: { size?: number }) {
  return (
    <span aria-hidden style={{
      display: 'block', fontFamily: 'Georgia, serif', fontWeight: 700, color: '#D7D8DB',
      fontSize: size, lineHeight: `${Math.round(size * 0.53)}px`, height: Math.round(size * 0.47),
    }}>“</span>
  );
}
