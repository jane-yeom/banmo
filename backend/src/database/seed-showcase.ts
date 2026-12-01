/**
 * 디자인 확인용 쇼케이스 게시물 10개 (개발 DB 전용)
 * - 이미지: frontend/public/seed/*.jpg (가상의 공연·장소로 만든 일러스트/포스터)
 * - 다시 실행하면 이전 쇼케이스 게시물을 지우고 새로 넣는다
 * 실행: npm run seed:showcase
 */
import 'reflect-metadata';
import * as fs from 'fs';
import * as path from 'path';
import { DataSource, In, Like } from 'typeorm';
import { User } from '../users/user.entity';
import { Post, PostCategory, PayType, PostStatus } from '../posts/post.entity';
import { Board, BoardType } from '../board/board.entity';
import { BoardComment } from '../board/board-comment.entity';

function loadEnv() {
  const envFile = process.env.NODE_ENV === 'development' ? '.env.development' : '.env';
  const envPath = path.resolve(__dirname, '../..', envFile);
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, 'utf-8').split('\n')) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const i = t.indexOf('=');
    if (i < 0) continue;
    const k = t.slice(0, i).trim();
    if (!(k in process.env)) process.env[k] = t.slice(i + 1).trim();
  }
}
loadEnv();

const url = process.env.DATABASE_URL ?? '';
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(url)) {
  console.error('❌ 로컬 개발 DB(localhost)에서만 실행할 수 있습니다.');
  process.exit(1);
}

const ds = new DataSource({
  type: 'postgres',
  url,
  entities: [User, Post, Board, BoardComment],
  synchronize: false,
});

// 최신순 목록 맨 위에 오도록 몇 분 간격으로 배치
const ago = (step: number) => new Date(Date.now() - step * 5 * 60_000);
const daysLater = (d: number) => new Date(Date.now() + d * 86400_000);

const BOARD_TITLES = [
  '반주자분들 리허설 몇 번 하고 들어가세요?',
  '연말 공연 시즌 반주료, 다들 어떻게 받으시나요',
];

