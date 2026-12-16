import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import Header from "./header";

const meta = {
  args: {
    description:
      "Next.js Cache Components, Partial Prefetching, and neutral typography in practice.",
    link: {
      href: "/blog",
      text: "글 목록으로",
    },
    title: "Designing quiet interfaces",
  },
  component: Header,
  decorators: [
    (Story) => (
      <div className="blog-post-page p-6">
        <Story />
      </div>
    ),
  ],
  tags: ["autodocs"],
  title: "Shell/Header",
} satisfies Meta<typeof Header>;

export default meta;
type Story = StoryObj<typeof meta>;

export const BlogPost: Story = {};

export const MinimalHome: Story = {
  args: {
    description: undefined,
    link: undefined,
    title: "minpeter",
  },
};
