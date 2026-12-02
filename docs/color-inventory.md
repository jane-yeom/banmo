# 반모 컬러 사용 현황 (2026-12-02)

시그니처 컬러를 정하기 전에, 블랙·화이트·회색이 아닌 **색이 들어간 곳**을 전부 찾아 정리했습니다.
`frontend/src` 전체를 검사했고(테스트 제외), 색 코드·Tailwind 색 클래스·rgba를 모두 포함합니다.

- 사용자 화면: 약 **375곳** (회색에 가까운 `#374151`·`#111827` 등 21곳 제외)
- 관리자 화면: 약 **240곳**

색은 성격에 따라 세 묶음으로 나눴습니다.

| 묶음 | 의미 | 시그니처 도입 시 |
|------|------|------------------|
| A. 브랜드 고정색 | 카카오·유튜브 등 외부 브랜드 | **그대로 유지** |
| B. 의미색 | 오류·성공·경고·프리미엄처럼 뜻이 있는 색 | **유지 권장** (톤만 정리) |
| C. 예전 디자인 잔재 | 보라·인디고·청록·분홍 등 화면마다 다른 포인트색 | **시그니처 컬러로 교체 대상** |

---

## A. 브랜드 고정색 (유지)

| 색 | 쓰이는 곳 | 파일 |
|----|-----------|------|
| 카카오 노랑 `#FEE500` | 카카오 로그인 버튼 | `app/(auth)/login/page.tsx:59` |
| 유튜브 빨강 `#FF0000` | 연주 영상 아이콘 | `app/profile/[id]/page.tsx:23`, `app/profile/edit/page.tsx:13`, `app/welcome/page.tsx:14`, `components/common/ResumeViewer.tsx:13` |

---

## B. 의미색 (유지 권장)

### 빨강: 오류 · 삭제 · 알림 개수
| 쓰이는 곳 | 색 | 파일 |
|-----------|----|------|
| 하단 탭 채팅 안읽음 숫자 | `#FF4242` | `components/layout/BottomNav.tsx:98` |
| 헤더 알림 숫자, 로그아웃 테두리 | `#EF4444`, `#FCA5A5` | `components/layout/Header.tsx:184, 383` |
| 채팅 목록 안읽음 점·숫자 | `#EF4444`, `bg-red-500` | `app/chat/page.tsx:116, 145` |
| 오류 토스트 | `#EF4444`, `bg-red-500` | `app/layout.tsx:90`, `components/common/Toast.tsx:9` |
| 신고 모달 아이콘 | `#EF4444` ×6 | `components/common/ReportModal.tsx:72~` |
| 입력 오류 문구 (영상 링크, 최저시급, 지원 실패 등) | `#FF4242`, `#EF4444`, `text-red-500` | `profile/edit:395`, `welcome:362`, `jobs/[id]/edit:347~350`, `jobs/[id]:94` |
| 사진 삭제 X 버튼 | `bg-red-500`, `#EF4444` | `jobs/[id]/edit:387`, `write/promo:190`, `write/promo/edit:183` |
| 최저시급 미만 뱃지 | `bg-red-50 text-red-600` | `components/common/PayBadge.tsx:27` |
| 찜 취소 버튼 | `text-red-400` | `app/favorites/page.tsx:94` |
| 받은 지원 "거절" 버튼 | `bg-red-50 text-red-600` | `app/mypage/page.tsx:460` |
| 결제 오류 문구 | `bg-red-50 text-red-600` | `components/payment/PremiumModal.tsx:165` |
| 고객센터 신고 분류 칩 | `bg-red-50 text-red-600` | `app/support/contact/page.tsx:35` |
| 커뮤니티 공지 칩 | `bg-red-100 text-red-600` | `app/(main)/board/[id]/page.tsx:24` |

### 초록: 성공 · 인증 · 수락
| 쓰이는 곳 | 색 | 파일 |
|-----------|----|------|
| 성공 토스트 | `#5AAB7A`, `bg-green-500` | `app/layout.tsx:87`, `components/common/Toast.tsx:8` |
| 본인인증 뱃지 (마이페이지 지원자 정보) | `#EAF6EF` / `#5AAB7A` | `app/mypage/page.tsx:101` |
| 채팅 상대 인증 표시, 차단 해제 | `#EAF6EF`, `#5AAB7A` | `app/chat/[roomId]/page.tsx:455, 543` |
| 받은 지원 "채택" 버튼 | `bg-green-100 text-green-700` | `app/mypage/page.tsx:453` |
| 신고 완료 아이콘 | `#5AAB7A` | `components/common/ReportModal.tsx:82` |
| 앱 설치 안내 "바로 설치 가능" 박스, 주소 복사됨 | `#E8F5E9`/`#2E7D32`, `#22C55E` | `components/common/InstallGuideModal.tsx:98, 144~146` |
| 결제 내역 "성공" 상태 | `bg-green-100 text-green-700` | `components/payment/PremiumModal.tsx:147` |

