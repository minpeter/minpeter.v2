import { BusinessCard3DSkeleton } from "@/components/business-card-3d-skeleton";
import { SiteIntroSkeleton, SiteNavSkeleton } from "@/components/site-nav";
import { Skeleton } from "@/components/ui/skeleton";

const PLACEHOLDER_ROWS = ["row-1", "row-2", "row-3"] as const;

export default function Loading() {
  return (
    <div aria-busy="true" className="site-page resume-page">
      <header>
        <SiteNavSkeleton />
        <SiteIntroSkeleton />
      </header>

      <BusinessCard3DSkeleton />

      <div className="resume-sections">
        <div>
          <Skeleton className="mb-3 h-3 w-16 rounded-sm" />
          <div className="resume-list">
            {PLACEHOLDER_ROWS.map((row) => (
              <div className="resume-entry" key={row}>
                <div className="resume-row">
                  <Skeleton className="h-4 w-32 rounded-sm" />
                  <Skeleton className="h-3 w-24 rounded-sm" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
