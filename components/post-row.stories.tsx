import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import type { postMetadataType } from "@/shared/source";

import { PostRow } from "./post-row";

const SAMPLE_POST: postMetadataType = {
  description:
    "How neutral tokens, flat hover washes, and server-first rendering keep the site fast.",
  draft: false,
  lang: ["ko", "en"],
  published: new Date("2026-09-28T00:00:00.000Z"),
  title: "Designing quiet interfaces with Next.js Cache Components",
  url: "/blog/quiet-interfaces",
};

const EXTERNAL_POST: postMetadataType = {
  description: "External engineering write-up published off-site.",
  draft: false,
  external_url: "https://github.com/minpeter/minpeter.v2",
  lang: ["ko"],
  published: new Date("2026-08-14T00:00:00.000Z"),
  title: "External engineering notes on GitHub",
  url: "/blog/external-notes",
};

const DRAFT_POST: postMetadataType = {
  description: "Work-in-progress notes awaiting final review.",
  draft: true,
  lang: ["ko"],
  published: new Date("2026-10-01T00:00:00.000Z"),
  title: "Draft: Local-first hardware tooling notes",
  url: "/blog/draft-hardware-notes",
};

const meta = {
  args: {
    draftLabel: "초안",
    post: SAMPLE_POST,
    showDescription: false,
  },
  component: PostRow,
  decorators: [
    (Story) => (
      <section className="site-page py-8">
        <Story />
      </section>
    ),
  ],
  tags: ["autodocs"],
  title: "Blog/PostRow",
} satisfies Meta<typeof PostRow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithDescription: Story = {
  args: {
    showDescription: true,
  },
};

export const External: Story = {
  args: {
    post: EXTERNAL_POST,
  },
};

export const Draft: Story = {
  args: {
    post: DRAFT_POST,
  },
};

export const MixedList: Story = {
  render: () => (
    <ul className="post-rows">
      <li>
        <PostRow draftLabel="초안" post={SAMPLE_POST} showDescription />
      </li>
      <li>
        <PostRow draftLabel="초안" post={EXTERNAL_POST} showDescription />
      </li>
      <li>
        <PostRow draftLabel="초안" post={DRAFT_POST} showDescription />
      </li>
    </ul>
  ),
};
