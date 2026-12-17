import { SiteIntroSkeleton, SiteNavSkeleton } from "@/components/site-nav";
import { Skeleton } from "@/components/ui/skeleton";

const PLACEHOLDER_ITEMS = ["item-1", "item-2", "item-3", "item-4"] as const;

export default function Loading() {
  return (
    <div aria-busy="true" className="site-page">
      <header>
        <SiteNavSkeleton />
        <SiteIntroSkeleton />
      </header>

      <div>
        <Skeleton className="mb-3 h-3 w-20 rounded-sm" />
        <div className="showcase-list">
          {PLACEHOLDER_ITEMS.map((item) => (
            <div className="showcase-item-link" key={item}>
              <div className="showcase-item-top">
                <Skeleton className="h-4 w-44 rounded-sm" />
                <Skeleton className="h-3 w-3 rounded-sm" />
              </div>
              <Skeleton className="h-3 w-64 max-w-full rounded-sm" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
