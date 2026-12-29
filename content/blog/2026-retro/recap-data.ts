export type ChapterId =
  | "wish"
  | "upstream"
  | "moves"
  | "stages"
  | "shell"
  | "homelab"
  | "boxes"
  | "repair"
  | "hired"
  | "relay"
  | "store"
  | "phones"
  | "models"
  | "year"
  | "closing";

type ChapterTone = "black" | "blue" | "page";

export interface Chapter {
  /** Real date the chapter happened on. */
  readonly date: string;
  readonly holdMs: number;
  readonly id: ChapterId;
  readonly title: string;
  readonly tone: ChapterTone;
}

/** Told in the order it happened. */
export const CHAPTERS: readonly Chapter[] = [
  {
    date: "2026-01-31",
    holdMs: 6500,
    id: "wish",
    title: "딱 3배로 더 미쳐보자",
    tone: "page",
  },
  {
    date: "2026-02-24",
    holdMs: 8000,
    id: "upstream",
    title: "남의 코드에 82번 머지됐다",
    tone: "page",
  },
  {
    date: "2026-03-27",
    holdMs: 11_500,
    id: "moves",
    title: "백팩 하나 메고 샌프란시스코에 갔다",
    tone: "page",
  },
  {
    date: "2026-04-25",
    holdMs: 8000,
    id: "stages",
    title: "행사를 열네 번 열었다",
    tone: "page",
  },
  {
    date: "2026-07-29",
    holdMs: 9000,
    id: "shell",
    title: "명령어를 직접 치지 않게 됐다",
    tone: "page",
  },
  {
    date: "2026-09-02",
    holdMs: 8000,
    id: "homelab",
    title: "램 128GB는 하루를 못 갔다",
    tone: "page",
  },
  {
    date: "2026-10-01",
    holdMs: 6500,
    id: "boxes",
    title: "책상이 없어서 박스를 쌓았다",
    tone: "black",
  },
  {
    date: "2026-10-30",
    holdMs: 6500,
    id: "repair",
    title: "시급 $7.50",
    tone: "page",
  },
  {
    date: "2026-11-09",
    holdMs: 6500,
    id: "hired",
    title: "디스코드에서 취업됨",
    tone: "blue",
  },
  {
    date: "2026-11-16",
    holdMs: 8000,
    id: "relay",
    title: "토큰이 지나가는 길도 직접 깔았다",
    tone: "black",
  },
  {
    date: "2026-11-24",
    holdMs: 9000,
    id: "store",
    title: "보드를 산 지 8일 만에 가게를 열었다",
    tone: "black",
  },
  {
    date: "2026-12-06",
    holdMs: 9000,
    id: "phones",
    title: "아이폰을 통째로 맡겼다",
    tone: "page",
  },
  {
    date: "2026-12-14",
    holdMs: 9000,
    id: "models",
    title: "첫 모델은 망가뜨렸다",
    tone: "page",
  },
  {
    date: "2026-12-25",
    holdMs: 8000,
    id: "year",
    title: "3배를 빌었는데 7.84배가 됐다",
    tone: "page",
  },
  {
    date: "2026-12-31",
    holdMs: 0,
    id: "closing",
    title: "읽는 동안 즐거운 소설",
    tone: "page",
  },
];

export const DAYS_IN_YEAR = 365;
const DAY_MS = 86_400_000;
const YEAR_START = Date.UTC(2026, 0, 1);

/** Zero-based day of 2026, from an ISO calendar date. */
export function dayOfYear(date: string): number {
  return Math.round((Date.parse(`${date}T00:00:00Z`) - YEAR_START) / DAY_MS);
}

export function formatChapterDate(date: string): string {
  const [, month, day] = date.split("-");
  return `${Number(month)}월 ${Number(day)}일`;
}

/**
 * Contributions per day, 1 Jan to 25 Dec 2026, read from the public GitHub
 * calendar on 25 Dec (359 days, 17,643 total, 331 active).
 */
