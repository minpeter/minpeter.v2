import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { Skeleton } from "./skeleton";

const meta = {
  component: Skeleton,
  decorators: [
    (Story) => (
      <div className="max-w-md p-6">
        <Story />
      </div>
    ),
  ],
  tags: ["autodocs"],
  title: "UI/Skeleton",
} satisfies Meta<typeof Skeleton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    className: "h-4 w-48",
  },
};

export const TextBlock: Story = {
  render: () => (
    <div className="space-y-2.5">
      <Skeleton className="h-3 w-20 rounded-sm" />
      <Skeleton className="h-5 w-64 rounded-sm" />
      <Skeleton className="h-4 w-full rounded-sm" />
      <Skeleton className="h-4 w-4/5 rounded-sm" />
    </div>
  ),
};
