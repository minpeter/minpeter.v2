"use client";

import "./wallet-deck-2026.css";

import Image from "next/image";
import type { KeyboardEvent } from "react";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { WalletDeckStage3D } from "./wallet-deck-3d";
import type { WalletGroupId, WalletPassItem } from "./wallet-deck-data";
import {
  getPassesForGroup,
  WALLET_GROUPS,
  WALLET_PASSES_2026,
} from "./wallet-deck-data";

const GROUP_IDS: readonly WalletGroupId[] = WALLET_GROUPS.map((g) => g.id);

function formatIndex(index: number): string {
  return String(index + 1).padStart(2, "0");
}

function getDefaultIndex(group: WalletGroupId): number {
  return WALLET_GROUPS.find((g) => g.id === group)?.defaultIndex ?? 0;
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tag = target.tagName;
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    target.isContentEditable
  );
}

interface GroupTabButtonProps {
  count: number;
  groupId: WalletGroupId;
  index: number;
  label: string;
  onFocusTab: (index: number) => void;
  onSelect: (groupId: WalletGroupId) => void;
  registerTabRef: (
    groupId: WalletGroupId,
    el: HTMLButtonElement | null
  ) => void;
  selected: boolean;
}

function GroupTabButton({
  count,
  groupId,
  index,
  label,
  onFocusTab,
  onSelect,
  registerTabRef,
  selected,
}: GroupTabButtonProps) {
  const handleClick = useCallback(() => {
    onSelect(groupId);
  }, [groupId, onSelect]);

  const handleRef = useCallback(
    (el: HTMLButtonElement | null) => {
      registerTabRef(groupId, el);
    },
    [groupId, registerTabRef]
  );

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLButtonElement>) => {
      if (event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }
      const total = GROUP_IDS.length;
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        onFocusTab((index - 1 + total) % total);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        onFocusTab((index + 1) % total);
      } else if (event.key === "Home") {
        event.preventDefault();
        onFocusTab(0);
      } else if (event.key === "End") {
        event.preventDefault();
        onFocusTab(total - 1);
      }
    },
    [index, onFocusTab]
  );

  return (
    <button
      aria-selected={selected}
      className="wd26-flat-btn wd26-tab-btn"
      data-testid={`wallet-tab-${groupId}`}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      ref={handleRef}
      role="tab"
      tabIndex={selected ? 0 : -1}
      type="button"
    >
      <span>{label}</span>
      <span className="wd26-tab-count">{count}</span>
    </button>
  );
}

interface FallbackPassSlotProps {
  index: number;
  isActive: boolean;
  onFocusIndex: (index: number) => void;
  onSelect: (index: number) => void;
  pass: WalletPassItem;
  registerRef: (index: number, el: HTMLButtonElement | null) => void;
  total: number;
}

function FallbackPassSlot({
  index,
  isActive,
  onFocusIndex,
  onSelect,
  pass,
  registerRef,
  total,
}: FallbackPassSlotProps) {
  const handleClick = useCallback(() => {
    onSelect(index);
  }, [index, onSelect]);

  const handleRef = useCallback(
    (el: HTMLButtonElement | null) => {
      registerRef(index, el);
    },
    [index, registerRef]
  );

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLButtonElement>) => {
      if (event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }
      if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
        event.preventDefault();
        onFocusIndex((index - 1 + total) % total);
      } else if (event.key === "ArrowRight" || event.key === "ArrowDown") {
        event.preventDefault();
        onFocusIndex((index + 1) % total);
      } else if (event.key === "Home") {
        event.preventDefault();
        onFocusIndex(0);
      } else if (event.key === "End") {
        event.preventDefault();
        onFocusIndex(total - 1);
      }
    },
    [index, onFocusIndex, total]
  );

  return (
    <button
      aria-label={
        isActive
          ? `${pass.title} (${pass.date}) — 현재 꺼낸 패스`
          : `${pass.title} (${pass.date}) — 지갑에서 꺼내기`
      }
      aria-pressed={isActive}
      className="wd26-fb-slot"
      data-active={isActive ? "true" : "false"}
      data-pass-id={pass.id}
      data-testid={`wallet-pass-${pass.id}`}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      ref={handleRef}
      tabIndex={isActive ? 0 : -1}
      type="button"
    >
      <Image
        alt={pass.title}
        className="wd26-fb-img"
        draggable={false}
        height={631}
        src={pass.textureSrc}
        unoptimized
        width={860}
      />
    </button>
  );
}