export const DAILY_CONTRIBUTIONS: readonly number[] = [
  5, 35, 6, 0, 16, 218, 41, 34, 43, 12, 26, 15, 4, 1, 0, 20, 4, 8, 27, 10, 19,
  7, 3, 6, 1, 2, 4, 2, 11, 1, 0, 0, 2, 11, 7, 9, 3, 3, 0, 10, 10, 17, 25, 4, 7,
  3, 0, 4, 12, 10, 22, 0, 0, 8, 23, 7, 4, 17, 15, 221, 63, 28, 17, 12, 31, 38,
  94, 35, 2, 10, 6, 51, 0, 1, 6, 5, 4, 53, 35, 18, 3, 1, 76, 51, 28, 25, 7, 0,
  77, 26, 3, 3, 3, 2, 5, 10, 6, 15, 39, 1, 1, 16, 1, 0, 15, 41, 23, 0, 0, 2, 34,
  9, 2, 2, 0, 3, 3, 5, 1, 0, 6, 0, 28, 13, 9, 19, 0, 0, 0, 0, 11, 13, 2, 48, 23,
  18, 12, 21, 7, 10, 41, 3, 36, 46, 3, 21, 53, 39, 24, 20, 15, 42, 20, 2, 15, 8,
  62, 2, 34, 7, 11, 25, 63, 14, 31, 83, 234, 78, 77, 81, 19, 0, 41, 47, 29, 37,
  38, 124, 49, 101, 122, 15, 17, 59, 90, 3, 118, 38, 52, 116, 32, 2, 4, 16, 8,
  26, 27, 29, 0, 56, 48, 90, 43, 44, 79, 24, 78, 44, 64, 127, 102, 47, 3, 5,
  102, 124, 86, 112, 65, 45, 8, 43, 53, 7, 29, 43, 9, 4, 2, 9, 10, 77, 38, 21,
  6, 25, 36, 108, 184, 148, 47, 192, 274, 34, 28, 108, 174, 79, 52, 95, 125, 66,
  173, 2, 1, 0, 26, 12, 10, 26, 28, 0, 0, 2, 5, 3, 3, 4, 8, 14, 112, 8, 20, 2,
  13, 30, 68, 115, 272, 43, 193, 34, 19, 0, 3, 2, 24, 47, 91, 34, 30, 38, 32,
  95, 16, 10, 48, 35, 18, 34, 49, 36, 26, 107, 34, 45, 64, 33, 103, 18, 37, 37,
  911, 477, 213, 51, 14, 3, 9, 31, 38, 55, 19, 17, 25, 0, 16, 40, 56, 52, 140,
  23, 0, 13, 44, 213, 215, 168, 117, 225, 236, 309, 225, 335, 193, 32, 57, 60,
  77, 106, 311, 424, 320, 195, 216, 128, 228, 173, 147,
];

export const LAST_YEAR_DAILY_AVERAGE = 2249 / 365;

export interface UpstreamRepo {
  readonly merged: number;
  readonly name: string;
}

/** Merged public pull requests by upstream repository: 82 across 27. */
export const UPSTREAM_REPOS: readonly UpstreamRepo[] = [
  { merged: 16, name: "senpi" },
  { merged: 10, name: "flow2api" },
  { merged: 9, name: "oh-my-openagent" },
  { merged: 8, name: "tokscale" },
  { merged: 6, name: "models.dev" },
  { merged: 5, name: "openpickle" },
  { merged: 3, name: "vyv-house" },
  { merged: 2, name: "x86sim" },
  { merged: 2, name: "t3code" },
  { merged: 2, name: "codex-lb" },
  { merged: 2, name: "opencode-notifier" },
  { merged: 2, name: "it-institution/website" },
  { merged: 1, name: "dynarmic" },
  { merged: 1, name: "oh-my-codex" },
  { merged: 1, name: "openvino" },
  { merged: 1, name: "openvino.genai" },
  { merged: 1, name: "prime-rl" },
  { merged: 1, name: "u-boot" },
  { merged: 1, name: "crust" },
  { merged: 1, name: "OpenMicro" },
  { merged: 1, name: "Dev-Event" },
  { merged: 1, name: "pi-webfetch" },
  { merged: 1, name: "opencode-xai-oauth" },
  { merged: 1, name: "minshot-landing-replica" },
  { merged: 1, name: "claude-kubeadm-skills" },
  { merged: 1, name: "github-org-member-manage-action" },
  { merged: 1, name: "friendliai/models.dev" },
];

export interface Trip {
  readonly count?: number;
  readonly date: string;
  /** Great-circle km from the home of the time, to the farthest stop. */
  readonly km?: number;
  readonly legId?: string;
  readonly move?: boolean;
  readonly place: string;
}

export const TRIPS: readonly Trip[] = [
  { date: "2.23", km: 454, legId: "seoul-jeju-1", place: "제주" },
  { date: "3.4", move: true, place: "서울 해커하우스" },
  { date: "3.23", km: 454, legId: "seoul-jeju-2", place: "제주" },
  { date: "3.27", km: 9029, legId: "seoul-sf", place: "샌프란시스코" },
  { date: "4.17", km: 1154, legId: "seoul-tokyo", place: "도쿄" },
  { date: "4.23", move: true, place: "청담 VYV House" },
  { date: "5.30", km: 32, legId: "seoul-yongin", place: "용인" },
  { date: "6.19", km: 55, legId: "seoul-gapyeong", place: "가평" },
  { date: "8.16", km: 366, legId: "seoul-haenam", place: "해남·광주" },
  { date: "10.1", km: 140, legId: "seoul-daejeon", move: true, place: "대전" },
  {
    count: 4,
    date: "10–11",
    km: 140,
    legId: "daejeon-seoul",
    place: "서울 상경",
  },
  { date: "11.21", km: 86, legId: "daejeon-chungbuk", place: "충주·청주" },
];

