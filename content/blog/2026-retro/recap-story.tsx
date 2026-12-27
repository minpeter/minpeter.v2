"use client";

import "./recap-story.css";

import { Dialog, DialogContent, DialogTitle } from "@ui-sdk/react/dialog";
import {
  ChevronLeft,
  ChevronRight,
  List,
  Maximize2,
  Minimize2,
  Pause,
  Play,
} from "lucide-react";
import { useCallback, useEffect, useReducer, useRef, useState } from "react";

import { CHAPTERS, formatChapterDate } from "./recap-data";
import { downloadRecapReceiptPng } from "./recap-export";
import { ChapterPlate } from "./recap-plates";

const HOLD_MS = 180;
const SWIPE_PX = 44;
const LAST_INDEX = CHAPTERS.length - 1;

interface StoryState {
  /** Set once a visitor under prefers-reduced-motion explicitly taps Play. */
  readonly hasEnabledMotion: boolean;
  readonly index: number;
  readonly isIndexOpen: boolean;
  readonly isPaused: boolean;
  /** Bumped on restart so the current plate replays its entrance. */
  readonly run: number;
}

type StoryAction =
  | { readonly index: number; readonly type: "go" }
  | {
      readonly type:
        | "closeIndex"
        | "enableMotion"
        | "next"
        | "prev"
        | "restart"
        | "toggleIndex"
        | "togglePause";
    };

const INITIAL_STATE: StoryState = {
  hasEnabledMotion: false,
  index: 0,
  isIndexOpen: false,
  isPaused: false,
  run: 0,
};

function storyReducer(state: StoryState, action: StoryAction): StoryState {
  switch (action.type) {
    case "go":
      return {
        ...state,
        index: Math.max(0, Math.min(LAST_INDEX, action.index)),
        isIndexOpen: false,
      };
    case "next":
      return { ...state, index: Math.min(LAST_INDEX, state.index + 1) };
    case "prev":
      return state.index === 0
        ? { ...state, run: state.run + 1 }
        : { ...state, index: state.index - 1 };
    case "restart":
      return {
        ...INITIAL_STATE,
        hasEnabledMotion: state.hasEnabledMotion,
        run: state.run + 1,
      };
    case "enableMotion":
      return {
        ...state,
        hasEnabledMotion: true,
        isPaused: false,
        run: state.run + 1,
      };
    case "togglePause":
      return { ...state, isPaused: !state.isPaused };
    case "toggleIndex":
      return { ...state, isIndexOpen: !state.isIndexOpen };
    case "closeIndex":
      return state.isIndexOpen ? { ...state, isIndexOpen: false } : state;
    default:
      return state;
  }
}

/** Space keeps its native meaning on every control except the tap zones. */
function ownsSpaceKey(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    target.closest("button, a, input") !== null &&
    target.closest("[data-rs-zone]") === null
  );
}

function handleStoryKey(
  event: KeyboardEvent,
  dispatch: React.Dispatch<StoryAction>,
  isMotionBlocked: boolean
): void {
  if (event.altKey || event.ctrlKey || event.metaKey) {
    return;
  }
  switch (event.key) {
    case "ArrowRight":
      event.preventDefault();
      dispatch({ type: "next" });
      break;
    case "ArrowLeft":
      event.preventDefault();
      dispatch({ type: "prev" });
      break;
    case " ":
      if (!ownsSpaceKey(event.target)) {
        event.preventDefault();
        if (!event.repeat) {
          dispatch({ type: isMotionBlocked ? "enableMotion" : "togglePause" });
        }
      }
      break;
    case "r":
    case "R":
      dispatch({ type: "restart" });
      break;
    case "Escape":
      dispatch({ type: "closeIndex" });
      break;
    default:
      break;
  }
}

function usePrefersReducedMotion(): boolean {
  const [prefersReduced, setPrefersReduced] = useState(false);

  useEffect(() => {
    if (typeof window.matchMedia !== "function") {
      return;
    }
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setPrefersReduced(media.matches);
    sync();
    media.addEventListener?.("change", sync);
    return () => media.removeEventListener?.("change", sync);
  }, []);

  return prefersReduced;
}

