import { Skeleton } from "@/components/ui/skeleton";

/** Product-neutral route fallback shared across `/products/[slug]` routes. */
export default function Loading() {
  return (
    <div
      aria-busy="true"
      className="store-product"
      data-testid="product-detail-skeleton"
    >
      <div className="store-customizer store-customizer-minimal">
        <div aria-hidden="true" className="store-custom-visual">
          <div className="store-media-stage">
            <Skeleton className="store-media-skeleton rounded-none" />
          </div>
        </div>
        <div
          aria-hidden="true"
          className="store-custom-sidebar store-stand-sidebar"
        >
          <div className="store-product-heading store-stand-heading">
            <div className="flex items-baseline justify-between gap-4">
              <Skeleton className="h-9 w-44 rounded-none" />
              <Skeleton className="store-skeleton-label w-20 shrink-0 rounded-none" />
            </div>
            <Skeleton className="store-skeleton-label w-36 rounded-none" />
          </div>
          <div className="store-custom-controls">
            <Skeleton className="h-11 w-full rounded-none" />
            <div className="store-custom-swatches">
              {["a", "b", "c", "d", "e", "f", "g"].map((slot) => (
                <div
                  className="store-custom-option store-custom-color"
                  key={slot}
                >
                  <Skeleton className="size-4 rounded-full" />
                </div>
              ))}
            </div>
            <div className="store-actions store-actions-single">
              <Skeleton className="store-button rounded-none" data-store-cta />
            </div>
            <div className="store-custom-details">
              <div className="store-custom-details-placeholder store-label">
                <Skeleton className="store-skeleton-label w-16 rounded-none" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
