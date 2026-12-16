import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { ShowcaseDetailHeader } from "./showcase-detail-header";

const meta = {
  args: {
    backLabel: "뒤로",
    description:
      "Interactive experiments and hardware-inspired utilities built on the web.",
    href: "/show",
    kicker: "Showcase",
    navigationLabel: "Showcase navigation",
    title: "Tech Stack Ball",
  },
  component: ShowcaseDetailHeader,
  decorators: [
    (Story) => (
      <section className="site-page py-10">
        <Story />
      </section>
    ),
  ],
  tags: ["autodocs"],
  title: "Showcase/ShowcaseDetailHeader",
} satisfies Meta<typeof ShowcaseDetailHeader>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
