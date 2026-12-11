"use client";

import { Radio, RadioGroup } from "@ui-sdk/react/radio";
import { ChevronLeft, ChevronRight, Pause, Play, X } from "lucide-react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";
import type { ReactNode } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { EventFilter, EventItem } from "@/shared/events";
import {
  countEventsByFilter,
  EVENT_FILTERS,
  EVENT_LINKS,
  EVENT_STATS,
  filterEvents,
  getEventDisplayDate,
} from "@/shared/events";
import { formatDateLong } from "@/shared/utils/date";
import { cn } from "@/shared/utils/tailwind";

import type { GlideRequest } from "./events-marquee-canvas";

const EventsMarqueeCanvas = dynamic(
  () =>
    import("./events-marquee-canvas").then((mod) => mod.EventsMarqueeCanvas),
  { ssr: false }
);

type WebglState = "checking" | "available" | "unavailable";

function detectWebglSupport(): boolean {
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
    if (!gl) {
      return false;
    }
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch {
    return false;
  }
}

const eventParser = parseAsString.withDefault("");
const roleParser = parseAsStringLiteral(EVENT_FILTERS).withDefault("all");

function EventIndexRow({
  event,
  isActive,
  keepKoreanWords,
  onPick,
}: {
  event: EventItem;
  isActive: boolean;
  keepKoreanWords: boolean;
  onPick: (event: EventItem) => void;
}) {
  const t = useTranslations("events");
  const handleClick = useCallback(() => onPick(event), [event, onPick]);

  return (
    <li
      data-active={isActive ? "" : undefined}
      data-event-slug={event.slug}
      data-testid="event-item"
    >
      <button
        className="events-index-row"
        data-active={isActive ? "" : undefined}
        onClick={handleClick}
        type="button"
      >
        <span
          className={cn(
            "events-index-row-title",
            keepKoreanWords && "break-keep"
          )}
        >
          {t(`items.${event.key}.title`)}
        </span>
        <time className="events-index-row-date" dateTime={event.startIso}>
          {formatDateLong(getEventDisplayDate(event.date))}
        </time>
      </button>
    </li>
  );
}

function EventIndexOverlay({
  activeFilter,
  activeSlug,
  allEvents,
  counts,
  onClose,
  onFilterChange,
  onPickEvent,
  visibleEvents,
}: {
  activeFilter: EventFilter;
  activeSlug: string | null;
  allEvents: readonly EventItem[];
  counts: Record<EventFilter, number>;
  onClose: () => void;
  onFilterChange: (next: EventFilter | null) => void;
  onPickEvent: (event: EventItem) => void;
  visibleEvents: readonly EventItem[];
}) {
  const locale = useLocale();
  const t = useTranslations("events");
  const keepKoreanWords = locale === "ko";

  return (
    <section
      aria-label={t("kicker")}
      className="events-index-drawer"
      data-testid="events-index-drawer"
    >
      <div className="events-index-header">
        <RadioGroup
          aria-label={t("filterLabel")}
          className="events-index-filters"
          data-testid="events-filter-group"
          onValueChange={onFilterChange}
          value={activeFilter}
        >
          {EVENT_FILTERS.map((filter) => (
            <Radio
              className="events-filter-option tap-target"
              data-testid={`events-filter-${filter}`}
              key={filter}
              value={filter}
            >
              <span>{t(`filters.${filter}`)}</span>{" "}
              <span className="events-filter-count">{counts[filter]}</span>
            </Radio>
          ))}
        </RadioGroup>
        <button
          aria-label={t("indexClose")}
          className="events-index-close tap-target"
          onClick={onClose}
          type="button"
        >
          <X aria-hidden="true" className="h-3.5 w-3.5" />
        </button>
      </div>

      <ol className="events-index-rows">
        {visibleEvents.map((event) => (
          <EventIndexRow
            event={event}
            isActive={event.slug === activeSlug}
            keepKoreanWords={keepKoreanWords}
            key={event.slug}
            onPick={onPickEvent}
          />
        ))}
      </ol>

      <p className="events-index-footnote">
        {t("footnote", {
          private: String(EVENT_STATS.privateCount),
          public: String(allEvents.length),
          total: String(EVENT_STATS.totalHosted),
        })}{" "}
        <a
          className="events-inline-link"
          href={EVENT_LINKS.lumaProfile}
          rel="noopener noreferrer"
          target="_blank"
        >
          @minpeter ↗
        </a>
      </p>
    </section>
  );
}

