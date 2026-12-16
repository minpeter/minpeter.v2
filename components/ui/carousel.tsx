"use client";

import { ArrowLeftIcon, ArrowRightIcon } from "@radix-ui/react-icons";
import {
  Carousel as UiCarousel,
  CarouselContent as UiCarouselContent,
  CarouselItem as UiCarouselItem,
  CarouselNext as UiCarouselNext,
  CarouselPrevious as UiCarouselPrevious,
  CarouselViewport as UiCarouselViewport,
} from "@ui-sdk/react/carousel";
import { useTranslations } from "next-intl";
import type { ComponentProps } from "react";
import { createContext, use } from "react";

import { cn } from "@/shared/utils/tailwind";

type CarouselOrientation = "horizontal" | "vertical";

const CarouselOrientationContext =
  createContext<CarouselOrientation>("horizontal");

function Carousel({
  orientation = "horizontal",
  className,
  children,
  ...props
}: ComponentProps<typeof UiCarousel>) {
  return (
    <CarouselOrientationContext value={orientation}>
      <UiCarousel
        className={cn("relative", className)}
        data-slot="carousel"
        orientation={orientation}
        {...props}
      >
        {children}
      </UiCarousel>
    </CarouselOrientationContext>
  );
}

function CarouselContent({
  className,
  ...props
}: ComponentProps<typeof UiCarouselContent>) {
  const orientation = use(CarouselOrientationContext);

  return (
    <UiCarouselViewport
      className={cn(
        "[scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
        orientation === "horizontal" ? "overflow-x-auto" : "overflow-y-auto"
      )}
      data-slot="carousel-viewport"
    >
      <UiCarouselContent
        className={cn(
          "flex",
          orientation === "horizontal" ? "-ml-4" : "-mt-4 flex-col",
          className
        )}
        {...props}
      />
    </UiCarouselViewport>
  );
}

function CarouselItem({
  className,
  ...props
}: ComponentProps<typeof UiCarouselItem>) {
  const orientation = use(CarouselOrientationContext);

  return (
    <UiCarouselItem
      className={cn(
        "min-w-0 shrink-0 grow-0 basis-full",
        orientation === "horizontal" ? "pl-4" : "pt-4",
        className
      )}
      data-slot="carousel-item"
      {...props}
    />
  );
}

function CarouselPrevious({
  className,
  ...props
}: ComponentProps<typeof UiCarouselPrevious>) {
  const t = useTranslations("common");
  const orientation = use(CarouselOrientationContext);

  return (
    <UiCarouselPrevious
      aria-label={t("previousSlide")}
      className={cn(
        "border-input bg-background hover:bg-accent hover:text-accent-foreground focus-visible:ring-ring/50 absolute inline-flex size-8 items-center justify-center rounded-full border shadow-xs transition-[color,box-shadow] outline-none focus-visible:ring-[3px] disabled:pointer-events-none disabled:opacity-50",
        orientation === "horizontal"
          ? "top-1/2 -left-12 -translate-y-1/2"
          : "-top-12 left-1/2 -translate-x-1/2 rotate-90",
        className
      )}
      data-slot="carousel-previous"
      {...props}
    >
      <ArrowLeftIcon aria-hidden="true" className="size-4" />
    </UiCarouselPrevious>
  );
}

function CarouselNext({
  className,
  ...props
}: ComponentProps<typeof UiCarouselNext>) {
  const t = useTranslations("common");
  const orientation = use(CarouselOrientationContext);

  return (
    <UiCarouselNext
      aria-label={t("nextSlide")}
      className={cn(
        "border-input bg-background hover:bg-accent hover:text-accent-foreground focus-visible:ring-ring/50 absolute inline-flex size-8 items-center justify-center rounded-full border shadow-xs transition-[color,box-shadow] outline-none focus-visible:ring-[3px] disabled:pointer-events-none disabled:opacity-50",
        orientation === "horizontal"
          ? "top-1/2 -right-12 -translate-y-1/2"
          : "-bottom-12 left-1/2 -translate-x-1/2 rotate-90",
        className
      )}
      data-slot="carousel-next"
      {...props}
    >
      <ArrowRightIcon aria-hidden="true" className="size-4" />
    </UiCarouselNext>
  );
}

export {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
};
