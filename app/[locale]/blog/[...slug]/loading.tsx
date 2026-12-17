import { Skeleton } from "@/components/ui/skeleton";

const BODY_LINES = ["line-1", "line-2", "line-3", "line-4", "line-5"] as const;

export default function Loading() {
  return (
    <section
      aria-busy="true"
      className="blog-post-page flex flex-1 flex-col pt-16 sm:pt-22"
      data-testid="blog-post-shell"
    >
      <header className="border-foreground/15 relative z-10 mx-auto mb-10 w-full max-w-2xl border-b pb-8 sm:mb-12">
        <div className="flex items-center justify-between font-mono text-[11px] tracking-[-0.05em] uppercase">
          <Skeleton className="h-4 w-24 rounded-sm" />
          <Skeleton className="h-4 w-10 rounded-sm" />
        </div>
        <div className="mt-10 sm:mt-12">
          <Skeleton className="h-10 w-4/5 max-w-md rounded-sm sm:h-12" />
          <Skeleton className="mt-4 h-3 w-28 rounded-sm" />
        </div>
      </header>

      <div className="prose mx-auto w-full max-w-2xl space-y-3">
        {BODY_LINES.map((key, i) => (
          <Skeleton
            className={
              i === BODY_LINES.length - 1
                ? "h-4 w-2/3 rounded-sm"
                : "h-4 w-full rounded-sm"
            }
            key={key}
          />
        ))}
      </div>
    </section>
  );
}
