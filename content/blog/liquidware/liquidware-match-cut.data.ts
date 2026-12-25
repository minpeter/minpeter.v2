interface QuotedTweet {
  readonly handle: string;
  readonly name: string;
  readonly text: string;
}

interface CaptureMetrics {
  readonly likes: string;
  readonly replies: string;
  readonly retweets: string;
  readonly views: string;
}

export interface LiquidwareQuote {
  readonly authorLabel: string;
  readonly avatarInitials: string;
  readonly avatarTone: "a" | "b" | "c" | "d" | "e";
  readonly cardWidth: number;
  readonly displayName: string;
  readonly id: string;
  readonly keyword: string;
  readonly kind: "blog" | "medium" | "x";
  readonly lang: "EN" | "ES";
  readonly linkCard?: {
    readonly domain: string;
    readonly title: string;
  };
  readonly metrics?: CaptureMetrics;
  readonly paragraphsAfter?: readonly string[];
  readonly paragraphsBefore?: readonly string[];
  readonly publication?: string;
  readonly quote?: QuotedTweet;
  readonly replyingTo?: string;
  readonly targetAfter: string;
  readonly targetBefore: string;
  readonly tiltDeg: number;
  readonly timestampLabel: string;
  readonly url?: string;
  readonly verified?: boolean;
}

/**
 * 19 authentic primary-source captures (2024–2026, EN / ES) with exact
 * verbatim tweet text, quoted posts, timestamps, and engagement counts fetched
 * from fxtwitter, plus this essay's English capture. Each entry has distinct
 * layout geometry, width, and micro-tilt so rapid hard cuts create a true
 * documentary match-cut montage locked to the centered keyword.
 */
