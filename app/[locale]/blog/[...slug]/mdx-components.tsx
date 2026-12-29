import type { Route } from "next";
import Link from "next/link";
import type { ComponentProps, ComponentType } from "react";

import { BlogCallout, BlogRelatedLink } from "@/components/blog-callout";
import {
  CodeBlock,
  CodeBlockTab,
  CodeBlockTabs,
  CodeBlockTabsList,
  CodeBlockTabsTrigger,
  Pre,
} from "@/components/mdx/code-block";
import { Heading } from "@/components/mdx/heading";
import { ImageZoom } from "@/components/mdx/image-zoom";
import type { PullRequestProps } from "@/components/mdx/pull-request";
import { PullRequest } from "@/components/mdx/pull-request";
import type { SocialSrLabels } from "@/components/mdx/social-link";
import {
  Mention,
  parseSocialUrl,
  SocialLink,
  XLink,
} from "@/components/mdx/social-link";
import {
  BlogTable,
  BlogTableCell,
  BlogTableHeaderCell,
} from "@/components/mdx/table";
import { Tab, Tabs } from "@/components/mdx/tabs";
import { extractNodeText } from "@/components/mdx/text-metrics";
import type { TweetProps } from "@/components/mdx/tweet";
import { Tweet } from "@/components/mdx/tweet";
import { MediaGrid } from "@/components/media-grid";

interface BlogMdxComponentOptions {
  pullRequestComponent?: ComponentType<PullRequestProps>;
  socialLinkLabels?: SocialSrLabels;
  tableLabel?: string;
  tweetComponent?: ComponentType<TweetProps>;
}

export function createBlogMdxComponents(options: BlogMdxComponentOptions = {}) {
  let firstImageEager = true;
  const tableLabel = options.tableLabel ?? "Table";
  const { pullRequestComponent, socialLinkLabels, tweetComponent } = options;

  return {
    a: (anchorProps: ComponentProps<"a">) => {
      const { href, children, ...rest } = anchorProps;
      const isInternalLink = href?.startsWith("/") && !href.startsWith("//");
      if (isInternalLink) {
        return (
          <Link
            className="text-primary hover:bg-secondary rounded-md px-2 py-1 [[data-blog-table]_&]:px-[0.1875rem]"
            href={href as Route}
            {...(rest as Record<string, unknown>)}
          >
            {children}
          </Link>
        );
      }
      const isSameTabScheme =
        href?.startsWith("#") ||
        href?.startsWith("mailto:") ||
        href?.startsWith("tel:");
      if (isSameTabScheme) {
        return (
          <a
            className="text-primary hover:bg-secondary rounded-md px-2 py-1 [[data-blog-table]_&]:px-[0.1875rem]"
            href={href}
            {...rest}
          >
            {children}
          </a>
        );
      }
      if (parseSocialUrl(href) && extractNodeText(children).trim().length > 0) {
        return (
          <SocialLink href={href} srLabels={socialLinkLabels} {...rest}>
            {children}
          </SocialLink>
        );
      }
      return (
        <a
          className="text-primary hover:bg-secondary rounded-md px-2 py-1 [[data-blog-table]_&]:px-[0.1875rem]"
          href={href}
          rel="noopener noreferrer"
          target="_blank"
          {...rest}
        >
          {children}
        </a>
      );
    },
    Callout: BlogCallout,
    CodeBlockTab,
    CodeBlockTabs,
    CodeBlockTabsList,
    CodeBlockTabsTrigger,
    h1: (props: ComponentProps<"h1">) => <Heading as="h1" {...props} />,
    h2: (props: ComponentProps<"h2">) => <Heading as="h2" {...props} />,
    h3: (props: ComponentProps<"h3">) => <Heading as="h3" {...props} />,
    h4: (props: ComponentProps<"h4">) => <Heading as="h4" {...props} />,
    h5: (props: ComponentProps<"h5">) => <Heading as="h5" {...props} />,
    h6: (props: ComponentProps<"h6">) => <Heading as="h6" {...props} />,
    img: (imageProps: ComponentProps<typeof ImageZoom>) => {
      const eager = firstImageEager;
      firstImageEager = false;
      return (
        <ImageZoom
          {...imageProps}
          fetchPriority={eager ? "high" : "auto"}
          loading={eager ? "eager" : "lazy"}
        />
      );
    },
    MediaGrid,
    Mention,
    pre: ({ children, ...props }: ComponentProps<typeof CodeBlock>) => (
      <CodeBlock {...props}>
        <Pre>{children}</Pre>
      </CodeBlock>
    ),
    PullRequest: pullRequestComponent ?? PullRequest,
    RelatedLink: BlogRelatedLink,
    SocialLink,
    Tab,
    Tabs,
    table: (tableProps: ComponentProps<"table">) => (
      <BlogTable label={tableLabel} {...tableProps} />
    ),
    td: BlogTableCell,
    th: BlogTableHeaderCell,
    Tweet: tweetComponent ?? Tweet,
    XLink,
  };
}
