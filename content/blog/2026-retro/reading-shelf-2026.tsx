"use client";

import "./reading-shelf-2026.css";

import Image from "next/image";
import type { CSSProperties, KeyboardEvent } from "react";
import { useCallback, useRef, useState } from "react";

import { Link } from "@/shared/i18n/navigation";
import { ReadingShelfStage3D } from "./reading-shelf-3d";
import type { ShelfBook } from "./reading-shelf-data";
import { READING_SHELF_2026 } from "./reading-shelf-data";

const TOTAL_BOOKS = READING_SHELF_2026.length;
const DEFAULT_OPEN_INDEX = 3; // 어둔 밤을 지키는 야간약국 (center 4/7 + Kyobo receipt)

function formatIndex(index: number): string {
  return String(index + 1).padStart(2, "0");
}

function buildFallbackStyle(book: ShelfBook): CSSProperties {
  return {
    "--bk-d": `${book.thickness}px`,
    "--bk-h": `${book.height}px`,
    "--bk-w": `${book.coverWidth}px`,
  } as CSSProperties;
}

interface FallbackSlotProps {
  book: ShelfBook;
  index: number;
  isOpen: boolean;
  onFocusIndex: (index: number) => void;
  onSelect: (index: number) => void;
  registerRef: (index: number, el: HTMLButtonElement | null) => void;
}

function FallbackShelfSlot({
  book,
  index,
  isOpen,
  onFocusIndex,
  onSelect,
  registerRef,
}: FallbackSlotProps) {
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
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        onFocusIndex((index - 1 + TOTAL_BOOKS) % TOTAL_BOOKS);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        onFocusIndex((index + 1) % TOTAL_BOOKS);
      } else if (event.key === "Home") {
        event.preventDefault();
        onFocusIndex(0);
      } else if (event.key === "End") {
        event.preventDefault();
        onFocusIndex(TOTAL_BOOKS - 1);
      }
    },
    [index, onFocusIndex]
  );

  return (
    <button
      aria-label={
        isOpen
          ? `${book.title} (${book.author}) — 현재 꺼낸 책`
          : `${book.title} (${book.author}) — 책장에서 꺼내기`
      }
      aria-pressed={isOpen}
      className="rs26-fb-slot"
      data-book-id={book.id}
      data-open={isOpen ? "true" : "false"}
      data-testid={`shelf-book-${book.id}`}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      ref={handleRef}
      style={buildFallbackStyle(book)}
      tabIndex={isOpen ? 0 : -1}
      type="button"
    >
      <Image
        alt={isOpen ? `${book.title} 표지` : `${book.title} 책등`}
        className="rs26-fb-img"
        draggable={false}
        height={1540}
        src={isOpen ? book.coverSrc : book.spineSrc}
        unoptimized
        width={isOpen ? 1024 : 256}
      />
    </button>
  );
}

export function ReadingShelf2026() {
  const [activeIndex, setActiveIndex] = useState<number>(DEFAULT_OPEN_INDEX);
  const [useFallback, setUseFallback] = useState(false);
  const slotRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const book = READING_SHELF_2026[activeIndex] ?? READING_SHELF_2026[0];

  const registerSlotRef = useCallback(
    (index: number, el: HTMLButtonElement | null) => {
      slotRefs.current[index] = el;
    },
    []
  );

  const handleFallback = useCallback(() => {
    setUseFallback(true);
  }, []);

  const handleFocusIndex = useCallback((nextIndex: number) => {
    setActiveIndex(nextIndex);
    slotRefs.current[nextIndex]?.focus();
  }, []);

  const handlePrevBook = useCallback(() => {
    setActiveIndex((prev) => (prev - 1 + TOTAL_BOOKS) % TOTAL_BOOKS);
  }, []);

  const handleNextBook = useCallback(() => {
    setActiveIndex((prev) => (prev + 1) % TOTAL_BOOKS);
  }, []);

  const handleSelectBook = useCallback((index: number) => {
    setActiveIndex(index);
  }, []);

  return (
    <section
      aria-label="2026년 읽은 책 3D 서가"
      className="rs26 not-prose"
      data-testid="reading-shelf-2026"
    >
      <div className="rs26-head">
        <div className="rs26-head-left">
          <span className="rs26-kicker">2026 READING SHELF · 07 VOLS</span>
          <span className="rs26-hint">책등을 눌러 꺼내보기</span>
        </div>

        <div className="rs26-head-actions">
          <button
            aria-label="이전 책"
            className="rs26-flat-btn"
            onClick={handlePrevBook}
            type="button"
          >
            ←
          </button>
          <button
            aria-label="다음 책"
            className="rs26-flat-btn"
            onClick={handleNextBook}
            type="button"
          >
            →
          </button>
        </div>
      </div>

      <div className="rs26-shelf-wrap">
        {useFallback ? (
          <div className="rs26-fb-row" data-testid="shelf-row">
            {READING_SHELF_2026.map((item, index) => (
              <FallbackShelfSlot
                book={item}
                index={index}
                isOpen={index === activeIndex}
                key={item.id}
                onFocusIndex={handleFocusIndex}
                onSelect={handleSelectBook}
                registerRef={registerSlotRef}
              />
            ))}
          </div>
        ) : (
          <ReadingShelfStage3D
            activeIndex={activeIndex}
            books={READING_SHELF_2026}
            onFallback={handleFallback}
            onFocusIndex={handleFocusIndex}
            onSelect={handleSelectBook}
            registerSlotRef={registerSlotRef}
          />
        )}
        {useFallback ? <div aria-hidden="true" className="rs26-ledge" /> : null}
      </div>

      <div className="rs26-ledger" data-testid="shelf-ledger">
        <div className="rs26-ledger-body" key={book.id}>
          <div className="rs26-ledger-main">
            <span className="rs26-ledger-idx">
              {formatIndex(activeIndex)} / {formatIndex(TOTAL_BOOKS - 1)}
            </span>
            <h3 className="rs26-ledger-title">{book.title}</h3>
            <span className="rs26-ledger-meta">{book.author}</span>
          </div>

          <p className="rs26-ledger-note">
            <span className="rs26-ledger-stamp">
              {book.date} · {book.place}
              {book.pages ? ` · ${book.pages}` : ""}
            </span>
            <span>— {book.note}</span>
          </p>
        </div>
      </div>

      <div
        aria-atomic="true"
        aria-live="polite"
        className="sr-only"
        role="status"
      >
        {`${book.title}, ${book.author}, ${formatIndex(activeIndex)} / ${formatIndex(TOTAL_BOOKS - 1)}`}
      </div>

      <div className="rs26-foot">
        <span>새해 목표 “비기술서 3권 이상 완독” → 7권</span>
        <Link href={{ hash: "s21", pathname: "/2026" }}>
          3D 모노그래프 S21 · Reading Log ↗
        </Link>
      </div>
    </section>
  );
}
