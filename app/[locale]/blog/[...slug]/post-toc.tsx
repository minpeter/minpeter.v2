import type { TOCItemType } from "fumadocs-core/toc";
import type { ReactNode } from "react";
import { isValidElement } from "react";

import styles from "@/shared/styles/stagger-fade-in.module.css";

export function PostToc({ toc }: { toc: TOCItemType[] }) {
  return (
    <aside className="fixed top-36 left-8 hidden w-72 2xl:block">
      {toc.length > 0 && (
        <div className="text-sm">
          <nav
            aria-label="Table of contents"
            className={styles.stagger_container}
          >
            {toc.map((item: TOCItemType) => (
              <a
                className="hover:bg-secondary focus-visible:ring-ring my-1 block w-fit rounded-md box-decoration-clone px-2 py-1 focus-visible:ring-2 focus-visible:outline-none"
                href={item.url}
                key={item.url}
                style={{ marginLeft: `${item.depth - 1}rem` }}
              >
                {isValidElement<{ children: ReactNode }>(item.title)
                  ? item.title.props.children
                  : item.title}
              </a>
            ))}
          </nav>
        </div>
      )}
    </aside>
  );
}
