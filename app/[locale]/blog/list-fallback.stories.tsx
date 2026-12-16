import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import type { postMetadataType } from "@/shared/source";

import { BlogListFallback, BlogSearchShell } from "./list-fallback";

const SAMPLE_POSTS: postMetadataType[] = [
  {
    description: "Cache Components and partial prerendering notes.",
    draft: false,
    lang: ["ko", "en"],
    published: new Date("2026-09-28T00:00:00.000Z"),
    title: "Next.js Cache Components 실전 정리",
    url: "/blog/cache-components",
  },
  {
    description: "Designing neutral typography and flat hover states.",
    draft: false,
    lang: ["ko", "en"],
    published: new Date("2026-05-12T00:00:00.000Z"),
    title: "조용한 웹 인터페이스를 위한 타이포그래피",
    url: "/blog/quiet-typography",
  },
  {
    description: "3D hardware prototyping notes.",
    draft: true,
    lang: ["ko"],
    published: new Date("2025-11-04T00:00:00.000Z"),
    title: "Maru60 키보드 하우징 설계 기록",
    url: "/blog/maru60-housing",
  },
];

const meta = {
  args: {
    isLoading: false,
    posts: SAMPLE_POSTS,
  },
  component: BlogListFallback,
  decorators: [
    (Story) => (
      <section className="site-page py-8">
        <Story />
      </section>
    ),
  ],
  tags: ["autodocs"],
  title: "Blog/BlogListFallback",
} satisfies Meta<typeof BlogListFallback>;

export default meta;
type Story = StoryObj<typeof meta>;

export const GroupedByYear: Story = {
  render: (args) => (
    <>
      <BlogSearchShell searchPlaceholder="글 검색..." />
      <BlogListFallback {...args} />
    </>
  ),
};

export const Empty: Story = {
  args: {
    posts: [],
  },
};
