import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";

import { ShowcaseDetailHeader } from "@/components/showcase-detail-header";
import { createMetadata, createSectionImage } from "@/shared/utils/metadata";
import { cn } from "@/shared/utils/tailwind";

import styles from "./styles.module.css";

export async function generateMetadata(): Promise<Metadata> {
  const [locale, t] = await Promise.all([getLocale(), getTranslations()]);
  const title = `minpeter | ${t("showcase.items.unstructured.title")}`;

  return createMetadata({
    description: t("showcase.items.unstructured.summary"),
    image: createSectionImage(locale, "/show/unstructured", title),
    locale,
    path: "/show/unstructured",
    title,
  });
}

export default async function Page() {
  const t = await getTranslations();
  return (
    <section className="site-page">
      <ShowcaseDetailHeader
        backLabel={t("back")}
        description={t("showcase.items.unstructured.description")}
        href="/show"
        kicker={t("showcase.items.unstructured.kicker")}
        navigationLabel={t("showcase.detailNavigationLabel", {
          title: t("showcase.items.unstructured.title"),
        })}
        title={t("showcase.items.unstructured.title")}
      />

      <div className="space-y-10">
        <figure>
          <figcaption className="text-muted-foreground mb-3 flex items-center justify-between tracking-[0.08em] text-[length:var(--text-caption)] uppercase">
            <span>{t("showcase.items.unstructured.counterRotation")}</span>
            <span className="font-mono">01</span>
          </figcaption>
          <div className="h-48 w-full">
            <div
              aria-label={t("showcase.items.unstructured.counterRotationLabel")}
              className={cn(
                styles.demo,
                styles.stack,
                "focus-visible:ring-ring relative h-full w-full rounded-md focus-visible:ring-2 focus-visible:outline-none"
              )}
              role="img"
              // biome-ignore lint/a11y/noNoninteractiveTabindex: Interactive CSS hover/focus demo exposes its transform to keyboard users.
              tabIndex={0}
            >
              <div
                className={cn(
                  styles.stackBack,
                  "absolute inset-0 -rotate-1 transform rounded-md bg-neutral-600 transition-all duration-300"
                )}
              />
              <div
                className={cn(
                  styles.stackFront,
                  "absolute inset-0 rotate-1 transform rounded-md bg-neutral-500 p-8 transition-all duration-300"
                )}
              >
                <h2 className="text-2xl font-medium tracking-[-0.04em] text-neutral-100">
                  {t("showcase.items.unstructured.hoverMe")}
                </h2>
              </div>
            </div>
          </div>
        </figure>

        <figure>
          <figcaption className="text-muted-foreground mb-3 flex items-center justify-between tracking-[0.08em] text-[length:var(--text-caption)] uppercase">
            <span>{t("showcase.items.unstructured.depthSeparation")}</span>
            <span className="font-mono">02</span>
          </figcaption>
          <div className="h-48 w-full [perspective:1500px]">
            <div
              aria-label={t("showcase.items.unstructured.depthSeparationLabel")}
              className={cn(
                styles.demo,
                styles.depth,
                "focus-visible:ring-ring relative h-full w-full rounded-md focus-visible:ring-2 focus-visible:outline-none"
              )}
              role="img"
              // biome-ignore lint/a11y/noNoninteractiveTabindex: Interactive CSS hover/focus demo exposes its transform to keyboard users.
              tabIndex={0}
            >
              <div
                className={cn(
                  styles.depthOne,
                  "absolute inset-0 flex transform items-center justify-center rounded-md bg-neutral-600 transition-all duration-500 ease-out"
                )}
              >
                <span className="text-2xl font-medium tracking-[-0.04em] text-white drop-shadow-md">
                  {t("showcase.items.unstructured.layer1")}
                </span>
              </div>
              <div
                className={cn(
                  styles.depthTwo,
                  "absolute inset-0 flex transform items-center justify-center rounded-md bg-neutral-500 transition-all duration-500 ease-out"
                )}
              >
                <span className="text-2xl font-medium tracking-[-0.04em] text-white drop-shadow-md">
                  {t("showcase.items.unstructured.layer2")}
                </span>
              </div>
              <div
                className={cn(
                  styles.depthThree,
                  "absolute inset-0 flex transform items-center justify-center rounded-md bg-neutral-400 transition-all duration-500 ease-out"
                )}
              >
                <span className="text-2xl font-medium tracking-[-0.04em] text-white drop-shadow-md">
                  {t("showcase.items.unstructured.layer3")}
                </span>
              </div>
            </div>
          </div>
        </figure>

        <figure>
          <figcaption className="text-muted-foreground mb-3 flex items-center justify-between tracking-[0.08em] text-[length:var(--text-caption)] uppercase">
            <span>{t("showcase.items.unstructured.sideView")}</span>
            <span className="font-mono">03</span>
          </figcaption>
          <div className="h-48 w-full [perspective:1500px]">
            <div
              aria-label={t("showcase.items.unstructured.sideViewLabel")}
              className={cn(
                styles.demo,
                styles.side,
                "focus-visible:ring-ring relative h-full w-full rounded-md focus-visible:ring-2 focus-visible:outline-none"
              )}
              role="img"
              // biome-ignore lint/a11y/noNoninteractiveTabindex: Interactive CSS hover/focus demo exposes its transform to keyboard users.
              tabIndex={0}
            >
              <div
                className={cn(
                  styles.sideFront,
                  "absolute inset-0 z-30 origin-left transform rounded-md bg-neutral-700 shadow-lg transition-all duration-700 ease-out"
                )}
              >
                <div className="flex h-full p-6">
                  <span className="text-2xl font-medium tracking-[-0.04em] text-white drop-shadow-md">
                    {t("showcase.items.unstructured.front")}
                  </span>
                </div>
              </div>

              <div
                className={cn(
                  styles.sideMiddle,
                  "absolute inset-0 z-20 origin-left transform rounded-md bg-neutral-600 shadow-lg transition-all duration-700 ease-out"
                )}
              >
                <div className="flex h-full p-6">
                  <span
                    className={cn(
                      styles.copy,
                      "text-xl font-medium tracking-[-0.04em] text-white opacity-0 drop-shadow-md transition-opacity delay-100 duration-300"
                    )}
                  >
                    {t("showcase.items.unstructured.middle")}
                  </span>
                </div>
              </div>

              <div
                className={cn(
                  styles.sideBack,
                  "absolute inset-x-4 inset-y-6 z-10 flex origin-left transform flex-row gap-6 rounded-md p-3 transition-all duration-700 ease-out"
                )}
              >
                <div className="flex h-full w-1/2 rounded-md bg-neutral-500 p-6">
                  <span
                    className={cn(
                      styles.copy,
                      "text-lg font-medium tracking-[-0.04em] text-white opacity-0 drop-shadow-md transition-opacity delay-200 duration-300"
                    )}
                  >
                    {t("showcase.items.unstructured.back1")}
                  </span>
                </div>
                <div className="flex h-full w-1/2 rounded-md bg-neutral-400 p-6">
                  <span
                    className={cn(
                      styles.copy,
                      "text-lg font-medium tracking-[-0.04em] text-white opacity-0 drop-shadow-md transition-opacity delay-300 duration-300"
                    )}
                  >
                    {t("showcase.items.unstructured.back2")}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </figure>
      </div>
    </section>
  );
}