export function WalletDeck2026() {
  const [group, setGroup] = useState<WalletGroupId>("flights");
  const [activeIndex, setActiveIndex] = useState<number>(() =>
    getDefaultIndex("flights")
  );
  const [flipped, setFlipped] = useState(false);
  const [useFallback, setUseFallback] = useState(false);
  const [indicator, setIndicator] = useState<{
    ready: boolean;
    width: number;
    x: number;
  }>({ ready: false, width: 0, x: 0 });
  const slotRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const headRef = useRef<HTMLDivElement | null>(null);
  const tabListRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<Record<WalletGroupId, HTMLButtonElement | null>>({
    cards: null,
    flights: null,
    passes: null,
  });

  const groupPasses = useMemo(() => getPassesForGroup(group), [group]);
  const totalInGroup = groupPasses.length;
  const safeIndex = Math.min(activeIndex, Math.max(0, totalInGroup - 1));
  const activePass = groupPasses[safeIndex] ?? WALLET_PASSES_2026[0];

  const groupCounts = useMemo(
    () => ({
      cards: getPassesForGroup("cards").length,
      flights: getPassesForGroup("flights").length,
      passes: getPassesForGroup("passes").length,
    }),
    []
  );

  const registerSlotRef = useCallback(
    (index: number, el: HTMLButtonElement | null) => {
      slotRefs.current[index] = el;
    },
    []
  );

  const registerTabRef = useCallback(
    (groupId: WalletGroupId, el: HTMLButtonElement | null) => {
      tabRefs.current[groupId] = el;
    },
    []
  );

  const measureTabIndicator = useCallback((targetGroup: WalletGroupId) => {
    const headEl = headRef.current;
    const btnEl = tabRefs.current[targetGroup];
    if (!(headEl && btnEl)) {
      return;
    }
    const headRect = headEl.getBoundingClientRect();
    const btnRect = btnEl.getBoundingClientRect();
    if (btnRect.width <= 0) {
      return;
    }
    const styles = getComputedStyle(btnEl);
    const padLeft = Number.parseFloat(styles.paddingLeft) || 0;
    const padRight = Number.parseFloat(styles.paddingRight) || 0;
    const innerWidth = Math.max(0, btnRect.width - padLeft - padRight);
    if (innerWidth <= 0) {
      return;
    }
    const x = Math.max(0, btnRect.left - headRect.left + padLeft);
    setIndicator({
      ready: true,
      width: innerWidth,
      x,
    });
  }, []);

  useLayoutEffect(() => {
    measureTabIndicator(group);
  }, [group, measureTabIndicator]);

  useEffect(() => {
    const headEl = headRef.current;
    if (!headEl) {
      return;
    }
    let cancelled = false;
    const ro =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(() => {
            measureTabIndicator(group);
          });
    ro?.observe(headEl);
    const fontsReady = document.fonts?.ready;
    if (fontsReady) {
      fontsReady.then(() => {
        if (!cancelled) {
          measureTabIndicator(group);
        }
      });
    }
    return () => {
      cancelled = true;
      ro?.disconnect();
    };
  }, [group, measureTabIndicator]);

  const handleFallback = useCallback(() => {
    setUseFallback(true);
  }, []);

  const handleSwitchGroup = useCallback((nextGroup: WalletGroupId) => {
    setGroup(nextGroup);
    setActiveIndex(getDefaultIndex(nextGroup));
    setFlipped(false);
    slotRefs.current = [];
  }, []);

  const handleFocusTab = useCallback(
    (nextTabIdx: number) => {
      const nextGroup = GROUP_IDS[nextTabIdx];
      if (!nextGroup) {
        return;
      }
      handleSwitchGroup(nextGroup);
      tabRefs.current[nextGroup]?.focus();
    },
    [handleSwitchGroup]
  );

  const handleSelectPass = useCallback((index: number) => {
    setActiveIndex(index);
    setFlipped(false);
  }, []);

  const handleFocusIndex = useCallback((nextIndex: number) => {
    setActiveIndex(nextIndex);
    setFlipped(false);
    slotRefs.current[nextIndex]?.focus();
  }, []);

  const handlePrev = useCallback(() => {
    setActiveIndex((prev) => (prev - 1 + totalInGroup) % totalInGroup);
    setFlipped(false);
  }, [totalInGroup]);

  const handleNext = useCallback(() => {
    setActiveIndex((prev) => (prev + 1) % totalInGroup);
    setFlipped(false);
  }, [totalInGroup]);

  const handleToggleFlip = useCallback(() => {
    setFlipped((prev) => !prev);
  }, []);

  const sectionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) {
      return;
    }
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        isEditableTarget(event.target)
      ) {
        return;
      }
      if (event.key === "1" || event.key === "2" || event.key === "3") {
        const nextGroup = GROUP_IDS[Number(event.key) - 1];
        if (nextGroup && nextGroup !== group) {
          event.preventDefault();
          const wasInTablist = Boolean(
            tabListRef.current?.contains(document.activeElement)
          );
          handleSwitchGroup(nextGroup);
          if (wasInTablist) {
            tabRefs.current[nextGroup]?.focus();
          }
        }
      }
    };
    el.addEventListener("keydown", onKeyDown);
    return () => {
      el.removeEventListener("keydown", onKeyDown);
    };
  }, [group, handleSwitchGroup]);

  return (
    <section
      aria-label="2026년 애플 월랫 3D 아카이브"
      className="wd26 not-prose"
      data-flipped={flipped ? "true" : "false"}
      data-group={group}
      data-testid="wallet-deck-2026"
      ref={sectionRef}
    >
      <div className="wd26-head" ref={headRef}>
        <span className="wd26-kicker">
          2026 APPLE WALLET · {WALLET_PASSES_2026.length} PASSES
        </span>
        <div
          aria-label="월랫 패스 분류"
          className="wd26-tabs"
          ref={tabListRef}
          role="tablist"
        >
          {WALLET_GROUPS.map((item, idx) => (
            <GroupTabButton
              count={groupCounts[item.id]}
              groupId={item.id}
              index={idx}
              key={item.id}
              label={item.label}
              onFocusTab={handleFocusTab}
              onSelect={handleSwitchGroup}
              registerTabRef={registerTabRef}
              selected={item.id === group}
            />
          ))}
        </div>

        <div className="wd26-head-actions">
          {useFallback ? null : (
            <button
              aria-label={flipped ? "앞면 보기" : "뒷면 보기"}
              aria-pressed={flipped}
              className="wd26-flat-btn"
              data-testid="wallet-flip-btn"
              onClick={handleToggleFlip}
              type="button"
            >
              {flipped ? "앞면" : "뒷면"}
            </button>
          )}
          <button
            aria-label="이전 패스"
            className="wd26-flat-btn"
            onClick={handlePrev}
            type="button"
          >
            ←
          </button>
          <button
            aria-label="다음 패스"
            className="wd26-flat-btn"
            onClick={handleNext}
            type="button"
          >
            →
          </button>
        </div>

        <span
          aria-hidden="true"
          className="wd26-tab-indicator"
          data-ready={indicator.ready ? "true" : "false"}
          style={{
            transform: `translateX(${indicator.x}px) scaleX(${indicator.width})`,
          }}
        />
      </div>

      <div className="wd26-stage-wrap">
        {useFallback ? (
          <div className="wd26-fb-grid" data-testid="wallet-stage">
            <div className="wd26-fb-hero">
              <Image
                alt={activePass.title}
                className="wd26-fb-hero-img"
                draggable={false}
                height={631}
                src={activePass.textureSrc}
                unoptimized
                width={860}
              />
            </div>
            <div className="wd26-fb-strip">
              {groupPasses.map((item, index) => (
                <FallbackPassSlot
                  index={index}
                  isActive={index === safeIndex}
                  key={item.id}
                  onFocusIndex={handleFocusIndex}
                  onSelect={handleSelectPass}
                  pass={item}
                  registerRef={registerSlotRef}
                  total={totalInGroup}
                />
              ))}
            </div>
          </div>
        ) : (
          <WalletDeckStage3D
            activeIndex={safeIndex}
            flipped={flipped}
            onFallback={handleFallback}
            onFlippedChange={setFlipped}
            onFocusIndex={handleFocusIndex}
            onSelect={handleSelectPass}
            onToggleFlip={handleToggleFlip}
            passes={groupPasses}
            registerSlotRef={registerSlotRef}
          />
        )}
      </div>

      <div className="wd26-ledger" data-testid="wallet-ledger">
        <div className="wd26-ledger-body" key={activePass.id}>
          <div className="wd26-ledger-main">
            <span className="wd26-ledger-idx">
              {formatIndex(safeIndex)} / {formatIndex(totalInGroup - 1)}
            </span>
            <div className="wd26-ledger-title">{activePass.title}</div>
            <span className="wd26-ledger-meta">{activePass.date}</span>
          </div>

          <div className="wd26-ledger-note">
            <span className="wd26-ledger-stamp">{activePass.meta}</span>
            <span>— {activePass.note}</span>
          </div>
        </div>
      </div>

      <div
        aria-atomic="true"
        aria-live="polite"
        className="sr-only"
        role="status"
      >
        {`${activePass.title}, ${formatIndex(safeIndex)} / ${formatIndex(totalInGroup - 1)}, ${flipped ? "뒷면" : "앞면"}`}
      </div>

      <div className="wd26-foot">
        <span>5회 왕복(10편) · 행사·지니어스 바 9장 · 열쇠·교통·명함 5장</span>
        <span>패스 클릭해 꺼내기 · 드래그·클릭해 앞뒷면 확인</span>
      </div>
    </section>
  );
}