/** True while the story is mostly on screen and the tab is in front. */
function useIsWatched(ref: React.RefObject<HTMLElement | null>): boolean {
  const [isInView, setIsInView] = useState(false);
  const [isTabVisible, setIsTabVisible] = useState(true);

  useEffect(() => {
    const node = ref.current;
    if (!node) {
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => setIsInView(entry?.isIntersecting ?? false),
      { threshold: 0.35 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [ref]);

  useEffect(() => {
    const sync = () => setIsTabVisible(!document.hidden);
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, []);

  return isInView && isTabVisible;
}

type StoryCommand = Exclude<StoryAction["type"], "go">;

/** One stable click handler; each button names its own command. */
function useCommands(dispatch: React.Dispatch<StoryAction>) {
  return useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      const type = event.currentTarget.dataset.command as StoryCommand;
      dispatch({ type });
    },
    [dispatch]
  );
}

interface TapZonesProps {
  readonly dispatch: React.Dispatch<StoryAction>;
  readonly index: number;
  readonly onHoldChange: (isHolding: boolean) => void;
}

/** Tap left or right, swipe, or press and hold to pause. */
function TapZones({ dispatch, index, onHoldChange }: TapZonesProps) {
  const press = useRef<{ timer: number; x: number; y: number } | null>(null);
  const skipClick = useRef<boolean>(false);

  const endPress = () => {
    if (press.current) {
      window.clearTimeout(press.current.timer);
      press.current = null;
    }
    onHoldChange(false);
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) {
      return;
    }
    skipClick.current = false;
    press.current = {
      timer: window.setTimeout(() => {
        skipClick.current = true;
        onHoldChange(true);
      }, HOLD_MS),
      x: event.clientX,
      y: event.clientY,
    };
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLButtonElement>) => {
    const start = press.current;
    endPress();
    if (!start) {
      return;
    }
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) >= SWIPE_PX && Math.abs(dx) > Math.abs(dy)) {
      skipClick.current = true;
      dispatch({ type: dx < 0 ? "next" : "prev" });
    }
  };

  const handleClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    const isKeyboard = event.detail === 0;
    if (skipClick.current && !isKeyboard) {
      skipClick.current = false;
      return;
    }
    dispatch({
      type: event.currentTarget.dataset.rsZone === "prev" ? "prev" : "next",
    });
  };

  const handlers = {
    onClick: handleClick,
    onPointerCancel: endPress,
    onPointerDown: handlePointerDown,
    onPointerLeave: endPress,
    onPointerUp: handlePointerUp,
  };

  return (
    <>
      <button
        aria-label="이전 장"
        className="rs-zone"
        data-rs-zone="prev"
        type="button"
        {...handlers}
      />
      <button
        aria-label="다음 장"
        className="rs-zone"
        data-rs-zone="next"
        disabled={index === LAST_INDEX}
        type="button"
        {...handlers}
      />
    </>
  );
}

interface ChapterIndexProps {
  readonly dispatch: React.Dispatch<StoryAction>;
  readonly index: number;
}

