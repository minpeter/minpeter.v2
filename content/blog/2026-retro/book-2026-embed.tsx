"use client";

import "./book-2026-embed.css";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";

import {
  BOOK_2026_INLINE_VIEWER_URL,
  BOOK_2026_SPREADS,
} from "@/shared/book-2026";
import { Link } from "@/shared/i18n/navigation";

type EffectiveTheme = "dark" | "light";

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

function resolvePageTheme(): EffectiveTheme {
  const root = document.documentElement;
  if (root.classList.contains("dark")) {
    return "dark";
  }
  if (root.classList.contains("light")) {
    return "light";
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

export function Book2026Embed() {
  const rootRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const [useFallback, setUseFallback] = useState(false);
  const [shouldLoad, setShouldLoad] = useState(false);
  const [theme, setTheme] = useState<EffectiveTheme>("light");
  const [viewerSrc, setViewerSrc] = useState<string | null>(null);

  useEffect(() => {
    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (!detectWebGL2() || reducedMotion) {
      setUseFallback(true);
    }

    const syncTheme = () => {
      const next = resolvePageTheme();
      setTheme(next);
      iframeRef.current?.contentWindow?.postMessage(
        { theme: next, type: "minpeter-book:theme" },
        window.location.origin
      );
    };

    syncTheme();

    const observer = new MutationObserver(syncTheme);
    observer.observe(document.documentElement, {
      attributeFilter: ["class"],
      attributes: true,
    });

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    media.addEventListener("change", syncTheme);

    return () => {
      observer.disconnect();
      media.removeEventListener("change", syncTheme);
    };
  }, []);

  useEffect(() => {
    const target = rootRef.current;
    if (!target || shouldLoad) {
      return;
    }
    if (typeof IntersectionObserver === "undefined") {
      setShouldLoad(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldLoad(true);
          observer.disconnect();
        }
      },
      { rootMargin: "320px 0px" }
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [shouldLoad]);

  useEffect(() => {
    if (!shouldLoad || useFallback || viewerSrc) {
      return;
    }
    const initialTheme = resolvePageTheme();
    setViewerSrc(`${BOOK_2026_INLINE_VIEWER_URL}&theme=${initialTheme}`);
  }, [shouldLoad, useFallback, viewerSrc]);

  useEffect(() => {
    const frame = iframeRef.current;
    if (!(frame && viewerSrc)) {
      return;
    }
    const syncOnLoad = () => {
      frame.contentWindow?.postMessage(
        { theme: resolvePageTheme(), type: "minpeter-book:theme" },
        window.location.origin
      );
    };
    frame.addEventListener("load", syncOnLoad);
    return () => frame.removeEventListener("load", syncOnLoad);
  }, [viewerSrc]);

  const [coverSpread] = BOOK_2026_SPREADS;

  let content: React.ReactNode = null;
  if (useFallback) {
    content = (
      <Link
        aria-label="minpeter 2026 모노그래프 열기"
        className="book2026-embed-fallback"
        href="/2026"
      >
        <Image
          alt="minpeter 2026"
          className="book2026-embed-fallback-img"
          height={1380}
          src={coverSpread.image}
          unoptimized
          width={1000}
        />
      </Link>
    );
  } else if (viewerSrc) {
    content = (
      <iframe
        className="book2026-embed-frame"
        data-testid="book2026-embed-iframe"
        ref={iframeRef}
        sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
        src={viewerSrc}
        style={{ colorScheme: theme }}
        title="minpeter 2026"
      />
    );
  }

  return (
    <div className="book2026-embed" data-testid="book2026-embed" ref={rootRef}>
      {content}
    </div>
  );
}