export const LONGEST_TRIP_KM = 9029;

export interface StagePoster {
  readonly attendees: number;
  readonly slug: string;
  readonly title: string;
}

/** Public events with a recorded head count, in date order. */
export const STAGE_POSTERS: readonly StagePoster[] = [
  { attendees: 113, slug: "ignition-2026", title: "The Ignition 2026" },
  { attendees: 129, slug: "omocon-sf-1st", title: "The 1st OmOCon SF" },
  {
    attendees: 162,
    slug: "ralphthon-ulw-wrapup",
    title: "Ralphthon × ULW Wrapup",
  },
  {
    attendees: 252,
    slug: "omocon-seoul-hashed",
    title: "The 2nd OmOCon Seoul",
  },
  { attendees: 17, slug: "pokemon-trainer-harness", title: "ULWmon" },
  {
    attendees: 14,
    slug: "omarchy-seoul-meetup-001",
    title: "Omarchy Seoul Meetup 001",
  },
];

/** Hand-typed Bash commands per ISO week, W31 to W52: 4,773 in total. */
export const WEEKLY_COMMANDS: readonly number[] = [
  531, 590, 216, 179, 644, 608, 332, 153, 48, 199, 102, 240, 115, 156, 247, 73,
  17, 64, 117, 102, 25, 15,
];

/** First ISO week of each month inside WEEKLY_COMMANDS. */
export const WEEKLY_MONTHS = [
  { label: "8월", week: 1 },
  { label: "9월", week: 5 },
  { label: "10월", week: 10 },
  { label: "11월", week: 14 },
  { label: "12월", week: 18 },
] as const;

export const STORE_LOG = [
  { date: "11.16", text: "스케이트보드를 샀다" },
  { date: "11.24", text: "피터메이드를 열었다" },
  { date: "12.15", text: "모르는 사람이 두 개를 주문했다" },
  { date: "12.17", text: "주문이 온 걸 그제야 알았다" },
  { date: "12.19", text: "첫 정산 40,353원, 첫 리뷰 별 다섯 개" },
] as const;

export const PHONE_SCREENS = [
  { app: "KB스타뱅킹", file: "bank-kb-som.webp", slug: "kb" },
  { app: "토스증권", file: "bank-toss-som.webp", slug: "toss" },
  { app: "카카오페이", file: "bank-kakaopay-som.webp", slug: "kakaopay" },
  { app: "네이버페이", file: "bank-naverpay-som.webp", slug: "naverpay" },
  { app: "하나은행", file: "bank-hana-som.webp", slug: "hana" },
] as const;

export interface ModelRun {
  readonly after: number;
  readonly before: number;
  readonly caption: string;
  readonly label: string;
  readonly month: string;
  /** Ticks on the row: one per problem, or one per percent of speed. */
  readonly total: number;
}

export const MODEL_RUNS: readonly ModelRun[] = [
  {
    after: 24,
    before: 43,
    caption: "158문제 중 43개에서 24개로",
    label: "첫 강화학습",
    month: "1월",
    total: 158,
  },
  {
    after: 46,
    before: 35,
    caption: "89문제 중 35개에서 46개로",
    label: "Terminal-Bench 2.0",
    month: "10월",
    total: 89,
  },
  {
    after: 154,
    before: 100,
    caption: "H200 커널 속도 1.54배로",
    label: "Muse Spark",
    month: "10–11월",
    total: 154,
  },
];

export interface LedgerRow {
  readonly label: string;
  readonly value: string;
}

/** The year on one sheet; shared by the last chapter and the saved image. */
export const YEAR_LEDGER: readonly LedgerRow[] = [
  { label: "GitHub 기여", value: "17,643" },
  { label: "활동한 날", value: "331 / 359" },
  { label: "새 공개 레포", value: "35" },
  { label: "공개 릴리스", value: "427" },
  { label: "외부 레포에 머지된 PR", value: "82" },
  { label: "올해 npm 다운로드", value: "373,410" },
  { label: "새 Hugging Face 모델", value: "17" },
  { label: "에이전트 스레드", value: "7,246" },
  { label: "태운 토큰", value: "3,741억" },
  { label: "직접 연 행사", value: "14" },
  { label: "이사", value: "3" },
  { label: "피터메이드 첫 정산", value: "40,353원" },
];

export const CLOSING_LINES = [
  "비록 해피엔딩이 아닐지라도",
  "읽는 동안 즐거운 소설을 쓰자.",
] as const;
