"use client";

import { Dialog, DialogContent, DialogTitle } from "@ui-sdk/react/dialog";
import { BookOpen, LayoutGrid } from "lucide-react";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";

import { SiteNav } from "@/components/site-nav";
import type { BookSpreadItem } from "@/shared/book-2026";
import { BOOK_2026_SPREADS, BOOK_2026_VIEWER_URL } from "@/shared/book-2026";

interface Book2026Copy {
  readonly closeViewer: string;
  readonly fallbackNotice: string;
  readonly gallerySubtitle: string;
  readonly homeLabel: string;
  readonly navigationLabel: string;
  readonly openSpread: string;
  readonly title: string;
  readonly view3d: string;
  readonly viewerTitle: string;
  readonly viewGallery: string;
}

type ViewMode = "3d" | "gallery";

function detectWebGL2(): boolean {
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2");
    if (!gl) {
      return false;
    }
    const ext = gl.getExtension("WEBGL_lose_context");
    ext?.loseContext();
    return true;
  } catch {
    return false;
  }
}

const LEADING_HASH_RE = /^#/u;
const SHEET_INDEX_RE = /^s?(?<num>\d{1,2})$/u;

function parseHashToSheet(rawHash: string): number | null {
  const clean = rawHash.replace(LEADING_HASH_RE, "").trim().toLowerCase();
  if (!clean) {
    return null;
  }
  const found = BOOK_2026_SPREADS.find(
    (item) => item.hash.slice(1) === clean || item.id === clean
  );
  if (found) {
    return found.index;
  }
  const match = SHEET_INDEX_RE.exec(clean);
  if (match?.groups?.num) {
    const idx = Number.parseInt(match.groups.num, 10);
    if (idx >= 0 && idx < BOOK_2026_SPREADS.length) {
      return idx;
    }
  }
  return null;
}

