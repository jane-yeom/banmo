# 반모 (BANMO) — Product Requirements Document

> 작성일: 2026-12-01 (v1.2 2026-06-15 개정)
> 버전: **v2.0**
> 스택: Next.js 14 (Vercel) + NestJS + PostgreSQL (Railway)
> 상태: 운영 중 (banmo.kr)

### 변경 이력

| 버전 | 날짜 | 주요 변경 |
|------|------|-----------|
| v1.2 | 2026-06-15 | 채팅·알림·PWA 정책 정리 |
| v2.0 | 2026-12-01 | 메인 정보구조 개편(구해요/할게요/수다방/소식/프로필), 글쓰기 허브, 콩쿨 카테고리, 지원자 채택, 공고 자동 만료, 익명게시판 숨김, 신뢰점수·등급 기준 명시, 알려진 이슈 섹션 추가 |

---

## 1. 서비스 개요

**반모**는 반주자와 연주자·레슨 수요자를 연결하는 음악인 매칭 커뮤니티입니다.
"구해요 / 할게요" 공고, 1:1 실시간 채팅, 공개 프로필, 공연·콩쿨 소식, 커뮤니티(수다방)를 제공하며
모바일 우선(PWA)으로 iOS Safari / Android Chrome을 모두 지원합니다.

### 1.1 문제 정의

- 반주자 구인·구직이 지인 소개, 단톡방, 음대 게시판 등에 흩어져 있어 **찾기 어렵고 신뢰를 판단하기 어렵다.**
- 공연·연습실·콩쿨 정보가 한곳에 모여 있지 않다.
- 기존 범용 구인 플랫폼은 악기·반주 특화 정보(악기, 회당 페이, 공연 일시/장소)를 담지 못한다.

### 1.2 목표

| 목표 | 측정 지표 (KPI) |
|------|----------------|
| 매칭 성사 | 공고당 지원 수, 채택(ACCEPTED) 전환율, 공고 등록 → 첫 채팅까지 시간 |
| 재방문 | DAU/MAU, 출석 체크 참여율, PWA 홈화면 설치 수 |
| 신뢰 | 신고 처리 리드타임, 등급(EIGHTH 이상) 회원 비율 |
| 수익 | 프리미엄 상단노출 결제 건수·매출 |

### 1.3 비목표 (Non-goals)

- 플랫폼 내 반주료 에스크로/정산 (당사자 간 직접 거래)
- 네이티브 앱 스토어 배포 (PWA로 대체)

---

## 2. 기술 스택

| 레이어 | 기술 |
|--------|------|
| Frontend | Next.js 14 App Router, TypeScript, Tailwind CSS, Zustand, React Query |
| Backend | NestJS, TypeORM, PostgreSQL (`synchronize: true`), `@nestjs/schedule` |
| 인프라 | Vercel (프론트), Railway (백엔드 + DB) |
| 인증 | 카카오 OAuth 2.0, 이메일 가입, JWT (accessToken) |
| 실시간 | Socket.io (채팅, 알림) |
| 푸시알림 | Firebase Cloud Messaging (FCM) + Web Badge API |
| 파일 업로드 | AWS S3 |
| 결제 | 토스페이먼츠 |

---

## 3. 사용자 및 권한

### 3.1 페르소나

| 페르소나 | 니즈 |
|----------|------|
| 반주자 (피아노 전공생·프리랜서) | 반주 일감 찾기, 프로필로 본인 홍보 |
| 연주자·성악가·입시생 | 레슨/입시/콩쿨용 반주자 빠르게 구하기 |
| 학원·학교·공연 단체 | 레슨 강사·방과후 교사·공연도우미 채용 |
| 공연 기획자·연습실 운영자 | 공연·콩쿨·연습실 홍보 |

### 3.2 역할

| 역할 | 권한 |
|------|------|
| 비로그인 | 홈·목록·검색 조회. **공고 상세 진입 시 로그인 요구** |
| 일반 회원 (USER) | 공고 작성·지원·채택, 채팅, 수다방, 프로필·알림 관리, 결제 |
| 관리자 (ADMIN) | 별도 어드민 패널(`/admin`, 별도 로그인)에서 유저·게시물·신고·결제·QnA·공지 관리 |

