"use client";

import { useLocale } from "next-intl";
import type { CSSProperties } from "react";
import {
  startTransition,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import { cn } from "@/shared/utils/tailwind";

import { LIQUIDWARE_QUOTES as QUOTES } from "./liquidware-match-cut.data";
import styles from "./liquidware-match-cut.module.css";
import { Capture, settingOf } from "./liquidware-match-cut-captures";
import { attachLock, openingRules } from "./liquidware-match-cut-lock";
import type { Player } from "./liquidware-match-cut-player";
import { attachPlayer, LAST, SHOTS } from "./liquidware-match-cut-player";

/* -------------------------------------------------------------------------- */
/* Static capture sheets                                                      */
/* -------------------------------------------------------------------------- */

const POSTS = QUOTES.filter(({ kind }) => kind === "x");

/** Laid out once; the player drives all cuts and camera motion outside React. */
const PAGES = QUOTES.map((quote, index) => {
  const { from, hold, isRapid, isShift, tilt, to } = SHOTS[index];
  const { isDim, medium } = settingOf(quote);
  const place = POSTS.indexOf(quote);
  return (
    <div
      className={styles.frame}
      data-active={index === 0 ? "dive" : undefined}
      data-dim={isDim}
      data-frame=""
      data-medium={medium}
      data-optics={index % 3}
      data-rapid={isRapid}
      data-shift={isShift}
      key={quote.id}
    >
      <div
        className={styles.sheet}
        data-sheet={quote.id}
        data-sheet-medium={medium}
        lang={quote.lang.toLowerCase()}
        style={
          {
            "--card": `${Math.min(quote.cardWidth, 408)}px`,
            "--from": from,
            "--hold": `${hold}ms`,
            "--tilt": `${tilt}deg`,
            "--to": to,
          } as CSSProperties
        }
      >
        <Capture
          above={POSTS.at((place + 1) % POSTS.length)}
          below={POSTS.at(place - 1)}
          quote={quote}
        />
      </div>
    </div>
  );
});

const MATCH_CUT_COPY = {
  en: {
    srOnly: `An infinite-loop match-cut montage of ${QUOTES.length} primary-source captures from ${QUOTES[0].authorLabel} to ${QUOTES[LAST].authorLabel}, locked to the centered keyword.`,
    summary: `Match-cut montage of ${QUOTES.length} posts mentioning "Liquidware" from 2024–2026 (click to pause, drag horizontally to scrub)`,
  },
  ja: {
    srOnly: `${QUOTES[0].authorLabel}から${QUOTES[LAST].authorLabel}まで${QUOTES.length}件の一次記録を中央のキーワード基準でつないだ無限ループのマッチカットです。`,
    summary: `2024–2026年に「Liquidware」が登場した記録${QUOTES.length}件のマッチカットモンタージュ（クリックで一時停止、左右ドラッグでシーク）`,
  },
  ko: {
    srOnly: `${QUOTES[0].authorLabel}부터 ${QUOTES[LAST].authorLabel}까지 ${QUOTES.length}건의 원문 기록을 가운데 키워드 기준으로 이어 붙인 무한 루프 매치컷입니다.`,
    summary: `2024–2026년 사이 "Liquidware"라는 단어가 등장한 기록 ${QUOTES.length}건의 매치컷 몽타주 (클릭해 일시정지, 좌우 드래그로 탐색)`,
  },
} as const;

type MatchCutLocale = keyof typeof MATCH_CUT_COPY;

function resolveCopy(locale: string) {
  return MATCH_CUT_COPY[locale as MatchCutLocale] ?? MATCH_CUT_COPY.ko;
}

/* -------------------------------------------------------------------------- */
/* Montage                                                                    */
/* -------------------------------------------------------------------------- */

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

function subscribeStill(onChange: () => void) {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

const readStill = () => window.matchMedia(REDUCED_MOTION).matches;
const serverStill = (): boolean => false;

export function LiquidwareMatchCut() {
  const locale = useLocale();
  const copy = resolveCopy(locale);
  const stageId = useId();
  const figureRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const rulesRef = useRef<HTMLStyleElement>(null);
  const playerRef = useRef<Player | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const isStill = useSyncExternalStore(subscribeStill, readStill, serverStill);

  // Ship only the opening sheet in initial HTML; mount all 19 ahead of scroll.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) {
      return;
    }
    const approach = new IntersectionObserver(
      (entries) => {
        if (entries.some(({ isIntersecting }) => isIntersecting)) {
          approach.disconnect();
          startTransition(() => setIsLoaded(true));
        }
      },
      { rootMargin: "800px 0px" }
    );
    approach.observe(stage);
    return () => approach.disconnect();
  }, []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `isLoaded` determines which sheets are mounted to be optically locked.
  useLayoutEffect(() => {
    const stage = stageRef.current;
    const rules = rulesRef.current;
    return stage && rules ? attachLock(stage, rules) : undefined;
  }, [isLoaded]);

  useEffect(() => {
    const figure = figureRef.current;
    const stage = stageRef.current;
    if (!(figure && stage)) {
      return;
    }
    const player = attachPlayer(figure, stage, { isStill });
    playerRef.current = player;
    return () => {
      playerRef.current = null;
      player.detach();
    };
  }, [isStill]);

  useEffect(() => {
    if (isLoaded) {
      playerRef.current?.refresh();
    }
  }, [isLoaded]);

  return (
    <figure
      aria-label={copy.summary}
      className={cn("not-prose", styles.figure)}
      data-state="waiting"
      ref={figureRef}
    >
      <div
        aria-label={copy.summary}
        className={styles.stage}
        id={stageId}
        ref={stageRef}
        role="application"
        // biome-ignore lint/a11y/noNoninteractiveTabindex: stage supports Space/Enter pause and Left/Right scrubbing without visible player chrome.
        tabIndex={0}
      >
        <style ref={rulesRef}>{openingRules(stageId)}</style>
        <div aria-hidden="true">{isLoaded ? PAGES : PAGES.slice(0, 1)}</div>
      </div>
      <span className="sr-only">{copy.srOnly}</span>
    </figure>
  );
}
