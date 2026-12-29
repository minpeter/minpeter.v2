export type BookMaterialFinish =
  "cloth" | "foil" | "kraft" | "matte" | "uncoated";

export interface ShelfBook {
  author: string;
  backSrc: string;
  backTone: string;
  coverSrc: string;
  coverWidth: number;
  date: string;
  finish: BookMaterialFinish;
  hardcover?: boolean;
  hasReceiptBookmark?: boolean;
  height: number;
  /** Physical book dimensions in millimeters from official publisher specs. */
  heightMm: number;
  id: string;
  note: string;
  pageEdgeTint?: string;
  pages?: string;
  place: string;
  ribbonColor?: string;
  spineBg: string;
  spineSrc: string;
  thickness: number;
  thicknessMm: number;
  title: string;
  widthMm: number;
}

export const KYOBO_RECEIPT_BOOKMARK = {
  src: "/assets/blog/2026-retro/shelf/kyobo-receipt-bookmark.webp",
} as const;

export const READING_SHELF_2026: readonly ShelfBook[] = [
  {
    author: "무라카미 하루키",
    backSrc: "/assets/blog/2026-retro/shelf/windup-bird-2-back.webp",
    backTone: "#b99565",
    coverSrc: "/assets/blog/2026-retro/shelf/windup-bird-2-front.webp",
    coverWidth: 136,
    date: "26. 02. 07.",
    finish: "kraft",
    height: 200,
    heightMm: 188,
    id: "windup-bird-2",
    note: "서가 앞에서 고른 날, 뒤 책장에 구판 《퇴마록》이 꽂혀 있었다",
    place: "서가 앞",
    spineBg: "#bc9867",
    spineSrc: "/assets/blog/2026-retro/shelf/windup-bird-2-spine.webp",
    thickness: 26,
    thicknessMm: 24,
    title: "태엽 감는 새 연대기 2: 예언하는 새",
    widthMm: 128,
  },
  {
    author: "아서 C. 클라크",
    backSrc: "/assets/blog/2026-retro/shelf/rama-back.webp",
    backTone: "#151518",
    coverSrc: "/assets/blog/2026-retro/shelf/rama-front.webp",
    coverWidth: 146,
    date: "26. 02. 22.",
    finish: "matte",
    height: 210,
    heightMm: 197,
    id: "rama",
    note: "파란 열람석에 앉아 노턴 선장과 라마의 바다를 펼쳤다",
    pages: "p.176–177",
    place: "장기도서관 파란 열람석",
    spineBg: "#17171b",
    spineSrc: "/assets/blog/2026-retro/shelf/rama-spine.webp",
    thickness: 25,
    thicknessMm: 23,
    title: "라마와의 랑데부",
    widthMm: 137,
  },
  {
    author: "프랭크 허버트",
    backSrc: "/assets/blog/2026-retro/shelf/dune-1-back.webp",
    backTone: "#141414",
    coverSrc: "/assets/blog/2026-retro/shelf/dune-1-front.webp",
    coverWidth: 165,
    date: "2026 완독",
    finish: "foil",
    height: 250,
    heightMm: 235,
    id: "dune-1",
    note: "2021년 겨울 사두고 2024년 회고에서도 미뤄뒀던 944쪽 벽돌을 드디어 완독했다",
    pageEdgeTint: "#d9a74c",
    place: "5년 만의 완독",
    spineBg: "#141414",
    spineSrc: "/assets/blog/2026-retro/shelf/dune-1-spine.webp",
    thickness: 53,
    thicknessMm: 50,
    title: "듄 신장판 1",
    widthMm: 155,
  },
  {
    author: "고혜원",
    backSrc: "/assets/blog/2026-retro/shelf/night-pharmacy-back.webp",
    backTone: "#262b44",
    coverSrc: "/assets/blog/2026-retro/shelf/night-pharmacy-front.webp",
    coverWidth: 144,
    date: "26. 10. 02.",
    finish: "uncoated",
    hasReceiptBookmark: true,
    height: 213,
    heightMm: 200,
    id: "night-pharmacy",
    note: "120쪽 대사를 서서 읽고 3분 뒤 키오스크에서 《퇴마록 1》과 나란히 결제",
    pages: "p.120–121",
    place: "교보문고 대전점 · 18:21",
    spineBg: "#282e48",
    spineSrc: "/assets/blog/2026-retro/shelf/night-pharmacy-spine.webp",
    thickness: 23,
    thicknessMm: 21,
    title: "어둔 밤을 지키는 야간약국",
    widthMm: 135,
  },
  {
    author: "이우혁",
    backSrc: "/assets/blog/2026-retro/shelf/toemarok-1-back.webp",
    backTone: "#c4241a",
    coverSrc: "/assets/blog/2026-retro/shelf/toemarok-1-front.webp",
    coverWidth: 131,
    date: "26. 10. 02. — 12. 07.",
    finish: "cloth",
    hardcover: true,
    height: 197,
    heightMm: 185,
    id: "toemarok-1",
    note: "강가 자갈밭, 밤 10:56 차 안, 폰을 집에 두고 도망친 동네 카페까지",
    pages: "p.94–95",
    place: "강가 자갈밭 · 차 안 · 카페",
    ribbonColor: "#141416",
    spineBg: "#c4241a",
    spineSrc: "/assets/blog/2026-retro/shelf/toemarok-1-spine.webp",
    thickness: 26,
    thicknessMm: 24,
    title: "신 퇴마록 신세편 1",
    widthMm: 123,
  },
  {
    author: "이우혁",
    backSrc: "/assets/blog/2026-retro/shelf/toemarok-2-back.webp",
    backTone: "#c4241a",
    coverSrc: "/assets/blog/2026-retro/shelf/toemarok-2-front.webp",
    coverWidth: 131,
    date: "26. 12. 10.",
    finish: "cloth",
    hardcover: true,
    height: 197,
    heightMm: 185,
    id: "toemarok-2",
    note: "“밥 대신 책 사야지” 하며 바로 들여온 두 번째 붉은 양장본",
    place: "대전 자취방",
    ribbonColor: "#141416",
    spineBg: "#c4241a",
    spineSrc: "/assets/blog/2026-retro/shelf/toemarok-2-spine.webp",
    thickness: 25,
    thicknessMm: 23,
    title: "신 퇴마록 신세편 2",
    widthMm: 123,
  },
  {
    author: "이우혁",
    backSrc: "/assets/blog/2026-retro/shelf/toemarok-3-back.webp",
    backTone: "#c4241a",
    coverSrc: "/assets/blog/2026-retro/shelf/toemarok-3-front.webp",
    coverWidth: 131,
    date: "26. 12. 13.",
    finish: "cloth",
    hardcover: true,
    height: 197,
    heightMm: 185,
    id: "toemarok-3",
    note: "자취방 책상 캘리퍼스 옆에 1·2·3권을 다 펼쳐 놓고서야 직성이 풀렸다",
    place: "대전 자취방 책상",
    ribbonColor: "#141416",
    spineBg: "#c4241a",
    spineSrc: "/assets/blog/2026-retro/shelf/toemarok-3-spine.webp",
    thickness: 26,
    thicknessMm: 24,
    title: "신 퇴마록 신세편 3",
    widthMm: 123,
  },
] as const;