function ChapterIndex({ dispatch, index }: ChapterIndexProps) {
  const listRef = useRef<HTMLOListElement>(null);

  useEffect(() => {
    listRef.current
      ?.querySelector<HTMLElement>('[aria-current="step"]')
      ?.focus({ preventScroll: true });
  }, []);

  const handleClick = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      dispatch({
        index: Number(event.currentTarget.dataset.chapterIndex),
        type: "go",
      });
    },
    [dispatch]
  );

  return (
    <nav aria-label="스토리 목차" className="rs-index">
      <ol className="rs-index-list" ref={listRef}>
        {CHAPTERS.map((chapter, chapterIndex) => (
          <li key={chapter.id}>
            <button
              aria-current={chapterIndex === index ? "step" : undefined}
              className="rs-index-item"
              data-chapter-index={chapterIndex}
              onClick={handleClick}
              type="button"
            >
              <span className="rs-index-date">
                {formatChapterDate(chapter.date)}
              </span>
              <span>{chapter.title}</span>
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}

type SaveStatus = "failed" | "idle" | "saving";

const SAVE_LABELS: Record<SaveStatus, string> = {
  failed: "저장하지 못했다. 다시 시도",
  idle: "이미지로 저장",
  saving: "그리는 중",
};

interface ClosingActionsProps {
  readonly onCommand: (event: React.MouseEvent<HTMLButtonElement>) => void;
  readonly onReadPost: () => void;
}

function ClosingActions({ onCommand, onReadPost }: ClosingActionsProps) {
  const [status, setStatus] = useState<SaveStatus>("idle");

  const handleSave = useCallback(async () => {
    setStatus("saving");
    try {
      await downloadRecapReceiptPng();
      setStatus("idle");
    } catch {
      setStatus("failed");
    }
  }, []);

  return (
    <div className="rs-actions">
      <button
        className="rs-action"
        data-primary=""
        disabled={status === "saving"}
        onClick={handleSave}
        type="button"
      >
        {SAVE_LABELS[status]}
      </button>
      <button className="rs-action" onClick={onReadPost} type="button">
        본문 읽기
      </button>
      <button
        className="rs-action"
        data-command="restart"
        onClick={onCommand}
        type="button"
      >
        처음부터 다시
      </button>
    </div>
  );
}

function segmentState(
  itemIndex: number,
  currentIndex: number
): "current" | "future" | "past" {
  if (itemIndex === currentIndex) {
    return "current";
  }
  return itemIndex < currentIndex ? "past" : "future";
}

interface StoryProgressProps {
  readonly chapterId: string;
  readonly holdMs: number;
  readonly index: number;
  readonly isLast: boolean;
  readonly onAdvance: () => void;
  readonly onSelect: (index: number) => void;
  readonly run: number;
}

function StoryProgress({
  chapterId,
  holdMs,
  index,
  isLast,
  onAdvance,
  onSelect,
  run,
}: StoryProgressProps) {
  const handleClick = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      onSelect(Number(event.currentTarget.dataset.chapterIndex));
    },
    [onSelect]
  );

  return (
    <fieldset aria-label="스토리 진행" className="rs-progress">
      {CHAPTERS.map((item, itemIndex) => {
        const isCurrent = itemIndex === index;
        const dateLabel = formatChapterDate(item.date);
        return (
          <button
            aria-current={isCurrent ? "step" : undefined}
            aria-label={`${itemIndex + 1} / ${CHAPTERS.length}, ${dateLabel} ${item.title}`}
            className="rs-seg"
            data-chapter-index={itemIndex}
            data-state={segmentState(itemIndex, index)}
            key={item.id}
            onClick={handleClick}
            title={`${dateLabel} · ${item.title}`}
            type="button"
          >
            <span className="rs-seg-track">
              {isCurrent ? (
                <span
                  className="rs-timer-fill"
                  data-still={isLast ? "" : undefined}
                  key={`${chapterId}-${run}`}
                  onAnimationEnd={onAdvance}
                  style={{ animationDuration: `${holdMs}ms` }}
                />
              ) : null}
            </span>
          </button>
        );
      })}
    </fieldset>
  );
}

interface PlayerProps {
  readonly dispatch: React.Dispatch<StoryAction>;
  readonly isTheater: boolean;
  readonly onReadPost: () => void;
  readonly onTheaterChange: (isTheater: boolean) => void;
  readonly state: StoryState;
}

function Player({
  dispatch,
  isTheater,
  onReadPost,
  onTheaterChange,
  state,
}: PlayerProps) {
  const { hasEnabledMotion, index, isIndexOpen, isPaused, run } = state;
  const rootRef = useRef<HTMLElement>(null);
  const [isHolding, setIsHolding] = useState(false);
  const isWatched = useIsWatched(rootRef);
  const prefersReducedMotion = usePrefersReducedMotion();

  const chapter = CHAPTERS[index] ?? CHAPTERS[0];
  const isLast = index === LAST_INDEX;
  const isMotionBlocked = prefersReducedMotion && !hasEnabledMotion;
  const isEffectivelyPaused = isPaused || isMotionBlocked;
  const allowMotion = !prefersReducedMotion || hasEnabledMotion;
  const isPlaying =
    isWatched && !(isEffectivelyPaused || isHolding || isIndexOpen);

  useEffect(() => {
    const target = isTheater ? window : rootRef.current;
    const onKeyDown = (event: Event) =>
      handleStoryKey(event as KeyboardEvent, dispatch, isMotionBlocked);
    target?.addEventListener("keydown", onKeyDown);
    return () => target?.removeEventListener("keydown", onKeyDown);
  }, [dispatch, isMotionBlocked, isTheater]);

  const runCommand = useCommands(dispatch);
  const advance = useCallback(() => dispatch({ type: "next" }), [dispatch]);
  const select = useCallback(
    (target: number) => dispatch({ index: target, type: "go" }),
    [dispatch]
  );
  const toggleTheater = useCallback(
    () => onTheaterChange(!isTheater),
    [isTheater, onTheaterChange]
  );

  return (
    <section
      aria-label="2026년 스토리"
      aria-roledescription="carousel"
      className="rs not-prose"
      data-motion={hasEnabledMotion ? "force" : undefined}
      data-playing={isPlaying}
      data-testid="recap-story"
      data-theater={isTheater ? "" : undefined}
      lang="ko"
      ref={rootRef}
    >
      <div className="rs-stage">
        <TapZones
          dispatch={dispatch}
          index={index}
          onHoldChange={setIsHolding}
        />
        {CHAPTERS.map((item, itemIndex) => {
          if (Math.abs(itemIndex - index) > 1) {
            return null;
          }
          const isCurrent = itemIndex === index;
          return (
            <article
              aria-label={`${itemIndex + 1} / ${CHAPTERS.length}`}
              className="rs-plate"
              data-chapter={item.id}
              data-current={isCurrent ? "" : undefined}
              data-tone={item.tone}
              inert={!isCurrent || isIndexOpen}
              key={`${item.id}-${run}`}
            >
              <ChapterPlate
                allowMotion={allowMotion}
                id={item.id}
                isCurrent={isCurrent}
                isPlaying={isPlaying}
              />
              {item.id === "closing" ? (
                <ClosingActions
                  onCommand={runCommand}
                  onReadPost={onReadPost}
                />
              ) : null}
            </article>
          );
        })}
        {isIndexOpen ? (
          <ChapterIndex dispatch={dispatch} index={index} />
        ) : null}
      </div>

      <div className="rs-deck">
        <StoryProgress
          chapterId={chapter.id}
          holdMs={chapter.holdMs}
          index={index}
          isLast={isLast}
          onAdvance={advance}
          onSelect={select}
          run={run}
        />
        <div className="rs-controls">
          <div className="rs-control-left">
            <div className="rs-control-group">
              <button
                aria-label="이전 장"
                className="rs-control"
                data-command="prev"
                onClick={runCommand}
                type="button"
              >
                <ChevronLeft aria-hidden="true" strokeWidth={1.75} />
              </button>
              <button
                aria-label={isEffectivelyPaused ? "재생" : "일시정지"}
                className="rs-control rs-control-play"
                data-command={isMotionBlocked ? "enableMotion" : "togglePause"}
                onClick={runCommand}
                type="button"
              >
                {isEffectivelyPaused ? (
                  <Play aria-hidden="true" strokeWidth={1.75} />
                ) : (
                  <Pause aria-hidden="true" strokeWidth={1.75} />
                )}
              </button>
              <button
                aria-label="다음 장"
                className="rs-control"
                data-command="next"
                disabled={isLast}
                onClick={runCommand}
                type="button"
              >
                <ChevronRight aria-hidden="true" strokeWidth={1.75} />
              </button>
            </div>
            <p
              aria-atomic="true"
              aria-live={isPlaying ? "off" : "polite"}
              className="rs-meta"
            >
              <span>
                {index + 1} / {CHAPTERS.length}
              </span>
              <span aria-hidden="true" className="rs-meta-sep">
                ·
              </span>
              <span className="rs-meta-date">
                {formatChapterDate(chapter.date)}
              </span>
              <span className="sr-only"> — {chapter.title}</span>
            </p>
          </div>
          <div className="rs-control-group">
            <button
              aria-expanded={isIndexOpen}
              aria-label="목차"
              className="rs-control"
              data-command="toggleIndex"
              onClick={runCommand}
              type="button"
            >
              <List aria-hidden="true" strokeWidth={1.75} />
            </button>
            <button
              aria-label={isTheater ? "전체 화면 닫기" : "전체 화면으로 보기"}
              className="rs-control"
              data-rs-theater-toggle=""
              onClick={toggleTheater}
              type="button"
            >
              {isTheater ? (
                <Minimize2 aria-hidden="true" strokeWidth={1.75} />
              ) : (
                <Maximize2 aria-hidden="true" strokeWidth={1.75} />
              )}
            </button>
            <button
              className="rs-control-text"
              onClick={onReadPost}
              type="button"
            >
              본문 읽기
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

function scrollToPost(): void {
  const isReduced = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;
  document.querySelector("#retro-body-start")?.scrollIntoView({
    behavior: isReduced ? "instant" : "smooth",
    block: "start",
  });
}

export function RecapStory() {
  const [state, dispatch] = useReducer(storyReducer, INITIAL_STATE);
  const [isTheater, setIsTheater] = useState(false);
  const holderRef = useRef<HTMLDivElement>(null);
  const shouldReadPost = useRef<boolean>(false);

  const readPost = useCallback(() => {
    if (isTheater) {
      shouldReadPost.current = true;
      setIsTheater(false);
      return;
    }
    scrollToPost();
  }, [isTheater]);

  const handleTheaterSettled = useCallback((isOpen: boolean) => {
    if (!isOpen && shouldReadPost.current) {
      shouldReadPost.current = false;
      scrollToPost();
    }
  }, []);

  const getTheaterToggle = useCallback(
    () =>
      holderRef.current?.querySelector<HTMLElement>(
        "[data-rs-theater-toggle]"
      ) ?? null,
    []
  );

  const playerProps: PlayerProps = {
    dispatch,
    isTheater,
    onReadPost: readPost,
    onTheaterChange: setIsTheater,
    state,
  };

  return (
    <div className="rs-holder" ref={holderRef}>
      {isTheater ? (
        <div aria-hidden="true" className="rs-away" />
      ) : (
        <Player {...playerProps} />
      )}
      <Dialog
        onOpenChange={setIsTheater}
        onOpenChangeComplete={handleTheaterSettled}
        open={isTheater}
      >
        <DialogContent className="rs-theater" finalFocus={getTheaterToggle}>
          <DialogTitle className="sr-only">2026년 스토리 전체 화면</DialogTitle>
          <Player {...playerProps} />
        </DialogContent>
      </Dialog>
    </div>
  );
}
