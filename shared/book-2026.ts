interface BookSpreadLink {
  readonly href: string;
  readonly label: string;
}

export interface BookSpreadItem {
  readonly aspectRatio: "single" | "spread";
  readonly hash: string;
  readonly id: string;
  readonly image: string;
  readonly index: number;
  readonly links: readonly BookSpreadLink[];
  readonly num: string;
  readonly stock: string;
  readonly subtitle: string;
  readonly thumb: string;
  readonly title: string;
}

export const BOOK_2026_VIEWER_URL =
  "/assets/book-2026/viewer.html?embed=1&v=18";
export const BOOK_2026_INLINE_VIEWER_URL =
  "/assets/book-2026/viewer.html?bare=1&v=18";

export const BOOK_2026_SPREADS: readonly BookSpreadItem[] = [
  {
    aspectRatio: "single",
    hash: "#cover",
    id: "cover",
    image:
      "/assets/book-2026/assets/covers-studio/vellum-r2/08e-vellum-grid-index.webp?v=8981179",
    index: 0,
    links: [
      { href: "https://minpeter.com", label: "minpeter.com" },
      { href: "https://github.com/minpeter", label: "GitHub @minpeter" },
    ],
    num: "00",
    stock: "Frosted vellum board",
    subtitle: "Click or drag to open — 23 spreads, 59 scraps",
    thumb: "/assets/book-2026/assets/spreads-v8/thumbs/thumb-00.webp?v=8981178",
    title: "00 · Cover",
  },
  {
    aspectRatio: "spread",
    hash: "#s01",
    id: "prologue",
    image: "/assets/book-2026/assets/spreads-v8/S01-spread.webp?v=8981195",
    index: 1,
    links: [
      { href: "https://minpeter.com", label: "minpeter.com" },
      { href: "https://github.com/minpeter", label: "GitHub @minpeter" },
    ],
    num: "01",
    stock: "Ivory folio & frosted vellum",
    subtitle:
      "Building whatever I feel like — 35 public repos, 82 merged OSS PRs",
    thumb: "/assets/book-2026/assets/spreads-v8/thumbs/thumb-01.webp?v=8981195",
    title: "01 · Prologue",
  },
  {
    aspectRatio: "spread",
    hash: "#s02",
    id: "ignition",
    image: "/assets/book-2026/assets/spreads-v8/S02-spread.webp?v=8981191",
    index: 2,
    links: [
      {
        href: "https://github.com/vllm-project/vllm/pull/16890",
        label: "vLLM #16890",
      },
      {
        href: "https://huggingface.co/minpeter/calculator-agent-qwen3-0.6b",
        label: "First RL model",
      },
      { href: "https://minpeter.com/events", label: "Events" },
    ],
    num: "02",
    stock: "5mm archival grid",
    subtitle:
      "vLLM retrospective (PR merged Aug 2025) · plugsuits · first RL run · Jeju ×2 · Ignition 2026",
    thumb: "/assets/book-2026/assets/spreads-v8/thumbs/thumb-02.webp?v=8981191",
    title: "02 · Jan–Feb · 3× Mad & First RL",
  },
  {
    aspectRatio: "spread",
    hash: "#s03",
    id: "sf",
    image: "/assets/book-2026/assets/spreads-v8/S03-spread.webp?v=8981195",
    index: 3,
    links: [
      {
        href: "https://github.com/minpeter/oh-my-openclaw",
        label: "oh-my-openclaw",
      },
      { href: "https://minpeter.com/events", label: "Events" },
    ],
    num: "03",
    stock: "Fine white cotton",
    subtitle:
      "OpenClaw Seoul talk · Codex for Open Source · OmOCon SF · Meta · Napa",
    thumb: "/assets/book-2026/assets/spreads-v8/thumbs/thumb-03.webp?v=8981195",
    title: "03 · Mar · San Francisco & OpenClaw",
  },
  {
    aspectRatio: "spread",
    hash: "#s04",
    id: "tokyo",
    image: "/assets/book-2026/assets/spreads-v8/S04-spread.webp?v=8981178",
    index: 4,
    links: [
      { href: "https://vyv.house", label: "VYV House" },
      { href: "https://minpeter.com/events", label: "Events" },
    ],
    num: "04",
    stock: "Warm linen cotton",
    subtitle: "Tokyo Tower · N'EX · VYV House · OmOCon Seoul & Ralphthon",
    thumb: "/assets/book-2026/assets/spreads-v8/thumbs/thumb-04.webp?v=8981178",
    title: "04 · Apr · Tokyo & Seoul",
  },
  {
    aspectRatio: "spread",
    hash: "#s05",
    id: "summer",
    image: "/assets/book-2026/assets/spreads-v8/S05-spread.webp?v=8981181",
    index: 5,
    links: [
      { href: "https://minpeter.com/events", label: "Events" },
      { href: "https://github.com/minpeter", label: "GitHub @minpeter" },
    ],
    num: "05",
    stock: "Obsidian fiber felt",
    subtitle: "Pokémon agents · OBA · Gapyeong · World Cup Codex Build Day",
    thumb: "/assets/book-2026/assets/spreads-v8/thumbs/thumb-05.webp?v=8981181",
    title: "05 · May–Jun · Hermes, ULWmon & SF × Seoul",
  },
  {
    aspectRatio: "spread",
    hash: "#s06",
    id: "ime",
    image: "/assets/book-2026/assets/spreads-v8/S06-spread.webp?v=8981178",
    index: 6,
    links: [
      { href: "https://minpeter.com", label: "minpeter.com" },
      {
        href: "https://github.com/minpeter/ai-sdk-tool-call-middleware",
        label: "ai-sdk-tool-call-middleware",
      },
      {
        href: "https://github.com/minpeter/global-egress",
        label: "global-egress",
      },
      { href: "https://github.com/minpeter/kiro-lb", label: "kiro-lb" },
    ],
    num: "06",
    stock: "Archival off-white grid",
    subtitle:
      "minpeter.com · kiro-lb ★33 · ai-sdk ★94 · pss-runtime · Atuin IME",
    thumb: "/assets/book-2026/assets/spreads-v8/thumbs/thumb-06.webp?v=8981178",
    title: "06 · Jul · Redesign & OSS Infra",
  },
  {
    aspectRatio: "spread",
    hash: "#s07",
    id: "omarchy",
    image: "/assets/book-2026/assets/spreads-v8/S07-spread.webp?v=8981178",
    index: 7,
    links: [
      { href: "https://minpeter.com/blog", label: "Blog" },
      { href: "https://github.com/minpeter", label: "GitHub @minpeter" },
    ],
    num: "07",
    stock: "Warm stone cotton",
    subtitle: "Seoul Meetup 001 · Linux cycle · Haenam & Gwangju · Reachy Mini",
    thumb: "/assets/book-2026/assets/spreads-v8/thumbs/thumb-07.webp?v=8981178",
    title: "07 · Aug–Sep · Omarchy & Haenam–Gwangju",
  },
  {
    aspectRatio: "spread",
    hash: "#s08",
    id: "linux",
    image: "/assets/book-2026/assets/spreads-v8/S08-spread.webp?v=8981178",
    index: 8,
    links: [
      {
        href: "https://github.com/omacom/omarchy-pkgs/pull/1264",
        label: "omarchy-pkgs #1264",
      },
      {
        href: "https://github.com/omacom/omarchy/pull/21430",
        label: "omarchy #21430",
      },
      {
        href: "https://github.com/xtool-org/xtool/pull/498",
        label: "xtool #498",
      },
      {
        href: "https://github.com/bottlesdevs/wine/pull/107",
        label: "wine #107",
      },
    ],
    num: "08",
    stock: "Fog green cotton",
    subtitle:
      "ThinkPad fingerprint LED · LSM · Omarchy IME · AUR · xtool · Wine · HY320",
    thumb: "/assets/book-2026/assets/spreads-v8/thumbs/thumb-08.webp?v=8981178",
    title: "08 · Linux & Systems Hacking",
  },
  {
    aspectRatio: "spread",
    hash: "#s09",
    id: "receipts",
    image: "/assets/book-2026/assets/spreads-v8/S09-spread.webp?v=8981178",
    index: 9,
    links: [
      { href: "https://github.com/pingdotgg/t3code", label: "T3 Code" },
      {
        href: "https://github.com/code-yeongyu/oh-my-openagent",
        label: "oh-my-openagent",
      },
      { href: "https://github.com/junhoyeo/openpickle", label: "OpenPickle" },
      {
        href: "https://www.npmjs.com/package/@ai-sdk-tool/parser",
        label: "@ai-sdk-tool/parser",
      },
    ],
    num: "09",
    stock: "Ledger green fold",
    subtitle: "27 upstream repos · npm 84,634 a month · 11 crates · OpenPickle",
    thumb: "/assets/book-2026/assets/spreads-v8/thumbs/thumb-09.webp?v=8981178",
    title: "09 · 82 Merged PRs & Package Receipts",
  },
  {
    aspectRatio: "spread",
    hash: "#s10",
    id: "daejeon",
    image: "/assets/book-2026/assets/spreads-v8/S10-spread.webp?v=8981195",
    index: 10,
    links: [{ href: "https://minpeter.com/blog", label: "Blog" }],
    num: "10",
    stock: "Rippled archival cotton",
    subtitle:
      "Moving day · Bread Festival · DevDay Exchange Seoul · 3D printer repair · tripleS",
    thumb: "/assets/book-2026/assets/spreads-v8/thumbs/thumb-10.webp?v=8981195",
    title: "10 · Oct · Daejeon & $7.50 an Hour",
  },
  {
    aspectRatio: "spread",
    hash: "#s11",
    id: "stickers",
    image: "/assets/book-2026/assets/spreads-v8/S11-spread.webp?v=8981195",
    index: 11,
    links: [{ href: "https://minpeter.com/show", label: "Showcase" }],
    num: "11",
    stock: "Charcoal felt",
    subtitle: "ThinkPad X1 lid · die-cut vinyls · field collectibles",
    thumb: "/assets/book-2026/assets/spreads-v8/thumbs/thumb-11.webp?v=8981195",
    title: "11 · Laptop Sticker Wall",
  },
  {
    aspectRatio: "spread",
    hash: "#s12",
    id: "homelab",
    image: "/assets/book-2026/assets/spreads-v8/S12-spread.webp?v=8981178",
    index: 12,
    links: [
      { href: "https://github.com/minpeter/rocm-gfx803", label: "rocm-gfx803" },
      { href: "https://minpeter.com/blog", label: "Blog" },
    ],
    num: "12",
    stock: "Dark graphite blueprint",
    subtitle:
      "Proxmox VE 9 · Threadripper Pro · ROCm gfx803 · OpenWRT · OCI failover",
    thumb: "/assets/book-2026/assets/spreads-v8/thumbs/thumb-12.webp?v=8981178",
    title: "12 · Homelab, RX 570 & 256GB ECC",
  },
  {
    aspectRatio: "spread",
    hash: "#s13",
    id: "codecad",
    image: "/assets/book-2026/assets/spreads-v8/S13-spread.webp?v=8981178",
    index: 13,
    links: [
      { href: "https://minpeter.com/products/maru60", label: "MARU60" },
      { href: "https://minpeter.com/products", label: "Products" },
    ],
    num: "13",
    stock: "Ribbed kraft",
    subtitle: "Bambu X2D · MARU60 · Spine Cup · GYUL #087 · Kinect 3D",
    thumb: "/assets/book-2026/assets/spreads-v8/thumbs/thumb-13.webp?v=8981178",
    title: "13 · Nov · Code-CAD, GYUL & Spine Cup",
  },
  {
    aspectRatio: "spread",
    hash: "#s14",
    id: "frontier",
    image: "/assets/book-2026/assets/spreads-v8/S14-spread.webp?v=8981178",
    index: 14,
    links: [
      {
        href: "https://huggingface.co/minpeter/koasr-nano-450m",
        label: "KoASR-Nano-450M",
      },
      {
        href: "https://huggingface.co/datasets/minpeter/koasr-wildbench",
        label: "koasr-wildbench",
      },
      {
        href: "https://huggingface.co/minpeter",
        label: "Hugging Face @minpeter",
      },
    ],
    num: "14",
    stock: "Folded newsprint",
    subtitle:
      "First RL · Muse Spark kernels 1.54× · Terminal-Bench 51.69% · KoASR · 362 iOS apps",
    thumb: "/assets/book-2026/assets/spreads-v8/thumbs/thumb-14.webp?v=8981178",
    title: "14 · AI / ML & OpenMobbin",
  },
  {
    aspectRatio: "spread",
    hash: "#s15",
    id: "agents",
    image: "/assets/book-2026/assets/spreads-v8/S15-spread.webp?v=8981178",
    index: 15,
    links: [
      {
        href: "https://github.com/minpeter/agent-iphone",
        label: "agent-iphone",
      },
      {
        href: "https://github.com/minpeter/agent-android",
        label: "agent-android",
      },
      {
        href: "https://huggingface.co/minpeter",
        label: "Hugging Face @minpeter",
      },
    ],
    num: "15",
    stock: "Cool archival grey",
    subtitle:
      "agent-iphone ★227 · agent-android ★71 · iosmux ★119 · AetherUI · HY320",
    thumb: "/assets/book-2026/assets/spreads-v8/thumbs/thumb-15.webp?v=8981178",
    title: "15 · Nov–Dec · Mobile Agents & AirPods",
  },
  {
    aspectRatio: "spread",
    hash: "#s16",
    id: "studios",
    image: "/assets/book-2026/assets/spreads-v8/S16-spread.webp?v=8981178",
    index: 16,
    links: [
      { href: "https://minpeter.com/show", label: "Showcase" },
      { href: "https://github.com/minpeter", label: "GitHub @minpeter" },
    ],
    num: "16",
    stock: "Warm editorial cotton",
    subtitle:
      "OpenGestalt · Weather iPad · CozyClay · Fable · 3D Room · MatchCam",
    thumb: "/assets/book-2026/assets/spreads-v8/thumbs/thumb-16.webp?v=8981178",
    title: "16 · Dec · OpenGestalt & Studios",
  },
  {
    aspectRatio: "spread",
    hash: "#s17",
    id: "routers",
    image: "/assets/book-2026/assets/spreads-v8/S17-spread.webp?v=8981195",
    index: 17,
    links: [{ href: "https://minpeter.com", label: "minpeter.com" }],
    num: "17",
    stock: "Midnight slate",
    subtitle:
      "Leaseline live fleet console: 60/62 leased, 40 providers, 179 model pools, 14B tokens in 24h · Wap · InferX · Token Hub · Lucy",
    thumb: "/assets/book-2026/assets/spreads-v8/thumbs/thumb-17.webp?v=8981195",
    title: "17 · Routers, Browsers & a Spatial OS",
  },
  {
    aspectRatio: "spread",
    hash: "#s18",
    id: "lab",
    image: "/assets/book-2026/assets/spreads-v8/S18-spread.webp?v=8981178",
    index: 18,
    links: [
      { href: "https://used.minpeter.com", label: "used.minpeter.com" },
      { href: "https://anomaly.minpeter.com", label: "ANOMALY" },
      { href: "https://minpeter.com/blog", label: "Blog" },
    ],
    num: "18",
    stock: "Blush newsprint",
    subtitle:
      "@ctrld.mag · ANOMALY · used-market radar · ctOS 2.0 · Nocturne · DRIVE LAB",
    thumb: "/assets/book-2026/assets/spreads-v8/thumbs/thumb-18.webp?v=8981178",
    title: "18 · Dec · Side-Project Lab",
  },
  {
    aspectRatio: "spread",
    hash: "#s19",
    id: "petermade",
    image: "/assets/book-2026/assets/spreads-v8/S19-spread.webp?v=8981181",
    index: 19,
    links: [
      {
        href: "https://minpeter.com/products/skateboard-stand",
        label: "PM-SKB-01 Skateboard Stand",
      },
      { href: "https://minpeter.com/products", label: "Products" },
    ],
    num: "19",
    stock: "Folded editorial kraft",
    subtitle:
      "Chiikawa · Podium Night · after-school seminar · PM-SKB-01 · 8 days to launch · 5.0★",
    thumb: "/assets/book-2026/assets/spreads-v8/thumbs/thumb-19.webp?v=8981181",
    title: "19 · Nov–Dec · PETERMADE & Nitro",
  },
  {
    aspectRatio: "spread",
    hash: "#s20",
    id: "drinks",
    image: "/assets/book-2026/assets/spreads-v8/S20-spread.webp?v=8981195",
    index: 20,
    links: [
      { href: "https://minpeter.com/blog/2026-retro", label: "2026 Retro" },
    ],
    num: "20",
    stock: "Obsidian fiber felt",
    subtitle:
      "Textbook Pinot Noir · Domaine Carneros · VYV 6-bottle shelf · The Balvenie 12·15·16 · Tokyo, Seoul & Daejeon",
    thumb: "/assets/book-2026/assets/spreads-v8/thumbs/thumb-20.webp?v=8981195",
    title: "20 · After Hours · 술과 밤",
  },
  {
    aspectRatio: "spread",
    hash: "#s21",
    id: "books",
    image: "/assets/book-2026/assets/spreads-v8/S21-spread.webp?v=8981189",
    index: 21,
    links: [
      { href: "https://minpeter.com/blog/2026-retro", label: "2026 Retro" },
    ],
    num: "21",
    stock: "Folded archival editorial",
    subtitle:
      "Rendezvous with Rama · Wind-Up Bird 2 · Pride & Prejudice · Night Pharmacy · 신 퇴마록 신세편 1·2·3",
    thumb: "/assets/book-2026/assets/spreads-v8/thumbs/thumb-21.webp?v=8981189",
    title: "21 · Reading Log · 올해의 책",
  },
  {
    aspectRatio: "spread",
    hash: "#s22",
    id: "wallet",
    image: "/assets/book-2026/assets/spreads-v8/S22-spread.webp?v=8981190",
    index: 22,
    links: [
      { href: "https://minpeter.com/blog/2026-retro", label: "2026 Retro" },
    ],
    num: "22",
    stock: "Cool concrete grey fold",
    subtitle:
      "10 boarding passes (5 round trips) · 9 event & speaker passes · YVY Home Key · Clipper · Suica · PASMO · LinkedIn",
    thumb: "/assets/book-2026/assets/spreads-v8/thumbs/thumb-22.webp?v=8981190",
    title: "22 · Wallet Archive · 패스와 탑승권",
  },
  {
    aspectRatio: "spread",
    hash: "#s23",
    id: "epilogue",
    image: "/assets/book-2026/assets/spreads-v8/S23-spread.webp?v=8981190",
    index: 23,
    links: [
      { href: "https://minpeter.com/blog", label: "Blog" },
      { href: "https://minpeter.com/resume", label: "Resume" },
    ],
    num: "23",
    stock: "Vintage ivory folio",
    subtitle: "TLA-ts · Tokscale · golden-hour Seoul · into 2027",
    thumb: "/assets/book-2026/assets/spreads-v8/thumbs/thumb-23.webp?v=8981190",
    title: "23 · Closing Folio",
  },
  {
    aspectRatio: "single",
    hash: "#back",
    id: "back",
    image: "/assets/book-2026/assets/spreads-v8/back-cover.webp?v=8981178",
    index: 24,
    links: [
      { href: "https://minpeter.com", label: "minpeter.com" },
      { href: "https://github.com/minpeter", label: "GitHub @minpeter" },
      {
        href: "https://huggingface.co/minpeter",
        label: "Hugging Face @minpeter",
      },
    ],
    num: "24",
    stock: "Frosted vellum board",
    subtitle:
      "35 public repos · 17,643 commits · 17 HF models · 82 OSS PRs · minpeter.com",
    thumb: "/assets/book-2026/assets/spreads-v8/thumbs/thumb-24.webp?v=8981190",
    title: "24 · Back Cover",
  },
];
