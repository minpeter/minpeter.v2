"use client";

import { GlobeIcon } from "@radix-ui/react-icons";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@ui-sdk/react/menu";
import { useLocale, useTranslations } from "next-intl";
import type { MouseEvent, PointerEvent } from "react";
import { useCallback, useRef } from "react";

import { LOCALE_LABELS } from "@/shared/constants/locales";
import { useHoverDropdown } from "@/shared/hooks/use-hover-dropdown";
import { getPathname, usePathname } from "@/shared/i18n/navigation";
import { routing } from "@/shared/i18n/routing";
import { cn } from "@/shared/utils/tailwind";

export function LanguageSelector({ className }: { className?: string } = {}) {
  const locale = useLocale();
  const t = useTranslations("common");
  const pathname = usePathname();
  const touchState = useRef<{ canceled: boolean; open: boolean | null }>({
    canceled: false,
    open: null,
  }).current;

  const {
    isOpen,
    triggerRef,
    contentRef,
    handleMouseEnter,
    handleMouseLeave,
    handleContentMouseEnter,
    handleContentMouseLeave,
    handleOpenChange,
  } = useHoverDropdown();

  const handleTriggerPointerDown = useCallback(
    (event: PointerEvent<HTMLButtonElement>) => {
      touchState.canceled = false;
      if (event.pointerType === "touch") {
        // Opening on touch-down can send the release click to a menu item.
        touchState.open = !isOpen;
        event.preventDefault();
      } else {
        touchState.open = null;
      }
    },
    [isOpen, touchState]
  );

  const handleTriggerClick = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      if (touchState.canceled) {
        touchState.canceled = false;
        event.preventDefault();
        return;
      }
      if (touchState.open !== null) {
        event.preventDefault();
        handleOpenChange(touchState.open);
        touchState.open = null;
      }
    },
    [handleOpenChange, touchState]
  );

  const handleTriggerPointerCancel = useCallback(
    (event: PointerEvent<HTMLButtonElement>) => {
      if (event.pointerType === "touch") {
        touchState.canceled = true;
      }
      touchState.open = null;
    },
    [touchState]
  );

  const clearTouchOpen = useCallback(() => {
    touchState.canceled = false;
    touchState.open = null;
  }, [touchState]);

  const currentLabel = LOCALE_LABELS[locale as keyof typeof LOCALE_LABELS];

  return (
    <Menu modal={false} onOpenChange={handleOpenChange} open={isOpen}>
      <MenuTrigger
        aria-label={`${currentLabel.short} - ${t("selectLanguage")}`}
        className={cn("site-tool tap-target", className)}
        data-testid="language-selector"
        onClick={handleTriggerClick}
        onKeyDown={clearTouchOpen}
        onPointerCancel={handleTriggerPointerCancel}
        onPointerDown={handleTriggerPointerDown}
        onPointerEnter={handleMouseEnter}
        onPointerLeave={handleMouseLeave}
        ref={triggerRef}
      >
        <GlobeIcon aria-hidden="true" className="h-3.5 w-3.5" />
        <span>{currentLabel.short}</span>
      </MenuTrigger>

      {/* Portaled to <body>, outside the page column, so it would otherwise
          inherit the serif default instead of the UI sans the trigger uses. */}
      <MenuContent
        align="end"
        className="border-border bg-background z-50 min-w-[120px] rounded-md border p-1 font-[family-name:var(--font-body)] shadow-md"
        onPointerEnter={handleContentMouseEnter}
        onPointerLeave={handleContentMouseLeave}
        ref={contentRef}
        sideOffset={5}
      >
        {routing.locales.map((l) => {
          const isActive = locale === l;
          // Keep full document navigation to avoid aborted RSC streams in Next 16.
          // Even the default locale needs a prefix so middleware updates the
          // locale cookie before redirecting to the unprefixed URL.
          const href = getPathname({
            forcePrefix: true,
            href: pathname || "/",
            locale: l,
          });

          return (
            <MenuItem
              className={cn(
                "block w-full cursor-pointer rounded-sm px-3 py-2 text-left text-sm",
                "transition-colors duration-150",
                "focus-visible:ring-ring focus-visible:ring-2 focus-visible:outline-none",
                {
                  "bg-secondary text-primary font-medium": isActive,
                  "text-muted-foreground hover:bg-secondary hover:text-primary focus:bg-secondary focus:text-primary data-[highlighted]:bg-secondary data-[highlighted]:text-primary":
                    !isActive,
                }
              )}
              key={l}
              label={LOCALE_LABELS[l].native}
              render={<a href={href} lang={l} />}
              value={l}
            >
              {LOCALE_LABELS[l].native}
            </MenuItem>
          );
        })}
      </MenuContent>
    </Menu>
  );
}