---

## 4. 정보 구조 (IA)

### 4.1 하단 탭 (BottomNav)

| 탭 | 경로 | 비고 |
|----|------|------|
| 홈 | `/` | 섹션 스크롤형 메인 |
| 탐색 | `/jobs` | 공고 목록 (`?type=offer|seek`, `?category=`) |
| 글쓰기 | `/write` | 탭바 내 raised 버튼, 카테고리 허브 |
| 채팅 | `/chat` | 미읽음 채팅 수 뱃지 |
| 내정보 | `/mypage` (비로그인 시 `/login`) | |

### 4.2 콘텐츠 분류 (상위 타입 → 카테고리)

| 상위 타입 | 카테고리 (PostCategory) | 표시명 |
|-----------|------------------------|--------|
| **구해요** (offer) | JOB_OFFER | 반주자 구함 |
| | LESSON_OFFER | 레슨 구함 |
| | PERFORMANCE | 공연도우미 구인 |
| | AFTERSCHOOL | 방과후 교사 구인 |
| | ETC | 기타 |
| **할게요** (seek) | JOB_SEEK | 반주 할게요 |
| | LESSON_SEEK | 레슨 할게요 |
| | ETC | 기타 |
| **소식** (promo) | PROMO_CONCERT | 공연/연주회 |
| | PROMO_SPACE | 연습실 |
| | PROMO_CONTEST | 콩쿨 |
| **수다방** (board) | BoardType.FREE | 자유게시판 |
| (레거시, 신규 작성 불가) | TRADE_LESSON / TRADE_SPACE / TRADE_TICKET / TRADE_INSTRUMENT | 레슨·연습실·티켓 양도, 중고악기 — 기존 데이터 표시만 유지 |

> `ETC`는 구해요/할게요 양쪽에 존재하므로, 수정 화면에서는 `ETC` → 구해요로 판별된다. 상위 타입을 별도 컬럼으로 저장할지 검토 필요 (§10 참고).

---

## 5. 기능 요구사항

우선순위: **P0** 핵심(운영 중) · **P1** 개선 필요 · **P2** 향후

### 5.1 인증 — P0

- 카카오 로그인: OAuth 2.0 → JWT 발급. Safari SSL 차단 우회용 Next.js API Route 프록시(`/api/auth/kakao`)
- 이메일 회원가입(`/signup`) + 이메일 인증(`/auth/verify-email`), 닉네임·약관 동의, 가입 후 `/welcome`
- 비밀번호 재설정: 이메일 링크 (`/forgot-password` → `/reset-password`)
- 토큰 복원: `AuthRestorer`가 `/auth/me`로 검증, `isRestoring` 완료 전에는 리다이렉트 금지 (Safari PWA 콜드 스타트 대응)
- 카카오 인앱브라우저 감지 시 외부 브라우저로 열기 안내

### 5.2 공고: 구해요 / 할게요 — P0

- **작성** (`/write/jobs?type=offer|seek`): 상위 타입 → 카테고리, 제목, 악기(복수), 지역(시/도 → 시/구/군), 급여(협의/시급/회당/월급, 최소~최대), 상세내용, 이미지
- **목록** (`/jobs`): 상위 타입·카테고리 필터, 키워드 검색, 최신순. 프리미엄 공고 상단 노출. 마감 공고는 흐리게 표시
- **상세** (`/jobs/[id]`): 지원하기, 채팅하기, 찜, 신고, 공유, 조회수. 비로그인 시 로그인 유도
- **수정/삭제**: 작성자만. 수정 시 상위 타입·카테고리 변경 가능, 수정됨 표시(`isEdited`, `editedAt`)
- **상태 관리**: ACTIVE / CLOSED(마감) / HIDDEN(관리자 숨김). 작성자 마감·재오픈, 거래완료(`isCompleted`)
- **자동 만료**: 작성 시 `expiresAt = +30일`, 매시 스케줄러가 만료 공고와 `eventDateAt`이 지난 공고를 마감 처리

### 5.3 지원 & 채택 — P0

