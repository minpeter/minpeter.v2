"use client";

import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@ui-sdk/react/dialog";
import type { ImageProps as NextImageProps } from "next/image";
import NextImage from "next/image";
import { useTranslations } from "next-intl";
import type { ImgHTMLAttributes } from "react";

import { cn } from "@/shared/utils/tailwind";

type ImageSrc = NextImageProps["src"];

function getImageSrc(src: ImageSrc): string {
  if (typeof src === "string") {
    return src;
  }
  if ("default" in src) {
    return src.default.src;
  }
  return src.src;
}

type ImageZoomProps = Omit<NextImageProps, "alt" | "src"> &
  Omit<ImgHTMLAttributes<HTMLImageElement>, "height" | "src" | "width"> & {
    alt?: string;
    src: ImageSrc;
    triggerClassName?: string;
  };

export function ImageZoom({
  alt = "",
  className,
  height,
  sizes = "(max-width: 768px) 100vw, (max-width: 1200px) 70vw, 900px",
  src,
  triggerClassName,
  width,
  ...props
}: ImageZoomProps) {
  const t = useTranslations("mdx");
  const fullSrc = getImageSrc(src);
  const canUseNextImage =
    typeof src !== "string" || (width !== undefined && height !== undefined);

  return (
    <Dialog>
      <DialogTrigger
        aria-label={alt || t("imageViewer")}
        className={cn(
          "block w-full cursor-zoom-in rounded-sm border-0 bg-transparent p-0 text-left",
          triggerClassName
        )}
        data-image-zoom=""
      >
        {canUseNextImage ? (
          <NextImage
            alt={alt}
            className={className}
            height={height}
            sizes={sizes}
            src={src}
            width={width}
            {...props}
          />
        ) : (
          // biome-ignore lint/performance/noImgElement: Arbitrary external MDX images without intrinsic dimensions cannot use next/image.
          // biome-ignore lint/correctness/useImageSize: Dimensions are unknown for raw markdown URLs.
          <img
            alt={alt}
            className={className}
            src={fullSrc}
            {...(props as ImgHTMLAttributes<HTMLImageElement>)}
          />
        )}
      </DialogTrigger>
      <DialogBackdrop className="bg-fd-background fixed inset-0 z-50" />
      <DialogContent className="text-fd-foreground fixed inset-0 z-50 flex flex-col items-center justify-center p-5 outline-none">
        <DialogTitle className="sr-only">{alt || t("imageViewer")}</DialogTitle>
        <DialogClose
          aria-label={t("close")}
          className="group relative flex h-full w-full cursor-zoom-out items-center justify-center border-0 bg-transparent p-0 focus-visible:-outline-offset-2"
        >
          <span
            aria-hidden="true"
            className="bg-background/85 pointer-events-none fixed top-4 right-4 z-10 inline-flex size-10 items-center justify-center rounded-sm border border-[var(--line)] text-[var(--ink-muted)] transition-colors group-hover:border-[var(--line-strong)] group-hover:text-[var(--ink)] motion-reduce:transition-none"
          >
            <svg
              aria-hidden="true"
              className="size-4"
              fill="none"
              focusable="false"
              stroke="currentColor"
              strokeLinecap="round"
              strokeWidth="1.75"
              viewBox="0 0 16 16"
            >
              <path d="M3.5 3.5l9 9M12.5 3.5l-9 9" />
            </svg>
          </span>
          {/* biome-ignore lint/performance/noImgElement: Fullscreen modal shows intrinsic aspect ratio across arbitrary MDX assets. */}
          {/* biome-ignore lint/correctness/useImageSize: Fullscreen modal overlays viewport without causing layout shift. */}
          <img
            alt={alt}
            className="max-h-full max-w-full object-contain"
            src={fullSrc}
          />
        </DialogClose>
      </DialogContent>
    </Dialog>
  );
}