export const LIQUIDWARE_QUOTES: readonly LiquidwareQuote[] = [
  {
    authorLabel: "@fortysevenfx",
    avatarInitials: "FB",
    avatarTone: "a",
    cardWidth: 440,
    displayName: "François Best",
    id: "fortysevenfx-2024",
    keyword: "Liquidware",
    kind: "x",
    lang: "EN",
    metrics: { likes: "2", replies: "0", retweets: "0", views: "65" },
    paragraphsBefore: [
      "@samselikoff I've been thinking about how we need a new term for things like serverless software, on-demand computation and the likes of Elixir nodes spinning up and down to accommodate for demand.",
    ],
    replyingTo: "@samselikoff",
    targetAfter: "?",
    targetBefore: "",
    tiltDeg: -1.4,
    timestampLabel: "5:16 AM · Mar 26, 2024",
    url: "https://x.com/fortysevenfx/status/1772492722269512153",
  },
  {
    authorLabel: "@JulianMHess",
    avatarInitials: "JH",
    avatarTone: "b",
    cardWidth: 410,
    displayName: "Julian Hess",
    id: "julianmhess-2024",
    keyword: "Liquidware",
    kind: "x",
    lang: "EN",
    metrics: { likes: "0", replies: "0", retweets: "0", views: "51" },
    paragraphsAfter: ["Contrast with vaporware."],
    replyingTo: "@gfodor",
    targetAfter:
      "—a product that only exists because of too much artificial liquidity floating around.",
    targetBefore: "@gfodor ",
    tiltDeg: 1.7,
    timestampLabel: "2:13 PM · Apr 15, 2024",
    url: "https://x.com/JulianMHess/status/1779875760053834009",
  },
  {
    authorLabel: "@ONEiROPHRENlA",
    avatarInitials: "MO",
    avatarTone: "c",
    cardWidth: 380,
    displayName: "moon",
    id: "oneirophrenla-2024",
    keyword: "liquidware",
    kind: "x",
    lang: "EN",
    metrics: { likes: "3", replies: "1", retweets: "0", views: "54" },
    replyingTo: "@ONEiROPHRENlA",
    targetAfter: "",
    targetBefore: "software plugins are ",
    tiltDeg: -0.9,
    timestampLabel: "9:56 AM · May 7, 2024",
    url: "https://x.com/ONEiROPHRENlA/status/1787783648432840830",
  },
  {
    authorLabel: "@Altimor",
    avatarInitials: "FC",
    avatarTone: "d",
    cardWidth: 460,
    displayName: "Flo Crivello",
    id: "altimor-2024",
    keyword: "liquidware",
    kind: "x",
    lang: "EN",
    metrics: { likes: "68", replies: "8", retweets: "1", views: "8.5K" },
    quote: {
      handle: "meter",
      name: "Meter",
      text: "Meet Meter Command. A generative UI product for getting information, taking action, and building real-time software — all in natural language.",
    },
    targetAfter: "?",
    targetBefore:
      "This is so cool. Software is about to become so malleable it feels like we need a new word for it — ",
    tiltDeg: 1.3,
    timestampLabel: "5:36 PM · Aug 21, 2024",
    url: "https://x.com/Altimor/status/1826312445130145915",
    verified: true,
  },
  {
    authorLabel: "@yFactr",
    avatarInitials: "JO",
    avatarTone: "e",
    cardWidth: 420,
    displayName: "Josh",
    id: "yfactr-2024",
    keyword: "liquidware",
    kind: "x",
    lang: "EN",
    metrics: { likes: "1", replies: "0", retweets: "0", views: "46" },
    targetAfter: "",
    targetBefore:
      "Nah this isn't vaporware I've got a proof of concept so it's more like ",
    tiltDeg: -1.9,
    timestampLabel: "3:19 AM · Oct 5, 2024",
    url: "https://x.com/yFactr/status/1842404122361799126",
  },
  {
    authorLabel: "@katoshi_mfacet",
    avatarInitials: "KA",
    avatarTone: "a",
    cardWidth: 490,
    displayName: "katoshi",
    id: "katoshi-2025",
    keyword: "Liquidware",
    kind: "medium",
    lang: "EN",
    paragraphsAfter: [
      'It would be appropriate to call it "liquidware" to signify that it is even more fluid and adaptable than software (which is flexible compared to hardware), and that it perfectly fits the user.',
    ],
    publication: "Neo-Cybernetics · Medium",
    targetAfter: " Era",
    targetBefore: "The Omnidirectional Engineer in the ",
    tiltDeg: 0.7,
    timestampLabel: "Jul 28, 2025 · 11 min read",
    url: "https://x.com/katoshi_mfacet/status/1949969239575507102",
  },
  {
    authorLabel: "@CLVPTY",
    avatarInitials: "CL",
    avatarTone: "b",
    cardWidth: 450,
    displayName: "Cedric Lejeune",
    id: "clvpty-2026",
    keyword: "liquidware",
    kind: "x",
    lang: "EN",
    linkCard: {
      domain: "www.splectrum.fr",
      title: "/ai-and-liquidware/",
    },
    metrics: { likes: "1", replies: "0", retweets: "0", views: "24" },
    targetAfter:
      " is real. Build your own GUI to access and create data. But you won't benefit if you can't access #structured data.",
    targetBefore: "The #",
    tiltDeg: -1.5,
    timestampLabel: "3:10 PM · Mar 3, 2026",
    url: "https://x.com/CLVPTY/status/2028850459272675681",
  },
  {
    authorLabel: "@mjaureguizar",
    avatarInitials: "MJ",
    avatarTone: "c",
    cardWidth: 495,
    displayName: "mjaureguizar",
    id: "mjaureguizar-2026",
    keyword: "liquidware",
    kind: "x",
    lang: "ES",
    metrics: { likes: "2", replies: "0", retweets: "0", views: "434" },
    paragraphsAfter: [
      "Los desarrolladores actuales todavía tienen el lujo de inspeccionar el código. Los del futuro cercano ni eso. Es lo que les pasó a los desarrolladores de Deep Blue vs Alpha Zero (para mi, momento fundacional del mundo moderno).",
    ],
    paragraphsBefore: [
      "Tienes toda la razón y será el comportamiento by default de lo que llamamos software (será liquidware?). Creo que hay análogia con el modelo clásico de telecomunicaciones y lo que supuso TCP/IP para la reducción del paquete de información a su expresión mínima.",
    ],
    replyingTo: "@javilop",
    targetAfter:
      " ya se encargará de ponerlo en un docker y lanzarlo a demanda. Sobre todo si se le pide eficiencia de consumo de tokens…",
    targetBefore:
      "… Va a haber algunos casos de uso que, por repetitivos, podría llegar a compensar ejecutar en software. Aunque imagino que el ",
    tiltDeg: 1.5,
    timestampLabel: "1:37 PM · Apr 23, 2026",
    url: "https://x.com/mjaureguizar/status/2047308772154950036",
  },
  {
    authorLabel: "@acercamientos",
    avatarInitials: "AC",
    avatarTone: "d",
    cardWidth: 445,
    displayName: "acercamientos",
    id: "acercamientos-quote-2026",
    keyword: "Liquidware",
    kind: "x",
    lang: "ES",
    metrics: { likes: "1", replies: "0", retweets: "0", views: "102" },
    quote: {
      handle: "badlogicgames",
      name: "Mario Zechner",
      text: "i can't believe i created this and it just works. 10 minutes later, i got my little extension up and running without me needing to think at all.",
    },
    targetAfter: "",
    targetBefore: "",
    tiltDeg: -1.1,
    timestampLabel: "9:35 AM · Aug 15, 2026",
    url: "https://x.com/acercamientos/status/2088560264098583020",
  },
  {
    authorLabel: "@acercamientos",
    avatarInitials: "AC",
    avatarTone: "d",
    cardWidth: 405,
    displayName: "acercamientos",
    id: "acercamientos-reply-2026",
    keyword: "liquidware",
    kind: "x",
    lang: "ES",
    metrics: { likes: "1", replies: "0", retweets: "0", views: "87" },
    replyingTo: "@barckcode @G_Programming",
    targetAfter: "",
    targetBefore: "@barckcode @G_Programming Estamos en la era del ",
    tiltDeg: 1.8,
    timestampLabel: "7:42 AM · Aug 20, 2026",
    url: "https://x.com/acercamientos/status/2090343630762389828",
  },
  {
    authorLabel: "@aaronbyrne00",
    avatarInitials: "AB",
    avatarTone: "e",
    cardWidth: 430,
    displayName: "aaron byrne",
    id: "aaronbyrne00-2026",
    keyword: "liquidware",
    kind: "x",
    lang: "EN",
    metrics: { likes: "2", replies: "0", retweets: "0", views: "245" },
    replyingTo: "@r13 @travismakes",
    targetAfter: " instead of software",
    targetBefore: "@r13 @travismakes We should almost start calling it ",
    tiltDeg: -1.3,
    timestampLabel: "9:10 PM · Oct 8, 2026",
    url: "https://x.com/aaronbyrne00/status/2108304080997368126",
  },
  {
    authorLabel: "@tainanfidelis",
    avatarInitials: "TF",
    avatarTone: "a",
    cardWidth: 425,
    displayName: "Tainan Fidelis",
    id: "tainanfidelis-2026",
    keyword: "liquidware",
    kind: "x",
    lang: "EN",
    metrics: { likes: "0", replies: "0", retweets: "0", views: "47" },
    replyingTo: "@dexhorthy",
    targetAfter: '"?',
    targetBefore:
      "@dexhorthy We are going so meta that is hard to define what's software and what's \"",
    tiltDeg: 1.1,
    timestampLabel: "11:52 AM · Nov 4, 2026",
    url: "https://x.com/tainanfidelis/status/2117948113910657483",
  },
  {
    authorLabel: "@kiter_js",
    avatarInitials: "KI",
    avatarTone: "b",
    cardWidth: 475,
    displayName: "kiter",
    id: "kiter-js-2026",
    keyword: "liquidware",
    kind: "x",
    lang: "EN",
    metrics: { likes: "2", replies: "1", retweets: "0", views: "110" },
    paragraphsAfter: [
      "Hardware was called hardware because it was rigid. Software was called software because it was flexible.",
      "But what we have now is a step beyond: liquid.",
      "I can build an app, add features I need temporarily, remove them when I don't, and reshape the entire thing around my current needs.",
      "All in minutes, with almost no effort.",
    ],
    targetAfter: ".",
    targetBefore: "I'm going to stop calling it software and start calling it ",
    tiltDeg: -1.6,
    timestampLabel: "9:53 AM · Nov 10, 2026",
    url: "https://x.com/kiter_js/status/2120092554800644449",
  },
  {
    authorLabel: "@gakonst",
    avatarInitials: "GK",
    avatarTone: "c",
    cardWidth: 480,
    displayName: "Georgios Konstantopoulos",
    id: "gakonst-2026",
    keyword: "liquid software",
    kind: "x",
    lang: "EN",
    metrics: { likes: "1.3K", replies: "70", retweets: "99", views: "103.9K" },
    paragraphsAfter: [
      "We are seeing this happen already in UI, but I think the implications are way deeper for mission-critical backend code. 1/N",
    ],
    paragraphsBefore: [
      "THE DAWN OF LIQUID SOFTWARE",
      "When writing and rewriting code approaches zero cost, static codebases no longer make sense.",
    ],
    targetAfter:
      " continuously rewritten by agents, inside a solid world of specs and invariants co-designed with humans.",
    targetBefore: "Software evolves into ",
    tiltDeg: 1.2,
    timestampLabel: "4:14 PM · Dec 17, 2026",
    url: "https://x.com/gakonst/status/2133596759859327200",
    verified: true,
  },
  {
    authorLabel: "@amdaddeo",
    avatarInitials: "TO",
    avatarTone: "d",
    cardWidth: 455,
    displayName: "tony",
    id: "amdaddeo-2026",
    keyword: "liquidware",
    kind: "x",
    lang: "EN",
    metrics: { likes: "2", replies: "0", retweets: "1", views: "249" },
    quote: {
      handle: "gakonst",
      name: "Georgios Konstantopoulos",
      text: "THE DAWN OF LIQUID SOFTWARE — When writing and rewriting code approaches zero cost, static codebases no longer make sense.",
    },
    targetAfter: "",
    targetBefore: "phase shift from software to ",
    tiltDeg: -0.8,
    timestampLabel: "4:34 PM · Dec 17, 2026",
    url: "https://x.com/amdaddeo/status/2133601787299197397",
  },
  {
    authorLabel: "@Ben8t",
    avatarInitials: "B8",
    avatarTone: "e",
    cardWidth: 380,
    displayName: "Ben8t",
    id: "ben8t-2026",
    keyword: "Liquidware",
    kind: "x",
    lang: "EN",
    metrics: { likes: "1", replies: "0", retweets: "0", views: "34" },
    replyingTo: "@NilsEdison",
    targetAfter: " ?",
    targetBefore: "@NilsEdison ",
    tiltDeg: 2.0,
    timestampLabel: "6:38 PM · Dec 17, 2026",
    url: "https://x.com/Ben8t/status/2133632935253160080",
  },
  {
    authorLabel: "@steve_dv",
    avatarInitials: "SD",
    avatarTone: "a",
    cardWidth: 465,
    displayName: "Steve Della Valentina",
    id: "steve-dv-2026",
    keyword: "Liquidware",
    kind: "x",
    lang: "EN",
    metrics: { likes: "6", replies: "1", retweets: "0", views: "223" },
    paragraphsAfter: [
      "Sandware: ephemeral handmade monuments (sandcastles)",
      "Glassware: sculpted durable vessels (hand-blown glass)",
    ],
    quote: {
      handle: "thekitze",
      name: "Kitze",
      text: "@tobi malleable software will be the #1 buzzword of 2027",
    },
    targetAfter: ": mass-personalized consumables (Coca-Cola Freestyle)",
    targetBefore: "",
    tiltDeg: -1.5,
    timestampLabel: "7:15 PM · Dec 21, 2026",
    url: "https://x.com/steve_dv/status/2135091822238027918",
  },
  {
    authorLabel: "@minpeter",
    avatarInitials: "WM",
    avatarTone: "b",
    cardWidth: 475,
    displayName: "Woonggi Min",
    id: "minpeter-en-2026",
    keyword: "Liquidware",
    kind: "x",
    lang: "EN",
    metrics: { likes: "2", replies: "14", retweets: "0", views: "146" },
    paragraphsBefore: [
      "A new distribution method for a new era, where nobody can tell what the original is anymore.",
      "Software has gone beyond just being soft.",
    ],
    quote: {
      handle: "dmitriychuta",
      name: "Dmytro Chuta",
      text: "Nobody owns an idea or a concept, but over the past three years, my lawyers have had more than 100 apps removed for copying my app's design and layout.",
    },
    targetAfter: '".',
    targetBefore: 'Maybe it makes more sense to call it "',
    tiltDeg: 1.0,
    timestampLabel: "6:17 PM · Dec 24, 2026",
    url: "https://x.com/minpeter/status/2136164341858922655",
    verified: true,
  },
  {
    authorLabel: "minpeter.com",
    avatarInitials: "MP",
    avatarTone: "c",
    cardWidth: 470,
    displayName: "Peter's Development Notes",
    id: "minpeter-blog-en-2026",
    keyword: "Liquidware",
    kind: "blog",
    lang: "EN",
    paragraphsAfter: [
      "An impression of form solidifying on demand through an agent. Its form became freer than ever, yet it could not put true freedom inside.",
    ],
    paragraphsBefore: [
      "Software has gone beyond just being soft",
      "When someone posts a short interaction clip, the concept and feel flow into thousands of workspaces without passing through a repository or App Store review.",
    ],
    publication: "minpeter.com / en / blog / liquidware",
    targetAfter: ".",
    targetBefore:
      "Software in this state has gone beyond simply being soft. It is more accurate to call it ",
    tiltDeg: -0.6,
    timestampLabel: "Dec 26, 2026",
  },
];