### 노랑 · 주황: 프리미엄 · 경고 · 별점
| 쓰이는 곳 | 색 | 파일 |
|-----------|----|------|
| 프리미엄 별 아이콘 (상태 뱃지) | `#E0A100` | `components/common/StatusBadge.tsx:94` |
| 프리미엄 혜택 박스 | `amber-50/100/700/800` | `components/payment/PremiumModal.tsx:105~107` |
| 소식 목록 프리미엄 카드 테두리 | `border-amber-300` | `app/(main)/promo/page.tsx:24` |
| 공고 상세 프리미엄 뱃지 (주석 처리됨) | `bg-amber-400` | `app/(main)/jobs/[id]/page.tsx:370` |
| 후기 별점 | `#FBBF24` | `components/common/ReviewModal.tsx:74` |
| 채팅 "연결 중" 안내 | `text-amber-600 bg-amber-50` | `app/chat/[roomId]/page.tsx:472` |
| 채팅 안읽음 "1" 표시 | `#F59E0B` | `app/chat/[roomId]/page.tsx:706` |
| 앱 설치 안내 "Safari에서만 가능" 경고 | `#FFF3CD` / `#856404` | `components/common/InstallGuideModal.tsx:80~82` |
| 공고 지원 완료 안내 | `#FEF6E4` / `#B7770D` | `app/(main)/jobs/[id]/page.tsx:99~101` |
| 고객센터 결제 분류 칩 | `bg-yellow-50 text-yellow-600` | `app/support/contact/page.tsx:34` |

---

## C. 예전 디자인 잔재 (시그니처 컬러로 교체 대상)

화면마다 포인트색이 제각각입니다. 시그니처 컬러를 정하면 이 묶음을 그 색 하나로 바꾸면 됩니다.

### C-1. 연보라 (예전 메인 색 `#7B82BE` 계열)
| 화면 | 쓰이는 곳 | 색 | 파일 |
|------|-----------|----|------|
| 404 페이지 | 배경, "404" 글자, 홈으로·공고 검색 버튼 | `#F4F3F9`, `#DDD9EF`, `#7B82BE`, `#5A63A8` | `app/not-found.tsx:9~45` |
| 오류 페이지 (2종) | 배경, 다시 시도·홈 버튼 | 같음 | `app/error.tsx:22~56`, `app/global-error.tsx:23~58` |
| 비밀번호 재설정 | 완료 아이콘, 입력칸 테두리, 배경 그라데이션, 그림자 | `#7B82BE`, `#DDD9EF`, `#ECEAF8` | `app/reset-password/page.tsx:52~155` |
| 이메일 인증 | 로딩·완료 아이콘, 배경, 그림자 | `#7B82BE`, `#ECEAF8` | `app/auth/verify-email/page.tsx:47~103` |
| 알림 목록 | 항목 구분선 | `#F4F3F9` ×4 | `app/notifications/page.tsx:123~` |
| 이용약관 · 개인정보처리방침 | 요약 박스 배경 | `#F4F3F9` | `app/terms/page.tsx:73`, `app/privacy/page.tsx:65` |
| 커뮤니티 글쓰기 | 구분선 | `#F4F3F9` | `app/write/board/page.tsx:276` |
| 커뮤니티 목록 | 인기 태그 칩 배경 | `#F4F3F9` | `app/(main)/board/page.tsx:40` |
| 빈 화면 공용 | (버튼은 이미 회색으로 교체됨) | – | `components/common/EmptyState.tsx` |

### C-2. 인디고 · 바이올렛
| 화면 | 쓰이는 곳 | 색 | 파일 |
|------|-----------|----|------|
| **홍보해요(소식) 목록** | 선택된 탭, 이미지 없는 카드 배경 그라데이션, 음표 아이콘, 지역 강조 글자, 검색칸 포커스 | `bg-indigo-600`, `from-indigo-50 to-indigo-100`, `#818CF8`, `text-indigo-700` | `app/(main)/promo/page.tsx:27~108` |
| 고객센터 메인 | 메뉴 카드 3종 그라데이션·테두리·아이콘 | indigo, blue 등 | `app/support/page.tsx:9~23` |
| 고객센터 FAQ | 선택 탭, Q 글자, 하단 문의 박스·버튼 | `bg-indigo-700`, `text-indigo-600`, `bg-indigo-50` | `app/support/qna/page.tsx:77~117` |
| 1:1 문의하기 | 문의 버튼, 입력칸 포커스, 일반문의 칩 | `bg-indigo-700`, `focus:border-indigo-400`, `bg-blue-50` | `app/support/contact/page.tsx:33~124` |
| 키워드 알림 설정 | 추가 버튼, 켜진 키워드 카드, 스위치, 안내 글자 | `violet-50~800` | `app/notifications/keywords/page.tsx:95~164` |
| 결제 완료 | 로딩 아이콘, 확인 버튼 | `text-violet-600`, `bg-violet-700` | `app/payments/success/page.tsx:39, 56` |
| 알림 드롭다운 (헤더 종) | 안읽은 알림 배경, 안읽음 점 | `bg-indigo-50`, `bg-indigo-600` | `components/notifications/NotificationBell.tsx:39, 54` |
| 채팅방 | 상대 "프로필" 링크 마우스오버 | `hover:text-purple-600` | `app/chat/[roomId]/page.tsx:422` |