- 공고당 1인 1회 지원 (DB unique), 지원 메시지 첨부
- 작성자: 받은 지원 목록 확인 → **채택** 버튼 → 상태 ACCEPTED, "채택됨" 뱃지
- 지원자: 마이페이지에서 지원 현황(대기/채택/거절) 확인, 상태 변경 시 알림(APPLICATION_STATUS)
- 채택 시 신뢰점수 `DEAL_ACCEPTED +5`

### 5.4 소식 (공연·연습실·콩쿨) — P0

- 작성(`/write/promo`), 수정(`/write/promo/edit/[id]`), 목록(`/promo`), 상세(`/promo/[id]`)
- 공연 일시(`eventDate`/`eventDateAt`)·장소(`venue`) 저장 및 상세 노출
- 카테고리별 레이블 분기 — 가격: 공연 "관람료" / 콩쿨 "참가비" 등, 일시: 콩쿨 "일정", 장소 레이블 분기
- 일시가 지난 소식은 자동 마감

### 5.5 수다방 (커뮤니티) — P0

- 자유게시판(FREE): 글쓰기, 댓글, 좋아요, 인기글(`/board/hot`), 최근글
- 태그: 배열 형식 저장, 인기 태그·태그 검색·태그별 목록
- 중복 제출 방지 (작성 버튼 잠금)
- 익명게시판(ANONYMOUS): **현재 노출 숨김** — 재오픈 여부 결정 필요
- 공지(NOTICE): 관리자 전용

### 5.6 실시간 채팅 — P0

- 공고 상세 "채팅하기" → 1:1 채팅방 생성 (연결 공고 제목을 채팅 목록에 칩으로 표시)
- 텍스트 + 이미지(전송 전 미리보기 모달, S3 업로드)
- 읽음 표시: 내 메시지 "1"/"읽음", `lastSenderId`로 내가 보낸 메시지엔 N 뱃지 미표시
- 진입 시 최신 메시지로 즉시 스크롤, 해당 방 채팅 알림 자동 읽음
- UX: `position: fixed; inset: 0`, 키보드 표시 시 BottomNav 숨기고 입력창만 노출, 뒤로가기 `router.back()`

### 5.7 알림 — P0

- 실시간(Socket.io `user:{id}` room) → 토스트, 백그라운드는 FCM 푸시 + 앱 아이콘 배지
- 분리 정책: 상단 벨 = 채팅 제외 활동 / 하단 채팅 = 채팅 미읽음 수
- 타입: CHAT_MESSAGE / APPLICATION / APPLICATION_STATUS / KEYWORD / COMMENT / FAVORITE_POST / NOTICE / SYSTEM
- 채팅 푸시 제목 "OOO님의 메시지" + 내용 미리보기 40자, 알림 목록에서 같은 방은 최신 1개로 dedupe
- 설정: 타입별 ON/OFF(`/notifications/settings`), 키워드 알림(`/notifications/keywords`)

### 5.8 프로필 & 신뢰 — P0

- 공개 프로필(`/profile/[id]`): 닉네임, 악기, 지역, 경력, 자기소개, 이력서(PDF/이미지), 유튜브 URL 최대 3개
- 항목별 공개/비공개, `isProfilePublic=true` 시 홈 "프로필" 섹션 노출
- **신뢰점수 이벤트**: 공고 작성 +2 / 채택 +5 / 채팅 응답 +3 / 신고 접수 −10 / 사기 확정 −30(밴 검토). 출석 +0.1
- **음표 등급 (NoteGrade)**: 0~ 16분음표(SIXTEENTH) · 10+ 8분음표 · 30+ 4분음표 · 60+ 2분음표 · 100+ 온음표(WHOLE)
- 후기: 채팅 상대에게 별점 + 텍스트, 신뢰점수 반영
- 인증 뱃지: 본인인증 완료 회원

### 5.9 홈 (`/`) — P0

- 슬라이딩 배너 3종(반주자 찾기 / 반주 활동 / 공연 홍보), 4초 자동 슬라이드 + 스와이프
- 앵커 탭 바 **구해요 · 할게요 · 수다방 · 소식 · 프로필** — 탭 클릭 시 해당 섹션으로 스크롤
- 섹션별 최신 콘텐츠 + "더보기" 링크. 수다방 섹션은 실제 게시글 목록 표시(빈 경우 글쓰기 CTA)
- 프로필 섹션: 공개 프로필 가로 스크롤 카드

