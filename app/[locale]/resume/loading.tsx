import { BusinessCard3DSkeleton } from "@/components/business-card-3d-skeleton";
import { SiteNavSkeleton } from "@/components/site-nav";
import { Skeleton } from "@/components/ui/skeleton";
import { RESUME_SECTIONS } from "@/shared/resume";
import { SOCIAL_LINKS } from "@/shared/social-links";

export default function Loading() {
  return (
    <div aria-busy="true" className="site-page resume-page">
      <header>
        <SiteNavSkeleton />
        <div className="site-intro">
          <Skeleton className="mb-3 h-3 w-12 rounded-sm" />
          <div className="resume-intro">
            <div className="resume-identity">
              <Skeleton className="h-8 w-44 rounded-sm" />
              <Skeleton className="mt-2 h-4 w-72 max-w-full rounded-sm" />
            </div>
            <ul className="resume-contact">
              {SOCIAL_LINKS.map(({ href }) => (
                <li key={href}>
                  <Skeleton className="h-4 w-14 rounded-sm" />
                </li>
              ))}
            </ul>
          </div>
        </div>
      </header>

      <BusinessCard3DSkeleton />

      <div className="resume-sections">
        {RESUME_SECTIONS.map(({ entries, key }) => (
          <div key={key}>
            <Skeleton className="mb-3 h-3 w-16 rounded-sm" />
            <div className="resume-list">
              {entries.map(({ detail, name }) => (
                <div className="resume-entry" key={name}>
                  <div className="resume-row">
                    <Skeleton className="h-4 w-32 rounded-sm" />
                    <Skeleton className="h-3 w-24 rounded-sm" />
                  </div>
                  {detail ? (
                    <Skeleton className="mt-2 h-3 w-48 max-w-full rounded-sm" />
                  ) : null}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="resume-message">
        <Skeleton className="h-3 w-20 rounded-sm" />
      </div>
    </div>
  );
}
