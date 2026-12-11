import { SiteNavSkeleton } from "@/components/site-nav";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div aria-busy="true" className="events-shell" data-events-page="">
      <div className="events-viewport">
        <header className="events-topbar">
          <SiteNavSkeleton tools />
        </header>
        <div className="events-readout">
          <Skeleton className="h-3 w-36 rounded-sm" />
          <Skeleton className="mt-3 h-7 w-64 rounded-sm" />
          <Skeleton className="mt-3 h-4 w-56 rounded-sm" />
          <Skeleton className="mt-4 h-4 w-72 max-w-full rounded-sm" />
          <Skeleton className="mt-6 h-1 w-48 rounded-full" />
        </div>
      </div>
    </div>
  );
}