### 5.10 글쓰기 허브 (`/write`) — P0

- 4개 카드: 구해요 / 할게요 / 수다방 / 소식 → 각 작성 페이지로 이동
- 탐색 탭의 별도 공고작성 버튼은 제거 (진입점 단일화)

### 5.11 부가 기능

| 기능 | 내용 | 우선순위 |
|------|------|---------|
| 찜 | 공고 찜, `/favorites` 목록, 찜한 공고 알림 | P0 |
| 검색 | `/search` 통합 키워드 검색 | P0 (필터 고도화 P1) |
| 출석 체크 | 1일 1회, 연속·누적 출석 집계 | P0 |
| 신고 | 공고·게시글·유저 신고 → 어드민 처리 | P0 |
| 고객센터 | `/support` 공지, QnA, 문의(`/support/contact`) | P0 |
| 약관·개인정보처리방침 | `/terms`, `/privacy` | P0 |

### 5.12 결제 (프리미엄 상단 노출) — P0

| 상품 | 가격 | 기간 |
|------|------|------|
| PREMIUM_1DAY | 10,000원 | 1일 |
| PREMIUM_7DAY | 50,000원 | 7일 |
| PREMIUM_30DAY | 150,000원 | 30일 |

- 토스페이먼츠 결제 → `/payments/success|fail`, 성공 시 `isPremium=true`, `premiumExpiresAt` 설정
- 상태: PENDING / SUCCESS / FAILED / CANCELLED / REFUNDED, 어드민에서 내역·환불 관리

### 5.13 어드민 — P0

- 별도 로그인·비밀번호 재설정
- 대시보드, 유저(정지·밴), 게시물(공고 숨김), 게시판, 신고, QnA 답변, 공지 작성, 결제 내역

---

## 6. 비기능 요구사항

### 6.1 PWA

- `manifest.json` standalone, maskable 아이콘 미사용(Android 잘림 방지)
- iOS: `viewport-fit: cover`, `safe-area-inset` 적용
- 헤더 "앱 설치" → iOS/Android 단계별 설치 안내 모달

### 6.2 모바일 UX 정책

| 항목 | 구현 방식 |
|------|-----------|
| 하단 네비 | 56px 고정 + safe-area 하단 패딩 분리, 글쓰기 버튼은 탭바 내 raised |
| 탭 딜레이 제거 | `touch-action: manipulation` 전역 |
| 채팅방 | `position: fixed; inset: 0` |
| 프로필 이미지 | `width/height` 명시 + `objectFit: cover` (Safari 타원형 방지) |
| 한글 입력 | 태그 입력 등 Enter 처리 시 IME 조합 중(`isComposing`) 무시 |

### 6.3 디자인

- Lovable 팔레트 기반 무채색 톤(주색 `#1C1C1C`), 보라색 사용 안 함

### 6.4 보안·운영

- WebSocket CORS: banmo.kr 명시 (`*` + credentials 조합 금지)
- 비로그인 상세 접근 차단, 작성자 권한 검증은 백엔드에서 수행
- `synchronize: true` 운영 중 → enum 변경 시 데이터 마이그레이션 사전 수행 필수 (예: NoteGrade 리네임 사례)

---

## 7. 주요 흐름

### 7.1 인증

```
앱 시작 → AuthRestorer: localStorage 토큰 → /auth/me 검증
  → isRestoring true → false
  → 보호 페이지: 복원 완료 후 로그인 판단 → 미로그인 시 /login?redirect=...
```

### 7.2 매칭

```
구해요 공고 작성 (+2) → 할게요 회원 지원 (APPLICATION 알림)
  → 채팅으로 조율 → 작성자 채택 (APPLICATION_STATUS 알림, +5)
  → 작성자 마감/거래완료 또는 30일 후 자동 마감 → 후기 작성
```

### 7.3 알림