function useHorizontalSwipe(
  ref: React.RefObject<HTMLElement | null>,
  onNext: () => void,
  onPrevious: () => void
) {
  useEffect(() => {
    const el = ref.current;
    if (!el) {
      return;
    }
    let startX = 0;
    let startY = 0;
    const onTouchStart = (e: TouchEvent) => {
      const [touch] = e.touches;
      if (!touch) {
        return;
      }
      startX = touch.clientX;
      startY = touch.clientY;
    };
    const onTouchEnd = (e: TouchEvent) => {
      const [touch] = e.changedTouches;
      if (!touch) {
        return;
      }
      const dx = touch.clientX - startX;
      const dy = touch.clientY - startY;
      if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        if (dx < 0) {
          onNext();
        } else {
          onPrevious();
        }
      }
    };
    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchend", onTouchEnd, { passive: true });
    return () => {
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchend", onTouchEnd);
    };
  }, [onNext, onPrevious, ref]);
}

function EventReadout({
  event,
  indexOpen,
  onNext,
  onPrevious,
  onScrubberChange,
  onToggleIndex,
  onTogglePlay,
  playing,
  showPlayToggle,
  visibleEvents,
}: {
  event: EventItem;
  indexOpen: boolean;
  onNext: () => void;
  onPrevious: () => void;
  onScrubberChange: (nextSlug: string | null) => void;
  onToggleIndex: () => void;
  onTogglePlay: () => void;
  playing: boolean;
  showPlayToggle: boolean;
  visibleEvents: readonly EventItem[];
}) {
  const locale = useLocale();
  const t = useTranslations("events");
  const keepKoreanWords = locale === "ko";
  const sectionRef = useRef<HTMLElement>(null);
  useHorizontalSwipe(sectionRef, onNext, onPrevious);

  const title = t(`items.${event.key}.title`);
  const location = t(`items.${event.key}.location`);
  const attendees = event.attendees
    ? t("attendees", { count: String(event.attendees) })
    : "";
  const description = t(`items.${event.key}.description`);
  const talk = t(`items.${event.key}.talk`);
  const metaParts = [
    formatDateLong(getEventDisplayDate(event.date)),
    location,
    attendees,
  ].filter(Boolean);
  const activeIndex = Math.max(
    0,
    visibleEvents.findIndex((item) => item.slug === event.slug)
  );
  const counterLabel = `${String(activeIndex + 1).padStart(2, "0")} / ${String(visibleEvents.length).padStart(2, "0")}`;

  return (
    <section
      aria-live="polite"
      className="events-readout"
      data-testid="events-readout"
      ref={sectionRef}
    >
      <p className="events-readout-kicker">
        {t("stageKicker", { total: String(EVENT_STATS.totalHosted) })}
      </p>

      <div className="events-readout-body" key={event.slug}>
        <h1
          className={cn(
            "events-readout-title",
            keepKoreanWords && "break-keep"
          )}
        >
          {title}
        </h1>

        <p className="events-readout-meta">{metaParts.join(" · ")}</p>

        <p
          className={cn(
            "events-readout-description",
            keepKoreanWords && "break-keep"
          )}
        >
          {description}
        </p>

        {talk ? (
          <p
            className={cn(
              "events-readout-submeta",
              keepKoreanWords && "break-keep"
            )}
          >
            {t("talkPrefix")}: {talk}
          </p>
        ) : null}

        <div className="events-readout-links">
          <a
            className="events-inline-link tap-target"
            href={event.lumaUrl}
            rel="noopener noreferrer"
            target="_blank"
          >
            <span>Luma</span>
            <span aria-hidden="true">↗</span>
          </a>
          {event.extraLinks?.map((extra) => (
            <a
              className="events-inline-link tap-target"
              href={extra.href}
              key={extra.href}
              rel="noopener noreferrer"
              target="_blank"
            >
              <span>{extra.label ?? t(`linkLabels.${extra.kind}`)}</span>
              <span aria-hidden="true">↗</span>
            </a>
          ))}
          <button
            aria-expanded={indexOpen}
            className="events-inline-link tap-target"
            data-testid="events-index-toggle"
            onClick={onToggleIndex}
            type="button"
          >
            {t("indexToggle", { count: String(visibleEvents.length) })}
          </button>
        </div>
      </div>

      <div className="events-controls-bar">
        <RadioGroup
          aria-label={t("scrubberLabel")}
          className="events-scrubber"
          data-testid="events-scrubber"
          onValueChange={onScrubberChange}
          value={event.slug}
        >
          {visibleEvents.map((item) => (
            <Radio
              aria-label={`${formatDateLong(getEventDisplayDate(item.date))} ${t(`items.${item.key}.title`)}`}
              className="events-scrubber-tick"
              data-testid={`events-tick-${item.slug}`}
              key={item.slug}
              value={item.slug}
            />
          ))}
        </RadioGroup>

        <div className="events-stepper">
          <button
            aria-label={t("previousEvent")}
            className="events-stepper-btn tap-target"
            data-testid="events-prev"
            onClick={onPrevious}
            type="button"
          >
            <ChevronLeft aria-hidden="true" className="h-3.5 w-3.5" />
          </button>
          <span className="events-stepper-count">{counterLabel}</span>
          <button
            aria-label={t("nextEvent")}
            className="events-stepper-btn tap-target"
            data-testid="events-next"
            onClick={onNext}
            type="button"
          >
            <ChevronRight aria-hidden="true" className="h-3.5 w-3.5" />
          </button>
          {showPlayToggle ? (
            <button
              aria-label={playing ? t("pauseFlow") : t("playFlow")}
              className="events-stepper-btn tap-target"
              data-testid="events-play-toggle"
              onClick={onTogglePlay}
              type="button"
            >
              {playing ? (
                <Pause aria-hidden="true" className="h-3 w-3" />
              ) : (
                <Play aria-hidden="true" className="h-3 w-3" />
              )}
            </button>
          ) : null}
        </div>
      </div>
    </section>
  );
}

function isInteractiveTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  return Boolean(
    target.closest("input, textarea, select, button, a, [role='radio']")
  );
}

function handleViewerShortcut({
  displayedEvent,
  event,
  onStep,
  onTogglePlay,
}: {
  displayedEvent: EventItem | undefined;
  event: KeyboardEvent;
  onStep: (delta: number) => void;
  onTogglePlay: () => void;
}) {
  if (event.altKey || event.ctrlKey || event.metaKey) {
    return;
  }
  if (event.key === "ArrowLeft" || event.key === "k") {
    event.preventDefault();
    onStep(-1);
  } else if (event.key === "ArrowRight" || event.key === "j") {
    event.preventDefault();
    onStep(1);
  } else if (event.key === " ") {
    event.preventDefault();
    onTogglePlay();
  } else if (event.key === "Enter" && displayedEvent) {
    window.open(displayedEvent.lumaUrl, "_blank", "noopener,noreferrer");
  }
}

function useStageKeyboard({
  displayedEvent,
  indexOpen,
  onCloseIndex,
  onStep,
  onTogglePlay,
}: {
  displayedEvent: EventItem | undefined;
  indexOpen: boolean;
  onCloseIndex: () => void;
  onStep: (delta: number) => void;
  onTogglePlay: () => void;
}) {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && indexOpen) {
        onCloseIndex();
        return;
      }
      if (isInteractiveTarget(event.target)) {
        return;
      }
      handleViewerShortcut({ displayedEvent, event, onStep, onTogglePlay });
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [displayedEvent, indexOpen, onCloseIndex, onStep, onTogglePlay]);
}

