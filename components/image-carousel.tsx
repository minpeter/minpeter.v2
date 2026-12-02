"use client";

import type { CarouselController } from "@ui-sdk/react/carousel";
import {
  CarouselIndicator,
  CarouselIndicatorGroup,
  createCarouselController,
} from "@ui-sdk/react/carousel";
import Image from "next/image";
import { useEffect, useMemo, useRef } from "react";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";
import { cn } from "@/shared/utils/tailwind";

const IMAGE_WIDTH_RATIO = 1.5;
const WHEEL_NAVIGATION_THRESHOLD = 24;
const WHEEL_GESTURE_IDLE_MS = 160;

interface ImageCarouselProps {
  alt?: string;
  className?: string;
  height?: number;
  images: string[];
}

interface WheelGestureState {
  delta: number;
  locked: boolean;
  resetTimeout: ReturnType<typeof setTimeout> | undefined;
}

function getHorizontalWheelDelta(event: WheelEvent): number {
  const isHorizontalGesture = Math.abs(event.deltaX) > Math.abs(event.deltaY);
  if (isHorizontalGesture) {
    return event.deltaX;
  }
  if (event.shiftKey) {
    return event.deltaY;
  }
  return 0;
}

function attachWheelNavigation(
  carouselRoot: HTMLDivElement,
  controller: CarouselController,
  gesture: WheelGestureState
): () => void {
  const handleWheel = (event: WheelEvent) => {
    const horizontalDelta = getHorizontalWheelDelta(event);
    if (horizontalDelta === 0) {
      return;
    }

    event.preventDefault();

    clearTimeout(gesture.resetTimeout);
    gesture.resetTimeout = setTimeout(() => {
      gesture.delta = 0;
      gesture.locked = false;
    }, WHEEL_GESTURE_IDLE_MS);

    if (gesture.locked) {
      return;
    }

    gesture.delta += horizontalDelta;
    if (Math.abs(gesture.delta) < WHEEL_NAVIGATION_THRESHOLD) {
      return;
    }

    gesture.locked = true;
    if (gesture.delta > 0) {
      controller.next();
    } else {
      controller.previous();
    }
  };

  carouselRoot.addEventListener("wheel", handleWheel, { passive: false });

  return () => {
    carouselRoot.removeEventListener("wheel", handleWheel);
    clearTimeout(gesture.resetTimeout);
    gesture.delta = 0;
    gesture.locked = false;
  };
}

export function ImageCarousel({
  images,
  alt = "Image",
  className,
  height = 400,
}: ImageCarouselProps) {
  const controller = useMemo(() => createCarouselController(), []);
  const carouselRootRef = useRef<HTMLDivElement | null>(null);
  const gestureRef = useRef<WheelGestureState>({
    delta: 0,
    locked: false,
    resetTimeout: undefined,
  });

  useEffect(() => {
    const carouselRoot = carouselRootRef.current;
    if (carouselRoot === null) {
      return;
    }

    return attachWheelNavigation(carouselRoot, controller, gestureRef.current);
  }, [controller]);

  return (
    <div className={cn("not-prose my-6", className)} ref={carouselRootRef}>
      <Carousel
        align="center"
        aria-label={alt}
        className="w-full"
        controller={controller}
        loop
      >
        <div className="relative">
          <CarouselContent className="ml-0 gap-2">
            {images.map((src, index) => (
              <CarouselItem
                className="flex basis-auto items-start justify-center pl-0"
                key={src}
              >
                <div className="overflow-hidden rounded-lg">
                  <Image
                    alt={`${alt} ${index + 1}`}
                    className="my-0 block object-contain"
                    height={height}
                    src={src}
                    style={{ height: `${height}px`, width: "auto" }}
                    unoptimized
                    width={Math.round(height * IMAGE_WIDTH_RATIO)}
                  />
                </div>
              </CarouselItem>
            ))}
          </CarouselContent>
          <CarouselPrevious className="bg-background/80 hover:bg-background/90 left-2 border-0 backdrop-blur-sm" />
          <CarouselNext className="bg-background/80 hover:bg-background/90 right-2 border-0 backdrop-blur-sm" />
        </div>
        <CarouselIndicatorGroup
          aria-label={alt}
          className="mt-3 flex justify-center gap-1.5"
        >
          {images.map((src, index) => (
            <CarouselIndicator
              aria-label={`Go to slide ${index + 1}`}
              className="bg-muted-foreground/30 hover:bg-muted-foreground/50 focus-visible:ring-ring data-[selected]:bg-foreground h-1.5 w-1.5 rounded-full transition-all focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none data-[selected]:w-3"
              key={src}
              page={index + 1}
            />
          ))}
        </CarouselIndicatorGroup>
      </Carousel>
    </div>
  );
}
