"use client";

import { ReloadIcon } from "@radix-ui/react-icons";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";

import { Skeleton } from "@/components/ui/skeleton";

interface PlaygroundProps {
  readonly className?: string;
  readonly h: number;
  readonly w: number;
}

interface PlaygroundDimensions {
  height: number;
  width: number;
}

const Playground = dynamic<PlaygroundProps>(
  () => import("./animated-stack").then((mod) => mod.Playground),
  {
    loading: () => <Skeleton className="h-full w-full rounded-none" />,
    ssr: false,
  }
);

export function PlaygroundWrapper({ className, h, w }: PlaygroundProps) {
  const t = useTranslations("showcase.items.techStack");
  const frameRef = useRef<HTMLDivElement | null>(null);
  const [dimensions, setDimensions] = useState<PlaygroundDimensions | null>(
    null
  );
  const [runId, setRunId] = useState(0);

  useEffect(() => {
    const frame = frameRef.current;
    if (frame === null) {
      return;
    }

    let animationFrameId = 0;
    const updateDimensions = (width: number) => {
      window.cancelAnimationFrame(animationFrameId);
      animationFrameId = window.requestAnimationFrame(() => {
        const nextDimensions = {
          height: Math.max(1, Math.round(width * (h / w))),
          width: Math.max(1, Math.round(width)),
        };

        setDimensions((currentDimensions) => {
          if (
            currentDimensions?.height === nextDimensions.height &&
            currentDimensions.width === nextDimensions.width
          ) {
            return currentDimensions;
          }

          return nextDimensions;
        });
      });
    };
    const resizeObserver = new ResizeObserver(([entry]) => {
      updateDimensions(entry?.contentRect.width ?? frame.clientWidth);
    });

    resizeObserver.observe(frame);
    updateDimensions(frame.clientWidth);

    return () => {
      resizeObserver.disconnect();
      window.cancelAnimationFrame(animationFrameId);
    };
  }, [h, w]);

  const handleReplay = useCallback(() => {
    setRunId((currentRunId) => currentRunId + 1);
  }, []);

  return (
    <>
      <div className="border-foreground/10 bg-secondary/20 overflow-hidden rounded-lg border">
        <div
          aria-busy={dimensions === null || undefined}
          ref={frameRef}
          style={{ aspectRatio: `${w} / ${h}` }}
        >
          {dimensions ? (
            <Playground
              className={className}
              h={dimensions.height}
              key={`${runId}-${dimensions.width}x${dimensions.height}`}
              w={dimensions.width}
            />
          ) : (
            <Skeleton className="h-full w-full rounded-none" />
          )}
        </div>
      </div>
      <div className="text-muted-foreground mt-3 flex items-center justify-between gap-4 text-[0.6875rem] leading-relaxed">
        <p>{t("instruction")}</p>
        <button
          className="hover:bg-secondary hover:text-foreground inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-1 transition-colors"
          onClick={handleReplay}
          type="button"
        >
          <ReloadIcon aria-hidden="true" className="size-3" />
          {t("replay")}
        </button>
      </div>
    </>
  );
}
