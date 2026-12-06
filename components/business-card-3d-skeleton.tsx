import { Skeleton } from "@/components/ui/skeleton";

import styles from "./business-card-3d.module.css";

export function BusinessCard3DSkeleton() {
  return (
    <div className={styles.wrapper} data-testid="resume-card-skeleton">
      <div className={styles.stage}>
        <Skeleton className={styles.cardSkeleton} />
      </div>
    </div>
  );
}
