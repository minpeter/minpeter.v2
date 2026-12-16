import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Rss } from "lucide-react";

import {
  SiteIntro,
  SiteIntroSkeleton,
  SiteNav,
  SiteNavSkeleton,
} from "./site-nav";

const meta = {
  args: {
    home: { href: "/", label: "홈으로" },
    navigationLabel: "사이트 탐색",
    showLanguageSelector: true,
  },
  component: SiteNav,
  decorators: [
    (Story) => (
      <section className="site-page py-10">
        <Story />
      </section>
    ),
  ],
  tags: ["autodocs"],
  title: "Shell/SiteNav",
} satisfies Meta<typeof SiteNav>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithTools: Story = {
  args: {
    tools: (
      <a
        className="site-tool tap-target"
        href="/blog/rss.xml"
        rel="noopener noreferrer"
        target="_blank"
      >
        <Rss className="h-3 w-3" />
        <span>RSS</span>
      </a>
    ),
  },
};

export const WithIntro: Story = {
  render: (args) => (
    <header>
      <SiteNav {...args} />
      <SiteIntro
        description="시스템, 도구, 웹 인터페이스에 대해 적은 개발 노트."
        kicker="Field Notes"
        title="민웅기의 개발 노트"
      />
    </header>
  ),
};

export const LoadingSkeleton: Story = {
  render: () => (
    <header>
      <SiteNavSkeleton tools />
      <SiteIntroSkeleton />
    </header>
  ),
};
