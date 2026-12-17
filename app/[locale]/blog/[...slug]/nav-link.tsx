"use client";

import type { Route } from "next";
import Link, { useLinkStatus } from "next/link";
import type { ComponentProps, ReactNode } from "react";

import { cn } from "@/shared/utils/tailwind";

type NextLinkProps = ComponentProps<typeof Link>;

function NavLinkBody({ children }: { children: ReactNode }) {
  const { pending } = useLinkStatus();
  return (
    <span className={cn(pending && "opacity-50")}>
      {children}
      {pending ? <span className="ml-1 opacity-60">...</span> : null}
    </span>
  );
}

export function NavLink({
  href,
  children,
  className,
  transitionTypes,
  prefetch,
  ...rest
}: {
  href: Route;
  children: ReactNode;
  className?: string;
  transitionTypes?: string[];
  prefetch?: NextLinkProps["prefetch"];
} & Omit<
  NextLinkProps,
  "href" | "children" | "className" | "transitionTypes" | "prefetch"
>) {
  return (
    <Link
      className={className}
      href={href}
      prefetch={prefetch}
      transitionTypes={transitionTypes}
      {...rest}
    >
      <NavLinkBody>{children}</NavLinkBody>
    </Link>
  );
}
