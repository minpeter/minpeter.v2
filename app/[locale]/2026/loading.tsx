import { SiteNavSkeleton } from "@/components/site-nav";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div
      aria-busy="true"
      className="book2026-shell"
      data-book2026-mode="3d"
      data-book2026-page=""
    >
      <header className="book2026-topbar">
        <SiteNavSkeleton tools />
      </header>
      <div className="flex h-dvh items-center justify-center">
        <Skeleton className="h-96 w-68 rounded-sm" />
      </div>
    </div>
  );
}