async function run() {
  await ds.initialize();
  const users = ds.getRepository(User);
  const posts = ds.getRepository(Post);
  const boards = ds.getRepository(Board);

  const byEmail = async (email: string) => {
    const u = await users.findOne({ where: { email } });
    if (!u) throw new Error(`시드 유저 없음: ${email} (먼저 npm run seed 실행)`);
    return u;
  };
  const pianist = await byEmail('pianist@banmo.com');
  const violin = await byEmail('violin@banmo.com');
  const cello = await byEmail('cello@banmo.com');
  const flute = await byEmail('flute@banmo.com');
  const guitar = await byEmail('guitar@banmo.com');

  const base = (p: Partial<Post>): Partial<Post> => ({
    status: PostStatus.ACTIVE,
    instruments: [],
    imageUrls: [],
    payType: PayType.NEGOTIABLE,
    payMin: 0,
    expiresAt: daysLater(30),
    ...p,
  });

  const items: Partial<Post>[] = [
    base({
      category: PostCategory.PROMO_CONCERT,
      title: '[12/20] 겨울밤의 세레나데 - 바이올린 & 피아노 듀오 리사이틀',
      content:
        '연말을 맞아 바이올린과 피아노 듀오 리사이틀을 엽니다.\n\n' +
        'Program\n- J. Brahms  Violin Sonata No.1 "Rain"\n- C. Franck  Violin Sonata in A major\n- F. Kreisler  Liebesleid / Liebesfreud\n\n' +
        '공연 후 로비에서 짧은 팬미팅이 있어요. 반모 회원분들은 채팅으로 문의 주시면 학생가로 예매 도와드릴게요!',
      region: '서울 서초구',
      instruments: ['바이올린', '피아노'],
      eventDate: '2026-12-20 19:30',
      eventDateAt: new Date('2026-12-20T19:30:00+09:00'),
      venue: '서초 아트스페이스 B홀',
      payText: '전석 30,000원 (학생 20,000원)',
      imageUrls: ['/seed/concert-duo.jpg'],
      authorId: violin.id,
      createdAt: ago(1),
      viewCount: 128,
    }),
    base({
      category: PostCategory.PROMO_CONCERT,
      title: '송년 합창 갈라 콘서트 (무료 관람 · 사전 신청)',
      content:
        '반모 시민합창단 송년 갈라 콘서트에 초대합니다.\n\n' +
        '메시아 中 할렐루야, 고향의 봄, 크리스마스 캐럴 메들리 등 가족과 함께 듣기 좋은 곡들로 준비했어요.\n' +
        '전석 무료이며 좌석이 한정되어 있어 사전 신청 부탁드립니다.',
      region: '서울 마포구',
      eventDate: '2026-12-27 17:00',
      eventDateAt: new Date('2026-12-27T17:00:00+09:00'),
      venue: '마포 하늘숲 문화홀',
      payText: '무료',
      imageUrls: ['/seed/concert-choir.jpg'],
      authorId: cello.id,
      createdAt: ago(3),
      viewCount: 87,
    }),
    base({
      category: PostCategory.PROMO_CONTEST,
      title: '제3회 반모 청소년 피아노 콩쿨 참가자 모집',
      content:
        '초·중·고등부 피아노 콩쿨 참가자를 모집합니다.\n\n' +
        '- 접수: 2026.12.1 ~ 2027.1.15\n- 예선: 2027.1.30 영상 심사\n- 본선: 2027.2.7 송파 음악홀\n\n' +
        '대상 장학금 100만원, 입상자에게는 갈라 연주회 무대가 주어집니다. 자세한 요강은 첨부 포스터를 확인해주세요.',
      region: '서울 송파구',
      instruments: ['피아노'],
      eventDate: '2027-02-07 10:00',
      eventDateAt: new Date('2027-02-07T10:00:00+09:00'),
      venue: '송파 음악홀',
      payText: '60,000원',
      imageUrls: ['/seed/contest-piano.jpg'],
      authorId: pianist.id,
      createdAt: ago(5),
      viewCount: 214,
    }),
    base({
      category: PostCategory.PROMO_SPACE,
      title: '서초역 그랜드피아노 연습실 대여 (방음 완비 · 24시간)',
      content:
        '야마하 C3 그랜드피아노가 있는 개인 연습실입니다.\n\n' +
        '- 완전 방음 · 냉난방 · 보면대 2개\n- 24시간 무인 운영 (도어락)\n- 앙상블 리허설 3인까지 가능\n\n' +
        '정기 이용(월 단위) 시 할인해드려요. 사진은 실제 배치와 같습니다.',
      region: '서울 서초구',
      instruments: ['피아노'],
      venue: '서초역 3번 출구 도보 3분',
      payText: '1시간 12,000원 · 월 정기 협의',
      imageUrls: ['/seed/space-room.jpg', '/seed/space-piano.jpg'],
      authorId: pianist.id,
      createdAt: ago(7),
      viewCount: 63,
    }),
    base({
      category: PostCategory.JOB_OFFER,
      title: '송파 잠실 교회 성가대 반주자 모십니다 (주 1회 + 연습)',
      content:
        '주일 오전 예배와 수요일 저녁 성가대 연습 반주해주실 분을 찾습니다.\n\n' +
        '- 주일 09:30 ~ 12:30, 수요일 20:00 ~ 21:30\n- 그랜드피아노 / 오르간 (오르간 가능자 우대)\n- 사례 월 60만원 (협의 가능)\n\n' +
        '편하게 채팅 주세요. 1월부터 시작 예정입니다.',
      region: '서울 송파구',
      instruments: ['피아노'],
      payType: PayType.MONTHLY,
      payMin: 600000,
      payText: '월 60만원',
      imageUrls: ['/seed/job-choir.jpg'],
      authorId: flute.id,
      createdAt: ago(2),
      viewCount: 45,
    }),
    base({
      category: PostCategory.LESSON_OFFER,
      title: '초등 4학년 피아노 레슨 선생님 구해요 (분당 · 주 2회)',
      content:
        '아이가 체르니 30 진도 중이고 내년 학생 콩쿨 준비를 해보고 싶어해요.\n' +
        '주 2회 방문 레슨 가능하신 선생님 찾습니다. 평일 오후 5시 이후 희망합니다.',
      region: '경기 성남시',
      instruments: ['피아노'],
      payType: PayType.PER_SESSION,
      payMin: 45000,
      payText: '회당 45,000원',
      authorId: guitar.id,
      createdAt: ago(4),
      viewCount: 32,
    }),
    base({
      category: PostCategory.JOB_SEEK,
      title: '성악 · 기악 반주 합니다 (입시 · 콩쿨 · 독주회 · 녹음)',
      content:
        '음대 피아노과 졸업, 반주 경력 7년입니다.\n\n' +
        '- 성악 입시 / 콩쿨 반주 다수\n- 바이올린 · 첼로 · 플루트 독주회 반주\n- 녹음실 세션 경험 있음\n\n' +
        '서울 전 지역, 경기 남부 출장 가능해요. 레퍼토리 리스트는 채팅으로 보내드릴게요.',
      region: '서울 강남구',
      instruments: ['피아노'],
      payType: PayType.PER_SESSION,
      payMin: 100000,
      payText: '회당 10만원부터 (협의)',
      imageUrls: ['/seed/seek-pianist.jpg'],
      authorId: pianist.id,
      createdAt: ago(6),
      viewCount: 98,
    }),
    base({
      category: PostCategory.LESSON_SEEK,
      title: '취미 성인 피아노 레슨 해드려요 (1:1 · 망원동 스튜디오)',
      content:
        '처음 시작하는 성인분들도 부담 없이 배우실 수 있게 좋아하는 곡 위주로 진행해요.\n' +
        '개인 스튜디오(업라이트 피아노)에서 1:1로 수업합니다. 첫 상담 레슨은 무료!',
      region: '서울 마포구',
      instruments: ['피아노'],
      payType: PayType.PER_SESSION,
      payMin: 50000,
      payText: '회당 50,000원 (월 4회 18만원)',
      imageUrls: ['/seed/lesson-studio.jpg'],
      authorId: violin.id,
      createdAt: ago(8),
      viewCount: 51,
    }),
  ];

  // 이전 쇼케이스 정리 (같은 제목 + 이전 실행이 남긴 #showcase 표식)
  const oldPosts = await posts.find({ where: [{ title: In(items.map((p) => p.title!)) }, { content: Like('%#showcase%') }] });
  if (oldPosts.length) await posts.remove(oldPosts);
  await boards.delete({ title: In(BOARD_TITLES) });

  for (const p of items) await posts.save(posts.create(p));
  console.log(`📋 쇼케이스 공고/소식 ${items.length}개 등록`);

  const boardItems: Partial<Board>[] = [
    {
      type: BoardType.FREE,
      title: BOARD_TITLES[0],
      content:
        '다음 주 성악 독주회 반주가 잡혔는데 리허설을 두 번밖에 못 한대요.\n' +
        '곡이 열 곡 넘어서 좀 불안한데, 보통 독주회 반주는 리허설 몇 번 정도 하시나요?\n' +
        '홀 리허설은 따로 치는지도 궁금해요.',
      tags: '리허설,독주회,성악반주',
      authorId: cello.id,
      createdAt: ago(0.5),
      viewCount: 41,
      likeCount: 6,
    },
    {
      type: BoardType.FREE,
      title: BOARD_TITLES[1],
      content:
        '연말이라 송년회, 교회 행사, 학원 발표회 반주 요청이 몰리네요.\n' +
        '리허설 포함 회당으로 받으시는지, 행사 단위로 받으시는지 궁금합니다.\n' +
        '저는 지금까지 행사당 15~20 정도 받았는데 적정한지 모르겠어요.',
      tags: '반주료,연말공연,프리랜서',
      authorId: guitar.id,
      createdAt: ago(2.5),
      viewCount: 76,
      likeCount: 12,
    },
  ];
  for (const b of boardItems) await boards.save(boards.create(b as Board));
  console.log(`💬 쇼케이스 수다방 글 ${boardItems.length}개 등록`);

  await ds.destroy();
}

run().catch((e) => {
  console.error('❌ 쇼케이스 시드 실패:', e);
  process.exit(1);
});
