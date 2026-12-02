"use client";

import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@ui-sdk/react/dialog";
import type { ImageProps } from "fumadocs-core/framework";
import { Image } from "fumadocs-core/framework";
import { useTranslations } from "next-intl";
import type { ImgHTMLAttributes } from "react";

function getImageSrc(src: ImageProps["src"]): string {
  if (typeof src === "string") {
    return src;
  }
  if (src && typeof src === "object") {
    if ("default" in src && src.default && typeof src.default === "object") {
      return (src.default as { src: string }).src;
    }
    if ("src" in src && typeof src.src === "string") {
      return src.src;
    }
  }
  return "";
}

type ImageZoomProps = ImageProps &
  Omit<ImgHTMLAttributes<HTMLImageElement>, "src" | "width" | "height">;

export function ImageZoom({
  alt = "",
  className,
  sizes = "(max-width: 768px) 100vw, (max-width: 1200px) 70vw, 900px",
  src,
  ...props
}: ImageZoomProps) {
  const t = useTranslations("mdx");
  const fullSrc = getImageSrc(src);

  return (
    <Dialog>
      <DialogTrigger
        aria-label={alt || t("imageViewer")}
        className="focus-visible:ring-ring block w-full cursor-zoom-in border-0 bg-transparent p-0 text-left focus-visible:ring-2 focus-visible:outline-none"
        data-image-zoom=""
      >
        <Image
          alt={alt}
          className={className}
          sizes={sizes}
          src={src}
          {...props}
        />
      </DialogTrigger>
      <DialogBackdrop className="bg-fd-background fixed inset-0 z-50" />
      <DialogContent className="text-fd-foreground fixed inset-0 z-50 flex flex-col items-center justify-center p-5 outline-none">
        <DialogTitle className="sr-only">{alt || t("imageViewer")}</DialogTitle>
        <DialogClose
          aria-label={t("close")}
          className="focus-visible:ring-fd-ring flex h-full w-full cursor-zoom-out items-center justify-center border-0 bg-transparent p-0 focus-visible:ring-2 focus-visible:outline-none"
        >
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