export function Book2026Stage({ copy }: { copy: Book2026Copy }) {
  const [mode, setMode] = useState<ViewMode>("3d");
  const [autoFallback, setAutoFallback] = useState(false);
  const [viewerSrc, setViewerSrc] = useState<string | null>(null);
  const [activeSpread, setActiveSpread] = useState<BookSpreadItem | null>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const lastTriggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const forcedView = params.get("view");
    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    const hasWebGL2 = detectWebGL2();

    let resolvedMode: ViewMode = "3d";
    if (forcedView === "gallery") {
      resolvedMode = "gallery";
      setAutoFallback(false);
    } else if (forcedView === "3d") {
      resolvedMode = "3d";
      setAutoFallback(false);
    } else if (!hasWebGL2 || reducedMotion) {
      resolvedMode = "gallery";
      setAutoFallback(true);
    }
    setMode(resolvedMode);

    if (resolvedMode === "3d") {
      const hash = window.location.hash || "";
      setViewerSrc(`${BOOK_2026_VIEWER_URL}${hash}`);
    }
  }, []);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (
        event.origin !== window.location.origin ||
        event.source !== iframeRef.current?.contentWindow
      ) {
        return;
      }
      const data = event.data as
        | { hash?: unknown; type?: unknown }
        | null
        | undefined;
      if (
        data?.type === "minpeter-book:spread" &&
        typeof data.hash === "string" &&
        data.hash.startsWith("#") &&
        window.location.hash !== data.hash
      ) {
        window.history.replaceState(null, "", data.hash);
      }
    };

    const onHashChange = () => {
      const sheet = parseHashToSheet(window.location.hash);
      if (sheet !== null && iframeRef.current?.contentWindow) {
        iframeRef.current.contentWindow.postMessage(
          { sheet, type: "minpeter-book:goto" },
          window.location.origin
        );
      }
    };

    window.addEventListener("message", onMessage);
    window.addEventListener("hashchange", onHashChange);
    return () => {
      window.removeEventListener("message", onMessage);
      window.removeEventListener("hashchange", onHashChange);
    };
  }, []);

  const toggleMode = useCallback(() => {
    setAutoFallback(false);
    setMode((prev) => {
      const next: ViewMode = prev === "3d" ? "gallery" : "3d";
      if (next === "3d") {
        const hash = window.location.hash || "";
        setViewerSrc(`${BOOK_2026_VIEWER_URL}${hash}`);
      }
      return next;
    });
  }, []);

  const handleOpenSpread = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      const raw = event.currentTarget.dataset.spreadIndex;
      if (!raw) {
        return;
      }
      const idx = Number.parseInt(raw, 10);
      const found = BOOK_2026_SPREADS[idx];
      if (found) {
        lastTriggerRef.current = event.currentTarget;
        setActiveSpread(found);
      }
    },
    []
  );

  const handleCloseSpread = useCallback(() => {
    setActiveSpread(null);
  }, []);

  const handleModalOpenChange = useCallback((open: boolean) => {
    if (!open) {
      setActiveSpread(null);
    }
  }, []);

  const getLastTrigger = useCallback(() => lastTriggerRef.current, []);

  const toggleButton = (
    <button
      className="site-tool tap-target"
      data-testid="book2026-mode-toggle"
      onClick={toggleMode}
      type="button"
    >
      {mode === "3d" ? (
        <>
          <LayoutGrid aria-hidden="true" className="h-3 w-3" />
          <span>{copy.viewGallery}</span>
        </>
      ) : (
        <>
          <BookOpen aria-hidden="true" className="h-3 w-3" />
          <span>{copy.view3d}</span>
        </>
      )}
    </button>
  );

  const viewerStage = viewerSrc ? (
    <iframe
      className="book2026-frame"
      data-testid="book2026-iframe"
      ref={iframeRef}
      sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
      src={viewerSrc}
      title={copy.viewerTitle}
    />
  ) : (
    <div aria-busy="true" className="book2026-frame" />
  );

  return (
    <div
      className="book2026-shell"
      data-book2026-mode={mode}
      data-book2026-page=""
      data-testid="book2026-page"
    >
      <header className="book2026-topbar">
        <SiteNav
          home={{ href: "/", label: copy.homeLabel }}
          navigationLabel={copy.navigationLabel}
          tools={toggleButton}
        />
      </header>

      {mode === "3d" ? (
        viewerStage
      ) : (
        <section className="book2026-gallery" data-testid="book2026-gallery">
          <div className="book2026-gallery-head">
            <h1 className="book2026-gallery-title">{copy.title}</h1>
            <p className="book2026-gallery-sub">{copy.gallerySubtitle}</p>
            {autoFallback ? (
              <p className="book2026-notice">{copy.fallbackNotice}</p>
            ) : null}
          </div>

          <div className="book2026-grid">
            {BOOK_2026_SPREADS.map((item) => (
              <article
                className="book2026-card"
                id={item.hash.slice(1)}
                key={item.id}
              >
                <button
                  aria-label={`${item.title} — ${copy.openSpread}`}
                  className="book2026-card-trigger"
                  data-spread-index={item.index}
                  onClick={handleOpenSpread}
                  type="button"
                >
                  <Image
                    alt={item.title}
                    className="book2026-card-img"
                    height={item.aspectRatio === "single" ? 248 : 222}
                    src={item.thumb}
                    unoptimized
                    width={item.aspectRatio === "single" ? 180 : 320}
                  />
                </button>
                <div className="book2026-card-meta">
                  <h2 className="book2026-card-title">{item.title}</h2>
                  <span className="book2026-card-stock">{item.stock}</span>
                </div>
                <p className="book2026-card-sub">{item.subtitle}</p>
                {item.links.length > 0 ? (
                  <div className="book2026-card-links">
                    {item.links.map((link) => (
                      <a
                        className="book2026-link"
                        href={link.href}
                        key={link.href}
                        rel="noopener noreferrer"
                        target="_blank"
                      >
                        {link.label} ↗
                      </a>
                    ))}
                  </div>
                ) : null}
              </article>
            ))}
          </div>
        </section>
      )}

      <Dialog onOpenChange={handleModalOpenChange} open={activeSpread !== null}>
        <DialogContent className="book2026-modal" finalFocus={getLastTrigger}>
          {activeSpread ? (
            <>
              <div className="book2026-modal-bar">
                <div>
                  <DialogTitle className="book2026-modal-title">
                    {activeSpread.title}
                  </DialogTitle>
                  {" · "}
                  <span>{activeSpread.stock}</span>
                </div>
                <button
                  className="book2026-modal-close"
                  onClick={handleCloseSpread}
                  type="button"
                >
                  {copy.closeViewer}
                </button>
              </div>
              <div className="book2026-modal-stage">
                <Image
                  alt={activeSpread.title}
                  className="book2026-modal-img"
                  height={activeSpread.aspectRatio === "single" ? 1380 : 1454}
                  src={activeSpread.image}
                  unoptimized
                  width={activeSpread.aspectRatio === "single" ? 1000 : 2100}
                />
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