export function EventsMarqueeSection({
  events,
  header,
}: {
  events: readonly EventItem[];
  header: ReactNode;
}) {
  const t = useTranslations("events");
  const [roleParam, setRoleParam] = useQueryState(
    "role",
    roleParser.withOptions({ history: "replace", shallow: true })
  );
  const [eventParam, setEventParam] = useQueryState(
    "event",
    eventParser.withOptions({ history: "replace", shallow: true })
  );

  const initialSlug =
    events.find((item) => item.slug === eventParam)?.slug ??
    events[0]?.slug ??
    "";

  const [activeFilter, setActiveFilter] = useState<EventFilter>(roleParam);
  const [playing, setPlaying] = useState(true);
  const [webglState, setWebglState] = useState<WebglState>("checking");
  const [indexOpen, setIndexOpen] = useState(false);
  const [selectedSlug, setSelectedSlug] = useState<string>(initialSlug);
  const [glideRequest, setGlideRequest] = useState<GlideRequest | null>(() =>
    eventParam && initialSlug === eventParam
      ? { seq: 1, slug: initialSlug }
      : null
  );
  const [hoveredEvent, setHoveredEvent] = useState<EventItem | null>(null);

  const glideSeqRef = useRef(1);
  const hoverTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setWebglState(detectWebglSupport() ? "available" : "unavailable");
  }, []);

  useEffect(() => {
    setActiveFilter(roleParam);
  }, [roleParam]);

  useEffect(
    () => () => {
      if (hoverTimerRef.current !== null) {
        window.clearTimeout(hoverTimerRef.current);
      }
    },
    []
  );

  const counts = useMemo(() => countEventsByFilter(events), [events]);
  const visibleEvents = useMemo(
    () => filterEvents(events, activeFilter),
    [activeFilter, events]
  );

  const selectedEvent = useMemo(
    () =>
      visibleEvents.find((item) => item.slug === selectedSlug) ??
      visibleEvents[0] ??
      events[0],
    [events, selectedSlug, visibleEvents]
  );

  const displayedEvent = hoveredEvent ?? selectedEvent;

  const focusEventAndGlide = useCallback(
    (slug: string, syncUrl = true) => {
      setSelectedSlug(slug);
      setHoveredEvent(null);
      glideSeqRef.current += 1;
      setGlideRequest({ seq: glideSeqRef.current, slug });
      if (syncUrl) {
        setEventParam(slug === events[0]?.slug ? null : slug);
      }
    },
    [events, setEventParam]
  );

  const stepEvent = useCallback(
    (delta: number) => {
      if (visibleEvents.length === 0) {
        return;
      }
      const currentIdx = Math.max(
        0,
        visibleEvents.findIndex((item) => item.slug === selectedEvent?.slug)
      );
      const nextIdx =
        (currentIdx + delta + visibleEvents.length) % visibleEvents.length;
      const next = visibleEvents[nextIdx];
      if (next) {
        focusEventAndGlide(next.slug);
      }
    },
    [focusEventAndGlide, selectedEvent?.slug, visibleEvents]
  );

  const handlePrevious = useCallback(() => stepEvent(-1), [stepEvent]);
  const handleNext = useCallback(() => stepEvent(1), [stepEvent]);
  const handleTogglePlay = useCallback(() => setPlaying((p) => !p), []);
  const handleWebglUnavailable = useCallback(
    () => setWebglState("unavailable"),
    []
  );

  const handleHoverEvent = useCallback((next: EventItem | null) => {
    if (hoverTimerRef.current !== null) {
      window.clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
    if (!next) {
      setHoveredEvent(null);
      return;
    }
    hoverTimerRef.current = window.setTimeout(() => {
      setHoveredEvent(next);
      hoverTimerRef.current = null;
    }, 55);
  }, []);

  const handleHeroEvent = useCallback(
    (event: EventItem) => {
      setSelectedSlug(event.slug);
      setEventParam(event.slug === events[0]?.slug ? null : event.slug);
    },
    [events, setEventParam]
  );

  const handleCloseIndex = useCallback(() => {
    setIndexOpen(false);
  }, []);

  const handleToggleIndex = useCallback(() => {
    setIndexOpen((open) => !open);
  }, []);

  useStageKeyboard({
    displayedEvent,
    indexOpen,
    onCloseIndex: handleCloseIndex,
    onStep: stepEvent,
    onTogglePlay: handleTogglePlay,
  });

  const handleFilterChange = useCallback(
    (next: EventFilter | null) => {
      const resolved: EventFilter = next ?? "all";
      setActiveFilter(resolved);
      setRoleParam(resolved === "all" ? null : resolved);
      const nextVisible = filterEvents(events, resolved);
      if (!nextVisible.some((item) => item.slug === selectedSlug)) {
        setEventParam(null);
        setSelectedSlug(nextVisible[0]?.slug ?? events[0]?.slug ?? "");
      }
    },
    [events, selectedSlug, setEventParam, setRoleParam]
  );

  const handleScrubberChange = useCallback(
    (nextSlug: string | null) => {
      if (nextSlug) {
        focusEventAndGlide(nextSlug);
      }
    },
    [focusEventAndGlide]
  );

  const handleSelectFromCanvas = useCallback(
    (event: EventItem) => {
      setSelectedSlug(event.slug);
      setHoveredEvent(null);
      setEventParam(event.slug === events[0]?.slug ? null : event.slug);
    },
    [events, setEventParam]
  );

  const handlePickFromDrawer = useCallback(
    (event: EventItem) => {
      focusEventAndGlide(event.slug);
      setIndexOpen(false);
    },
    [focusEventAndGlide]
  );

  const fallbackPoster = displayedEvent ? (
    <figure className="events-fallback-poster">
      <Image
        alt={t(`items.${displayedEvent.key}.title`)}
        className="events-fallback-poster-img"
        height={512}
        priority
        src={displayedEvent.cover}
        width={512}
      />
    </figure>
  ) : null;

  const isWebglUnavailable = webglState === "unavailable";

  return (
    <div className="events-viewport" data-testid="events-stage">
      {isWebglUnavailable ? fallbackPoster : null}
      {webglState === "available" ? (
        <EventsMarqueeCanvas
          activeSlug={displayedEvent?.slug ?? null}
          allEvents={events}
          events={visibleEvents}
          glideRequest={glideRequest}
          onHeroEvent={handleHeroEvent}
          onHoverEvent={handleHoverEvent}
          onSelectEvent={handleSelectFromCanvas}
          onWebglUnavailable={handleWebglUnavailable}
          playing={playing}
        />
      ) : null}

      <header className="events-topbar">{header}</header>

      {displayedEvent ? (
        <EventReadout
          event={displayedEvent}
          indexOpen={indexOpen}
          onNext={handleNext}
          onPrevious={handlePrevious}
          onScrubberChange={handleScrubberChange}
          onToggleIndex={handleToggleIndex}
          onTogglePlay={handleTogglePlay}
          playing={playing}
          showPlayToggle={!isWebglUnavailable}
          visibleEvents={visibleEvents}
        />
      ) : null}

      {indexOpen ? (
        <EventIndexOverlay
          activeFilter={activeFilter}
          activeSlug={displayedEvent?.slug ?? null}
          allEvents={events}
          counts={counts}
          onClose={handleCloseIndex}
          onFilterChange={handleFilterChange}
          onPickEvent={handlePickFromDrawer}
          visibleEvents={visibleEvents}
        />
      ) : null}
    </div>
  );
}