```
이벤트 → Socket.io 실시간 토스트 + FCM 백그라운드 푸시 + DB 저장
채팅방 입장 → 해당 방 CHAT_MESSAGE 알림 자동 읽음 → 뱃지 즉시 갱신
```

---

## 8. 라우트 구조

```
/                           홈 (섹션 스크롤)
/jobs                       공고 목록 (?type=offer|seek, ?category=)
/jobs/[id]                  공고 상세
/jobs/[id]/edit             공고 수정
/promo                      소식 목록
/promo/[id]                 소식 상세
/board, /board/[id]         수다방 목록/상세
/write                      글쓰기 허브
/write/jobs                 구해요·할게요 작성 (?type=)
/write/promo                소식 작성
/write/promo/edit/[id]      소식 수정
/write/board                수다방 작성 (?type=FREE)
/chat, /chat/[roomId]       채팅 목록/채팅방
/notifications              알림 (+ /settings, /keywords)
/profile/[id], /profile/edit
/mypage                     내 공고, 지원 현황, 받은 지원
/favorites, /search
/support (+ /notices, /qna, /contact)
/payments/success, /payments/fail
/login, /signup, /welcome, /forgot-password, /reset-password
/auth/callback, /auth/verify-email
/terms, /privacy
/admin (+ users, posts, boards, reports, qna, notices, payments, login)
```

---

## 9. 데이터 모델 요약

| 엔티티 | 핵심 필드 |
|--------|-----------|
| User | role, loginType, noteGrade, trustScore, isProfilePublic, 공개항목 설정 |
| Post | category, instruments[], region, payType/payMin/payMax/payText, status, isPremium/premiumExpiresAt, isCompleted, eventDate/eventDateAt/venue, expiresAt, imageUrls[] |
| Application | postId, applicantId (unique), message, status(PENDING/ACCEPTED/REJECTED) |
| Board | type(FREE/ANONYMOUS/NOTICE), title, content, tags[] |
| Notification | type, 수신자, 읽음 여부, 관련 리소스 |
| Payment | premiumType, amount, status, postId |
| Report | targetType, reason, status |
| 기타 | ChatRoom/Message, Favorite, Attendance, Review, Qna |

---

## 10. 알려진 이슈 (코드 기준, 2026-12-01)

| # | 이슈 | 영향 | 제안 |
|---|------|------|------|
| 1 | `/write/jobs`에 `ACADEMY_OFFER`(학원 채용) / `ACADEMY_SEEK`(학원 취업) 선택지가 있으나 백엔드 `PostCategory`에 없음 | 해당 카테고리로 작성 시 저장 실패 | 백엔드 enum 추가 또는 프론트 선택지 제거 중 결정 (허브 설명 문구에 "학원"이 있으므로 enum 추가 권장) |
| 2 | 홈 "프로필" 탭 링크가 `/profiles`인데 해당 페이지 없음 | "더보기" 시 404 | 프로필 목록 페이지 신설 (P1) |
| 3 | `POST /posts/test` 디버그 엔드포인트 노출 | 불필요한 공개 API | 제거 |
| 4 | `ETC` 카테고리가 구해요/할게요 공용 | 수정 시 할게요-기타가 구해요로 표시 | 상위 타입 컬럼 추가 또는 `SEEK_ETC` 분리 |
| 5 | 카테고리 표시명이 페이지마다 하드코딩되어 불일치 (예: 어드민 "티켓교환" vs 상세 "티켓 양도") | 표기 혼란 | 공용 상수 모듈로 통합 |

---

## 11. 로드맵

### P1 (다음 분기)

- [ ] 알려진 이슈 #1~#5 해소
- [ ] 프로필 목록 페이지(`/profiles`) — 악기·지역 필터
- [ ] 검색 고도화: 악기별·지역별·급여 필터
- [ ] 지역 2단계 선택을 프로필 편집에도 적용
- [ ] 익명게시판 재오픈 여부 결정 (모더레이션 정책 포함)

### P2

- [ ] 프리미엄 멤버십 (프로필 상단 노출)
- [ ] 이메일 알림
- [ ] 관리자 통계 대시보드 (§1.2 KPI 집계)
- [ ] `synchronize: true` → TypeORM 마이그레이션 전환
