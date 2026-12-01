import localFont from 'next/font/local';

// Pretendard Variable (SIL OFL 1.1, see Pretendard-LICENSE.txt)
export const pretendard = localFont({
  src: './PretendardVariable.woff2',
  weight: '45 920',
  display: 'swap',
  variable: '--font-pretendard',
  fallback: ['-apple-system', 'BlinkMacSystemFont', 'system-ui', 'Roboto', 'Apple SD Gothic Neo', 'Noto Sans KR', 'sans-serif'],
});
