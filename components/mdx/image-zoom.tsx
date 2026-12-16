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
  };

export function ImageZoom({
  alt = "",
  className,
  height,
  sizes = "(max-width: 768px) 100vw, (max-width: 1200px) 70vw, 900px",
  src,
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
        className="focus-visible:ring-ring block w-full cursor-zoom-in border-0 bg-transparent p-0 text-left focus-visible:ring-2 focus-visible:outline-none"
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