### C-3. 청록 (커뮤니티)
| 쓰이는 곳 | 색 | 파일 |
|-----------|----|------|
| 커뮤니티 목록 탭, 검색 버튼, 자유게시판 칩 | `bg-teal-600`, `bg-teal-100 text-teal-700` | `app/(main)/board/page.tsx:22~198` |
| 커뮤니티 상세 "목록으로", 신고 모달 버튼, 입력 포커스, 자유게시판 칩 | `text-teal-600`, `bg-teal-600` | `app/(main)/board/[id]/page.tsx:22~143` |
| FAQ "A" 글자 | `text-teal-600` | `app/support/qna/page.tsx:104` |

### C-4. 분홍 (홍보해요 상세)
| 쓰이는 곳 | 색 | 파일 |
|-----------|----|------|
| 카테고리 칩 "공연/연주회" | `bg-pink-100 text-pink-700` | `app/(main)/promo/[id]/page.tsx:107` |
| "목록으로" 링크, 하단 버튼 | `text-pink-600`, `bg-pink-600` | `app/(main)/promo/[id]/page.tsx:73, 182` |
| 정보 아이콘 배경 | `#FEE2E2` | `app/(main)/promo/[id]/page.tsx:213` |
| 공고 상세 찜 하트 (켜짐) | `#E8789A` | `app/(main)/jobs/[id]/page.tsx:402` |

### C-5. 여러 색이 섞인 아이콘·카테고리 구분
| 쓰이는 곳 | 색 | 파일 |
|-----------|----|------|
| 홈 섹션 제목 아이콘 6종 (선+옅은 면) | `#7B82BE`, `#5AAB7A`, `#D4A03A`, `#D4784A`, `#5A63A8`, `#A06EC0` (96곳) | `components/common/SectionIcons.tsx` |
| 홈 섹션 아이콘 배경 | `#FEF6E4`, `#EAF6EF` | `app/page.tsx:198~199` |
| 알림 목록 종류별 아이콘·배경 (지원·키워드·댓글·찜·공지) | 초록, 금색, 파랑, 빨강, 보라 + 옅은 배경 | `app/notifications/page.tsx:16~31` |
| 알림 설정 항목 아이콘 배경 | `#EAF6EF`, `#F3EAF8`, `#FEF6E4` | `app/notifications/settings/page.tsx:172~202` |
| 공고 상세 "상위노출 하기" 버튼 | 초록 그라데이션 `#5AAB7A → #3D8A5E` | `app/(main)/jobs/[id]/page.tsx:605` |
| 예전 배너 컴포넌트 (현재 미사용) | 보라·파랑·분홍 그라데이션 | `components/HeroBanner.tsx:8~22` |

---

## 관리자 화면 (약 240곳)

관리자 화면은 대부분 **바이올렛·인디고**를 메인 색으로 씁니다(버튼, 탭, 페이지네이션, 로그인 화면 등).
사용자에게 보이지 않으므로 시그니처 컬러 도입 시 마지막에 일괄 교체하는 것을 권장합니다.

| 파일 | 개수 |
|------|------|
| `app/admin/users/page.tsx` | 47 |
| `app/admin/page.tsx` | 26 |
| `app/admin/qna/page.tsx` | 23 |
| `app/admin/posts/page.tsx` | 23 |
| `app/admin/reports/page.tsx` | 21 |
| `app/admin/payments/page.tsx` | 21 |
| `app/admin/notices/page.tsx` | 16 |
| `app/admin/login/page.tsx` | 16 |
| `app/admin/forgot-password/page.tsx` | 15 |
| `app/admin/reset-password/page.tsx` | 14 |
| `app/admin/boards/page.tsx` | 13 |
| `app/admin/layout.tsx` | 3 |

---

## 시그니처 컬러를 넣을 만한 자리 (참고)

지금 블랙·화이트 톤에서 **포인트로 딱 한 색**을 쓴다면 아래 자리가 자연스럽습니다.

- 선택된 탭·필터 칩 (지금은 검정)
- 알림·채팅 안읽음 숫자 (지금은 빨강)
- 등급 배지 오선 또는 음표
- 링크 글자, 입력칸 포커스 테두리
- 위 C 묶음 전체 (예전 포인트색 자리)
